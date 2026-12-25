// Spojnosc miedzy projektami (E022, ADR 0022). Trasa = te same dane na kolejnych przystankach (formularz, API, baza, zdarzenie, odbiorca).
// 1. Program porownuje kontrakty sasiadow: nazwa pola, typ, dlugosc (bez modelu).
// 2. Reviewer (jedna sesja, tylko odczyt, kopia wszystkich projektow) szuka roznic w znaczeniu.
// 3. Sonda wysyla prawdziwe dane cala trasa. Kazda niezgodnosc dostaje status z przebiegu: POTWIERDZONA, OBALONA, ZASLONIETA albo DO_CZLOWIEKA.
// 4. Werdykt liczy kod. Zielony werdykt wymaga, zeby przyklad z trasy doszedl bez zmian.
// Uzycie: node sdk/spojnosc.mjs <trasa> [--tylko-program] [--bez-sondy] [--model M]   |   node sdk/spojnosc.mjs --check
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { czytajRejestr } from '../.claude/hooks/routing.mjs';
import { odciskKodu } from '../guardians/dowody.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEF = JSON.parse(readFileSync(path.join(root, 'review', 'spojnosc.json'), 'utf8'));
const info0 = (m) => console.log(`spojnosc: ${m}`);
const czytaj = (f) => readFileSync(f, 'utf8');
/** numerZamowienia i numer_zamowienia to ta sama nazwa zapisana w stylu jezyka */
export const nazwaPola = (n) => n.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();
const linia = (tekst, indeks) => tekst.slice(0, indeks).split('\n').length;

