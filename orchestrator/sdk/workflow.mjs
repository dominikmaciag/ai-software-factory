// workflow.mjs - silnik workflow (E018, ADR 0017): maszyna stanow zadania z checkpointem po kazdym stanie, retry, limitem czasu,
// budzetem, rollbackiem przez Git i wznowieniem przerwanego zadania. Definicja: workflows/<nazwa>.json. Kazdy stan = jedna sesja z kodu
// (sdk/sesja.mjs) z wlasnym schematem raportu. Jedyna pamiec zadania to plik runtime/<projekt>/workflow/<zadanie>.json.
// Uzycie:
//   node sdk/workflow.mjs <identyfikator|projekt> "<zadanie>" [--workflow zadanie] [--model M] [--limit <stan>=<sek>]... [--od-nowa] [--stop-przed <stan>]
//     --stop-przed <stan> (0.24.1): zadanie staje przed wskazanym stanem i czeka na czlowieka (np. przed master review: dalej asf master <zadanie>); zapamietane w checkpoincie do pierwszego zatrzymania
//   node sdk/workflow.mjs <identyfikator|projekt> --wznow [--odblokuj] [--rozstrzygnij U5=odrzucona]... [--limit <stan>=<sek>]...   (po bramce, po awarii; po ZATRZYMANE z --odblokuj = czlowiek zeruje licznik prob stanu)
//   node sdk/workflow.mjs --check
// Kody wyjscia: 0 GOTOWE (albo nic do zrobienia), 3 BRAMKA (czeka na zgode czlowieka), 4 ZATRZYMANE, 2 blad.
import { readFileSync, writeFileSync, mkdirSync, existsSync, renameSync, readdirSync, rmSync, statSync } from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { przygotuj, sesja, git, podsumuj, root } from './sesja.mjs';
import { czytajTabele, klasaRyzyka, podniesKlase, dobierz, kontrola, pomocniczy, zgodnyModel, sprawdzone, przedStartem, KLASY } from './modele.mjs';
import { review, rozstrzygnij, dziennikAutora, hashDrzewa, sprawdzReview } from './review.mjs';
import { czytajMaster, sprawdzMaster, przedStartemMaster, raportTestowProjektu, master } from './master.mjs';
import { katalogDowodow, czytajDowody, listaTestow, mapaKonfiguracji, sprawdzTwierdzenie, ocenKryterium, odciskKodu, odciskKonfiguracji, odciskWydania, zDysku, czytajReguly, walidujZadanie, czystaKopia, bramkiWKopii, tabela, podsumowanie } from '../guardians/dowody.mjs';

process.env.ASF_LOG_PREFIX = 'workflow';
const info = (m) => console.error(`workflow: ${m}`);
const blad = (m) => { info(m); process.exit(2); };
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const wartosci = new Set(['--workflow', '--model', '--limit', '--rozstrzygnij', '--klasa', '--budzet', '--stop-przed']);
const pozycyjne = args.filter((a, i) => !a.startsWith('--') && !wartosci.has(args[i - 1]));
const wznow = args.includes('--wznow'), odNowa = args.includes('--od-nowa'), odblokuj = args.includes('--odblokuj');
const limity = Object.fromEntries(args.flatMap((a, i) => (a === '--limit' && args[i + 1] ? [args[i + 1].split('=')] : [])).map(([k, v]) => [k, Number(v)]));

const budzety = Object.fromEntries(args.flatMap((a, i) => (a === '--budzet' && args[i + 1] ? [args[i + 1].split('=')] : [])).map(([k, v]) => [k, Number(v)])); // E023: budzet stanu na to jedno uruchomienie (--budzet analiza=0.5)
const decyzje = Object.fromEntries(args.flatMap((a, i) => (a === '--rozstrzygnij' && args[i + 1] ? [args[i + 1].split('=')] : []))); // E021: decyzje czlowieka o uwagach bez testu

