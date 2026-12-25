// node --test sdk/master.test.mjs   (E024): reguly master review bez modelu: konfiguracja, odmowy przed startem, weryfikacja raportu, werdykt, protokol
import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, mkdtempSync, mkdirSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { czytajMaster, kluczTestu, normTest, protokolMd, przedStartemMaster, schemat, sprawdzMaster, testyZRaportu, werdyktMaster, weryfikuj, zlozTeczke } from './master.mjs';

const def = czytajMaster();
const dir = mkdtempSync(path.join(os.tmpdir(), 'asf-master-'));
mkdirSync(path.join(dir, 'src'), { recursive: true }); writeFileSync(path.join(dir, 'src', 'Serwis.java'), 'class Serwis {\n  int a() { return 1; }\n}\n');
mkdirSync(path.join(dir, 'raporty'), { recursive: true });
writeFileSync(path.join(dir, 'raporty', 'TEST-pl.asf.SerwisTest.xml'), '<testsuite name="pl.asf.SerwisTest" tests="3"><testcase name="liczy" classname="pl.asf.SerwisTest" time="0.01"/><testcase name="odrzuca()" classname="pl.asf.SerwisTest" time="0.01"><failure message="x">a</failure></testcase><testcase name="pomija" classname="pl.asf.SerwisTest"><skipped/></testcase></testsuite>');
const testy = testyZRaportu(path.join(dir, 'raporty'));
const kryteria = ['1. liczy', '2. odrzuca'];
const punkty = (zmiany = {}) => def.punkty.map((p) => ({ id: p.id, wynik: 'OK', dowod: 'src/Serwis.java:2 -> zgodne', ...(zmiany[p.id] ?? {}) }));
const raport = (z = {}) => ({ kryteria: [{ nr: 1, spelnione: 'TAK', plik: 'src/Serwis.java', linia: 2, test: 'SerwisTest.liczy', uzasadnienie: 'zwraca 1' }, { nr: 2, spelnione: 'TAK', plik: 'src/Serwis.java', linia: 2, test: 'pl.asf.SerwisTest.liczy()', uzasadnienie: 'ok' }], punkty: punkty(), uwagi: [], podsumowanie: 'ok', ...z });
const dobre = { def, k: { powody: [], effort_sprawdzony: true }, hashPrzed: 'a', hashPo: 'a', sesjaOk: true, braki: [], ustalenia: [] };
const cp = { tresc: 'ZAM-9: zadanie', stany: { analiza: { status: 'zakonczony', raport: { kryteria } }, bramki: { status: 'zakonczony', bramki: { hash_drzewa: 'aaa', bramki: [{ id: 'testy', status: 'PASS', dowod: ['Tests run: 3'] }] } }, review: { status: 'zakonczony', review: { hash_drzewa: 'aaa', werdykt: 'OK', uwagi: [] } } } };
const stanyPrzed = [{ id: 'analiza', rola: 'analityk' }, { id: 'bramki', typ: 'bramki' }, { id: 'review', typ: 'review-niezalezne' }];

