// node --test sdk/petla.test.mjs   (E026, ADR 0026): reguly petli poprawek bez modelu: definicja, lista poprawek, decyzja, runda, limit i budzet,
// odblokowanie przez czlowieka, migawka drzewa roboczego, dowod naprawy, raport eskalacji
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, existsSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { root, SUFIT_RUND, sprawdzPetle, doPowtorzenia, indeksOd, indeksSprawdzen, doPoprawy, decyzja, ograniczRundy, otworzRunde, zamknijRunde, odblokujPetle, eskaluj, raportEskalacji, kosztPetli, rundaOtwarta, migawka, przywroc, przygotujTesty, dowodNaprawy, zapiszDowodNaprawy, pokaz, zerujStany } from './petla.mjs';
import { odciskKodu } from '../guardians/dowody.mjs';

const def = JSON.parse(readFileSync(path.join(root, 'workflows', 'zadanie.json'), 'utf8'));
const st = (id) => def.stany.find((s) => s.id === id);
const U1 = { id: 'U1', soczewka: 'granice', plik: 'src/main/java/pl/asf/Serwis.java', linia: 41, kryterium: 6, tytul: 'ogromny wykladnik daje 500 zamiast 400', wywolania: 'POST /api {"kwota":1E+999999999}', oczekiwane: '400 z limitu', status: 'POTWIERDZONA', test: { polecenie: 'mvnw -q test -Dtest=WalidacjaU1Test', exit: 1, tests: 1, failures: 1, errors: 0, kryterium: 6, plik: 'testy/WalidacjaU1Test.java' } };
const proba = (koszt, wynik = 'OK', runda) => ({ nr: 1, koszt, wynik, ...(runda ? { runda } : {}) });
const cpBaza = () => ({ zadanie: 'ZW-2', projekt: 'demo', workflow: 'zadanie', wynik: 'ZATRZYMANE', stan_biezacy: 'review', stany: {
  analiza: { status: 'zakonczony', proby: [proba(0.3)], raport: { status: 'OK', kryteria: ['1. limit'] } },
  implementacja: { status: 'zakonczony', proby: [proba(0.5)], raport: { status: 'OK', zmienione_pliki: ['src/main/java/pl/asf/Serwis.java'] }, zgoda: { sesja: 'aaaaaaaa-0000', czas: 't' } },
  bramki: { status: 'zakonczony', proby: [proba(0)], bramki: { status: 'PASS', hash_drzewa: 'aaa', bramki: [{ id: 'testy', status: 'PASS', dowod: ['Tests run: 12'] }] }, raport: { status: 'OK' } },
  testy: { status: 'zakonczony', proby: [proba(0.4)], raport: { status: 'OK' } },
  review: { status: 'nieudany', proby: [proba(0.38, 'POPRAWKI: U1 POTWIERDZONA ogromny wykladnik')], review: { werdykt: 'POPRAWKI', hash_drzewa: 'aaa', uwagi: [U1, { id: 'U2', plik: 'a', linia: 1, tytul: 'nic', status: 'ODRZUCONA' }] } },
} });
const lista1 = (cp) => decyzja(def, cp, 'review').lista;

