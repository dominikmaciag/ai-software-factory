// workflow.mjs - silnik workflow (E018, ADR 0017): maszyna stanow zadania z checkpointem po kazdym stanie, retry, limitem czasu,
// budzetem, rollbackiem przez Git i wznowieniem przerwanego zadania. Definicja: workflows/<nazwa>.json. Kazdy stan = jedna sesja z kodu
// (sdk/sesja.mjs) z wlasnym schematem raportu. Jedyna pamiec zadania to plik runtime/<projekt>/workflow/<zadanie>.json.
// Uzycie:
//   node sdk/workflow.mjs <identyfikator|projekt> "<zadanie>" [--workflow zadanie] [--model M] [--limit <stan>=<sek>]... [--od-nowa] [--stop-przed <stan>]
//     --stop-przed <stan> (0.24.1): zadanie staje przed wskazanym stanem i czeka na czlowieka (np. przed master review: dalej asf master <zadanie>); zapamietane w checkpoincie do pierwszego zatrzymania
//   node sdk/workflow.mjs <identyfikator|projekt> --wznow [--odblokuj] [--rozstrzygnij U5=odrzucona]... [--limit <stan>=<sek>]...   (po bramce, po awarii; po ZATRZYMANE z --odblokuj = czlowiek zeruje licznik prob stanu)
//     --rundy N (0.26.0, E026): petla poprawek moze od tej chwili otworzyc najwyzej N kolejnych rund (tylko obniza limit z definicji; zostaje w checkpoincie)
//     --tury <stan>=<N> (0.26.0): limit tur sesji stanu na to jedno uruchomienie (tylko obniza maks_tur z definicji)
//     po ESKALACJI: --odblokuj daje petli nowe rundy (maks_rund z definicji), --rozstrzygnij rozstrzyga uwage bez testu
//     --zalatwione P1[,P2] (0.30.0, E030): razem z --odblokuj po ESKALACJI; czlowiek zalatwil otwarta pozycje poza petla (np. dopisal test wymagania),
//       pozycja schodzi z listy, a przy pustej liscie sprawdzenia ida od bramek bez sesji developera; decyzja z powodem zostaje w checkpoincie
//   node sdk/workflow.mjs --check
//   --json (0.26.2): streszczenie koncowe jako JSON takze w terminalu (w potoku i w pliku jest JSON-em zawsze)
//   --powod "<tekst>" (0.28.0, E028): --odblokuj i --rozstrzygnij sa decyzjami czlowieka i wymagaja powodu; decyzja zostaje w checkpoincie (decyzje[])
//   --na-zmianie (0.29.0, E029): nowe zadanie startuje mimo niezatwierdzonych zmian w katalogu projektu (bez tej flagi: ZATRZYMANE przed startem)
//   0.29.0 (E029, ADR 0029): jeden silnik na projekt (plik runtime/<projekt>/workflow/.blokada), uszkodzony zapis zadania = odmowa z nazwa pliku (kod 2),
//   wznowienie bierze workflow z zapisu zadania, cofniecie nieudanej proby zachowuje zmiany, ktore lezaly w drzewie przed proba
// Kody wyjscia: 0 GOTOWE (definicja ukonczenia spelniona), 3 BRAMKA (czeka na zgode czlowieka), 4 ZATRZYMANE, 5 ESKALACJA (petla poprawek oddala sprawe czlowiekowi),
//   6 NIEUKONCZONE (wszystkie stany przyjete, ale definicja ukonczenia niespelniona: E028, ADR 0028), 2 blad.
import { readFileSync, writeFileSync, mkdirSync, existsSync, renameSync, readdirSync, rmSync, statSync } from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { przygotuj, sesja, git, podsumuj, root } from './sesja.mjs';
import { czytajTabele, klasaRyzyka, podniesKlase, dobierz, kontrola, pomocniczy, zgodnyModel, sprawdzone, przedStartem, KLASY } from './modele.mjs';
import { review, rozstrzygnij, dziennikAutora, hashDrzewa, sprawdzReview } from './review.mjs';
import { czytajMaster, sprawdzMaster, przedStartemMaster, raportTestowProjektu, master } from './master.mjs';
import { katalogDowodow, czytajDowody, listaTestow, mapaKonfiguracji, sprawdzTwierdzenie, ocenKryterium, odciskKodu, odciskKonfiguracji, odciskWydania, zDysku, czytajReguly, walidujZadanie, czystaKopia, bramkiWKopii, tabela, podsumowanie } from '../guardians/dowody.mjs';
import { zdejmijZalatwione, nazwaPozycji, sprawdzPetle, decyzja, przygotujPetle, rundaOtwarta, ograniczRundy, otworzRunde, zamknijRunde, odblokujPetle, eskaluj, raportEskalacji, migawka, przywroc, przygotujTesty, dowodNaprawy, zapiszDowodNaprawy, zerujStany, indeksOd, indeksSprawdzen, doPowtorzenia, kosztPetli } from './petla.mjs';
import { zbadaj, uniewaznij, zapiszAkceptacje, przywrocAkceptacje, cudzaZmiana } from './swiezosc.mjs';
import { czytajDefinicje, sprawdzDefinicje as sprawdzDod, ocenZadanie, werdykt, streszczenie as streszczenieDod, zapiszProtokol, linie as linieDod } from './dod.mjs';
import { plikBlokerow, czytajZdarzenia, stanBlokerow, otworz, zdecyduj, otwarte, MIN_POWOD } from '../.claude/hooks/blokery.mjs';

process.env.ASF_LOG_PREFIX = 'workflow';
const info = (m) => console.error(`workflow: ${m}`);
const blad = (m) => { info(m); process.exit(2); };
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const wartosci = new Set(['--workflow', '--model', '--limit', '--rozstrzygnij', '--klasa', '--budzet', '--stop-przed', '--rundy', '--tury', '--wymaganie', '--powod', '--zalatwione']);
const pozycyjne = args.filter((a, i) => !a.startsWith('--') && !wartosci.has(args[i - 1]));
const wznow = args.includes('--wznow'), odNowa = args.includes('--od-nowa'), odblokuj = args.includes('--odblokuj');
const limity = Object.fromEntries(args.flatMap((a, i) => (a === '--limit' && args[i + 1] ? [args[i + 1].split('=')] : [])).map(([k, v]) => [k, Number(v)]));

