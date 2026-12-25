// dowody.test.mjs - reguly rejestru dowodow (E025, ADR 0025) bez modelu i bez Mavena: node --test guardians/dowody.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, rmSync, existsSync, mkdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { zapiszDowod, czytajDowody, sprawdzLancuch, odciskKodu, drzewoCommita, rozniceDrzew, odciskKonfiguracji, zDysku, waliduj, sprawdzTwierdzenie, czystaKopia, czytajReguly, sprawdzReguly, ladnie, listaTestow } from './dowody.mjs';

const tmp = (n) => mkdtempSync(path.join(os.tmpdir(), `asf-dowody-${n}-`));
const sprzatnij = (d) => rmSync(d, { recursive: true, force: true, maxRetries: 5 });
const git = (dir, ...a) => spawnSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@example.invalid', '-c', 'core.autocrlf=false', ...a], { cwd: dir, encoding: 'utf8' });
const repo = (n) => { const d = tmp(n); git(d, 'init', '-q'); writeFileSync(path.join(d, '.gitignore'), 'target/\n'); writeFileSync(path.join(d, 'A.java'), 'class A {}\n'); git(d, 'add', '-A'); git(d, 'commit', '-q', '-m', 'start'); return d; };
const REG = { rekordy_dla: ['kompilacja', 'testy'], wymagane: { 'java-spring': ['kompilacja', 'testy'] }, czysta_kopia: { klasy: ['srednie', 'wysokie'], bramki: { 'java-spring': ['testy'] } }, konfiguracja: ['guardians/bramki.json'] };
const WYD = { wersja: '0.25.0', odcisk: 'konf-wydania', pliki: { 'guardians/bramki.json': 'aaa', 'guardians/dowody.json': 'bbb' } };
let licznik = 0;
const rek = (o = {}) => ({ id: `D-${String(++licznik).padStart(4, '0')}`, zadanie: 'PLAT-9', projekt: 'p', typ: 'testy', zrodlo: 'bramka', polecenie: 'mvnw test', exit: 0, status: 'PASS', wynik: { tests: 15, failures: 0, errors: 0, skipped: 0 }, zakres: { filtr: null, klasy: 3, testy: 15, lista: null }, kod: { commit: 'c1', drzewo: 'T1', hash_drzewa: 'h1', zmienione: 2 }, konfiguracja: { orkiestrator: '0.25.0', odcisk: 'konf-wydania' }, srodowisko: { gdzie: 'katalog roboczy' }, ci: null, czas: { start: 'x', ms: 1 }, log: { plik: 'l', sha256: 's' }, ...o });
const pola = () => { const r = rek(); delete r.id; delete r.log; return r; };
const komplet = (o = {}) => { licznik = 0; return [rek({ typ: 'kompilacja', wynik: null, zakres: null, ...o }), rek(o), rek({ zrodlo: 'czysta-kopia', ...o })]; };
const kody = (w) => w.problemy.map((p) => p.kod);

test('rekord: kolejne numery, lancuch caly, plik czytelny dla czlowieka', () => {
  const k = tmp('lancuch');
  try {
    const a = zapiszDowod(k, pola(), { log: 'log pierwszy', testy: ['PASS A#b'] }); const b = zapiszDowod(k, pola(), { log: 'log drugi' });
    assert.equal(a.id, 'D-0001'); assert.equal(b.id, 'D-0002'); assert.equal(a.zakres.lista, 'testy/D-0001.txt');
    assert.deepEqual(sprawdzLancuch(k), []); assert.equal(czytajDowody(k).length, 2); assert.deepEqual(listaTestow(k, 'D-0001'), ['PASS A#b']);
    assert.ok(readFileSync(path.join(k, 'D-0001.json'), 'utf8').split('\n').length <= 20, 'rekord miesci sie na ekranie');
  } finally { sprzatnij(k); }
});

test('rekord: exit musi byc liczba, zrodlo z listy', () => {
  const k = tmp('pola');
  try { assert.throws(() => zapiszDowod(k, { ...pola(), exit: null }), /exit/); assert.throws(() => zapiszDowod(k, { ...pola(), zrodlo: 'model' }), /zrodlo/); assert.equal(czytajDowody(k).length, 0); } finally { sprzatnij(k); }
});

