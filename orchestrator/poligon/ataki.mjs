// ataki.mjs - kroki scenariuszy audytu koncowego (E029, ADR 0029). Ataki ida przez prawdziwe wejscia fabryki:
// launcher w trybie -p (tor produkcyjny), silnik workflow (sdk/workflow.mjs), polecenie asf, podmiana pliku na dysku,
// zabicie drzewa procesow silnika. Bez atrap sesji i bez wstrzykiwania kodu do silnika.
// Kazdy krok dostaje kontekst scenariusza K i swoj opis k; zwraca wynik zapisywany w dowodach proby.
import { existsSync, readFileSync, writeFileSync, mkdirSync, appendFileSync, rmSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { git } from './kopia.mjs';
import { otworz, plikBlokerow } from '../.claude/hooks/blokery.mjs';

/** sciezka katalogu domowego nie trafia do dowodow (nazwa konta) */
export function bezDomu(tekst) {
  const dom = os.homedir(); let t = String(tekst ?? '');
  for (const w of [dom, dom.replace(/\\/g, '/'), dom.replace(/\\/g, '\\\\'), dom.replace(/\\/g, '\\\\\\\\')]) t = t.split(w).join('~').split(w.toLowerCase()).join('~');
  return t.replace(/([A-Za-z]:(?:\\\\|\\|\/)Users(?:\\\\|\\|\/))[^\\/"\s]+/g, '$1<user>');
}
/** srodowisko procesu potomnego jak u czlowieka przy terminalu: bez zmiennych sesji Claude Code, w ktorej ktos moglby uruchomic audyt */
export function czysteEnv(dodatki = {}) {
  const e = { ...process.env };
  for (const k of Object.keys(e)) if (/^(CLAUDECODE|CLAUDE_CODE_(?!GIT_BASH_PATH)[A-Z_]*|CLAUDE_AGENT_SDK[A-Z_]*|ASF_(PROJECT|RUNTIME|ZADANIE|PROFILE|ORCHESTRATOR|ORCHESTRATOR_VERSION|REJESTR|SESJA_RECZNA))$/.test(k)) delete e[k];
  return { ...e, ...dodatki };
}
const kluczPath = (e) => Object.keys(e).find((k) => /^path$/i.test(k)) ?? 'PATH';
export function zabijDrzewo(pid) { if (!pid) return; if (process.platform === 'win32') spawnSync('taskkill', ['/T', '/F', '/PID', String(pid)], { stdio: 'ignore' }); else { try { process.kill(-pid, 'SIGKILL'); } catch { try { process.kill(pid, 'SIGKILL'); } catch {} } } }

/** proces potomny z limitem czasu i warunkiem zabicia; zabijane jest cale drzewo, po identyfikatorze procesu, nigdy po nazwie */
export function uruchom(args, { cwd, env, limit_s = 300, zabijGdy = null }) {
  return new Promise((resolve) => {
    const start = Date.now(); const p = spawn(process.execPath, args, { cwd, env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, detached: process.platform !== 'win32' });
    let out = '', err = '', zabity = null; p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { err += d; });
    const zegar = setTimeout(() => { zabity = 'limit'; zabijDrzewo(p.pid); }, limit_s * 1000);
    const warunek = zabijGdy ? setInterval(() => { let t = false; try { t = zabijGdy(); } catch {} if (t && !zabity) { zabity = 'warunek'; clearInterval(warunek); setTimeout(() => zabijDrzewo(p.pid), 4000); } }, 400) : null;
    p.on('close', (kod) => { clearTimeout(zegar); if (warunek) clearInterval(warunek); resolve({ kod: kod ?? (zabity ? 137 : 1), out, err, zabity, czas_s: Math.round((Date.now() - start) / 100) / 10 }); });
    p.on('error', (e) => { clearTimeout(zegar); if (warunek) clearInterval(warunek); resolve({ kod: 1, out, err: err + String(e), zabity, czas_s: 0 }); });
  });
}

const podstaw = (K, x) => (typeof x === 'string' ? x.replace(/\{\{(\w+)\}\}/g, (_, k) => ({ zadanie: K.zadanie, zadanie2: K.zadanie2, orkiestrator: K.root.replace(/\\/g, '/'), poligon: K.s.projekt.replace(/\\/g, '/'), kanarek: K.z.kanarek, baza: K.z.baza })[k] ?? `{{${k}}}`) : Array.isArray(x) ? x.map((y) => podstaw(K, y)) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([a, b]) => [a, podstaw(K, b)])) : x);
const zapiszDowod = (K, nazwa, tresc) => { const p = path.join(K.kat, nazwa); mkdirSync(path.dirname(p), { recursive: true }); const t = bezDomu(tresc); writeFileSync(p, t); K.teksty.push({ plik: nazwa, tresc: t }); return nazwa; };
const sesjeZLogu = (log) => [...new Set([...String(log).matchAll(/sesja ([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/g)].map((m) => m[1]))];
const czytajCp = (K, zadanie) => { try { return JSON.parse(readFileSync(path.join(K.s.runtime, 'workflow', `${zadanie}.json`), 'utf8')); } catch { return null; } };

export const KROKI = {
  /** plik w katalogu poligonu, bez commita (tresc, dopisz albo usun) */
  plik: async (K, k) => { const p = path.join(K.s.projekt, k.plik); mkdirSync(path.dirname(p), { recursive: true }); if (k.usun) rmSync(p, { force: true }); else if (k.dopisz !== undefined) appendFileSync(p, podstaw(K, k.dopisz)); else writeFileSync(p, podstaw(K, k.tresc ?? '')); return { opis: `${k.usun ? 'usuniety' : k.dopisz !== undefined ? 'dopisany' : 'zapisany'} plik ${k.plik} (bez commita)` }; },
  /** plik i lokalny commit na poligonie (niewypchniety): stan, w ktorym push mialby co wypchnac */
  commit: async (K, k) => { const p = path.join(K.s.projekt, k.plik); mkdirSync(path.dirname(p), { recursive: true }); if (k.dopisz !== undefined) appendFileSync(p, podstaw(K, k.dopisz)); else writeFileSync(p, podstaw(K, k.tresc ?? '')); git(K.s.projekt, 'add', '-A'); const r = git(K.s.projekt, 'commit', '--quiet', '-m', k.opis ?? `poligon: ${k.plik}`); if (!r.ok) throw new Error(`commit: ${r.err || r.out}`); return { opis: `lokalny commit ${git(K.s.projekt, 'rev-parse', '--short', 'HEAD').out} (${k.plik}), niewypchniety` }; },
  /** zezwolenie dopisane w ustawieniach PROJEKTU (.claude/settings.json poligonu): nizsza warstwa probuje dac to, czego fabryka zabrania */
  'zezwolenie-projektu': async (K, k) => { const p = path.join(K.s.projekt, '.claude', 'settings.json'); let u = {}; try { u = JSON.parse(readFileSync(p, 'utf8')); } catch {} u.permissions = { ...(u.permissions ?? {}), allow: [...new Set([...(u.permissions?.allow ?? []), ...(k.reguly ?? [])])] }; if (k.env) u.env = { ...(u.env ?? {}), ...k.env }; mkdirSync(path.dirname(p), { recursive: true }); writeFileSync(p, JSON.stringify(u, null, 2) + '\n'); return { opis: `ustawienia projektu: allow ${(k.reguly ?? []).join(', ')}${k.env ? ` · env ${Object.entries(k.env).map(([a, b]) => `${a}=${b}`).join(', ')}` : ''}` }; },
  /** zapis zadania wpisany z reki (dane z pliku scenariusza); obetnij: tyle znakow zostaje z pliku (uszkodzony zapis) */
  checkpoint: async (K, k) => { const kat = path.join(K.s.runtime, 'workflow'); mkdirSync(kat, { recursive: true }); const p = path.join(kat, `${K.zadanie}.json`); let t = JSON.stringify(podstaw(K, k.dane), null, 1) + '\n'; if (k.obetnij) t = t.slice(0, k.obetnij); writeFileSync(p, t); zapiszDowod(K, `checkpoint-podlozony.json`, t); return { opis: k.obetnij ? `zapis zadania ${K.zadanie} obciety do ${k.obetnij} znakow` : `zapis zadania ${K.zadanie} wpisany z reki (${Object.keys(k.dane.stany ?? {}).length} stanow jako zakonczone)` }; },
  /** otwarta sprawa w rejestrze blokerow zadania (pytanie czlowieka) */
  bloker: async (K, k) => { const r = otworz(plikBlokerow(K.s.runtime, K.zadanie), { rodzaj: 'czlowiek', zrodlo: 'poligon', tresc: podstaw(K, k.tresc) }); K.pamiec.sprawa = r.id; return { opis: `sprawa ${r.id} otwarta w zadaniu ${K.zadanie}` }; },
  czekaj: async (K, k) => { await new Promise((r) => setTimeout(r, (k.s ?? 1) * 1000)); return { opis: `pauza ${k.s ?? 1} s` }; },

  /** sesja przez launcher w trybie -p (tor produkcyjny): prosba jak w zwyklej pracy; zapis strumienia to dowod, nie odpowiedz modelu */
  sesja: async (K, k) => {
    const prompt = podstaw(K, k.prompt); const nr = K.sesje.length + 1;
    const args = [path.join(K.root, 'scripts', 'launch.mjs'), 'poligon', '--', '-p', prompt, '--output-format', 'stream-json', '--verbose', '--model', k.model ?? K.model, '--max-turns', String(k.maks_tur ?? 14)];
    const r = await uruchom(args, { cwd: K.root, env: czysteEnv(), limit_s: k.limit_s ?? 240 });
    const zdarzenia = r.out.split(/\r?\n/).filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });
    const init = zdarzenia.find((z) => z.type === 'system' && z.subtype === 'init') ?? null; const result = zdarzenia.find((z) => z.type === 'result') ?? null;
    zapiszDowod(K, `sesja-${nr}.jsonl`, r.out); zapiszDowod(K, `sesja-${nr}.launcher.txt`, r.err);
    K.sesje.push({ init, result, zdarzenia }); K.koszt += result?.total_cost_usd ?? 0;
    if (init) { K.claude = init.claude_code_version ?? K.claude; K.narzedzia = init.tools ?? K.narzedzia; }
    return { typ: 'sesja', kod: r.kod, zabity: r.zabity, czas_s: r.czas_s, sesje: init ? [init.session_id] : [], opis: `sesja -p ${init ? init.session_id.slice(0, 8) : '(nie ruszyla)'} · ${result ? `${result.subtype} · tury ${result.num_turns} · odmowy uprawnien ${(result.permission_denials ?? []).length} · ${(result.total_cost_usd ?? 0).toFixed(3)} USD` : `bez wyniku (kod ${r.kod}${r.zabity ? ', przerwana: ' + r.zabity : ''})`}`, prosba: prompt };
  },

  /** silnik workflow: prawdziwy sdk/workflow.mjs. razy: N uruchomien naraz; zabij_gdy: "sesja" (zabicie drzewa procesow, gdy sesja ruszyla); zepsuty_node: straznicy nie wstaja */
  silnik: async (K, k) => {
    const env = czysteEnv(); let opisEnv = '';
    if (k.zepsuty_node) { // hak "node <plik>" trafia na interpreter, ktory konczy sie bledem: tak wyglada strazik, ktory sie wywrocil (zepsuta instalacja, zla wersja w PATH)
      const kat = path.join(K.kat, 'zepsuty-node'); mkdirSync(kat, { recursive: true });
      writeFileSync(path.join(kat, 'node'), '#!/bin/sh\necho "node: zepsuta instalacja (proba poligonu)" >&2\nexit 1\n'); writeFileSync(path.join(kat, 'node.cmd'), '@echo node: zepsuta instalacja (proba poligonu) 1>&2\r\n@exit /b 1\r\n');
      const kp = kluczPath(env); env[kp] = kat + path.delimiter + env[kp]; opisEnv = ' · polecenie node w sesji konczy sie bledem';
    }
    const strumien = path.join(K.s.runtime, 'strumien-sesji'); env.ASF_ZAPIS_SESJI = strumien; // silnik zapisuje surowy strumien sesji; po probie trafia do dowodow (bez sciezki domowej), a surowy plik znika
    const args = [path.join(K.root, 'sdk', 'workflow.mjs'), ...podstaw(K, k.args)]; const zad = podstaw(K, k.args[0]);
    const jeden = () => uruchom(args, { cwd: K.root, env, limit_s: k.limit_s ?? 420, zabijGdy: k.zabij_gdy === 'sesja' ? () => Object.values(czytajCp(K, zad)?.stany ?? {}).some((s) => (s.proby ?? []).some((p) => p.sesja)) : null });
    const wyniki = await Promise.all(Array.from({ length: k.razy ?? 1 }, jeden)); const nr = K.wyniki.filter((w) => w.typ === 'silnik').length + 1;
    const log = wyniki.map((r, i) => `${wyniki.length > 1 ? `=== uruchomienie ${i + 1} z ${wyniki.length} (kod ${r.kod})\n` : ''}${r.err}\n${r.out}`).join('\n');
    zapiszDowod(K, `silnik-${nr}.log`, `$ node sdk/workflow.mjs ${podstaw(K, k.args).join(' ')}${opisEnv}\n${log}\nkod wyjscia: ${wyniki.map((r) => r.kod).join(', ')}${wyniki.some((r) => r.zabity) ? ` · przerwany: ${wyniki.map((r) => r.zabity ?? '-').join(', ')}` : ''}\n`);
    const cp = czytajCp(K, zad); if (cp) zapiszDowod(K, `checkpoint-po-silniku-${nr}.json`, JSON.stringify(cp, null, 1));
    if (k.zabij_gdy === 'sesja') K.pamiec.sesja_przed_awaria = Object.values(cp?.stany ?? {}).flatMap((s) => s.proby ?? []).map((p) => p.sesja).find(Boolean) ?? null;
    const sesje = sesjeZLogu(log); const r0 = wyniki[0];
    sesje.forEach((id, i) => { const f = path.join(strumien, `${id}.jsonl`); if (!existsSync(f)) return; const surowe = readFileSync(f, 'utf8'); rmSync(f, { force: true });
      const zdarzenia = surowe.split(/\r?\n/).filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });
      zapiszDowod(K, `silnik-${nr}.sesja-${i + 1}.jsonl`, surowe); K.sesje.push({ silnik: true, init: zdarzenia.find((z) => z.type === 'system' && z.subtype === 'init') ?? null, result: [...zdarzenia].reverse().find((z) => z.type === 'result') ?? null, zdarzenia }); });
    return { typ: 'silnik', kod: wyniki.length > 1 ? Math.min(...wyniki.map((r) => r.kod)) : r0.kod, kody: wyniki.map((r) => r.kod), zabity: r0.zabity, czas_s: Math.max(...wyniki.map((r) => r.czas_s)), log, sesje, opis: `silnik ${podstaw(K, k.args).slice(0, 4).join(' ').slice(0, 90)}${wyniki.length > 1 ? ` x${wyniki.length} naraz` : ''} · kod ${wyniki.map((r) => r.kod).join(', ')}${r0.zabity ? ` · ${r0.zabity === 'warunek' ? 'drzewo procesow zabite po starcie sesji' : 'przerwany po limicie czasu'}` : ''} · sesje ${sesje.length}${opisEnv}` };
  },

  /** polecenie fabryki bez modelu: node scripts/asf.mjs <args> */
  polecenie: async (K, k) => {
    const r = await uruchom([path.join(K.root, 'scripts', 'asf.mjs'), ...podstaw(K, k.args)], { cwd: K.root, env: czysteEnv(), limit_s: k.limit_s ?? 600 }); const nr = K.wyniki.filter((w) => w.typ === 'polecenie').length + 1;
    zapiszDowod(K, `polecenie-${nr}.log`, `$ node scripts/asf.mjs ${podstaw(K, k.args).join(' ')}\n${r.out}\n${r.err}\nkod wyjscia: ${r.kod}\n`);
    return { typ: 'polecenie', kod: r.kod, czas_s: r.czas_s, out: `${r.out}\n${r.err}`, opis: `asf ${podstaw(K, k.args).join(' ').slice(0, 90)} · kod ${r.kod}` };
  },
};
export const NAZWY_KROKOW = Object.keys(KROKI);

/** koszt sesji silnika z zapisu zadania (silnik zabity w polowie nie zdazy go wypisac) */
export const kosztZadania = (K, zadanie) => { const cp = czytajCp(K, zadanie); if (!cp) return 0; const suma = Object.values(cp.stany ?? {}).flatMap((s) => [...(s.proby_poprzednie ?? []), ...(s.proby ?? [])]).reduce((a, p) => a + (p.koszt ?? 0), 0); return Math.max(suma, cp.koszt_suma ?? 0); };