test('definicja: workflow zadanie ma spojna petle, a bledne warianty sa odrzucane', () => {
  assert.deepEqual(sprawdzPetle(def), []); assert.equal(def.petla_poprawek.maks_rund <= SUFIT_RUND, true);
  const zla = (zm) => { const d = structuredClone(def); zm(d); return sprawdzPetle(d).join(' | '); };
  assert.match(zla((d) => { d.petla_poprawek.maks_rund = SUFIT_RUND + 1; }), /maks_rund musi byc liczba od 1 do 3/);
  assert.match(zla((d) => { d.petla_poprawek.maks_rund = 0; }), /maks_rund/);
  assert.match(zla((d) => { delete d.petla_poprawek.budzet_usd; }), /brak budzet_usd/);
  assert.match(zla((d) => { d.petla_poprawek.od = 'nie-ma'; }), /nie ma stanu nie-ma/);
  assert.match(zla((d) => { d.stany.find((s) => s.id === 'poprawka').rola = 'reviewer'; }), /musi miec role autora zmiany \(developer\)/);
  assert.match(zla((d) => { d.stany.find((s) => s.id === 'poprawka').rollback = false; }), /rollback: true/);
  assert.match(zla((d) => { delete d.stany.find((s) => s.id === 'poprawka').maks_tur; }), /maks_tur/);
  assert.match(zla((d) => { d.petla_poprawek.wyzwalacze.push('analiza'); }), /wyzwalacz analiza lezy przed stanem poprawka/);
  assert.match(zla((d) => { d.petla_poprawek.wyzwalacze.push('testy'); }), /wyzwalacz testy nie jest sprawdzeniem/);
  assert.match(zla((d) => { const i = d.stany.findIndex((s) => s.typ === 'dowod-naprawy'); const [x] = d.stany.splice(i, 1); d.stany.splice(i + 1, 0, x); }), /dowod-naprawy musi stac zaraz po stanie poprawki/);
  assert.match(zla((d) => { delete d.petla_poprawek; }), /stan rundy poprawek bez bloku petla_poprawek/);
});

test('po poprawce powtarzaja sie WSZYSTKIE sprawdzenia: od stanu poprawki do konca', () => {
  assert.deepEqual(doPowtorzenia(def, {}), ['poprawka', 'dowod-naprawy', 'bramki', 'testy', 'dowody', 'review', 'master']);
  assert.equal(def.stany[indeksOd(def)].id, 'poprawka'); assert.equal(def.stany[indeksSprawdzen(def)].id, 'bramki');
});

test('lista poprawek z review: wchodzi tylko uwaga potwierdzona testem; uwaga bez testu idzie do czlowieka', () => {
  const cp = cpBaza(); const z = doPoprawy(st('review'), cp.stany.review, { zadanie: 'ZW-2' });
  assert.equal(z.lista.length, 1); assert.deepEqual(z.doCzlowieka, []);
  assert.deepEqual(z.lista[0].test, { klasa: 'WalidacjaU1Test', plik: 'review/ZW-2/testy/WalidacjaU1Test.java' });
  assert.equal(z.lista[0].z, 'review:U1'); assert.equal(z.lista[0].kryterium, 6); assert.equal(z.lista[0].linia, 41); assert.equal(z.lista[0].oczekiwane, '400 z limitu');
  cp.stany.review.review.uwagi.push({ id: 'U3', plik: 'b', linia: 2, tytul: 'styl nazwy', status: 'DO_CZLOWIEKA' });
  assert.match(doPoprawy(st('review'), cp.stany.review, {}).doCzlowieka[0], /uwaga U3 nie ma rozstrzygajacego testu/);
  assert.equal(doPoprawy(st('review'), { review: { werdykt: 'OK', uwagi: [] } }, {}), null);
  assert.equal(doPoprawy(st('review'), { review: { werdykt: 'NIEWAZNE', powod: 'x', uwagi: [] } }, {}), null);
  assert.equal(doPoprawy(st('review'), {}, {}), null);
});

test('lista poprawek z bramek: czerwona bramka dla developera, sekret dla czlowieka', () => {
  const s = { bramki: { status: 'FAIL', bramki: [{ id: 'kompilacja', status: 'PASS', dowod: ['exit 0'] }, { id: 'styl', status: 'FAIL', dowod: ['2 violations', 'Serwis.java:10 MagicNumber'] }, { id: 'sekrety', status: 'FAIL', dowod: ['1 trafienie', 'application.yml:3 haslo'] }] } };
  const z = doPoprawy(st('bramki'), s, {});
  assert.deepEqual(z.lista.map((x) => x.z), ['bramka:styl']); assert.match(z.lista[0].tytul, /bramka styl nie przechodzi: 2 violations/); assert.equal(z.lista[0].test, null);
  assert.match(z.doCzlowieka[0], /bramka sekrety: application\.yml:3 haslo \(sekret usuwa i uniewaznia czlowiek\)/);
});

