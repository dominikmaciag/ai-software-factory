// dowody.mjs - rejestr dowodow (E025, ADR 0025): dowodem jest rekord zapisany przez program, ktory uruchomil polecenie, nie zdanie w raporcie roli.
// Rekord D-NNNN.json lezy w runtime/<projekt>/dowody/<zadanie>/ razem z pelnym logiem (logi/), lista wykonanych testow (testy/),
// mapa plikow konfiguracji (konfiguracje/) i lancuchem skrotow (lancuch.jsonl). Rekordy pisze runner bramek (guardians/bramki.mjs).
// Uzycie:
//   node guardians/dowody.mjs <zadanie>                 lista rekordow zadania
//   node guardians/dowody.mjs <zadanie> --pokaz D-0005  jeden rekord
//   node guardians/dowody.mjs <zadanie> --sprawdz [--tabela] [--kopia]   czy dowody sa wazne dla kodu w katalogu roboczym i konfiguracji wydania
//                                                       (--kopia: najpierw powtorz bramki w czystej kopii katalogu roboczego)
//   node guardians/dowody.mjs <zadanie> --commit        czy commit (HEAD) zawiera to, co sprawdzono, i czy przechodzi bramki w czystej kopii
//   node guardians/dowody.mjs <projekt>                 zadania projektu, ktore maja rekordy
//   node guardians/dowody.mjs --check                   spojnosc guardians/dowody.json i schematu rekordu
// Kod wyjscia: 0 dowody wazne (albo sama lista), 1 niewazne, 2 blad uzycia.
import { readFileSync, writeFileSync, appendFileSync, mkdirSync, existsSync, readdirSync, rmSync, cpSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const GUARDIANS = path.dirname(fileURLToPath(import.meta.url));
export const root = path.resolve(GUARDIANS, '..');
const sha256 = (t) => createHash('sha256').update(t).digest('hex');
const lf = (t) => String(t).replace(/^﻿/, '').replace(/\r\n/g, '\n');
const g = (dir, a, o = {}) => spawnSync('git', a, { cwd: dir, encoding: 'utf8', windowsHide: true, ...o });
const czytajJson = (p) => JSON.parse(lf(readFileSync(p, 'utf8')));
const kr = (x) => String(x ?? '?').slice(0, 8);
export const ZRODLA = ['start', 'rola', 'bramka', 'czysta-kopia', 'commit', 'naprawa', 'ci']; // 0.26.0 (E026): naprawa = test pozycji z listy poprawek, uruchomiony przez petle w czystej kopii (zawsze z filtrem)
const ROBOCZE = ['rola', 'bramka']; // rekordy z uruchomien w katalogu roboczym (czysta kopia jest sprawdzana osobno)
export const KODY = ['BRAK_REKORDU', 'LANCUCH', 'EXIT', 'ZERO_TESTOW', 'LICZBY', 'ZAKRES', 'INNA_KONFIGURACJA', 'INNY_KOD', 'NIEPOWTARZALNE'];

// ---------- reguly ----------
export const czytajReguly = (r = root) => czytajJson(path.join(r, 'guardians', 'dowody.json'));
export function sprawdzReguly(reg, r = root) {
  const p = [];
  if (!Array.isArray(reg.rekordy_dla) || !reg.rekordy_dla.length) p.push('brak listy rekordy_dla');
  if (!reg.wymagane || !Object.keys(reg.wymagane).length) p.push('brak listy wymagane');
  for (const [profil, lista] of Object.entries(reg.wymagane ?? {})) for (const id of lista) if (!(reg.rekordy_dla ?? []).includes(id)) p.push(`wymagane.${profil}: bramka ${id} nie ma rekordu (rekordy_dla)`);
  for (const [profil, lista] of Object.entries(reg.czysta_kopia?.bramki ?? {})) for (const id of lista) if (!(reg.rekordy_dla ?? []).includes(id)) p.push(`czysta_kopia.${profil}: bramka ${id} nie ma rekordu (rekordy_dla)`);
  if (!Array.isArray(reg.konfiguracja) || !reg.konfiguracja.length) p.push('brak listy plikow konfiguracji');
  for (const w of reg.konfiguracja ?? []) { if (/[<*]/.test(w)) continue; if (!existsSync(path.join(r, w))) p.push(`konfiguracja: brak pliku ${w}`); }
  return p;
}

// ---------- odciski ----------
/** Wersja kodu w katalogu: commit, drzewo (skrot tresci calego drzewa plikow, taki sam przed commitem i po commicie tej samej tresci), hash z E019. */
export function odciskKodu(dir) {
  const o = (...a) => String(g(dir, a).stdout ?? '');
  const head = o('rev-parse', 'HEAD'); const status = o('status', '--porcelain', '--untracked-files=all');
  const hash_drzewa = sha256(head + status + o('diff')).slice(0, 16); // ta sama definicja co hashDrzewa w bramki.mjs i sdk/review.mjs
  // drzewo: tymczasowy indeks (indeks projektu zostaje nietkniety); git add -A bierze pliki sledzone i nowe spoza .gitignore
  const idx = path.join(os.tmpdir(), `asf-indeks-${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`); const env = { ...process.env, GIT_INDEX_FILE: idx };
  let drzewo = '';
  try { g(dir, ['read-tree', 'HEAD'], { env }); g(dir, ['add', '-A'], { env }); drzewo = String(g(dir, ['write-tree'], { env }).stdout ?? '').trim(); } finally { rmSync(idx, { force: true }); rmSync(idx + '.lock', { force: true }); }
  return { commit: head.trim().slice(0, 12), drzewo: drzewo.slice(0, 12), hash_drzewa, zmienione: status.split(/\r?\n/).filter((l) => l.trim()).length };
}
/** drzewo commita (do porownania z drzewem z rekordow) */
export const drzewoCommita = (dir, rev = 'HEAD') => String(g(dir, ['rev-parse', `${rev}^{tree}`]).stdout ?? '').trim().slice(0, 12);
/** pliki rozniace dwa drzewa: [{ stan: 'A'|'D'|'M', plik }] (A = jest tylko w drugim, D = jest tylko w pierwszym) */
export const rozniceDrzew = (dir, a, b) => String(g(dir, ['diff-tree', '-r', '--name-status', a, b]).stdout ?? '').split(/\r?\n/).filter(Boolean).map((l) => { const [stan, ...r] = l.split(/\t/); return { stan: stan[0], plik: r.join('\t') }; });

/** zrodlo plikow konfiguracji: katalog na dysku albo tag Git (wydanie) */
export const zDysku = (katalog) => ({ czytaj: (rel) => { const p = path.join(katalog, rel); return existsSync(p) ? readFileSync(p, 'utf8') : null; }, lista: (rel) => { const p = path.join(katalog, rel); return existsSync(p) ? readdirSync(p).sort() : []; } });
export const zTagu = (repo, tag) => ({ czytaj: (rel) => { const r = g(repo, ['show', `${tag}:${rel}`]); return r.status === 0 ? r.stdout : null; }, lista: (rel) => { const r = g(repo, ['ls-tree', '--name-only', `${tag}:${rel}`]); return r.status === 0 ? r.stdout.split(/\r?\n/).filter(Boolean).sort() : []; } });
/** Odcisk konfiguracji fabryki: skrot plikow z listy w guardians/dowody.json (tresc z koncami linii LF). Zwraca { odcisk, pliki: { sciezka: skrot } }. */
export function odciskKonfiguracji(zrodlo, profil = 'java-spring', workflow = 'zadanie') {
  let reg = { konfiguracja: [] }; try { reg = JSON.parse(lf(zrodlo.czytaj('guardians/dowody.json') ?? '{}')); } catch {}
  const pliki = {}; const skrot = (t) => (t == null ? 'brak' : sha256(lf(t)).slice(0, 12));
  for (const w of new Set(['guardians/dowody.json', ...(reg.konfiguracja ?? [])])) {
    const rel = w.replace('<profil>', profil).replace('<workflow>', workflow);
    if (!rel.includes('*')) { pliki[rel] = skrot(zrodlo.czytaj(rel)); continue; }
    const kat = path.posix.dirname(rel); const re = new RegExp('^' + path.posix.basename(rel).replace(/\./g, '\\.').replace(/\*/g, '.*') + '$');
    for (const n of zrodlo.lista(kat).filter((x) => re.test(x))) pliki[`${kat}/${n}`] = skrot(zrodlo.czytaj(`${kat}/${n}`));
  }
  const posort = Object.fromEntries(Object.keys(pliki).sort().map((k) => [k, pliki[k]]));
  return { odcisk: sha256(Object.entries(posort).map(([k, v]) => `${k}:${v}`).join('\n')).slice(0, 16), pliki: posort };
}
/** odcisk konfiguracji wydania przypietego w projekcie (z tagu vX.Y.Z w repozytorium orkiestratora); null, gdy tagu nie ma */
export function odciskWydania(repo, wersja, profil, workflow) {
  if (!wersja || g(repo, ['rev-parse', '-q', '--verify', `refs/tags/v${wersja}`]).status !== 0) return null;
  const z = zTagu(repo, `v${wersja}`); if (z.czytaj('guardians/dowody.json') == null) return null; // wydanie sprzed rejestru dowodow (< 0.25.0)
  return { wersja, ...odciskKonfiguracji(z, profil, workflow) };
}

// ---------- rekord i lancuch ----------
const kanon = (v) => (Array.isArray(v) ? `[${v.map(kanon).join(',')}]` : v && typeof v === 'object' ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${kanon(v[k])}`).join(',')}}` : JSON.stringify(v ?? null));
/** skrot rekordu z TRESCI (klucze posortowane), nie z bajtow pliku: zmiana koncow linii przez edytor niczego nie zrywa */
export const skrotRekordu = (r) => sha256(kanon(r));
const wLinii = (v) => (Array.isArray(v) ? `[${v.map(wLinii).join(', ')}]` : v && typeof v === 'object' ? `{ ${Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${wLinii(x)}`).join(', ')} }` : JSON.stringify(v ?? null));
/** rekord jako plik do czytania przez czlowieka: jedno pole w linii, pola zagniezdzone w jednej linii */
export const ladnie = (r) => `{\n${Object.entries(r).map(([k, v]) => ` ${JSON.stringify(k)}: ${wLinii(v)}`).join(',\n')}\n}\n`;
export const katalogDowodow = (runtime, zadanie) => path.join(runtime, 'dowody', zadanie ?? '_luzem');
const POLA = JSON.parse(readFileSync(path.join(GUARDIANS, 'dowod.schema.json'), 'utf8')).required;
const surowyLancuch = (kat) => { const p = path.join(kat, 'lancuch.jsonl'); return existsSync(p) ? readFileSync(p, 'utf8').split(/\r?\n/).filter((l) => l.trim()) : []; };

/** Zapisuje rekord, log, liste testow i wpis lancucha. `pola` bez id i log; zwraca gotowy rekord. */
export function zapiszDowod(kat, pola, { log = '', testy = null, konfiguracja = null } = {}) {
  for (const k of ['logi', 'testy', 'konfiguracje']) mkdirSync(path.join(kat, k), { recursive: true });
  const linie = surowyLancuch(kat); const nr = linie.reduce((m, l) => { try { return Math.max(m, Number(JSON.parse(l).id.slice(2))); } catch { return m; } }, 0) + 1;
  const id = `D-${String(nr).padStart(4, '0')}`;
  const rekord = { id, ...pola, log: { plik: `logi/${id}.log`, sha256: sha256(log) } };
  if (testy && rekord.zakres) rekord.zakres = { ...rekord.zakres, lista: `testy/${id}.txt` };
  const braki = POLA.filter((k) => !(k in rekord)); if (braki.length) throw new Error(`rekord dowodu bez pol: ${braki.join(', ')}`);
  if (!ZRODLA.includes(rekord.zrodlo)) throw new Error(`rekord dowodu: nieznane zrodlo ${rekord.zrodlo}`);
  if (!Number.isInteger(rekord.exit)) throw new Error('rekord dowodu: exit musi byc liczba calkowita (kod wyjscia polecenia)');
  writeFileSync(path.join(kat, 'logi', `${id}.log`), log);
  if (testy) writeFileSync(path.join(kat, 'testy', `${id}.txt`), testy.join('\n') + '\n');
  if (konfiguracja?.odcisk) { const p = path.join(kat, 'konfiguracje', `${konfiguracja.odcisk}.json`); if (!existsSync(p)) writeFileSync(p, JSON.stringify(konfiguracja.pliki ?? {}, null, 1) + '\n'); }
  writeFileSync(path.join(kat, `${id}.json`), ladnie(rekord), { flag: 'wx' });
  appendFileSync(path.join(kat, 'lancuch.jsonl'), JSON.stringify({ id, rekord: skrotRekordu(rekord), log: rekord.log.sha256, poprzedni: linie.length ? sha256(linie.at(-1)) : null, kiedy: new Date().toISOString() }) + '\n');
  return rekord;
}
export const czytajDowody = (kat) => (existsSync(kat) ? readdirSync(kat).filter((f) => /^D-\d{4}\.json$/.test(f)).sort().flatMap((f) => { try { return [czytajJson(path.join(kat, f))]; } catch { return []; } }) : []);
export const listaTestow = (kat, id) => { const p = path.join(kat, 'testy', `${id}.txt`); return existsSync(p) ? readFileSync(p, 'utf8').split(/\r?\n/).filter(Boolean) : []; };
export const mapaKonfiguracji = (kat, odcisk) => { const p = path.join(kat, 'konfiguracje', `${odcisk}.json`); try { return czytajJson(p); } catch { return null; } };

/** Lancuch: kazdy wpis wskazuje skrot poprzedniego, skrot rekordu i skrot logu. Zwraca liste problemow { kod: 'LANCUCH', id, opis }. */
export function sprawdzLancuch(kat) {
  const p = []; const zle = (id, opis) => p.push({ kod: 'LANCUCH', id, opis: `${id}: ${opis}` }); const w = new Set(); let poprz = null;
  for (const [i, surowa] of surowyLancuch(kat).entries()) {
    let l; try { l = JSON.parse(surowa); } catch { zle(`linia ${i + 1}`, 'wpis lancucha nieczytelny'); poprz = sha256(surowa); continue; }
    w.add(l.id);
    if ((l.poprzedni ?? null) !== poprz) zle(l.id, 'lancuch przerwany (poprzedni wpis usuniety albo zmieniony)');
    const plik = path.join(kat, `${l.id}.json`);
    if (!existsSync(plik)) zle(l.id, 'rekord usuniety');
    else { let r = null; try { r = czytajJson(plik); } catch { zle(l.id, 'rekord nieczytelny'); } if (r && skrotRekordu(r) !== l.rekord) zle(l.id, 'tresc rekordu zmieniona po zapisie'); }
    const lg = path.join(kat, 'logi', `${l.id}.log`);
    if (!existsSync(lg)) zle(l.id, 'log usuniety'); else if (sha256(readFileSync(lg)) !== l.log) zle(l.id, 'log zmieniony po zapisie');
    poprz = sha256(surowa);
  }
  if (existsSync(kat)) for (const f of readdirSync(kat).filter((x) => /^D-\d{4}\.json$/.test(x))) if (!w.has(f.slice(0, 6))) zle(f.slice(0, 6), 'rekord spoza lancucha (dopisany recznie)');
  return p;
}

// ---------- walidacja ----------
// Surefire: "pl.asf.KlasaTest.metoda(args)" -> "KlasaTest#metoda". Karma: tytul testu to zdanie, czasem z dopowiedzeniem w nawiasie.
// Runner (guardians/bramki.mjs) zapisuje nazwe testu ucieta na pierwszym nawiasie, wiec klucz liczymy z tej samej czesci: do nawiasu, bez spacji przed nim.
// Do 0.30.0 spacja przed nawiasem zostawala na koncu i klucz tytulu "... formularza (ta sama czcionka)" byl pusty: test "nie byl na liscie wykonanych" (znalezione w E030).
const normTest = (t) => { const x = String(t ?? '').trim().replace(/\s*\(.*$/, '').replace(/^.*\s/, ''); const cz = x.split(/[.#]/).filter(Boolean); return cz.length >= 2 ? cz.slice(-2).join('#') : x; };
/** Twierdzenie roli "testy N/F/E STATUS, dowod D-NNNN" przeciwko rekordowi. Zwraca liste { kod, opis } (pusta = potwierdzone). */
export function sprawdzTwierdzenie(t, rek, { drzewo = null, wydanie = null, opisKonfig = () => 'inna konfiguracja' } = {}) {
  if (!rek) return [{ kod: 'BRAK_REKORDU', opis: `rekordu ${t?.dowod ?? '(brak numeru)'} nie ma` }];
  const z = [];
  if (rek.typ !== 'testy') z.push({ kod: 'ZAKRES', opis: `rekord typu ${rek.typ}, nie testy` });
  if (rek.zakres?.filtr) z.push({ kod: 'ZAKRES', opis: `rekord z filtrem ${rek.zakres.filtr} (${rek.zakres.testy} testow) nie potwierdza pelnego przebiegu` });
  if (t.status === 'PASS' && (rek.exit !== 0 || rek.status !== 'PASS')) z.push({ kod: 'EXIT', opis: `raport mowi PASS, rekord: exit ${rek.exit}, ${rek.status}` });
  if (t.status === 'PASS' && !(rek.wynik?.tests > 0)) z.push({ kod: 'ZERO_TESTOW', opis: 'w rekordzie nie wykonal sie zaden test' });
  if (['tests', 'failures', 'errors'].some((k) => Number(t[k]) !== Number(rek.wynik?.[k]))) z.push({ kod: 'LICZBY', opis: `raport ${t.tests}/${t.failures}/${t.errors}, rekord ${rek.wynik?.tests ?? '-'}/${rek.wynik?.failures ?? '-'}/${rek.wynik?.errors ?? '-'}` });
  if (drzewo && rek.kod?.drzewo !== drzewo) z.push({ kod: 'INNY_KOD', opis: `rekord dotyczy drzewa ${kr(rek.kod?.drzewo)}, a raport przyjeto przy drzewie ${kr(drzewo)}` });
  if (wydanie && rek.konfiguracja?.odcisk !== wydanie.odcisk) z.push({ kod: 'INNA_KONFIGURACJA', opis: opisKonfig(rek) });
  return z;
}
/** Jedno kryterium z raportu testera przeciwko rekordom: { rekord, status: POTWIERDZONE|OCENA|NIEWAZNE, uwaga, problemy }. */
export function ocenKryterium(k, domyslny, byId, testy) {
  if (k.podstawa === 'ocena') return { rekord: '-', status: 'OCENA', uwaga: 'bez uruchomienia: ocena z czytania kodu', problemy: [] };
  const id = k.dowod || domyslny; const rek = byId.get(id); const zle = (kod, opis) => ({ rekord: id ?? '-', status: 'NIEWAZNE', uwaga: `${kod}: ${opis}`, problemy: [{ kod, opis }] });
  if (!rek) return zle('BRAK_REKORDU', `rekordu ${id ?? '(brak numeru)'} nie ma`);
  if (k.podstawa === 'polecenie') return rek.exit === 0 ? { rekord: id, status: 'POTWIERDZONE', uwaga: rek.polecenie, problemy: [] } : zle('EXIT', `polecenie skonczylo sie kodem ${rek.exit}`);
  const szukany = normTest(k.test); const linia = testy(id).find((l) => normTest(l) === szukany);
  if (!szukany || !linia) return zle('ZAKRES', `test ${k.test || '(nie podano)'} nie jest na liscie wykonanych`);
  if (k.wynik === 'PASS' && !linia.startsWith('PASS ')) return zle('EXIT', `test ${szukany} w rekordzie: ${linia.split(' ')[0]}`);
  return { rekord: id, status: 'POTWIERDZONE', uwaga: szukany, problemy: [] };
}
/**
 * Walidacja dowodow zadania. Czysta funkcja: wszystko, co czyta dysk albo Git, przychodzi w argumentach.
 *   cp: checkpoint zadania albo null · rekordy: lista rekordow (rosnaco) · lancuch: problemy z sprawdzLancuch
 *   drzewo: drzewo kodu w katalogu roboczym (null = bez kontroli biezacego kodu) · wydanie: { wersja, odcisk, pliki } albo null
 *   reguly: guardians/dowody.json · testy(id): lista "PASS Klasa#metoda" rekordu · konfig(odcisk): mapa plikow · roznice(a, b): pliki rozniace drzewa
 * Zwraca { status: 'WAZNE'|'NIEWAZNE', problemy: [{kod, opis}], wiersze: [{co, rekord, status, uwaga}], pominiete: [{id, opis}], liczniki }.
 */
export function waliduj({ cp = null, rekordy = [], lancuch = [], drzewo = null, wydanie = null, reguly, profil = 'java-spring', testy = () => [], konfig = () => null, roznice = () => [] }) {
  const P = [...lancuch]; const W = []; const byId = new Map(rekordy.map((r) => [r.id, r])); const nr = (r) => Number(r.id.slice(2));
  const opisKonfig = (r) => { const m = konfig(r.konfiguracja?.odcisk) ?? {}; const inne = Object.keys({ ...m, ...(wydanie?.pliki ?? {}) }).filter((k) => m[k] !== wydanie?.pliki?.[k]); return `konfiguracja ${kr(r.konfiguracja?.odcisk)} zamiast ${kr(wydanie?.odcisk)} z wydania ${wydanie?.wersja}${inne.length ? ` · rozni sie: ${inne.join(', ')}` : ''}`; };
  const wiersz = (co, rekord, z) => { W.push({ co, rekord, status: z.length ? 'NIEWAZNE' : 'POTWIERDZONE', uwaga: z.map((x) => `${x.kod}: ${x.opis}`).join('; ') }); P.push(...z.map((x) => ({ kod: x.kod, opis: `${co} · ${rekord}: ${x.opis}` }))); };
  // 1. twierdzenia rol z checkpointu
  const stary = Boolean(cp) && !cp.konfiguracja; // checkpoint sprzed 0.25.0: stare stany nie maja numerow rekordow
  for (const [sid, s] of Object.entries(cp?.stany ?? {})) {
    const r = s.raport; if (s.status !== 'zakonczony' || !r?.testy || typeof r.testy !== 'object' || !('tests' in r.testy)) continue;
    const co = `${sid}: testy ${r.testy.tests}/${r.testy.failures}/${r.testy.errors} ${r.testy.status}`;
    if (!r.testy.dowod) { if (stary) W.push({ co, rekord: '-', status: 'SPRZED_DOWODOW', uwaga: 'raport sprzed rejestru dowodow' }); else wiersz(co, '-', [{ kod: 'BRAK_REKORDU', opis: 'raport bez numeru rekordu' }]); continue; }
    // E027 (ADR 0027): po zmianie regul (asf upgrade) stan sprzed zmiany trzyma konfiguracje, przy ktorej przyjeto jego raport (s.konfiguracja); sprawdzenia ida juz wedlug nowej
    const wydS = wydanie && s.konfiguracja?.odcisk ? { ...wydanie, wersja: s.konfiguracja.orkiestrator, odcisk: s.konfiguracja.odcisk } : wydanie;
    wiersz(co, r.testy.dowod, sprawdzTwierdzenie(r.testy, byId.get(r.testy.dowod), { drzewo: (s.proby ?? []).at(-1)?.drzewo ?? null, wydanie: wydS, opisKonfig }));
    for (const k of r.kryteria ?? []) { // kryteria testera: test, polecenie albo ocena
      const o = ocenKryterium(k, r.testy.dowod, byId, testy); const ck = `kryterium ${k.nr} (${k.podstawa})`;
      W.push({ co: ck, rekord: o.rekord, status: o.status, uwaga: o.uwaga }); P.push(...o.problemy.map((x) => ({ kod: x.kod, opis: `${ck} · ${o.rekord}: ${x.opis}` })));
    }
  }
  // 2. bramki: liczy sie NAJNOWSZY pelny rekord kazdej wymaganej bramki; musi dotyczyc kodu z katalogu i konfiguracji wydania
  if (drzewo) {
    const rob = rekordy.filter((r) => ROBOCZE.includes(r.zrodlo) && !r.zakres?.filtr);
    const wzor = rob.filter((r) => r.typ === 'testy').at(-1) ?? rob.at(-1);
    if (wzor && wzor.kod?.drzewo !== drzewo) { // kod zmienil sie po dowodach: jeden komunikat zamiast osobnego dla kazdej bramki
      const rz = roznice(wzor.kod?.drzewo, drzewo).map((x) => x.plik);
      P.push({ kod: 'INNY_KOD', opis: `dowody dotycza drzewa ${kr(wzor.kod?.drzewo)}, w katalogu jest ${kr(drzewo)}${rz.length ? ` · rozni sie: ${rz.slice(0, 4).join(', ')}${rz.length > 4 ? ` (+${rz.length - 4})` : ''}` : ''}` });
      for (const id of reguly.wymagane?.[profil] ?? []) W.push({ co: `bramka ${id}`, rekord: rob.filter((r) => r.typ === id).at(-1)?.id ?? '-', status: 'NIEWAZNE', uwaga: 'INNY_KOD' });
    } else {
      for (const id of reguly.wymagane?.[profil] ?? []) {
        const ost = rob.filter((r) => r.typ === id).at(-1); const co = `bramka ${id}`;
        if (!ost) { wiersz(co, '-', [{ kod: 'BRAK_REKORDU', opis: 'nie ma rekordu tej bramki' }]); continue; }
        const z = [];
        if (ost.exit !== 0 || ost.status !== 'PASS') z.push({ kod: 'EXIT', opis: `najnowszy rekord: exit ${ost.exit}, ${ost.status}` });
        if (ost.kod?.drzewo !== drzewo) z.push({ kod: 'INNY_KOD', opis: `rekord dotyczy drzewa ${kr(ost.kod?.drzewo)}, w katalogu jest ${kr(drzewo)}` });
        if (wydanie && ost.konfiguracja?.odcisk !== wydanie.odcisk) z.push({ kod: 'INNA_KONFIGURACJA', opis: opisKonfig(ost) });
        if (id === 'testy') {
          if (!(ost.wynik?.tests > 0)) z.push({ kod: 'ZERO_TESTOW', opis: 'nie wykonal sie zaden test' });
          const wczesniej = rekordy.filter((r) => r.typ === 'testy' && !r.zakres?.filtr && nr(r) < nr(ost) && r.wynik?.tests > 0);
          const max = Math.max(0, ...wczesniej.map((r) => r.wynik.tests)); if ((ost.wynik?.tests ?? 0) < max) z.push({ kod: 'ZAKRES', opis: `liczba testow spadla z ${max} do ${ost.wynik?.tests ?? 0}` });
          const minS = wczesniej.length ? Math.min(...wczesniej.map((r) => r.wynik.skipped ?? 0)) : 0; if ((ost.wynik?.skipped ?? 0) > minS) z.push({ kod: 'ZAKRES', opis: `pominietych testow ${ost.wynik.skipped} (wczesniej ${minS})` });
        }
        wiersz(co, ost.id, z);
      }
      // 3. czysta kopia: ten sam kod poza katalogiem roboczym musi dac ten sam wynik
      const klasa = cp?.routing?.klasa; const wKopii = reguly.czysta_kopia?.bramki?.[profil] ?? [];
      if (wKopii.length && (!klasa || (reguly.czysta_kopia?.klasy ?? []).includes(klasa))) for (const id of wKopii) {
        const k = rekordy.filter((r) => r.zrodlo === 'czysta-kopia' && r.typ === id && r.kod?.drzewo === drzewo).at(-1); const co = `czysta kopia ${id}`;
        if (!k) wiersz(co, '-', [{ kod: 'BRAK_REKORDU', opis: `nie ma rekordu z czystej kopii dla drzewa ${kr(drzewo)}` }]);
        else wiersz(co, k.id, k.exit === 0 && k.status === 'PASS' ? [] : [{ kod: 'NIEPOWTARZALNE', opis: `w czystej kopii: exit ${k.exit}, ${k.status}` }]);
      }
    }
  }
  const pominiete = rekordy.filter((r) => r.zakres?.filtr).map((r) => ({ id: r.id, opis: `zawezony (filtr ${r.zakres.filtr}, ${r.zakres.testy} testow): nie liczy sie jako pelny przebieg` }));
  const ile = (s) => W.filter((x) => x.status === s).length;
  return { status: P.length ? 'NIEWAZNE' : 'WAZNE', problemy: P, wiersze: W, pominiete, liczniki: { potwierdzone: ile('POTWIERDZONE'), ocena: ile('OCENA'), niewazne: ile('NIEWAZNE'), sprzed: ile('SPRZED_DOWODOW') } };
}
/** walidacja na prawdziwych plikach: sklada argumenty waliduj() z katalogu rekordow, projektu i repozytorium orkiestratora */
export function walidujZadanie({ kat, cp = null, projektDir, repo = root, wersja, profil = 'java-spring', biezacyKod = true }) {
  const rekordy = czytajDowody(kat); const drzewo = biezacyKod ? odciskKodu(projektDir).drzewo : null;
  const wydanie = odciskWydania(repo, wersja, profil, cp?.workflow ?? 'zadanie');
  const w = waliduj({ cp, rekordy, lancuch: sprawdzLancuch(kat), drzewo, wydanie, reguly: czytajReguly(repo), profil, testy: (id) => listaTestow(kat, id), konfig: (o) => mapaKonfiguracji(kat, o), roznice: (a, b) => rozniceDrzew(projektDir, a, b) });
  return { ...w, rekordow: rekordy.length, drzewo, wydanie: wydanie ? { wersja: wydanie.wersja, odcisk: wydanie.odcisk } : null };
}
/** wiersze tabeli dla czlowieka (silnik i --tabela) */
export const tabela = (w) => w.wiersze.map((x) => `${x.status.padEnd(14)} ${x.co.padEnd(40).slice(0, 40)} ${String(x.rekord).padEnd(7)}${x.uwaga && x.status !== 'POTWIERDZONE' ? ' ' + x.uwaga : x.uwaga ? ' ' + x.uwaga : ''}`.trimEnd().slice(0, 150));
export const podsumowanie = (w) => `${w.status} · potwierdzone ${w.liczniki.potwierdzone} · ocena ${w.liczniki.ocena}${w.liczniki.sprzed ? ` · sprzed rejestru ${w.liczniki.sprzed}` : ''} · niewazne ${w.liczniki.niewazne}${w.pominiete.length ? ` · zawezone ${w.pominiete.length}` : ''}`;

// ---------- czysta kopia ----------
/** Kopia projektu poza katalogiem roboczym: klon HEAD i nakladka zmienionych oraz nowych plikow spoza .gitignore; z `rev` klon samego commita. */
export function czystaKopia(dir, cel, rev = null) {
  rmSync(cel, { recursive: true, force: true, maxRetries: 5 }); mkdirSync(path.dirname(cel), { recursive: true });
  const k = g(dir, ['clone', '-q', '--no-hardlinks', '.', cel]); if (k.status !== 0) throw new Error(`git clone: ${(k.stderr ?? '').trim().slice(-200)}`);
  if (rev) { const c = g(cel, ['checkout', '-q', '--detach', rev]); if (c.status !== 0) throw new Error(`git checkout ${rev}: ${(c.stderr ?? '').trim().slice(-200)}`); return { pliki: 0 }; }
  let n = 0;
  for (const l of String(g(dir, ['status', '--porcelain', '--untracked-files=all']).stdout ?? '').split(/\r?\n/).filter((x) => x.trim())) {
    const m = /^(..)\s(.*)$/.exec(l); if (!m) continue; let plik = m[2].replace(/^"|"$/g, '');
    if (plik.includes(' -> ')) { const [stary, nowy] = plik.split(' -> '); rmSync(path.join(cel, stary), { force: true }); plik = nowy; }
    const src = path.join(dir, plik), dst = path.join(cel, plik);
    if (existsSync(src)) { mkdirSync(path.dirname(dst), { recursive: true }); cpSync(src, dst, { recursive: true }); } else rmSync(dst, { recursive: true, force: true });
    n++;
  }
  return { pliki: n };
}
/** bramki w kopii: runner z --katalog; rekordy ida do rejestru zadania ze zrodlem `zrodlo`. Zwraca wynik runnera (JSON) albo null. */
export function bramkiWKopii({ projekt, zadanie, kopia, zrodlo, lista, przerwij = false, stdio = 'pipe' }) {
  const r = spawnSync(process.execPath, [path.join(GUARDIANS, 'bramki.mjs'), projekt, ...(zadanie ? ['--zadanie', zadanie] : []), '--katalog', kopia, '--zrodlo', zrodlo, '--tylko', lista.join(','), ...(przerwij ? ['--przerwij-na-fail'] : []), '--json'], { cwd: root, encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', stdio] });
  try { return JSON.parse(r.stdout); } catch { return null; }
}

// ---------- polecenie ----------
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await cli();
async function cli() {
  const args = process.argv.slice(2); const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
  const info = (m) => console.log(`dowody: ${m}`);
  if (args.includes('--check')) {
    let zle = []; try { zle = sprawdzReguly(czytajReguly()); } catch (e) { zle = [`guardians/dowody.json: ${e.message}`]; }
    if (!POLA?.length) zle.push('guardians/dowod.schema.json: brak listy pol wymaganych');
    if (zle.length) { for (const z of zle) info(z); process.exit(1); }
    const reg = czytajReguly(); const k = odciskKonfiguracji(zDysku(root));
    info(`rekord ${POLA.length} pol · rekordy dla: ${reg.rekordy_dla.join(', ')} · konfiguracja ${Object.keys(k.pliki).length} plikow, odcisk ${k.odcisk} · czysta kopia dla klas: ${reg.czysta_kopia.klasy.join(', ')} ok`);
    process.exit(0);
  }
  const cel = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--pokaz');
  if (!cel) { console.log('uzycie: node guardians/dowody.mjs <zadanie|projekt> [--pokaz D-NNNN] [--sprawdz [--tabela] [--kopia]] [--commit] | --check'); process.exit(2); }
  const { czytajRejestr, routuj } = await import('../.claude/hooks/routing.mjs');
  const rejestr = czytajRejestr(path.join(root, 'registry', 'projects.yaml')); let projekt = cel, zadanie = null;
  if (!rejestr[cel]) { const r = routuj(cel, rejestr, { root }); if (!r.ok) { info(`ODMOWA: ${r.powod}`); process.exit(2); } projekt = r.projekt; zadanie = cel; }
  const w = rejestr[projekt]; const projektDir = path.resolve(root, w.path); const profil = w.profile ?? 'java-spring'; const runtime = path.resolve(root, '..', 'runtime', projekt);
  const rel = (p) => path.relative(path.resolve(root, '..'), p).replace(/\\/g, '/');
  if (!zadanie) { const d = path.join(runtime, 'dowody'); const z = existsSync(d) ? readdirSync(d).filter((x) => existsSync(path.join(d, x, 'lancuch.jsonl'))) : []; info(`${projekt}: ${z.length ? z.map((x) => `${x} (${czytajDowody(path.join(d, x)).length})`).join(', ') : 'brak rekordow'}`); process.exit(0); }
  const kat = katalogDowodow(runtime, zadanie); const rekordy = czytajDowody(kat);
  if (opt('--pokaz')) { const p = path.join(kat, `${opt('--pokaz')}.json`); if (!existsSync(p)) { info(`nie ma rekordu ${opt('--pokaz')} w ${rel(kat)}`); process.exit(2); } process.stdout.write(readFileSync(p, 'utf8')); process.exit(0); }
  const plikCp = path.join(runtime, 'workflow', `${zadanie}.json`); let cp = null; try { cp = czytajJson(plikCp); } catch {}
  if (args.includes('--kopia')) { // bramki powtorzone w czystej kopii katalogu roboczego (to samo robi stan dowody w silniku)
    const lista = czytajReguly().czysta_kopia?.bramki?.[profil] ?? []; const kopia = path.join(kat, 'kopia'); info(`czysta kopia katalogu roboczego: ${lista.join(', ') || 'brak bramek dla profilu'}`);
    if (lista.length) try { czystaKopia(projektDir, kopia); if (!bramkiWKopii({ projekt, zadanie, kopia, zrodlo: 'czysta-kopia', lista, stdio: 'inherit' })) info('czysta kopia: runner nie oddal wyniku'); } catch (e) { info(`czysta kopia: ${e.message}`); } finally { rmSync(kopia, { recursive: true, force: true, maxRetries: 5 }); }
  }
  if (args.includes('--sprawdz')) {
    const v = walidujZadanie({ kat, cp, projektDir, wersja: w.orchestrator_version, profil });
    info(`${zadanie} · ${v.rekordow} rekordow · kod w katalogu: drzewo ${kr(v.drzewo)} · wydanie ${v.wydanie ? `${v.wydanie.wersja}, konfiguracja ${kr(v.wydanie.odcisk)}` : `${w.orchestrator_version} (sprzed rejestru dowodow albo bez tagu: konfiguracja niesprawdzona)`}`);
    const zTabela = args.includes('--tabela'); if (zTabela) for (const l of tabela(v)) console.log(`  ${l}`);
    for (const x of v.pominiete) console.log(`  POMINIETY      ${x.id}: ${x.opis}`);
    for (const x of v.problemy) if (!zTabela || ['LANCUCH', 'INNY_KOD'].includes(x.kod)) console.log(`  NIEWAZNE       ${x.kod} · ${x.opis}`); // z tabela: tylko to, czego nie ma w wierszach
    info(podsumowanie(v)); process.exit(v.status === 'WAZNE' ? 0 : 1);
  }
  if (args.includes('--commit')) {
    const head = String(g(projektDir, ['rev-parse', 'HEAD']).stdout ?? '').trim(); const tc = drzewoCommita(projektDir);
    const wzor = rekordy.filter((r) => ROBOCZE.includes(r.zrodlo) && r.typ === 'testy' && !r.zakres?.filtr && r.status === 'PASS').at(-1);
    if (!wzor) { info(`${zadanie}: nie ma rekordu pelnego przebiegu testow z wynikiem PASS; nie ma z czym porownac commita`); process.exit(1); }
    let zle = 0; const poza = String(g(projektDir, ['status', '--porcelain', '--untracked-files=all']).stdout ?? '').split(/\r?\n/).filter((l) => l.trim());
    info(`${zadanie} · commit ${head.slice(0, 7)} · drzewo commita ${kr(tc)} · drzewo z dowodow ${kr(wzor.kod.drzewo)} (${wzor.id})`);
    if (tc !== wzor.kod.drzewo) { zle++; const rz = rozniceDrzew(projektDir, wzor.kod.drzewo, tc); const op = { D: 'brak w commicie', A: 'tylko w commicie', M: 'inna tresc' }; console.log(`  NIEWAZNE      INNY_KOD · commit nie zawiera tego, co sprawdzono`); for (const x of rz.slice(0, 6)) console.log(`                ${op[x.stan] ?? x.stan}: ${x.plik}`); }
    else console.log('  drzewo commita jest takie samo jak drzewo, ktorego dotycza dowody');
    if (poza.length) console.log(`  w katalogu roboczym zostalo poza commitem: ${poza.map((l) => l.slice(3)).slice(0, 4).join(', ')}`);
    const lista = czytajReguly().czysta_kopia?.bramki?.[profil] ?? [];
    if (lista.length) {
      const kopia = path.join(kat, 'kopia'); info(`czysta kopia commita ${head.slice(0, 7)}: ${lista.join(', ')}`);
      try { czystaKopia(projektDir, kopia, head); const r = bramkiWKopii({ projekt, zadanie, kopia, zrodlo: 'commit', lista, przerwij: true, stdio: 'inherit' }); if (!r || r.status !== 'PASS') zle++; if (r) info(`czysta kopia: ${r.bramki.filter((b) => b.status === 'PASS').length}/${lista.length} PASS · rekordy ${r.bramki.map((b) => b.rekord).filter(Boolean).join(', ')}`); else info('czysta kopia: runner nie oddal wyniku'); }
      catch (e) { zle++; info(`czysta kopia: ${e.message}`); } finally { rmSync(kopia, { recursive: true, force: true, maxRetries: 5 }); }
    }
    info(zle ? `NIEWAZNE · commit ${head.slice(0, 7)} nie jest tym, co sprawdzono` : `WAZNE · commit ${head.slice(0, 7)} przechodzi bramki w czystej kopii i ma to samo drzewo co dowody`); process.exit(zle ? 1 : 0);
  }
  info(`${zadanie} · ${rekordy.length} rekordow · ${rel(kat)}`);
  for (const r of rekordy) console.log(`  ${r.id}  ${r.typ.padEnd(13)} ${r.zrodlo.padEnd(13)} exit ${String(r.exit).padEnd(2)} ${r.status}  ${r.wynik ? `${String(r.wynik.tests).padStart(3)} testow` : '          '}  drzewo ${kr(r.kod?.drzewo)}  konfig ${kr(r.konfiguracja?.odcisk)}${r.zakres?.filtr ? `  ZAWEZONY (${r.zakres.filtr})` : ''}`);
  process.exit(0);
}