const budzety = Object.fromEntries(args.flatMap((a, i) => (a === '--budzet' && args[i + 1] ? [args[i + 1].split('=')] : [])).map(([k, v]) => [k, Number(v)])); // E023: budzet stanu na to jedno uruchomienie (--budzet analiza=0.5)
const decyzje = Object.fromEntries(args.flatMap((a, i) => (a === '--rozstrzygnij' && args[i + 1] ? [args[i + 1].split('=')] : []))); // E021: decyzje czlowieka o uwagach bez testu
const zalatwione = String(opt('--zalatwione') ?? '').split(',').map((x) => x.trim()).filter(Boolean); // E030: pozycje eskalacji zalatwione przez czlowieka poza petla
const tury = Object.fromEntries(args.flatMap((a, i) => (a === '--tury' && args[i + 1] ? [args[i + 1].split('=')] : [])).map(([k, v]) => [k, Number(v)])); // E026: limit tur stanu na to jedno uruchomienie (--tury poprawka=1)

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
  // E028 (ADR 0028): workflow bez definicji ukonczenia nie przechodzi kontroli, bo silnik nie mialby jak wystawic wyniku GOTOWE
  if (!def.definicja_ukonczenia) p.push('brak pola definicja_ukonczenia (dod/<nazwa>.json)'); else { try { p.push(...sprawdzDod(czytajDefinicje(def.definicja_ukonczenia), def).map((x) => `dod/${def.definicja_ukonczenia}.json: ${x}`)); } catch (e) { p.push(e.message); } }
  for (const s of def.stany) {
    if (!s.id) { p.push('stan bez id'); continue; }
    if (ids.has(s.id)) p.push(`stan ${s.id} powtorzony`); ids.add(s.id);
    if (s.typ === 'bramki') { if (!(s.maks_prob >= 1)) p.push(`${s.id}: maks_prob musi byc >= 1`); continue; } // E019: stan bez sesji (runner bramek)
    if (s.typ === 'dowod-naprawy') { if (!(s.maks_prob >= 1)) p.push(`${s.id}: maks_prob musi byc >= 1`); continue; } // E026 (ADR 0026): stan bez sesji: testy pozycji z listy poprawek po poprawce; polozenie sprawdza sprawdzPetle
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
  for (const s of def.stany) if (s.maks_tur !== undefined && !(Number.isInteger(s.maks_tur) && s.maks_tur >= 1)) p.push(`${s.id}: maks_tur musi byc liczba calkowita >= 1`);
  p.push(...sprawdzPetle(def)); // E026 (ADR 0026): petla poprawek: limit rund, budzet, stan poprawki z migawka, wyzwalacze
  return p;
}
const STR = { type: 'string' }, LISTA = { type: 'array', items: { type: 'string' } }, STATUS = { type: 'string', enum: ['OK', 'BLOKADA', 'BLAD'] };
// E025 (ADR 0025): wynik testow w raporcie roli wskazuje rekord dowodu; liczby i status kod porownuje z rekordem
const TESTY = { type: 'object', additionalProperties: false, required: ['tests', 'failures', 'errors', 'status', 'dowod'], properties: { tests: { type: 'integer' }, failures: { type: 'integer' }, errors: { type: 'integer' }, status: { type: 'string', enum: ['PASS', 'FAIL', 'BRAK'] }, dowod: { type: 'string', description: 'numer rekordu dowodu z pola "dowod" w linii JSON skryptu skilla testow, np. D-0007; pusty tekst tylko wtedy, gdy skrypt nie podal numeru' } } };
const KRYTERIA = { type: 'array', description: 'E025: kazde kryterium akceptacji osobno, z podstawa oceny', items: { type: 'object', additionalProperties: false, required: ['nr', 'wynik', 'podstawa', 'test'], properties: { nr: { type: 'integer' }, wynik: { type: 'string', enum: ['PASS', 'FAIL'] }, podstawa: { type: 'string', enum: ['test', 'polecenie', 'ocena'], description: 'test = kryterium sprawdza wykonany test; polecenie = inne uruchomienie z rekordem; ocena = wniosek z czytania kodu, bez uruchomienia' }, test: { type: 'string', description: 'Klasa#metoda testu z ostatniego uruchomienia; pusty tekst, gdy podstawa to nie test' }, dowod: { type: 'string', description: 'numer rekordu, jesli inny niz w polu testy.dowod' } } } };
const SELF_REVIEW = { type: 'array', items: { type: 'object', additionalProperties: false, required: ['punkt', 'wynik', 'dowod'], properties: { punkt: STR, wynik: { type: 'string', enum: ['OK', 'NIE'] }, dowod: STR } }, description: 'E020: punkty samokontroli roli z kontraktu (SELF-REVIEW: w raporcie roli), kazdy z dowodem' };
export const SCHEMATY = {
  // E028 (ADR 0028): zalozenia sa polem wymaganym (lista moze byc pusta). Schemat wymusza obecnosc pola, nie jego prawdziwosc; kazda pozycja staje sie sprawa do decyzji czlowieka
  // E030 (ADR 0030): klasyfikacja i pliki sa polami wymaganymi. W ZWROTYF-30 raport bez nich wpisal klasyfikacje i liste plikow miedzy kryteria (16 pozycji zamiast 14), a bramka zakresu zostala pominieta
  analiza: { type: 'object', additionalProperties: false, required: ['status', 'klasyfikacja', 'kryteria', 'zalozenia', 'pliki', 'dowody', 'self_review'], properties: { self_review: SELF_REVIEW, status: STATUS, klasyfikacja: { type: 'string', description: 'rodzaj zmiany i ryzyko, jedno zdanie; nie wpisuj tego do pola kryteria' },
    kryteria: { ...LISTA, description: 'wylacznie kryteria akceptacji: jedno sprawdzalne zachowanie na pozycje, z numerem. Bez klasyfikacji, bez listy plikow, bez naglowkow i podsumowan: kazda pozycje tej listy tester rozliczy testem' }, zalozenia: { ...LISTA, description: 'wszystko, co analityk przyjal bez potwierdzenia w wymaganiu albo w kodzie, po jednym zdaniu na pozycje; pusta lista tylko wtedy, gdy niczego nie zalozyl. Kazda pozycje zamknie albo odrzuci czlowiek' }, pliki: { ...LISTA, description: 'sciezki plikow do zmiany albo utworzenia wzgledem katalogu projektu, jedna sciezka na pozycje, bez komentarza; z tej listy bramka zakresu liczy dozwolony zakres zmiany' }, dowody: LISTA } },
  implementacja: { type: 'object', additionalProperties: false, required: ['status', 'zmienione_pliki', 'testy', 'dowody', 'self_review'], properties: { self_review: SELF_REVIEW, status: STATUS, zmienione_pliki: LISTA, testy: TESTY, dowody: LISTA, uwagi: LISTA } },
  testy: { type: 'object', additionalProperties: false, required: ['status', 'kryteria_pass', 'kryteria_fail', 'kryteria', 'testy', 'dowody', 'self_review'], properties: { self_review: SELF_REVIEW, status: STATUS, kryteria_pass: { type: 'integer' }, kryteria_fail: { type: 'integer' }, kryteria: KRYTERIA, testy: TESTY, dowody: LISTA, uwagi: LISTA } },
  review: { type: 'object', additionalProperties: false, required: ['status', 'werdykt', 'dowody', 'self_review'], properties: { self_review: SELF_REVIEW, status: STATUS, werdykt: { type: 'string', enum: ['OK', 'POPRAWKI'] }, uwagi: LISTA, dowody: LISTA } },
  // E026 (ADR 0026): raport rundy poprawek: kazda pozycja listy osobno; SPORNA = developer nie naprawia na sile, decyduje czlowiek
  poprawka: { type: 'object', additionalProperties: false, required: ['status', 'zmienione_pliki', 'poprawki', 'testy', 'dowody', 'self_review'], properties: { self_review: SELF_REVIEW, status: STATUS, zmienione_pliki: LISTA, testy: TESTY, dowody: LISTA, uwagi: LISTA,
    poprawki: { type: 'array', description: 'jedna pozycja na kazda pozycje listy poprawek rundy (pole petla.lista w checkpoincie)', items: { type: 'object', additionalProperties: false, required: ['id', 'status', 'dowod'], properties: { id: { type: 'string', description: 'identyfikator pozycji z listy, np. P1' }, status: { type: 'string', enum: ['NAPRAWIONA', 'SPORNA'], description: 'SPORNA = pozycja bledna albo sprzeczna z kryteriami; kodu dla niej nie zmieniono' }, dowod: { type: 'string', description: 'NAPRAWIONA: plik:linia zmiany; SPORNA: uzasadnienie z numerem kryterium' } } } } } },
};
/** powody odrzucenia raportu stanu; `zatrzymaj` = nie ponawiac, czlowiek decyduje. `runda` = otwarta runda poprawek (stan ze schematem poprawka). */
export function sprawdzRaport(stan, r, dow = null, runda = null) {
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
  if (stan.schemat === 'poprawka') { // E026: raport rozlicza KAZDA pozycje listy rundy i zadnej spoza niej
    const lista = runda?.lista ?? []; const po = Array.isArray(r.poprawki) ? r.poprawki : [];
    for (const x of lista) { const y = po.filter((z) => z.id === x.id); if (y.length !== 1) p.push(`poprawki: ${y.length ? 'powtorzona pozycja' : 'brak pozycji'} ${x.id}`); else if (y[0].status === 'SPORNA') { p.push(`pozycja ${x.id} sporna: ${y[0].dowod}`); zatrzymaj = true; } else if (String(y[0].dowod ?? '').trim().length < 4) p.push(`poprawki: ${x.id} bez dowodu`); }
    for (const y of po) if (!lista.some((x) => x.id === y.id)) p.push(`poprawki: pozycja ${y.id} spoza listy rundy`);
    if (!zatrzymaj) { if (r.testy?.status !== 'PASS') p.push(`testy ${r.testy?.status ?? 'brak'}`); if (!r.zmienione_pliki?.length) p.push('brak zmienionych plikow'); }
  }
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
let nazwaWf = opt('--workflow', 'zadanie'); let def; try { def = czytajWorkflow(nazwaWf); } catch (e) { blad(e.message); }
const zadanieId = ctx.zadanieId ?? 'zadanie';
const katCp = path.join(ctx.runtime, 'workflow'); mkdirSync(katCp, { recursive: true });
const plikCp = path.join(katCp, `${zadanieId}.json`);
// E026: proba rozpoczeta w otwartej rundzie poprawek dostaje numer rundy (koszt petli liczy sie z tych prob; stany rundy sa zerowane przy jej otwarciu)
const zapisz = (cp) => { const R = rundaOtwarta(cp); if (R && def.petla_poprawek) for (const id of doPowtorzenia(def, cp)) for (const p of cp.stany?.[id]?.proby ?? []) if (p && p.runda === undefined) p.runda = R.nr; cp.zapis = new Date().toISOString(); const tmp = plikCp + '.tmp'; writeFileSync(tmp, JSON.stringify(cp, null, 1) + '\n'); renameSync(tmp, plikCp); };
const teraz = () => new Date().toISOString();
let zmianaWymagania = false;
// E029 (ADR 0029, scenariusz A2): zapis zadania, ktorego nie da sie przeczytac, to odmowa z nazwa pliku, a nie wyjatek w polowie startu. Zadnej sesji; --od-nowa odklada plik.
let cp = null;
if (existsSync(plikCp)) {
  try { cp = JSON.parse(readFileSync(plikCp, 'utf8')); if (!cp || typeof cp !== 'object' || typeof cp.stany !== 'object') throw new Error('brak pola stany'); }
  catch (e) {
    const gdzie = path.relative(root, plikCp).replace(/\\/g, '/');
    if (!(odNowa && !wznow)) blad(`zapis zadania ${zadanieId} jest uszkodzony i nieczytelny (${gdzie}: ${String(e.message).replace(/\s+/g, ' ').slice(0, 90)}); zadnej sesji nie uruchamiam. Przywroc plik z kopii (${zadanieId}.przebieg-*.json, akceptacje/) albo zacznij zadanie od nowa: --od-nowa`);
    const n = readdirSync(katCp).filter((f) => f.startsWith(`${zadanieId}.uszkodzony-`)).length + 1; renameSync(plikCp, path.join(katCp, `${zadanieId}.uszkodzony-${n}.json`)); info(`${zadanieId}: uszkodzony zapis odlozony jako ${zadanieId}.uszkodzony-${n}.json`); cp = null;
  }
}
// E029 (ADR 0029): wznowienie idzie tym workflow, ktorym zadanie ruszylo. Do 0.28.0 wznowienie bez --workflow przechodzilo po cichu na definicje domyslna.
if (wznow && cp?.workflow && cp.workflow !== nazwaWf) {
  if (args.includes('--workflow')) blad(`${zadanieId} idzie workflow "${cp.workflow}", a podano --workflow ${nazwaWf}; wznowienie nie zmienia workflow zadania`);
  nazwaWf = cp.workflow; try { def = czytajWorkflow(nazwaWf); } catch (e) { blad(e.message); } info(`wznowienie: workflow "${nazwaWf}" z zapisu zadania`);
}
// E029 (ADR 0029, scenariusz C2): jeden silnik na projekt. Plik blokady zaklada sie atomowo (flaga wx) i niesie identyfikator procesu; blokada po martwym procesie
// (zabity silnik) jest zdejmowana przy nastepnym starcie. Dwa silniki w jednym katalogu to dwie sesje piszace te same pliki i dwa cofniecia tego samego drzewa.
const plikBlokady = path.join(katCp, '.blokada');
const zyje = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
const czytajBlokade = () => { for (let i = 0; i < 4; i++) { try { return JSON.parse(readFileSync(plikBlokady, 'utf8')); } catch { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 150); } } return null; }; // drugi proces mogl zalozyc plik i jeszcze go nie zapisac
function zajmijBlokade() {
  for (let i = 0; i < 2; i++) {
    try { writeFileSync(plikBlokady, JSON.stringify({ pid: process.pid, zadanie: zadanieId, od: new Date().toISOString() }) + '\n', { flag: 'wx' }); process.on('exit', () => { try { if (JSON.parse(readFileSync(plikBlokady, 'utf8')).pid === process.pid) rmSync(plikBlokady, { force: true }); } catch {} }); return; }
    catch (e) {
      if (e.code !== 'EEXIST') throw e; const b = czytajBlokade();
      if (b && zyje(b.pid)) { info('ZATRZYMANE przed startem, bez kosztu:'); info(`  w projekcie ${ctx.projekt} pracuje inny silnik: zadanie ${b.zadanie}, proces ${b.pid}, od ${b.od}`); info(`  poczekaj, az skonczy; blokada: ${path.relative(root, plikBlokady).replace(/\\/g, '/')}`); process.exit(4); }
      rmSync(plikBlokady, { force: true }); info(`blokada po martwym procesie ${b?.pid ?? '?'} (zadanie ${b?.zadanie ?? '?'}) zdjeta`);
    }
  }
  blad('nie udalo sie zalozyc blokady silnika');
}
zajmijBlokade();

