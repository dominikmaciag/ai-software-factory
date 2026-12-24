// review.mjs - niezalezne review i walidacja uwag (E021, ADR 0021).
// 1. Kopia: pliki projektu (z niezacommitowana zmiana) ida do runtime/<projekt>/review/<zadanie>/kopia. Worktree z dokumentacji startuje od galezi
//    domyslnej, wiec nie mialby tej zmiany. Bez .git (historia i opisy autora) i bez .claude (hooki i procedura delegowania glownej sesji).
// 2. Slepy brief: sklada go KOD z wymagania, kryteriow i diffa. Raport developera nigdy nie trafia do promptu, a straznik w procesie odmawia
//    odczytu poza kopia. Trzy soczewki = trzy rownolegle sesje, ktore o sobie nie wiedza.
// 3. Walidacja: walidator oddaje kod testu, silnik zapisuje go w kopii i uruchamia. Czerwony na asercji = POTWIERDZONA, zielony = OBALONA,
//    reszta = DO CZLOWIEKA. Werdykt liczy kod: bez glosowania, jedna potwierdzona uwaga wystarcza.
// Uzycie poza silnikiem: node sdk/review.mjs <projekt> --wymaganie <plik.json> [--uwagi <plik.json>] [--model M]   (plik: { zadanie, tresc, kryteria: [] }; --uwagi: sama walidacja uwag od czlowieka)
//   node sdk/review.mjs --check
// Kody wyjscia: 0 OK, 4 POPRAWKI albo DO_CZLOWIEKA, 2 blad.
import { readFileSync, writeFileSync, mkdirSync, existsSync, rmSync, cpSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { przygotuj, sesja, dziennik, podsumuj, root } from './sesja.mjs';

const info0 = (m) => console.error(`review: ${m}`);
export const DEF = JSON.parse(readFileSync(path.join(root, 'review', 'review.json'), 'utf8'));
const posix = (p) => p.split(path.sep).join('/');
const gitSurowo = (dir, ...a) => String(spawnSync('git', a, { cwd: dir, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 }).stdout ?? '');
/** ten sam skrot co guardians/bramki.mjs: HEAD + status + diff */
export const hashDrzewa = (dir) => createHash('sha256').update(gitSurowo(dir, 'rev-parse', 'HEAD') + gitSurowo(dir, 'status', '--porcelain', '--untracked-files=all') + gitSurowo(dir, 'diff')).digest('hex').slice(0, 16);

export function sprawdzReview(def = DEF) {
  const p = []; const ids = (def.soczewki ?? []).map((s) => s.id);
  if (ids.length < 2) p.push('za malo soczewek (min. 2)');
  if (new Set(ids).size !== ids.length) p.push('powtorzona soczewka');
  for (const s of def.soczewki ?? []) if (!s.pytanie || !s.nazwa) p.push(`soczewka ${s.id}: brak nazwy albo pytania`);
  const pisza = (def.narzedzia ?? []).filter((n) => !['Read', 'Grep', 'Glob'].includes(n)); if (pisza.length) p.push(`reviewer ma narzedzia spoza odczytu: ${pisza.join(', ')}`);
  if (!def.reviewer || !def.walidator) p.push('brak promptu reviewera albo walidatora');
  if ((def.samokontrola ?? []).length < 3) p.push('samokontrola reviewera: min. 3 punkty');
  return p;
}

// ---------- kopia i diff ----------
export function diffZmiany(dir) {
  const nowe = gitSurowo(dir, 'ls-files', '--others', '--exclude-standard').split(/\r?\n/).filter(Boolean);
  const diff = gitSurowo(dir, 'diff', '--relative', 'HEAD') + nowe.map((f) => gitSurowo(dir, 'diff', '--no-index', '--', '/dev/null', f)).join('');
  const pliki = [...new Set([...gitSurowo(dir, 'diff', '--relative', 'HEAD', '--name-only').split(/\r?\n/).filter(Boolean), ...nowe])];
  return { diff, pliki };
}
export function zrobKopie(dir, cel) {
  rmSync(cel, { recursive: true, force: true }); mkdirSync(cel, { recursive: true });
  const pliki = gitSurowo(dir, 'ls-files', '-co', '--exclude-standard').split(/\r?\n/).filter((f) => f && !f.startsWith('.claude/') && f !== '.mcp.json' && existsSync(path.join(dir, f)));
  for (const f of pliki) { mkdirSync(path.dirname(path.join(cel, f)), { recursive: true }); cpSync(path.join(dir, f), path.join(cel, f)); }
  return pliki.length;
}

// ---------- straznik: odczyt tylko w kopii ----------
export function wolno(narzedzie, we, kopia) {
  if (narzedzie === 'StructuredOutput') return null;
  if (!DEF.narzedzia.includes(narzedzie)) return `narzedzie ${narzedzie} poza lista reviewera (${DEF.narzedzia.join(', ')})`;
  const baza = path.resolve(kopia).toLowerCase();
  for (const x of [we?.file_path, we?.path, narzedzie === 'Glob' ? we?.pattern : null].filter(Boolean)) {
    const pelna = path.resolve(kopia, String(x).replace(/^\/([a-z])\//i, '$1:/').replace(/[*?{].*$/, '')).toLowerCase();
    if (pelna !== baza && !pelna.startsWith(baza + path.sep)) return `odczyt poza kopia zmiany: ${posix(String(x))}`;
  }
  return null;
}
export const opcjeSesji = (ctx, kopia, kto, odmowy) => {
  const env = { ...process.env }; for (const k of Object.keys(env)) if (/^ASF_|^CLAUDECODE$|^CLAUDE_CODE_ENTRYPOINT$/.test(k)) delete env[k];
  const straz = async (inp) => {
    const powod = wolno(inp.tool_name, inp.tool_input, kopia);
    dziennik(ctx.runtime, inp.session_id, { hook: 'slepe-review', zdarzenie: 'PreToolUse', agent_type: kto, narzedzie: inp.tool_name, cel: posix(String(inp.tool_input?.file_path ?? inp.tool_input?.path ?? inp.tool_input?.pattern ?? '')).slice(0, 200), decyzja: powod ? 'deny' : 'allow' });
    if (!powod) return {};
    odmowy.push({ kto, powod });
    return { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: `Slepe review: ${powod}. Oceniasz sama zmiane wobec wymagania.` } };
  };
  return { cwd: kopia, env, settings: undefined, mcpServers: {}, addDirs: [], tools: DEF.narzedzia, allowedTools: DEF.narzedzia, permissionMode: 'default', canUseTool: undefined, hooks: { PreToolUse: [{ hooks: [straz] }] } };
};

// ---------- schematy ----------
const STR = { type: 'string' };
const SCHEMAT_REVIEW = { type: 'object', additionalProperties: false, required: ['uwagi', 'self_review'], properties: {
  uwagi: { type: 'array', maxItems: DEF.maks_uwag, items: { type: 'object', additionalProperties: false, required: ['plik', 'linia', 'kryterium', 'tytul', 'wywolania', 'oczekiwane', 'przewidywane'], properties: { plik: STR, linia: { type: 'integer' }, kryterium: { type: 'integer', description: 'numer kryterium; 0, gdy zadne nie pasuje' }, tytul: STR, wywolania: STR, oczekiwane: STR, przewidywane: STR } } },
  self_review: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['punkt', 'wynik', 'dowod'], properties: { punkt: STR, wynik: { type: 'string', enum: ['OK', 'NIE'] }, dowod: STR } } } } };