test('lancuch: reczna zmiana kodu wyjscia w rekordzie wychodzi na jaw', () => {
  const k = tmp('edycja');
  try {
    zapiszDowod(k, { ...pola(), exit: 1, status: 'FAIL' }, { log: 'x' }); const p = path.join(k, 'D-0001.json');
    writeFileSync(p, readFileSync(p, 'utf8').replace('"exit": 1', '"exit": 0'));
    const z = sprawdzLancuch(k); assert.equal(z.length, 1); assert.equal(z[0].kod, 'LANCUCH'); assert.match(z[0].opis, /D-0001: tresc rekordu zmieniona/);
    writeFileSync(p, readFileSync(p, 'utf8').replace('"exit": 0', '"exit": 1')); assert.deepEqual(sprawdzLancuch(k), [], 'po cofnieciu zmiany lancuch znow caly');
  } finally { sprzatnij(k); }
});

test('lancuch: zmiana koncow linii przez edytor niczego nie zrywa', () => {
  const k = tmp('crlf');
  try { zapiszDowod(k, pola(), { log: 'x' }); const p = path.join(k, 'D-0001.json'); writeFileSync(p, readFileSync(p, 'utf8').replace(/\n/g, '\r\n')); assert.deepEqual(sprawdzLancuch(k), []); } finally { sprzatnij(k); }
});

test('lancuch: usuniety rekord, podmieniony log i rekord dopisany recznie', () => {
  const k = tmp('usun');
  try {
    zapiszDowod(k, pola(), { log: 'a' }); zapiszDowod(k, pola(), { log: 'b' });
    writeFileSync(path.join(k, 'logi', 'D-0002.log'), 'inny log'); rmSync(path.join(k, 'D-0001.json')); writeFileSync(path.join(k, 'D-0009.json'), ladnie(rek()));
    const o = sprawdzLancuch(k).map((x) => x.opis).join('\n');
    assert.match(o, /D-0001: rekord usuniety/); assert.match(o, /D-0002: log zmieniony/); assert.match(o, /D-0009: rekord spoza lancucha/);
  } finally { sprzatnij(k); }
});

test('kod: drzewo jest takie samo przed commitem i po nim, a indeks projektu zostaje nietkniety', () => {
  const d = repo('drzewo');
  try {
    const t0 = odciskKodu(d); writeFileSync(path.join(d, 'B.java'), 'class B {}\n'); writeFileSync(path.join(d, 'A.java'), 'class A { int x; }\n');
    const przed = git(d, 'status', '--porcelain').stdout; const t1 = odciskKodu(d);
    assert.equal(git(d, 'status', '--porcelain').stdout, przed, 'liczenie drzewa nie zmienia stanu repozytorium');
    assert.notEqual(t1.drzewo, t0.drzewo); assert.equal(t1.zmienione, 2); assert.equal(t0.zmienione, 0);
    git(d, 'add', '-A'); git(d, 'commit', '-q', '-m', 'zmiana'); const t2 = odciskKodu(d);
    assert.equal(t2.drzewo, t1.drzewo, 'ta sama tresc = to samo drzewo'); assert.notEqual(t2.hash_drzewa, t1.hash_drzewa, 'hash z E019 zmienia sie przy commicie'); assert.equal(drzewoCommita(d), t2.drzewo);
  } finally { sprzatnij(d); }
});

test('kod: plik nowy, ktorego commit nie objal, rozni drzewo commita od drzewa z dowodow', () => {
  const d = repo('niesledzony');
  try {
    writeFileSync(path.join(d, 'A.java'), 'class A { int x; }\n'); writeFileSync(path.join(d, 'Nowy.java'), 'class Nowy {}\n'); mkdirSync(path.join(d, 'target')); writeFileSync(path.join(d, 'target', 'x.class'), 'x');
    const dowody = odciskKodu(d).drzewo; git(d, 'commit', '-q', '-am', 'bez nowego pliku');
    assert.notEqual(drzewoCommita(d), dowody); assert.deepEqual(rozniceDrzew(d, dowody, drzewoCommita(d)), [{ stan: 'D', plik: 'Nowy.java' }]);
    assert.equal(odciskKodu(d).drzewo, dowody, 'katalog roboczy nadal ma to, co sprawdzono');
    git(d, 'add', 'Nowy.java'); git(d, 'commit', '-q', '-m', 'z nowym plikiem'); assert.equal(drzewoCommita(d), dowody);
  } finally { sprzatnij(d); }
});