// ---------- czytniki kontraktow: plik -> [{ pole, typ, dlugosc, plik, linia }] ----------
const KLASA = [[/^(string|String|VARCHAR|CHARACTER VARYING|CHAR|TEXT|CLOB)\b/i, 'tekst'], [/^(number|BigDecimal|BigInteger|long|int|Long|Integer|double|Double|NUMERIC|DECIMAL|BIGINT|INTEGER|INT)\b/i, 'liczba'], [/^(boolean|Boolean|BOOL)/i, 'logiczne'], [/^(Date|LocalDate|Instant|OffsetDateTime|TIMESTAMP)/i, 'data']];
/** E030: pole bedace lista (List<X> w Javie, X[] albo Array<X> w TypeScripcie) ma klase lista:<klasa elementu>, wiec List<PozycjaHistorii> i PozycjaHistorii[] to ten sam typ */
const LISTA = [/^(?:List|Collection|Set|Iterable)<\s*(.+?)\s*>$/, /^(?:Readonly)?Array<\s*(.+?)\s*>$/, /^(?:readonly\s+)?(.+?)\[\]$/];
export const klasaTypu = (t) => { const x = t.trim(); for (const w of LISTA) { const m = w.exec(x); if (m) return `lista:${klasaTypu(m[1])}`; } return KLASA.find(([w]) => w.test(x))?.[1] ?? `inny:${x}`; };
export const CZYTNIKI = {
  'ts-interface'(tekst, { nazwa, plik, limity }) {
    const m = new RegExp(`interface\\s+${nazwa}\\s*\\{([\\s\\S]*?)\\n\\}`).exec(tekst); if (!m) throw new Error(`brak interfejsu ${nazwa} w ${plik}`);
    const stale = Object.fromEntries([...`${tekst}\n${limity ?? ''}`.matchAll(/const\s+(\w+)\s*=\s*(\d+)/g)].map((x) => [x[1], Number(x[2])]));
    return [...m[1].matchAll(/^[ \t]*(?:readonly\s+)?(\w+)\??:\s*([^;]+);/gm)].map((x) => {
      const lim = new RegExp(`\\b${x[1]}:[^\\n]*maxLength\\((\\w+)\\)`).exec(limity ?? '')?.[1];
      return { pole: x[1], typ: x[2], dlugosc: lim ? (Number(lim) || stale[lim] || null) : null, plik, linia: linia(tekst, m.index + m[0].indexOf(m[1]) + x.index + x[0].indexOf(x[1])) };
    });
  },
  'java-record'(tekst, { nazwa, plik }) {
    const m = new RegExp(`record\\s+${nazwa}\\s*\\(([^)]*)\\)`).exec(tekst); if (!m) throw new Error(`brak rekordu ${nazwa} w ${plik}`);
    return m[1].split(',').map((c) => c.trim()).filter(Boolean).map((c) => { const [, typ, pole] = /(\S+)\s+(\w+)$/.exec(c); return { pole, typ, dlugosc: null, plik, linia: linia(tekst, m.index + m[0].indexOf(c)) }; });
  },
  /** migracje po kolei: CREATE TABLE, potem ALTER TABLE ... ALTER COLUMN; liczy sie stan po ostatniej */
  'sql-migracje'(pliki, { nazwa, pomin = [] }) {
    const kol = new Map(); const dl = (t) => (klasaTypu(t) === 'tekst' ? Number(/\((\d+)/.exec(t)?.[1] ?? 0) || null : null);
    for (const { plik, tekst } of pliki) {
      const c = new RegExp(`CREATE TABLE\\s+${nazwa}\\s*\\(([\\s\\S]*?)\\n\\)`, 'i').exec(tekst);
      if (c) { const start = c.index + c[0].indexOf(c[1]); for (const x of c[1].matchAll(/^[ \t]*(\w+)\s+([A-Z]+(?:\s*\([^)]*\))?)/gm)) kol.set(x[1], { pole: x[1], typ: x[2], dlugosc: dl(x[2]), plik, linia: linia(tekst, start + x.index + x[0].indexOf(x[1])) }); }
      for (const x of tekst.matchAll(new RegExp(`ALTER TABLE\\s+${nazwa}\\s+ALTER COLUMN\\s+(\\w+)\\s+(?:SET DATA TYPE\\s+|TYPE\\s+)?([A-Z]+(?:\\s*\\([^)]*\\))?)`, 'gi'))) kol.set(x[1], { pole: x[1], typ: x[2], dlugosc: dl(x[2]), plik, linia: linia(tekst, x.index) });
    }
    if (!kol.size) throw new Error(`brak tabeli ${nazwa} w migracjach`);
    return [...kol.values()].filter((k) => !pomin.includes(k.pole));
  },
};
const wersjaMigracji = (f) => Number(/^V(\d+)/.exec(f)?.[1] ?? Infinity);
export function kontrakt(p, katalogi) {
  const baza = katalogi[p.projekt]; const cel = path.join(baza, p.plik); const czytnik = CZYTNIKI[p.czytnik];
  if (!czytnik) throw new Error(`przystanek ${p.id}: nieznany czytnik ${p.czytnik}`); if (!existsSync(cel)) throw new Error(`przystanek ${p.id}: brak ${p.projekt}/${p.plik}`);
  if (statSync(cel).isDirectory()) return czytnik(readdirSync(cel).filter((f) => f.endsWith('.sql')).sort((a, b) => wersjaMigracji(a) - wersjaMigracji(b)).map((f) => ({ plik: `${p.projekt}/${p.plik}/${f}`, tekst: czytaj(path.join(cel, f)) })), p);
  return czytnik(czytaj(cel), { ...p, plik: `${p.projekt}/${p.plik}`, limity: p.limity ? czytaj(path.join(baza, p.limity)) : undefined });
}