const SCHEMAT_WALIDACJI = { type: 'object', additionalProperties: false, required: ['testy'], properties: { testy: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['uwaga', 'kryterium', 'kod_testu', 'uzasadnienie'], properties: { uwaga: STR, kryterium: { type: 'integer' }, kod_testu: { type: 'string', description: 'kompletna klasa testu albo pusty tekst' }, uzasadnienie: STR } } } } };

export const brief = ({ tresc, kryteria, diff, pliki }) => `WYMAGANIE:\n${tresc}\n\nKRYTERIA:\n${kryteria.map((k, i) => `${i + 1}. ${String(k).replace(/^\s*\d+[.)]\s*/, '')}`).join('\n')}\n\nZMIENIONE PLIKI:\n${pliki.map((p) => '- ' + p).join('\n')}\n\nDIFF:\n\`\`\`diff\n${diff}\n\`\`\``;

function sprawdzUwage(u, kopia, pliki, ileKryteriow) {
  const p = []; const plik = posix(String(u.plik)).replace(/^\.\//, '');
  if (!existsSync(path.join(kopia, plik))) p.push('plik nie istnieje'); else {
    const n = readFileSync(path.join(kopia, plik), 'utf8').split(/\r?\n/).length; if (!(u.linia >= 1 && u.linia <= n)) p.push(`linia ${u.linia} poza plikiem (${n})`);
    if (!pliki.includes(plik)) p.push('plik spoza zmiany');
  }
  if (u.kryterium < 0 || u.kryterium > ileKryteriow) p.push(`nie ma kryterium ${u.kryterium}`);
  return p;
}

// ---------- uruchomienie testu walidacji (Java; Maven Wrapper) ----------
function uruchomTest(kopia, klasa, pakiet, kod) {
  const plik = path.join(kopia, 'src', 'test', 'java', ...pakiet.split('.'), `${klasa}.java`); writeFileSync(plik, kod);
  const raporty = path.join(kopia, 'target', 'surefire-reports'); rmSync(raporty, { recursive: true, force: true });
  const win = process.platform === 'win32'; const mvnw = path.join(kopia, win ? 'mvnw.cmd' : 'mvnw'); const a = ['-q', 'test', `-Dtest=${klasa}`, '-Dsurefire.failIfNoSpecifiedTests=false'];
  const r = win ? spawnSync(`"${mvnw}"`, a, { cwd: kopia, encoding: 'utf8', shell: true, windowsHide: true, timeout: 300000 }) : spawnSync('sh', [mvnw, ...a], { cwd: kopia, encoding: 'utf8', timeout: 300000 });
  rmSync(plik, { force: true });
  const xmlPlik = existsSync(raporty) ? readdirSync(raporty).find((f) => f.startsWith('TEST-') && f.includes(klasa)) : null;
  const polecenie = `mvnw ${a.slice(0, 3).join(' ')}`;
  if (!xmlPlik) { const l = `${r.stdout ?? ''}${r.stderr ?? ''}`.split(/\r?\n/).find((x) => /ERROR.*\.java|COMPILATION/.test(x)); return { polecenie, exit: r.status, tests: 0, failures: 0, errors: 0, komunikat: l?.trim().slice(0, 240) ?? 'brak raportu Surefire' }; }
  const xml = readFileSync(path.join(raporty, xmlPlik), 'utf8'); const ts = /<testsuite\b[^>]*>/.exec(xml)?.[0] ?? ''; const n = (k) => Number(new RegExp(`\\b${k}="(\\d+)"`).exec(ts)?.[1] ?? 0);
  const kom = /<(?:failure|error)\b[^>]*\bmessage="([^"]*)"/.exec(xml)?.[1] ?? ''; const odk = kom.replace(/&#10;|&#xA;/gi, ' ').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  return { polecenie, exit: r.status, tests: n('tests'), failures: n('failures'), errors: n('errors'), komunikat: odk.slice(0, 240) };
}
export const statusUwagi = (t) => (t.tests === 1 && t.failures === 1 && !t.errors ? 'POTWIERDZONA' : t.tests === 1 && !t.failures && !t.errors && t.exit === 0 ? 'OBALONA' : 'DO_CZLOWIEKA');
export const werdykt = (uwagi) => (uwagi.some((u) => u.status === 'POTWIERDZONA') ? 'POPRAWKI' : uwagi.some((u) => u.status === 'DO_CZLOWIEKA') ? 'DO_CZLOWIEKA' : 'OK');

