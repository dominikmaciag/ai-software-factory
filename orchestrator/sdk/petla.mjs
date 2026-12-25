// petla.mjs - petla poprawek po review (E026, ADR 0026): reguly jako czyste funkcje, bez modelu i bez Agent SDK.
// Po werdykcie "do poprawy" (bramki FAIL, niezalezne review POPRAWKI, master review POPRAWKI, czerwony dowod naprawy) silnik pyta te reguly:
//   1. czy sprawa nadaje sie dla developera (doPoprawy): na liste wchodzi tylko to, co ma dowod (uwaga potwierdzona testem, bramka, ustalenie audytu);
//      uwagi bez testu, sekrety, kryterium bez testu, pozycja sporna i blokada ida do czlowieka;
//   2. czy wolno otworzyc kolejna runde (decyzja): limit rund i budzet petli; po ich wyczerpaniu ESKALACJA;
//   3. runda = migawka drzewa, poprawka (nowa sesja developera), dowod naprawy (test pozycji przed i po), a potem WSZYSTKIE sprawdzenia od nowa.
// Proba cofa drzewo do migawki rundy, runda idzie do przodu. Dodatkowe rundy daje tylko czlowiek (asf resume <zadanie> --odblokuj).
// Uzycie:
//   node sdk/petla.mjs <zadanie>                      historia rund zadania (takze: <projekt> <zadanie>)
//   node sdk/petla.mjs --decyzja <checkpoint.json> [--rundy N] [--stan <id>]   co zrobilaby petla na tym checkpoincie; bez sesji i bez kosztu
//   node sdk/petla.mjs --check                        definicje petli w workflows/*.json
// Kod wyjscia: 0 ok, 1 definicja bledna, 2 blad uzycia.
import { readFileSync, writeFileSync, mkdirSync, existsSync, rmSync, cpSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { czystaKopia, odciskKodu } from '../guardians/dowody.mjs';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const SUFIT_RUND = 3; // twardy sufit w kodzie: definicja z wiekszym maks_rund jest odrzucana
export const WYNIKI_RUNDY = ['NAPRAWIONE', 'NOWE_UWAGI', 'NIEUDANA'];
const TYPY_WYZWALACZY = ['dowod-naprawy', 'bramki', 'review-niezalezne', 'master-review'];
const posix = (p) => String(p ?? '').split(path.sep).join('/').replace(/\\/g, '/');
const gitS = (dir, ...a) => String(spawnSync('git', a, { cwd: dir, encoding: 'utf8', windowsHide: true, maxBuffer: 32 * 1024 * 1024 }).stdout ?? '');
/** ten sam skrot co guardians/bramki.mjs i sdk/review.mjs: HEAD + status + diff */
export const hashDrzewa = (dir) => createHash('sha256').update(gitS(dir, 'rev-parse', 'HEAD') + gitS(dir, 'status', '--porcelain', '--untracked-files=all') + gitS(dir, 'diff')).digest('hex').slice(0, 16);
const statusGit = (dir) => gitS(dir, 'status', '--porcelain', '--untracked-files=all').split(/\r?\n/).filter((l) => l.trim()).map((l) => /^(..)\s(.*)$/.exec(l)).filter(Boolean).map((m) => ({ kod: m[1], plik: m[2].replace(/^"|"$/g, '') }));

// ---------- definicja ----------
/** problemy bloku petla_poprawek w definicji workflow (pusta lista = ok; definicja bez bloku dziala jak przed E026) */
export function sprawdzPetle(def) {
  const P = def.petla_poprawek; const p = []; const stany = def.stany ?? [];
  if (!P) { for (const s of stany) if (s.tylko_w_rundzie || s.typ === 'dowod-naprawy') p.push(`${s.id}: stan rundy poprawek bez bloku petla_poprawek`); return p; }
  if (!(Number.isInteger(P.maks_rund) && P.maks_rund >= 1 && P.maks_rund <= SUFIT_RUND)) p.push(`petla_poprawek: maks_rund musi byc liczba od 1 do ${SUFIT_RUND} (jest ${P.maks_rund})`);
  if (!(P.budzet_usd > 0)) p.push('petla_poprawek: brak budzet_usd');
  const ids = stany.map((s) => s.id); const iOd = ids.indexOf(P.od);
  if (iOd < 0) { p.push(`petla_poprawek: nie ma stanu ${P.od}`); return p; }
  const od = stany[iOd]; const autorzy = [...new Set(stany.filter((s) => s.schemat === 'implementacja').map((s) => s.rola))];
  if (!autorzy.includes(od.rola)) p.push(`petla_poprawek: stan ${od.id} musi miec role autora zmiany (${autorzy.join(', ') || 'brak stanu implementacji'}), ma ${od.rola ?? 'brak roli'}`);
  if (od.rollback !== true) p.push(`petla_poprawek: stan ${od.id} musi miec rollback: true (nieudana proba wraca do migawki rundy)`);
  if (od.schemat !== 'poprawka') p.push(`petla_poprawek: stan ${od.id} musi miec schemat poprawka`);
  if (!od.tylko_w_rundzie) p.push(`petla_poprawek: stan ${od.id} musi miec tylko_w_rundzie: true`);
  if (!(Number.isInteger(od.maks_tur) && od.maks_tur >= 1)) p.push(`petla_poprawek: stan ${od.id} musi miec maks_tur (limit tur sesji poprawki)`);
  const iDn = stany.findIndex((s) => s.typ === 'dowod-naprawy');
  if (iDn < 0) p.push('petla_poprawek: po stanie poprawki nie ma stanu dowod-naprawy'); else if (iDn !== iOd + 1) p.push('petla_poprawek: stan dowod-naprawy musi stac zaraz po stanie poprawki'); else if (!stany[iDn].tylko_w_rundzie) p.push(`petla_poprawek: stan ${stany[iDn].id} musi miec tylko_w_rundzie: true`);
  if (!Array.isArray(P.wyzwalacze) || !P.wyzwalacze.length) p.push('petla_poprawek: brak listy wyzwalaczy');
  for (const w of P.wyzwalacze ?? []) {
    const i = ids.indexOf(w);
    if (i < 0) p.push(`petla_poprawek: wyzwalacz ${w} nie istnieje`); else if (i === iOd) p.push(`petla_poprawek: stan ${w} nie moze byc zarazem poczatkiem rundy i wyzwalaczem`); else if (i < iOd) p.push(`petla_poprawek: wyzwalacz ${w} lezy przed stanem ${P.od}`); else if (!TYPY_WYZWALACZY.includes(stany[i].typ)) p.push(`petla_poprawek: wyzwalacz ${w} nie jest sprawdzeniem (${TYPY_WYZWALACZY.join(', ')})`);
  }
  for (const [i, s] of stany.entries()) if (s.tylko_w_rundzie && i !== iOd && i !== iDn) p.push(`${s.id}: tylko_w_rundzie maja tylko stan poprawki i dowod naprawy`);
  return p;
}
export const indeksOd = (def) => (def.stany ?? []).findIndex((s) => s.id === def.petla_poprawek?.od);
/** pierwszy stan po dowodzie naprawy: stad powtarzaja sie sprawdzenia, gdy lista jest pusta */
export const indeksSprawdzen = (def) => (def.stany ?? []).findIndex((s) => s.typ === 'dowod-naprawy') + 1;
/** Stany do powtorzenia po poprawce: wszystkie od poczatku rundy do konca. E027 podmieni te jedna funkcje na wynik porownania odciskow. */
export const doPowtorzenia = (def, cp, od = indeksOd(def)) => (def.stany ?? []).slice(od).map((s) => s.id);

// ---------- stan petli w checkpoincie ----------
export function przygotujPetle(def, cp) {
  const P = def.petla_poprawek;
  cp.petla ??= { maks_rund: P.maks_rund, dozwolone: P.maks_rund, budzet_usd: P.budzet_usd, runda: 0, koszt: 0, wynik: null, rundy: [], odblokowania: [], eskalacja: null };
  return cp.petla;
}
/** otwarta runda (obiekt z cp.petla.rundy) albo null */
export const rundaOtwarta = (cp) => { const R = cp?.petla?.rundy?.at(-1); return R && R.wynik == null ? R : null; };
export const dozwolone = (def, cp) => cp?.petla?.dozwolone ?? def.petla_poprawek?.maks_rund ?? 0;
const wszystkieProby = (cp) => Object.entries(cp?.stany ?? {}).flatMap(([id, s]) => [...(s.proby_poprzednie ?? []), ...(s.proby ?? [])].filter(Boolean).map((p) => ({ stan: id, ...p })));
/** koszt sesji uruchomionych w rundach (budzet SDK dotyczy jednego wywolania, wiec budzet petli liczy silnik); nr = jedna runda */
export const kosztPetli = (cp, nr = null) => Number(wszystkieProby(cp).filter((p) => (nr == null ? p.runda >= 1 : p.runda === nr)).reduce((a, p) => a + (p.koszt ?? 0), 0).toFixed(4));
/** --rundy N: od tej chwili najwyzej N kolejnych rund; flaga moze limit tylko obnizyc */
export function ograniczRundy(def, cp, n) {
  if (!(Number.isInteger(n) && n >= 1)) return { dozwolone: dozwolone(def, cp), ostrzezenie: '--rundy: podaj liczbe calkowita >= 1; flaga pominieta' };
  const P = przygotujPetle(def, cp); const obecne = P.dozwolone; const chce = P.runda + n;
  if (chce > obecne) return { dozwolone: obecne, ostrzezenie: `--rundy ${n}: do wykorzystania zostalo ${Math.max(0, obecne - P.runda)}; flaga moze limit tylko obnizyc, zostaje ${obecne}` };
  P.dozwolone = chce; return { dozwolone: chce, ostrzezenie: null };
}

// ---------- lista poprawek ----------
/**
 * Co z wyniku stanu nadaje sie dla developera (lista), a co idzie od razu do czlowieka (doCzlowieka).
 * Zwraca null, gdy wynik nie nalezy do petli (np. audyt niewazny albo stan bez wyniku).
 */
export function doPoprawy(stan, s, { runda = null, zadanie = 'zadanie' } = {}) {
  const lista = [], doCzlowieka = []; const typ = stan.typ ?? stan.schemat;
  if (typ === 'review-niezalezne') {
    const w = s?.review; if (!w || w.werdykt !== 'POPRAWKI') return null; // review niewazne to nie problem kodu: zadanie zostaje zatrzymane jak przed E026
    for (const u of w.uwagi ?? []) {
      if (u.status === 'DO_CZLOWIEKA') doCzlowieka.push(`uwaga ${u.id} nie ma rozstrzygajacego testu: ${u.tytul}`);
      if (u.status === 'POTWIERDZONA') lista.push({ z: `review:${u.id}`, plik: u.plik, linia: u.linia, kryterium: u.test?.kryterium ?? u.kryterium ?? null, tytul: u.tytul, wywolanie: u.wywolania ?? null, oczekiwane: u.oczekiwane ?? null,
        test: u.test?.plik ? { klasa: path.posix.basename(posix(u.test.plik), '.java'), plik: `review/${zadanie}/${posix(u.test.plik)}` } : null });
    }
    return { lista, doCzlowieka };
  }
  if (typ === 'bramki') {
    const b = s?.bramki; if (!b) return null;
    for (const x of (b.bramki ?? []).filter((y) => y.status === 'FAIL')) {
      if (x.id === 'sekrety') doCzlowieka.push(`bramka sekrety: ${(x.dowod ?? [])[1] ?? (x.dowod ?? [])[0] ?? 'trafienie'} (sekret usuwa i uniewaznia czlowiek)`);
      else lista.push({ z: `bramka:${x.id}`, plik: null, linia: null, kryterium: null, tytul: `bramka ${x.id} nie przechodzi: ${(x.dowod ?? [])[0] ?? ''}`.trim(), szczegoly: (x.dowod ?? []).slice(0, 4), test: null });
    }
    return { lista, doCzlowieka };
  }
  if (typ === 'master-review') {
    const m = s?.master; if (!m || m.werdykt !== 'POPRAWKI') return null; // NIEWAZNY to nie problem kodu: asf master <zadanie>
    if (!Array.isArray(m.ustalenia_typ)) { doCzlowieka.push('ustalenia master review bez typu (audyt sprzed 0.26.0): powtorz audyt (asf master)'); return { lista, doCzlowieka }; }
    for (const u of m.ustalenia_typ) {
      if (u.typ === 'kryterium-bez-testu') doCzlowieka.push(`kryterium ${u.nr} nie ma testu (testy wymagan pisze czlowiek)`);
      else lista.push({ z: `master:${u.typ}${u.nr ? `-${u.nr}` : u.punkt ? `-${u.punkt}` : ''}`, plik: u.plik ?? null, linia: u.linia ?? null, kryterium: u.nr ?? null, tytul: u.tekst, test: null });
    }
    return { lista, doCzlowieka };
  }
  if (typ === 'dowod-naprawy') { // pozycje, ktorych test po poprawce nadal nie przechodzi
    if (!runda) return null;
    const zle = new Set((runda.dowod_naprawy ?? []).filter((x) => x.klasa && x.po !== 'PASS').map((x) => x.id));
    for (const x of runda.lista ?? []) if (zle.has(x.id)) { const { id, ...reszta } = x; lista.push({ ...reszta, poprzednio: `${id} w rundzie ${runda.nr}` }); }
    return { lista, doCzlowieka };
  }
  if (typ === 'poprawka') { // stan poprawki: proby wyczerpane albo raport, ktorego nie wolno ponawiac
    if (!runda) return null;
    const ost = (s?.proby ?? []).at(-1); const r = /^odrzucony/.test(ost?.wynik ?? '') ? s?.raport_odrzucony : null;
    if (r?.status === 'BLOKADA') doCzlowieka.push(`developer zglosil blokade: ${(r.uwagi ?? [])[0] ?? 'bez opisu'}`);
    for (const x of r?.poprawki ?? []) if (x.status === 'SPORNA') doCzlowieka.push(`pozycja ${x.id} sporna: ${x.dowod}`);
    for (const x of runda.lista ?? []) { const { id, ...reszta } = x; lista.push({ ...reszta, poprzednio: `${id} w rundzie ${runda.nr}` }); }
    return { lista, doCzlowieka };
  }
  return null;
}

/**
 * Co robi petla po wyniku stanu `stanId`: { ruch: 'RUNDA' | 'ESKALACJA' | 'BRAK', rodzaj, powod, lista, doCzlowieka, nr, dozwolone }.
 * Czysta funkcja: czyta definicje i checkpoint, niczego nie zmienia. `z0` = gotowa lista (po odblokowaniu przez czlowieka: otwarte pozycje z eskalacji).
 */
export function decyzja(def, cp, stanId, z0 = null) {
  const P = def.petla_poprawek; const brak = (powod) => ({ ruch: 'BRAK', powod, lista: [], doCzlowieka: [] });
  if (!P) return brak('workflow bez petli poprawek');
  if (![P.od, ...(P.wyzwalacze ?? [])].includes(stanId)) return brak(`stan ${stanId} nie jest wyzwalaczem petli`);
  const stan = def.stany.find((s) => s.id === stanId); const z = z0 ?? doPoprawy(stan, cp.stany?.[stanId], { runda: rundaOtwarta(cp), zadanie: cp.zadanie });
  if (!z) return brak('wynik stanu nie nalezy do petli');
  const runda = cp.petla?.runda ?? 0; const dozw = dozwolone(def, cp); const koszt = kosztPetli(cp); const budzet = cp.petla?.budzet_usd ?? P.budzet_usd;
  if (z.doCzlowieka.length) return { ruch: 'ESKALACJA', rodzaj: 'nie-dla-developera', powod: `sprawa nie dla developera: ${z.doCzlowieka[0]}${z.doCzlowieka.length > 1 ? ` (+${z.doCzlowieka.length - 1})` : ''}`, ...z };
  if (!z.lista.length) return brak('nie ma pozycji do poprawy');
  if (runda >= dozw) return { ruch: 'ESKALACJA', rodzaj: 'limit-rund', powod: `limit rund: wykonano ${runda} z ${dozw}`, ...z };
  if (koszt >= budzet) return { ruch: 'ESKALACJA', rodzaj: 'budzet-petli', powod: `budzet petli: wydano ${koszt.toFixed(2)} z ${budzet} USD`, ...z };
  return { ruch: 'RUNDA', nr: runda + 1, dozwolone: dozw, ...z };
}

// ---------- runda ----------
/** stany od indeksu `od` wracaja do stanu "nowy"; proby przechodza do historii (ten sam mechanizm co --odblokuj z E018), stare wyniki znikaja */
export function zerujStany(def, cp, od) {
  for (const id of doPowtorzenia(def, cp, od)) {
    const s = cp.stany?.[id]; if (!s) continue;
    s.proby_poprzednie = [...(s.proby_poprzednie ?? []), ...(s.proby ?? [])]; s.proby = []; s.status = 'nowy';
    for (const k of ['raport', 'raport_odrzucony', 'review', 'master', 'bramki', 'dowody', 'dowod_naprawy', 'rozbieznosc']) delete s[k];
  }
}
/** Otwiera runde: licznik + 1, lista z identyfikatorami P1..Pn, stany od poprawki do konca wyzerowane. `przed` = wynik testow pozycji przed poprawka. */
export function otworzRunde(def, cp, { lista, wyzwalacz, teraz = new Date().toISOString(), limity = null, przed = [] }) {
  const P = przygotujPetle(def, cp); const nr = P.runda + 1; P.runda = nr; P.wynik = null; P.eskalacja = null; P.puste = 0;
  const R = { nr, start: teraz, koniec: null, wyzwalacz, limity, lista: lista.map((x, i) => ({ id: `P${i + 1}`, ...x })), migawka: null, dowod_naprawy: [], wynik: null, koszt: 0 };
  R.dowod_naprawy = R.lista.map((x) => { const w = przed.find((y) => y.z === x.z); return { id: x.id, klasa: x.test?.klasa ?? null, polecenie: w?.polecenie ?? null, przed: x.test?.plik ? w?.status ?? null : 'BEZ_TESTU', rekord_przed: w?.rekord ?? null, po: null, rekord_po: null, exit: null }; });
  P.rundy.push(R); zerujStany(def, cp, indeksOd(def));
  return R;
}
export function zamknijRunde(cp, R, wynik, { teraz = new Date().toISOString(), hash = null } = {}) {
  if (!WYNIKI_RUNDY.includes(wynik)) throw new Error(`nieznany wynik rundy ${wynik}`);
  R.koniec = teraz; R.wynik = wynik; R.koszt = kosztPetli(cp, R.nr); if (hash) R.hash_po = hash; cp.petla.koszt = kosztPetli(cp); if (wynik === 'NAPRAWIONE') cp.petla.wynik = 'NAPRAWIONE';
  return R;
}
/** czlowiek po eskalacji: limit rund = biezaca runda + maks_rund, budzet petli = wydane + budzet; historia rund i eskalacji zostaje */
export function odblokujPetle(def, cp, { kiedy = new Date().toISOString(), kto = 'czlowiek' } = {}) {
  const D = def.petla_poprawek; const P = przygotujPetle(def, cp); const e = P.eskalacja; const przed = P.dozwolone;
  P.dozwolone = P.runda + D.maks_rund; P.budzet_usd = Number((kosztPetli(cp) + D.budzet_usd).toFixed(4));
  P.odblokowania.push({ kiedy, kto, po_rundzie: P.runda, limit_przed: przed, limit_po: P.dozwolone, rund: D.maks_rund });
  if (e) P.eskalacje = [...(P.eskalacje ?? []), e];
  P.eskalacja = null; P.wynik = null; P.puste = 0; cp.wynik = null; cp.powod = null;
  return { eskalacja: e, poprzednio: przed, dozwolone: P.dozwolone };
}
export function eskaluj(cp, { rodzaj, powod, stan, otwarte = [], doCzlowieka = [], kiedy = new Date().toISOString(), plik = null, polecenia = [] }) {
  cp.petla.eskalacja = { kiedy, rodzaj, powod, stan, runda: cp.petla.runda, otwarte, do_czlowieka: doCzlowieka, plik, polecenia };
  cp.petla.wynik = 'ESKALACJA'; cp.wynik = 'ESKALACJA'; cp.powod = powod;
  return cp.petla.eskalacja;
}

// ---------- migawka drzewa roboczego ----------
/** Kopia zmienionych i nowych plikow (bajt w bajt) + diff do czytania. Zmiana z implementacji nie jest commitowana, wiec cofniecie do HEAD by ja skasowalo. */
export function migawka(dir, cel) {
  rmSync(cel, { recursive: true, force: true }); mkdirSync(path.join(cel, 'pliki'), { recursive: true });
  const pliki = [], usuniete = [];
  for (const { plik: p0 } of statusGit(dir)) {
    let plik = p0; if (plik.includes(' -> ')) { const [stary, nowy] = plik.split(' -> '); usuniete.push(stary); plik = nowy; }
    const src = path.join(dir, plik);
    if (existsSync(src)) { const dst = path.join(cel, 'pliki', plik); mkdirSync(path.dirname(dst), { recursive: true }); cpSync(src, dst, { recursive: true }); pliki.push(posix(plik)); } else usuniete.push(posix(plik));
  }
  writeFileSync(path.join(cel, 'zmiana.diff'), gitS(dir, 'diff', 'HEAD'));
  const m = { sha: gitS(dir, 'rev-parse', 'HEAD').trim(), hash: hashDrzewa(dir), drzewo: odciskKodu(dir).drzewo, pliki, usuniete, kiedy: new Date().toISOString() };
  writeFileSync(path.join(cel, 'migawka.json'), JSON.stringify(m, null, 1) + '\n');
  return m;
}
/** Katalog projektu wraca do stanu z migawki: najpierw do commita migawki, potem pliki z kopii. Zwraca { ok, cofniete, drzewo }. */
export function przywroc(dir, cel, m) {
  const cofniete = [];
  if (gitS(dir, 'rev-parse', 'HEAD').trim() === m.sha && odciskKodu(dir).drzewo === m.drzewo) return { ok: true, cofniete: ['sesja niczego nie zmienila'], drzewo: m.drzewo }; // nic do cofania: nie udajemy, ze cos przywrocono
  if (gitS(dir, 'rev-parse', 'HEAD').trim() !== m.sha) { spawnSync('git', ['reset', '-q', '--hard', m.sha], { cwd: dir }); cofniete.push(`reset do ${m.sha.slice(0, 7)}`); }
  else spawnSync('git', ['reset', '-q'], { cwd: dir }); // indeks jak w commicie; pliki zostaja
  for (const { kod, plik } of statusGit(dir)) {
    if (kod === '??') { rmSync(path.join(dir, plik), { recursive: true, force: true }); cofniete.push(`usunieto ${posix(plik)}`); }
    else { spawnSync('git', ['checkout', '--', plik], { cwd: dir }); cofniete.push(`przywrocono ${posix(plik)}`); }
  }
  for (const plik of m.pliki ?? []) { const dst = path.join(dir, plik); mkdirSync(path.dirname(dst), { recursive: true }); cpSync(path.join(cel, 'pliki', plik), dst, { recursive: true }); }
  for (const plik of m.usuniete ?? []) rmSync(path.join(dir, plik), { recursive: true, force: true });
  const drzewo = odciskKodu(dir).drzewo;
  return { ok: drzewo === m.drzewo, cofniete, drzewo };
}

// ---------- dowod naprawy ----------
/** Kopiuje testy pozycji do katalogu rundy (kolejne review kasuje review/<zadanie>/testy). Pozycja, ktorej testu nie ma na dysku, zostaje bez testu. */
export function przygotujTesty(lista, runtime, katRundy) {
  return lista.map((x) => {
    if (!x.test?.plik) return { ...x, test: null };
    const src = path.join(runtime, x.test.plik); if (!existsSync(src)) return { ...x, test: null, uwaga: `test ${x.test.klasa} nie istnieje na dysku (${x.test.plik})` };
    const dst = path.join(katRundy, `${x.test.klasa}.java`);
    if (path.resolve(src) !== path.resolve(dst)) { mkdirSync(katRundy, { recursive: true }); cpSync(src, dst); }
    return { ...x, test: { klasa: x.test.klasa, plik: posix(path.relative(runtime, dst)) } };
  });
}
/** prawdziwe uruchomienie: czysta kopia projektu, testy pozycji dolozone do src/test, runner bramek z filtrem; rekord dowodu ze zrodlem "naprawa" (E025) */
export function uruchomTesty({ projekt, zadanie, projektDir, runtime, testy }) {
  const kopia = path.join(runtime, 'petla', zadanie, 'kopia');
  try {
    czystaKopia(projektDir, kopia);
    for (const t of testy) {
      const kod = readFileSync(t.plik, 'utf8'); const pakiet = /^\s*package\s+([\w.]+)\s*;/m.exec(kod)?.[1] ?? '';
      const dst = path.join(kopia, 'src', 'test', 'java', ...pakiet.split('.').filter(Boolean), `${t.klasa}.java`); mkdirSync(path.dirname(dst), { recursive: true }); writeFileSync(dst, kod);
    }
    const r = spawnSync(process.execPath, [path.join(root, 'guardians', 'bramki.mjs'), projekt, '--zadanie', zadanie, '--katalog', kopia, '--zrodlo', 'naprawa', '--tylko', 'testy', '--filtr', testy.map((t) => t.klasa).join(','), '--json'], { cwd: root, encoding: 'utf8', windowsHide: true, maxBuffer: 32 * 1024 * 1024 });
    let w = null; try { w = JSON.parse(r.stdout); } catch {}
    const b = w?.bramki?.[0]; const klasy = {};
    for (const k of b?.surefire?.klasy ?? []) { const [n, l] = String(k).split(':'); const [t, f, e] = String(l).split('/').map(Number); klasy[n] = { tests: t, failures: f, errors: e }; }
    return { polecenie: b?.polecenie ?? `mvnw test -Dtest=${testy.map((t) => t.klasa).join(',')}`, exit: b?.exit ?? null, rekord: b?.rekord ?? null, klasy, dowod: b?.dowod ?? [String(r.stderr ?? '').trim().slice(-200)] };
  } finally { rmSync(kopia, { recursive: true, force: true, maxRetries: 5 }); }
}
/**
 * Test kazdej pozycji z listy na biezacym drzewie. Zwraca { wpisy: [{ z, id, klasa, status: PASS | FAIL | BRAK | BEZ_TESTU, rekord, polecenie, exit, komunikat }], rekord }.
 * PASS = test wykonal sie i przeszedl; BRAK = test sie nie wykonal (np. nie kompiluje sie) i nie dowodzi niczego.
 */
export function dowodNaprawy({ projekt, zadanie, projektDir, runtime, profil = 'java-spring', lista, uruchom = uruchomTesty }) {
  const zT = profil === 'java-spring' ? lista.filter((x) => x.test?.plik) : [];
  const wpisy = lista.filter((x) => !zT.includes(x)).map((x) => ({ z: x.z, id: x.id ?? null, klasa: null, status: 'BEZ_TESTU', rekord: null, polecenie: null, exit: null, komunikat: null }));
  if (!zT.length) return { wpisy, rekord: null };
  const r = uruchom({ projekt, zadanie, projektDir, runtime, testy: zT.map((x) => ({ klasa: x.test.klasa, plik: path.join(runtime, x.test.plik) })) });
  for (const x of zT) {
    const k = r.klasy?.[x.test.klasa]; const status = !k || !(k.tests > 0) ? 'BRAK' : k.failures + k.errors > 0 ? 'FAIL' : 'PASS';
    wpisy.push({ z: x.z, id: x.id ?? null, klasa: x.test.klasa, status, rekord: r.rekord ?? null, polecenie: r.polecenie, exit: r.exit, komunikat: status === 'PASS' ? null : (r.dowod ?? []).find((l) => !/^Tests run:/.test(l)) ?? (r.dowod ?? [])[0] ?? null });
  }
  return { wpisy, rekord: r.rekord ?? null };
}
/** wynik testow po poprawce wpisany do rundy; zwraca pozycje, ktorych test nadal nie przechodzi */
export function zapiszDowodNaprawy(R, wpisy) {
  for (const w of wpisy) { const d = R.dowod_naprawy.find((x) => x.id === w.id); if (!d) continue; d.po = w.status; d.rekord_po = w.rekord; d.exit = w.exit; d.polecenie = w.polecenie ?? d.polecenie; if (w.komunikat) d.komunikat = String(w.komunikat).slice(0, 240); }
  return R.dowod_naprawy.filter((x) => x.klasa && x.po !== 'PASS');
}

// ---------- raporty dla czlowieka ----------
const usd = (x) => `${Number(x ?? 0).toFixed(2)} USD`;
const probyRundy = (cp, id, nr) => wszystkieProby(cp).filter((p) => p.stan === id && p.runda === nr);
const kr = (t, n = 96) => { const x = String(t ?? '').replace(/\s+/g, ' ').trim(); return x.length > n ? x.slice(0, n - 1) + '…' : x; };
/** historia petli do terminala (asf petla <zadanie>) */
export function pokaz(cp, def = null) {
  const P = cp.petla; if (!P) return [`petla: ${cp.zadanie} · petla poprawek nie byla uruchamiana (wynik zadania: ${cp.wynik ?? 'w toku'})`];
  const od = def?.petla_poprawek?.od ?? 'poprawka';
  const L = [`petla: ${cp.zadanie} · rundy ${P.runda} z ${P.dozwolone} · koszt petli ${usd(kosztPetli(cp))} z ${P.budzet_usd} · wynik ${P.wynik ?? (rundaOtwarta(cp) ? 'runda w toku' : cp.wynik ?? '-')}`];
  const zdarzenia = [...P.rundy.map((R) => ({ t: R.start, R })), ...(P.odblokowania ?? []).map((o) => ({ t: o.kiedy, o })), ...[...(P.eskalacje ?? []), P.eskalacja].filter(Boolean).map((e) => ({ t: e.kiedy, e }))].sort((a, b) => String(a.t).localeCompare(String(b.t)));
  for (const z of zdarzenia) {
    if (z.o) { L.push(`  odblokowanie · ${z.o.kto} · limit rund ${z.o.limit_przed} -> ${z.o.limit_po}`); continue; }
    if (z.e) { L.push(`  ESKALACJA · ${kr(z.e.powod, 110)}`); continue; }
    const R = z.R; const pp = probyRundy(cp, od, R.nr);
    L.push(`  runda ${R.nr} · wyzwalacz ${R.wyzwalacz?.stan ?? '-'} (${kr(R.wyzwalacz?.werdykt ?? '-', 40)}) · lista ${R.lista.length} · ${R.wynik ?? 'w toku'} · ${usd(kosztPetli(cp, R.nr))} · proby poprawki ${pp.length}${pp.length ? ` (${pp.map((p) => kr(String(p.wynik ?? 'w toku').split(':')[0], 30)).join(', ')})` : ''}`);
    for (const x of R.lista) {
      const d = R.dowod_naprawy.find((y) => y.id === x.id);
      L.push(`    ${x.id} ${x.z}${x.plik ? ` · ${x.plik.split('/').pop()}:${x.linia}` : ''}${x.kryterium ? ` · kryterium ${x.kryterium}` : ''} · ${kr(x.tytul, 70)}`);
      L.push(`       dowod naprawy: ${d?.klasa ? `${d.klasa} · przed ${d.przed ?? '-'}${d.rekord_przed ? ` (${d.rekord_przed})` : ''} -> po ${d.po ?? 'nie uruchomiono'}${d.rekord_po ? ` (${d.rekord_po})` : ''}` : 'bez testu: naprawe sprawdzaja bramki i review'}`);
    }
  }
  return L;
}
/** nazwa otwartej pozycji eskalacji taka, jak w raporcie: numer z ostatniej rundy (P1) albo zrodlo, gdy pozycja nie weszla do rundy */
export const nazwaPozycji = (cp, x) => cp?.petla?.rundy?.at(-1)?.lista?.find((y) => y.z === x.z)?.id ?? x.z;
/**
 * E030 (ADR 0030): czlowiek zalatwil otwarta pozycje poza petla (np. dopisal brakujacy test wymagania) i zdejmuje ja z listy.
 * Czysta funkcja: { lista: pozycje, ktore zostaja, zdjete: nazwy zdjetych, nieznane: nazwy, ktorych nie ma wsrod otwartych }.
 */
export function zdejmijZalatwione(cp, otwarte, nazwy) {
  const chce = [...new Set((nazwy ?? []).map((n) => String(n).trim()).filter(Boolean))]; const zdjete = [];
  const lista = (otwarte ?? []).filter((x) => { const n = nazwaPozycji(cp, x); if (!chce.includes(n)) return true; zdjete.push(n); return false; });
  return { lista, zdjete, nieznane: chce.filter((n) => !zdjete.includes(n)) };
}
/** raport eskalacji (Markdown): powod, rundy, otwarte pozycje, stan drzewa, ruchy czlowieka */
export function raportEskalacji(cp, { def = null, diffStat = '', cel = cp.zadanie } = {}) {
  const P = cp.petla; const e = P.eskalacja; const od = def?.petla_poprawek?.od ?? 'poprawka'; const L = [];
  L.push(`# Eskalacja: ${cp.zadanie}`, '', `**Powód:** ${e.powod}.`, '', `Pętla poprawek zatrzymała się po rundzie ${e.runda} (limit ${P.dozwolone}) i oddaje sprawę człowiekowi. Katalog projektu zostaje taki, jaki jest po ostatniej rundzie.`, '', '## Rundy', '');
  if (P.rundy.length) {
    L.push('| runda | wyzwalacz | lista | próby poprawki | wynik | koszt |', '|---|---|---|---|---|---|');
    for (const R of P.rundy) { const pp = probyRundy(cp, od, R.nr); L.push(`| ${R.nr} | ${R.wyzwalacz?.stan ?? '-'}: ${kr(R.wyzwalacz?.werdykt ?? '-', 30)} | ${R.lista.map((x) => x.id).join(', ')} | ${pp.length}${pp.length ? ` (${pp.map((p) => kr(String(p.wynik ?? '-').split(':')[0], 30)).join(', ')})` : ''} | ${R.wynik ?? 'w toku'} | ${usd(kosztPetli(cp, R.nr))} |`); }
  } else L.push('Żadna runda nie została otwarta.');
  L.push('', `Koszt pętli razem: ${usd(kosztPetli(cp))} (budżet ${P.budzet_usd} USD).`, '', '## Otwarte pozycje', '');
  const R = P.rundy.at(-1);
  for (const x of e.otwarte ?? []) {
    const poz = R?.lista.find((y) => y.z === x.z); const d = poz ? R.dowod_naprawy.find((y) => y.id === poz.id) : null;
    L.push(`- **${poz?.id ?? x.z}** (${x.z}${x.kryterium ? `, kryterium ${x.kryterium}` : ''})${x.plik ? ` \`${x.plik}:${x.linia}\`` : ''}: ${x.tytul}`);
    if (x.test?.plik) L.push(`  - test: \`${x.test.plik}\` · przed poprawką ${d?.przed ?? '-'}${d?.rekord_przed ? ` (rekord ${d.rekord_przed})` : ''} · po poprawce ${d?.po ?? 'nie uruchomiono'}${d?.rekord_po ? ` (rekord ${d.rekord_po})` : ''}`);
  }
  for (const x of e.do_czlowieka ?? []) L.push(`- do człowieka: ${x}`);
  if (!(e.otwarte ?? []).length && !(e.do_czlowieka ?? []).length) L.push('brak');
  L.push('', '## Stan katalogu projektu', '', '```', (diffStat || 'git diff --stat: bez zmian względem HEAD').trimEnd(), '```');
  if (R?.migawka) L.push('', `Migawka sprzed rundy ${R.nr}: \`${R.migawka.katalog}\` (kopie plików i \`zmiana.diff\`).`);
  L.push('', '## Co możesz zrobić', '',
    `1. Dać pętli nowe rundy: \`node scripts/asf.mjs resume ${cel} --odblokuj\``,
    `2. Odrzucić uwagę własną decyzją (decyzja zostaje w checkpoincie): \`node scripts/asf.mjs resume ${cel} --rozstrzygnij U1=odrzucona\``,
    `3. Poprawić ręcznie i uruchomić same sprawdzenia: popraw kod, potem \`node scripts/asf.mjs resume ${cel} --odblokuj\`. Pętla najpierw uruchomi testy otwartych pozycji; zielone odpadają z listy, a przy pustej liście sprawdzenia idą od bramek bez zużycia rundy.`,
    `4. Pozycję bez testu załatwić samemu (na przykład dopisać brakujący test wymagania) i zdjąć ją z listy: \`node scripts/asf.mjs resume ${cel} --odblokuj --zalatwione P1 --powod "<co zrobiłeś>"\`. Sprawdzenia idą wtedy od bramek, a decyzja zostaje w checkpoincie.`, '');
  return L.join('\n');
}