// ---------- 1. program ----------
const miejsce = (k) => `${k.plik}:${k.linia}`;
export function porownaj(trasa, kontrakty) {
  const out = [];
  for (const { z, do: d, sprawdz } of trasa.polaczenia) {
    const A = kontrakty[z], B = kontrakty[d]; const bezNadawcy = B.filter((b) => !A.some((a) => nazwaPola(a.pole) === nazwaPola(b.pole)));
    for (const a of A) {
      const b = B.find((x) => nazwaPola(x.pole) === nazwaPola(a.pole));
      if (!b) { if (sprawdz.includes('nazwa')) out.push({ rodzaj: 'nazwa', pole: a.pole, z, do: d, tytul: `${z} wysyla ${a.pole}, a ${d} ${bezNadawcy.length ? `czeka na ${bezNadawcy.map((x) => x.pole).join(', ')}` : 'nie ma takiego pola'}`, miejsca: [miejsce(a), ...bezNadawcy.map(miejsce)] }); continue; }
      if (sprawdz.includes('typ') && klasaTypu(a.typ) !== klasaTypu(b.typ)) out.push({ rodzaj: 'typ', pole: a.pole, z, do: d, tytul: `${a.pole}: ${z} ma ${a.typ}, a ${d} ma ${b.typ}`, miejsca: [miejsce(a), miejsce(b)] });
      if (sprawdz.includes('dlugosc') && klasaTypu(a.typ) === 'tekst' && b.dlugosc && (!a.dlugosc || b.dlugosc < a.dlugosc)) out.push({ rodzaj: 'dlugosc', pole: a.pole, z, do: d, dlugosc: a.dlugosc ?? b.dlugosc + 1, tytul: `${a.pole}: ${z} ${a.dlugosc ? `przyjmuje ${a.dlugosc} znakow` : 'nie ma limitu znakow'}, a ${d} ma miejsce na ${b.dlugosc}`, miejsca: [miejsce(a), miejsce(b)] });
    }
  }
  return out.map((u, i) => ({ id: `P${i + 1}`, zrodlo: 'program', ...u }));
}

// ---------- 3. status z przebiegu ----------
const rowne = (a, b) => (typeof a === 'number' || typeof b === 'number' ? a != null && b != null && Number(a) === Number(b) : a === b);
/** Gdzie patrzec: na przystanku docelowym uwagi, a gdy wymaganie nic o nim nie mowi, na pierwszym przystanku celu za nim */
export function celUwagi(trasa, u) {
  const ids = trasa.przystanki.map((p) => p.id); if (trasa.cel.includes(u.do)) return u.do;
  return ids.slice(Math.max(0, ids.indexOf(u.do))).find((id) => trasa.cel.includes(id)) ?? trasa.cel.at(-1);
}
export function statusZPrzebiegu(trasa, u, s) {
  if (!s || s.awaria) return { status: 'DO_CZLOWIEKA', dowod: `sonda nie dala wyniku: ${s?.awaria ?? 'brak'}` };
  if (s.api && s.api.status >= 400) return { status: 'POTWIERDZONA', dowod: `zwrot odrzucony: HTTP ${s.api.status}${s.blad ? ` · ${s.blad}` : ''}` };
  if (!(u.pole in s.wejscie)) return { status: 'DO_CZLOWIEKA', dowod: `sonda nie wpisuje pola ${u.pole}: dopisz je do przykladu i sondy` };
  const gdzie = celUwagi(trasa, u); const bylo = s.wejscie[u.pole], jest = s[gdzie]?.[u.pole]; const skrot = (v) => (typeof v === 'string' && v.length > 40 ? `${v.length} znakow` : JSON.stringify(v ?? null));
  const dowod = `${u.pole}: formularz ${skrot(bylo)} -> ${gdzie} ${skrot(jest)}`;
  if (rowne(bylo, jest)) return { status: 'OBALONA', dowod };
  if (u.rodzaj === 'dlugosc' && jest == null) return { status: 'ZASLONIETA', dowod: `${dowod} · pole ginie wczesniej na trasie, dlugosci nie da sie sprawdzic` };
  return { status: 'POTWIERDZONA', dowod };
}
export const werdykt = (uwagi) => (uwagi.some((u) => u.status === 'POTWIERDZONA') ? 'POPRAWKI' : uwagi.some((u) => ['ZASLONIETA', 'DO_CZLOWIEKA'].includes(u.status)) ? 'DO_CZLOWIEKA' : 'OK');
/** Roznice w przykladzie, ktorych nikt nie wskazal: zielony werdykt nie moze ich przemilczec */
export const niewyjasnione = (trasa, s, uwagi) => (!s || s.awaria || !trasa.cel.some((c) => s[c]) ? [] : trasa.cel.flatMap((c) => Object.keys(s.wejscie).filter((p) => !rowne(s.wejscie[p], s[c]?.[p]) && !uwagi.some((u) => u.status === 'POTWIERDZONA' && u.pole === p)).map((p) => ({ zrodlo: 'przebieg', rodzaj: 'roznica', pole: p, z: 'formularz', do: c, tytul: `${p} nie zgadza sie na przystanku ${c}, a nikt tego nie wskazal`, miejsca: [], status: 'POTWIERDZONA', dowod: `${JSON.stringify(s.wejscie[p])} -> ${JSON.stringify(s[c]?.[p] ?? null)}` }))));

