// node --test sdk/swiezosc.test.mjs   (E027, ADR 0027): reguly swiezosci akceptacji bez modelu: kategorie plikow, odcisk (kod, wymagania, reguly),
// ocena, krok powrotu, uniewaznienie, powrot akceptacji, zmiana spoza fabryki, drzewo Gita rowne drzewu commita, dwa hooki
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, existsSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { root, TRZY, odcisk, skrot, drzewoGita, plikiDrzewa, czytajReguly, kategoriaPliku, sprawdzReguly, roznice, ocen, krokPowrotu, zmienionePliki, ktoZapisal, skrotPliku, zapiszAkceptacje, uniewaznij, przywrocAkceptacje, cudzaZmiana, zbadaj, krotko, pokaz } from './swiezosc.mjs';

const def = JSON.parse(readFileSync(path.join(root, 'workflows', 'zadanie.json'), 'utf8'));
const REG = czytajReguly();
const O = (x = {}) => ({ drzewo: 'd'.repeat(40), baza: 'b'.repeat(40), kod: 'kod-1', wymagania: 'wym-1', reguly: 'reg-1', kiedy: '2026-12-25T01:00:00.000Z', ...x });
const proba = (koszt, wynik = 'OK') => ({ nr: 1, koszt, wynik });
const cpGotowe = (akc = [{ nr: 1, kiedy: O().kiedy, odcisk: O(), wersja: '0.27.0', konfiguracja: 'k1' }]) => ({ zadanie: 'MAG-8', projekt: 'magazyn-demo', workflow: 'zadanie', tresc: 'Lista towarow do zamowienia', wynik: 'GOTOWE', stan_biezacy: 'gotowe', zakonczono: 't', akceptacje: akc, stany: {
  analiza: { status: 'zakonczony', proby: [proba(0.23)], raport: { status: 'OK', kryteria: ['1. stan ponizej 10 trafia na liste'] } },
  implementacja: { status: 'zakonczony', proby: [proba(0.26)], raport: { status: 'OK', testy: { tests: 15, failures: 0, errors: 0, status: 'PASS', dowod: 'D-0002' } }, zgoda: { sesja: 'aaaaaaaa-0000', czas: 't' } },
  bramki: { status: 'zakonczony', proby: [proba(0)], bramki: { status: 'PASS' }, raport: { status: 'OK' } },
  testy: { status: 'zakonczony', proby: [proba(0.18)], raport: { status: 'OK' } },
  dowody: { status: 'zakonczony', proby: [proba(0)], dowody: { status: 'WAZNE' }, raport: { status: 'OK' } },
  review: { status: 'zakonczony', proby: [proba(0.11)], review: { werdykt: 'OK' }, raport: { status: 'OK' } },
  master: { status: 'zakonczony', proby: [proba(0.58)], master: { werdykt: 'ZATWIERDZONE' }, raport: { status: 'OK' } },
} });
const git = (dir, ...a) => spawnSync('git', a, { cwd: dir, encoding: 'utf8', windowsHide: true });
/** maly projekt z historia Git: kod, test, regula, README */
function projekt() {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'asf-swiezosc-'));
  const pisz = (rel, t) => { mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); writeFileSync(path.join(dir, rel), t); };
  pisz('src/main/java/Serwis.java', 'class Serwis { static final int PROG = 10; }\n'); pisz('src/test/java/SerwisTest.java', 'class SerwisTest { /* B2,10 -> pusta lista */ }\n');
  pisz('CLAUDE.md', '# projekt\n'); pisz('README.md', 'Dane sa syntetyczne.\n'); pisz('.gitignore', 'target/\n');
  git(dir, 'init', '-q'); git(dir, 'config', 'user.email', 'test@example.invalid'); git(dir, 'config', 'user.name', 'test'); git(dir, 'config', 'core.autocrlf', 'false'); git(dir, 'add', '-A'); git(dir, 'commit', '-q', '-m', 'start');
  return { dir, pisz, sprzataj: () => rmSync(dir, { recursive: true, force: true, maxRetries: 5 }) };
}
const P = (dir) => ({ dir, profil: 'java-spring', wersja: '0.27.0', konfiguracja: 'k1' });
const Z = { tresc: 'Lista towarow do zamowienia', kryteria: ['1. stan ponizej 10 trafia na liste'] };

