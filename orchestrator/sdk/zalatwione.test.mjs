// Reguly ruchu "--zalatwione" po eskalacji petli poprawek (E030, ADR 0030). Bez modelu i bez Agent SDK: node --test sdk/zalatwione.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { zdejmijZalatwione, nazwaPozycji, decyzja, raportEskalacji } from './petla.mjs';

const DEF = { petla_poprawek: { od: 'poprawka', wyzwalacze: ['dowod-naprawy', 'bramki', 'review', 'master'], maks_rund: 2, budzet_usd: 6 }, stany: [{ id: 'poprawka', schemat: 'poprawka' }, { id: 'bramki', typ: 'bramki' }, { id: 'master', typ: 'master-review' }] };
const P1 = { z: 'master:punkt-testy-jednostkowe', plik: null, linia: null, kryterium: null, tytul: 'kryterium 8 nie ma testu', test: null };
const P2 = { z: 'review:U2', plik: 'src/main/java/A.java', linia: 7, kryterium: 2, tytul: 'suma liczona na double', test: null };
const cp = (otwarte) => ({ zadanie: 'ZAD-1', petla: { maks_rund: 2, dozwolone: 2, budzet_usd: 6, runda: 1, koszt: 0.5, wynik: 'ESKALACJA',
  rundy: [{ nr: 1, wynik: 'NIEUDANA', lista: [{ id: 'P1', ...P1 }, { id: 'P2', ...P2 }], dowod_naprawy: [], wyzwalacz: { stan: 'master', werdykt: 'POPRAWKI' } }], odblokowania: [],
  eskalacja: { rodzaj: 'nie-dla-developera', powod: 'pozycja P1 sporna', stan: 'poprawka', runda: 1, otwarte, do_czlowieka: ['pozycja P1 sporna: brakuje testu, a testy pisze czlowiek'] } }, stany: {} });

test('pozycja ma te sama nazwe co w raporcie eskalacji: numer z ostatniej rundy', () => {
  const c = cp([P1, P2]);
  assert.equal(nazwaPozycji(c, P1), 'P1'); assert.equal(nazwaPozycji(c, P2), 'P2');
  assert.match(raportEskalacji(c), /\*\*P1\*\* \(master:punkt-testy-jednostkowe\)/);
});

test('pozycja spoza ostatniej rundy nazywa sie swoim zrodlem', () => {
  assert.equal(nazwaPozycji(cp([]), { z: 'bramka:styl' }), 'bramka:styl');
});

test('czlowiek zdejmuje zalatwiona pozycje, reszta zostaje dla developera', () => {
  const c = cp([P1, P2]); const z = zdejmijZalatwione(c, c.petla.eskalacja.otwarte, ['P1']);
  assert.deepEqual(z.zdjete, ['P1']); assert.deepEqual(z.nieznane, []); assert.deepEqual(z.lista.map((x) => x.z), ['review:U2']);
});

test('nieznana nazwa pozycji jest zgloszona i niczego nie zdejmuje', () => {
  const c = cp([P1]); const z = zdejmijZalatwione(c, c.petla.eskalacja.otwarte, ['P7']);
  assert.deepEqual(z.nieznane, ['P7']); assert.deepEqual(z.zdjete, []); assert.equal(z.lista.length, 1);
});

test('bez flagi lista zostaje w calosci', () => {
  const c = cp([P1, P2]); assert.equal(zdejmijZalatwione(c, c.petla.eskalacja.otwarte, []).lista.length, 2);
});

test('po zdjeciu wszystkich pozycji petla nie otwiera rundy: decyzja BRAK, sprawdzenia ida od bramek', () => {
  const c = cp([P1]); c.petla.dozwolone = 4; const z = zdejmijZalatwione(c, c.petla.eskalacja.otwarte, ['P1']);
  const d = decyzja(DEF, c, 'poprawka', { lista: z.lista, doCzlowieka: [] });
  assert.equal(d.ruch, 'BRAK'); assert.equal(d.lista.length, 0);
});

test('pozycja, ktora zostala, otwiera runde dla developera', () => {
  const c = cp([P1, P2]); c.petla.dozwolone = 4; const z = zdejmijZalatwione(c, c.petla.eskalacja.otwarte, ['P1']);
  const d = decyzja(DEF, c, 'poprawka', { lista: z.lista, doCzlowieka: [] });
  assert.equal(d.ruch, 'RUNDA'); assert.deepEqual(d.lista.map((x) => x.z), ['review:U2']);
});

test('raport eskalacji podpowiada ruch --zalatwione', () => {
  assert.match(raportEskalacji(cp([P1]), { cel: 'ZAD-1' }), /resume ZAD-1 --odblokuj --zalatwione P1 --powod/);
});