test('lista poprawek z master review: kryterium bez testu to sprawa dla czlowieka, reszta dla developera', () => {
  const m = (ust) => ({ master: { werdykt: 'POPRAWKI', ustalenia_typ: ust } });
  const z = doPoprawy(st('master'), m([{ typ: 'kryterium-bez-testu', nr: 13, tekst: 'kryterium 13 bez testu: x' }, { typ: 'kryterium-niespelnione', nr: 3, plik: 'src/A.java', linia: 7, tekst: 'kryterium 3 niespelnione: y' }, { typ: 'uwaga', punkt: 'granice', plik: 'src/A.java', linia: 9, tekst: 'uwaga (granice) src/A.java:9: z' }]), {});
  assert.deepEqual(z.lista.map((x) => x.z), ['master:kryterium-niespelnione-3', 'master:uwaga-granice']); assert.match(z.doCzlowieka[0], /kryterium 13 nie ma testu \(testy wymagan pisze czlowiek\)/);
  assert.match(doPoprawy(st('master'), { master: { werdykt: 'POPRAWKI', ustalenia: ['kryterium 1 bez testu: a'] } }, {}).doCzlowieka[0], /bez typu/);
  assert.equal(doPoprawy(st('master'), { master: { werdykt: 'NIEWAZNY', powod: 'wysilek' } }, {}), null);
  assert.equal(doPoprawy(st('master'), { master: { werdykt: 'ZATWIERDZONE' } }, {}), null);
});

test('decyzja: runda, gdy jest lista z dowodem i limit pozwala; stan spoza wyzwalaczy nie rusza petli', () => {
  const cp = cpBaza(); const d = decyzja(def, cp, 'review');
  assert.equal(d.ruch, 'RUNDA'); assert.equal(d.nr, 1); assert.equal(d.dozwolone, 2); assert.equal(d.lista.length, 1);
  assert.equal(decyzja(def, cp, 'testy').ruch, 'BRAK'); assert.equal(decyzja(def, cp, 'analiza').ruch, 'BRAK');
  assert.equal(decyzja({ ...def, petla_poprawek: undefined }, cp, 'review').ruch, 'BRAK');
  const cp2 = cpBaza(); cp2.stany.review.review = { werdykt: 'OK', uwagi: [] }; assert.equal(decyzja(def, cp2, 'review').ruch, 'BRAK');
  assert.deepEqual(JSON.stringify(cp), JSON.stringify(cpBaza())); // decyzja niczego nie zmienia
});

test('decyzja: sprawa nie dla developera eskaluje od razu, nawet gdy rundy sa wolne', () => {
  const cp = cpBaza(); cp.stany.review.review.uwagi.push({ id: 'U3', plik: 'b', linia: 2, tytul: 'spor o nazwe', status: 'DO_CZLOWIEKA' });
  const d = decyzja(def, cp, 'review');
  assert.equal(d.ruch, 'ESKALACJA'); assert.equal(d.rodzaj, 'nie-dla-developera'); assert.match(d.powod, /sprawa nie dla developera: uwaga U3/); assert.equal(d.lista.length, 1);
});