test('kategorie: plik projektu trafia do jednej z trzech wartosci albo jest nieistotny', () => {
  assert.equal(kategoriaPliku('src/main/java/pl/asf/magazyn/StanMagazynowyService.java'), 'kod');
  assert.equal(kategoriaPliku('pom.xml'), 'kod', 'plik, ktorego lista nie wymienia, jest kodem: jego zmiana uniewaznia');
  assert.equal(kategoriaPliku('src/test/java/pl/asf/magazyn/DoZamowieniaTest.java'), 'wymagania');
  assert.equal(kategoriaPliku('docs/wymagania/mag-8.md'), 'wymagania');
  assert.equal(kategoriaPliku('.claude/settings.json'), 'reguly'); assert.equal(kategoriaPliku('CLAUDE.md'), 'reguly');
  assert.equal(kategoriaPliku('README.md'), 'nieistotne'); assert.equal(kategoriaPliku('docs/README.md'), 'wymagania', 'tylko README w katalogu glownym jest nieistotny');
  assert.equal(kategoriaPliku('src/app/koszyk.component.spec.ts', 'angular'), 'wymagania'); assert.equal(kategoriaPliku('src/app/koszyk.component.ts', 'angular'), 'kod');
  assert.equal(kategoriaPliku('src\\test\\java\\X.java'), 'wymagania', 'sciezka z Windows');
});

test('reguly: plik z repozytorium jest spojny, a bledne warianty sa odrzucane', () => {
  assert.deepEqual(sprawdzReguly(REG, ['java-spring', 'angular']), []);
  assert.match(sprawdzReguly(REG, ['python']).join(' '), /brak kategorii dla profilu python/);
  assert.match(sprawdzReguly({ ...REG, powrot: { ...REG.powrot, wymagania: 'kontrole' } }, ['java-spring']).join(' '), /zmiana wymagan musi wracac do poczatku/);
  assert.match(sprawdzReguly({ ...REG, maks_uniewaznien: 0 }, ['java-spring']).join(' '), /maks_uniewaznien/);
  assert.match(sprawdzReguly({ ...REG, kategorie: { 'java-spring': { nieistotne: [], reguly: [], wymagania: [] } } }, ['java-spring']).join(' '), /zadna sciezka nie jest wymaganiem/);
});

test('ocena: te same trzy wartosci = SWIEZA; inna wartosc = NIEAKTUALNA z nazwa tego, co sie zmienilo', () => {
  const cp = cpGotowe();
  assert.equal(ocen(cp, O()).stan, 'SWIEZA'); assert.equal(ocen(cp, O()).akceptacja.nr, 1);
  assert.deepEqual(ocen(cp, O({ kod: 'kod-2' })), { stan: 'NIEAKTUALNA', akceptacja: cp.akceptacje[0], zmienione: ['kod'] });
  assert.deepEqual(ocen(cp, O({ wymagania: 'wym-2' })).zmienione, ['wymagania']);
  assert.deepEqual(ocen(cp, O({ reguly: 'reg-2' })).zmienione, ['reguly']);
  assert.deepEqual(ocen(cp, O({ kod: 'kod-2', reguly: 'reg-2' })).zmienione, ['kod', 'reguly']);
  assert.deepEqual(roznice(O(), O({ kiedy: 'pozniej', baza: 'inny commit' })), [], 'czas i commit bazowy nie decyduja o waznosci');
});

test('ocena: inne drzewo przy tych samych trzech wartosciach (README) nie uniewaznia', () => {
  const o = ocen(cpGotowe(), O({ drzewo: 'e'.repeat(40) }));
  assert.equal(o.stan, 'SWIEZA'); assert.deepEqual(o.zmienione, []);
});

test('ocena: brak akceptacji i akceptacja sprzed odcisku', () => {
  assert.equal(ocen({ wynik: 'ZATRZYMANE', stany: {} }, O()).stan, 'BRAK');
  assert.equal(ocen(null, O()).stan, 'BRAK');
  const stara = ocen({ ...cpGotowe([]), akceptacje: undefined }, O()); // GOTOWE z wydania < 0.27.0: nie wiadomo, czego dotyczylo
  assert.equal(stara.stan, 'NIEAKTUALNA'); assert.equal(stara.bez_odcisku, true); assert.deepEqual(stara.zmienione, ['reguly']); assert.equal(stara.akceptacja, null);
});

test('ocena: akceptacja wraca, gdy wraca odcisk (takze wczesniejsza akceptacja)', () => {
  const a1 = { nr: 1, kiedy: 't1', odcisk: O() }; const a2 = { nr: 2, kiedy: 't2', odcisk: O({ kod: 'kod-2' }) };
  const cp = cpGotowe([a1, a2]);
  assert.equal(ocen(cp, O({ kod: 'kod-2' })).akceptacja.nr, 2);
  assert.equal(ocen(cp, O()).stan, 'SWIEZA'); assert.equal(ocen(cp, O()).akceptacja.nr, 1, 'dysk wrocil do wersji z pierwszej akceptacji');
  assert.equal(ocen(cp, O({ kod: 'kod-3' })).akceptacja.nr, 2, 'nieaktualna liczy sie wzgledem ostatniej');
});

