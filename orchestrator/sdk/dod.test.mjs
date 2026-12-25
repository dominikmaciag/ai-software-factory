// dod.test.mjs - reguly definicji ukonczenia i rejestru blokerow bez modelu (E028, ADR 0028). Uruchomienie: node --test sdk/dod.test.mjs
// Dane zadania sa budowane w kodzie testu (zadnych kopii prawdziwych checkpointow); definicja i workflow to prawdziwe pliki z repozytorium.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { czytajDefinicje, sprawdzDefinicje, ocen, werdykt, streszczenie, liniaStanu, linie, protokolMd, TYPY, GRUPY, KOD_NIEUKONCZONE, root } from './dod.mjs';
import { plikBlokerow, czytajZdarzenia, stanBlokerow, otworz, zdecyduj, otwarte, wSesjiAgenta, blokadaZRaportu } from '../.claude/hooks/blokery.mjs';

const DEF = JSON.parse(readFileSync(path.join(root, 'workflows', 'zadanie.json'), 'utf8'));
const DOD = czytajDefinicje('zadanie', 'java-spring');
const SESJA = '11111111-2222-3333-4444-555555555555';
const sr = (...ids) => ids.map((punkt) => ({ punkt, wynik: 'OK', dowod: 'plik X, linia 10' }));
const sprawa = (id, stan, tresc, powod = 'kierownik potwierdzil telefonicznie') => ({ id, zrodlo: id[0] === 'Z' ? 'analiza:analiza' : 'czlowiek', tresc, stan, otwarto: '2026-12-25T10:00:00Z', decyzja: stan === 'OTWARTA' ? null : { co: stan === 'ZAMKNIETA' ? 'zamkniety' : 'odrzucony', powod, kiedy: '2026-12-25T11:00:00Z' } });
/** komplet faktow zadania, ktore spelnia cala definicje; kazdy test psuje jedna rzecz */
function pelne() {
  const kryteria = ['1. A', '2. B', '3. C'];
  const stan = (x) => ({ status: 'zakonczony', proby: [{ nr: 1, wynik: 'OK', sesja: SESJA }], ...x });
  const cp = {
    zadanie: 'TST-1', workflow: 'zadanie', tresc: 'Zadanie probne', wersja: '0.28.0', wynik: null, konfiguracja: { orkiestrator: '0.28.0', odcisk: 'abc' }, decyzje: [],
    stany: {
      analiza: stan({ raport: { status: 'OK', kryteria, zalozenia: ['Prog jest liczba calkowita.'], pliki: ['src/main/A.java'], dowody: ['git status -> czysto'], self_review: sr('a1', 'a2') } }),
      implementacja: stan({ zgoda: { sesja: SESJA, czas: '2026-12-25T10:05:00Z' }, raport: { status: 'OK', zmienione_pliki: ['src/main/A.java'], testy: { tests: 9, failures: 0, errors: 0, status: 'PASS', dowod: 'D-0002' }, dowody: ['mvnw test -> 9/0/0'], self_review: sr('d1') } }),
      bramki: stan({ bramki: { status: 'PASS', hash_drzewa: 'h1', drzewo: 'drzewo1', bramki: ['kompilacja', 'testy', 'zakres'].map((id) => ({ id, status: 'PASS' })) } }),
      testy: stan({ raport: { status: 'OK', kryteria_pass: 3, kryteria_fail: 0, kryteria: [1, 2, 3].map((nr) => ({ nr, wynik: 'PASS', podstawa: 'test', test: `T#k${nr}` })), testy: { tests: 9, failures: 0, errors: 0, status: 'PASS', dowod: 'D-0009' }, dowody: ['mvnw test -> 9/0/0'], self_review: sr('t1') } }),
      dowody: stan({ dowody: { status: 'WAZNE', drzewo: 'drzewo1', hash_drzewa: 'h1' } }),
      review: stan({ review: { werdykt: 'OK', hash_drzewa: 'h1', recenzje: [1, 2, 3], uwagi: [] } }),
      master: stan({ master: { werdykt: 'ZATWIERDZONE', hash_drzewa: 'h1', plik: 'runtime/x/master/TST-1/protokol.md' } }),
    },
  };
  return {
    cp, def: DEF, profil: 'java-spring', drzewo: 'drzewo1', zgody: new Set([SESJA]),
    samokontrola: { analityk: ['a1', 'a2'], developer: ['d1'], tester: ['t1'] }, bramkiProfilu: ['kompilacja', 'testy', 'zakres'],
    blokery: { jest: true, problemy: [], sprawy: [sprawa('Z1', 'ZAMKNIETA', 'Prog jest liczba calkowita.')] },
    walidacja: { status: 'WAZNE', problemy: [], pominiete: [], rekordow: 12, liczniki: { potwierdzone: 8, ocena: 0, niewazne: 0, sprzed: 0 }, wiersze: [1, 2, 3].map((nr) => ({ co: `kryterium ${nr} (test)`, rekord: 'D-0009', status: 'POTWIERDZONE', uwaga: `T#k${nr}` })) },
    protokol: { werdykt: 'ZATWIERDZONE', hash_drzewa: 'h1', effort_wymagany: true, model: { model: 'opus', effort: 'xhigh', effort_zadany: 'xhigh', effort_sprawdzony: true, zgodne: true }, kryteria: [1, 2, 3].map((nr) => ({ nr, spelnione: 'TAK' })), punkty: new Array(28).fill({}) },
  };
}
const wynik = (F, id) => ocen(DOD, F).warunki.find((w) => w.id === id);

