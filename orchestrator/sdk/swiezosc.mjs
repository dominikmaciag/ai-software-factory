// swiezosc.mjs - swiezosc akceptacji (E027, ADR 0027): akceptacja dotyczy jednej wersji kodu, wymagan i regul, a nie zadania.
// W chwili akceptacji silnik zapisuje ODCISK: trzy skroty policzone z tresci na dysku. Kazde miejsce, ktore pyta "czy to zatwierdzone",
// liczy odcisk od nowa i porownuje; wyniku nie przechowujemy jako flagi. Reguly (co jest wymaganiem, regula, plikiem nieistotnym
// i dokad wraca zadanie) leza w swiezosc/reguly.json. Bez modelu i bez Agent SDK: z tego pliku korzystaja silnik, asf, serwer MCP i hooki.
// Uzycie:
//   node sdk/swiezosc.mjs <zadanie>                       czy akceptacja jest swieza: trzy wartosci z akceptacji i z dysku, zmienione pliki
//   node sdk/swiezosc.mjs <zadanie> --zatwierdz [-m "…"]  commit tylko dla wersji, ktora ma akceptacje (asf zatwierdz)
//   node sdk/swiezosc.mjs --check                         spojnosc swiezosc/reguly.json z rejestrem profili i definicjami workflow
// Kod wyjscia: 0 akceptacja swieza (albo zatwierdzono), 1 nieaktualna, brak akceptacji albo odmowa, 2 blad uzycia.
import { readFileSync, writeFileSync, renameSync, existsSync, readdirSync, rmSync, mkdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { odciskWydania } from '../guardians/dowody.mjs';
import { czytajRejestr, routuj } from '../.claude/hooks/routing.mjs';

/** Odcisk akceptacji: czego dokladnie dotyczy slowo "zatwierdzone". O waznosci decyduja trzy wartosci: kod, wymagania, reguly. */
export function odcisk(projekt, zadanie) {
  const stan = drzewoGita(projekt.dir);                 // Git liczy jeden skrot z tresci wszystkich plikow
  const pliki = plikiDrzewa(projekt.dir, stan.drzewo);  // sciezka i skrot kazdego pliku z tego drzewa
  const z = (kat) => pliki.filter((p) => kategoriaPliku(p.sciezka, projekt.profil) === kat);
  return {
    drzewo: stan.drzewo,
    baza: stan.commit,
    kod: skrot(z('kod')),
    wymagania: skrot([zadanie.tresc, zadanie.kryteria, z('wymagania')]),
    reguly: skrot([projekt.wersja, projekt.konfiguracja, z('reguly')]),
    kiedy: new Date().toISOString(),
  };
}

// ---------- czesci odcisku ----------
export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const TRZY = ['kod', 'wymagania', 'reguly'];
export const KONTROLNE = ['bramki', 'dowody', 'review-niezalezne', 'master-review'];
const g = (dir, a, o = {}) => spawnSync('git', a, { cwd: dir, encoding: 'utf8', windowsHide: true, maxBuffer: 64 * 1024 * 1024, ...o });
export const skrot = (x) => createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0, 16);
/** Drzewo Gita z tresci katalogu roboczego (pliki sledzone i nowe spoza .gitignore). Tymczasowy indeks: indeks projektu zostaje nietkniety.
 *  Ta sama tresc daje te sama wartosc przed commitem i po nim: po commicie rowna sie `git rev-parse "HEAD^{tree}"`. */