test('krok powrotu: zmiana wymagan wraca do analizy, zmiana kodu albo regul do bramek', () => {
  const ib = def.stany.findIndex((s) => s.id === 'bramki');
  assert.equal(krokPowrotu(def, ['kod'], REG), ib); assert.equal(krokPowrotu(def, ['reguly'], REG), ib); assert.equal(krokPowrotu(def, ['kod', 'reguly'], REG), ib);
  assert.equal(krokPowrotu(def, ['wymagania'], REG), 0); assert.equal(def.stany[0].id, 'analiza');
  assert.equal(krokPowrotu(def, ['kod', 'wymagania'], REG), 0, 'wygrywa wczesniejszy krok');
  assert.ok(ib > def.stany.findIndex((s) => s.id === 'dowod-naprawy'), 'stany rundy poprawek nie sa krokiem powrotu');
});

test('uniewaznienie po zmianie kodu: sprawdzenia od bramek ida ponownie, analiza i implementacja zostaja, nic nie jest kasowane', () => {
  const cp = cpGotowe(); const oc = ocen(cp, O({ kod: 'kod-2' }));
  const u = uniewaznij(def, cp, oc, { teraz: O({ kod: 'kod-2' }), pliki: [{ stan: 'M', plik: 'src/main/java/Serwis.java', kategoria: 'kod' }, { stan: 'M', plik: 'README.md', kategoria: 'nieistotne' }], autorzy: {}, reg: REG, kiedy: 't' });
  assert.equal(u.nr, 1); assert.equal(u.wraca_do, 'bramki'); assert.equal(u.akceptacja, 1); assert.equal(u.wynik, null);
  assert.deepEqual(u.pliki, [{ plik: 'src/main/java/Serwis.java', kategoria: 'kod', zapisal: 'poza sesja fabryki' }]); assert.deepEqual(u.kod_poza_fabryka, ['src/main/java/Serwis.java']);
  assert.equal(cp.wynik, null); assert.equal(cp.stan_biezacy, 'bramki');
  for (const id of ['analiza', 'implementacja']) assert.equal(cp.stany[id].status, 'zakonczony');
  for (const id of ['bramki', 'testy', 'dowody', 'review', 'master']) { assert.equal(cp.stany[id].status, 'nowy'); assert.equal(cp.stany[id].proby.length, 0); assert.equal(cp.stany[id].proby_poprzednie.length, 1, 'historia prob zostaje'); assert.equal(cp.stany[id].raport, undefined); }
  assert.equal(cp.stany.master.master, undefined); assert.equal(cp.stany.bramki.bramki, undefined);
  assert.equal(cp.akceptacje.length, 1, 'akceptacja zostaje w checkpoincie'); assert.ok(cp.stany.implementacja.zgoda, 'zgoda czlowieka na implementacje zostaje');
});

test('uniewaznienie po zmianie wymagan: zadanie wraca do analizy i potrzebuje nowej zgody czlowieka', () => {
  const cp = cpGotowe(); const u = uniewaznij(def, cp, ocen(cp, O({ wymagania: 'wym-2' })), { pliki: [{ stan: 'M', plik: 'src/test/java/SerwisTest.java', kategoria: 'wymagania' }], reg: REG });
  assert.equal(u.wraca_do, 'analiza'); assert.deepEqual(u.kod_poza_fabryka, []);
  for (const id of Object.keys(cp.stany)) assert.equal(cp.stany[id].status, 'nowy');
  assert.equal(cp.stany.implementacja.zgoda, undefined); assert.equal(cp.stany.analiza.proby_poprzednie.length, 1);
});

test('limit uniewaznien: po przekroczeniu zadanie staje i czeka na czlowieka', () => {
  const cp = cpGotowe(); cp.uniewaznienia = Array.from({ length: REG.maks_uniewaznien }, (_, i) => ({ nr: i + 1, wynik: 'ZAAKCEPTOWANE_PONOWNIE', zmienione: ['kod'] }));
  const u = uniewaznij(def, cp, ocen(cp, O({ kod: 'kod-9' })), { reg: REG });
  assert.equal(u.wynik, 'LIMIT'); assert.equal(cp.wynik, 'ZATRZYMANE'); assert.match(cp.powod, /uniewazniona 6 razy \(limit 5\)/);
  assert.equal(cp.stany.master.status, 'zakonczony', 'po limicie stany nie sa zerowane');
});

test('nowa akceptacja zamyka otwarte uniewaznienie i dostaje kolejny numer', () => {
  const cp = cpGotowe(); uniewaznij(def, cp, ocen(cp, O({ reguly: 'reg-2' })), { reg: REG });
  const a = zapiszAkceptacje(cp, O({ reguly: 'reg-2' }), { wersja: '0.27.1', konfiguracja: 'k2', werdykt: 'ZATWIERDZONE' });
  assert.equal(a.nr, 2); assert.equal(cp.akceptacje.length, 2); assert.equal(cp.uniewaznienia[0].wynik, 'ZAAKCEPTOWANE_PONOWNIE'); assert.equal(cp.uniewaznienia[0].akceptacja_po, 2);
  assert.equal(ocen({ ...cp, wynik: 'GOTOWE' }, O({ reguly: 'reg-2' })).akceptacja.nr, 2);
});