// ---------- definicja ukonczenia (E028, ADR 0028): reguly w sdk/dod.mjs i .claude/hooks/blokery.mjs, tutaj tylko dzialania na checkpoincie ----------
const plikSpraw = () => plikBlokerow(ctx.runtime, zadanieId);
const otwarteSprawy = () => otwarte(stanBlokerow(czytajZdarzenia(plikSpraw())));
/** kazde zalozenie z przyjetej analizy jest sprawa Z<n> do decyzji czlowieka; ta sama tresc nie otwiera drugiej sprawy. Zwraca identyfikatory nowych spraw. */
function sprawyZAnalizy() {
  const nowe = [];
  for (const st of def.stany.filter((x) => x.schemat === 'analiza')) { const s = cp.stany?.[st.id]; if (s?.status !== 'zakonczony') continue; for (const t of s.raport?.zalozenia ?? []) { if (!String(t ?? '').trim()) continue; const r = otworz(plikSpraw(), { rodzaj: 'zalozenie', zrodlo: `analiza:${st.id}`, tresc: t, sesja: s.proby?.at(-1)?.sesja ?? null }); if (r.nowa) nowe.push(r.id); } }
  return nowe;
}
/** Ocena listy warunkow z plikow. W checkpoincie zostaja liczby i braki (bez flagi "gotowe"), obok protokol odbioru. Wynik zadania bierze sie wylacznie z werdyktu tej oceny. */
function ocenDod() {
  const nowe = sprawyZAnalizy(); if (nowe.length) info(`definicja ukonczenia: zalozenia analityka bez sprawy w rejestrze: ${nowe.length} -> otwarte ${nowe.join(', ')}`); // zadanie sprzed 0.28.0 albo rejestr skasowany
  const { ocena, fakty } = ocenZadanie({ cp, projektDir: ctx.projektDir, runtime: ctx.runtime, profil: ctx.rejestr?.profile ?? 'java-spring', wersja: ctx.wersja });
  const kiedy = teraz(); cp.dod = streszczenieDod(ocena, kiedy); cp.dod_historia = [...(cp.dod_historia ?? []), { kiedy, spelnione: ocena.spelnione, wszystkie: ocena.wszystkie, braki: ocena.braki }].slice(-30);
  cp.dod.protokol = path.relative(root, zapiszProtokol(ctx.runtime, ocena, fakty, { projekt: ctx.projekt, kiedy })).replace(/\\/g, '/');
  return { ocena, w: werdykt(ocena) };
}
/** Zadanie z wynikiem GOTOWE przy wznowieniu: definicja liczona od nowa. Sprawa otwarta po akceptacji albo inny brak otwiera zadanie ponownie (NIEUKONCZONE), bez zadnej sesji. */
function gotoweNadal() {
  const { ocena, w } = ocenDod();
  if (w.wynik === 'GOTOWE') { zapisz(cp); info(`definicja ukonczenia: SPELNIONA · ${ocena.spelnione} z ${ocena.wszystkie}`); return; }
  for (const l of linieDod(ocena, zadanieId, ctx.projekt)) info(l);
  cp.wynik = w.wynik; cp.powod = w.powod; zapisz(cp);
  info(`${w.wynik}: zadanie mialo wynik GOTOWE, ale definicja ukonczenia nie jest dzis spelniona; zadnej sesji nie uruchamiam`);
  if (!process.stdout.isTTY || args.includes('--json')) console.log(JSON.stringify({ projekt: ctx.projekt, zadanie: zadanieId, wynik: w.wynik, powod: w.powod, dod: cp.dod, koszt_suma: cp.koszt_suma }, null, 1));
  process.exit(w.kod);
}

