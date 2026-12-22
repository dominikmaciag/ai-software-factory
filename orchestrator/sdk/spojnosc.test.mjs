// node --test sdk/spojnosc.test.mjs   (E022): czytniki, porownanie i statusy bez modelu i bez sondy
import test from 'node:test';
import assert from 'node:assert/strict';
import { CZYTNIKI, celUwagi, nazwaPola, niewyjasnione, porownaj, sprawdzTrase, sprawdzWszystkie, statusZPrzebiegu, werdykt } from './spojnosc.mjs';

const V1 = { plik: 'V1__z.sql', tekst: 'CREATE TABLE zwroty (\n\tid BIGINT PRIMARY KEY,\n\tnumer_zamowienia VARCHAR(30) NOT NULL,\n\tkwota NUMERIC(12, 2) NOT NULL,\n\tpowod VARCHAR(50)\n);\n' };
const trasa = { przyklad: { kwota: 149.99, powod: 'x' }, cel: ['baza', 'zamowienia'], przystanki: ['formularz', 'api', 'baza', 'zdarzenie', 'zamowienia'].map((id) => ({ id, czytnik: 'java-record' })), polaczenia: [{ z: 'formularz', do: 'api', sprawdz: ['nazwa', 'typ'] }, { z: 'formularz', do: 'baza', sprawdz: ['nazwa', 'typ', 'dlugosc'] }] };
const pole = (p, typ, dlugosc = null) => ({ pole: p, typ, dlugosc, plik: 'A', linia: 1 });

test('czytnik TypeScript: typ, limit ze stalej i numer linii', () => {
  const k = CZYTNIKI['ts-interface']('export interface Z {\n  kwota: number;\n  powod: string;\n}\nexport const MAKS = 200;\n', { nazwa: 'Z', plik: 'm.ts', limity: "powod: new FormControl('', [Validators.maxLength(MAKS)])," });
  assert.deepEqual(k.map((x) => [x.pole, x.typ, x.dlugosc, x.linia]), [['kwota', 'number', null, 2], ['powod', 'string', 200, 3]]);
});
test('czytnik rekordu Java', () => assert.deepEqual(CZYTNIKI['java-record']('package a;\n\npublic record Z(String numer, BigDecimal kwota) {\n}\n', { nazwa: 'Z', plik: 'Z.java' }).map((x) => [x.pole, x.typ, x.linia]), [['numer', 'String', 3], ['kwota', 'BigDecimal', 3]]));
test('migracje: liczy sie stan po ostatniej', () => {
  const stan = (p) => CZYTNIKI['sql-migracje'](p, { nazwa: 'zwroty', pomin: ['id'] }).find((x) => x.pole === 'powod');
  assert.deepEqual([stan([V1]).dlugosc, stan([V1]).linia], [50, 5]);
  const po = stan([V1, { plik: 'V2__p.sql', tekst: 'ALTER TABLE zwroty ALTER COLUMN powod VARCHAR(200);\n' }]); assert.deepEqual([po.dlugosc, po.plik], [200, 'V2__p.sql']);
});
test('program: nazwa i dlugosc tak, styl zapisu nazwy i jednostka nie', () => {
  assert.equal(nazwaPola('numerZamowienia'), nazwaPola('numer_zamowienia'));
  const u = porownaj(trasa, { formularz: [pole('kwota', 'number'), pole('powod', 'string', 200)], api: [pole('kwota', 'BigDecimal'), pole('powodZwrotu', 'String')], baza: [pole('kwota', 'NUMERIC(12, 2)'), pole('powod', 'VARCHAR(50)', 50)] });
  assert.deepEqual(u.map((x) => [x.rodzaj, x.pole]), [['nazwa', 'powod'], ['dlugosc', 'powod']]);
  assert.deepEqual(porownaj({ ...trasa, polaczenia: [{ z: 'a', do: 'b', sprawdz: ['nazwa', 'typ'] }] }, { a: [pole('kwota', 'long')], b: [pole('kwota', 'BigDecimal')] }), []);
});
test('dlugosc: brak limitu u nadawcy to tez niezgodnosc', () => {
  const t = { ...trasa, polaczenia: [{ z: 'a', do: 'b', sprawdz: ['dlugosc'] }] }; const u = porownaj(t, { a: [pole('numer', 'string')], b: [pole('numer', 'VARCHAR(30)', 30)] });
  assert.deepEqual(u.map((x) => [x.rodzaj, x.dlugosc]), [['dlugosc', 31]]); assert.deepEqual(porownaj(t, { a: [pole('numer', 'string', 30)], b: [pole('numer', 'VARCHAR(30)', 30)] }), []);
});
test('status bierze sie z przebiegu', () => {
  const we = { kwota: 149.99, powod: 'x' }; const ok = { wejscie: we, api: { status: 201 }, baza: we, zamowienia: we };
  assert.equal(celUwagi(trasa, { do: 'api' }), 'baza'); assert.equal(celUwagi(trasa, { do: 'zdarzenie' }), 'zamowienia');
  assert.equal(statusZPrzebiegu(trasa, { pole: 'kwota', do: 'zamowienia' }, ok).status, 'OBALONA');
  assert.equal(statusZPrzebiegu(trasa, { pole: 'kwota', do: 'zamowienia' }, { ...ok, zamowienia: { ...we, kwota: 14999 } }).status, 'POTWIERDZONA');
  assert.equal(statusZPrzebiegu(trasa, { pole: 'powod', do: 'baza', rodzaj: 'dlugosc' }, { ...ok, baza: { ...we, powod: null } }).status, 'ZASLONIETA');
  assert.equal(statusZPrzebiegu(trasa, { pole: 'powod', do: 'baza', rodzaj: 'dlugosc' }, { wejscie: we, api: { status: 500 } }).status, 'POTWIERDZONA');
  assert.equal(statusZPrzebiegu(trasa, { pole: 'kwota', do: 'baza' }, { awaria: 'x' }).status, 'DO_CZLOWIEKA');
  assert.equal(statusZPrzebiegu(trasa, { pole: 'waluta', do: 'baza' }, ok).status, 'DO_CZLOWIEKA');
});
test('werdykt: roznica, ktorej nikt nie wskazal, tez zatrzymuje', () => {
  const we = { kwota: 149.99, powod: 'x' }; const s = { wejscie: we, api: { status: 201 }, baza: we, zamowienia: { ...we, kwota: 14999 } };
  assert.equal(niewyjasnione(trasa, s, []).length, 1); assert.equal(niewyjasnione(trasa, s, [{ pole: 'kwota', status: 'POTWIERDZONA' }]).length, 0);
  assert.equal(werdykt(niewyjasnione(trasa, s, [])), 'POPRAWKI'); assert.equal(werdykt([{ status: 'ZASLONIETA' }]), 'DO_CZLOWIEKA'); assert.equal(werdykt([{ status: 'OBALONA' }]), 'OK');
});
test('definicje tras', () => { assert.deepEqual(sprawdzWszystkie().problemy, []); assert.match(sprawdzTrase({ ...trasa, cel: ['nie-ma'] }).join(), /cel/); });
