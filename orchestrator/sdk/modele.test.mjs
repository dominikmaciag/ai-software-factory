// node --test sdk/modele.test.mjs   (E023): klasa ryzyka, dobor, kontrola po sesji i sprawdzenie tabeli, bez modelu
import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, mkdtempSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { czytajTabele, dobierz, klasaRyzyka, kontrola, modeleZKart, obsluga, pary, podniesKlase, przedStartem, sprawdzone, sprawdzTabele, zgodnyModel } from './modele.mjs';

const def = czytajTabele();
test('alias pasuje do pelnej nazwy modelu, ale nie do innej rodziny', () => {
  assert.ok(zgodnyModel('haiku', 'claude-haiku-5-5')); assert.ok(zgodnyModel('opus', 'claude-opus-5-5[1m]')); assert.ok(!zgodnyModel('opus', 'claude-sonnet-5-5')); assert.ok(zgodnyModel('claude-opus-5-5', 'claude-opus-5-5-20261101')); assert.ok(!zgodnyModel('haiku', null));
});
test('klasa ryzyka: numer zadania nie jest trescia', () => {
  assert.equal(klasaRyzyka(def, 'ZWROTYB-3: Popraw literowke w komunikacie bledu').klasa, 'niskie');
  assert.equal(klasaRyzyka(def, 'ZWROTYB-2: Zwrot nie moze byc wiekszy niz 10000 zl').klasa, 'wysokie');
  assert.equal(klasaRyzyka(def, 'ZWROTYB-4: Dodaj endpoint z liczba zgloszen').klasa, 'srednie');
  assert.equal(klasaRyzyka(def, 'Popraw literowke w opisie kwoty').klasa, 'wysokie'); // wyzsza klasa wygrywa
});
test('lista plikow z analizy moze klase tylko podniesc', () => {
  const niska = klasaRyzyka(def, 'Popraw komentarz'); const po = podniesKlase(def, niska, 'Popraw komentarz', ['src/main/resources/db/migration/V3__x.sql']);
  assert.deepEqual([po.klasa, po.podniesiona_z], ['wysokie', 'niskie']); const wys = klasaRyzyka(def, 'Zmien kwote'); assert.equal(podniesKlase(def, wys, 'Zmien kwote', ['README.md']), wys);
});
test('dobor: wiersz z tabeli albo blad', () => { assert.deepEqual([dobierz(def, 'developer', 'wysokie').model, dobierz(def, 'developer', 'niskie').model], ['opus', 'sonnet']); assert.throws(() => dobierz(def, 'nikt', 'niskie'), /brak wiersza/); });
test('kontrola: inny model, obnizony wysilek i obcy model w rachunku zatrzymuja', () => {
  const z = { model: 'opus', effort: 'high' }; const i5 = { model: 'claude-opus-5-5' }; const ok = kontrola(def, z, i5, { modelUsage: { 'claude-opus-5-5': { costUSD: 0.4 } } }, ['high']); assert.ok(ok.zgodne && ok.effort_sprawdzony);
  assert.match(kontrola(def, z, { model: 'claude-sonnet-5-5' }, { modelUsage: {} }, ['high']).powody.join(), /ruszyla na claude-sonnet/);
  assert.match(kontrola(def, z, i5, { modelUsage: {} }, ['high', 'medium']).powody.join(), /pracowala na medium/);
  const bez = { ...def, modele_pomocnicze: [] }; const zTlem = (koszt) => ({ modelUsage: { 'claude-opus-5-5': { costUSD: 0.4 }, 'claude-haiku-5-5': { costUSD: koszt } } });
  assert.match(kontrola(bez, z, i5, zTlem(0.0001), ['high']).powody.join(), /haiku.*nikt nie zadal/); // model spoza tabeli zatrzymuje, nawet za ulamek centa
  const tlo = kontrola(def, z, i5, zTlem(0.0003), ['high']); assert.ok(tlo.zgodne); assert.deepEqual(tlo.w_tle, { 'claude-haiku-5-5': 0.0003 }); // nazwany model pomocniczy w limicie przechodzi i zostaje w rachunku
  assert.match(kontrola(def, z, i5, zTlem(0.0052), ['high']).powody.join(), /model pomocniczy claude-haiku-5-5 kosztowal 0.0052 USD, limit/); // ponad limit to juz praca, nie tlo
  assert.match(kontrola(def, z, i5, { modelUsage: { 'claude-sonnet-5-5': { costUSD: 0.0001 } } }, ['high']).powody.join(), /sonnet.*nikt nie zadal/);
  assert.equal(kontrola(def, z, i5, { modelUsage: {} }).effort_sprawdzony, false); // sesja bez tury nie poda wysilku: to nie rozbieznosc, ale i nie dowod
});
test('tabela: model zapasowy, zly wysilek i niezgodna karta roli sa bledem', () => {
  assert.deepEqual(sprawdzTabele(def, { role: ['analityk', 'developer', 'tester', 'reviewer'], karty: modeleZKart() }), []);
  const zla = structuredClone(def); zla.role.developer.wysokie.fallbackModel = 'sonnet'; zla.role.tester.niskie.effort = 'turbo'; zla.role.analityk.wysokie.model = 'sonnet';
  const p = sprawdzTabele(zla).join(' | '); assert.match(p, /zapasowy jest zabroniony/); assert.match(p, /nieznany wysilek turbo/);
  assert.match(sprawdzTabele(def, { karty: { analityk: 'haiku' } }).join(), /karta roli analityk ma wlasny model \(haiku\)/); // o modelu decyduje tylko tabela
  assert.match(sprawdzTabele(def, { role: ['architekt'] }).join(), /architekt\/niskie: brak wiersza/); assert.ok(pary(def).length >= 3);
});
test('obsluga: model spoza listy i poziom, ktorego model nie ma', () => {
  const lista = [{ value: 'opus', resolvedModel: 'claude-opus-5-5', supportsEffort: true, supportedEffortLevels: ['low', 'medium', 'high', 'xhigh', 'max'] }, { value: 'claude-opus-4-6', supportsEffort: true, supportedEffortLevels: ['low', 'medium', 'high', 'max'] }, { value: 'claude-haiku-4-5-20251001' }];
  assert.ok(obsluga(lista, { model: 'opus', effort: 'xhigh' }).ok); assert.match(obsluga(lista, { model: 'claude-opus-4-6', effort: 'xhigh' }).powod, /nie ma poziomu xhigh/);
  assert.match(obsluga(lista, { model: 'claude-haiku-4-5-20251001', effort: 'low' }).powod, /nie obsluguje poziomow/); assert.match(obsluga(lista, { model: 'gpt', effort: 'low' }).powod, /nie ma na liscie/);
});
test('silnik bierze tylko pary sprawdzone prawdziwa sesja', () => {
  const plik = path.join(mkdtempSync(path.join(os.tmpdir(), 'asf-modele-')), 's.json'); const p = { model: 'opus', effort: 'high' };
  assert.match(sprawdzone(p, plik), /nie byla sprawdzana/);
  writeFileSync(plik, JSON.stringify({ wyniki: [{ zadany: 'opus', effort_zadany: 'high', ok: true }, { zadany: 'haiku', effort_zadany: 'low', ok: false, powody: ['zadany wysilek low, sesja pracowala na medium'] }] }));
  assert.equal(sprawdzone(p, plik), null); assert.match(sprawdzone({ model: 'haiku', effort: 'low' }, plik), /nie przeszla sprawdzenia/); assert.match(sprawdzone({ model: 'sonnet', effort: 'medium' }, plik), /nie byla sprawdzana/);
  const braki = przedStartem(def, 'wysokie', ['analityk', 'developer'], plik); assert.equal(braki.length, 1); assert.match(braki[0], /^analityk: para/);
});