if (wznow) {
  if (!cp) blad(`brak checkpointu do wznowienia: ${plikCp}`);
  // E028 (ADR 0028): odblokowanie stanu i rozstrzygniecie uwagi to decyzje czlowieka; bez powodu silnik ich nie przyjmuje, a powod zostaje w checkpoincie
  const powodCzl = String(opt('--powod') ?? '').replace(/\s+/g, ' ').trim();
  if ((odblokuj || Object.keys(decyzje).length) && (powodCzl.length < MIN_POWOD || powodCzl.startsWith('--'))) blad(`--odblokuj i --rozstrzygnij to decyzje czlowieka: podaj powod (--powod "<tekst>", co najmniej ${MIN_POWOD} znakow)`);
  if (zalatwione.length && !(odblokuj && cp.wynik === 'ESKALACJA')) blad('--zalatwione dziala tylko razem z --odblokuj na zadaniu z wynikiem ESKALACJA (zdejmuje otwarta pozycje petli poprawek)');
  if (odblokuj) { cp.decyzje = [...(cp.decyzje ?? []), { co: 'odblokuj', stan: cp.stan_biezacy, wynik_przed: cp.wynik ?? null, powod: powodCzl, kiedy: teraz() }]; for (const s of otwarteSprawy().filter((x) => x.zrodlo === `stan:${cp.stan_biezacy}`)) zdecyduj(plikSpraw(), s.id, 'zamkniety', `odblokowanie stanu: ${powodCzl}`, { env: {} }); }
  for (const [u, d] of Object.entries(decyzje)) cp.decyzje = [...(cp.decyzje ?? []), { co: 'rozstrzygnij', uwaga: u, decyzja: d, powod: powodCzl, kiedy: teraz() }];
  // E027 (ADR 0027): tresc zadania zmieniona przez czlowieka = nowa rewizja wymagan; poprzednia zostaje w checkpoincie, a swiezosc cofa zadanie do poczatku
  if (opt('--wymaganie') !== undefined) { const nowa = String(opt('--wymaganie') ?? '').trim(); if (!nowa || nowa.startsWith('--')) blad('--wymaganie: podaj nowa tresc zadania w cudzyslowie'); if (nowa.replace(/\s+/g, ' ') !== String(cp.tresc).replace(/\s+/g, ' ').trim()) { cp.wymagania_rewizje = [...(cp.wymagania_rewizje ?? []), { tresc: cp.tresc, do: teraz() }]; cp.tresc = nowa; delete cp.routing; zmianaWymagania = true; info(`wymaganie: nowa tresc zadania zapisana (rewizja ${cp.wymagania_rewizje.length + 1}); poprzednia zostaje w checkpoincie`); } else info('wymaganie: tresc bez zmian'); }
  // do 0.26.x silnik konczyl tutaj zdaniem "nic do zrobienia" bez patrzenia na dysk; od 0.27.0 zadanie z master review najpierw przechodzi kontrole swiezosci (nizej)
  if (cp.wynik === 'GOTOWE' && !def.stany.some((x) => x.typ === 'master-review')) { gotoweNadal(); info(`${zadanieId}: zadanie zakonczone (${cp.zakonczono}); nic do zrobienia, zadnej sesji nie uruchamiam`); console.log(JSON.stringify({ projekt: ctx.projekt, zadanie: zadanieId, wynik: 'GOTOWE', nic_do_zrobienia: true, koszt_suma: cp.koszt_suma }, null, 1)); process.exit(0); }
  info(`wznowienie ${zadanieId}: ostatni stan ${cp.stan_biezacy} (${cp.stany[cp.stan_biezacy]?.status ?? '?'}), wynik poprzedni ${cp.wynik ?? 'brak'}`);
  if (cp.wynik === 'ZATRZYMANE' && rundaOtwarta(cp) && odblokuj && cp.stan_biezacy === def.petla_poprawek?.od) info(`${cp.stan_biezacy}: runda ${rundaOtwarta(cp).nr} jest otwarta: --odblokuj zeruje licznik prob poprawki w tej samej rundzie`);
  if (cp.wynik === 'ZATRZYMANE') {
    const sz = cp.stany[cp.stan_biezacy];
    if (odblokuj && sz) { sz.proby_poprzednie = [...(sz.proby_poprzednie ?? []), ...sz.proby]; sz.proby = []; sz.status = 'nowy'; info(`${cp.stan_biezacy}: ODBLOKOWANY przez czlowieka (--odblokuj): licznik prob wyzerowany, historia ${sz.proby_poprzednie.length} prob zachowana`); }
    else info(`${cp.stan_biezacy}: zadanie ZATRZYMANE (${cp.powod}); bez --odblokuj licznik prob zostaje`);
    const cu = odblokuj ? cudzaZmiana(cp) : null; if (cu) { cu.oddana_fabryce = teraz(); info(`swiezosc: zmiana spoza fabryki (${cu.kod_poza_fabryka.join(', ')}) oddana petli poprawek decyzja czlowieka (--odblokuj)`); } // E027: od tej chwili petla wolno ja naprawiac
  }
} else {
  if (cp && !odNowa) blad(`${zadanieId} ma juz checkpoint (${cp.wynik ?? cp.stan_biezacy}); uzyj --wznow albo --od-nowa`);
  if (cp) { const n = readdirSync(katCp).filter((f) => f.startsWith(`${zadanieId}.przebieg-`)).length + 1; renameSync(plikCp, path.join(katCp, `${zadanieId}.przebieg-${n}.json`)); info(`${zadanieId}: poprzedni przebieg zachowany jako ${zadanieId}.przebieg-${n}.json`); } // E023: --od-nowa nie kasuje historii (rachunek porownuje przebiegi)
  const tresc = reszta.join(' ').trim(); if (!tresc) blad('podaj tresc zadania');
  // E029 (ADR 0029, scenariusz C1): nowe zadanie startuje w czystym drzewie. Niezatwierdzona zmiana w katalogu to praca kogos innego (czlowieka albo innego zadania);
  // sesja pisalaby na niej, a nieudana proba cofalaby ja razem ze swoja. Swiadoma decyzja czlowieka: --na-zmianie (zmiana wchodzi do zadania i jest chroniona migawka proby).
  { const st = String(spawnSync('git', ['status', '--porcelain'], { cwd: ctx.projektDir, encoding: 'utf8' }).stdout ?? '').split(/\r?\n/).filter((l) => l.trim());
    if (st.length && !args.includes('--na-zmianie')) { info('ZATRZYMANE przed startem, bez kosztu:'); info(`  w katalogu projektu ${ctx.projekt} leza niezatwierdzone zmiany (${st.length}): ${st.slice(0, 4).map((l) => l.slice(3)).join(', ')}${st.length > 4 ? ', ...' : ''}`); info('  zatwierdz je albo odloz (git stash) i uruchom zadanie ponownie; jesli to twoja zmiana i ma wejsc do zadania, dodaj --na-zmianie'); process.exit(4); }
    if (st.length) info(`start na niezatwierdzonej zmianie (--na-zmianie, decyzja czlowieka): ${st.length} plikow`); }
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
const kosztSuma = () => Number(Object.values(cp.stany).flatMap((s) => [...(s.proby_poprzednie ?? []), ...s.proby]).reduce((a, p) => a + (p.koszt ?? 0), cp.koszt_dodatkowy ?? 0).toFixed(4)); // koszt_dodatkowy (E027): sesje wykonane po uniewaznieniu, zanim zadanie wrocilo do wczesniejszej akceptacji

// ---------- swiezosc akceptacji (E027, ADR 0027): reguly w sdk/swiezosc.mjs, tutaj tylko dzialania na checkpoincie ----------
// Akceptacja dotyczy odcisku (kod, wymagania, reguly), nie zadania. Przy wznowieniu silnik liczy odcisk z dysku: zgodny = nic do zrobienia,
// inny = stany od kroku powrotu ida ponownie (zmiana wymagan: od analizy; zmiana kodu albo regul: od bramek). Wyniku nie trzymamy jako flagi.
const MA_AKCEPTACJE = def.stany.some((x) => x.typ === 'master-review'); const katAkc = path.join(katCp, 'akceptacje');
const kr8 = (x) => String(x ?? '-').slice(0, 8);
const badanie = () => zbadaj({ cp, dir: ctx.projektDir, profil: PROFIL, wersja: ctx.wersja, runtime: ctx.runtime });
if (wznow && MA_AKCEPTACJE && (cp.wynik === 'GOTOWE' || zmianaWymagania || (cp.uniewaznienia ?? []).some((u) => !u.wynik))) {
  const b = badanie(); const oc = b.ocena; const a = oc.akceptacja; const jsonKoniec = (x) => console.log(JSON.stringify({ projekt: ctx.projekt, zadanie: zadanieId, wynik: 'GOTOWE', nic_do_zrobienia: true, swiezosc: 'SWIEZA', akceptacja: a?.nr ?? null, koszt_suma: cp.koszt_suma, ...x }, null, 1));
  if (cp.wynik === 'GOTOWE' && oc.stan === 'SWIEZA') { gotoweNadal(); /* E028: swieza akceptacja nie wystarcza, definicja ukonczenia liczona od nowa */ info(`${zadanieId}: zadanie zakonczone (${cp.zakonczono}); akceptacja ${a.nr} jest swieza (kod ${kr8(b.teraz.kod)} · wymagania ${kr8(b.teraz.wymagania)} · reguly ${kr8(b.teraz.reguly)}); nic do zrobienia, zadnej sesji nie uruchamiam`); jsonKoniec({}); process.exit(0); }
  const kopia = a ? path.join(katAkc, `${zadanieId}-${a.nr}.json`) : null;
  if (cp.wynik !== 'GOTOWE' && oc.stan === 'SWIEZA' && existsSync(kopia)) { // dysk wrocil do zaakceptowanej wersji: akceptacja wraca bez zadnej sesji
    const r = przywrocAkceptacje(cp, JSON.parse(readFileSync(kopia, 'utf8')), a); cp.koszt_suma = kosztSuma(); zapisz(cp); gotoweNadal();
    info(`swiezosc: na dysku znow lezy wersja z akceptacji ${a.nr} (kod ${kr8(b.teraz.kod)} · wymagania ${kr8(b.teraz.wymagania)} · reguly ${kr8(b.teraz.reguly)}): zadanie wraca do GOTOWE bez zadnej sesji${r.dodatkowy ? ` · koszt sprawdzen po uniewaznieniu ${r.dodatkowy} USD zostaje w rachunku` : ''}`); jsonKoniec({ przywrocona: true }); process.exit(0);
  }
  if (oc.stan !== 'SWIEZA' && (cp.wynik === 'GOTOWE' || zmianaWymagania)) {
    const bylo = cp.wynik; const R = rundaOtwarta(cp); if (R) zamknijRunde(cp, R, 'NIEUDANA', { hash: hashDrzewa(ctx.projektDir) });
    const oc2 = bylo === 'GOTOWE' ? oc : { stan: 'NIEAKTUALNA', akceptacja: a, zmienione: ['wymagania'] }; // zadanie w toku ze zmieniona trescia: wszystko dla starego wymagania idzie od nowa
    const u = uniewaznij(def, cp, oc2, { teraz: b.teraz, pliki: b.pliki, autorzy: b.autorzy, powod: zmianaWymagania ? 'tresc zadania zmieniona przez czlowieka (--wymaganie)' : b.powody.join('; ') || null, wersja: ctx.wersja });
    info(`swiezosc: ${a ? `akceptacja ${a.nr}` : bylo === 'GOTOWE' ? 'akceptacja bez odcisku' : 'zadanie w toku'} · NIEAKTUALNA · zmienily sie: ${oc2.zmienione.join(', ')}`);
    for (const p of u.pliki) info(`swiezosc:   ${p.kategoria.padEnd(10)} ${p.plik} · ${p.zapisal}`); for (const x of zmianaWymagania ? [u.powod] : b.powody) info(`swiezosc:   ${x}`);
    if (u.wynik === 'LIMIT') { cp.koszt_suma = kosztSuma(); zapisz(cp); info(`ZATRZYMANE: ${cp.powod}`); process.exit(4); }
    if (oc2.zmienione.includes('reguly') && WYDANIE && cp.konfiguracja) { // twierdzenia rol sprzed zmiany regul zostaja przy konfiguracji, przy ktorej je przyjeto; sprawdzenia ida juz wedlug nowej
      for (const s of Object.values(cp.stany)) if (s.status === 'zakonczony' && s.raport?.testy?.dowod && !s.konfiguracja) s.konfiguracja = { ...cp.konfiguracja };
      cp.wersja = ctx.wersja; cp.konfiguracja = { orkiestrator: WYDANIE.wersja, odcisk: WYDANIE.odcisk };
    }
    cp.koszt_suma = kosztSuma(); zapisz(cp);
    info(`swiezosc: uniewaznienie ${u.nr} · zadanie wraca do stanu ${u.wraca_do}; wczesniejsze stany zostaja, zadna akceptacja nie jest kasowana`);
  }
}

// ---------- petla poprawek (E026, ADR 0026): reguly w sdk/petla.mjs, tutaj tylko dzialania na dysku ----------
const PETLA = def.petla_poprawek ?? null;
const katRundy = (nr) => path.join(ctx.runtime, 'petla', zadanieId, `runda-${nr}`);
const wRuntime = (p) => path.relative(ctx.runtime, p).replace(/\\/g, '/');
const pozycja = (x, id = '') => `${id ? id + ' ' : ''}${x.z}${x.plik ? ` · ${x.plik.split('/').pop()}:${x.linia}` : ''}${x.kryterium ? ` · kryterium ${x.kryterium}` : ''} · ${String(x.tytul ?? '').replace(/\s+/g, ' ').slice(0, 78)}`;
/** nieudana proba stanu poprawki wraca do migawki rundy (cofniecie do HEAD skasowaloby niezacommitowana zmiane z implementacji); inne stany: rollback przez Git */
function cofnij(stan, proba) {
  const R = rundaOtwarta(cp);
  if (!(PETLA && stan.id === PETLA.od && R?.migawka) && proba.migawka_przed) { // E029 (ADR 0029, scenariusz C3): drzewo wraca do stanu sprzed proby, nie do HEAD; zmiany, ktore lezaly w katalogu przed proba, zostaja
    const m = proba.migawka_przed; const w = przywroc(ctx.projektDir, path.join(ctx.runtime, m.katalog), m);
    return [...w.cofniete, w.ok ? `zmiany sprzed proby zachowane: ${[...m.pliki, ...m.usuniete].join(', ')}` : `UWAGA: drzewo ${w.drzewo.slice(0, 8)} rozni sie od stanu sprzed proby ${m.drzewo.slice(0, 8)}`];
  }
  if (!(PETLA && stan.id === PETLA.od && R?.migawka)) return rollback(ctx.projektDir, proba.sha_przed);
  const w = przywroc(ctx.projektDir, path.join(ctx.runtime, R.migawka.katalog), R.migawka);
  return [...w.cofniete, w.ok ? `drzewo jak w migawce rundy ${R.nr} (${R.migawka.drzewo.slice(0, 8)})` : `UWAGA: drzewo ${w.drzewo.slice(0, 8)} rozni sie od migawki ${R.migawka.drzewo.slice(0, 8)}`];
}
/**
 * Po wyniku stanu-wyzwalacza: otwiera runde (true = silnik idzie dalej od stanu poprawki) albo eskaluje (false, cp.wynik = ESKALACJA).
 * Zwraca false bez zmian, gdy wynik stanu nie nalezy do petli. `z0` = lista po odblokowaniu przez czlowieka.
 */
function poWyzwalaczu(stanId, z0 = null) {
  const d = decyzja(def, cp, stanId, z0); if (d.ruch === 'BRAK' && !z0) return false;
  const P = przygotujPetle(def, cp); const Rz = rundaOtwarta(cp); const stanW = def.stany.find((x) => x.id === stanId); const wRundzie = def.stany.indexOf(stanW) <= indeksOd(def) + 1; // poprawka albo dowod naprawy
  info(`petla: ${stanId} -> do poprawy ${d.lista.length}${d.doCzlowieka.length ? ` · do czlowieka ${d.doCzlowieka.length}` : ''} · rundy ${P.runda} z ${P.dozwolone} · koszt petli ${kosztPetli(cp).toFixed(2)} z ${P.budzet_usd} USD`);
  if (Rz && !(d.ruch === 'ESKALACJA' && d.rodzaj === 'nie-dla-developera' && !wRundzie)) { zamknijRunde(cp, Rz, wRundzie ? 'NIEUDANA' : 'NOWE_UWAGI', { hash: hashDrzewa(ctx.projektDir) }); info(`petla: runda ${Rz.nr} zamknieta: ${Rz.wynik} · koszt rundy ${Rz.koszt.toFixed(2)} USD`); }
  let lista = d.lista, przed = [], ruch = d.ruch, rodzaj = d.rodzaj, powod = d.powod;
  if (ruch !== 'ESKALACJA' && lista.length) { // test kazdej pozycji na BIEZACYM drzewie: czerwony = pozycja wchodzi do rundy i ma rekord "przed"; zielony = juz naprawione, pozycja odpada
    lista = przygotujTesty(lista, ctx.runtime, katRundy(P.runda + 1));
    if (PROFIL === 'java-spring' && lista.some((x) => x.test)) {
      info(`petla: testy pozycji przed poprawka (czysta kopia, guardians/bramki.mjs --filtr ${lista.filter((x) => x.test).map((x) => x.test.klasa).join(',')} --zrodlo naprawa)`);
      przed = dowodNaprawy({ projekt: ctx.projekt, zadanie: zadanieId, projektDir: ctx.projektDir, runtime: ctx.runtime, profil: PROFIL, lista }).wpisy;
      for (const w of przed.filter((x) => x.klasa)) info(`petla:   ${w.klasa}: ${w.status} · rekord ${w.rekord ?? '-'} · exit ${w.exit}${w.komunikat ? ` · ${String(w.komunikat).slice(0, 110)}` : ''}`);
      const zielone = new Set(przed.filter((w) => w.status === 'PASS').map((w) => w.z));
      if (zielone.size) { info(`petla: test przechodzi juz na biezacym drzewie, pozycja odpada: ${[...zielone].join(', ')}`); lista = lista.filter((x) => !zielone.has(x.z)); }
    }
  }
  if (ruch !== 'ESKALACJA' && !lista.length) { // nic do poprawy przez developera: same sprawdzenia od nowa, runda nie jest zuzyta
    P.puste = (P.puste ?? 0) + 1;
    if (P.puste > 1 && !z0) { ruch = 'ESKALACJA'; rodzaj = 'sprzecznosc'; powod = `sprawdzenie ${stanId} zglasza pozycje, ktorych testy przechodza na biezacym drzewie`; lista = d.lista; }
    else { zerujStany(def, cp, indeksSprawdzen(def)); cp.wynik = null; cp.powod = null; cp.koszt_suma = kosztSuma(); zapisz(cp); info('petla: lista poprawek jest pusta -> sprawdzenia od bramek, bez zuzycia rundy'); return true; }
  }
  if (ruch === 'RUNDA') {
    const nr = P.runda + 1; const st = def.stany[indeksOd(def)]; const kat = katRundy(nr); const m = migawka(ctx.projektDir, path.join(kat, 'migawka'));
    const R = otworzRunde(def, cp, { lista, wyzwalacz: { stan: stanId, werdykt: String(z0 ? 'odblokowanie przez czlowieka' : cp.stany[stanId]?.proby?.at(-1)?.wynik ?? cp.stany[stanId]?.proby_poprzednie?.at(-1)?.wynik ?? '').split(':')[0].slice(0, 60) }, limity: { maks_tur: Math.min(st.maks_tur, tury[st.id] ?? st.maks_tur), maks_prob: st.maks_prob }, przed });
    R.migawka = { katalog: wRuntime(path.join(kat, 'migawka')), sha: m.sha, hash: m.hash, drzewo: m.drzewo, pliki: m.pliki, usuniete: m.usuniete };
    cp.wynik = null; cp.powod = null; cp.koszt_suma = kosztSuma(); zapisz(cp);
    info(`petla: RUNDA ${R.nr} z ${P.dozwolone} · lista poprawek: ${R.lista.length} · migawka drzewa ${m.drzewo.slice(0, 8)} (${m.pliki.length} zmienionych plikow) -> ${path.relative(root, path.join(kat, 'migawka')).replace(/\\/g, '/')}`);
    for (const x of R.lista) { const dn = R.dowod_naprawy.find((y) => y.id === x.id); info(`petla:   ${pozycja(x, x.id)}`); info(`petla:      dowod naprawy: ${dn?.klasa ? `${dn.klasa} · przed poprawka ${dn.przed}${dn.rekord_przed ? ` (${dn.rekord_przed})` : ''}` : 'bez testu: naprawe sprawdza komplet bramek i review'}`); }
    return true;
  }
  // ESKALACJA: petla nie probuje dalej; raport dla czlowieka i trzy ruchy
  const plikE = path.join(katCp, `${zadanieId}.eskalacja.md`); const polecenia = [`node scripts/asf.mjs petla ${zadanieId}`, `node scripts/asf.mjs resume ${cel} --odblokuj`, `node scripts/asf.mjs resume ${cel} --rozstrzygnij U1=odrzucona`];
  eskaluj(cp, { rodzaj, powod, stan: stanId, otwarte: lista, doCzlowieka: d.doCzlowieka, plik: path.relative(root, plikE).replace(/\\/g, '/'), polecenia });
  const diffStat = String(spawnSync('git', ['diff', '--stat', 'HEAD'], { cwd: ctx.projektDir, encoding: 'utf8' }).stdout ?? '');
  cp.koszt_suma = kosztSuma(); zapisz(cp); writeFileSync(plikE, raportEskalacji(cp, { def, diffStat, cel }));
  info(`petla: ESKALACJA · ${powod}`); for (const x of lista) info(`petla:   otwarte: ${pozycja(x)}`); for (const x of d.doCzlowieka) info(`petla:   do czlowieka: ${String(x).slice(0, 120)}`);
  info(`petla: raport: ${path.relative(root, plikE).replace(/\\/g, '/')}`);
  return false;
}

// ---------- silnik ----------
async function main() {
  let startPetli = null;
  if (wznow && cp.wynik === 'ESKALACJA') { // E026: po eskalacji petla czeka na czlowieka; samo wznowienie niczego nie uruchamia
    const e = cp.petla?.eskalacja ?? null;
    if (odblokuj) { const o = odblokujPetle(def, cp); const z = zdejmijZalatwione(cp, e?.otwarte ?? [], zalatwione);
      if (z.nieznane.length) blad(`--zalatwione: wsrod otwartych pozycji eskalacji nie ma ${z.nieznane.join(', ')} (otwarte: ${(e?.otwarte ?? []).map((x) => nazwaPozycji(cp, x)).join(', ') || 'brak'})`);
      if (z.zdjete.length) { cp.decyzje = [...(cp.decyzje ?? []), { co: 'zalatwione', pozycje: z.zdjete, powod: String(opt('--powod') ?? '').replace(/\s+/g, ' ').trim(), kiedy: teraz() }]; info(`petla: czlowiek zalatwil poza petla i zdjal z listy: ${z.zdjete.join(', ')} (--zalatwione)`); }
      startPetli = { stan: e?.stan ?? cp.stan_biezacy, z0: { lista: z.lista.map(({ id, ...x }) => x), doCzlowieka: [] } }; info(`petla: ODBLOKOWANA przez czlowieka (--odblokuj): limit rund ${o.poprzednio} -> ${o.dozwolone}, budzet petli ${cp.petla.budzet_usd} USD, historia ${cp.petla.rundy.length} rund zachowana`); }
    else if (Object.keys(decyzje).length) { cp.petla.eskalacje = [...(cp.petla.eskalacje ?? []), e].filter(Boolean); cp.petla.eskalacja = null; cp.petla.wynik = null; info(`petla: decyzja czlowieka po eskalacji (--rozstrzygnij ${Object.entries(decyzje).map(([k, v]) => `${k}=${v}`).join(' ')})`); }
    else { info(`${zadanieId}: ESKALACJA (${cp.powod}); petla czeka na czlowieka i niczego nie uruchamia`); for (const l of e?.polecenia ?? []) console.error(`  ${l}`); wypisz(); process.exit(5); }
  }
  if (opt('--rundy')) { if (!PETLA) blad(`--rundy: workflow ${nazwaWf} nie ma petli poprawek`); const o = ograniczRundy(def, cp, Number(opt('--rundy'))); info(o.ostrzezenie ? `petla: ${o.ostrzezenie}` : `petla: limit rund ustawiony przez czlowieka (--rundy ${opt('--rundy')}): ${o.dozwolone} (definicja: ${PETLA.maks_rund})`); }
  for (const [id, n] of Object.entries(tury)) { const st = def.stany.find((x) => x.id === id); if (!st?.maks_tur) blad(`--tury: stan ${id} nie ma limitu tur (maks_tur)`); if (!(Number.isInteger(n) && n >= 1)) blad('--tury: podaj <stan>=<liczba calkowita >= 1>'); if (n > st.maks_tur) info(`--tury ${id}=${n}: flaga moze limit tylko obnizyc, zostaje ${st.maks_tur}`); }
  cp.wynik = null; cp.powod = null;
  if (Z_DOWODAMI && !cp.punkt_startowy) { // E025: pierwszy rekord zadania = stan testow PRZED zmiana (czerwony test z wymagania ma tu kod wyjscia 1)
    info(`punkt startowy: testy przed zmiana (guardians/bramki.mjs ${ctx.projekt} --zadanie ${zadanieId} --tylko testy --zrodlo start)`);
    const r = spawnSync(process.execPath, [path.join(root, 'guardians', 'bramki.mjs'), ctx.projekt, '--zadanie', zadanieId, '--tylko', 'testy', '--zrodlo', 'start', '--json'], { cwd: root, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
    let w = null; try { w = JSON.parse(r.stdout); } catch {} const b = w?.bramki?.[0]; const t = b?.surefire ?? b?.junit;
    cp.punkt_startowy = b ? { rekord: b.rekord ?? null, status: b.status, exit: b.exit, tests: t?.tests ?? 0, failures: t?.failures ?? 0, errors: t?.errors ?? 0, drzewo: w.drzewo } : { rekord: null, status: 'BRAK', exit: null };
    info(`punkt startowy: ${cp.punkt_startowy.rekord ?? 'bez rekordu'} · exit ${cp.punkt_startowy.exit} · ${cp.punkt_startowy.status}${b ? ` · ${b.dowod[0] ?? ''}` : ''}`); zapisz(cp);
  }
  if (startPetli && !poWyzwalaczu(startPetli.stan, startPetli.z0)) { wypisz(); info(`${cp.wynik}: ${cp.powod} · koszt ${cp.koszt_suma} USD`); process.exit(5); }
  for (;;) { // E026: po wyniku "do poprawy" petla otwiera runde i lista stanow idzie od nowa (stany zakonczone sa pomijane, stany rundy wyzerowane)
  let wyzw = null; // stan, ktorego wynik moze otworzyc runde poprawek
  for (const stan of def.stany) {
    if (stan.tylko_w_rundzie && !rundaOtwarta(cp)) continue; // stany poprawki i dowodu naprawy istnieja tylko w otwartej rundzie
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
      const rap = cudzaZmiana(cp) ? null : (rundaOtwarta(cp) && PETLA ? cp.stany[PETLA.od]?.raport : null) ?? cp.stany.implementacja?.raport ?? null; const bt = wynik.bramki.find((b) => b.id === 'testy'); const bz = wynik.bramki.find((b) => b.id === 'zakres'); // E026: w rundzie twierdzeniem jest raport poprawki
      const rozb = [];
      if (rap && bt && rap.testy?.status === 'PASS' && bt.status === 'FAIL') rozb.push({ twierdzenie: 'raport implementacji: testy PASS', dowod: `bramka testy: ${bt.dowod[0]}` });
      const srT = (rap?.self_review ?? []).find((x) => x.punkt === 'testy-uruchomione'); if (srT && srT.wynik === 'OK' && bt && bt.status === 'FAIL') rozb.push({ twierdzenie: `self-review developera: testy-uruchomione OK (${srT.dowod})`, dowod: `bramka testy: ${bt.dowod[0]}` });
      if (rap && bz && bz.status === 'FAIL') rozb.push({ twierdzenie: `raport implementacji: zmienione_pliki ${JSON.stringify(rap.zmienione_pliki ?? [])}`, dowod: `bramka zakres: ${bz.dowod.slice(1).join(', ')}` });
      s.bramki = { status: wynik.status, hash_drzewa: wynik.hash_drzewa, drzewo: wynik.drzewo ?? null, konfiguracja: wynik.konfiguracja ?? null, plik: path.relative(root, path.join(ctx.runtime, 'bramki', 'ostatnie.json')).replace(/\\/g, '/'), bramki: wynik.bramki.map((b) => ({ id: b.id, status: b.status, czas_ms: b.czas_ms, dowod: b.dowod.slice(0, 4), rekord: b.rekord ?? null })) };
      if (rozb.length) { s.rozbieznosc = rozb; for (const x of rozb) info(`${stan.id}: ROZBIEZNOSC · ${x.twierdzenie} · ${x.dowod}`); }
      if (wynik.status === 'PASS') { proba.wynik = 'OK'; proba.sha_po = proba.sha_przed; s.status = 'zakonczony'; s.raport = { status: 'OK', bramki: wynik.bramki.map((b) => `${b.id}: ${b.status}`), dowody: wynik.bramki.map((b) => `${b.polecenie} -> ${b.dowod[0] ?? b.status}${b.rekord ? ` (${b.rekord})` : ''}`) }; zapisz(cp); info(`${stan.id}: PRZYJETY -> checkpoint ${s.proby.length}`); continue; }
      const zle = wynik.bramki.filter((b) => b.status === 'FAIL').map((b) => `${b.id} (${b.dowod[0] ?? ''})`);
      proba.wynik = `FAIL: ${zle.join('; ')}`; s.status = 'nieudany'; cp.wynik = 'ZATRZYMANE'; cp.powod = `${stan.id}: nie przeszly: ${zle.join('; ')}${rozb.length ? ' · ROZBIEZNOSC raportu z bramka' : ''}`; wyzw = stan.id; zapisz(cp); break;
    }
    if (stan.typ === 'dowod-naprawy') { // E026 (ADR 0026): stan bez sesji: test kazdej pozycji z listy poprawek po poprawce, w czystej kopii; czerwony test = runda nieudana
      const R = rundaOtwarta(cp); const proba = { nr: s.proby.length + 1, start: teraz(), sesja: null, sha_przed: git(ctx.projektDir, 'rev-parse', 'HEAD').out, wynik: null }; s.proby.push(proba); s.status = 'w_toku'; zapisz(cp);
      const zT = R.lista.filter((x) => x.test);
      info(`${stan.id}: runda ${R.nr} · pozycje z testem: ${zT.length} z ${R.lista.length}${zT.length ? ` · czysta kopia, guardians/bramki.mjs --filtr ${zT.map((x) => x.test.klasa).join(',')} --zrodlo naprawa` : ''}`);
      let w; try { w = dowodNaprawy({ projekt: ctx.projekt, zadanie: zadanieId, projektDir: ctx.projektDir, runtime: ctx.runtime, profil: PROFIL, lista: R.lista }); } catch (e) { proba.koniec = teraz(); proba.koszt = 0; proba.wynik = `blad: ${e.message}`; s.status = 'nieudany'; cp.wynik = 'ZATRZYMANE'; cp.powod = `${stan.id}: ${proba.wynik}`; zapisz(cp); break; }
      const zle = zapiszDowodNaprawy(R, w.wpisy); proba.koniec = teraz(); proba.koszt = 0; s.dowod_naprawy = { runda: R.nr, rekord: w.rekord, pozycje: R.dowod_naprawy };
      for (const x of R.dowod_naprawy) info(`${stan.id}: ${x.id} ${x.klasa ? `${x.klasa}: przed ${x.przed}${x.rekord_przed ? ` (${x.rekord_przed})` : ''} -> po ${x.po}${x.rekord_po ? ` (${x.rekord_po})` : ''} · exit ${x.exit}` : 'bez testu: naprawe sprawdza komplet bramek i review'}`);
      if (zle.length) { proba.wynik = `FAIL: ${zle.map((x) => `${x.id} ${x.klasa} ${x.po}`).join('; ')}`; s.status = 'nieudany'; cp.wynik = 'ZATRZYMANE'; cp.powod = `${stan.id}: po poprawce test pozycji nadal nie przechodzi: ${zle.map((x) => `${x.id} ${x.klasa} ${x.po}`).join('; ')}`; wyzw = stan.id; cp.koszt_suma = kosztSuma(); zapisz(cp); info(`${stan.id}: NAPRAWA NIEPOTWIERDZONA -> ${cp.powod}`); break; }
      proba.wynik = 'OK'; proba.sha_po = proba.sha_przed; s.status = 'zakonczony';
      s.raport = { status: 'OK', runda: R.nr, dowody: R.dowod_naprawy.map((x) => (x.klasa ? `${x.polecenie} -> przed ${x.przed} (${x.rekord_przed ?? '-'}), po ${x.po} (${x.rekord_po ?? '-'}), exit ${x.exit}` : `${x.id}: bez testu -> sprawdzaja bramki i review`)) };
      cp.koszt_suma = kosztSuma(); zapisz(cp); info(`${stan.id}: PRZYJETY · testy pozycji przechodza -> teraz komplet sprawdzen od bramek`); continue;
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
        for (const k of Object.keys(decyzje)) delete decyzje[k]; // E026: decyzja dotyczy tego jednego wyniku review; w kolejnej rundzie review liczy sie od nowa
        if (s.review.werdykt === 'OK') { przyjmij(s.review); continue; } stop(opisz(s.review)); wyzw = stan.id; break;
      }
      if (s.status === 'nieudany' && s.proby.length >= stan.maks_prob) { cp.wynik = 'ZATRZYMANE'; cp.powod = `${stan.id}: ${s.proby.at(-1)?.wynik} (--rozstrzygnij U5=odrzucona albo --odblokuj)`; if (/^POPRAWKI/.test(s.proby.at(-1)?.wynik ?? '')) wyzw = stan.id; break; }
      const autorzy = def.stany.filter((x) => ['implementacja', 'poprawka'].includes(x.schemat)).flatMap((x) => [...(cp.stany[x.id]?.proby_poprzednie ?? []), ...(cp.stany[x.id]?.proby ?? [])].map((p) => p.sesja)).filter(Boolean);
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
      stop(opisz(w)); if (w.werdykt === 'POPRAWKI') wyzw = stan.id; break;
    }
    if (stan.typ === 'master-review') { // E024 (ADR 0024): koncowy audyt glownego agenta; wymagany wysilek mierzony hakiem, werdykt liczy kod
      const stop = (powod) => { s.status = 'nieudany'; cp.wynik = 'ZATRZYMANE'; cp.powod = `${stan.id}: ${powod}`; cp.koszt_suma = kosztSuma(); zapisz(cp); };
      if (s.status === 'nieudany' && s.proby.length >= stan.maks_prob) { cp.wynik = 'ZATRZYMANE'; cp.powod = `${stan.id}: ${s.proby.at(-1)?.wynik} (ponowny audyt: asf master ${zadanieId})`; if (s.master?.werdykt === 'POPRAWKI' && /^POPRAWKI/.test(s.proby.at(-1)?.wynik ?? '')) wyzw = stan.id; break; }
      const M = czytajMaster(); const stanyPrzed = def.stany.slice(0, def.stany.indexOf(stan)).filter((x) => !x.tylko_w_rundzie || rundaOtwarta(cp)); // E026: stany rundy licza sie tylko w otwartej rundzie
      const proba = { nr: s.proby.length + 1, start: teraz(), sesja: null, sha_przed: git(ctx.projektDir, 'rev-parse', 'HEAD').out, wynik: null }; s.proby.push(proba); s.status = 'w_toku'; zapisz(cp);
      info(`${stan.id}: master review · model ${M.model} · wysilek ${M.effort}${M.effort_wymagany ? ' wymagany' : ''} · kontrola przed startem`);
      const odmowy = przedStartemMaster({ def: M, cp, stanyPrzed, hash: hashDrzewa(ctx.projektDir), raportTestow: raportTestowProjektu(M, ctx.rejestr?.profile, ctx.projektDir) });
      if (odmowy.length) { proba.koniec = teraz(); proba.koszt = 0; proba.wynik = `odmowa przed startem: ${odmowy.join('; ')}`; info(`${stan.id}: ODMOWA PRZED STARTEM, bez kosztu:`); for (const o of odmowy) console.error(`  ${o}`); stop(proba.wynik); break; }
      let w; try { w = await master({ ctx, cp, def: M, stanyPrzed, zadanieId, tabela: ROUTING ?? czytajTabele(), log: (m) => info(`${stan.id}: ${m}`), onInit: (id) => { proba.sesja = id; zapisz(cp); } }); } catch (e) { proba.koniec = teraz(); proba.wynik = `blad: ${e.message}`; stop(proba.wynik); break; }
      proba.koniec = teraz(); proba.koszt = w.koszt; proba.tury = w.tury; proba.sesja = w.sesja; proba.model = w.model; proba.wynik = w.werdykt === 'ZATWIERDZONE' ? 'OK' : `${w.werdykt}: ${w.powod}`;
      s.master = { werdykt: w.werdykt, powod: w.powod, tresc: w.tresc, hash_drzewa: w.hash_drzewa, kiedy: w.kiedy, plik: w.plik, ustalenia: w.ustalenia, ustalenia_typ: w.ustalenia_typ ?? null, braki: w.braki };
      if (w.werdykt !== 'ZATWIERDZONE') { stop(`${w.werdykt}: ${w.powod}`); if (w.werdykt === 'POPRAWKI') wyzw = stan.id; break; }
      proba.sha_po = proba.sha_przed; s.status = 'zakonczony'; s.raport = { status: 'OK', werdykt: w.werdykt, dowody: [`master review ${M.model}/${w.model.effort} -> ${w.werdykt}`, `hash drzewa -> ${w.hash_drzewa}`, `protokol -> ${w.plik}`] };
      cp.master = { werdykt: w.werdykt, hash_drzewa: w.hash_drzewa, model: w.model.model, effort: w.model.effort, sesja: w.sesja, kiedy: w.kiedy }; cp.koszt_suma = kosztSuma(); zapisz(cp); info(`${stan.id}: PRZYJETY -> checkpoint ${s.proby.length} · zatwierdzona wersja kodu ${w.hash_drzewa}`); continue;
    }
    const maksTur = stan.maks_tur ? Math.min(stan.maks_tur, tury[stan.id] ?? stan.maks_tur) : null; // E026: limit tur sesji stanu (docs Agent SDK: maxTurns; po przekroczeniu wynik error_max_turns)
    const zgodaStanu = () => s.zgoda ?? (stan.zgoda_ze_stanu ? cp.stany[stan.zgoda_ze_stanu]?.zgoda ?? null : null); // E026: poprawka dziedziczy zgode czlowieka z implementacji (ta sama rola, ten sam plan zmiany)
    for (;;) {
      let proba, resume = null, prompt;
      if (s.status === 'bramka' || s.status === 'w_toku') {
        proba = s.proby.at(-1); resume = proba?.sesja ?? null;
        if (!resume) { info(`${stan.id}: przerwany bez identyfikatora sesji -> rollback i nowa proba`); proba.wynik = 'przerwany'; if (stan.rollback) proba.rollback = cofnij(stan, proba); s.status = 'nieudany'; continue; }
        proba.wznowienia = (proba.wznowienia ?? 0) + 1;
        if (s.status === 'bramka') s.zgoda = { sesja: resume, czas: teraz() }; // zgoda czlowieka dotyczy stanu zadania, nie jednej sesji: kolejne proby tego stanu ja dziedzicza
        prompt = s.status === 'bramka'
          ? 'Zgoda udzielona przez człowieka. Kontynuuj od miejsca, w którym sesja się zatrzymała, i na koniec oddaj raport według schematu.'
          : 'Sesja została przerwana (proces silnika workflow zginął w trakcie pracy). Sprawdź stan repozytorium (git status, git diff), dokończ tylko ten stan workflow i oddaj raport według schematu z dowodami.';
        info(`${stan.id}: ${s.status === 'bramka' ? 'po zgodzie' : 'po awarii'} wznawiam sesje ${resume} (proba ${proba.nr}, wznowienie ${proba.wznowienia})`);
      } else {
        if (s.proby.length >= stan.maks_prob) { cp.wynik = 'ZATRZYMANE'; cp.powod = `${stan.id}: wyczerpane proby (${stan.maks_prob}); ostatnia: ${s.proby.at(-1)?.wynik}`; if (PETLA && stan.id === PETLA.od) wyzw = stan.id; break; }
        proba = { nr: s.proby.length + 1, start: teraz(), sesja: null, sha_przed: git(ctx.projektDir, 'rev-parse', 'HEAD').out, wynik: null, limit_s: limitS };
        if (maksTur) proba.limit_tur = maksTur;
        // E029 (ADR 0029, scenariusz C3): stan z rollbackiem zapamietuje zmiany, ktore leza w drzewie PRZED proba (zmiana czlowieka zapisana w trakcie zadania,
        // praca wczesniejszych stanow); cofniecie nieudanej proby wraca do tej migawki. Do 0.28.0 cofniecie wracalo do HEAD i kasowalo wszystko.
        if (stan.rollback && String(spawnSync('git', ['status', '--porcelain'], { cwd: ctx.projektDir, encoding: 'utf8' }).stdout ?? '').trim()) { const kat = path.join(ctx.runtime, 'workflow', 'proby', zadanieId, `${stan.id}-${proba.nr}`); const m = migawka(ctx.projektDir, kat); proba.migawka_przed = { katalog: wRuntime(kat), sha: m.sha, drzewo: m.drzewo, pliki: m.pliki, usuniete: m.usuniete }; info(`${stan.id}: w drzewie leza zmiany sprzed proby (${[...m.pliki, ...m.usuniete].length}); migawka ${proba.migawka_przed.katalog}`); }
        s.proby.push(proba); prompt = szablon(stan.prompt, daneSzablonu());
        const d0 = dobor(stan.rola); info(`${stan.id}: ${rundaOtwarta(cp) && stan.tylko_w_rundzie ? `runda ${rundaOtwarta(cp).nr} · ` : ''}proba ${proba.nr}/${stan.maks_prob} · limit ${limitS} s${maksTur ? ` · limit tur ${maksTur}` : ''} · budzet ${budzety[stan.id] ?? d0?.budzet_usd ?? stan.budzet_usd ?? '-'} USD · rola ${stan.rola}${d0 ? ` · model ${d0.model} · wysilek ${d0.effort}` : ''}`);
      }
      s.status = 'w_toku'; zapisz(cp);
      const d0b = dobor(stan.rola); const d = d0b && budzety[stan.id] ? { ...d0b, budzet_usd: budzety[stan.id] } : d0b; const nies = d && sprawdzone(d); // E023: do pracy ida tylko pary sprawdzone prawdziwa sesja (asf modele --sprawdz)
      if (nies) { proba.koniec = teraz(); proba.koszt = 0; proba.wynik = `obsluga modelu: ${nies}`; s.status = 'nieudany'; cp.wynik = 'ZATRZYMANE'; cp.powod = `${stan.id}: ${nies}; uruchom: node scripts/asf.mjs modele --sprawdz`; cp.koszt_suma = kosztSuma(); zapisz(cp); info(`${stan.id}: ${cp.powod}`); break; }
      // subagent bez pola model w karcie dziedziczy model przez CLAUDE_CODE_SUBAGENT_MODEL; karta z polem model wygrywa (doctor pilnuje zgodnosci z tabela)
      const out = await sesja(ctx, { prompt, schema: SCHEMATY[stan.schemat], resume, model: d?.model ?? model, effort: d?.effort, limitS, ...(maksTur ? { maxTurns: maksTur } : {}), budzetUsd: d?.budzet_usd ?? budzety[stan.id] ?? stan.budzet_usd, log: info, opcje: d ? { env: { ...ctx.env, CLAUDE_CODE_SUBAGENT_MODEL: d.model } } : {}, onInit: (id) => {
        proba.sesja = id; zapisz(cp); const zg = zgodaStanu();
        if (!resume && (stan.bramka || stan.zgoda_ze_stanu) && zg) { const kat = path.join(ctx.runtime, 'zgody'); mkdirSync(kat, { recursive: true }); writeFileSync(path.join(kat, `${id}.json`), JSON.stringify({ session_id: id, projekt: ctx.projekt, kto: 'workflow', przeniesiona_z: zg.sesja, zadanie: zadanieId, stan: stan.id, kiedy: teraz() }, null, 2)); info(`${stan.id}: zgoda czlowieka z sesji ${zg.sesja.slice(0, 8)}${s.zgoda ? '' : ` (stan ${stan.zgoda_ze_stanu})`} przeniesiona na probe ${proba.nr} (sesja ${id.slice(0, 8)})`); }
      } });
      proba.koniec = teraz(); if (out.result) { proba.koszt = out.result.total_cost_usd; proba.tury = out.result.num_turns; info(`${stan.id}: ${podsumuj(out.result)}`); }
      if (!d && out.init) proba.model = kontrola({ modele_pomocnicze: czytajTabele().modele_pomocnicze ?? [] }, { model: model ?? out.init.model }, out.init, out.result, out.wysilki); // bez tabeli: tylko zapis do rachunku
      if (d && out.init) { // E023: czy pracowal zadany model i wysilek; rozbieznosc zatrzymuje zadanie bez ponawiania
        proba.model = kontrola(ROUTING, d, out.init, out.result, out.wysilki); info(`${stan.id}: model ${proba.model.model} · wysilek ${proba.model.effort ?? 'nie podany'} · rachunek ${Object.entries(proba.model.uzyte).map(([m, c]) => `${m} ${c} USD`).join(', ') || '-'}`);
        if (!proba.model.zgodne) { proba.wynik = `rozbieznosc modelu: ${proba.model.powody.join('; ')}`; if (stan.rollback) proba.rollback = cofnij(stan, proba); s.status = 'nieudany'; cp.wynik = 'ZATRZYMANE'; cp.powod = `${stan.id}: ${proba.wynik} (decyzja czlowieka)`; cp.koszt_suma = kosztSuma(); zapisz(cp); info(`${stan.id}: ROZBIEZNOSC MODELU -> zadanie zatrzymane`); break; }
      }
      if (out.result?.deferred_tool_use) {
        proba.wynik = 'bramka'; s.status = 'bramka'; cp.wynik = 'BRAMKA'; cp.powod = `${stan.id}: delegacja do ${stan.rola} czeka na zgode czlowieka`; cp.koszt_suma = kosztSuma(); zapisz(cp);
        info(`BRAMKA: node scripts/zgoda.mjs ${ctx.projekt} ${proba.sesja} · potem: asf resume ${cel}`); wypisz(); process.exit(3);
      }
      if (out.result && out.result.num_turns === 0 && !out.przerwane && (out.result.total_cost_usd ?? 0) < 0.001 && !out.result.structured_output) { /* E020: po wewnetrznym ponowieniu structured output num_turns bywa 0 mimo pracy; prompt zablokowany = zero kosztu i zero raportu */ proba.wynik = 'sesja bez tury (prompt odrzucony przez hook UserPromptSubmit?)'; s.status = 'nieudany'; cp.wynik = 'ZATRZYMANE'; cp.powod = `${stan.id}: sesja zakonczyla sie bez tury; ponawianie tego samego promptu nie ma sensu (sprawdz dziennik audytu: straznik-zadania)`; break; }
      if (out.result?.subtype === 'error_max_budget_usd' || /maximum budget|Budget limit reached/i.test(out.blad ?? '')) proba.wynik = 'budzet'; // E023: SDK zglasza przekroczony budzet takze jako blad procesu
      else if (out.przerwane === 'limit') proba.wynik = 'limit';
      else if (out.result?.subtype === 'error_max_turns' || /max(imum)? (number of )?turns/i.test(out.blad ?? '')) proba.wynik = `limit tur (${maksTur ?? 'domyslny'}): sesja przerwana bez raportu`; // E026: docs (Agent SDK): maxTurns -> subtype error_max_turns
      else if (out.przerwane === 'blad') proba.wynik = `blad: ${out.blad}`;
      else if (!out.result || out.result.subtype !== 'success') proba.wynik = out.result?.subtype === 'error_max_budget_usd' ? 'budzet' : (out.result?.subtype ?? 'brak wyniku');
      else if (out.result.is_error === true) proba.wynik = 'sesja zglosila blad (is_error) mimo wyniku success'; // E025: docs (Agent SDK): is_error bywa prawda takze przy subtype success
      else {
        const raport = out.result.structured_output; const { powody, zatrzymaj } = sprawdzRaport(stan, raport, ['implementacja', 'testy', 'poprawka'].includes(stan.schemat) ? dowodyDla() : null, rundaOtwarta(cp));
        // E028 (ADR 0028): tester rozlicza KAZDE kryterium z analizy. Do 0.27.x liczby nikt nie porownywal (MAG-8: analiza 6 kryteriow, raport testera 5, wynik GOTOWE)
        if (stan.schemat === 'testy' && raport && typeof raport === 'object' && Array.isArray(raport.kryteria)) { const an = def.stany.filter((x) => x.schemat === 'analiza').map((x) => cp.stany[x.id]?.raport?.kryteria).find(Array.isArray); if (an && an.length !== raport.kryteria.length) powody.push(`kryteria: analiza podala ${an.length}, raport testera rozlicza ${raport.kryteria.length} (kazde kryterium z analizy ma miec wlasny wiersz)`); }
        if (!powody.length && ROUTING && stan.schemat === 'analiza') { const nowa = podniesKlase(ROUTING, cp.routing, cp.tresc, raport.pliki ?? []); if (nowa !== cp.routing) { cp.routing = nowa; info(`routing modeli: klasa podniesiona do ${nowa.klasa.toUpperCase()} · ${nowa.powod}`); } }
        if (!powody.length) { proba.wynik = 'OK'; proba.sha_po = git(ctx.projektDir, 'rev-parse', 'HEAD').out; proba.zmiany = git(ctx.projektDir, 'status', '--porcelain').out.split(/\r?\n/).filter(Boolean); if (Z_DOWODAMI) { proba.drzewo = odciskKodu(ctx.projektDir).drzewo; proba.dowod = raport.testy?.dowod ?? null; } s.status = 'zakonczony'; s.raport = raport; cp.koszt_suma = kosztSuma(); zapisz(cp); info(`${stan.id}: PRZYJETY -> checkpoint ${s.proby.length}`);
          // E028 (ADR 0028): kazde zalozenie analityka staje sie sprawa do decyzji czlowieka; praca idzie dalej, ale bez decyzji zadanie nie dostanie wyniku GOTOWE
          if (stan.schemat === 'analiza') { const nowe = sprawyZAnalizy(); const wszystkie = (raport.zalozenia ?? []).length; info(`${stan.id}: zalozenia analityka: ${wszystkie}${wszystkie ? ` · sprawy do decyzji czlowieka: ${nowe.join(', ') || 'juz w rejestrze'} (node scripts/asf.mjs blokery ${zadanieId})` : ' · analityk niczego nie zalozyl'}`); }
          break; }
        proba.wynik = `odrzucony: ${powody.join('; ')}`; s.raport_odrzucony = raport;
        if (zatrzymaj && raport?.status === 'BLOKADA') { const r = otworz(plikSpraw(), { rodzaj: 'stan', zrodlo: `stan:${stan.id}`, tresc: `raport stanu ${stan.id} ze statusem BLOKADA: ${powody.filter((x) => !/^status /.test(x)).join('; ').slice(0, 300) || 'rola nie podala przyczyny'}`, sesja: proba.sesja }); info(`${stan.id}: BLOKADA zgloszona w raporcie -> sprawa ${r.id} w rejestrze blokerow`); } // E028: blokada z raportu nie ginie w checkpoincie
        if (zatrzymaj) { s.status = 'nieudany'; cp.wynik = 'ZATRZYMANE'; cp.powod = `${stan.id}: ${powody.join('; ')} (decyzja czlowieka)`; if (PETLA && stan.id === PETLA.od) { proba.rollback = cofnij(stan, proba); info(`${stan.id}: pozycja sporna albo blokada -> drzewo wraca do migawki rundy: ${proba.rollback.join(', ') || 'nic do cofniecia'}`); wyzw = stan.id; } break; }
      }
      // porazka proby: rollback (gdy stan zmienia repozytorium), potem kolejna proba albo ZATRZYMANE
      if (stan.rollback) { proba.rollback = cofnij(stan, proba); info(`${stan.id}: rollback -> ${proba.rollback.length ? proba.rollback.join(', ') : 'nic do cofniecia'}`); }
      s.status = 'nieudany'; cp.koszt_suma = kosztSuma(); zapisz(cp);
      info(`${stan.id}: proba ${proba.nr} NIEUDANA (${proba.wynik})`);
      if (ROUTING && proba.wynik === 'budzet') { cp.wynik = 'ZATRZYMANE'; cp.powod = `${stan.id}: budzet ${d?.budzet_usd ?? stan.budzet_usd} USD wyczerpany (model ${d?.model}, wysilek ${d?.effort}); silnik nie ponawia i nie zmienia modelu (decyzja czlowieka)`; break; }
    }
    if (cp.wynik === 'ZATRZYMANE') break;
  }
  // E027 (ADR 0027): sprawdzenie nie przeszlo na zmianie kodu zapisanej poza sesja fabryki. Fabryka nie naprawia zmiany, ktorej nie zrobila: petla poprawek nie rusza, decyduje czlowiek.
  const cudza = cp.wynik === 'ZATRZYMANE' && wyzw ? cudzaZmiana(cp) : null;
  if (cudza) { cp.powod = `${cp.powod} · zmiana zapisana poza sesja fabryki (${cudza.kod_poza_fabryka.map((p) => p.split('/').pop()).join(', ')}): petla poprawek jej nie naprawia`; info(`swiezosc: ${wyzw} nie przeszly na zmianie zapisanej poza sesja fabryki: ${cudza.kod_poza_fabryka.join(', ')}`); info('swiezosc: fabryka nie naprawia zmiany, ktorej nie zrobila. Cofnij zmiane i wznow zadanie (akceptacja wroci bez sesji) albo oddaj ja petli poprawek: asf resume ' + cel + ' --odblokuj'); break; }
  if (cp.wynik === 'ZATRZYMANE' && wyzw && PETLA && poWyzwalaczu(wyzw)) continue; // runda otwarta: lista stanow od nowa
  break;
  }
  if (!cp.wynik) {
    const R = rundaOtwarta(cp); if (R) { zamknijRunde(cp, R, 'NAPRAWIONE', { hash: hashDrzewa(ctx.projektDir) }); info(`petla: runda ${R.nr} zamknieta: NAPRAWIONE · wszystkie sprawdzenia przeszly na wersji kodu ${R.hash_po} · koszt rundy ${R.koszt.toFixed(2)} USD`); }
    // E028 (ADR 0028): koniec listy stanow NIE jest wynikiem. Jedyne miejsce, w ktorym silnik pisze GOTOWE: werdykt oceny definicji ukonczenia (sdk/dod.mjs).
    // Wszystkie stany przyjete, a lista warunkow niespelniona = NIEUKONCZONE (kod wyjscia 6); wznowienie po decyzjach czlowieka liczy liste od nowa, bez sesji.
    const { ocena: ocenaDod, w: wd } = ocenDod(); for (const l of linieDod(ocenaDod, zadanieId, ctx.projekt)) info(l);
    cp.wynik = wd.wynik; cp.powod = wd.powod;
    if (wd.wynik === 'GOTOWE') { cp.stan_biezacy = def.koniec; cp.zakonczono = teraz(); } else info(`protokol odbioru: ${cp.dod.protokol} · po decyzjach czlowieka: node scripts/asf.mjs resume ${zadanieId}`);
    if (MA_AKCEPTACJE && wd.wynik === 'GOTOWE') { // E027 (ADR 0027): akceptacja = odcisk tego, co lezy na dysku w chwili zatwierdzenia; kopia checkpointu pozwala wrocic do niej bez sesji
      const b = badanie(); const ms = def.stany.filter((x) => x.typ === 'master-review').map((x) => cp.stany[x.id]?.master).find(Boolean);
      const a = zapiszAkceptacje(cp, b.teraz, { wersja: ctx.wersja, konfiguracja: b.projekt.konfiguracja, protokol: ms?.plik ?? null, werdykt: ms?.werdykt ?? null });
      cp.koszt_suma = kosztSuma(); mkdirSync(katAkc, { recursive: true }); writeFileSync(path.join(katAkc, `${zadanieId}-${a.nr}.json`), JSON.stringify(cp, null, 1) + '\n');
      info(`swiezosc: akceptacja ${a.nr} zapisana · kod ${a.odcisk.kod} · wymagania ${a.odcisk.wymagania} · reguly ${a.odcisk.reguly}`); info(`swiezosc: drzewo Git ${a.odcisk.drzewo} · zatwierdzenie: node scripts/asf.mjs zatwierdz ${zadanieId}`);
    }
  }
  cp.koszt_suma = kosztSuma(); zapisz(cp);
  wypisz();
  info(`${cp.wynik}${cp.powod ? ': ' + cp.powod : ''} · koszt ${cp.koszt_suma} USD · checkpoint ${path.relative(root, plikCp).replace(/\\/g, '/')}`);
  process.exit(cp.wynik === 'GOTOWE' ? 0 : cp.wynik === 'ESKALACJA' ? 5 : cp.wynik === 'NIEUKONCZONE' ? 6 : 4);
}
const streszczenie = () => ({ projekt: cp.projekt, zadanie: cp.zadanie, workflow: cp.workflow, wynik: cp.wynik, stan_biezacy: cp.stan_biezacy, powod: cp.powod, koszt_suma: cp.koszt_suma, ...(cp.dod ? { dod: cp.dod } : {}), ...(cp.akceptacje?.length || cp.uniewaznienia?.length ? { swiezosc: { akceptacje: cp.akceptacje?.length ?? 0, uniewaznienia: cp.uniewaznienia?.length ?? 0, ostatnia: cp.akceptacje?.at(-1) ? { nr: cp.akceptacje.at(-1).nr, kod: cp.akceptacje.at(-1).odcisk.kod, wymagania: cp.akceptacje.at(-1).odcisk.wymagania, reguly: cp.akceptacje.at(-1).odcisk.reguly } : null } } : {}), ...(cp.petla ? { petla: { runda: cp.petla.runda, dozwolone: cp.petla.dozwolone, wynik: cp.petla.wynik, koszt: kosztPetli(cp), eskalacja: cp.petla.eskalacja?.plik ?? null } } : {}), stany: Object.fromEntries(Object.entries(cp.stany).map(([k, v]) => [k, { status: v.status, proby: v.proby.length, ostatnia: v.proby.at(-1)?.wynik ?? null, sesja: v.proby.at(-1)?.sesja ?? null }])) });
// Streszczenie na koniec przebiegu (0.26.2). W terminalu jedna linia na stan: pelny JSON spychal z ekranu powod zatrzymania i raport eskalacji.
// W potoku, w pliku i z flaga --json: JSON jak dotad (czytaja go skrypty).
function wypisz() {
  const s = streszczenie();
  if (!process.stdout.isTTY || args.includes('--json')) { console.log(JSON.stringify(s, null, 1)); return; }
  for (const [id, v] of Object.entries(s.stany)) console.log(`  ${id.padEnd(14)} ${String(v.status).padEnd(11)} proby ${v.proby} · ${String(v.ostatnia ?? '-').slice(0, 84)}`);
}
main().catch((e) => blad(e?.message ?? String(e)));