export function drzewoGita(dir) {
  const idx = path.join(os.tmpdir(), `asf-odcisk-${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`); const env = { ...process.env, GIT_INDEX_FILE: idx };
  let drzewo = '';
  try { g(dir, ['read-tree', 'HEAD'], { env }); g(dir, ['add', '-A'], { env }); drzewo = String(g(dir, ['write-tree'], { env }).stdout ?? '').trim(); } finally { rmSync(idx, { force: true }); rmSync(idx + '.lock', { force: true }); }
  return { drzewo, commit: String(g(dir, ['rev-parse', 'HEAD']).stdout ?? '').trim() };
}
/** [{ sciezka, skrot }] dla kazdego pliku drzewa (git ls-tree -r) */
export const plikiDrzewa = (dir, drzewo) => (drzewo ? String(g(dir, ['ls-tree', '-r', '-z', drzewo]).stdout ?? '').split('\0').filter(Boolean).map((l) => { const [meta, sciezka] = l.split('\t'); return { sciezka, skrot: meta.split(' ')[2] }; }) : []);

// ---------- reguly ----------
let REG = null;
export const czytajReguly = (r = root) => JSON.parse(readFileSync(path.join(r, 'swiezosc', 'reguly.json'), 'utf8').replace(/^\uFEFF/, ''));
const reguly = () => (REG ??= czytajReguly());
const wzor = (w) => new RegExp('^' + w.split('**').map((cz) => cz.split('*').map((x) => x.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*')).join('.*') + '$');
/** kategoria pliku projektu: nieistotne | reguly | wymagania | kod (kod = wszystko, czego lista nie wymienia) */
export function kategoriaPliku(sciezka, profil = 'java-spring', reg = reguly()) {
  const k = reg.kategorie?.[profil] ?? {}; const s = String(sciezka).replace(/\\/g, '/');
  for (const kat of ['nieistotne', 'reguly', 'wymagania']) if ((k[kat] ?? []).some((w) => wzor(w).test(s))) return kat;
  return 'kod';
}
export function sprawdzReguly(reg, profile = []) {
  const p = [];
  for (const prof of profile) { const k = reg.kategorie?.[prof]; if (!k) { p.push(`brak kategorii dla profilu ${prof}`); continue; } for (const kat of ['nieistotne', 'reguly', 'wymagania']) if (!Array.isArray(k[kat])) p.push(`${prof}: brak listy ${kat}`); if (!(k.wymagania ?? []).length) p.push(`${prof}: zadna sciezka nie jest wymaganiem`); }
  for (const k of TRZY) if (!['poczatek', 'kontrole'].includes(reg.powrot?.[k])) p.push(`powrot.${k}: poczatek albo kontrole`);
  if (reg.powrot?.wymagania !== 'poczatek') p.push('powrot.wymagania: zmiana wymagan musi wracac do poczatku (kontrole porownuja kod z wymaganiem)');
  if (!(Number.isInteger(reg.maks_uniewaznien) && reg.maks_uniewaznien >= 1)) p.push('maks_uniewaznien: liczba calkowita >= 1');
  return p;
}

// ---------- ocena ----------
export const roznice = (a, b) => TRZY.filter((k) => a?.[k] !== b?.[k]);
/**
 * Czy akceptacja zadania dotyczy tego, co lezy teraz na dysku. Czysta funkcja: `teraz` to odcisk policzony przez wywolujacego.
 * SWIEZA: ktoras z zapisanych akceptacji ma te same trzy wartosci (takze wczesniejsza: akceptacja wraca, gdy wraca odcisk).
 * NIEAKTUALNA: zadanie bylo zatwierdzone, ale dla innych wartosci; `zmienione` mowi, ktore sie roznia. BRAK: zadanie nigdy nie bylo zatwierdzone.
 */
export function ocen(cp, teraz) {
  const akc = cp?.akceptacje ?? [];
  const zgodna = [...akc].reverse().find((a) => roznice(a.odcisk, teraz).length === 0);
  if (zgodna) return { stan: 'SWIEZA', akceptacja: zgodna, zmienione: [] };
  if (akc.length) return { stan: 'NIEAKTUALNA', akceptacja: akc.at(-1), zmienione: roznice(akc.at(-1).odcisk, teraz) };
  if (cp?.wynik === 'GOTOWE') return { stan: 'NIEAKTUALNA', akceptacja: null, zmienione: ['reguly'], bez_odcisku: true }; // akceptacja sprzed 0.27.0: nie wiadomo, czego dotyczyla
  return { stan: 'BRAK', akceptacja: null, zmienione: [] };
}
/** indeks stanu, od ktorego workflow idzie ponownie: zmiana wymagan = od poczatku, zmiana kodu albo regul = od pierwszej kontroli po implementacji */
export function krokPowrotu(def, zmienione, reg = reguly()) {
  if (zmienione.some((k) => reg.powrot?.[k] === 'poczatek')) return 0;
  const i = (def.stany ?? []).findIndex((s) => KONTROLNE.includes(s.typ) && !s.tylko_w_rundzie);
  return i < 0 ? 0 : i;
}
/** pliki rozniace dwa drzewa, z kategoria: [{ stan: 'A'|'D'|'M', plik, kategoria }] */
export function zmienionePliki(dir, a, b, profil, reg = reguly()) {
  if (!a || !b || a === b) return [];
  return String(g(dir, ['diff-tree', '-r', '--name-status', a, b]).stdout ?? '').split(/\r?\n/).filter(Boolean).map((l) => { const [stan, ...r] = l.split(/\t/); const plik = r.join('\t'); return { stan: stan[0], plik, kategoria: kategoriaPliku(plik, profil, reg) }; });
}
/** Skrot tresci pliku niezalezny od znakow konca linii (CRLF = LF). Ten sam wzor ma hook audyt przy wpisie "plik zapisany" (pole skrot). */
export const skrotPliku = (plik) => { try { return createHash('sha256').update(readFileSync(plik, 'utf8').replace(/\r\n/g, '\n')).digest('hex').slice(0, 16); } catch { return null; } };
/**
 * Kto zapisal TRESC, ktora teraz lezy w plikach (0.27.2): ostatni po chwili `od` wpis "plik zapisany" w dzienniku audytu sesji fabryki (hook audyt, E008),
 * ale tylko wtedy, gdy skrot tresci z tego wpisu jest rowny skrotowi pliku na dysku. Sam wpis o zapisie nie wystarcza: po sesji plik mogl zmienic czlowiek
 * (przebieg MAG-8 z 25.12.2026: zero dopisane reka trafilo na konto sesji, ktora wczesniej edytowala ten sam plik). Wpis bez skrotu (sprzed 0.27.2),
 * brak wpisu albo inna tresc = pliku w tej postaci nie zapisala zadna sesja fabryki.
 */
export function ktoZapisal(runtime, pliki, od, dir = null) {
  const wynik = Object.fromEntries(pliki.map((p) => [p, null])); const ost = {}; const kat = path.join(runtime ?? '', 'audyt');
  if (runtime && existsSync(kat)) for (const f of readdirSync(kat).filter((x) => /^[0-9a-f-]{36}\.jsonl$/.test(x))) {
    for (const l of readFileSync(path.join(kat, f), 'utf8').split(/\r?\n/).filter(Boolean)) {
      let w; try { w = JSON.parse(l); } catch { continue; }
      if (w.zmiana !== 'plik zapisany' || !w.cel || (od && String(w.czas) < String(od))) continue;
      const cel = String(w.cel).replace(/\\/g, '/').toLowerCase();
      for (const p of pliki) if ((cel.endsWith('/' + p.toLowerCase()) || cel === p.toLowerCase()) && (!ost[p] || String(w.czas) >= String(ost[p].czas))) ost[p] = { sesja: f.replace('.jsonl', ''), rola: String(w.agent_type ?? 'glowny').replace(/^.*:/, ''), czas: w.czas, skrot: w.skrot ?? null };
    }
  }
  for (const p of pliki) { const o = ost[p]; if (o?.skrot && dir && o.skrot === skrotPliku(path.join(dir, p))) wynik[p] = { sesja: o.sesja, rola: o.rola, czas: o.czas }; }
  return wynik;
}

// ---------- zapis w checkpoincie (wola silnik) ----------
/** nowa akceptacja: odcisk, czas i to, z czego policzono reguly (wersja fabryki i konfiguracja wydania); wpisy nie sa kasowane */
export function zapiszAkceptacje(cp, odc, { wersja = null, konfiguracja = null, protokol = null, werdykt = null } = {}) {
  const a = { nr: (cp.akceptacje?.length ?? 0) + 1, kiedy: odc.kiedy, odcisk: odc, wersja, konfiguracja, protokol, werdykt };
  cp.akceptacje = [...(cp.akceptacje ?? []), a];
  const u = (cp.uniewaznienia ?? []).at(-1); if (u && !u.wynik) { u.wynik = 'ZAAKCEPTOWANE_PONOWNIE'; u.akceptacja_po = a.nr; }
  return a;
}
/**
 * Uniewaznienie: stany od kroku powrotu wracaja do "nowy" (proby do historii, jak przy --odblokuj), wynik GOTOWE znika. Niczego nie kasuje.
 * Po przekroczeniu limitu uniewaznien zadanie staje i decyduje czlowiek. Zwraca wpis dopisany do cp.uniewaznienia.
 */
export function uniewaznij(def, cp, oc, { teraz, pliki = [], autorzy = {}, reg = reguly(), kiedy = new Date().toISOString(), powod = null, wersja = null } = {}) {
  const od = krokPowrotu(def, oc.zmienione, reg); const nr = (cp.uniewaznienia?.length ?? 0) + 1;
  const kod = pliki.filter((p) => p.kategoria === 'kod'); const poza = kod.filter((p) => !autorzy[p.plik]).map((p) => p.plik);
  const u = { nr, kiedy, akceptacja: oc.akceptacja?.nr ?? null, zmienione: oc.zmienione, wraca_do: def.stany[od].id, pliki: pliki.filter((p) => p.kategoria !== 'nieistotne').map((p) => ({ plik: p.plik, kategoria: p.kategoria, zapisal: autorzy[p.plik] ? `sesja ${autorzy[p.plik].sesja.slice(0, 8)} (${autorzy[p.plik].rola})` : 'poza sesja fabryki' })), kod_poza_fabryka: poza, odcisk: teraz ?? null, ...(powod ? { powod } : {}), ...(wersja ? { wersja } : {}), wynik: null };
  cp.uniewaznienia = [...(cp.uniewaznienia ?? []), u];
  if (nr > reg.maks_uniewaznien) { u.wynik = 'LIMIT'; cp.wynik = 'ZATRZYMANE'; cp.powod = `swiezosc: akceptacja uniewazniona ${nr} razy (limit ${reg.maks_uniewaznien}); zadanie czeka na czlowieka`; return u; }
  for (const st of def.stany.slice(od)) { // ten sam mechanizm co zerujStany w petli poprawek (E026)
    const s = cp.stany?.[st.id]; if (!s) continue;
    s.proby_poprzednie = [...(s.proby_poprzednie ?? []), ...(s.proby ?? [])]; s.proby = []; s.status = 'nowy';
    for (const k of ['raport', 'raport_odrzucony', 'review', 'master', 'bramki', 'dowody', 'dowod_naprawy', 'rozbieznosc']) delete s[k];
    if (od === 0) delete s.zgoda; // nowe wymaganie = nowa zgoda czlowieka na implementacje
  }
  cp.wynik = null; cp.powod = null; cp.stan_biezacy = def.stany[od].id;
  return u;
}
/** Dysk znow odpowiada akceptacji `a`, a checkpoint byl juz uniewazniony: stan zadania wraca z kopii zapisanej przy tej akceptacji, bez zadnej sesji. */
export function przywrocAkceptacje(cp, kopia, a, { kiedy = new Date().toISOString() } = {}) {
  const koszt = (c) => Object.values(c.stany ?? {}).flatMap((s) => [...(s.proby_poprzednie ?? []), ...(s.proby ?? [])]).reduce((x, p) => x + (p.koszt ?? 0), 0);
  const dodatkowy = Number(Math.max(0, koszt(cp) - koszt(kopia)).toFixed(4));
  const u = (cp.uniewaznienia ?? []).at(-1); if (u && !u.wynik) { u.wynik = 'PRZYWROCONA'; u.akceptacja_po = a.nr; u.kiedy_przywrocono = kiedy; }
  for (const k of ['stany', 'wynik', 'powod', 'stan_biezacy', 'zakonczono', 'master', 'wersja', 'konfiguracja', 'petla', 'routing']) { if (kopia[k] === undefined) delete cp[k]; else cp[k] = kopia[k]; }
  cp.koszt_dodatkowy = Number(((cp.koszt_dodatkowy ?? 0) + dodatkowy).toFixed(4));
  return { dodatkowy };
}
/** Otwarte uniewaznienie spowodowane zmiana kodu, ktorej nie zapisala zadna sesja fabryki: fabryka nie naprawia zmiany, ktorej nie zrobila. */
export const cudzaZmiana = (cp) => { const u = (cp?.uniewaznienia ?? []).at(-1); return u && !u.wynik && !u.oddana_fabryce && u.zmienione.includes('kod') && (u.kod_poza_fabryka ?? []).length ? u : null; };

// ---------- zlozenie z prawdziwych plikow ----------
const normTresc = (t) => String(t ?? '').replace(/\s+/g, ' ').trim();
export const czytajDef = (nazwa, r = root) => { try { return JSON.parse(readFileSync(path.join(r, 'workflows', `${nazwa ?? 'zadanie'}.json`), 'utf8')); } catch { return { stany: [] }; } };
export const zadanieZ = (cp, def) => ({ tresc: normTresc(cp.tresc), kryteria: (def.stany ?? []).filter((s) => s.schemat === 'analiza').flatMap((s) => cp.stany?.[s.id]?.raport?.kryteria ?? []) });
export const projektDla = ({ dir, profil = 'java-spring', wersja, workflow = 'zadanie', repo = root }) => ({ dir, profil, wersja, konfiguracja: odciskWydania(repo, wersja, profil, workflow)?.odcisk ?? 'brak' });
/** Pelne badanie zadania: odcisk z dysku, ocena, zmienione pliki z autorem, stan, do ktorego wraca zadanie. Niczego nie zapisuje. */
export function zbadaj({ cp, dir, profil = 'java-spring', wersja, runtime = null, repo = root }) {
  const def = czytajDef(cp.workflow, repo); const projekt = projektDla({ dir, profil, wersja, workflow: cp.workflow, repo });
  const teraz = odcisk(projekt, zadanieZ(cp, def)); const oc = ocen(cp, teraz); const a = oc.akceptacja;
  const pliki = a ? zmienionePliki(dir, a.odcisk.drzewo, teraz.drzewo, profil) : [];
  const autorzy = ktoZapisal(runtime, pliki.map((p) => p.plik), a?.kiedy ?? null, dir);
  const wraca = oc.stan === 'NIEAKTUALNA' && def.stany?.length ? def.stany[krokPowrotu(def, oc.zmienione)].id : null;
  const powody = [];
  if (oc.bez_odcisku) powody.push(`zadanie zatwierdzone na wydaniu ${cp.wersja ?? '?'} bez odcisku akceptacji${wersja && cp.wersja !== wersja ? `; projekt jest na ${wersja}` : ''}`);
  if (a && oc.zmienione.includes('reguly')) { if (a.wersja !== wersja) powody.push(`wersja fabryki ${a.wersja} -> ${wersja}`); else if (a.konfiguracja !== projekt.konfiguracja) powody.push(`konfiguracja wydania ${String(a.konfiguracja).slice(0, 8)} -> ${String(projekt.konfiguracja).slice(0, 8)}`); }
  if (a && oc.zmienione.includes('wymagania') && !pliki.some((p) => p.kategoria === 'wymagania')) powody.push('tresc zadania albo kryteria z analizy');
  return { def, projekt, teraz, ocena: oc, pliki, autorzy, wraca, powody };
}
/** jedna linia dla asf status, asf master i narzedzia MCP */
export function krotko(b, zadanie) {
  const { ocena: oc, teraz } = b; const a = oc.akceptacja;
  if (oc.stan === 'SWIEZA') return `SWIEZA · akceptacja ${a.nr} dotyczy wersji na dysku (kod ${teraz.kod.slice(0, 8)} · wymagania ${teraz.wymagania.slice(0, 8)} · reguly ${teraz.reguly.slice(0, 8)})`;
  if (oc.stan === 'BRAK') return 'BRAK · zadanie nie ma akceptacji';
  const co = b.pliki.filter((p) => oc.zmienione.includes(p.kategoria)).map((p) => p.plik.split('/').pop()); const opis = [...co.slice(0, 3), ...b.powody].join(', ');
  return `NIEAKTUALNA · zmienione: ${oc.zmienione.join(', ')}${opis ? ` (${opis})` : ''} · wraca do stanu ${b.wraca} · node scripts/asf.mjs resume ${zadanie}`;
}
/** wydruk dla czlowieka (asf swiezosc) */
export function pokaz(b, cp, projektId) {
  const { ocena: oc, teraz } = b; const a = oc.akceptacja; const L = []; const czas = (t) => String(t ?? '').slice(0, 16).replace('T', ' ');
  L.push(`swiezosc: ${cp.zadanie} · ${projektId} · ${a ? `akceptacja ${a.nr} z ${czas(a.kiedy)}${a.werdykt ? ` (master review ${a.werdykt})` : ''}` : oc.bez_odcisku ? b.powody[0] : 'zadanie nie ma akceptacji'}`);
  if (a) {
    L.push(`  ${''.padEnd(11)}${'akceptacja'.padEnd(19)}${'na dysku'.padEnd(19)}`);
    for (const k of TRZY) L.push(`  ${k.padEnd(11)}${String(a.odcisk[k]).padEnd(19)}${String(teraz[k]).padEnd(19)}${a.odcisk[k] === teraz[k] ? 'bez zmian' : 'ZMIANA'}`);
    L.push(`  ${'drzewo'.padEnd(11)}${a.odcisk.drzewo.slice(0, 16).padEnd(19)}${teraz.drzewo.slice(0, 16).padEnd(19)}${a.odcisk.drzewo === teraz.drzewo ? 'bez zmian' : 'inne'}`);
    for (const p of b.pliki) L.push(`  ${(p.kategoria === 'nieistotne' ? 'nieistotny' : p.kategoria).padEnd(11)}${p.plik} · ${p.kategoria === 'nieistotne' ? 'nie uniewaznia' : b.autorzy[p.plik] ? `zapisala sesja ${b.autorzy[p.plik].sesja.slice(0, 8)} (${b.autorzy[p.plik].rola})` : 'zapis poza sesja fabryki'}`);
    for (const x of b.powody) L.push(`  ${''.padEnd(11)}${x}`);
  }
  if (oc.stan === 'SWIEZA') { const z = cp.zatwierdzenie; L.push(`swiezosc: SWIEZA · akceptacja ${a.nr} dotyczy dokladnie tej wersji${z && z.drzewo === teraz.drzewo ? ` · zatwierdzona commitem ${z.commit.slice(0, 7)}` : ` · zatwierdzenie: node scripts/asf.mjs zatwierdz ${cp.zadanie}`}`); }
  else if (oc.stan === 'NIEAKTUALNA') L.push(`swiezosc: NIEAKTUALNA · zmienily sie: ${oc.zmienione.join(', ')} · zadanie wraca do stanu ${b.wraca}: node scripts/asf.mjs resume ${cp.zadanie}`);
  else L.push(`swiezosc: BRAK · wynik zadania: ${cp.wynik ?? 'w toku'}; akceptacje zapisuje silnik po master review`);
  return L;
}

// ---------- polecenie ----------
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) cli().catch((e) => { console.error(`swiezosc: ${e?.message ?? e}`); process.exit(2); });
async function cli() {
  const args = process.argv.slice(2); const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
  const blad = (m) => { console.error(`swiezosc: ${m}`); process.exit(2); };
  const rejestr = czytajRejestr(path.join(root, 'registry', 'projects.yaml'));
  if (args.includes('--check')) {
    let zle = []; let reg = null; try { reg = czytajReguly(); zle = sprawdzReguly(reg, [...new Set(Object.values(rejestr).map((w) => w.profile).filter(Boolean))]); } catch (e) { zle = [`swiezosc/reguly.json: ${e.message}`]; }
    const wf = existsSync(path.join(root, 'workflows')) ? readdirSync(path.join(root, 'workflows')).filter((f) => f.endsWith('.json')) : [];
    for (const f of wf) { const d = czytajDef(f.replace('.json', '')); if (d.stany?.some((s) => s.typ === 'master-review') && !d.stany.some((s) => KONTROLNE.includes(s.typ) && !s.tylko_w_rundzie)) zle.push(`${f}: brak stanu kontrolnego, do ktorego moze wrocic zadanie`); }
    for (const x of zle) console.log(`swiezosc: ${x}`);
    if (!zle.length) console.log(`swiezosc: reguly ok · profile ${Object.keys(reg.kategorie).join(', ')} · powrot: wymagania -> ${reg.powrot.wymagania}, kod -> ${reg.powrot.kod}, reguly -> ${reg.powrot.reguly} · limit uniewaznien ${reg.maks_uniewaznien}`);
    process.exit(zle.length ? 1 : 0);
  }
  const wartosci = new Set(['-m']); const poz = args.filter((a, i) => !a.startsWith('-') && !wartosci.has(args[i - 1]));
  if (!poz.length) { console.log('uzycie: node sdk/swiezosc.mjs <zadanie> [--zatwierdz [-m "opis"]] | --check\n  bez opcji: czy akceptacja zadania dotyczy tego, co lezy na dysku (kod wyjscia 0 swieza, 1 nieaktualna)\n  --zatwierdz: commit tylko dla wersji, ktora ma akceptacje'); process.exit(args.length ? 2 : 0); }
  let projektId = poz[0], zadanie = poz[1] ?? null;
  if (!rejestr[projektId]) { const r = routuj(poz[0], rejestr, { root }); if (!r.ok) blad(`ODMOWA routingu: ${r.powod}`); projektId = r.projekt; zadanie = poz[0]; }
  if (!zadanie) blad('podaj numer zadania');
  const w = rejestr[projektId]; const dir = path.resolve(root, w.path); const runtime = path.resolve(root, '..', 'runtime', projektId); const plikCp = path.join(runtime, 'workflow', `${zadanie}.json`);
  if (!existsSync(plikCp)) blad(`brak checkpointu zadania ${zadanie} w projekcie ${projektId}`);
  const cp = JSON.parse(readFileSync(plikCp, 'utf8'));
  const b = zbadaj({ cp, dir, profil: w.profile, wersja: w.orchestrator_version, runtime });
  if (!args.includes('--zatwierdz')) { for (const l of pokaz(b, cp, projektId)) console.log(l); process.exit(b.ocena.stan === 'SWIEZA' ? 0 : 1); }
  // asf zatwierdz: commit powstaje tylko wtedy, gdy na dysku lezy wersja, ktora ma akceptacje
  const info = (m) => console.log(`zatwierdz: ${m}`);
  if (b.ocena.stan !== 'SWIEZA') { for (const l of pokaz(b, cp, projektId)) console.log(l); info(`ODMOWA · ${b.ocena.stan === 'BRAK' ? 'zadanie nie ma akceptacji' : `na dysku lezy inna wersja niz zaakceptowana (${b.ocena.zmienione.join(', ')})`}; commit nie powstal`); process.exit(1); }
  const a = b.ocena.akceptacja; const { teraz } = b;
  if (cp.wynik !== 'GOTOWE') { info(`ODMOWA · na dysku lezy wersja z akceptacji ${a.nr}, ale zadanie ma wynik ${cp.wynik ?? 'w toku'} (trwa ponowne sprawdzanie po uniewaznieniu); najpierw: node scripts/asf.mjs resume ${zadanie} (akceptacja wroci bez sesji)`); process.exit(1); }
  // E028 (ADR 0028): swieza akceptacja nie wystarcza do commita; definicja ukonczenia liczona teraz (np. sprawa otwarta po akceptacji). Import dopiero tutaj: sdk/dod.mjs nie jest potrzebny do samej kontroli swiezosci
  { const { ocenZadanie, linie } = await import('./dod.mjs'); const { ocena } = ocenZadanie({ cp, projektDir: dir, runtime, profil: w.profile, wersja: w.orchestrator_version });
    if (!ocena.gotowe) { for (const l of linie(ocena, zadanie, projektId)) console.log(l); info(`ODMOWA · definicja ukonczenia niespelniona (${ocena.spelnione} z ${ocena.wszystkie}); commit nie powstal`); process.exit(1); }
    info(`definicja ukonczenia · ${ocena.spelnione} z ${ocena.wszystkie} warunkow · SPELNIONA`); }
  info(`akceptacja ${a.nr} · kod ${teraz.kod} · wymagania ${teraz.wymagania} · reguly ${teraz.reguly} · SWIEZA`);
  const czysty = !String(g(dir, ['status', '--porcelain']).stdout ?? '').trim(); let commit;
  if (czysty) { commit = String(g(dir, ['rev-parse', 'HEAD']).stdout ?? '').trim(); info(`katalog roboczy jest czysty: zaakceptowana tresc jest juz w commicie ${commit.slice(0, 7)}`); }
  else {
    const opis = opt('-m') ?? `${zadanie}: ${normTresc(cp.tresc).split(/[(:;.]/)[0].trim().slice(0, 72)}`;
    g(dir, ['add', '-A']); const c = g(dir, ['commit', '-q', '-m', opis, '-m', `Akceptacja ${a.nr}: kod ${teraz.kod}, wymagania ${teraz.wymagania}, reguly ${teraz.reguly}`]);
    if (c.status !== 0) { info(`git commit nie powiodl sie: ${(c.stderr || c.stdout).trim().slice(0, 300)}`); process.exit(1); }
    commit = String(g(dir, ['rev-parse', 'HEAD']).stdout ?? '').trim(); info(`commit ${commit.slice(0, 7)} · ${opis}`);
  }
  const drzewoCommita = String(g(dir, ['rev-parse', 'HEAD^{tree}']).stdout ?? '').trim();
  info(`drzewo sprawdzone  ${teraz.drzewo}`); info(`drzewo commita     ${drzewoCommita}`);
  if (drzewoCommita !== teraz.drzewo) { info('ROZBIEZNOSC · commit zawiera inna tresc niz sprawdzona; cofnij go (git reset --soft HEAD~1) i sprawdz .gitignore oraz ustawienia koncow linii'); process.exit(1); }
  cp.zatwierdzenie = { commit, drzewo: drzewoCommita, akceptacja: a.nr, kiedy: new Date().toISOString() };
  mkdirSync(path.dirname(plikCp), { recursive: true }); const tmp = plikCp + '.tmp'; writeFileSync(tmp, JSON.stringify(cp, null, 1) + '\n'); renameSync(tmp, plikCp);
  info('ZATWIERDZONE · commit zawiera dokladnie zaakceptowana wersje; push robi czlowiek'); process.exit(0);
}