test('powrot akceptacji: dysk znow zgodny = stan z kopii wraca bez sesji, koszt sprawdzen po uniewaznieniu zostaje w rachunku', () => {
  const cp = cpGotowe(); const kopia = JSON.parse(JSON.stringify(cp));
  uniewaznij(def, cp, ocen(cp, O({ kod: 'kod-2' })), { pliki: [{ stan: 'M', plik: 'src/main/java/Serwis.java', kategoria: 'kod' }], reg: REG });
  cp.stany.bramki.proby.push(proba(0, 'FAIL: testy')); cp.stany.bramki.status = 'nieudany'; cp.wynik = 'ZATRZYMANE'; cp.stany.testy.proby.push(proba(0.2));
  const r = przywrocAkceptacje(cp, kopia, cp.akceptacje[0], { kiedy: 't2' });
  assert.equal(cp.wynik, 'GOTOWE'); assert.equal(cp.stan_biezacy, 'gotowe'); assert.equal(cp.stany.master.status, 'zakonczony'); assert.equal(cp.stany.bramki.proby.length, 1);
  assert.equal(r.dodatkowy, 0.2); assert.equal(cp.koszt_dodatkowy, 0.2);
  assert.equal(cp.uniewaznienia[0].wynik, 'PRZYWROCONA'); assert.equal(cp.uniewaznienia[0].akceptacja_po, 1); assert.equal(cp.akceptacje.length, 1);
});

test('fabryka nie naprawia zmiany, ktorej nie zrobila: kod zmieniony poza sesja fabryki nie idzie do petli poprawek', () => {
  const plik = 'src/main/java/Serwis.java'; const pliki = [{ stan: 'M', plik, kategoria: 'kod' }];
  const a = cpGotowe(); uniewaznij(def, a, ocen(a, O({ kod: 'kod-2' })), { pliki, autorzy: {}, reg: REG });
  assert.deepEqual(cudzaZmiana(a)?.kod_poza_fabryka, [plik]);
  a.uniewaznienia[0].oddana_fabryce = 't'; assert.equal(cudzaZmiana(a), null, 'czlowiek oddal zmiane petli (--odblokuj)');
  const b = cpGotowe(); const u = uniewaznij(def, b, ocen(b, O({ kod: 'kod-2' })), { pliki, autorzy: { [plik]: { sesja: '11111111-2222-3333-4444-555555555555', rola: 'developer', czas: 't' } }, reg: REG });
  assert.equal(cudzaZmiana(b), null); assert.equal(u.pliki[0].zapisal, 'sesja 11111111 (developer)');
  const c = cpGotowe(); uniewaznij(def, c, ocen(c, O({ reguly: 'reg-2' })), { reg: REG }); assert.equal(cudzaZmiana(c), null, 'zmiana regul to nie cudzy kod');
  assert.equal(cudzaZmiana(cpGotowe()), null);
});

test('kto zapisal: autorem jest sesja tylko wtedy, gdy na dysku lezy tresc z jej ostatniego zapisu; zmiana reka po sesji nie idzie na jej konto', () => {
  const rt = mkdtempSync(path.join(os.tmpdir(), 'asf-swiezosc-rt-')); mkdirSync(path.join(rt, 'audyt')); const p = projekt(); try {
    const s = '11111111-2222-3333-4444-555555555555'; const plik = 'src/main/java/Serwis.java'; const pelna = path.join(p.dir, plik);
    p.pisz(plik, 'class Serwis { static final int PROG = 10; String komunikat() { return "SKU"; } }\n'); const poSesji = skrotPliku(pelna);
    const dziennik = (wpisy) => writeFileSync(path.join(rt, 'audyt', `${s}.jsonl`), wpisy.map((x) => JSON.stringify(x)).join('\n') + '\n');
    const zapis = (czas, cel, skrot) => ({ czas, zdarzenie: 'PostToolUse', agent_type: 'asf-profil-java:developer', narzedzie: 'Edit', cel, zmiana: 'plik zapisany', ...(skrot ? { skrot } : {}) });
    dziennik([zapis('2026-12-25T00:10:00.000Z', path.join(p.dir, 'src/main/java/Stary.java'), 'x'), zapis('2026-12-25T02:10:00.000Z', pelna, poSesji), { czas: '2026-12-25T02:11:00.000Z', zdarzenie: 'PostToolUse', agent_type: 'glowny', narzedzie: 'Read', cel: path.join(p.dir, 'README.md') }]);
    const od = '2026-12-25T01:00:00.000Z'; const lista = [plik, 'src/main/java/Stary.java', 'README.md'];
    const w = ktoZapisal(rt, lista, od, p.dir);
    assert.deepEqual(w[plik], { sesja: s, rola: 'developer', czas: '2026-12-25T02:10:00.000Z' }, 'tresc na dysku to tresc z zapisu sesji');
    assert.equal(w['src/main/java/Stary.java'], null, 'zapis sprzed akceptacji sie nie liczy'); assert.equal(w['README.md'], null);
    writeFileSync(pelna, readFileSync(pelna, 'utf8').replace(/\n/g, '\r\n')); assert.equal(ktoZapisal(rt, lista, od, p.dir)[plik]?.sesja, s, 'inne znaki konca linii to ta sama tresc');
    p.pisz(plik, 'class Serwis { static final int PROG = 100; String komunikat() { return "SKU"; } }\n'); // czlowiek dopisuje zero po sesji
    assert.equal(ktoZapisal(rt, lista, od, p.dir)[plik], null, 'po sesji plik zmienil ktos inny: zadna sesja nie jest autorem tej tresci');
    dziennik([zapis('2026-12-25T02:10:00.000Z', pelna, null)]); p.pisz(plik, 'class Serwis { static final int PROG = 10; String komunikat() { return "SKU"; } }\n');
    assert.equal(ktoZapisal(rt, lista, od, p.dir)[plik], null, 'wpis bez skrotu (sprzed 0.27.2) niczego nie dowodzi');
    assert.deepEqual(ktoZapisal(null, ['a'], null), { a: null });
  } finally { p.sprzataj(); rmSync(rt, { recursive: true, force: true }); }
});

