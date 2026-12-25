// odbior.test.mjs - reguly odbioru wymagania i bramki poziomu 2 bez modelu (E030, ADR 0030). Uruchomienie: node --test sdk/odbior.test.mjs
// Fakty sa budowane w kodzie testu; kazdy test psuje jedna rzecz w komplecie, ktory przechodzi. Test nie czyta projektow ani runtime.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ocenOdbior, werdykt, linie, raportMd, testyKryterium, ocenBramke2, linieBramki2, sprawdz, WARUNKI, BRAMKA2, KOD_NIEODEBRANE } from './odbior.mjs';

const KRYTERIA = ['Lista zwrotow zamowienia w kolejnosci zgloszenia', 'Suma liczona dziesietnie', 'Kwoty z dwoma miejscami', 'Pusta historia to zero', 'Pusty i za dlugi numer odrzucony', 'Zamowienia sie nie mieszaja'];
const testyWymagania = (klasa, rekord) => KRYTERIA.map((_, i) => ({ status: 'PASS', klasa, test: `kryterium${i + 1}Cos`, nr: i + 1, rekord }));
function zadanie(projekt, numer, profil, klasa, drzewo) {
  return { projekt, zadanie: numer, jest: true, profil, wersja_projektu: '0.30.0', drzewo, wynik: 'GOTOWE', koszt: 3.21, dod: { gotowe: true, spelnione: 12, wszystkie: 12, braki: [] }, swiezosc: { stan: 'SWIEZA', opis: 'SWIEZA · akceptacja 1 dotyczy wersji na dysku' },
    commit: { sha: 'abc1234', zmienione: 0, zawiera: true }, testy: { status: 'PASS', rekord: 'D-0015', liczby: { tests: 31, failures: 0, errors: 0 }, drzewo, wykonane: 31, wymagania: testyWymagania(klasa, 'D-0015') },
    kryteria: 9, review: { werdykt: 'OK', recenzje: 3, autorzy: 3, wspolne: 0, uwagi: 0, hash: 'h1' }, master: { werdykt: 'ZATWIERDZONE', effort: 'xhigh', zmierzony: true, model: 'claude-opus-5-5', hash: 'h1', protokol_hash: 'h1', punkty: 28 },
    petla: { rundy: 0, eskalacje: 0 }, decyzje: { zgody: 1, silnik: 0, sprawy: 9 }, odmowy_definicji: ['11/12 (blokery-zamkniete)'] };
}
/** komplet faktow, ktory przechodzi odbior */
function pelne() {
  const B = zadanie('zwroty-backend', 'ZWROTYB-30', 'java-spring', 'HistoriaZwrotowApiTest', 'drzewoB'); const F = zadanie('zwroty-frontend', 'ZWROTYF-30', 'angular', 'HistoriaComponent', 'drzewoF');
  return { trasa: 'zwroty-historia', produkt: 'zwroty', wersja: '0.30.0', wymaganie: { zadanie: 'ZWROT-30', nazwa: 'Historia zwrotow zamowienia', tresc: 'Klient widzi zwroty zamowienia i ich sume.', kryteria: KRYTERIA, kontrakt: 'docs/api.md' },
    zadania: [B, F], kontrakt: { plik: 'docs/api.md', kopie: [{ projekt: 'zwroty-backend', skrot: 'aaaabbbbccccdddd' }, { projekt: 'zwroty-frontend', skrot: 'aaaabbbbccccdddd' }] },
    spojnosc: { werdykt: 'OK', powod: null, kiedy: '2026-12-25T08:00:00Z', drzewa: { 'zwroty-backend': 'drzewoB', 'zwroty-frontend': 'drzewoF' }, uwagi: 0, koszt: 0.4, przebiegi: 1, przyklad: { numerZamowienia: 'ZAM-17', kwota: 149.99 }, cel: { odpowiedz: { suma: 169.99 }, ekran: { suma: 169.99 } }, zrzut: null } };
}
const braki = (F) => ocenOdbior(F).braki;