// ---------- polecenie ----------
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await cli();
async function cli() {
  const args = process.argv.slice(2); const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
  const info = (m) => console.log(`petla: ${m}`);
  const czytajDef = (nazwa) => JSON.parse(readFileSync(path.join(root, 'workflows', `${nazwa}.json`), 'utf8'));
  if (args.includes('--check')) {
    let zle = 0, ile = 0;
    for (const f of readdirSync(path.join(root, 'workflows')).filter((x) => x.endsWith('.json'))) {
      const d = JSON.parse(readFileSync(path.join(root, 'workflows', f), 'utf8')); const p = sprawdzPetle(d);
      if (p.length) { zle++; for (const x of p) info(`${f}: ${x}`); continue; }
      if (!d.petla_poprawek) continue; ile++;
      const P = d.petla_poprawek; const od = d.stany[indeksOd(d)];
      info(`${f}: runda od stanu ${P.od} (rola ${od.rola}, limit ${od.maks_tur} tur, ${od.maks_prob} proby) · wyzwalacze ${P.wyzwalacze.join(', ')} · limit ${P.maks_rund} rund (sufit ${SUFIT_RUND}) · budzet ${P.budzet_usd} USD · powtarzane stany ${doPowtorzenia(d).length} ok`);
    }
    if (!zle && !ile) { info('zaden workflow nie ma bloku petla_poprawek'); process.exit(1); }
    process.exit(zle ? 1 : 0);
  }
  if (args.includes('--decyzja')) {
    const plik = opt('--decyzja'); if (!plik || !existsSync(plik)) { info(`--decyzja: nie ma pliku ${plik ?? '(brak)'}`); process.exit(2); }
    const cp = JSON.parse(readFileSync(plik, 'utf8')); const def = czytajDef(cp.workflow ?? 'zadanie'); const stan = opt('--stan') ?? cp.petla?.eskalacja?.stan ?? cp.stan_biezacy;
    if (opt('--rundy')) { const o = ograniczRundy(def, cp, Number(opt('--rundy'))); info(o.ostrzezenie ?? `limit rund na tym checkpoincie: ${o.dozwolone}`); }
    const d = decyzja(def, cp, stan);
    info(`${cp.zadanie} · stan ${stan} · wykonane rundy ${cp.petla?.runda ?? 0} z ${dozwolone(def, cp)} · koszt petli ${usd(kosztPetli(cp))}`);
    info(`decyzja: ${d.ruch}${d.ruch === 'RUNDA' ? ` ${d.nr} z ${d.dozwolone}` : ''}${d.powod ? ` · ${d.powod}` : ''}`);
    d.lista.forEach((x, i) => console.log(`  P${i + 1} ${x.z}${x.plik ? ` · ${x.plik.split('/').pop()}:${x.linia}` : ''}${x.kryterium ? ` · kryterium ${x.kryterium}` : ''} · ${kr(x.tytul, 80)}${x.test ? ` · test ${x.test.klasa}` : ' · bez testu'}`));
    for (const x of d.doCzlowieka) console.log(`  do czlowieka: ${kr(x, 110)}`);
    info('zadna sesja nie zostala uruchomiona; koszt 0 USD'); process.exit(0);
  }
  const poz = args.filter((a) => !a.startsWith('--'));
  if (!poz.length) { console.log('uzycie: node sdk/petla.mjs <zadanie> | <projekt> <zadanie> | --decyzja <checkpoint.json> [--rundy N] [--stan id] | --check'); process.exit(2); }
  const { czytajRejestr, routuj } = await import('../.claude/hooks/routing.mjs'); const rejestr = czytajRejestr(path.join(root, 'registry', 'projects.yaml'));
  let projekt = poz[0], zadanie = poz[1];
  if (!rejestr[projekt]) { const r = routuj(poz[0], rejestr, { root }); if (!r.ok) { info(`ODMOWA routingu: ${r.powod}`); process.exit(2); } projekt = r.projekt; zadanie = poz[0]; }
  if (!zadanie) { info('podaj numer zadania'); process.exit(2); }
  const plikCp = path.resolve(root, '..', 'runtime', projekt, 'workflow', `${zadanie}.json`); if (!existsSync(plikCp)) { info(`brak checkpointu ${zadanie} w projekcie ${projekt}`); process.exit(2); }
  const cp = JSON.parse(readFileSync(plikCp, 'utf8')); let def = null; try { def = czytajDef(cp.workflow ?? 'zadanie'); } catch {}
  for (const l of pokaz(cp, def)) console.log(l);
  process.exit(0);
}