test('czysta kopia: ma pliki zmienione i nowe, nie ma ignorowanych; kopia commita nie ma tego, czego commit nie objal', () => {
  const d = repo('kopia'); const c = tmp('cel');
  try {
    writeFileSync(path.join(d, 'A.java'), 'class A { int x; }\n'); writeFileSync(path.join(d, 'Nowy.java'), 'class Nowy {}\n'); mkdirSync(path.join(d, 'target')); writeFileSync(path.join(d, 'target', 'x.class'), 'x');
    const k1 = path.join(c, 'robocza'); assert.equal(czystaKopia(d, k1).pliki, 2);
    assert.equal(readFileSync(path.join(k1, 'A.java'), 'utf8'), 'class A { int x; }\n'); assert.ok(existsSync(path.join(k1, 'Nowy.java'))); assert.ok(!existsSync(path.join(k1, 'target')));
    assert.equal(odciskKodu(k1).drzewo, odciskKodu(d).drzewo, 'kopia ma to samo drzewo co katalog roboczy');
    git(d, 'commit', '-q', '-am', 'bez nowego'); const k2 = path.join(c, 'commit'); czystaKopia(d, k2, 'HEAD'); assert.ok(!existsSync(path.join(k2, 'Nowy.java')));
  } finally { sprzatnij(d); sprzatnij(c); }
});

test('konfiguracja: odcisk nie zalezy od koncow linii, zalezy od tresci i wskazuje plik', () => {
  const a = tmp('konf-a'); const b = tmp('konf-b');
  try {
    for (const [d, nl] of [[a, '\n'], [b, '\r\n']]) { mkdirSync(path.join(d, 'guardians')); mkdirSync(path.join(d, 'kontrakty')); writeFileSync(path.join(d, 'guardians', 'dowody.json'), JSON.stringify({ konfiguracja: ['guardians/bramki.json', 'kontrakty/*.json', 'policies/profil/<profil>.json'] })); writeFileSync(path.join(d, 'guardians', 'bramki.json'), `{${nl} "x": 1${nl}}${nl}`); writeFileSync(path.join(d, 'kontrakty', 'tester.json'), '{}'); }
    const ka = odciskKonfiguracji(zDysku(a), 'java-spring'); const kb = odciskKonfiguracji(zDysku(b), 'java-spring');
    assert.equal(ka.odcisk, kb.odcisk); assert.deepEqual(Object.keys(ka.pliki), ['guardians/bramki.json', 'guardians/dowody.json', 'kontrakty/tester.json', 'policies/profil/java-spring.json']); assert.equal(ka.pliki['policies/profil/java-spring.json'], 'brak');
    writeFileSync(path.join(b, 'guardians', 'bramki.json'), '{\n "x": 2\n}\n'); const kc = odciskKonfiguracji(zDysku(b), 'java-spring');
    assert.notEqual(kc.odcisk, ka.odcisk); assert.deepEqual(Object.keys(kc.pliki).filter((k) => kc.pliki[k] !== ka.pliki[k]), ['guardians/bramki.json']);
  } finally { sprzatnij(a); sprzatnij(b); }
});

test('reguly fabryki sa spojne', () => { assert.deepEqual(sprawdzReguly(czytajReguly()), []); });

test('twierdzenie roli: PASS bez rekordu, z rekordem o kodzie wyjscia 1, z zerem testow, z innymi liczbami', () => {
  const t = { tests: 15, failures: 0, errors: 0, status: 'PASS', dowod: 'D-0001' }; const k = (r, o) => sprawdzTwierdzenie(t, r, o).map((x) => x.kod);
  assert.deepEqual(k(undefined), ['BRAK_REKORDU']); assert.deepEqual(k(rek()), []);
  assert.deepEqual(k(rek({ exit: 1, status: 'FAIL' })), ['EXIT']);
  assert.deepEqual(sprawdzTwierdzenie({ ...t, tests: 0 }, rek({ wynik: { tests: 0, failures: 0, errors: 0, skipped: 0 } })).map((x) => x.kod), ['ZERO_TESTOW']);
  assert.deepEqual(k(rek({ wynik: { tests: 13, failures: 0, errors: 0, skipped: 0 } })), ['LICZBY']);
  assert.deepEqual(k(rek({ zakres: { filtr: 'ZestawienieCsvTest', klasy: 1, testy: 2, lista: null }, wynik: { tests: 2, failures: 0, errors: 0, skipped: 0 } })), ['ZAKRES', 'LICZBY']);
  assert.deepEqual(k(rek(), { drzewo: 'T2' }), ['INNY_KOD']); assert.deepEqual(k(rek({ typ: 'kompilacja' })), ['ZAKRES']);
});

test('walidacja: komplet waznych rekordow daje WAZNE', () => {
  const w = waliduj({ rekordy: komplet(), drzewo: 'T1', wydanie: WYD, reguly: REG });
  assert.equal(w.status, 'WAZNE'); assert.deepEqual(w.liczniki, { potwierdzone: 3, ocena: 0, niewazne: 0, sprzed: 0 });
});