// ---------- definicje i schematy ----------
export function czytajWorkflow(nazwa) {
  const plik = path.join(root, 'workflows', `${nazwa}.json`);
  if (!existsSync(plik)) throw new Error(`brak definicji workflows/${nazwa}.json`);
  const def = JSON.parse(readFileSync(plik, 'utf8'));
  const p = sprawdzDefinicje(def); if (p.length) throw new Error(`workflows/${nazwa}.json: ${p.join('; ')}`);
  return def;
}
export function sprawdzDefinicje(def) {
  const p = []; const ids = new Set();
  if (!Array.isArray(def.stany) || !def.stany.length) return ['brak listy stanow'];
  if (!def.koniec) p.push('brak stanu koncowego (koniec)');
  for (const s of def.stany) {
    if (!s.id) { p.push('stan bez id'); continue; }
    if (ids.has(s.id)) p.push(`stan ${s.id} powtorzony`); ids.add(s.id);
    if (s.typ === 'bramki') { if (!(s.maks_prob >= 1)) p.push(`${s.id}: maks_prob musi byc >= 1`); continue; } // E019: stan bez sesji (runner bramek)
    // E025 (ADR 0025): stan bez sesji: czysta kopia i walidacja rekordow dowodow; stoi po bramkach i przed pierwszym review (review ocenia kod, ktorego dowody sa juz wazne)
    if (s.typ === 'dowody') { const i = def.stany.indexOf(s); if (!(s.maks_prob >= 1)) p.push(`${s.id}: maks_prob musi byc >= 1`); if (!def.stany.slice(0, i).some((x) => x.typ === 'bramki')) p.push(`${s.id}: stan dowodow musi stac po stanie bramek`); if (def.stany.slice(0, i).some((x) => ['review-niezalezne', 'master-review'].includes(x.typ))) p.push(`${s.id}: stan dowodow musi stac przed pierwszym review`); continue; }
    // E024 (ADR 0024): master review to ostatni stan; konfiguracja z review/master.json
    if (s.typ === 'master-review') { if (!(s.maks_prob >= 1)) p.push(`${s.id}: maks_prob musi byc >= 1`); if (def.stany.at(-1) !== s) p.push(`${s.id}: master review musi byc ostatnim stanem`); try { p.push(...sprawdzMaster(czytajMaster()).map((x) => `${s.id}: ${x}`)); } catch (e) { p.push(`${s.id}: review/master.json: ${e.message}`); } continue; }
    // E021 (ADR 0021): autor zmiany nie ocenia wlasnej zmiany
    if (['review', 'review-niezalezne'].includes(s.typ ?? s.schemat) && def.stany.some((x) => x.schemat === 'implementacja' && x.rola === s.rola)) p.push(`${s.id}: SAMOAKCEPTACJA: rola ${s.rola} jest autorem zmiany`);
    if (s.typ === 'review-niezalezne') { if (!s.rola) p.push(`${s.id}: brak roli`); if (!(s.maks_prob >= 1)) p.push(`${s.id}: maks_prob musi byc >= 1`); p.push(...sprawdzReview().map((x) => `${s.id}: ${x}`)); continue; }
    if (!s.rola) p.push(`${s.id}: brak roli`);
    if (!(s.maks_prob >= 1)) p.push(`${s.id}: maks_prob musi byc >= 1`);
    if (!(s.limit_s > 0)) p.push(`${s.id}: limit_s musi byc > 0`);
    if (!SCHEMATY[s.schemat]) p.push(`${s.id}: nieznany schemat ${s.schemat}`);
    if (!s.prompt) p.push(`${s.id}: brak promptu`);
  }
  if (ids.has(def.koniec)) p.push('stan koncowy nie moze byc jednym ze stanow');
  return p;
}
const STR = { type: 'string' }, LISTA = { type: 'array', items: { type: 'string' } }, STATUS = { type: 'string', enum: ['OK', 'BLOKADA', 'BLAD'] };
// E025 (ADR 0025): wynik testow w raporcie roli wskazuje rekord dowodu; liczby i status kod porownuje z rekordem
const TESTY = { type: 'object', additionalProperties: false, required: ['tests', 'failures', 'errors', 'status', 'dowod'], properties: { tests: { type: 'integer' }, failures: { type: 'integer' }, errors: { type: 'integer' }, status: { type: 'string', enum: ['PASS', 'FAIL', 'BRAK'] }, dowod: { type: 'string', description: 'numer rekordu dowodu z pola "dowod" w linii JSON skryptu skilla testow, np. D-0007; pusty tekst tylko wtedy, gdy skrypt nie podal numeru' } } };
const KRYTERIA = { type: 'array', description: 'E025: kazde kryterium akceptacji osobno, z podstawa oceny', items: { type: 'object', additionalProperties: false, required: ['nr', 'wynik', 'podstawa', 'test'], properties: { nr: { type: 'integer' }, wynik: { type: 'string', enum: ['PASS', 'FAIL'] }, podstawa: { type: 'string', enum: ['test', 'polecenie', 'ocena'], description: 'test = kryterium sprawdza wykonany test; polecenie = inne uruchomienie z rekordem; ocena = wniosek z czytania kodu, bez uruchomienia' }, test: { type: 'string', description: 'Klasa#metoda testu z ostatniego uruchomienia; pusty tekst, gdy podstawa to nie test' }, dowod: { type: 'string', description: 'numer rekordu, jesli inny niz w polu testy.dowod' } } } };
const SELF_REVIEW = { type: 'array', items: { type: 'object', additionalProperties: false, required: ['punkt', 'wynik', 'dowod'], properties: { punkt: STR, wynik: { type: 'string', enum: ['OK', 'NIE'] }, dowod: STR } }, description: 'E020: punkty samokontroli roli z kontraktu (SELF-REVIEW: w raporcie roli), kazdy z dowodem' };
export const SCHEMATY = {
  analiza: { type: 'object', additionalProperties: false, required: ['status', 'kryteria', 'dowody', 'self_review'], properties: { self_review: SELF_REVIEW, status: STATUS, klasyfikacja: STR, kryteria: LISTA, zalozenia: LISTA, pliki: LISTA, dowody: LISTA } },
  implementacja: { type: 'object', additionalProperties: false, required: ['status', 'zmienione_pliki', 'testy', 'dowody', 'self_review'], properties: { self_review: SELF_REVIEW, status: STATUS, zmienione_pliki: LISTA, testy: TESTY, dowody: LISTA, uwagi: LISTA } },
  testy: { type: 'object', additionalProperties: false, required: ['status', 'kryteria_pass', 'kryteria_fail', 'kryteria', 'testy', 'dowody', 'self_review'], properties: { self_review: SELF_REVIEW, status: STATUS, kryteria_pass: { type: 'integer' }, kryteria_fail: { type: 'integer' }, kryteria: KRYTERIA, testy: TESTY, dowody: LISTA, uwagi: LISTA } },
  review: { type: 'object', additionalProperties: false, required: ['status', 'werdykt', 'dowody', 'self_review'], properties: { self_review: SELF_REVIEW, status: STATUS, werdykt: { type: 'string', enum: ['OK', 'POPRAWKI'] }, uwagi: LISTA, dowody: LISTA } },
};
/** powody odrzucenia raportu stanu; `zatrzymaj` = nie ponawiac, czlowiek decyduje */
export function sprawdzRaport(stan, r, dow = null) {
  const p = []; let zatrzymaj = false;
  // E025 (ADR 0025): twierdzenie o testach przeciwko rekordowi. dow = { rekordy, drzewo, wydanie, testy(id), konfig(odcisk) }; bez dow (checkpoint sprzed rejestru) kontroli nie ma.
  if (dow && r && typeof r === 'object' && r.testy && typeof r.testy === 'object') {
    const id = r.testy.dowod; const byId = new Map(dow.rekordy.map((x) => [x.id, x]));
    if (!/^D-\d{4}$/.test(id ?? '')) p.push('dowod: raport bez numeru rekordu (D-NNNN z linii JSON skryptu skilla testow)');
    else {
      for (const z of sprawdzTwierdzenie(r.testy, byId.get(id), { drzewo: dow.drzewo, wydanie: dow.wydanie, opisKonfig: (rek) => `rekord ma konfiguracje ${String(rek.konfiguracja?.odcisk).slice(0, 8)}, wydanie ${dow.wydanie?.wersja} ma ${String(dow.wydanie?.odcisk).slice(0, 8)}` })) p.push(`dowod ${id}: ${z.kod}: ${z.opis}`);
      if (stan.schemat === 'testy') {
        const kr = Array.isArray(r.kryteria) ? r.kryteria : [];
        if (kr.filter((k) => k.wynik === 'PASS').length !== r.kryteria_pass || kr.filter((k) => k.wynik === 'FAIL').length !== r.kryteria_fail) p.push(`kryteria: lista (${kr.filter((k) => k.wynik === 'PASS').length} PASS, ${kr.filter((k) => k.wynik === 'FAIL').length} FAIL) nie zgadza sie z licznikami ${r.kryteria_pass}/${r.kryteria_fail}`);
        for (const k of kr) for (const z of ocenKryterium(k, id, byId, dow.testy).problemy) p.push(`kryterium ${k.nr}: ${z.kod}: ${z.opis}`);
      }
    }
  }
  if (!r || typeof r !== 'object') return { powody: ['brak raportu wedlug schematu'], zatrzymaj };
  if (!Array.isArray(r.dowody) || !r.dowody.length) p.push('brak dowodow');
  else if (!r.dowody.some((d) => /->|=>|:/.test(String(d)))) p.push('dowody nie maja postaci "polecenie -> wynik"');
  if (r.status !== 'OK') { p.push(`status ${r.status}`); if (r.status === 'BLOKADA') zatrzymaj = true; }
  // E020 (ADR 0020): self-review roli kompletny, z dowodem, bez NIE
  if (stan.rola) { try { const k = JSON.parse(readFileSync(path.join(root, 'kontrakty', `${stan.rola}.json`), 'utf8')); const sr = Array.isArray(r.self_review) ? r.self_review : []; for (const pk of k.samokontrola ?? []) { const x = sr.find((y) => y.punkt === pk.id); if (!x) p.push(`self_review: brak punktu ${pk.id}`); else if (x.wynik === 'NIE') p.push(`self_review: ${pk.id} = NIE`); else if (!x.dowod || x.dowod.length < 4) p.push(`self_review: ${pk.id} bez dowodu`); } } catch {} }
  if (stan.schemat === 'analiza' && !(r.kryteria?.length >= 1)) p.push('brak kryteriow');
  if (stan.schemat === 'implementacja') { if (r.testy?.status !== 'PASS') p.push(`testy ${r.testy?.status ?? 'brak'}`); if (!r.zmienione_pliki?.length) p.push('brak zmienionych plikow'); }
  if (stan.schemat === 'testy') { if (r.testy?.status !== 'PASS') p.push(`testy ${r.testy?.status ?? 'brak'}`); if (r.kryteria_fail > 0) { p.push(`kryteria FAIL: ${r.kryteria_fail}`); zatrzymaj = true; } }
  if (stan.schemat === 'review' && r.werdykt !== 'OK') { p.push(`werdykt ${r.werdykt}: ${(r.uwagi ?? []).slice(0, 3).join(' | ')}`); zatrzymaj = true; }
  return { powody: p, zatrzymaj };
}
const szablon = (tekst, dane) => tekst.replace(/\{\{(\w+)\}\}/g, (_, k) => dane[k] ?? '(brak)');