test('runda: identyfikatory P1.., stany od poprawki wyzerowane z historia, wczesniejsze nietkniete', () => {
  const cp = cpBaza(); const R = otworzRunde(def, cp, { lista: lista1(cp), wyzwalacz: { stan: 'review', werdykt: 'POPRAWKI' }, teraz: 't1', przed: [{ z: 'review:U1', status: 'FAIL', rekord: 'D-0003', polecenie: 'mvnw test -Dtest=WalidacjaU1Test' }] });
  assert.equal(R.nr, 1); assert.equal(R.lista[0].id, 'P1'); assert.equal(cp.petla.runda, 1); assert.equal(rundaOtwarta(cp), R);
  assert.deepEqual(R.dowod_naprawy[0], { id: 'P1', klasa: 'WalidacjaU1Test', polecenie: 'mvnw test -Dtest=WalidacjaU1Test', przed: 'FAIL', rekord_przed: 'D-0003', po: null, rekord_po: null, exit: null });
  for (const id of ['bramki', 'testy', 'review']) { assert.equal(cp.stany[id].status, 'nowy'); assert.equal(cp.stany[id].proby.length, 0); assert.equal(cp.stany[id].proby_poprzednie.length, 1); assert.equal(cp.stany[id].raport, undefined); }
  assert.equal(cp.stany.review.review, undefined); assert.equal(cp.stany.bramki.bramki, undefined);
  assert.equal(cp.stany.analiza.status, 'zakonczony'); assert.equal(cp.stany.implementacja.proby.length, 1); assert.ok(cp.stany.implementacja.zgoda);
  assert.throws(() => zamknijRunde(cp, R, 'JAKOS'), /nieznany wynik rundy/);
  zamknijRunde(cp, R, 'NAPRAWIONE', { teraz: 't2', hash: 'bbb' }); assert.equal(rundaOtwarta(cp), null); assert.equal(cp.petla.wynik, 'NAPRAWIONE'); assert.equal(R.hash_po, 'bbb');
});

test('limit rund: po wyczerpaniu petla eskaluje; flaga --rundy tylko obniza limit', () => {
  const cp = cpBaza(); assert.deepEqual(ograniczRundy(def, cp, 1), { dozwolone: 1, ostrzezenie: null });
  assert.match(ograniczRundy(def, cp, 5).ostrzezenie, /flaga moze limit tylko obnizyc, zostaje 1/); assert.match(ograniczRundy(def, cp, 0).ostrzezenie, /liczbe calkowita/);
  const R = otworzRunde(def, cp, { lista: lista1(cp), wyzwalacz: { stan: 'review' } });
  cp.stany.poprawka = { status: 'nieudany', proby: [proba(0.2, 'limit tur (1)', 1), proba(0.2, 'limit tur (1)', 1)] };
  const d = decyzja(def, cp, 'poprawka'); // proby poprawki wyczerpane: lista wraca, ale limit rund = 1
  assert.equal(d.ruch, 'ESKALACJA'); assert.equal(d.rodzaj, 'limit-rund'); assert.equal(d.powod, 'limit rund: wykonano 1 z 1'); assert.equal(d.lista[0].poprzednio, 'P1 w rundzie 1'); assert.equal(d.lista[0].id, undefined);
  zamknijRunde(cp, R, 'NIEUDANA'); assert.equal(R.koszt, 0.4);
  const bez = cpBaza(); otworzRunde(def, bez, { lista: lista1(bez), wyzwalacz: { stan: 'review' } }); bez.stany.poprawka = { status: 'nieudany', proby: [proba(0.2, 'limit', 1)] };
  assert.equal(decyzja(def, bez, 'poprawka').ruch, 'RUNDA'); assert.equal(decyzja(def, bez, 'poprawka').nr, 2); // bez --rundy: definicja pozwala na druga runde
});

test('budzet petli: liczy tylko sesje z rund i zatrzymuje petle przed kolejna runda', () => {
  const cp = cpBaza(); assert.equal(kosztPetli(cp), 0);
  const R = otworzRunde(def, cp, { lista: lista1(cp), wyzwalacz: { stan: 'review' } });
  cp.stany.poprawka = { status: 'zakonczony', proby: [proba(2.5, 'OK', 1)] }; cp.stany.testy.proby = [proba(1.5, 'OK', 1)]; cp.stany.review.proby = [proba(2.2, 'POPRAWKI: U4', 1)];
  cp.stany.review.review = { werdykt: 'POPRAWKI', uwagi: [{ ...U1, id: 'U4' }] }; cp.stany.review.status = 'nieudany';
  assert.equal(kosztPetli(cp), 6.2); assert.equal(kosztPetli(cp, 1), 6.2); assert.equal(kosztPetli(cp, 2), 0);
  zamknijRunde(cp, R, 'NOWE_UWAGI'); const d = decyzja(def, cp, 'review');
  assert.equal(d.ruch, 'ESKALACJA'); assert.equal(d.rodzaj, 'budzet-petli'); assert.match(d.powod, /budzet petli: wydano 6\.20 z 6 USD/);
});