test('konfiguracja: wymagany wysilek, tylko odczyt, bez modelu zapasowego', () => {
  assert.deepEqual(sprawdzMaster(def), []); assert.equal(def.effort, 'xhigh'); assert.equal(def.effort_wymagany, true); assert.equal(def.punkty.length, 28); assert.equal(new Set(def.punkty.map((p) => p.grupa)).size, 7);
  const zla = structuredClone(def); zla.narzedzia.push('Bash'); zla.effort = 'turbo'; zla.fallbackModel = 'sonnet'; zla.punkty.push({ ...zla.punkty[0] }); delete zla.effort_wymagany;
  const p = sprawdzMaster(zla).join(' | '); assert.match(p, /narzedzia spoza odczytu: Bash/); assert.match(p, /nieznany poziom wysilku turbo/); assert.match(p, /zapasowy jest zabroniony/); assert.match(p, /powtorzony punkt/); assert.match(p, /effort_wymagany/);
});
test('przed startem: niezakonczony stan, inna wersja kodu, zmienna srodowiskowa i niesprawdzona para odmawiaja bez kosztu', () => {
  const ok = { def, cp, stanyPrzed, hash: 'aaa', env: {}, sprawdz: () => null }; assert.deepEqual(przedStartemMaster(ok), []);
  assert.match(przedStartemMaster({ ...ok, hash: 'bbb' }).join(' | '), /kod zmienil sie po bramkach jakosci \(aaa -> bbb\).*kod zmienil sie po niezaleznym review/);
  const cp2 = structuredClone(cp); cp2.stany.review.status = 'nieudany'; assert.match(przedStartemMaster({ ...ok, cp: cp2 }).join(), /stan review nie jest zakonczony \(nieudany\)/);
  assert.match(przedStartemMaster({ ...ok, env: { CLAUDE_CODE_EFFORT_LEVEL: 'medium' } }).join(), /CLAUDE_CODE_EFFORT_LEVEL=medium nadpisze wymagany wysilek xhigh/);
  assert.deepEqual(przedStartemMaster({ ...ok, env: { CLAUDE_CODE_EFFORT_LEVEL: 'xhigh' } }), []);
  assert.match(przedStartemMaster({ ...ok, raportTestow: { kat: 'target/surefire-reports', ile: 0 } }).join(), /raportow testow nie ma na dysku \(target\/surefire-reports\), choc bramka testy przeszla/);
  assert.deepEqual(przedStartemMaster({ ...ok, raportTestow: { kat: 'target/surefire-reports', ile: 3 } }), []);
  assert.match(przedStartemMaster({ ...ok, sprawdz: () => 'para opus/xhigh nie przeszla sprawdzenia: model claude-opus-4-6 nie ma poziomu xhigh' }).join(), /wymagany wysilek xhigh: para opus\/xhigh nie przeszla/);
  // bez wymogu obnizenie nie blokuje startu
  assert.deepEqual(przedStartemMaster({ ...ok, def: { ...def, effort_wymagany: false }, env: { CLAUDE_CODE_EFFORT_LEVEL: 'low' }, sprawdz: () => 'nie byla sprawdzana' }), []);
});
test('raport testow: status z pliku XML, a nie z opisu', () => {
  assert.deepEqual([testy.get('SerwisTest.liczy'), testy.get('SerwisTest.odrzuca'), testy.get('SerwisTest.pomija'), testy.get('SerwisTest.brak')], ['PASS', 'FAIL', 'POMINIETY', undefined]);
  assert.equal(normTest('pl.asf.SerwisTest.liczy()'), 'SerwisTest.liczy'); assert.equal(normTest('SerwisTest#liczy'), 'SerwisTest.liczy'); assert.equal(normTest(''), '');
  assert.equal(testyZRaportu(path.join(dir, 'nie-ma')).size, 0);
});
test('raport testow Karmy (0.30.0): tytul testu to zdanie, nazwa zestawu powtorzona w tytule nie zmienia klucza', () => {
  const kat = path.join(dir, 'karma'); mkdirSync(kat, { recursive: true });
  writeFileSync(path.join(kat, 'testy.xml'), '<testsuite name="Chrome"><testcase name="HistoriaComponent kryterium 1: pyta API i pokazuje kwotę" classname="HistoriaComponent"/><testcase name="HistoriaComponent kryterium 4: pokazuje 0.00 dla pustej listy" classname="HistoriaComponent"><failure>x</failure></testcase></testsuite>');
  const t = testyZRaportu(kat); assert.deepEqual([...t.keys()], ['HistoriaComponent.kryterium 1: pyta API i pokazuje kwotę', 'HistoriaComponent.kryterium 4: pokazuje 0.00 dla pustej listy']);
  for (const zapis of ['HistoriaComponent.kryterium 1: pyta API i pokazuje kwotę', 'HistoriaComponent kryterium 1: pyta API i pokazuje kwotę', 'kryterium 1: pyta API i pokazuje kwotę', 'HistoriaComponent#kryterium 1: pyta API i pokazuje kwotę', 'HistoriaComponent.HistoriaComponent kryterium 1: pyta API i pokazuje kwotę']) assert.equal(t.get(kluczTestu(t, zapis)), 'PASS', zapis);
  assert.equal(t.get(kluczTestu(t, 'HistoriaComponent.kryterium 4: pokazuje 0.00 dla pustej listy')), 'FAIL'); // kropka w tytule nie ucina nazwy
  assert.equal(t.get(kluczTestu(t, 'HistoriaComponent.kryterium 9: nie ma takiego')), undefined); assert.equal(kluczTestu(t, ''), '');
  assert.equal(kluczTestu(testy, 'pl.asf.SerwisTest.liczy()'), 'SerwisTest.liczy'); // Surefire bez zmian
  const w = weryfikuj({ raport: raport({ kryteria: [{ nr: 1, spelnione: 'TAK', plik: 'src/Serwis.java', linia: 2, test: 'HistoriaComponent kryterium 1: pyta API i pokazuje kwotę', uzasadnienie: 'ok' }, { nr: 2, spelnione: 'TAK', plik: 'src/Serwis.java', linia: 2, test: 'kryterium 4: pokazuje 0.00 dla pustej listy', uzasadnienie: 'ok' }] }), def, kryteria, projektDir: dir, testy: t });
  assert.deepEqual(w.braki, []); assert.deepEqual(w.wiersze.map((x) => x.test_status), ['PASS', 'FAIL']);
});
test('weryfikacja: pelny raport z istniejacymi miejscami i zielonymi testami nie ma brakow ani ustalen', () => {
  const w = weryfikuj({ raport: raport(), def, kryteria, projektDir: dir, testy }); assert.deepEqual([w.braki, w.ustalenia], [[], []]); assert.deepEqual(w.wiersze.map((x) => x.test_status), ['PASS', 'PASS']);
});
test('weryfikacja: kryterium bez testu, kryterium niespelnione, czerwony test, punkt NIE i uwaga blokujaca sa ustaleniami', () => {
  const r = raport({ kryteria: [{ nr: 1, spelnione: 'TAK', plik: 'src/Serwis.java', linia: 2, test: '', uzasadnienie: 'zaden test tego nie sprawdza' }, { nr: 2, spelnione: 'NIE', plik: 'src/Serwis.java', linia: 2, test: 'SerwisTest.odrzuca', uzasadnienie: 'nie odrzuca zera' }], punkty: punkty({ 'testy-jednostkowe': { wynik: 'NIE', dowod: 'kryterium 1 nie ma testu' } }), uwagi: [{ punkt: 'kryteria-akceptacji', plik: 'src/Serwis.java', linia: 2, opis: 'brak walidacji', blokuje: true }, { punkt: 'czytelnosc', plik: 'src/Serwis.java', linia: 1, opis: 'nazwa', blokuje: false }] });
  const w = weryfikuj({ raport: r, def, kryteria, projektDir: dir, testy }); assert.deepEqual(w.braki, []); const u = w.ustalenia.join(' | ');
  assert.match(u, /kryterium 1 bez testu/); assert.match(u, /kryterium 2 niespelnione/); assert.match(u, /test SerwisTest.odrzuca ma status FAIL/); assert.match(u, /punkt testy-jednostkowe/); assert.match(u, /uwaga \(kryteria-akceptacji\)/); assert.doesNotMatch(u, /czytelnosc/);
  const v = werdyktMaster({ ...dobre, ustalenia: w.ustalenia }); assert.equal(v.werdykt, 'POPRAWKI');
  assert.match(v.powod, /^5 ustalen blokujacych: kryterium 1 bez testu; kryterium 2 niespelnione; kryterium 2 z testem FAIL; punkt testy-jednostkowe; uwaga \(kryteria-akceptacji\) src\/Serwis.java$/);
  assert.match(werdyktMaster({ ...dobre, ustalenia: ['kryterium 3 bez testu: x'] }).powod, /^1 ustalenie blokujace: kryterium 3 bez testu$/);
  assert.match(werdyktMaster({ ...dobre, ustalenia: ['a: x', 'b: y', 'c: z'] }).powod, /^3 ustalenia blokujace: a; b; c$/);
});
test('weryfikacja: audyt, ktory powoluje sie na plik, linie albo test, ktorych nie ma, sie nie liczy', () => {
  const r = raport({ kryteria: [{ nr: 1, spelnione: 'TAK', plik: 'src/Inny.java', linia: 2, test: 'SerwisTest.liczy', uzasadnienie: 'x' }, { nr: 2, spelnione: 'TAK', plik: 'src/Serwis.java', linia: 99, test: 'SerwisTest.wymyslony', uzasadnienie: 'x' }], punkty: punkty({ sekrety: { wynik: 'ND', dowod: '' } }).slice(1) });
  const b = weryfikuj({ raport: r, def, kryteria, projektDir: dir, testy }).braki.join(' | ');
  assert.match(b, /plik src\/Inny.java nie istnieje/); assert.match(b, /linia 99 poza plikiem/); assert.match(b, /testu SerwisTest.wymyslony nie ma w raporcie/); assert.match(b, /punkt zgodnosc-z-wymaganiem: brak w raporcie/); assert.match(b, /punkt sekrety: ND bez uzasadnienia/);
  assert.match(weryfikuj({ raport: { kryteria: [], punkty: [], uwagi: [] }, def, kryteria, projektDir: dir, testy }).braki.join(), /kryterium 1: brak w raporcie/);
  assert.equal(werdyktMaster({ ...dobre, braki: ['x'] }).werdykt, 'NIEWAZNY');
});
test('werdykt: wysilek nizszy od wymaganego uniewaznia audyt, nawet gdy tresc jest pozytywna', () => {
  assert.deepEqual(werdyktMaster(dobre), { werdykt: 'ZATWIERDZONE', powod: null });
  const nizszy = { powody: ['zadany wysilek xhigh, sesja pracowala na high'], effort_sprawdzony: true };
  const v = werdyktMaster({ ...dobre, k: nizszy }); assert.equal(v.werdykt, 'NIEWAZNY'); assert.match(v.powod, /sesja pracowala na high/);
  assert.equal(werdyktMaster({ ...dobre, k: nizszy, ustalenia: ['cos'] }).werdykt, 'NIEWAZNY'); // niewaznosc wygrywa z trescia
  assert.equal(werdyktMaster({ ...dobre, k: { powody: [], effort_sprawdzony: false } }).werdykt, 'NIEWAZNY'); // brak pomiaru to nie dowod
  assert.equal(werdyktMaster({ ...dobre, k: { powody: ['zadany model opus, sesja ruszyla na claude-sonnet-5-5'], effort_sprawdzony: true } }).werdykt, 'NIEWAZNY');
  assert.equal(werdyktMaster({ ...dobre, def: { ...def, effort_wymagany: false }, k: nizszy }).werdykt, 'ZATWIERDZONE'); // "jesli wymagane": bez wymogu obnizenie tylko zapisujemy
});
test('werdykt: brak raportu i zmiana kodu w trakcie audytu uniewazniaja', () => {
  assert.match(werdyktMaster({ ...dobre, sesjaOk: false, powodSesji: 'error_max_budget_usd' }).powod, /nie oddala raportu \(error_max_budget_usd\)/);
  assert.match(werdyktMaster({ ...dobre, hashPo: 'b' }).powod, /kod zmienil sie w trakcie audytu \(a -> b\)/);
});
test('teczka i protokol: komplet dla audytora i dla czlowieka', () => {
  const t = zlozTeczke({ zadanieId: 'ZAM-9', cp, def, stanyPrzed, hash: 'aaa', sha: 'abcdef0123', diff: '+x', pliki: ['src/Serwis.java'], zasady: [{ plik: 'CLAUDE.md', tresc: 'zasady' }], katTestow: 'raporty' });
  for (const x of ['## WYMAGANIE', '1. liczy', '## ZASADY PROJEKTU', '## DIFF', 'Bramki jakosci (program; wersja kodu aaa)', 'Niezalezne review', '- bez uwag', 'zgodnosc-z-wymaganiem (Biznes)']) assert.ok(t.includes(x), x);
  assert.deepEqual(schemat(def).properties.punkty.items.properties.id.enum.length, 28);
  const w = weryfikuj({ raport: raport(), def, kryteria, projektDir: dir, testy });
  const md = protokolMd({ zadanie: 'ZAM-9', werdykt: 'NIEWAZNY', powod: 'zadany wysilek xhigh, sesja pracowala na high', tresc: 'ZATWIERDZONE', hash_drzewa: 'aaa', sha_head: 'abcdef0123', pliki: ['a'], model: { zadany: 'opus', model: 'claude-opus-4-6', effort_zadany: 'xhigh', effort: 'high' }, czas_s: 10, tury: 3, koszt: 0.5, narzedzia: def.narzedzia, odmowy: 0, kryteria: w.wiersze, punkty: def.punkty.map((p) => ({ id: p.id, grupa: p.grupa, wynik: 'OK', dowod: 'x' })), uwagi: [], ustalenia: [], braki: [], podsumowanie: 'ok' });
  for (const x of ['werdykt: **NIEWAZNY**', 'wymagany xhigh, zmierzony high', 'treść audytu: ZATWIERDZONE', 'test: SerwisTest.liczy (PASS)', '### Biznes', 'OK 28, NIE 0, ND 0']) assert.ok(md.includes(x), x);
});