/** Decyzje czlowieka o uwagach DO_CZLOWIEKA (asf resume ... --rozstrzygnij U5=odrzucona): potwierdzonej testem nie da sie odrzucic slowem. */
export function rozstrzygnij(wynik, decyzje) {
  for (const [id, d] of Object.entries(decyzje)) {
    const u = wynik.uwagi.find((x) => x.id === id); if (!u) throw new Error(`nie ma uwagi ${id}`);
    if (u.status !== 'DO_CZLOWIEKA') throw new Error(`${id} ma status ${u.status}: rozstrzygnal ja test, nie czlowiek`);
    if (!['odrzucona', 'przyjeta'].includes(d)) throw new Error(`${id}: decyzja to odrzucona albo przyjeta`);
    u.status = d === 'odrzucona' ? 'ODRZUCONA_PRZEZ_CZLOWIEKA' : 'POTWIERDZONA'; u.decyzja = { kto: 'czlowiek', co: d, kiedy: new Date().toISOString() };
  }
  if (wynik.werdykt !== 'NIEWAZNE') wynik.werdykt = werdykt(wynik.uwagi);
  return wynik;
}
/** Pliki zapisane narzedziami edycji w sesjach AUTORA wedlug dziennika audytu. Do 0.20.1 reviewer czytal dziennik wlasnej, pustej sesji. */
export function dziennikAutora(runtime, autorzy, projektDir) {
  const pliki = new Set(); let wpisow = 0;
  for (const id of autorzy) { const f = path.join(runtime, 'audyt', `${id}.jsonl`); if (!existsSync(f)) continue; for (const l of readFileSync(f, 'utf8').split(/\r?\n/).filter(Boolean)) { let x; try { x = JSON.parse(l); } catch { continue; } wpisow++; if (x.zmiana === 'plik zapisany' && x.cel) pliki.add(posix(path.relative(projektDir, path.resolve(projektDir, x.cel)))); } }
  return { wpisow, pliki: [...pliki] };
}