test('komplet: szesc warunkow, ODEBRANE, kod wyjscia 0', () => {
  const oc = ocenOdbior(pelne()); assert.deepEqual(oc.warunki.map((w) => w.id), WARUNKI); assert.equal(oc.wszystkie, 6); assert.deepEqual(oc.braki, []); assert.deepEqual(werdykt(oc), { wynik: 'ODEBRANE', kod: 0 });
  assert.match(linie(oc, pelne()).at(-2), /ODEBRANE · 6 z 6 warunkow/);
});
test('odmowa: jednego z zadan nie ma', () => {
  const F = pelne(); F.zadania[1] = { projekt: 'zwroty-frontend', zadanie: 'ZWROTYF-30', jest: false, brak: 'zadanie nie ma zapisu (nie zostalo uruchomione)', drzewo: 'drzewoF' };
  const oc = ocenOdbior(F); assert.ok(oc.braki.includes('polowy-ukonczone')); assert.match(oc.warunki[0].dowod, /zwroty-frontend ZWROTYF-30: zadanie nie ma zapisu/); assert.deepEqual(werdykt(oc), { wynik: 'NIEODEBRANE', kod: KOD_NIEODEBRANE });
  assert.match(raportMd(oc, F), /NIEODEBRANE/); // raport powstaje takze dla polowy wymagania
});
test('odmowa: zadanie nie ma wyniku GOTOWE albo definicja ukonczenia ma braki', () => {
  const F = pelne(); F.zadania[0].wynik = 'NIEUKONCZONE'; F.zadania[0].dod = { gotowe: false, spelnione: 11, wszystkie: 12, braki: ['blokery-zamkniete'] };
  const oc = ocenOdbior(F); assert.deepEqual(oc.braki, ['polowy-ukonczone']); assert.match(oc.warunki[0].dowod, /NIEUKONCZONE, definicja ukonczenia 11\/12 \(braki: blokery-zamkniete\)/); assert.match(oc.warunki[0].napraw, /asf\.mjs dod ZWROTYB-30/);
});
test('odmowa: akceptacja nie dotyczy wersji na dysku', () => {
  const F = pelne(); F.zadania[1].swiezosc = { stan: 'NIEAKTUALNA', opis: 'NIEAKTUALNA · zmienil sie kod' };
  assert.deepEqual(braki(F), ['akceptacje-swieze']); assert.match(ocenOdbior(F).warunki[1].napraw, /resume ZWROTYF-30/);
});
test('odmowa: kryterium wymagania bez wykonanego testu albo z testem czerwonym', () => {
  const F = pelne(); for (const z of F.zadania) z.testy.wymagania = z.testy.wymagania.filter((t) => t.nr !== 4);
  assert.deepEqual(braki(F), ['kryteria-z-testem']); assert.match(ocenOdbior(F).warunki[2].dowod, /bez wykonanego testu: 4/);
  const G = pelne(); G.zadania[0].testy.wymagania[1].status = 'FAIL'; assert.match(ocenOdbior(G).warunki[2].dowod, /nie przechodzi: 2/);
  // test w jednym repozytorium wystarcza: kryterium moze dotyczyc tylko jednej polowy
  const H = pelne(); H.zadania[1].testy.wymagania = H.zadania[1].testy.wymagania.filter((t) => t.nr !== 4); assert.deepEqual(braki(H), []); assert.equal(testyKryterium(H, 4).length, 1);
});
test('odmowa: kontrakt rozni sie miedzy repozytoriami albo go brakuje', () => {
  const F = pelne(); F.kontrakt.kopie[1].skrot = 'ffff000011112222'; assert.deepEqual(braki(F), ['kontrakt-wspolny']); assert.match(ocenOdbior(F).warunki[3].dowod, /rozni sie miedzy repozytoriami/);
  const G = pelne(); G.kontrakt.kopie[0].skrot = null; assert.match(ocenOdbior(G).warunki[3].dowod, /brak pliku w zwroty-backend/);
});
test('odmowa: spojnosci nie ma, nie przeszla albo liczono ja na innej wersji kodu', () => {
  const F = pelne(); F.spojnosc = null; assert.deepEqual(braki(F), ['trasa-zgodna', 'trasa-na-tej-wersji']); assert.match(ocenOdbior(F).warunki[4].napraw, /spojnosc zwroty-historia/);
  const G = pelne(); G.spojnosc.werdykt = 'NIESPOJNE'; G.spojnosc.powod = 'suma na ekranie 169.98'; assert.deepEqual(braki(G), ['trasa-zgodna']);
  const H = pelne(); H.spojnosc.drzewa['zwroty-frontend'] = 'stare'; assert.deepEqual(braki(H), ['trasa-na-tej-wersji']); assert.match(ocenOdbior(H).warunki[5].dowod, /zwroty-frontend stare -> na dysku drzewoF/);
  const I = pelne(); delete I.spojnosc.drzewa; assert.deepEqual(braki(I), ['trasa-na-tej-wersji']); // wynik sprzed 0.30.0 nie mowi, na czym liczono
});
test('raport: do 60 linii, tabela zadan, kryteria z testami, commit zostaje przy czlowieku', () => {
  const F = pelne(); F.zadania[0].commit.zawiera = false; const md = raportMd(ocenOdbior(F), F, { kiedy: '2026-12-25T09:00:00Z' });
  assert.ok(md.split('\n').length <= 60, `linii ${md.split('\n').length}`); assert.match(md, /Wynik: ODEBRANE · 6 z 6 warunków/); assert.match(md, /zwroty-backend \| ZWROTYB-30 \| GOTOWE 12\/12/);
  assert.match(md, /HistoriaZwrotowApiTest#kryterium1Cos \(D-0015\)/); assert.match(md, /zatwierdz ZWROTYB-30/); assert.doesNotMatch(md, /zatwierdz ZWROTYF-30/);
});

// ---------- bramka poziomu 2 ----------
const bramka = () => { const F = pelne(); return { zadania: { 'java-spring': F.zadania[0], angular: F.zadania[1] }, reguly: { pass: 40, fail: 0, exit: 0 }, poligon: { bieg: 'bieg-3', fabryka: '0.29.1', wszystkie: 15, zatrzymane: 15, przeszlo: 0, nierozstrzygniete: 0, kod: 0 } }; };
const zle = (F) => ocenBramke2(F).filter((w) => !w.ok).map((w) => w.id);
test('bramka poziomu 2: piec warunkow z planu kursu, komplet przechodzi', () => {
  const W = ocenBramke2(bramka()); assert.deepEqual(W.map((w) => w.id), BRAMKA2); assert.ok(W.every((w) => w.ok)); assert.equal(linieBramki2(W).length, 5); assert.match(linieBramki2(W)[3], /^  PASS obowiazkowy Master Review XHIGH na aktualnym SHA · /);
});
test('bramka poziomu 2: brak zadania w jednym profilu psuje cztery warunki', () => {
  const F = bramka(); F.zadania.angular = null; assert.deepEqual(zle(F), ['pelny-workflow', 'niezalezne-review', 'testy', 'master-xhigh-na-sha']); assert.match(ocenBramke2(F)[0].dowod, /angular: brak zadania z wynikiem GOTOWE/);
});
test('bramka poziomu 2: review z sesja autora, testy na innej wersji, master ponizej xhigh albo bez commita', () => {
  const A = bramka(); A.zadania['java-spring'].review.wspolne = 1; assert.deepEqual(zle(A), ['niezalezne-review']);
  const B = bramka(); B.zadania.angular.testy.drzewo = 'inne'; assert.deepEqual(zle(B), ['testy']);
  const C = bramka(); C.zadania.angular.master.effort = 'high'; assert.deepEqual(zle(C), ['master-xhigh-na-sha']);
  const D = bramka(); D.zadania.angular.master.zmierzony = false; assert.deepEqual(zle(D), ['master-xhigh-na-sha']);
  const E = bramka(); E.zadania['java-spring'].commit.zawiera = false; assert.deepEqual(zle(E), ['master-xhigh-na-sha']); assert.match(ocenBramke2(E)[3].dowod, /nie jest commitem \(asf zatwierdz ZWROTYB-30\)/);
});
test('bramka poziomu 2: gate blokuje tylko wtedy, gdy testy regul przechodza i jest prawdziwa odmowa', () => {
  const A = bramka(); A.reguly.fail = 1; assert.deepEqual(zle(A), ['gate-blokuje']);
  const B = bramka(); B.reguly = null; assert.deepEqual(zle(B), ['gate-blokuje']);
  const C = bramka(); C.poligon = null; assert.deepEqual(zle(C), []); // wystarcza odmowa definicji ukonczenia w ktoryms z zadan
  const D = bramka(); D.poligon = null; for (const z of Object.values(D.zadania)) z.odmowy_definicji = []; assert.deepEqual(zle(D), ['gate-blokuje']);
  const E = bramka(); E.poligon.zatrzymane = 14; for (const z of Object.values(E.zadania)) z.odmowy_definicji = []; assert.deepEqual(zle(E), ['gate-blokuje']);
});
test('kontrola: trasy z odbiorem sa kompletne', () => { const s = sprawdz(); assert.deepEqual(s.problemy, []); assert.ok(s.trasy.includes('zwroty-historia')); });