test('odblokowanie: nowe rundy daje tylko czlowiek; historia rund i eskalacji zostaje', () => {
  const cp = cpBaza(); ograniczRundy(def, cp, 1); const R = otworzRunde(def, cp, { lista: lista1(cp), wyzwalacz: { stan: 'review' } }); zamknijRunde(cp, R, 'NIEUDANA');
  eskaluj(cp, { rodzaj: 'limit-rund', powod: 'limit rund: wykonano 1 z 1', stan: 'poprawka', otwarte: R.lista, kiedy: 't3', plik: 'x.md' });
  assert.equal(cp.wynik, 'ESKALACJA'); assert.equal(cp.petla.wynik, 'ESKALACJA'); assert.equal(cp.powod, 'limit rund: wykonano 1 z 1');
  const o = odblokujPetle(def, cp, { kiedy: 't4' });
  assert.deepEqual({ poprzednio: o.poprzednio, dozwolone: o.dozwolone }, { poprzednio: 1, dozwolone: 3 }); assert.equal(o.eskalacja.rodzaj, 'limit-rund');
  assert.equal(cp.wynik, null); assert.equal(cp.petla.eskalacja, null); assert.equal(cp.petla.eskalacje.length, 1); assert.equal(cp.petla.rundy.length, 1);
  assert.deepEqual(cp.petla.odblokowania[0], { kiedy: 't4', kto: 'czlowiek', po_rundzie: 1, limit_przed: 1, limit_po: 3, rund: 2 });
  const d = decyzja(def, cp, 'poprawka', { lista: R.lista.map(({ id, ...x }) => x), doCzlowieka: [] }); // otwarte pozycje z eskalacji
  assert.equal(d.ruch, 'RUNDA'); assert.equal(d.nr, 2); assert.equal(d.dozwolone, 3);
  assert.equal(decyzja(def, cp, 'poprawka', { lista: [], doCzlowieka: [] }).ruch, 'BRAK'); // czlowiek naprawil sam: nie ma czego zlecac
});