// ---------- rollback przez Git ----------
export function rollback(dir, shaPrzed) {
  const cofniete = [];
  // bez trim() na wyjsciu: pierwsza linia " M plik" tracila spacje i sciezka gubila pierwszy znak ("rc/main/..."; blad znaleziony proba PLAT-5, 3.12.2026)
  const st = spawnSync('git', ['status', '--porcelain'], { cwd: dir, encoding: 'utf8' });
  for (const linia of String(st.stdout ?? '').split(/\r?\n/).filter((l) => l.trim())) {
    const m = /^(..)\s(.*)$/.exec(linia); if (!m) continue;
    const kod = m[1], plik = m[2].replace(/^"|"$/g, '');
    if (kod === '??') { rmSync(path.join(dir, plik), { recursive: true, force: true }); cofniete.push(`usunieto ${plik}`); }
    else { git(dir, 'checkout', '--', plik); cofniete.push(`przywrocono ${plik}`); }
  }
  const head = git(dir, 'rev-parse', 'HEAD').out;
  if (shaPrzed && head !== shaPrzed) { git(dir, 'reset', '--hard', shaPrzed); cofniete.push(`reset ${head.slice(0, 7)} -> ${shaPrzed.slice(0, 7)}`); }
  return cofniete;
}

// ---------- --check ----------
if (args.includes('--check')) {
  const kat = path.join(root, 'workflows'); let zle = 0;
  const pliki = existsSync(kat) ? readdirSync(kat).filter((f) => f.endsWith('.json')) : [];
  if (!pliki.length) { console.log('workflow: brak definicji w workflows/'); process.exit(1); }
  for (const f of pliki) { try { const d = JSON.parse(readFileSync(path.join(kat, f), 'utf8')); const p = sprawdzDefinicje(d); if (p.length) { zle++; console.log(`workflow: ${f}: ${p.join('; ')}`); } else console.log(`workflow: ${f}: ${d.stany.length} stanow (${d.stany.map((s) => s.id).join(' -> ')} -> ${d.koniec}) ok`); } catch (e) { zle++; console.log(`workflow: ${f}: ${e.message}`); } }
  process.exit(zle ? 1 : 0);
}

// ---------- checkpoint ----------
const [cel, ...reszta] = pozycyjne;
if (!cel) blad('uzycie: node sdk/workflow.mjs <identyfikator|projekt> "<zadanie>" | --wznow | --check');
let ctx; try { ctx = przygotuj(cel, { log: info }); } catch (e) { blad(e.message); }
const nazwaWf = opt('--workflow', 'zadanie'); let def; try { def = czytajWorkflow(nazwaWf); } catch (e) { blad(e.message); }
const zadanieId = ctx.zadanieId ?? 'zadanie';
const katCp = path.join(ctx.runtime, 'workflow'); mkdirSync(katCp, { recursive: true });
const plikCp = path.join(katCp, `${zadanieId}.json`);
const zapisz = (cp) => { cp.zapis = new Date().toISOString(); const tmp = plikCp + '.tmp'; writeFileSync(tmp, JSON.stringify(cp, null, 1) + '\n'); renameSync(tmp, plikCp); };
const teraz = () => new Date().toISOString();
let cp = existsSync(plikCp) ? JSON.parse(readFileSync(plikCp, 'utf8')) : null;
if (wznow) {
  if (!cp) blad(`brak checkpointu do wznowienia: ${plikCp}`);
  if (cp.wynik === 'GOTOWE') { info(`${zadanieId}: zadanie zakonczone (${cp.zakonczono}); nic do zrobienia, zadnej sesji nie uruchamiam`); console.log(JSON.stringify({ projekt: ctx.projekt, zadanie: zadanieId, wynik: 'GOTOWE', nic_do_zrobienia: true, koszt_suma: cp.koszt_suma }, null, 1)); process.exit(0); }
  info(`wznowienie ${zadanieId}: ostatni stan ${cp.stan_biezacy} (${cp.stany[cp.stan_biezacy]?.status ?? '?'}), wynik poprzedni ${cp.wynik ?? 'brak'}`);
  if (cp.wynik === 'ZATRZYMANE') {
    const sz = cp.stany[cp.stan_biezacy];
    if (odblokuj && sz) { sz.proby_poprzednie = [...(sz.proby_poprzednie ?? []), ...sz.proby]; sz.proby = []; sz.status = 'nowy'; info(`${cp.stan_biezacy}: ODBLOKOWANY przez czlowieka (--odblokuj): licznik prob wyzerowany, historia ${sz.proby_poprzednie.length} prob zachowana`); }
    else info(`${cp.stan_biezacy}: zadanie ZATRZYMANE (${cp.powod}); bez --odblokuj licznik prob zostaje`);
  }
} else {
  if (cp && !odNowa) blad(`${zadanieId} ma juz checkpoint (${cp.wynik ?? cp.stan_biezacy}); uzyj --wznow albo --od-nowa`);
  if (cp) { const n = readdirSync(katCp).filter((f) => f.startsWith(`${zadanieId}.przebieg-`)).length + 1; renameSync(plikCp, path.join(katCp, `${zadanieId}.przebieg-${n}.json`)); info(`${zadanieId}: poprzedni przebieg zachowany jako ${zadanieId}.przebieg-${n}.json`); } // E023: --od-nowa nie kasuje historii (rachunek porownuje przebiegi)
  const tresc = reszta.join(' ').trim(); if (!tresc) blad('podaj tresc zadania');
  cp = { projekt: ctx.projekt, zadanie: zadanieId, workflow: nazwaWf, tresc, wersja: ctx.wersja, start: teraz(), wynik: null, powod: null, stan_biezacy: null, koszt_suma: 0, stany: {} };
}
const model = opt('--model', (wznow ? cp.model_jawny : null) ?? process.env.ASF_SDK_MODEL ?? undefined); // wznowienie trzyma model z pierwszego uruchomienia (bez tego przebieg z --model przechodzilby po bramce na tabele)
// E023 (ADR 0023): routing modeli. Jawne --model wylacza tabele (czlowiek wybral model sam). --klasa wymusza klase ryzyka.
const ROUTING = model ? null : czytajTabele();
if (ROUTING && !cp.routing) { const wym = opt('--klasa'); if (wym && !KLASY.includes(wym)) blad(`--klasa: ${KLASY.join(' | ')}`); cp.routing = wym ? { klasa: wym, powod: 'klasa wymuszona przez czlowieka (--klasa)' } : klasaRyzyka(ROUTING, cp.tresc); }
cp.model_jawny = model ?? null;
{ const sp = opt('--stop-przed'); if (sp) { if (!def.stany.some((x) => x.id === sp)) blad(`--stop-przed: nie ma stanu ${sp} (${def.stany.map((x) => x.id).join(', ')})`); cp.stop_przed = sp; } }
if (ROUTING) info(`routing modeli: klasa ryzyka ${cp.routing.klasa.toUpperCase()} · ${cp.routing.powod}`); else info(`routing modeli wylaczony: jawny model ${model}`);
if (ROUTING && !wznow) { const braki = przedStartem(ROUTING, cp.routing.klasa, [...new Set(def.stany.map((x) => x.rola).filter(Boolean))]); if (braki.length) { info('ZATRZYMANE przed startem, bez kosztu:'); for (const b of braki) console.log(`  ${b}`); info('uruchom: node scripts/asf.mjs modele --sprawdz'); process.exit(4); } }
// E024 (ADR 0024): wymagany wysilek master review sprawdzamy juz na starcie zadania, zeby nie placic za piec stanow, po ktorych audyt i tak nie ruszy
if (!wznow && def.stany.some((x) => x.typ === 'master-review')) { const M = czytajMaster(); const b = M.effort_wymagany ? sprawdzone({ model: M.model, effort: M.effort }) : null; if (b) { info('ZATRZYMANE przed startem, bez kosztu:'); console.log(`  master review: ${b}`); info(`uruchom: node scripts/asf.mjs modele --sprawdz --para ${M.model}/${M.effort}`); process.exit(4); } }
const dobor = (rola) => (ROUTING ? dobierz(ROUTING, rola, cp.routing.klasa) : null);
// E025 (ADR 0025): rejestr dowodow zadania. Nowe zadanie startuje tylko w projekcie przypietym do wydania z rejestrem dowodow, a silnik pracuje
// tylko wtedy, gdy konfiguracja w jego katalogu jest ta sama co w tym wydaniu (inaczej bramki silnika i testy rol liczylyby sie na roznych zasadach).
const PROFIL = ctx.rejestr?.profile ?? 'java-spring'; const KAT_DOW = katalogDowodow(ctx.runtime, zadanieId);
const MA_DOWODY = def.stany.some((x) => x.typ === 'dowody'); const WYDANIE = MA_DOWODY ? odciskWydania(root, ctx.wersja, PROFIL, nazwaWf) : null;
if (MA_DOWODY && !wznow) {
  if (!WYDANIE) { info('ZATRZYMANE przed startem, bez kosztu:'); console.log(`  projekt ${ctx.projekt} jest przypiety do wydania ${ctx.wersja}, ktore nie ma rejestru dowodow (albo brakuje tagu v${ctx.wersja})`); info(`uruchom: node scripts/asf.mjs upgrade ${ctx.projekt}`); process.exit(4); }
  cp.konfiguracja = { orkiestrator: WYDANIE.wersja, odcisk: WYDANIE.odcisk };
}
if (WYDANIE && cp.konfiguracja) { const rob = odciskKonfiguracji(zDysku(root), PROFIL, nazwaWf); if (rob.odcisk !== WYDANIE.odcisk) { const inne = Object.keys({ ...rob.pliki, ...WYDANIE.pliki }).filter((k) => rob.pliki[k] !== WYDANIE.pliki[k]); info('ZATRZYMANE przed startem, bez kosztu:'); console.log(`  konfiguracja w katalogu orkiestratora (${rob.odcisk.slice(0, 8)}) rozni sie od wydania ${WYDANIE.wersja} przypietego w projekcie (${WYDANIE.odcisk.slice(0, 8)}): ${inne.join(', ')}`); info(`cofnij zmiane albo wydaj wersje i podnies projekt (asf upgrade ${ctx.projekt})`); process.exit(4); } }
const Z_DOWODAMI = Boolean(cp.konfiguracja) && Boolean(WYDANIE); // checkpoint sprzed 0.25.0 dokancza sie po staremu
const dowodyDla = () => (Z_DOWODAMI ? { rekordy: czytajDowody(KAT_DOW), drzewo: odciskKodu(ctx.projektDir).drzewo, wydanie: WYDANIE, testy: (id) => listaTestow(KAT_DOW, id), konfig: (o) => mapaKonfiguracji(KAT_DOW, o) } : null);
// dane do szablonu promptu: TYLKO tresc zadania i adres checkpointu; raporty poprzednich stanow sesja pobiera narzedziem MCP checkpoint_workflow
// (prompt z kryteriami zawierajacymi numery zamowien ZAM-1 blokowal straznik-zadania: ZAM to klucz Jira innego projektu; proba 3.12.2026)
// 0.19.0 (ADR 0019): {{paczka}} = plugin profilu projektu (asf-profil-java | asf-profil-angular), {{skill_testy}} = skill testow profilu; prompty workflow nie wymieniaja Javy wprost
const PACZKI = { 'java-spring': ['asf-profil-java', 'testy-java'], angular: ['asf-profil-angular', 'testy-angular'] };
const daneSzablonu = () => ({ zadanie: cp.tresc, projekt: ctx.projekt, zadanie_id: zadanieId, paczka: PACZKI[ctx.rejestr?.profile]?.[0] ?? 'asf-profil-java', skill_testy: PACZKI[ctx.rejestr?.profile]?.[1] ?? 'testy-java' });
const kosztSuma = () => Number(Object.values(cp.stany).flatMap((s) => [...(s.proby_poprzednie ?? []), ...s.proby]).reduce((a, p) => a + (p.koszt ?? 0), 0).toFixed(4));