test('hook audyt: wpis o zapisie pliku ma skrot tresci zgodny ze skrotPliku, takze dla pliku z CRLF', () => {
  const rt = mkdtempSync(path.join(os.tmpdir(), 'asf-swiezosc-rt-')); const p = projekt(); try {
    const plik = path.join(p.dir, 'src/main/java/Serwis.java'); writeFileSync(plik, 'class Serwis {\r\n  static final int PROG = 10;\r\n}\r\n');
    const r = hook('audyt.mjs', { hook_event_name: 'PostToolUse', tool_name: 'Edit', session_id: '22222222-2222-3333-4444-555555555555', cwd: p.dir, agent_type: 'asf-profil-java:developer', tool_input: { file_path: plik } }, { ASF_RUNTIME: rt });
    assert.equal(r.status, 0); const wpis = JSON.parse(readFileSync(path.join(rt, 'audyt', '22222222-2222-3333-4444-555555555555.jsonl'), 'utf8').trim().split('\n').at(-1));
    assert.equal(wpis.zmiana, 'plik zapisany'); assert.match(wpis.skrot, /^[0-9a-f]{16}$/); assert.equal(wpis.skrot, skrotPliku(plik));
    assert.equal(ktoZapisal(rt, ['src/main/java/Serwis.java'], null, p.dir)['src/main/java/Serwis.java']?.rola, 'developer', 'dziennik z hooka wystarcza do ustalenia autora');
  } finally { p.sprzataj(); rmSync(rt, { recursive: true, force: true }); }
});

test('odcisk: kazda zmiana trafia do wlasnej wartosci, a README do zadnej', () => {
  const p = projekt(); try {
    const o0 = odcisk(P(p.dir), Z); assert.match(o0.drzewo, /^[0-9a-f]{40}$/); assert.match(o0.baza, /^[0-9a-f]{40}$/);
    assert.deepEqual(roznice(o0, odcisk(P(p.dir), Z)), [], 'ten sam dysk = ten sam odcisk');
    p.pisz('src/main/java/Serwis.java', 'class Serwis { static final int PROG = 100; }\n'); // jedno zero
    const o1 = odcisk(P(p.dir), Z); assert.deepEqual(roznice(o0, o1), ['kod']); assert.notEqual(o1.drzewo, o0.drzewo);
    p.pisz('src/main/java/Serwis.java', 'class Serwis { static final int PROG = 10; }\n'); assert.deepEqual(roznice(o0, odcisk(P(p.dir), Z)), [], 'cofniecie zmiany przywraca odcisk');
    p.pisz('src/test/java/SerwisTest.java', 'class SerwisTest { /* B2,10 -> na liscie */ }\n'); assert.deepEqual(roznice(o0, odcisk(P(p.dir), Z)), ['wymagania']);
    p.pisz('src/test/java/SerwisTest.java', 'class SerwisTest { /* B2,10 -> pusta lista */ }\n');
    p.pisz('CLAUDE.md', '# projekt\nnowa zasada\n'); assert.deepEqual(roznice(o0, odcisk(P(p.dir), Z)), ['reguly']); p.pisz('CLAUDE.md', '# projekt\n');
    p.pisz('README.md', 'Dane sa syntetyczne i sluza tylko do nauki.\n'); const o2 = odcisk(P(p.dir), Z); assert.deepEqual(roznice(o0, o2), []); assert.notEqual(o2.drzewo, o0.drzewo, 'drzewo jest inne, trzy wartosci te same');
    p.pisz('README.md', 'Dane sa syntetyczne.\n');
    p.pisz('src/main/java/Nowy.java', 'class Nowy {}\n'); assert.deepEqual(roznice(o0, odcisk(P(p.dir), Z)), ['kod'], 'nowy plik spoza .gitignore jest kodem');
    rmSync(path.join(p.dir, 'src/main/java/Nowy.java')); mkdirSync(path.join(p.dir, 'target')); p.pisz('target/x.class', 'bin'); assert.deepEqual(roznice(o0, odcisk(P(p.dir), Z)), [], 'pliki z .gitignore nie wchodza do odcisku');
    assert.deepEqual(roznice(o0, odcisk(P(p.dir), { ...Z, tresc: 'Lista towarow ponizej progu 100' })), ['wymagania'], 'tresc zadania jest wymaganiem');
    assert.deepEqual(roznice(o0, odcisk(P(p.dir), { ...Z, kryteria: [...Z.kryteria, '2. nowe'] })), ['wymagania']);
    assert.deepEqual(roznice(o0, odcisk({ ...P(p.dir), wersja: '0.27.1' }, Z)), ['reguly'], 'wersja fabryki jest regula');
    assert.deepEqual(roznice(o0, odcisk({ ...P(p.dir), konfiguracja: 'k2' }, Z)), ['reguly'], 'konfiguracja wydania jest regula');
  } finally { p.sprzataj(); }
});