test('raport eskalacji: powod, tabela rund, otwarte pozycje z testem i trzy ruchy czlowieka', () => {
  const cp = cpBaza(); ograniczRundy(def, cp, 1); const R = otworzRunde(def, cp, { lista: lista1(cp), wyzwalacz: { stan: 'review', werdykt: 'POPRAWKI' }, przed: [{ z: 'review:U1', status: 'FAIL', rekord: 'D-0003' }] });
  cp.stany.poprawka = { status: 'nieudany', proby: [proba(0.21, 'limit tur (1): sesja przerwana', 1), proba(0.2, 'limit tur (1): sesja przerwana', 1)] }; R.migawka = { katalog: 'petla/ZW-2/runda-1/migawka' };
  const d = decyzja(def, cp, 'poprawka'); zamknijRunde(cp, R, 'NIEUDANA');
  eskaluj(cp, { rodzaj: d.rodzaj, powod: d.powod, stan: 'poprawka', otwarte: d.lista, doCzlowieka: d.doCzlowieka });
  const md = raportEskalacji(cp, { def, diffStat: ' src/main/java/pl/asf/Serwis.java | 5 +++++', cel: 'ZW-2' });
  assert.match(md, /^# Eskalacja: ZW-2/); assert.match(md, /\*\*Powód:\*\* limit rund: wykonano 1 z 1\./);
  assert.match(md, /\| 1 \| review: POPRAWKI \| P1 \| 2 \(limit tur .*, limit tur .*\) \| NIEUDANA \| 0\.41 USD \|/);
  assert.match(md, /\*\*P1\*\* \(review:U1, kryterium 6\) `src\/main\/java\/pl\/asf\/Serwis\.java:41`/); assert.match(md, /przed poprawką FAIL \(rekord D-0003\) · po poprawce nie uruchomiono/);
  assert.match(md, /Serwis\.java \| 5 \+\+\+\+\+/); assert.match(md, /resume ZW-2 --odblokuj/); assert.match(md, /--rozstrzygnij U1=odrzucona/); assert.match(md, /Poprawić ręcznie/);
  const L = pokaz(cp, def).join('\n'); assert.match(L, /petla: ZW-2 · rundy 1 z 1 · koszt petli 0\.41 USD z 6 · wynik ESKALACJA/); assert.match(L, /runda 1 · wyzwalacz review \(POPRAWKI\) · lista 1 · NIEUDANA/); assert.match(L, /dowod naprawy: WalidacjaU1Test · przed FAIL \(D-0003\) -> po nie uruchomiono/); assert.match(L, /ESKALACJA · limit rund/);
  assert.match(pokaz(cpBaza(), def)[0], /petla poprawek nie byla uruchamiana/);
});

test('dowod naprawy: PASS tylko gdy test sie wykonal i przeszedl; czerwony i niewykonany zostaja na liscie', () => {
  const lista = [{ id: 'P1', z: 'review:U1', test: { klasa: 'ATest', plik: 'petla/Z/runda-1/ATest.java' } }, { id: 'P2', z: 'review:U2', test: { klasa: 'BTest', plik: 'petla/Z/runda-1/BTest.java' } }, { id: 'P3', z: 'review:U3', test: { klasa: 'CTest', plik: 'petla/Z/runda-1/CTest.java' } }, { id: 'P4', z: 'bramka:styl', test: null }];
  let wolania = 0; const uruchom = ({ testy }) => { wolania++; assert.deepEqual(testy.map((t) => t.klasa), ['ATest', 'BTest', 'CTest']); return { polecenie: 'mvnw test -Dtest=ATest,BTest,CTest', exit: 1, rekord: 'D-0009', klasy: { ATest: { tests: 2, failures: 0, errors: 0 }, BTest: { tests: 1, failures: 1, errors: 0 } }, dowod: ['Tests run: 3, Failures: 1, Errors: 0 · exit 1', 'm: oczekiwano 400'] }; };
  const w = dowodNaprawy({ projekt: 'demo', zadanie: 'Z', projektDir: '.', runtime: 'rt', lista, uruchom });
  assert.equal(wolania, 1); assert.equal(w.rekord, 'D-0009');
  assert.deepEqual(Object.fromEntries(w.wpisy.map((x) => [x.id, x.status])), { P4: 'BEZ_TESTU', P1: 'PASS', P2: 'FAIL', P3: 'BRAK' });
  assert.equal(w.wpisy.find((x) => x.id === 'P2').komunikat, 'm: oczekiwano 400');
  const R = { nr: 1, lista, dowod_naprawy: lista.map((x) => ({ id: x.id, klasa: x.test?.klasa ?? null, przed: x.test ? 'FAIL' : 'BEZ_TESTU', po: null, rekord_po: null, exit: null })) };
  assert.deepEqual(zapiszDowodNaprawy(R, w.wpisy).map((x) => x.id), ['P2', 'P3']); assert.equal(R.dowod_naprawy[0].rekord_po, 'D-0009'); assert.equal(R.dowod_naprawy[3].po, 'BEZ_TESTU');
  const z = doPoprawy(st('dowod-naprawy'), {}, { runda: R }); assert.deepEqual(z.lista.map((x) => x.poprzednio), ['P2 w rundzie 1', 'P3 w rundzie 1']);
  // profil bez walidacji testem: nic sie nie uruchamia, kazda pozycja jest BEZ_TESTU
  assert.deepEqual(dowodNaprawy({ projekt: 'demo', zadanie: 'Z', projektDir: '.', runtime: 'rt', profil: 'angular', lista, uruchom: () => { throw new Error('nie wolno'); } }).wpisy.map((x) => x.status), ['BEZ_TESTU', 'BEZ_TESTU', 'BEZ_TESTU', 'BEZ_TESTU']);
});

test('stan poprawki: pozycja sporna i blokada ida do czlowieka; wyczerpane proby zwracaja liste do kolejnej rundy', () => {
  const R = { nr: 2, lista: [{ id: 'P1', z: 'review:U1', tytul: 'a', test: null }], dowod_naprawy: [] };
  const sporna = { status: 'nieudany', proby: [proba(0.3, 'odrzucony: pozycja P1 sporna: kryterium 6 mowi inaczej', 2)], raport_odrzucony: { status: 'OK', poprawki: [{ id: 'P1', status: 'SPORNA', dowod: 'kryterium 6 mowi inaczej' }] } };
  assert.match(doPoprawy(st('poprawka'), sporna, { runda: R }).doCzlowieka[0], /pozycja P1 sporna: kryterium 6 mowi inaczej/);
  const blokada = { status: 'nieudany', proby: [proba(0.3, 'odrzucony: status BLOKADA', 2)], raport_odrzucony: { status: 'BLOKADA', uwagi: ['potrzebna zaleznosc w pom.xml'], poprawki: [] } };
  assert.match(doPoprawy(st('poprawka'), blokada, { runda: R }).doCzlowieka[0], /developer zglosil blokade: potrzebna zaleznosc/);
  const limit = { status: 'nieudany', proby: [proba(0.1, 'limit tur (1)', 2)], raport_odrzucony: { status: 'OK', poprawki: [{ id: 'P1', status: 'SPORNA', dowod: 'stary raport' }] } };
  const z = doPoprawy(st('poprawka'), limit, { runda: R }); assert.deepEqual(z.doCzlowieka, []); assert.equal(z.lista.length, 1); // raport_odrzucony z wczesniejszej proby nie liczy sie, gdy ostatnia proba padla na limicie
  assert.equal(doPoprawy(st('poprawka'), limit, {}), null);
});

test('zerowanie od sprawdzen: pusta lista powtarza bramki i review, a stan poprawki zostaje w historii', () => {
  const cp = cpBaza(); cp.stany.poprawka = { status: 'nieudany', proby: [proba(0.2, 'limit', 1)] };
  zerujStany(def, cp, indeksSprawdzen(def));
  assert.equal(cp.stany.poprawka.status, 'nieudany'); assert.equal(cp.stany.poprawka.proby.length, 1); assert.equal(cp.stany.bramki.status, 'nowy'); assert.equal(cp.stany.review.status, 'nowy'); assert.equal(cp.stany.implementacja.status, 'zakonczony');
});

test('migawka: nieudana proba wraca do stanu rundy, a niezacommitowana zmiana z implementacji zostaje', () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'asf-petla-')); const g = (...a) => { const r = spawnSync('git', a, { cwd: dir, encoding: 'utf8' }); assert.equal(r.status, 0, `git ${a.join(' ')}: ${r.stderr}`); return r.stdout; };
  try {
    g('init', '-q'); g('config', 'user.email', 'test@example.invalid'); g('config', 'user.name', 'test'); g('config', 'core.autocrlf', 'false');
    mkdirSync(path.join(dir, 'src')); writeFileSync(path.join(dir, 'src', 'Serwis.java'), 'class Serwis {\n  int limit() { return 0; }\n}\n'); writeFileSync(path.join(dir, 'README.md'), 'opis\n'); g('add', '-A'); g('commit', '-q', '-m', 'start');
    // zmiana z implementacji: niezacommitowana (zmieniony plik + nowy plik)
    writeFileSync(path.join(dir, 'src', 'Serwis.java'), 'class Serwis {\n  int limit() { return 10000; }\n}\n'); writeFileSync(path.join(dir, 'src', 'Limit.java'), 'class Limit {}\n');
    const cel = path.join(dir, '..', path.basename(dir) + '-migawka'); const m = migawka(dir, cel);
    assert.deepEqual(m.pliki.sort(), ['src/Limit.java', 'src/Serwis.java']); assert.equal(m.drzewo, odciskKodu(dir).drzewo); assert.ok(existsSync(path.join(cel, 'pliki', 'src', 'Serwis.java'))); assert.match(readFileSync(path.join(cel, 'zmiana.diff'), 'utf8'), /return 10000/);
    // nieudana proba developera: psuje plik, usuwa nowy, dopisuje smiec, rusza README
    writeFileSync(path.join(dir, 'src', 'Serwis.java'), 'class Serwis { zepsute }\n'); rmSync(path.join(dir, 'src', 'Limit.java')); writeFileSync(path.join(dir, 'src', 'Smiec.java'), 'x\n'); writeFileSync(path.join(dir, 'README.md'), 'inny opis\n');
    assert.notEqual(odciskKodu(dir).drzewo, m.drzewo);
    const w = przywroc(dir, cel, m);
    assert.equal(w.ok, true); assert.equal(odciskKodu(dir).drzewo, m.drzewo);
    assert.match(readFileSync(path.join(dir, 'src', 'Serwis.java'), 'utf8'), /return 10000/); assert.ok(existsSync(path.join(dir, 'src', 'Limit.java'))); assert.equal(existsSync(path.join(dir, 'src', 'Smiec.java')), false); assert.equal(readFileSync(path.join(dir, 'README.md'), 'utf8'), 'opis\n');
    assert.ok(w.cofniete.some((x) => /usunieto src\/Smiec\.java/.test(x)));
    rmSync(cel, { recursive: true, force: true });
  } finally { rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); }
});