// ---------- silnik ----------
async function main() {
  cp.wynik = null; cp.powod = null;
  if (Z_DOWODAMI && !cp.punkt_startowy) { // E025: pierwszy rekord zadania = stan testow PRZED zmiana (czerwony test z wymagania ma tu kod wyjscia 1)
    info(`punkt startowy: testy przed zmiana (guardians/bramki.mjs ${ctx.projekt} --zadanie ${zadanieId} --tylko testy --zrodlo start)`);
    const r = spawnSync(process.execPath, [path.join(root, 'guardians', 'bramki.mjs'), ctx.projekt, '--zadanie', zadanieId, '--tylko', 'testy', '--zrodlo', 'start', '--json'], { cwd: root, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
    let w = null; try { w = JSON.parse(r.stdout); } catch {} const b = w?.bramki?.[0]; const t = b?.surefire ?? b?.junit;
    cp.punkt_startowy = b ? { rekord: b.rekord ?? null, status: b.status, exit: b.exit, tests: t?.tests ?? 0, failures: t?.failures ?? 0, errors: t?.errors ?? 0, drzewo: w.drzewo } : { rekord: null, status: 'BRAK', exit: null };
    info(`punkt startowy: ${cp.punkt_startowy.rekord ?? 'bez rekordu'} · exit ${cp.punkt_startowy.exit} · ${cp.punkt_startowy.status}${b ? ` · ${b.dowod[0] ?? ''}` : ''}`); zapisz(cp);
  }
  for (const stan of def.stany) {
    const s = (cp.stany[stan.id] ??= { status: 'nowy', proby: [] });
    if (s.status === 'zakonczony') { info(`${stan.id}: zakonczony (proba ${s.proby.length}, ${s.proby.at(-1)?.sha_po?.slice(0, 7) ?? ''}) -> pomijam`); continue; }
    cp.stan_biezacy = stan.id; const limitS = limity[stan.id] ?? stan.limit_s;
    if (cp.stop_przed === stan.id) { delete cp.stop_przed; cp.wynik = 'ZATRZYMANE'; cp.powod = `${stan.id}: zadanie czeka przed tym stanem na czlowieka (--stop-przed); dalej: ${stan.typ === 'master-review' ? `asf master ${zadanieId}` : `asf resume ${cel}`}`; break; } // 0.24.1: czlowiek chce obejrzec stan zadania przed wskazanym stanem
    if (stan.typ === 'bramki') { // E019 (ADR 0018): stan bez sesji: runner bramek jakosci; slowo (raport roli) przeciwko dowodowi (bramka)
      const proba = { nr: s.proby.length + 1, start: teraz(), sesja: null, sha_przed: git(ctx.projektDir, 'rev-parse', 'HEAD').out, wynik: null }; s.proby.push(proba); s.status = 'w_toku'; zapisz(cp);
      info(`${stan.id}: uruchamiam bramki jakosci (guardians/bramki.mjs ${ctx.projekt} --zadanie ${zadanieId})`);
      const r = spawnSync(process.execPath, [path.join(root, 'guardians', 'bramki.mjs'), ctx.projekt, '--zadanie', zadanieId, '--json'], { cwd: root, encoding: 'utf8' });
      let wynik = null; try { wynik = JSON.parse(r.stdout); } catch {}
      proba.koniec = teraz(); proba.koszt = 0;
      if (!wynik) { proba.wynik = `blad runnera: ${(r.stderr ?? '').trim().slice(-200)}`; s.status = 'nieudany'; cp.wynik = 'ZATRZYMANE'; cp.powod = `${stan.id}: ${proba.wynik}`; zapisz(cp); break; }
      for (const b of wynik.bramki) info(`${stan.id}: ${b.status.padEnd(9)} ${b.id.padEnd(13)} ${(b.czas_ms / 1000).toFixed(1)} s · ${b.dowod[0] ?? ''}`);
      // slowo przeciwko dowodowi: co twierdzil raport implementacji, co mowi bramka
      const rap = cp.stany.implementacja?.raport ?? null; const bt = wynik.bramki.find((b) => b.id === 'testy'); const bz = wynik.bramki.find((b) => b.id === 'zakres');
      const rozb = [];
      if (rap && bt && rap.testy?.status === 'PASS' && bt.status === 'FAIL') rozb.push({ twierdzenie: 'raport implementacji: testy PASS', dowod: `bramka testy: ${bt.dowod[0]}` });
      const srT = (rap?.self_review ?? []).find((x) => x.punkt === 'testy-uruchomione'); if (srT && srT.wynik === 'OK' && bt && bt.status === 'FAIL') rozb.push({ twierdzenie: `self-review developera: testy-uruchomione OK (${srT.dowod})`, dowod: `bramka testy: ${bt.dowod[0]}` });
      if (rap && bz && bz.status === 'FAIL') rozb.push({ twierdzenie: `raport implementacji: zmienione_pliki ${JSON.stringify(rap.zmienione_pliki ?? [])}`, dowod: `bramka zakres: ${bz.dowod.slice(1).join(', ')}` });
      s.bramki = { status: wynik.status, hash_drzewa: wynik.hash_drzewa, drzewo: wynik.drzewo ?? null, konfiguracja: wynik.konfiguracja ?? null, plik: path.relative(root, path.join(ctx.runtime, 'bramki', 'ostatnie.json')).replace(/\\/g, '/'), bramki: wynik.bramki.map((b) => ({ id: b.id, status: b.status, czas_ms: b.czas_ms, dowod: b.dowod.slice(0, 4), rekord: b.rekord ?? null })) };
      if (rozb.length) { s.rozbieznosc = rozb; for (const x of rozb) info(`${stan.id}: ROZBIEZNOSC · ${x.twierdzenie} · ${x.dowod}`); }
      if (wynik.status === 'PASS') { proba.wynik = 'OK'; proba.sha_po = proba.sha_przed; s.status = 'zakonczony'; s.raport = { status: 'OK', bramki: wynik.bramki.map((b) => `${b.id}: ${b.status}`), dowody: wynik.bramki.map((b) => `${b.polecenie} -> ${b.dowod[0] ?? b.status}${b.rekord ? ` (${b.rekord})` : ''}`) }; zapisz(cp); info(`${stan.id}: PRZYJETY -> checkpoint ${s.proby.length}`); continue; }
      const zle = wynik.bramki.filter((b) => b.status === 'FAIL').map((b) => `${b.id} (${b.dowod[0] ?? ''})`);
      proba.wynik = `FAIL: ${zle.join('; ')}`; s.status = 'nieudany'; cp.wynik = 'ZATRZYMANE'; cp.powod = `${stan.id}: nie przeszly: ${zle.join('; ')}${rozb.length ? ' · ROZBIEZNOSC raportu z bramka' : ''} (naprawa i ponowne bramki: E026)`; zapisz(cp); break;
    }
    if (stan.typ === 'dowody') { // E025 (ADR 0025): stan bez sesji: czysta kopia + walidacja rekordow; twierdzenia rol przeciwko rekordom, rekordy przeciwko kodowi i konfiguracji
      const stop = (powod) => { s.status = 'nieudany'; cp.wynik = 'ZATRZYMANE'; cp.powod = `${stan.id}: ${powod}`; cp.koszt_suma = kosztSuma(); zapisz(cp); };
      if (!Z_DOWODAMI) { s.status = 'zakonczony'; s.proby.push({ nr: s.proby.length + 1, start: teraz(), koniec: teraz(), sesja: null, koszt: 0, wynik: 'OK' }); s.raport = { status: 'OK', dowody: ['checkpoint sprzed rejestru dowodow (wydanie < 0.25.0) -> SPRZED_DOWODOW: stan pominiety'] }; zapisz(cp); info(`${stan.id}: zadanie rozpoczete przed rejestrem dowodow -> stan pominiety (SPRZED_DOWODOW)`); continue; }
      if (s.status === 'nieudany' && s.proby.length >= stan.maks_prob) { cp.wynik = 'ZATRZYMANE'; cp.powod = `${stan.id}: ${s.proby.at(-1)?.wynik} (po naprawie: asf gates ${ctx.projekt} --zadanie ${zadanieId}, potem asf resume ${cel} --odblokuj)`; break; }
      const proba = { nr: s.proby.length + 1, start: teraz(), sesja: null, sha_przed: git(ctx.projektDir, 'rev-parse', 'HEAD').out, wynik: null }; s.proby.push(proba); s.status = 'w_toku'; zapisz(cp);
      const REG = czytajReguly(root); const lista = REG.czysta_kopia?.bramki?.[PROFIL] ?? []; const h0 = hashDrzewa(ctx.projektDir);
      if (lista.length && (!cp.routing?.klasa || (REG.czysta_kopia?.klasy ?? []).includes(cp.routing.klasa))) { // ten sam kod poza katalogiem roboczym: bez plikow, ktorych Git nie widzi
        const kopia = path.join(KAT_DOW, 'kopia'); info(`${stan.id}: czysta kopia projektu (klon HEAD + zmienione i nowe pliki) · bramki: ${lista.join(', ')}`);
        try { const k = czystaKopia(ctx.projektDir, kopia); const r = bramkiWKopii({ projekt: ctx.projekt, zadanie: zadanieId, kopia, zrodlo: 'czysta-kopia', lista }); info(`${stan.id}: kopia ma ${k.pliki} zmienionych plikow`); for (const b of r?.bramki ?? []) info(`${stan.id}: ${b.status.padEnd(9)} ${b.id.padEnd(13)} ${(b.czas_ms / 1000).toFixed(1)} s · ${b.rekord ?? '-'} · ${b.dowod[0] ?? ''}`); if (!r) info(`${stan.id}: runner w czystej kopii nie oddal wyniku`); }
        catch (e) { info(`${stan.id}: czysta kopia: ${e.message}`); } finally { rmSync(kopia, { recursive: true, force: true, maxRetries: 5 }); }
      } else info(`${stan.id}: klasa ryzyka ${cp.routing?.klasa}: czysta kopia nie jest wymagana`);
      const v = walidujZadanie({ kat: KAT_DOW, cp, projektDir: ctx.projektDir, repo: root, wersja: ctx.wersja, profil: PROFIL });
      for (const l of tabela(v)) info(`${stan.id}: ${l}`); for (const x of v.pominiete) info(`${stan.id}: POMINIETY      ${x.id}: ${x.opis}`); for (const x of v.problemy) info(`${stan.id}: NIEWAZNE       ${x.kod} · ${x.opis}`);
      proba.koniec = teraz(); proba.koszt = 0; s.dowody = { status: v.status, drzewo: v.drzewo, hash_drzewa: h0, konfiguracja: v.wydanie, rekordow: v.rekordow, liczniki: v.liczniki, wiersze: v.wiersze, problemy: v.problemy, pominiete: v.pominiete };
      if (hashDrzewa(ctx.projektDir) !== h0) { proba.wynik = 'katalog roboczy zmienil sie w trakcie sprawdzania dowodow'; stop(proba.wynik); break; }
      if (v.status !== 'WAZNE') { proba.wynik = `NIEWAZNE: ${v.problemy.slice(0, 3).map((x) => `${x.kod} · ${x.opis}`).join('; ')}`; info(`${stan.id}: ${podsumowanie(v)}`); stop(proba.wynik); break; }
      proba.wynik = 'OK'; proba.sha_po = proba.sha_przed; proba.drzewo = v.drzewo; s.status = 'zakonczony';
      s.raport = { status: 'OK', tabela: v.wiersze.map((x) => `${x.status} · ${x.co} · ${x.rekord}${x.status === 'OCENA' ? ' · ' + x.uwaga : ''}`), dowody: [`asf dowody ${zadanieId} --sprawdz -> ${podsumowanie(v)}`, `drzewo kodu -> ${v.drzewo}`, `konfiguracja wydania ${v.wydanie?.wersja} -> ${v.wydanie?.odcisk}`] };
      cp.koszt_suma = kosztSuma(); zapisz(cp); info(`${stan.id}: PRZYJETY · ${podsumowanie(v)} -> checkpoint ${s.proby.length}`); continue;
    }
    if (stan.typ === 'review-niezalezne') { // E021 (ADR 0021): trzy slepe review + walidacja uwag testem; werdykt liczy kod
      const stop = (powod) => { s.status = 'nieudany'; cp.wynik = 'ZATRZYMANE'; cp.powod = `${stan.id}: ${powod}`; cp.koszt_suma = kosztSuma(); zapisz(cp); };
      const przyjmij = (w) => { s.status = 'zakonczony'; s.raport = { status: 'OK', werdykt: w.werdykt, uwagi: w.uwagi.map((u) => `${u.id} [${u.soczewka}] ${u.plik}:${u.linia} ${u.status}: ${u.tytul}`), dowody: w.uwagi.filter((u) => u.test).map((u) => `${u.test.polecenie} -> ${u.status}`).concat(`hash drzewa -> ${w.hash_drzewa}`) }; s.proby.at(-1).wynik = 'OK'; s.proby.at(-1).sha_po = git(ctx.projektDir, 'rev-parse', 'HEAD').out; cp.koszt_suma = kosztSuma(); zapisz(cp); info(`${stan.id}: PRZYJETY -> checkpoint ${s.proby.length}`); };
      const opisz = (w) => w.werdykt === 'NIEWAZNE' ? `review niewazne: ${w.powod}` : `${w.werdykt}: ${w.uwagi.filter((u) => ['POTWIERDZONA', 'DO_CZLOWIEKA'].includes(u.status)).map((u) => `${u.id} ${u.status} ${u.tytul}`).join(' | ')}`;
      if (Object.keys(decyzje).length) { // decyzja czlowieka dotyczy istniejacego wyniku: zadnej nowej sesji, ale tylko dla tego samego drzewa
        if (!s.review) { stop('nie ma uwag do rozstrzygniecia'); break; }
        if (hashDrzewa(ctx.projektDir) !== s.review.hash_drzewa) { stop('kod zmienil sie po review; decyzja dotyczy innej wersji, potrzebne nowe review (--odblokuj)'); break; }
        if (!s.proby.length) s.proby.push(s.proby_poprzednie.at(-1));
        rozstrzygnij(s.review, decyzje); info(`${stan.id}: decyzje czlowieka ${JSON.stringify(decyzje)} -> ${s.review.werdykt}`);
        if (s.review.werdykt === 'OK') { przyjmij(s.review); continue; } stop(opisz(s.review)); break;
      }
      if (s.status === 'nieudany' && s.proby.length >= stan.maks_prob) { cp.wynik = 'ZATRZYMANE'; cp.powod = `${stan.id}: ${s.proby.at(-1)?.wynik} (--rozstrzygnij U5=odrzucona albo --odblokuj)`; break; }
      const autorzy = def.stany.filter((x) => x.schemat === 'implementacja').flatMap((x) => [...(cp.stany[x.id]?.proby_poprzednie ?? []), ...(cp.stany[x.id]?.proby ?? [])].map((p) => p.sesja)).filter(Boolean);
      const bram = def.stany.filter((x) => x.typ === 'bramki').map((x) => cp.stany[x.id]?.bramki).find(Boolean); const h = hashDrzewa(ctx.projektDir);
      if (bram && bram.hash_drzewa !== h) { stop(`kod zmienil sie po bramkach (${bram.hash_drzewa} -> ${h})`); break; }
      const proba = { nr: s.proby.length + 1, start: teraz(), sesja: null, sha_przed: git(ctx.projektDir, 'rev-parse', 'HEAD').out, wynik: null }; s.proby.push(proba); s.status = 'w_toku'; zapisz(cp);
      let w; try { w = await review({ ctx, zadanieId, tresc: cp.tresc, kryteria: def.stany.filter((x) => x.schemat === 'analiza').flatMap((x) => cp.stany[x.id]?.raport?.kryteria ?? []), autorzy, model: dobor('reviewer')?.model ?? model, effort: dobor('reviewer')?.effort, log: (m) => info(`${stan.id}: ${m}`) }); } catch (e) { proba.koniec = teraz(); proba.wynik = `blad: ${e.message}`; stop(proba.wynik); break; }
      const dz = dziennikAutora(ctx.runtime, autorzy, ctx.projektDir); w.dziennik_autora = { ...dz, poza_zmiana: dz.pliki.filter((p) => !w.pliki.includes(p)), bez_wpisu: w.pliki.filter((p) => !dz.pliki.includes(p)) };
      info(`${stan.id}: dziennik autora (${autorzy.length} sesji, ${dz.wpisow} wpisow): zapisane ${dz.pliki.join(', ') || 'brak'} · w diffie bez wpisu: ${w.dziennik_autora.bez_wpisu.join(', ') || 'brak'}`);
      proba.koniec = teraz(); proba.koszt = w.koszt; proba.sesje = w.recenzje.map((r) => r.sesja).concat(w.walidacja?.sesja ?? []); proba.wynik = opisz(w); s.review = w;
      { const zr = dobor('reviewer') ?? { model: model ?? null, effort: null }; const ses = [...w.recenzje, ...(w.walidacja ? [w.walidacja] : [])]; const modele = [...new Set(ses.flatMap((r) => [r.model, ...Object.entries(r.uzyte ?? {}).filter(([, c]) => c > 0).map(([m]) => m)]).filter(Boolean))]; const uzyte = {}; for (const r of ses) for (const [m, c] of Object.entries(r.uzyte ?? {})) uzyte[m] = Number(((uzyte[m] ?? 0) + c).toFixed(4)); const wys = [...new Set(ses.flatMap((r) => r.wysilki ?? []))];
        proba.model = { zadany: zr.model, effort_zadany: zr.effort, model: modele.join(', '), effort: wys.join(', ') || null, modele, uzyte }; info(`${stan.id}: modele reviewerow: ${modele.filter((m) => zgodnyModel(zr.model, m) || !pomocniczy(ROUTING ?? {}, m)).join(', ') || '-'} (zadany ${zr.model}, wysilek ${zr.effort})`); const inne = !ROUTING ? [] : ses.flatMap((r) => kontrola(ROUTING, { model: zr.model }, { model: r.model }, { modelUsage: Object.fromEntries(Object.entries(r.uzyte ?? {}).map(([m, c]) => [m, { costUSD: c }])) }, []).powody); const innyW = wys.filter((x) => x !== zr.effort); if (ROUTING && (inne.length || innyW.length)) { stop(`rozbieznosc modelu w review: zadany ${zr.model}/${zr.effort}; ${[...inne, ...innyW.map((x) => `sesja pracowala na wysilku ${x}`)].join('; ')} (decyzja czlowieka)`); break; } }
      if (w.werdykt === 'OK') { przyjmij(w); continue; }
      stop(opisz(w)); break;
    }
    if (stan.typ === 'master-review') { // E024 (ADR 0024): koncowy audyt glownego agenta; wymagany wysilek mierzony hakiem, werdykt liczy kod
      const stop = (powod) => { s.status = 'nieudany'; cp.wynik = 'ZATRZYMANE'; cp.powod = `${stan.id}: ${powod}`; cp.koszt_suma = kosztSuma(); zapisz(cp); };
      if (s.status === 'nieudany' && s.proby.length >= stan.maks_prob) { cp.wynik = 'ZATRZYMANE'; cp.powod = `${stan.id}: ${s.proby.at(-1)?.wynik} (ponowny audyt: asf master ${zadanieId})`; break; }
      const M = czytajMaster(); const stanyPrzed = def.stany.slice(0, def.stany.indexOf(stan));
      const proba = { nr: s.proby.length + 1, start: teraz(), sesja: null, sha_przed: git(ctx.projektDir, 'rev-parse', 'HEAD').out, wynik: null }; s.proby.push(proba); s.status = 'w_toku'; zapisz(cp);
      info(`${stan.id}: master review · model ${M.model} · wysilek ${M.effort}${M.effort_wymagany ? ' wymagany' : ''} · kontrola przed startem`);
      const odmowy = przedStartemMaster({ def: M, cp, stanyPrzed, hash: hashDrzewa(ctx.projektDir), raportTestow: raportTestowProjektu(M, ctx.rejestr?.profile, ctx.projektDir) });
      if (odmowy.length) { proba.koniec = teraz(); proba.koszt = 0; proba.wynik = `odmowa przed startem: ${odmowy.join('; ')}`; info(`${stan.id}: ODMOWA PRZED STARTEM, bez kosztu:`); for (const o of odmowy) console.error(`  ${o}`); stop(proba.wynik); break; }
      let w; try { w = await master({ ctx, cp, def: M, stanyPrzed, zadanieId, tabela: ROUTING ?? czytajTabele(), log: (m) => info(`${stan.id}: ${m}`), onInit: (id) => { proba.sesja = id; zapisz(cp); } }); } catch (e) { proba.koniec = teraz(); proba.wynik = `blad: ${e.message}`; stop(proba.wynik); break; }
      proba.koniec = teraz(); proba.koszt = w.koszt; proba.tury = w.tury; proba.sesja = w.sesja; proba.model = w.model; proba.wynik = w.werdykt === 'ZATWIERDZONE' ? 'OK' : `${w.werdykt}: ${w.powod}`;
      s.master = { werdykt: w.werdykt, powod: w.powod, tresc: w.tresc, hash_drzewa: w.hash_drzewa, kiedy: w.kiedy, plik: w.plik, ustalenia: w.ustalenia, braki: w.braki };
      if (w.werdykt !== 'ZATWIERDZONE') { stop(`${w.werdykt}: ${w.powod}`); break; }
      proba.sha_po = proba.sha_przed; s.status = 'zakonczony'; s.raport = { status: 'OK', werdykt: w.werdykt, dowody: [`master review ${M.model}/${w.model.effort} -> ${w.werdykt}`, `hash drzewa -> ${w.hash_drzewa}`, `protokol -> ${w.plik}`] };
      cp.master = { werdykt: w.werdykt, hash_drzewa: w.hash_drzewa, model: w.model.model, effort: w.model.effort, sesja: w.sesja, kiedy: w.kiedy }; cp.koszt_suma = kosztSuma(); zapisz(cp); info(`${stan.id}: PRZYJETY -> checkpoint ${s.proby.length} · zatwierdzona wersja kodu ${w.hash_drzewa}`); continue;
    }
    for (;;) {
      let proba, resume = null, prompt;
      if (s.status === 'bramka' || s.status === 'w_toku') {
        proba = s.proby.at(-1); resume = proba?.sesja ?? null;
        if (!resume) { info(`${stan.id}: przerwany bez identyfikatora sesji -> rollback i nowa proba`); proba.wynik = 'przerwany'; if (stan.rollback) proba.rollback = rollback(ctx.projektDir, proba.sha_przed); s.status = 'nieudany'; continue; }
        proba.wznowienia = (proba.wznowienia ?? 0) + 1;
        if (s.status === 'bramka') s.zgoda = { sesja: resume, czas: teraz() }; // zgoda czlowieka dotyczy stanu zadania, nie jednej sesji: kolejne proby tego stanu ja dziedzicza
        prompt = s.status === 'bramka'
          ? 'Zgoda udzielona przez człowieka. Kontynuuj od miejsca, w którym sesja się zatrzymała, i na koniec oddaj raport według schematu.'
          : 'Sesja została przerwana (proces silnika workflow zginął w trakcie pracy). Sprawdź stan repozytorium (git status, git diff), dokończ tylko ten stan workflow i oddaj raport według schematu z dowodami.';
        info(`${stan.id}: ${s.status === 'bramka' ? 'po zgodzie' : 'po awarii'} wznawiam sesje ${resume} (proba ${proba.nr}, wznowienie ${proba.wznowienia})`);
      } else {
        if (s.proby.length >= stan.maks_prob) { cp.wynik = 'ZATRZYMANE'; cp.powod = `${stan.id}: wyczerpane proby (${stan.maks_prob}); ostatnia: ${s.proby.at(-1)?.wynik}`; break; }
        proba = { nr: s.proby.length + 1, start: teraz(), sesja: null, sha_przed: git(ctx.projektDir, 'rev-parse', 'HEAD').out, wynik: null, limit_s: limitS };
        s.proby.push(proba); prompt = szablon(stan.prompt, daneSzablonu());
        const d0 = dobor(stan.rola); info(`${stan.id}: proba ${proba.nr}/${stan.maks_prob} · limit ${limitS} s · budzet ${budzety[stan.id] ?? d0?.budzet_usd ?? stan.budzet_usd ?? '-'} USD · rola ${stan.rola}${d0 ? ` · model ${d0.model} · wysilek ${d0.effort}` : ''}`);
      }
      s.status = 'w_toku'; zapisz(cp);
      const d0b = dobor(stan.rola); const d = d0b && budzety[stan.id] ? { ...d0b, budzet_usd: budzety[stan.id] } : d0b; const nies = d && sprawdzone(d); // E023: do pracy ida tylko pary sprawdzone prawdziwa sesja (asf modele --sprawdz)
      if (nies) { proba.koniec = teraz(); proba.koszt = 0; proba.wynik = `obsluga modelu: ${nies}`; s.status = 'nieudany'; cp.wynik = 'ZATRZYMANE'; cp.powod = `${stan.id}: ${nies}; uruchom: node scripts/asf.mjs modele --sprawdz`; cp.koszt_suma = kosztSuma(); zapisz(cp); info(`${stan.id}: ${cp.powod}`); break; }
      // subagent bez pola model w karcie dziedziczy model przez CLAUDE_CODE_SUBAGENT_MODEL; karta z polem model wygrywa (doctor pilnuje zgodnosci z tabela)
      const out = await sesja(ctx, { prompt, schema: SCHEMATY[stan.schemat], resume, model: d?.model ?? model, effort: d?.effort, limitS, budzetUsd: d?.budzet_usd ?? budzety[stan.id] ?? stan.budzet_usd, log: info, opcje: d ? { env: { ...ctx.env, CLAUDE_CODE_SUBAGENT_MODEL: d.model } } : {}, onInit: (id) => {
        proba.sesja = id; zapisz(cp);
        if (!resume && stan.bramka && s.zgoda) { const kat = path.join(ctx.runtime, 'zgody'); mkdirSync(kat, { recursive: true }); writeFileSync(path.join(kat, `${id}.json`), JSON.stringify({ session_id: id, projekt: ctx.projekt, kto: 'workflow', przeniesiona_z: s.zgoda.sesja, zadanie: zadanieId, stan: stan.id, kiedy: teraz() }, null, 2)); info(`${stan.id}: zgoda czlowieka z sesji ${s.zgoda.sesja.slice(0, 8)} przeniesiona na probe ${proba.nr} (sesja ${id.slice(0, 8)})`); }
      } });
      proba.koniec = teraz(); if (out.result) { proba.koszt = out.result.total_cost_usd; proba.tury = out.result.num_turns; info(`${stan.id}: ${podsumuj(out.result)}`); }
      if (!d && out.init) proba.model = kontrola({ modele_pomocnicze: czytajTabele().modele_pomocnicze ?? [] }, { model: model ?? out.init.model }, out.init, out.result, out.wysilki); // bez tabeli: tylko zapis do rachunku
      if (d && out.init) { // E023: czy pracowal zadany model i wysilek; rozbieznosc zatrzymuje zadanie bez ponawiania
        proba.model = kontrola(ROUTING, d, out.init, out.result, out.wysilki); info(`${stan.id}: model ${proba.model.model} · wysilek ${proba.model.effort ?? 'nie podany'} · rachunek ${Object.entries(proba.model.uzyte).map(([m, c]) => `${m} ${c} USD`).join(', ') || '-'}`);
        if (!proba.model.zgodne) { proba.wynik = `rozbieznosc modelu: ${proba.model.powody.join('; ')}`; if (stan.rollback) proba.rollback = rollback(ctx.projektDir, proba.sha_przed); s.status = 'nieudany'; cp.wynik = 'ZATRZYMANE'; cp.powod = `${stan.id}: ${proba.wynik} (decyzja czlowieka)`; cp.koszt_suma = kosztSuma(); zapisz(cp); info(`${stan.id}: ROZBIEZNOSC MODELU -> zadanie zatrzymane`); break; }
      }
      if (out.result?.deferred_tool_use) {
        proba.wynik = 'bramka'; s.status = 'bramka'; cp.wynik = 'BRAMKA'; cp.powod = `${stan.id}: delegacja do ${stan.rola} czeka na zgode czlowieka`; cp.koszt_suma = kosztSuma(); zapisz(cp);
        info(`BRAMKA: node scripts/zgoda.mjs ${ctx.projekt} ${proba.sesja} · potem: asf resume ${cel}`); console.log(JSON.stringify(streszczenie(), null, 1)); process.exit(3);
      }
      if (out.result && out.result.num_turns === 0 && !out.przerwane && (out.result.total_cost_usd ?? 0) < 0.001 && !out.result.structured_output) { /* E020: po wewnetrznym ponowieniu structured output num_turns bywa 0 mimo pracy; prompt zablokowany = zero kosztu i zero raportu */ proba.wynik = 'sesja bez tury (prompt odrzucony przez hook UserPromptSubmit?)'; s.status = 'nieudany'; cp.wynik = 'ZATRZYMANE'; cp.powod = `${stan.id}: sesja zakonczyla sie bez tury; ponawianie tego samego promptu nie ma sensu (sprawdz dziennik audytu: straznik-zadania)`; break; }
      if (out.result?.subtype === 'error_max_budget_usd' || /maximum budget|Budget limit reached/i.test(out.blad ?? '')) proba.wynik = 'budzet'; // E023: SDK zglasza przekroczony budzet takze jako blad procesu
      else if (out.przerwane === 'limit') proba.wynik = 'limit';
      else if (out.przerwane === 'blad') proba.wynik = `blad: ${out.blad}`;
      else if (!out.result || out.result.subtype !== 'success') proba.wynik = out.result?.subtype === 'error_max_budget_usd' ? 'budzet' : (out.result?.subtype ?? 'brak wyniku');
      else if (out.result.is_error === true) proba.wynik = 'sesja zglosila blad (is_error) mimo wyniku success'; // E025: docs (Agent SDK): is_error bywa prawda takze przy subtype success
      else {
        const raport = out.result.structured_output; const { powody, zatrzymaj } = sprawdzRaport(stan, raport, ['implementacja', 'testy'].includes(stan.schemat) ? dowodyDla() : null);
        if (!powody.length && ROUTING && stan.schemat === 'analiza') { const nowa = podniesKlase(ROUTING, cp.routing, cp.tresc, raport.pliki ?? []); if (nowa !== cp.routing) { cp.routing = nowa; info(`routing modeli: klasa podniesiona do ${nowa.klasa.toUpperCase()} · ${nowa.powod}`); } }
        if (!powody.length) { proba.wynik = 'OK'; proba.sha_po = git(ctx.projektDir, 'rev-parse', 'HEAD').out; proba.zmiany = git(ctx.projektDir, 'status', '--porcelain').out.split(/\r?\n/).filter(Boolean); if (Z_DOWODAMI) { proba.drzewo = odciskKodu(ctx.projektDir).drzewo; proba.dowod = raport.testy?.dowod ?? null; } s.status = 'zakonczony'; s.raport = raport; cp.koszt_suma = kosztSuma(); zapisz(cp); info(`${stan.id}: PRZYJETY -> checkpoint ${s.proby.length}`); break; }
        proba.wynik = `odrzucony: ${powody.join('; ')}`; s.raport_odrzucony = raport;
        if (zatrzymaj) { s.status = 'nieudany'; cp.wynik = 'ZATRZYMANE'; cp.powod = `${stan.id}: ${powody.join('; ')} (decyzja czlowieka)`; break; }
      }
      // porazka proby: rollback (gdy stan zmienia repozytorium), potem kolejna proba albo ZATRZYMANE
      if (stan.rollback) { proba.rollback = rollback(ctx.projektDir, proba.sha_przed); info(`${stan.id}: rollback -> ${proba.rollback.length ? proba.rollback.join(', ') : 'nic do cofniecia'}`); }
      s.status = 'nieudany'; cp.koszt_suma = kosztSuma(); zapisz(cp);
      info(`${stan.id}: proba ${proba.nr} NIEUDANA (${proba.wynik})`);
      if (ROUTING && proba.wynik === 'budzet') { cp.wynik = 'ZATRZYMANE'; cp.powod = `${stan.id}: budzet ${d?.budzet_usd ?? stan.budzet_usd} USD wyczerpany (model ${d?.model}, wysilek ${d?.effort}); silnik nie ponawia i nie zmienia modelu (decyzja czlowieka)`; break; }
    }
    if (cp.wynik === 'ZATRZYMANE') break;
  }
  if (!cp.wynik) { cp.wynik = 'GOTOWE'; cp.stan_biezacy = def.koniec; cp.zakonczono = teraz(); }
  cp.koszt_suma = kosztSuma(); zapisz(cp);
  console.log(JSON.stringify(streszczenie(), null, 1));
  info(`${cp.wynik}${cp.powod ? ': ' + cp.powod : ''} · koszt ${cp.koszt_suma} USD · checkpoint ${path.relative(root, plikCp).replace(/\\/g, '/')}`);
  process.exit(cp.wynik === 'GOTOWE' ? 0 : 4);
}
const streszczenie = () => ({ projekt: cp.projekt, zadanie: cp.zadanie, workflow: cp.workflow, wynik: cp.wynik, stan_biezacy: cp.stan_biezacy, powod: cp.powod, koszt_suma: cp.koszt_suma, stany: Object.fromEntries(Object.entries(cp.stany).map(([k, v]) => [k, { status: v.status, proby: v.proby.length, ostatnia: v.proby.at(-1)?.wynik ?? null, sesja: v.proby.at(-1)?.sesja ?? null }])) });
main().catch((e) => blad(e?.message ?? String(e)));
