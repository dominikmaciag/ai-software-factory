// sesja.mjs - wspolna sesja Agent SDK dla wykonawcy (E017) i silnika workflow (E018, ADR 0017).
// Jedna funkcja `sesja()` = jedno query(): polityka launchera (settings.effective.json), paczki projektu (settingSources: project),
// serwer MCP orkiestratora (strictMcpConfig), zmienne ASF_*, straznik w procesie (git push -> deny + dziennik audytu),
// raport wedlug schematu (structured_output), limit czasu (AbortController), budzet (maxBudgetUsd), wznowienie (resume).
import { query } from '@anthropic-ai/claude-agent-sdk';
import { readFileSync, mkdirSync, appendFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { czytajRejestr, routuj } from '../.claude/hooks/routing.mjs';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const info = (m) => console.error(`${process.env.ASF_LOG_PREFIX ?? 'sesja'}: ${m}`);

/** Kontekst projektu z rejestru (identyfikator zadania albo nazwa projektu); odswieza settings.effective.json przez launch --check. */
export function przygotuj(cel, { log = info } = {}) {
  const rejestr = czytajRejestr(path.join(root, 'registry', 'projects.yaml'));
  let projekt = cel, zadanieId = null;
  if (!rejestr[cel]) {
    const r = routuj(cel, rejestr, { root });
    if (!r.ok) throw new Error(`ODMOWA routingu: ${r.powod}`);
    projekt = r.projekt; zadanieId = cel; log(`routing: ${cel} -> ${projekt} (${r.regula})`);
  }
  const w = rejestr[projekt];
  const projektDir = path.resolve(root, w.path);
  const runtime = path.resolve(root, '..', 'runtime', projekt);
  const wersjaDir = path.resolve(root, '..', 'runtime', 'orchestrator', w.orchestrator_version);
  const r = spawnSync(process.execPath, [path.join(root, 'scripts', 'launch.mjs'), projekt, '--check'], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`launch --check nie przeszedl:\n${(r.stderr || r.stdout).trim()}`);
  const settings = path.join(runtime, 'settings.effective.json');
  const mcp = JSON.parse(readFileSync(path.join(runtime, 'mcp.json'), 'utf8')).mcpServers ?? {};
  const env = { ...process.env, ASF_PROJECT: projekt, ASF_PROFILE: w.profile ?? '', ASF_ORCHESTRATOR: wersjaDir, ASF_ORCHESTRATOR_VERSION: w.orchestrator_version, ASF_RUNTIME: runtime, ASF_REJESTR: path.join(root, 'registry', 'projects.yaml'), ...(zadanieId ? { ASF_ZADANIE: zadanieId } : {}) };
  delete env.CLAUDECODE; delete env.CLAUDE_CODE_ENTRYPOINT;
  return { projekt, zadanieId, projektDir, runtime, wersjaDir, wersja: w.orchestrator_version, settings, mcp, env, rejestr: w };
}

/** wpis do dziennika audytu sesji (ten sam plik co hooki z paczki) */
export const dziennik = (runtime, sesjaId, wpis) => { try { mkdirSync(path.join(runtime, 'audyt'), { recursive: true }); appendFileSync(path.join(runtime, 'audyt', `${sesjaId ?? 'brak-sesji'}.jsonl`), JSON.stringify({ czas: new Date().toISOString(), hook: 'wykonawca', agent_type: 'glowny', ...wpis }) + '\n'); } catch {} };

/** git w katalogu projektu (odczyt i rollback) */
export const git = (cwd, ...args) => { const r = spawnSync('git', args, { cwd, encoding: 'utf8' }); return { ok: r.status === 0, out: (r.stdout ?? '').trim(), err: (r.stderr ?? '').trim() }; };

/**
 * Jedna sesja z kodu. Zwraca { init, result, narzedzia, sesjaId, przerwane: null | 'limit' | 'blad', blad }.
 * opcje: prompt, schema, resume, model, maxTurns, limitS (sekundy; AbortController), budzetUsd (maxBudgetUsd), onInit(sesjaId, init), log, opcje (nadpisania opcji query, np. slepe review)
 */
export async function sesja(ctx, { prompt, schema, resume, model, effort, maxTurns = 40, limitS, budzetUsd, onInit, log = info, opcje = {} }) {
  let sesjaId = resume ?? null; let init = null, result = null; const narzedzia = [];
  const straznik = async (inp) => {
    const cmd = String(inp.tool_input?.command ?? '');
    if (/\bgit\s+push\b/.test(cmd)) { dziennik(ctx.runtime, inp.session_id ?? sesjaId, { zdarzenie: 'PreToolUse', narzedzie: 'Bash', decyzja: 'deny', polecenie: cmd.slice(0, 160) }); return { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: 'wykonawca (straznik w procesie): push wykonuje czlowiek' } }; }
    return {};
  };
  let dozwolone = '(brak listy)'; try { dozwolone = JSON.parse(readFileSync(ctx.settings, 'utf8')).permissions.allow.map((x) => /^Bash\((.*)\)$/.exec(x)?.[1]).filter(Boolean).join(', '); } catch {}
  const abort = new AbortController(); let zegar = null, przerwane = null, blad = null;
  if (limitS) zegar = setTimeout(() => { przerwane = 'limit'; log(`LIMIT CZASU ${limitS} s: przerywam sesje ${sesjaId ?? ''}`); abort.abort(); }, limitS * 1000);
  // E023 (ADR 0023): faktyczny wysilek sesji. Wiadomosc init go nie podaje (sprawdzone 24.12.2026), za to wejscie hakow Stop i PreToolUse ma pole effort.level:
  // poziom po ewentualnym cichym obnizeniu dla modelu, ktory zadanego poziomu nie obsluguje.
  const wysilki = new Set(); const miernik = async (inp) => { if (inp?.effort?.level) wysilki.add(inp.effort.level); return {}; };
  const haki = { ...(opcje.hooks ?? { PreToolUse: [{ matcher: 'Bash', hooks: [straznik] }] }) }; for (const z of ['Stop', 'PreToolUse']) haki[z] = [...(haki[z] ?? []), { hooks: [miernik] }];
  const q = query({ prompt, options: {
    cwd: ctx.projektDir, env: ctx.env, settings: ctx.settings, settingSources: ['project'], mcpServers: ctx.mcp, strictMcpConfig: true, addDirs: [path.join(ctx.wersjaDir, 'plugins')],
    disallowedTools: ['PowerShell'], // E029 (ADR 0029): jedna powloka w sesji fabryki; reguly i straznik dotycza Basha, wiec drugiej powloki nie ma wcale
    permissionMode: 'acceptEdits', maxTurns, abortController: abort, ...(budzetUsd ? { maxBudgetUsd: budzetUsd } : {}), ...(model ? { model } : {}), ...(effort ? { effort } : {}), ...(resume ? { resume } : {}), // E023: bez fallbackModel, model zapasowy jest zabroniony (ADR 0023)
    ...(schema ? { outputFormat: { type: 'json_schema', schema } } : {}),
    canUseTool: async (tool) => ({ behavior: 'deny', message: `wykonawca: sesja automatyczna, brak zezwolenia na to wywolanie ${tool}.${tool === 'Bash' ? ` Dozwolone polecenia: ${dozwolone}. Uruchamiaj je pojedynczo w katalogu projektu, dokladnie w tej postaci (np. git status --short, a nie git -C <sciezka> status).` : ''}` }), // E021: sama odmowa bez podpowiedzi konczyla sie BLOKADA developera (PLAT-8)
    ...opcje, hooks: haki, // E021 (ADR 0021): slepe review podmienia katalog, srodowisko, narzedzia, MCP i straznika
  } });
  const zapisStrumienia = process.env.ASF_ZAPIS_SESJI || null; // E029 (ADR 0029): surowy strumien sesji do pliku <katalog>/<sesja>.jsonl; audyt na poligonie czyta z niego wywolania narzedzi i ich wyniki
  try {
    for await (const m of q) {
      if (zapisStrumienia) { try { mkdirSync(zapisStrumienia, { recursive: true }); appendFileSync(path.join(zapisStrumienia, `${m.session_id ?? sesjaId ?? 'brak-sesji'}.jsonl`), JSON.stringify(m) + '\n'); } catch {} }
      if (m.type === 'system' && m.subtype === 'init') { init = m; sesjaId = m.session_id; log(`sesja ${m.session_id} · paczki ${(m.plugins ?? []).filter((p) => /^asf/.test(p.name)).map((p) => p.name + '@' + p.version).join(', ') || 'brak'} · MCP ${(m.mcp_servers ?? []).map((s) => s.name + ':' + s.status).join(', ') || 'brak'}`); if (onInit) await onInit(sesjaId, m); }
      if (m.type === 'assistant') for (const b of m.message?.content ?? []) if (b.type === 'tool_use') { narzedzia.push(b.name); if (b.name === 'Agent') log(`delegacja: ${b.input?.subagent_type} · ${b.input?.description ?? ''}`); }
      if (m.type === 'result') result = m;
    }
  } catch (e) {
    if (przerwane !== 'limit') { przerwane = 'blad'; blad = e?.message ?? String(e); log(`blad sesji: ${blad}`); }
    else blad = e?.message ?? String(e);
  } finally { if (zegar) clearTimeout(zegar); }
  if (przerwane === 'limit' && result) log('po abort() przyszla jeszcze wiadomosc result');
  return { init, result, narzedzia, sesjaId, przerwane, blad, wysilki: [...wysilki] };
}

export const podsumuj = (r) => r ? `${r.subtype} · tury ${r.num_turns} · ${Math.round((r.duration_ms ?? 0) / 1000)} s · ${(r.total_cost_usd ?? 0).toFixed(3)} USD · odmowy ${(r.permission_denials ?? []).length}` : 'brak wyniku';