// ---------- trasa ----------
export function wczytajTrase(nazwa) {
  const kat = path.join(root, 'trasy', nazwa); if (!/^[a-z][a-z0-9-]*$/.test(nazwa) || !existsSync(path.join(kat, 'trasa.json'))) throw new Error(`nie ma trasy ${nazwa} (trasy/<nazwa>/trasa.json)`);
  const trasa = JSON.parse(czytaj(path.join(kat, 'trasa.json'))); const wymaganie = JSON.parse(czytaj(path.join(kat, trasa.wymaganie)));
  const rejestr = czytajRejestr(path.join(root, 'registry', 'projects.yaml')); const projekty = {};
  for (const p of trasa.przystanki) { if (!rejestr[p.projekt]) throw new Error(`przystanek ${p.id}: projektu ${p.projekt} nie ma w rejestrze`); projekty[p.projekt] = path.resolve(root, rejestr[p.projekt].path); }
  return { trasa, wymaganie, projekty, kat };
}
export function sprawdzTrase(trasa) {
  const p = []; const ids = trasa.przystanki.map((x) => x.id); if (new Set(ids).size !== ids.length) p.push('powtorzony przystanek');
  for (const x of trasa.przystanki) if (!CZYTNIKI[x.czytnik]) p.push(`${x.id}: nieznany czytnik ${x.czytnik}`);
  for (const x of trasa.polaczenia) if (!ids.includes(x.z) || !ids.includes(x.do)) p.push(`polaczenie ${x.z} -> ${x.do}: nie ma przystanku`);
  if (!trasa.cel?.length || trasa.cel.some((c) => !ids.includes(c))) p.push('cel: lista istniejacych przystankow'); if (!trasa.przyklad) p.push('brak przykladu dla sondy');
  return p;
}

const STR = { type: 'string' }; const INT = { type: 'integer' };
const schemat = (trasa) => ({ type: 'object', additionalProperties: false, required: ['uwagi', 'self_review'], properties: {
  uwagi: { type: 'array', maxItems: DEF.maks_uwag, items: { type: 'object', additionalProperties: false, required: ['pole', 'z', 'do', 'tytul', 'nadawca_plik', 'nadawca_linia', 'odbiorca_plik', 'odbiorca_linia', 'kryterium', 'dane', 'przewidywane'], properties: {
    pole: { type: 'string', enum: Object.keys(trasa.przyklad) }, z: { type: 'string', enum: trasa.przystanki.map((p) => p.id) }, do: { type: 'string', enum: trasa.przystanki.map((p) => p.id) }, tytul: STR, nadawca_plik: STR, nadawca_linia: INT, odbiorca_plik: STR, odbiorca_linia: INT, kryterium: INT, przewidywane: STR,
    dane: { type: 'object', additionalProperties: false, required: Object.keys(trasa.przyklad), properties: Object.fromEntries(Object.entries(trasa.przyklad).map(([k, v]) => [k, { type: typeof v }])) } } } },
  self_review: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['punkt', 'wynik', 'dowod'], properties: { punkt: STR, wynik: { type: 'string', enum: ['OK', 'NIE'] }, dowod: STR } } } } });
export const brief = ({ trasa, wymaganie, uwagi }) => `WYMAGANIE:\n${wymaganie.tresc}\n\nKRYTERIA:\n${wymaganie.kryteria.map((k, i) => `${i + 1}. ${k}`).join('\n')}\n\nTRASA (kolejne przystanki tych samych danych):\n${trasa.przystanki.map((p, i) => `${i + 1}. ${p.id}: ${p.projekt}/${p.plik} (${p.nazwa})`).join('\n')}\n\nPRZYKLADOWE DANE: ${JSON.stringify(trasa.przyklad)}${trasa.sonda_opis ? `\n\nCO ROBI SONDA Z DANYMI: ${trasa.sonda_opis}` : ''}\n\nNIEZGODNOSCI ZNALEZIONE JUZ PRZEZ PROGRAM (nie powtarzaj ich):\n${uwagi.map((u) => `- ${u.tytul}`).join('\n') || '- brak'}`;