test('testy pozycji sa kopiowane do katalogu rundy (kolejne review kasuje swoj katalog testow)', () => {
  const rt = mkdtempSync(path.join(os.tmpdir(), 'asf-petla-rt-'));
  try {
    mkdirSync(path.join(rt, 'review', 'ZW-2', 'testy'), { recursive: true }); writeFileSync(path.join(rt, 'review', 'ZW-2', 'testy', 'WalidacjaU1Test.java'), 'package pl.asf;\nclass WalidacjaU1Test {}\n');
    const lista = [{ z: 'review:U1', test: { klasa: 'WalidacjaU1Test', plik: 'review/ZW-2/testy/WalidacjaU1Test.java' } }, { z: 'review:U9', test: { klasa: 'BrakTest', plik: 'review/ZW-2/testy/BrakTest.java' } }, { z: 'bramka:styl', test: null }];
    const w = przygotujTesty(lista, rt, path.join(rt, 'petla', 'ZW-2', 'runda-1'));
    assert.deepEqual(w[0].test, { klasa: 'WalidacjaU1Test', plik: 'petla/ZW-2/runda-1/WalidacjaU1Test.java' }); assert.ok(existsSync(path.join(rt, 'petla', 'ZW-2', 'runda-1', 'WalidacjaU1Test.java')));
    assert.equal(w[1].test, null); assert.match(w[1].uwaga, /test BrakTest nie istnieje na dysku/); assert.equal(w[2].test, null);
    const w2 = przygotujTesty(w, rt, path.join(rt, 'petla', 'ZW-2', 'runda-2')); assert.equal(w2[0].test.plik, 'petla/ZW-2/runda-2/WalidacjaU1Test.java'); // kolejna runda bierze test z poprzedniej
  } finally { rmSync(rt, { recursive: true, force: true }); }
});