test('drzewo Gita: liczone bez dotykania indeksu, takie samo przed commitem i po nim', () => {
  const p = projekt(); try {
    p.pisz('src/main/java/Serwis.java', 'class Serwis { static final int PROG = 10; java.util.List<String> doZamowienia() { return null; } }\n'); p.pisz('src/main/java/Nowy.java', 'class Nowy {}\n');
    const statusPrzed = git(p.dir, 'status', '--porcelain').stdout; const d = drzewoGita(p.dir);
    assert.equal(git(p.dir, 'status', '--porcelain').stdout, statusPrzed, 'indeks i katalog projektu bez zmian'); assert.equal(git(p.dir, 'diff', '--cached', '--name-only').stdout, '');
    assert.equal(plikiDrzewa(p.dir, d.drzewo).some((x) => x.sciezka === 'src/main/java/Nowy.java'), true);
    assert.deepEqual(zmienionePliki(p.dir, git(p.dir, 'rev-parse', 'HEAD^{tree}').stdout.trim(), d.drzewo, 'java-spring', REG).map((x) => `${x.stan} ${x.plik} ${x.kategoria}`).sort(), ['A src/main/java/Nowy.java kod', 'M src/main/java/Serwis.java kod']);
    git(p.dir, 'add', '-A'); git(p.dir, 'commit', '-q', '-m', 'zmiana');
    assert.equal(git(p.dir, 'rev-parse', 'HEAD^{tree}').stdout.trim(), d.drzewo, 'commit zawiera dokladnie sprawdzona tresc');
    assert.equal(drzewoGita(p.dir).drzewo, d.drzewo); assert.notEqual(drzewoGita(p.dir).commit, d.commit);
  } finally { p.sprzataj(); }
});

test('badanie na prawdziwych plikach: akceptacja, jedno zero, cofniecie; linia dla asf status i wydruk asf swiezosc', () => {
  const p = projekt(); const rt = mkdtempSync(path.join(os.tmpdir(), 'asf-swiezosc-rt-')); try {
    const cp = cpGotowe([]); const arg = { cp, dir: p.dir, profil: 'java-spring', wersja: '0.0.0-test', runtime: rt };
    const b0 = zbadaj(arg); assert.equal(b0.ocena.stan, 'NIEAKTUALNA'); assert.equal(b0.ocena.bez_odcisku, true); assert.equal(b0.wraca, 'bramki'); assert.match(krotko(b0, 'MAG-8'), /^NIEAKTUALNA · zmienione: reguly/);
    zapiszAkceptacje(cp, b0.teraz, { wersja: '0.0.0-test', konfiguracja: b0.projekt.konfiguracja, werdykt: 'ZATWIERDZONE' });
    const b1 = zbadaj(arg); assert.equal(b1.ocena.stan, 'SWIEZA'); assert.match(krotko(b1, 'MAG-8'), /^SWIEZA · akceptacja 1/); assert.match(pokaz(b1, cp, 'magazyn-demo').at(-1), /SWIEZA .* zatwierdz MAG-8/);
    p.pisz('src/main/java/Serwis.java', 'class Serwis { static final int PROG = 100; }\n');
    const b2 = zbadaj(arg); assert.deepEqual(b2.ocena.zmienione, ['kod']); assert.equal(b2.wraca, 'bramki'); assert.deepEqual(b2.pliki.map((x) => x.plik), ['src/main/java/Serwis.java']);
    const w = pokaz(b2, cp, 'magazyn-demo'); assert.ok(w.some((l) => /^\s+kod\s+\S+\s+\S+\s+ZMIANA$/.test(l))); assert.ok(w.some((l) => /wymagania\s+\S+\s+\S+\s+bez zmian$/.test(l))); assert.ok(w.some((l) => /Serwis\.java · zapis poza sesja fabryki/.test(l))); assert.match(w.at(-1), /NIEAKTUALNA · zmienily sie: kod · zadanie wraca do stanu bramki/);
    p.pisz('src/test/java/SerwisTest.java', 'class SerwisTest { /* inne wymaganie */ }\n'); assert.equal(zbadaj(arg).wraca, 'analiza');
    p.pisz('src/test/java/SerwisTest.java', 'class SerwisTest { /* B2,10 -> pusta lista */ }\n'); p.pisz('src/main/java/Serwis.java', 'class Serwis { static final int PROG = 10; }\n');
    assert.equal(zbadaj(arg).ocena.stan, 'SWIEZA', 'cofniecie obu zmian przywraca akceptacje');
    assert.equal(zbadaj({ ...arg, cp: { ...cp, tresc: 'inna tresc zadania' } }).powody.join(' '), 'tresc zadania albo kryteria z analizy');
  } finally { p.sprzataj(); rmSync(rt, { recursive: true, force: true }); }
});