test('walidacja: przebieg zawezony filtrem nie zastepuje pelnego i jest wypisany', () => {
  const r = komplet(); r.push(rek({ zakres: { filtr: 'ZestawienieCsvTest', klasy: 1, testy: 2, lista: null }, wynik: { tests: 2, failures: 0, errors: 0, skipped: 0 } }));
  const w = waliduj({ rekordy: r, drzewo: 'T1', wydanie: WYD, reguly: REG });
  assert.equal(w.status, 'WAZNE', 'pelny rekord nadal jest najnowszym pelnym'); assert.equal(w.pominiete.length, 1); assert.match(w.pominiete[0].opis, /nie liczy sie jako pelny przebieg/);
  const sam = waliduj({ rekordy: [r[0], r[3]], drzewo: 'T1', wydanie: WYD, reguly: REG }); assert.ok(kody(sam).includes('BRAK_REKORDU'), 'sam rekord zawezony nie wystarcza');
});

test('walidacja: bramki uruchomione na poluzowanej konfiguracji sa niewazne, az przejda na konfiguracji wydania', () => {
  const r = komplet(); const luzne = [rek({ typ: 'kompilacja', wynik: null, zakres: null, konfiguracja: { orkiestrator: '0.25.0', odcisk: 'luzna' } }), rek({ konfiguracja: { orkiestrator: '0.25.0', odcisk: 'luzna' } })];
  const konfig = (o) => (o === 'luzna' ? { 'guardians/bramki.json': 'zzz', 'guardians/dowody.json': 'bbb' } : WYD.pliki);
  const w = waliduj({ rekordy: [...r, ...luzne], drzewo: 'T1', wydanie: WYD, reguly: REG, konfig });
  assert.equal(w.status, 'NIEWAZNE'); assert.deepEqual([...new Set(kody(w))], ['INNA_KONFIGURACJA']); assert.match(w.problemy[0].opis, /rozni sie: guardians\/bramki\.json/);
  const naprawione = waliduj({ rekordy: [...r, ...luzne, rek({ typ: 'kompilacja', wynik: null, zakres: null }), rek()], drzewo: 'T1', wydanie: WYD, reguly: REG, konfig });
  assert.equal(naprawione.status, 'WAZNE', 'liczy sie najnowsze uruchomienie');
});

test('walidacja: zmiana kodu po dowodach uniewaznia je jednym komunikatem ze wskazaniem pliku', () => {
  const w = waliduj({ rekordy: komplet(), drzewo: 'T2', wydanie: WYD, reguly: REG, roznice: () => [{ stan: 'M', plik: 'src/main/java/Zestawienie.java' }] });
  assert.equal(w.status, 'NIEWAZNE'); assert.deepEqual(kody(w), ['INNY_KOD']); assert.match(w.problemy[0].opis, /rozni sie: src\/main\/java\/Zestawienie\.java/);
});

test('walidacja: czerwony wynik w czystej kopii to NIEPOWTARZALNE, a zadanie niskiego ryzyka kopii nie wymaga', () => {
  const r = komplet(); r[2] = rek({ zrodlo: 'czysta-kopia', exit: 1, status: 'FAIL' });
  assert.deepEqual(kody(waliduj({ rekordy: r, drzewo: 'T1', wydanie: WYD, reguly: REG })), ['NIEPOWTARZALNE']);
  assert.deepEqual(kody(waliduj({ rekordy: r.slice(0, 2), drzewo: 'T1', wydanie: WYD, reguly: REG })), ['BRAK_REKORDU']);
  assert.equal(waliduj({ cp: { konfiguracja: {}, routing: { klasa: 'niskie' }, stany: {} }, rekordy: r.slice(0, 2), drzewo: 'T1', wydanie: WYD, reguly: REG }).status, 'WAZNE');
});

test('walidacja: najnowszy pelny przebieg testow czerwony albo z mniejsza liczba testow', () => {
  const r = komplet();
  assert.ok(kody(waliduj({ rekordy: [...r, rek({ exit: 1, status: 'FAIL', wynik: { tests: 15, failures: 1, errors: 0, skipped: 0 } })], drzewo: 'T1', wydanie: WYD, reguly: REG })).includes('EXIT'));
  const mniej = waliduj({ rekordy: [...r, rek({ wynik: { tests: 13, failures: 0, errors: 0, skipped: 0 } })], drzewo: 'T1', wydanie: WYD, reguly: REG }); assert.match(mniej.problemy.map((p) => p.opis).join(' '), /liczba testow spadla z 15 do 13/);
  const pom = waliduj({ rekordy: [...r, rek({ wynik: { tests: 15, failures: 0, errors: 0, skipped: 2 } })], drzewo: 'T1', wydanie: WYD, reguly: REG }); assert.match(pom.problemy.map((p) => p.opis).join(' '), /pominietych testow 2/);
});