const gitSurowo = (dir, ...a) => String(spawnSync('git', a, { cwd: dir, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 }).stdout ?? '');
/** ten sam skrot co sdk/review.mjs i guardians/bramki.mjs: HEAD + status + diff */
const hashDrzewa = (dir) => createHash('sha256').update(gitSurowo(dir, 'rev-parse', 'HEAD') + gitSurowo(dir, 'status', '--porcelain', '--untracked-files=all') + gitSurowo(dir, 'diff')).digest('hex').slice(0, 16);

/** Cale sprawdzenie trasy. Sonda i reviewer sa wylaczalne, ale wtedy werdykt nie moze byc OK. */
export async function spojnosc(nazwa, { tylkoProgram = false, bezSondy = false, model, log = info0 } = {}) {
  const { trasa, wymaganie, projekty, kat } = wczytajTrase(nazwa); const zle = sprawdzTrase(trasa); if (zle.length) throw new Error(`trasa ${nazwa}: ${zle.join('; ')}`);
  const runtime = path.resolve(root, '..', 'runtime', trasa.produkt); const out = path.join(runtime, 'spojnosc', wymaganie.zadanie); rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
  const hashe = () => Object.fromEntries(Object.entries(projekty).map(([p, d]) => [p, hashDrzewa(d)])); const przed = hashe();
  // E030 (ADR 0030): drzewo Gita kazdego projektu (to samo przed commitem i po nim, inaczej niz hash drzewa): odbior wymagania sprawdza, czy spojnosc liczono na wersji, ktora lezy na dysku
  const drzewa = Object.fromEntries(Object.entries(projekty).map(([p, d]) => { try { return [p, odciskKodu(d).drzewo]; } catch { return [p, null]; } }));
  const kontrakty = Object.fromEntries(trasa.przystanki.map((p) => [p.id, kontrakt(p, projekty)])); for (const p of trasa.przystanki) log(`przystanek ${p.id.padEnd(10)} ${kontrakty[p.id].map((k) => `${k.pole}: ${k.typ}${k.dlugosc ? ` [${k.dlugosc}]` : ''}`).join(' · ')}`);
  const uwagi = porownaj(trasa, kontrakty); for (const u of uwagi) log(`${u.id} [program] ${u.rodzaj} · ${u.tytul} · ${u.miejsca.join(' | ')}`); if (!uwagi.length) log('program: brak niezgodnosci nazw, typow i dlugosci');
  let recenzja = null; const odmowy = [];
  if (!tylkoProgram) { // pakiet SDK jest potrzebny dopiero tutaj: samo porownanie dziala w swiezej kopii bez npm install
    const { zrobKopie, opcjeSesji } = await import('./review.mjs'); const { przygotuj, sesja, podsumuj } = await import('./sesja.mjs');
    const kopia = path.join(out, 'kopia'); let ile = 0; for (const [p, d] of Object.entries(projekty)) ile += zrobKopie(d, path.join(kopia, p));
    const tekst = brief({ trasa, wymaganie, uwagi }); writeFileSync(path.join(out, 'brief.md'), tekst + '\n'); log(`kopia tylko do odczytu: ${Object.keys(projekty).join(', ')} · ${ile} plikow`);
    const ctx = { ...przygotuj(trasa.przystanki[0].projekt, { log: () => {} }), runtime }; const start = Date.now();
    const r = await sesja(ctx, { prompt: `${tekst}\n\n${DEF.pytanie}\n\nOddaj najwyzej ${DEF.maks_uwag} uwagi wedlug schematu. Pole self_review: punkty ${DEF.samokontrola.map((s) => `${s.id} (${s.opis})`).join('; ')}.`, schema: schemat(trasa), model, maxTurns: 40, limitS: DEF.limit_s, budzetUsd: DEF.budzet_usd, log: (m) => log(`[reviewer] ${m}`), opcje: { ...opcjeSesji(ctx, kopia, 'reviewer:spojnosc', odmowy), systemPrompt: DEF.reviewer } });
    const w = r.result?.structured_output; const braki = w ? DEF.samokontrola.filter((s) => !(w.self_review ?? []).some((x) => x.punkt.startsWith(s.id) && x.wynik === 'OK' && x.dowod.length > 3)).map((s) => s.id) : ['brak raportu'];
    recenzja = { sesja: r.sesjaId, koszt: r.result?.total_cost_usd ?? 0, czas_s: Math.round((Date.now() - start) / 1000), model: r.init?.model ?? null, narzedzia_dostepne: r.init?.tools ?? null, narzedzia_uzyte: r.narzedzia, braki, self_review: w?.self_review ?? null }; log(`[reviewer] ${podsumuj(r.result)} · uwagi: ${w?.uwagi?.length ?? '-'}${braki.length ? ' · BRAKI: ' + braki.join(', ') : ''}`);
    (w?.uwagi ?? []).forEach((u, i) => {
      const n = { id: `R${i + 1}`, zrodlo: 'reviewer', rodzaj: 'znaczenie', pole: u.pole, z: u.z, do: u.do, tytul: u.tytul, kryterium: u.kryterium, miejsca: [`${u.nadawca_plik}:${u.nadawca_linia}`, `${u.odbiorca_plik}:${u.odbiorca_linia}`], dane: u.dane, przewidywane: u.przewidywane };
      const brak = n.miejsca.filter((m) => { const [, f, l] = /^(.*):(\d+)$/.exec(m) ?? []; const pelna = path.join(kopia, f ?? ''); return !f || !existsSync(pelna) || statSync(pelna).isDirectory() || Number(l) < 1 || Number(l) > czytaj(pelna).split('\n').length; });
      if (brak.length) { n.status = 'DO_CZLOWIEKA'; n.dowod = `miejsce nie istnieje: ${brak.join(', ')}`; } uwagi.push(n); log(`${n.id} [reviewer] ${n.tytul} · ${n.miejsca.join(' | ')}`);
    });
  }
  const przebiegi = []; let przyklad = null;
  if (!bezSondy) {
    const puszczone = new Map(); const sonda = (wejscie) => {
      const klucz = JSON.stringify(wejscie); if (przyklad?.awaria) return przyklad; // bez przejscia przykladu nie ma na czym opierac dalszych prob
      if (puszczone.has(klucz)) return puszczone.get(klucz); const nr = puszczone.size + 1; const katalog = path.join(out, `sonda-${nr}`);
      const r = spawnSync(process.execPath, [path.join(kat, trasa.sonda), JSON.stringify({ projekty, wejscie, katalog, budowanie: nr === 1 })], { encoding: 'utf8', timeout: 400000, windowsHide: true }); let s; try { s = JSON.parse(r.stdout.trim().split('\n').at(-1)); } catch { s = { wejscie, awaria: (/^\w*Error: .*$/m.exec(r.stderr)?.[0] ?? (r.stderr || r.stdout || 'brak wyniku')).trim().replace(/\s+/g, ' ').slice(0, 300) }; }
      rmSync(path.join(katalog, 'chrome'), { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); puszczone.set(klucz, s); przebiegi.push({ nr, ...s }); log(`sonda ${nr}: ${s.awaria ? 'AWARIA ' + s.awaria : (trasa.pokaz ?? ['baza', 'zdarzenie', 'zamowienia']).filter((p) => s[p]).map((p) => `${p} ${JSON.stringify(s[p])}`).join(' · ') || `HTTP ${s.api?.status} · ${s.blad ?? ''}`}`); return s; };
    przyklad = sonda(trasa.przyklad);
    for (const u of uwagi.filter((x) => !x.status)) { const we = u.dane ?? (u.rodzaj === 'dlugosc' ? { ...trasa.przyklad, [u.pole]: `${trasa.przyklad[u.pole]}-`.repeat(Math.ceil(u.dlugosc / (trasa.przyklad[u.pole].length + 1))).slice(0, u.dlugosc - 1) + '1' } : trasa.przyklad); Object.assign(u, statusZPrzebiegu(trasa, u, sonda(we))); log(`${u.id}: ${u.status} · ${u.dowod}`); }
    niewyjasnione(trasa, przyklad, uwagi).forEach((u, i) => { uwagi.push({ id: `S${i + 1}`, ...u }); log(`S${i + 1} [przebieg] ${u.tytul} · ${u.dowod}`); });
  } else for (const u of uwagi) { u.status ??= 'DO_CZLOWIEKA'; u.dowod ??= 'bez sondy nie ma dowodu'; }
  const po = hashe(); let w = werdykt(uwagi), powod = null; const zmienione = Object.keys(przed).filter((p) => przed[p] !== po[p]);
  if (zmienione.length) { w = 'NIEWAZNE'; powod = `pliki zmienily sie w trakcie: ${zmienione.join(', ')}`; } else if (recenzja?.braki.length) { w = 'NIEWAZNE'; powod = `niepelna recenzja: ${recenzja.braki.join(', ')}`; }
  else if (przyklad?.awaria) { w = 'NIEWAZNE'; powod = 'sonda nie przeszla trasy'; } else if (w === 'OK' && (tylkoProgram || bezSondy)) { w = 'NIEPELNE'; powod = tylkoProgram ? 'bez reviewera' : 'bez sondy'; }
  const wynik = { trasa: nazwa, produkt: trasa.produkt, zadanie: wymaganie.zadanie, kiedy: new Date().toISOString(), werdykt: w, powod, hashe: przed, drzewa, kontrakty, uwagi, recenzja, odmowy, przebiegi, koszt: Number((recenzja?.koszt ?? 0).toFixed(4)) };
  writeFileSync(path.join(out, 'wynik.json'), JSON.stringify(wynik, null, 1) + '\n'); log(`WERDYKT (kod): ${w}${powod ? ' · ' + powod : ''} · ${['POTWIERDZONA', 'OBALONA', 'ZASLONIETA', 'DO_CZLOWIEKA'].map((s) => `${s} ${uwagi.filter((u) => u.status === s).length}`).join(', ')} · koszt ${wynik.koszt} USD`);
  return wynik;
}
export function sprawdzWszystkie() {
  const kat = path.join(root, 'trasy'); const p = []; const nazwy = existsSync(kat) ? readdirSync(kat) : [];
  for (const n of nazwy) { try { const { trasa, projekty } = wczytajTrase(n); p.push(...sprawdzTrase(trasa).map((x) => `${n}: ${x}`)); for (const x of trasa.przystanki) if (existsSync(projekty[x.projekt])) { try { kontrakt(x, projekty); } catch (e) { if (!x.powstaje) throw e; } } } catch (e) { p.push(`${n}: ${e.message}`); } } // 0.30.0 (E030): przystanek z "powstaje": true to kontrakt, ktory dopiero napisze zadanie (trasa powstaje razem z wymaganiem, przed kodem); sama kontrola definicji go nie wymaga, przebieg spojnosci tak
  if ((DEF.samokontrola ?? []).length < 3 || !DEF.reviewer || !DEF.pytanie) p.push('review/spojnosc.json: brak promptu, pytania albo samokontroli');
  return { nazwy, problemy: p };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.includes('--check')) { const { nazwy, problemy } = sprawdzWszystkie(); console.log(problemy.length ? `spojnosc: ${problemy.join('; ')}` : `spojnosc: trasy ${nazwy.join(', ')} ok`); process.exit(problemy.length ? 1 : 0); }
  if (!args[0] || args[0].startsWith('--')) { console.error('uzycie: node sdk/spojnosc.mjs <trasa> [--tylko-program] [--bez-sondy] [--model M] | --check'); process.exit(2); }
  const i = args.indexOf('--model');
  try { const w = await spojnosc(args[0], { tylkoProgram: args.includes('--tylko-program'), bezSondy: args.includes('--bez-sondy'), model: i >= 0 ? args[i + 1] : undefined }); process.exit(w.werdykt === 'OK' ? 0 : 4); } catch (e) { info0(e?.message ?? String(e)); process.exit(2); }
}