test('definicja: prawdziwy plik dod/zadanie.json jest spojny z workflow i ma 12 warunkow w trzech grupach', () => {
  assert.deepEqual(sprawdzDefinicje(DOD, DEF), []);
  assert.equal(DOD.warunki.length, 12);
  assert.deepEqual(GRUPY.map((g) => DOD.warunki.filter((w) => w.grupa === g).length), [2, 8, 2]);
  for (const w of DOD.warunki) assert.ok(TYPY[w.typ], `typ ${w.typ}`);
});
test('definicja: kazdy workflow z repozytorium ma swoja definicje', () => {
  for (const n of ['proba-bramek', 'proba-swiezosci']) { const d = JSON.parse(readFileSync(path.join(root, 'workflows', `${n}.json`), 'utf8')); assert.equal(d.definicja_ukonczenia, n); assert.deepEqual(sprawdzDefinicje(czytajDefinicje(n, 'java-spring'), d), []); }
});
test('definicja: nieznany typ, powtorzony warunek, stan spoza workflow i pusta lista sa problemami', () => {
  const d = (w) => ({ workflow: 'zadanie', warunki: w });
  const dobry = { id: 'a', grupa: 'raporty', typ: 'dowody', opis: 'opis warunku testowego', napraw: 'co zrobic w razie braku' };
  assert.equal(sprawdzDefinicje(d([dobry]), DEF).length, 0);
  assert.match(sprawdzDefinicje(d([{ ...dobry, typ: 'magia' }]), DEF).join(';'), /nieznany typ magia/);
  assert.match(sprawdzDefinicje(d([dobry, dobry]), DEF).join(';'), /powtorzony/);
  assert.match(sprawdzDefinicje(d([{ ...dobry, typ: 'bramki', stan: 'nie-ma' }]), DEF).join(';'), /stan nie-ma nie istnieje/);
  assert.match(sprawdzDefinicje(d([{ ...dobry, grupa: 'inne' }]), DEF).join(';'), /nieznana grupa/);
  assert.deepEqual(sprawdzDefinicje(d([]), DEF), ['definicja bez warunkow']);
  assert.match(sprawdzDefinicje({ workflow: 'inny', warunki: [dobry] }, DEF).join(';'), /jest dla workflow inny/);
});
test('definicja: profil moze tylko dopisac warunek; proba zdjecia albo zmiany warunku fabryki jest problemem', () => {
  const baza = JSON.parse(readFileSync(path.join(root, 'dod', 'zadanie.json'), 'utf8'));
  const nowy = { id: 'profil-extra', grupa: 'raporty', typ: 'dowody', opis: 'dodatkowy warunek profilu', napraw: 'uruchom sprawdzenie profilu' };
  assert.deepEqual(sprawdzDefinicje({ ...baza, profile: { angular: { dodaj: [nowy] } } }, DEF), []);
  assert.match(sprawdzDefinicje({ ...baza, profile: { angular: { usun: ['raport-bramki'] } } }, DEF).join(';'), /dozwolone tylko "dodaj"/);
  assert.match(sprawdzDefinicje({ ...baza, profile: { angular: { dodaj: [{ ...nowy, id: 'raport-bramki' }] } } }, DEF).join(';'), /nalezy do fabryki/);
});