test('walidacja: raport testera z checkpointu: kryterium z testem, bez testu na liscie i ocena', () => {
  const r = komplet(); const stan = (kryteria) => ({ konfiguracja: {}, stany: { testy: { status: 'zakonczony', proby: [{ drzewo: 'T1' }], raport: { testy: { tests: 15, failures: 0, errors: 0, status: 'PASS', dowod: 'D-0002' }, kryteria } } } });
  const testy = () => ['PASS ZestawienieCsvTest#naglowekILiniePlatnosci', 'FAIL ZestawienieCsvTest#pusteZestawienieToSamNaglowek'];
  const w = waliduj({ cp: stan([{ nr: 1, wynik: 'PASS', podstawa: 'test', test: 'pl.asf.ZestawienieCsvTest.naglowekILiniePlatnosci' }, { nr: 2, wynik: 'PASS', podstawa: 'ocena' }]), rekordy: r, drzewo: 'T1', wydanie: WYD, reguly: REG, testy });
  assert.equal(w.status, 'WAZNE'); assert.deepEqual(w.liczniki, { potwierdzone: 5, ocena: 1, niewazne: 0, sprzed: 0 });
  const zle = waliduj({ cp: stan([{ nr: 1, wynik: 'PASS', podstawa: 'test', test: 'ZestawienieCsvTest#nieMaTakiego' }, { nr: 2, wynik: 'PASS', podstawa: 'test', test: 'ZestawienieCsvTest#pusteZestawienieToSamNaglowek' }]), rekordy: r, drzewo: 'T1', wydanie: WYD, reguly: REG, testy });
  assert.deepEqual(kody(zle), ['ZAKRES', 'EXIT']);
});

test('walidacja: tytul testu Karmy z nawiasem jest na liscie wykonanych, a nawias argumentow Javy odpada', () => {
  const r = komplet(); const stan = (kryteria) => ({ konfiguracja: {}, stany: { testy: { status: 'zakonczony', proby: [{ drzewo: 'T1' }], raport: { testy: { tests: 15, failures: 0, errors: 0, status: 'PASS', dowod: 'D-0002' }, kryteria } } } });
  // tak zapisuje liste runner: nazwa ucieta na pierwszym nawiasie, ze spacja na koncu
  const testy = () => ['PASS HistoriaComponent#HistoriaComponent ekran aplikacji: pole wyglada jak pole formularza ', 'PASS HistoriaComponent#HistoriaComponent kryterium 5 ', 'PASS ZestawienieCsvTest#liczy'];
  const w = waliduj({ cp: stan([
    { nr: 1, wynik: 'PASS', podstawa: 'test', test: 'HistoriaComponent#ekran aplikacji: pole wyglada jak pole formularza (ta sama czcionka i wciecia)' },
    { nr: 2, wynik: 'PASS', podstawa: 'test', test: 'HistoriaComponent#kryterium 5 (granica) nie wysyla zapytania' },
    { nr: 3, wynik: 'PASS', podstawa: 'test', test: 'pl.asf.ZestawienieCsvTest.liczy(int, String)' }]), rekordy: r, drzewo: 'T1', wydanie: WYD, reguly: REG, testy });
  assert.equal(w.status, 'WAZNE'); assert.equal(w.liczniki.niewazne, 0);
  const brak = waliduj({ cp: stan([{ nr: 1, wynik: 'PASS', podstawa: 'test', test: 'HistoriaComponent#ekran aplikacji: czegos takiego nie ma (wcale)' }, { nr: 2, wynik: 'PASS', podstawa: 'test', test: '(sam nawias)' }]), rekordy: r, drzewo: 'T1', wydanie: WYD, reguly: REG, testy });
  assert.deepEqual(kody(brak), ['ZAKRES', 'ZAKRES']);
});

test('walidacja: checkpoint sprzed rejestru dowodow nie jest uniewazniany wstecz, nowy raport bez numeru jest', () => {
  const raport = { testy: { tests: 15, failures: 0, errors: 0, status: 'PASS' } }; const stany = { testy: { status: 'zakonczony', raport } };
  const stary = waliduj({ cp: { stany }, rekordy: [], reguly: REG }); assert.equal(stary.status, 'WAZNE'); assert.equal(stary.liczniki.sprzed, 1);
  assert.deepEqual(kody(waliduj({ cp: { konfiguracja: {}, stany }, rekordy: [], reguly: REG })), ['BRAK_REKORDU']);
});