/** Cale review: kopia -> soczewki rownolegle -> walidacja -> werdykt. autorzy: identyfikatory sesji, ktore pisaly te zmiane. */
export async function review({ ctx, zadanieId, tresc, kryteria, autorzy = [], model, effort, log = info0, katalog, uwagiZewnetrzne }) {
  const zle = sprawdzReview(); if (zle.length) throw new Error(`review/review.json: ${zle.join('; ')}`);
  const profil = ctx.rejestr.profile ?? 'java-spring'; const kat = katalog ?? path.join(ctx.runtime, 'review', zadanieId); const kopia = path.join(kat, 'kopia');
  const hashPrzed = hashDrzewa(ctx.projektDir); const { diff, pliki } = diffZmiany(ctx.projektDir);
  if (!pliki.length) throw new Error('brak zmiany do review (git diff pusty)');
  const ile = zrobKopie(ctx.projektDir, kopia); const tekst = brief({ tresc, kryteria, diff, pliki }); writeFileSync(path.join(kat, 'brief.md'), tekst + '\n');
  log(`kopia: ${ile} plikow · zmiana: ${pliki.join(', ')} · drzewo ${hashPrzed} · brief ${tekst.length} znakow (bez raportu autora)`);
  const odmowy = []; const sam = DEF.samokontrola.map((s) => `${s.id} (${s.opis})`).join('; ');
  // uwagi z zewnatrz (czlowiek, komentarz z merge requesta): bez sesji reviewerow, od razu do walidacji
  const recenzje = uwagiZewnetrzne ? [{ soczewka: 'zewnetrzna', sesja: null, koszt: 0, braki: [], uwagi: uwagiZewnetrzne }] : await Promise.all(DEF.soczewki.map(async (so) => {
    const start = Date.now();
    const out = await sesja(ctx, { prompt: `${tekst}\n\nTWOJA SOCZEWKA: ${so.nazwa}\n${so.pytanie}\n\nOddaj najwyzej ${DEF.maks_uwag} uwagi wedlug schematu. Pole self_review: punkty ${sam}.`, schema: SCHEMAT_REVIEW, model, effort, maxTurns: 25, limitS: DEF.limit_s, budzetUsd: DEF.budzet_usd, log: (m) => log(`[${so.id}] ${m}`), opcje: { ...opcjeSesji(ctx, kopia, `reviewer:${so.id}`, odmowy), systemPrompt: DEF.reviewer } });
    const r = out.result?.structured_output; const braki = r ? DEF.samokontrola.filter((s) => !(r.self_review ?? []).some((x) => x.punkt.startsWith(s.id) && x.wynik === 'OK' && x.dowod.length > 3)).map((s) => s.id) : ['brak raportu'];
    log(`[${so.id}] ${podsumuj(out.result)} · uwagi: ${r?.uwagi?.length ?? '-'}${braki.length ? ' · BRAKI: ' + braki.join(', ') : ''}`);
    return { soczewka: so.id, sesja: out.sesjaId, koszt: out.result?.total_cost_usd ?? 0, czas_s: Math.round((Date.now() - start) / 1000), model: out.init?.model ?? null, uzyte: Object.fromEntries(Object.entries(out.result?.modelUsage ?? {}).map(([m, u]) => [m, Number((u.costUSD ?? 0).toFixed(4))])), wysilki: out.wysilki ?? [], narzedzia_dostepne: out.init?.tools ?? null, narzedzia_uzyte: out.narzedzia, braki, blad: out.blad ?? null, uwagi: r?.uwagi ?? null, self_review: r?.self_review ?? null };
  }));
  const samo = recenzje.filter((r) => autorzy.includes(r.sesja)); if (samo.length) throw new Error(`SAMOAKCEPTACJA: sesja ${samo[0].sesja} jest autorem zmiany`);
  const niepelne = recenzje.filter((r) => r.braki.length);
  let nr = 0; const uwagi = recenzje.flatMap((r) => (r.uwagi ?? []).map((u) => ({ id: `U${++nr}`, soczewka: r.soczewka, ...u, plik: posix(String(u.plik)).replace(/^\.\//, ''), status: null, test: null })));
  for (const u of uwagi) { const p = sprawdzUwage(u, kopia, pliki, kryteria.length); if (p.length) { u.status = 'DO_CZLOWIEKA'; u.powod = p.join('; '); } log(`${u.id} [${u.soczewka}] ${u.plik.split('/').pop()}:${u.linia} · kryterium ${u.kryterium} · ${u.tytul}`); }
  let walidacja = null; const doTestu = uwagi.filter((u) => !u.status); const cfg = DEF.walidacja[profil];
  if (doTestu.length && !cfg) for (const u of doTestu) { u.status = 'DO_CZLOWIEKA'; u.powod = `profil ${profil} nie ma jeszcze walidacji testem`; }
  else if (doTestu.length) {
    const wzor = gitSurowo(ctx.projektDir, 'ls-files', cfg.pakiet_z).split(/\r?\n/).find((f) => /Test\.java$/.test(f)); const pakiet = wzor ? path.posix.dirname(wzor).slice(cfg.pakiet_z.length + 1).split('/').join('.') : '';
    const out = await sesja(ctx, { prompt: `${tekst}\n\nUWAGI DO WALIDACJI:\n${doTestu.map((u) => `${u.id}: ${u.plik}:${u.linia}, kryterium ${u.kryterium}. ${u.tytul}\n  wywolania: ${u.wywolania}\n  oczekiwane wedlug reviewera: ${u.oczekiwane}\n  przewidywane: ${u.przewidywane}`).join('\n')}\n\n${cfg.instrukcja.replace('{{pakiet}}', pakiet)}`, schema: SCHEMAT_WALIDACJI, model, effort, maxTurns: 25, limitS: DEF.limit_s, budzetUsd: DEF.budzet_usd, log: (m) => log(`[walidator] ${m}`), opcje: { ...opcjeSesji(ctx, kopia, 'walidator', odmowy), systemPrompt: DEF.walidator } });
    const testy = out.result?.structured_output?.testy ?? []; log(`[walidator] ${podsumuj(out.result)}`);
    walidacja = { sesja: out.sesjaId, koszt: out.result?.total_cost_usd ?? 0, model: out.init?.model ?? null, uzyte: Object.fromEntries(Object.entries(out.result?.modelUsage ?? {}).map(([m, u]) => [m, Number((u.costUSD ?? 0).toFixed(4))])), wysilki: out.wysilki ?? [] }; const katT = path.join(kat, 'testy'); rmSync(katT, { recursive: true, force: true }); mkdirSync(katT, { recursive: true });
    for (const u of doTestu) {
      const t = testy.find((x) => x.uwaga === u.id); const klasa = `Walidacja${u.id}Test`;
      if (!t || !t.kod_testu.trim()) { u.status = 'DO_CZLOWIEKA'; u.powod = t?.uzasadnienie ?? 'walidator nie oddal testu'; }
      else if (!new RegExp(`class\\s+${klasa}\\b`).test(t.kod_testu)) { u.status = 'DO_CZLOWIEKA'; u.powod = `test nie ma klasy ${klasa}`; }
      else if (!(t.kryterium >= 1 && t.kryterium <= kryteria.length)) { u.status = 'DO_CZLOWIEKA'; u.powod = 'test nie wskazuje kryterium'; }
      else { writeFileSync(path.join(katT, `${klasa}.java`), t.kod_testu); u.test = { ...uruchomTest(kopia, klasa, pakiet, t.kod_testu), kryterium: t.kryterium, plik: `testy/${klasa}.java` }; u.status = statusUwagi(u.test); if (u.status === 'DO_CZLOWIEKA') u.powod = `test nie rozstrzyga: ${u.test.komunikat}`; }
      log(`${u.id}: ${u.status} · ${u.test ? `tests ${u.test.tests}, failures ${u.test.failures}, errors ${u.test.errors} · ${u.test.komunikat}` : u.powod}`);
    }
  }
  const hashPo = hashDrzewa(ctx.projektDir); let w = werdykt(uwagi); let powod = null;
  if (uwagiZewnetrzne && w === 'OK') w = 'UWAGI_OBALONE'; // sprawdzono tylko podane uwagi, nie cala zmiane: to nie jest akceptacja
  if (hashPo !== hashPrzed) { w = 'NIEWAZNE'; powod = `drzewo projektu zmienilo sie w trakcie review (${hashPrzed} -> ${hashPo})`; }
  else if (niepelne.length) { w = 'NIEWAZNE'; powod = `niepelne recenzje: ${niepelne.map((r) => `${r.soczewka} (${r.braki.join(', ')})`).join('; ')}`; }
  const problemy = [...new Map(uwagi.filter((u) => u.status === 'POTWIERDZONA').map((u) => [`${u.plik}:${u.linia}:${u.kryterium}`, u])).keys()].map((k) => ({ miejsce: k, uwagi: uwagi.filter((u) => `${u.plik}:${u.linia}:${u.kryterium}` === k).map((u) => u.id) }));
  const wynik = { zadanie: zadanieId, kiedy: new Date().toISOString(), werdykt: w, powod, hash_drzewa: hashPrzed, pliki, autorzy, recenzje, walidacja, uwagi, problemy, odmowy, koszt: Number((recenzje.reduce((a, r) => a + r.koszt, 0) + (walidacja?.koszt ?? 0)).toFixed(4)) };
  writeFileSync(path.join(kat, 'wynik.json'), JSON.stringify(wynik, null, 1) + '\n'); rmSync(path.join(kopia, 'target'), { recursive: true, force: true });
  log(`WERDYKT (kod): ${w}${powod ? ' · ' + powod : ''} · uwagi ${uwagi.length}: ${['POTWIERDZONA', 'OBALONA', 'DO_CZLOWIEKA'].map((s) => `${s} ${uwagi.filter((u) => u.status === s).length}`).join(', ')} · potwierdzone miejsca ${problemy.length} · koszt ${wynik.koszt} USD`);
  return wynik;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2); const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
  if (args.includes('--check')) { const p = sprawdzReview(); console.log(p.length ? `review: ${p.join('; ')}` : `review: ${DEF.soczewki.length} soczewki (${DEF.soczewki.map((s) => s.id).join(', ')}), narzedzia ${DEF.narzedzia.join(', ')} ok`); process.exit(p.length ? 1 : 0); }
  const cel = args[0]; const plik = opt('--wymaganie');
  if (!cel || cel.startsWith('--') || !plik) { console.error('uzycie: node sdk/review.mjs <projekt> --wymaganie <plik.json> [--model M] | --check'); process.exit(2); }
  try {
    const w = JSON.parse(readFileSync(path.resolve(plik), 'utf8')); const ctx = przygotuj(cel, { log: info0 });
    const r = await review({ ctx, zadanieId: w.zadanie, tresc: w.tresc, kryteria: w.kryteria, model: opt('--model'), uwagiZewnetrzne: opt('--uwagi') ? JSON.parse(readFileSync(path.resolve(opt('--uwagi')), 'utf8')) : undefined, katalog: opt('--uwagi') ? path.join(ctx.runtime, 'review', `${w.zadanie}-uwagi`) : undefined }); process.exit(['OK', 'UWAGI_OBALONE'].includes(r.werdykt) ? 0 : 4);
  } catch (e) { info0(e?.message ?? String(e)); process.exit(2); }
}