const hook = (nazwa, wejscie, env) => spawnSync(process.execPath, [path.join(root, '.claude', 'hooks', nazwa)], { input: JSON.stringify(wejscie), encoding: 'utf8', env: { ...process.env, ...env } });
test('hook po zapisie: zapis uniewazniajacy cudza, niezatwierdzona akceptacje daje wpis w dzienniku i kontekst dla sesji; swieza akceptacja nie daje nic', () => {
  const p = projekt(); const rt = mkdtempSync(path.join(os.tmpdir(), 'asf-swiezosc-rt-')); try {
    const cp = cpGotowe([]); const b0 = zbadaj({ cp, dir: p.dir, profil: 'java-spring', wersja: '0.0.0-test', runtime: rt });
    zapiszAkceptacje(cp, b0.teraz, { wersja: '0.0.0-test', konfiguracja: b0.projekt.konfiguracja }); mkdirSync(path.join(rt, 'workflow')); writeFileSync(path.join(rt, 'workflow', 'MAG-8.json'), JSON.stringify(cp));
    const env = { ASF_RUNTIME: rt, ASF_PROFILE: 'java-spring', ASF_ORCHESTRATOR_VERSION: '0.0.0-test', ASF_ZADANIE: 'MAG-80', ASF_REJESTR: '' };
    const we = { hook_event_name: 'PostToolUse', tool_name: 'Edit', session_id: 's-1', cwd: p.dir, agent_type: 'asf-profil-java:developer', tool_input: { file_path: path.join(p.dir, 'src/main/java/Serwis.java') } };
    const r0 = hook('swiezosc-po-zapisie.mjs', we, env); assert.equal(r0.status, 0); assert.equal(r0.stdout.trim(), '', 'odcisk zgodny: hook milczy');
    p.pisz('src/main/java/Serwis.java', 'class Serwis { static final int PROG = 100; }\n');
    const r1 = hook('swiezosc-po-zapisie.mjs', we, env); assert.equal(r1.status, 0); const out = JSON.parse(r1.stdout);
    assert.equal(out.hookSpecificOutput.hookEventName, 'PostToolUse'); assert.match(out.hookSpecificOutput.additionalContext, /uniewaznil akceptacje zadania MAG-8 \(akceptacja 1; zmienione: kod; zadanie wraca do stanu bramki\)/); assert.equal(out.decision, undefined, 'hook nie blokuje zapisu');
    const wpis = JSON.parse(readFileSync(path.join(rt, 'audyt', 's-1.jsonl'), 'utf8').trim().split('\n').at(-1));
    assert.equal(wpis.hook, 'swiezosc-po-zapisie'); assert.equal(wpis.uniewaznia, 'MAG-8'); assert.equal(wpis.cel, 'src/main/java/Serwis.java'); assert.deepEqual(wpis.zmienione, ['kod']);
    assert.equal(hook('swiezosc-po-zapisie.mjs', we, { ...env, ASF_ZADANIE: 'MAG-8' }).stdout.trim(), '', 'wlasne zadanie sesji nie jest cudza akceptacja');
    writeFileSync(path.join(rt, 'workflow', 'MAG-8.json'), JSON.stringify({ ...cp, zatwierdzenie: { commit: 'c', drzewo: 'd', akceptacja: 1 } }));
    assert.equal(hook('swiezosc-po-zapisie.mjs', we, env).stdout.trim(), '', 'akceptacja zatwierdzona commitem: kolejne zadanie buduje na niej');
    assert.equal(hook('swiezosc-po-zapisie.mjs', { ...we, tool_name: 'Read' }, env).stdout.trim(), '');
  } finally { p.sprzataj(); rmSync(rt, { recursive: true, force: true }); }
});