test('ocena: komplet faktow daje 12 z 12 i werdykt GOTOWE z kodem 0', () => {
  const oc = ocen(DOD, pelne());
  assert.deepEqual(oc.warunki.filter((w) => w.wynik !== 'SPELNIONY').map((w) => `${w.id}: ${w.dowod}`), []);
  assert.equal(oc.spelnione, 12); assert.equal(oc.gotowe, true);
  assert.deepEqual(werdykt(oc), { wynik: 'GOTOWE', kod: 0, powod: null });
});
test('ocena: jedna otwarta sprawa wystarcza, zeby zadanie bylo NIEUKONCZONE (kod 6), choc wszystkie stany sa przyjete', () => {
  const F = pelne(); F.blokery.sprawy.push(sprawa('C1', 'OTWARTA', 'Pytanie do kierownika'));
  const oc = ocen(DOD, F); const w = werdykt(oc);
  assert.equal(oc.spelnione, 11); assert.deepEqual(oc.braki, ['blokery-zamkniete']);
  assert.equal(w.wynik, 'NIEUKONCZONE'); assert.equal(w.kod, KOD_NIEUKONCZONE); assert.equal(KOD_NIEUKONCZONE, 6); assert.match(w.powod, /11\/12; braki: blokery-zamkniete/);
  assert.match(oc.warunki.find((x) => x.id === 'blokery-zamkniete').napraw, /--zamknij/);
});
test('blokery: zalozenie bez rejestru to BRAK_DANYCH, zalozenie bez sprawy i sprawa odrzucona to NIESPELNIONY', () => {
  const a = pelne(); a.blokery = { jest: false, sprawy: [], problemy: [] };
  assert.equal(wynik(a, 'blokery-zamkniete').wynik, 'BRAK_DANYCH');
  const b = pelne(); b.cp.stany.analiza.raport.zalozenia.push('Drugie zalozenie.');
  assert.match(wynik(b, 'blokery-zamkniete').dowod, /1 z 2 zalozen analityka nie ma sprawy/);
  const c = pelne(); c.blokery.sprawy[0] = sprawa('Z1', 'ODRZUCONA', 'Prog jest liczba calkowita.');
  const wc = wynik(c, 'blokery-zamkniete'); assert.equal(wc.wynik, 'NIESPELNIONY'); assert.match(wc.napraw, /--wymaganie/);
  const d = pelne(); d.cp.stany.analiza.raport.zalozenia = []; d.blokery = { jest: false, sprawy: [], problemy: [] };
  assert.equal(wynik(d, 'blokery-zamkniete').wynik, 'SPELNIONY'); // brak zalozen i brak spraw: nie ma czego zamykac
  const e = pelne(); e.blokery.problemy = ['linia 2: nie jest poprawnym JSON-em'];
  assert.match(wynik(e, 'blokery-zamkniete').dowod, /uszkodzony/);
});
test('kryteria: ocena z czytania kodu, brak rekordu i macierz audytu z NIE nie przechodza', () => {
  const a = pelne(); a.walidacja.wiersze[1] = { co: 'kryterium 2 (ocena)', rekord: '-', status: 'OCENA', uwaga: 'bez uruchomienia' };
  assert.match(wynik(a, 'kryteria-z-testem').dowod, /1 z 3 kryteriow oceniono z czytania kodu, bez testu: 2/);
  const b = pelne(); b.walidacja.wiersze.pop();
  assert.match(wynik(b, 'kryteria-z-testem').dowod, /test z rekordem ma 2 z 3/);
  const c = pelne(); c.protokol.kryteria[2].spelnione = 'NIE';
  assert.match(wynik(c, 'kryteria-z-testem').dowod, /macierz master review: 2 TAK z 3/);
  const d = pelne(); d.walidacja = null;
  assert.equal(wynik(d, 'kryteria-z-testem').wynik, 'BRAK_DANYCH');
  const e = pelne(); e.walidacja.wiersze[0] = { co: 'kryterium 1 (polecenie)', rekord: 'D-0009', status: 'POTWIERDZONE', uwaga: 'mvnw test' };
  assert.equal(wynik(e, 'kryteria-z-testem').wynik, 'SPELNIONY'); // polecenie z rekordem liczy sie jak test
});
test('kryteria: tester musi rozliczyc tyle kryteriow, ile podala analiza', () => {
  const a = pelne(); a.cp.stany.testy.raport.kryteria_pass = 2;
  assert.match(wynik(a, 'kryteria-policzone').dowod, /analiza: 3 kryteriow, tester potwierdzil 2/);
  const b = pelne(); b.cp.stany.testy.raport.kryteria_fail = 1;
  assert.equal(wynik(b, 'kryteria-policzone').wynik, 'NIESPELNIONY');
});
test('raporty: brak pola zalozenia, niepelny self-review, testy bez rekordu i stan niezakonczony', () => {
  const a = pelne(); delete a.cp.stany.analiza.raport.zalozenia;
  assert.match(wynik(a, 'raport-analiza').dowod, /brak pola zalozenia/);
  const a2 = pelne(); a2.cp.stany.analiza.raport.zalozenia = []; a2.blokery.sprawy = [];
  assert.equal(wynik(a2, 'raport-analiza').wynik, 'SPELNIONY'); // pusta lista zalozen jest dozwolona, brak pola nie
  const b = pelne(); b.cp.stany.analiza.raport.self_review.pop();
  assert.match(wynik(b, 'raport-analiza').dowod, /self-review: brak punktu a2/);
  const c = pelne(); c.cp.stany.implementacja.raport.testy.dowod = '';
  assert.match(wynik(c, 'raport-implementacja').dowod, /testy bez numeru rekordu/);
  const d = pelne(); d.cp.stany.testy.status = 'nieudany';
  assert.equal(wynik(d, 'raport-testy').wynik, 'NIESPELNIONY');
  const e = pelne(); delete e.cp.stany.testy;
  assert.equal(wynik(e, 'raport-testy').wynik, 'BRAK_DANYCH');
});
test('bramki: bramka pominieta nie jest zaliczona, a brak bramki profilu to brak', () => {
  const a = pelne(); a.cp.stany.bramki.bramki.bramki[2].status = 'POMINIETA';
  const wa = wynik(a, 'raport-bramki'); assert.equal(wa.wynik, 'NIESPELNIONY'); assert.match(wa.dowod, /zakres POMINIETA .*nie jest bramka zaliczona/);
  const b = pelne(); b.cp.stany.bramki.bramki.bramki.pop();
  assert.match(wynik(b, 'raport-bramki').dowod, /brak bramek profilu java-spring: zakres/);
});
test('review: uwaga odrzucona przez czlowieka wymaga decyzji z powodem', () => {
  const a = pelne(); a.cp.stany.review.review.uwagi = [{ id: 'U1', status: 'ODRZUCONA_PRZEZ_CZLOWIEKA' }];
  assert.match(wynik(a, 'raport-review').dowod, /bez zapisanego powodu: U1/);
  a.cp.decyzje = [{ co: 'rozstrzygnij', uwaga: 'U1', decyzja: 'odrzucona', powod: 'uwaga dotyczy kodu spoza zakresu zadania', kiedy: 'x' }];
  assert.equal(wynik(a, 'raport-review').wynik, 'SPELNIONY');
  const b = pelne(); b.cp.stany.review.review.werdykt = 'DO_POPRAWY';
  assert.equal(wynik(b, 'raport-review').wynik, 'NIESPELNIONY');
});
test('master review: brak protokolu, inna wersja i niezmierzony wysilek', () => {
  const a = pelne(); a.protokol = null; assert.equal(wynik(a, 'raport-master').wynik, 'BRAK_DANYCH');
  const b = pelne(); b.protokol.hash_drzewa = 'h2'; assert.match(wynik(b, 'raport-master').dowod, /protokol dotyczy wersji h2, checkpoint h1/);
  const c = pelne(); c.protokol.model.effort_sprawdzony = false; assert.match(wynik(c, 'raport-master').dowod, /wysilek audytu/);
});
test('dowody i wersja: niewazny rekord, rozne wersje sprawdzen i inny kod na dysku', () => {
  const a = pelne(); a.walidacja.status = 'NIEWAZNE'; a.walidacja.problemy = [{ kod: 'INNY_KOD', opis: 'dowody dotycza innego drzewa' }]; a.walidacja.liczniki.niewazne = 4;
  assert.match(wynik(a, 'dowody-wazne').dowod, /NIEWAZNE .* INNY_KOD/);
  const b = pelne(); b.cp.stany.review.review.hash_drzewa = 'h9';
  assert.match(wynik(b, 'jedna-wersja').dowod, /roznych wersji/);
  const c = pelne(); c.drzewo = 'drzewo2';
  assert.match(wynik(c, 'jedna-wersja').dowod, /sprawdzono drzewo drzewo1, na dysku lezy drzewo2/);
  const d = pelne(); delete d.cp.stany.master.master.hash_drzewa;
  assert.equal(wynik(d, 'jedna-wersja').wynik, 'BRAK_DANYCH');
});
test('decyzje: zgoda bez pliku, odblokowanie bez powodu i zamkniecie sprawy bez powodu', () => {
  const a = pelne(); a.zgody = new Set(); assert.match(wynik(a, 'decyzje-zapisane').dowod, /nie ma pliku zgody/);
  const b = pelne(); b.cp.decyzje = [{ co: 'odblokuj', stan: 'testy', powod: 'ok', kiedy: 'x' }]; assert.match(wynik(b, 'decyzje-zapisane').dowod, /decyzja odblokuj \(testy\) bez powodu/);
  const c = pelne(); c.blokery.sprawy[0].decyzja.powod = 'tak'; assert.match(wynik(c, 'decyzje-zapisane').dowod, /sprawa Z1: decyzja bez powodu/);
  const d = pelne(); delete d.cp.stany.implementacja.zgoda; assert.match(wynik(d, 'decyzje-zapisane').dowod, /brak zapisu zgody czlowieka/);
});
test('ocena: brak danych liczy sie jak niespelnienie, a blad w ocenie warunku nie przepuszcza zadania', () => {
  const F = pelne(); F.walidacja = null;
  const oc = ocen(DOD, F); assert.equal(oc.gotowe, false); assert.ok(oc.warunki.some((w) => w.wynik === 'BRAK_DANYCH'));
  const zepsute = ocen(DOD, { ...pelne(), blokery: null }); // typ rzuca wyjatek
  assert.equal(zepsute.gotowe, false); assert.match(zepsute.warunki.find((w) => w.id === 'blokery-zamkniete').dowod, /blad oceny/);
});
test('ocena: w checkpoincie zostaja liczby i braki, bez flagi gotowe; wydruk ma sekcje "co zrobic" tylko przy brakach', () => {
  const dobra = ocen(DOD, pelne()); const s = streszczenie(dobra, '2026-12-25T12:00:00Z');
  assert.deepEqual(Object.keys(s).sort(), ['braki', 'definicja', 'kiedy', 'spelnione', 'wszystkie']);
  assert.equal(liniaStanu('TST-1', dobra), 'DEFINICJA UKONCZENIA TST-1: SPELNIONA (12/12)');
  assert.ok(!linie(dobra, 'TST-1', 'projekt').some((l) => l.includes('co zrobic')));
  const F = pelne(); F.blokery.sprawy.push(sprawa('C1', 'OTWARTA', 'Pytanie'));
  const zla = ocen(DOD, F); const L = linie(zla, 'TST-1', 'projekt');
  assert.equal(liniaStanu('TST-1', zla), 'DEFINICJA UKONCZENIA TST-1: NIESPELNIONA (11/12)');
  assert.ok(L.some((l) => l.includes('co zrobic'))); assert.ok(L.some((l) => l.includes('asf.mjs blokery TST-1')));
  assert.equal(linie(zla, 'TST-1', 'projekt', { tylko: 'kryteria' }).filter((l) => /^ {2}(kryteria|raporty|blokery) /.test(l)).length, 2);
  const md = protokolMd(zla, F, { projekt: 'projekt', kiedy: '2026-12-25T12:00:00Z' });
  assert.match(md, /Wynik: NIEUKONCZONE · 11 z 12 warunkow/); assert.match(md, /sprawa C1 .*\n {2}- OTWARTA/); assert.match(md, /## Co zrobic/);
});

// ---------- rejestr blokerow ----------
const tmp = () => mkdtempSync(path.join(os.tmpdir(), 'asf-blokery-'));
const CZLOWIEK = {}; // srodowisko bez znakow sesji agenta
test('rejestr: plik jest tylko dopisywany, numery rosna w obrebie zrodla, a ta sama tresc nie otwiera drugiej sprawy', () => {
  const kat = tmp(); try {
    const plik = plikBlokerow(kat, 'TST-1');
    assert.deepEqual(otworz(plik, { rodzaj: 'zalozenie', zrodlo: 'analiza:analiza', tresc: 'Prog  jest liczba.' }), { id: 'Z1', nowa: true });
    assert.deepEqual(otworz(plik, { rodzaj: 'zalozenie', zrodlo: 'analiza:analiza', tresc: 'Prog jest liczba.' }), { id: 'Z1', nowa: false });
    assert.equal(otworz(plik, { rodzaj: 'zalozenie', zrodlo: 'analiza:analiza', tresc: 'Inne.' }).id, 'Z2');
    assert.equal(otworz(plik, { rodzaj: 'czlowiek', zrodlo: 'czlowiek', tresc: 'Pytanie' }).id, 'C1');
    assert.equal(otworz(plik, { rodzaj: 'rola', zrodlo: 'rola:developer', tresc: 'brak dostepu do bazy' }).id, 'R1');
    assert.equal(czytajZdarzenia(plik).length, 4);
    assert.equal(zdecyduj(plik, 'Z1', 'zamkniety', 'potwierdzone przez kierownika', { env: CZLOWIEK }).ok, true);
    assert.equal(czytajZdarzenia(plik).length, 5); // decyzja jest nowym wpisem, stary zostaje
    const st = stanBlokerow(czytajZdarzenia(plik));
    assert.deepEqual(st.sprawy.map((s) => `${s.id} ${s.stan}`), ['Z1 ZAMKNIETA', 'Z2 OTWARTA', 'C1 OTWARTA', 'R1 OTWARTA']);
    assert.deepEqual(otwarte(st).map((s) => s.id), ['Z2', 'C1', 'R1']);
    assert.throws(() => otworz(plik, { rodzaj: 'inny', zrodlo: 'x', tresc: 'y' }), /nieznany rodzaj/);
    assert.throws(() => otworz(plik, { rodzaj: 'czlowiek', zrodlo: 'x', tresc: '  ' }), /bez tresci/);
  } finally { rmSync(kat, { recursive: true, force: true }); }
});
test('rejestr: sprawe zamyka czlowiek z powodem; sesja agenta, brak powodu, nieznana i zamknieta sprawa to odmowa bez zmiany pliku', () => {
  const kat = tmp(); try {
    const plik = plikBlokerow(kat, 'TST-1'); otworz(plik, { rodzaj: 'czlowiek', zrodlo: 'czlowiek', tresc: 'Pytanie' });
    const przed = readFileSync(plik, 'utf8');
    assert.match(zdecyduj(plik, 'C1', 'zamkniety', 'powod wystarczajaco dlugi', { env: { CLAUDECODE: '1' } }).powod_odmowy, /sesji agenta: CLAUDECODE=1/);
    assert.match(zdecyduj(plik, 'C1', 'zamkniety', 'powod wystarczajaco dlugi', { env: { ASF_RUNTIME: 'x' } }).powod_odmowy, /sesja uruchomiona przez fabryke/);
    assert.match(zdecyduj(plik, 'C1', 'zamkniety', 'ok', { env: CZLOWIEK }).powod_odmowy, /wymaga powodu/);
    assert.match(zdecyduj(plik, 'C9', 'zamkniety', 'powod wystarczajaco dlugi', { env: CZLOWIEK }).powod_odmowy, /nie ma sprawy C9/);
    assert.match(zdecyduj(plik, 'C1', 'usuniety', 'powod wystarczajaco dlugi', { env: CZLOWIEK }).powod_odmowy, /nieznana decyzja/);
    assert.equal(readFileSync(plik, 'utf8'), przed);
    assert.equal(wSesjiAgenta({}), null);
    // odrzucenie blokuje dalej; po zmianie wymagania czlowiek moze sprawe zamknac; zamknietej nie zamyka sie drugi raz
    assert.equal(zdecyduj(plik, 'C1', 'odrzucony', 'kierownik chce inaczej niz zalozono', { env: CZLOWIEK }).ok, true);
    assert.deepEqual(otwarte(stanBlokerow(czytajZdarzenia(plik))).map((s) => `${s.id} ${s.stan}`), ['C1 ODRZUCONA']);
    assert.equal(zdecyduj(plik, 'C1', 'zamkniety', 'wymaganie zmienione, zalozenie nieaktualne', { env: CZLOWIEK }).ok, true);
    assert.match(zdecyduj(plik, 'C1', 'zamkniety', 'jeszcze raz to samo zamkniecie', { env: CZLOWIEK }).powod_odmowy, /juz zamknieta/);
  } finally { rmSync(kat, { recursive: true, force: true }); }
});
test('rejestr: zepsuta linia, decyzja bez sprawy i decyzja bez powodu sa zglaszane, a nie przemilczane', () => {
  const kat = tmp(); try {
    const plik = path.join(kat, 'x.jsonl');
    writeFileSync(plik, ['{"zdarzenie":"otwarty","id":"Z1","zrodlo":"analiza:analiza","tresc":"A"}', 'to nie jest json', '{"zdarzenie":"zamkniety","id":"Z7","powod":"powod wystarczajaco dlugi"}', '{"zdarzenie":"zamkniety","id":"Z1","powod":"ok"}', '{"zdarzenie":"skasowany","id":"Z1"}'].join('\n') + '\n');
    const st = stanBlokerow(czytajZdarzenia(plik));
    assert.equal(st.problemy.length, 4);
    assert.match(st.problemy.join(';'), /linia 2: nie jest poprawnym JSON-em;Z7: decyzja dla sprawy, ktorej nikt nie otworzyl;Z1: decyzja bez powodu;nieznane zdarzenie/);
    assert.deepEqual(czytajZdarzenia(path.join(kat, 'nie-ma.jsonl')), []); assert.ok(existsSync(plik));
  } finally { rmSync(kat, { recursive: true, force: true }); }
});
test('raport roli: liczy sie tresc linii BLOKADY:, a slowo "brak" nie otwiera sprawy', () => {
  assert.equal(blokadaZRaportu('STATUS: OK\nBLOKADY: brak\nDOWODY: x'), null);
  assert.equal(blokadaZRaportu('BLOKADY: Brak.'), null);
  assert.equal(blokadaZRaportu('**BLOKADY:** nie ma'), null);
  assert.equal(blokadaZRaportu('BLOKADY: -'), null);
  assert.equal(blokadaZRaportu('raport bez tej linii'), null);
  assert.equal(blokadaZRaportu(null), null);
  assert.equal(blokadaZRaportu('STATUS: OK\nBLOKADY: nie wiem, czy prog 0 jest dozwolony; przyjalem, ze tak\nDOWODY: x'), 'nie wiem, czy prog 0 jest dozwolony; przyjalem, ze tak');
  assert.equal(blokadaZRaportu('- BLOKADY: brak dostepu do bazy testowej'), 'brak dostepu do bazy testowej');
  assert.equal(blokadaZRaportu('W tekscie pada slowo BLOKADY: ale nie na poczatku linii'), null);
});