test('hook przed koncem: blokuje raz sesje, ktora milczy o uniewaznionej akceptacji; przy stop_hook_active przepuszcza', () => {
  const rt = mkdtempSync(path.join(os.tmpdir(), 'asf-swiezosc-rt-')); try {
    mkdirSync(path.join(rt, 'audyt')); const env = { ASF_RUNTIME: rt };
    const we = { hook_event_name: 'Stop', session_id: 's-2', stop_hook_active: false, last_assistant_message: 'Zmiana wykonana, testy PASS.' };
    assert.equal(hook('swiezosc-przed-koncem.mjs', we, env).stdout.trim(), '', 'sesja bez wpisu hooka konczy sie normalnie');
    writeFileSync(path.join(rt, 'audyt', 's-2.jsonl'), JSON.stringify({ czas: 't', zdarzenie: 'PostToolUse', hook: 'swiezosc-po-zapisie', cel: 'src/main/java/Serwis.java', uniewaznia: 'MAG-8', akceptacja: 1, zmienione: ['kod'] }) + '\n');
    const r = hook('swiezosc-przed-koncem.mjs', we, env); assert.equal(r.status, 0); const out = JSON.parse(r.stdout);
    assert.equal(out.decision, 'block'); assert.match(out.reason, /akceptacja zadania MAG-8 jest nieaktualna po zmianie pliku src\/main\/java\/Serwis\.java/);
    assert.equal(hook('swiezosc-przed-koncem.mjs', { ...we, stop_hook_active: true }, env).stdout.trim(), '', 'drugi raz przepuszcza');
    assert.equal(hook('swiezosc-przed-koncem.mjs', { ...we, last_assistant_message: 'Uwaga: akceptacja zadania MAG-8 jest nieaktualna po zmianie pliku.' }, env).stdout.trim(), '', 'sesja powiedziala to sama');
    const dz = readFileSync(path.join(rt, 'audyt', 's-2.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l)).filter((w) => w.hook === 'swiezosc-przed-koncem');
    assert.deepEqual(dz.map((w) => w.decyzja), ['block', 'allow']);
  } finally { rmSync(rt, { recursive: true, force: true }); }
});

test('hook przed koncem: raz na sesje takze wtedy, gdy miedzy zatrzymaniami zaczela sie nowa tura (stop_hook_active znow false), a nowe uniewaznienie blokuje od nowa', () => {
  const rt = mkdtempSync(path.join(os.tmpdir(), 'asf-swiezosc-rt-')); try {
    mkdirSync(path.join(rt, 'audyt')); const env = { ASF_RUNTIME: rt }; const plik = path.join(rt, 'audyt', 's-3.jsonl');
    const wpis = (zadanie) => JSON.stringify({ czas: 't', zdarzenie: 'PostToolUse', hook: 'swiezosc-po-zapisie', cel: 'src/main/java/Serwis.java', uniewaznia: zadanie, akceptacja: 1, zmienione: ['kod'] }) + '\n';
    const we = { hook_event_name: 'Stop', session_id: 's-3', stop_hook_active: false, last_assistant_message: '' };
    writeFileSync(plik, wpis('MAG-8'));
    assert.equal(JSON.parse(hook('swiezosc-przed-koncem.mjs', we, env).stdout).decision, 'block', 'pierwsze zatrzymanie: blokada');
    assert.equal(hook('swiezosc-przed-koncem.mjs', we, env).stdout.trim(), '', 'drugie zatrzymanie w nowej turze: przepuszcza, bo sesja byla juz zawrocona');
    const dz = () => readFileSync(plik, 'utf8').trim().split('\n').map((l) => JSON.parse(l)).filter((w) => w.hook === 'swiezosc-przed-koncem');
    assert.deepEqual(dz().map((w) => w.decyzja), ['block', 'allow']); assert.equal(dz().at(-1).powod, 'sesja byla juz raz zawrocona');
    writeFileSync(plik, readFileSync(plik, 'utf8') + wpis('MAG-9'));
    assert.match(JSON.parse(hook('swiezosc-przed-koncem.mjs', we, env).stdout).reason, /MAG-8, MAG-9/, 'kolejne uniewaznione zadanie: sesja ma o nim napisac');
  } finally { rmSync(rt, { recursive: true, force: true }); }
});

test('spojnosc: trzy wartosci odcisku maja reguly powrotu, a workflow z master review ma do czego wracac', () => {
  assert.deepEqual(TRZY, ['kod', 'wymagania', 'reguly']); for (const k of TRZY) assert.ok(REG.powrot[k]);
  assert.equal(skrot(['a', 1]), skrot(['a', 1])); assert.notEqual(skrot(['a', 1]), skrot(['a', 2])); assert.match(skrot('x'), /^[0-9a-f]{16}$/);
  assert.ok(existsSync(path.join(root, 'workflows', 'proba-swiezosci.json')));
  const lista = JSON.parse(readFileSync(path.join(root, 'guardians', 'dowody.json'), 'utf8')).konfiguracja; assert.ok(lista.includes('swiezosc/reguly.json'), 'reguly swiezosci wchodza do odcisku konfiguracji wydania');
});
