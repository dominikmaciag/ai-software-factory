// wykonawca.mjs - wykonawca procesu na Claude Agent SDK (E017, ADR 0016). Piec krokow warsztatu:
//   1. sesja z kodu     query() w projekcie z rejestru: polityka fabryki (settings.effective.json z launchera), paczki z .claude/settings.json projektu
//                        (settingSources: project), serwer MCP orkiestratora (strictMcpConfig), zmienne ASF_* jak w launcherze
//   2. raport wg schematu  outputFormat json_schema: status, zmienione_pliki, testy, dowody; wynik bez structured_output = blad
//   3. straznik w procesie hook PreToolUse w kodzie: blokuje git push i zapisuje decyzje do dziennika audytu (format jak hooki z paczki)
//   4. wznowienie        bramka czlowieka (hook bramka-czlowieka: defer) zatrzymuje sesje -> stan w runtime/<projekt>/wykonawca/<zadanie>.json
//                        -> po zgodzie (scripts/zgoda.mjs) `--wznow` wznawia przez resume
//   5. wymuszanie workflow raport bez dowodow albo bez wyniku testow nie jest przyjety: odsylany do sesji z powodem (najwyzej --maks-prob razy)
// Uzycie:
//   node sdk/wykonawca.mjs <identyfikator|projekt> "<zadanie>" [--model <model>] [--maks-prob 2] [--maks-tur 40]
//   node sdk/wykonawca.mjs <identyfikator|projekt> --wznow            (po zgodzie czlowieka)
//   node sdk/wykonawca.mjs --check
// Kod wyjscia: 0 OK, 3 czeka na zgode (bramka), 4 ODRZUCONY, 2 blad.
import { query } from '@anthropic-ai/claude-agent-sdk';
import { readFileSync, writeFileSync, mkdirSync, existsSync, appendFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { czytajRejestr, routuj } from '../.claude/hooks/routing.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const wznow = args.includes('--wznow');
const model = opt('--model', process.env.ASF_SDK_MODEL ?? undefined);
const maksProb = Number(opt('--maks-prob', 2));
const maksTur = Number(opt('--maks-tur', 40));
const info = (m) => console.error(`wykonawca: ${m}`);
const blad = (m) => { info(m); process.exit(2); };

if (args.includes('--check')) {
  const pj = JSON.parse(readFileSync(path.join(root, 'sdk', 'package.json'), 'utf8'));
  const chce = pj.dependencies?.['@anthropic-ai/claude-agent-sdk'];
  let ma = null; try { ma = JSON.parse(readFileSync(path.join(root, 'sdk', 'node_modules', '@anthropic-ai', 'claude-agent-sdk', 'package.json'), 'utf8')).version; } catch {}
  console.log(`wykonawca: SDK ${chce ?? 'brak w package.json'} · zainstalowane ${ma ?? 'brak'} · ${typeof query === 'function' ? 'query() dostepne' : 'brak query()'}`);
  process.exit(chce && ma === chce.replace(/^[\^~]/, '') ? 0 : 1);
}

const [cel, ...reszta] = args.filter((a, i) => !a.startsWith('--') && !['--model', '--maks-prob', '--maks-tur'].includes(args[i - 1]));
if (!cel) blad('uzycie: node sdk/wykonawca.mjs <identyfikator|projekt> "<zadanie>" | --wznow | --check');
const rejestr = czytajRejestr(path.join(root, 'registry', 'projects.yaml'));
let projekt = cel, zadanieId = null;
if (!rejestr[cel]) { const r = routuj(cel, rejestr, { root }); if (!r.ok) blad(`ODMOWA routingu: ${r.powod}`); projekt = r.projekt; zadanieId = cel; info(`routing: ${cel} -> ${projekt} (${r.regula})`); }
const w = rejestr[projekt];
const projektDir = path.resolve(root, w.path);
const runtime = path.resolve(root, '..', 'runtime', projekt);
const wersjaDir = path.resolve(root, '..', 'runtime', 'orchestrator', w.orchestrator_version);
const stanDir = path.join(runtime, 'wykonawca'); mkdirSync(stanDir, { recursive: true });
const plikStanu = path.join(stanDir, `${zadanieId ?? 'zadanie'}.json`);

// polityka i MCP z launchera (ten sam plik efektywny co w CLI): launch --check odswieza settings.effective.json i mcp.json
{ const r = spawnSync(process.execPath, [path.join(root, 'scripts', 'launch.mjs'), projekt, '--check'], { encoding: 'utf8' }); if (r.status !== 0) blad(`launch --check nie przeszedl:\n${(r.stderr || r.stdout).trim()}`); }
const settings = path.join(runtime, 'settings.effective.json');
const mcp = JSON.parse(readFileSync(path.join(runtime, 'mcp.json'), 'utf8')).mcpServers ?? {};
const env = { ...process.env, ASF_PROJECT: projekt, ASF_PROFILE: w.profile ?? '', ASF_ORCHESTRATOR: wersjaDir, ASF_ORCHESTRATOR_VERSION: w.orchestrator_version, ASF_RUNTIME: runtime, ASF_REJESTR: path.join(root, 'registry', 'projects.yaml'), ...(zadanieId ? { ASF_ZADANIE: zadanieId } : {}) };
delete env.CLAUDECODE; delete env.CLAUDE_CODE_ENTRYPOINT;

// 2. schemat raportu zadania (JSON Schema draft-07)
export const SCHEMAT_RAPORTU = {
  type: 'object', additionalProperties: false,
  required: ['status', 'zadanie', 'zmienione_pliki', 'testy', 'dowody'],
  properties: {
    status: { type: 'string', enum: ['OK', 'BLOKADA', 'BLAD'] },
    zadanie: { type: 'string' },
    podsumowanie: { type: 'string' },
    zmienione_pliki: { type: 'array', items: { type: 'string' } },
    testy: { type: 'object', additionalProperties: false, required: ['tests', 'failures', 'errors', 'status'], properties: { tests: { type: 'integer' }, failures: { type: 'integer' }, errors: { type: 'integer' }, status: { type: 'string', enum: ['PASS', 'FAIL', 'BRAK'] } } },
    dowody: { type: 'array', items: { type: 'string' }, description: 'polecenie -> wynik, po jednym na linie' },
    uwagi: { type: 'array', items: { type: 'string' } },
  },
};
// 5. wymuszanie: co raport musi miec poza schematem
export function sprawdzRaport(r) {
  const p = [];
  if (!r || typeof r !== 'object') return ['brak raportu wedlug schematu'];
  if (!Array.isArray(r.dowody) || !r.dowody.length) p.push('brak dowodow (lista dowody jest pusta)');
  else if (!r.dowody.some((d) => /->|=>|:/.test(String(d)))) p.push('dowody nie maja postaci "polecenie -> wynik"');
  if (r.status === 'OK' && r.testy?.status !== 'PASS') p.push(`status OK, a testy ${r.testy?.status ?? 'brak'}`);
  if (r.status === 'OK' && (!Array.isArray(r.zmienione_pliki) || !r.zmienione_pliki.length)) p.push('status OK bez zmienionych plikow');
  return p;
}

// 3. straznik w procesie + dziennik audytu (ten sam plik co hooki z paczki)
const dziennik = (sesja, wpis) => { try { mkdirSync(path.join(runtime, 'audyt'), { recursive: true }); appendFileSync(path.join(runtime, 'audyt', `${sesja}.jsonl`), JSON.stringify({ czas: new Date().toISOString(), hook: 'wykonawca', agent_type: 'glowny', ...wpis }) + '\n'); } catch {} };
let sesjaId = null;
const straznik = async (inp) => {
  const cmd = String(inp.tool_input?.command ?? '');
  if (/\bgit\s+push\b/.test(cmd)) { dziennik(inp.session_id ?? sesjaId, { zdarzenie: 'PreToolUse', narzedzie: 'Bash', decyzja: 'deny', polecenie: cmd.slice(0, 160) }); return { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: 'wykonawca (straznik w procesie): push wykonuje czlowiek' } }; }
  return {};
};

// 1. sesja z kodu
async function sesja(prompt, resume) {
  const q = query({ prompt, options: {
    cwd: projektDir, env, settings, settingSources: ['project'], mcpServers: mcp, strictMcpConfig: true, addDirs: [path.join(wersjaDir, 'plugins')],
    permissionMode: 'acceptEdits', maxTurns: maksTur, ...(model ? { model } : {}), ...(resume ? { resume } : {}),
    outputFormat: { type: 'json_schema', schema: SCHEMAT_RAPORTU },
    canUseTool: async (tool) => ({ behavior: 'deny', message: `wykonawca: sesja automatyczna, brak zezwolenia na ${tool}` }),
    hooks: { PreToolUse: [{ matcher: 'Bash', hooks: [straznik] }] },
  } });
  let init = null, result = null; const narzedzia = [];
  for await (const m of q) {
    if (m.type === 'system' && m.subtype === 'init') { init = m; sesjaId = m.session_id; info(`sesja ${m.session_id} · paczki ${(m.plugins ?? []).filter((p) => /^asf/.test(p.name)).map((p) => p.name + '@' + p.version).join(', ') || 'brak'} · role ${(m.agents ?? []).join(', ') || 'brak'} · MCP ${(m.mcp_servers ?? []).map((s) => s.name + ':' + s.status).join(', ') || 'brak'}`); }
    if (m.type === 'assistant') for (const b of m.message?.content ?? []) if (b.type === 'tool_use') { narzedzia.push(b.name); if (b.name === 'Agent') info(`delegacja: ${b.input?.subagent_type} · ${b.input?.description ?? ''}`); }
    if (m.type === 'result') result = m;
  }
  return { init, result, narzedzia };
}

const zapiszStan = (s) => writeFileSync(plikStanu, JSON.stringify({ projekt, zadanie: zadanieId, czas: new Date().toISOString(), ...s }, null, 1) + '\n');
const podsumuj = (r, etykieta) => info(`${etykieta}: ${r.subtype} · tury ${r.num_turns} · ${Math.round(r.duration_ms / 1000)} s · ${r.total_cost_usd?.toFixed(3)} USD · odmowy ${(r.permission_denials ?? []).length}`);

async function main() {
  let prompt, resume = null, proby = 0;
  if (wznow) {
    if (!existsSync(plikStanu)) blad(`brak stanu do wznowienia: ${plikStanu}`);
    const s = JSON.parse(readFileSync(plikStanu, 'utf8'));
    if (s.etap !== 'bramka') blad(`stan zadania to ${s.etap}, nie bramka`);
    resume = s.sesja; prompt = 'Zgoda udzielona przez człowieka. Kontynuuj od miejsca, w którym sesja się zatrzymała, i na koniec oddaj raport według schematu.';
    info(`wznowienie sesji ${resume}`);
  } else {
    prompt = reszta.join(' ').trim(); if (!prompt) blad('podaj tresc zadania');
    prompt += '\n\nNa koniec oddaj raport według schematu: dowody jako "polecenie -> wynik", testy z wynikiem skryptu testy-java.';
  }
  let { init, result, narzedzia } = await sesja(prompt, resume);
  if (!result) blad('sesja zakonczona bez wyniku');
  podsumuj(result, wznow ? 'faza po zgodzie' : 'faza 1');
  // 4. bramka czlowieka
  if (result.deferred_tool_use || result.stop_reason === 'tool_deferred') {
    zapiszStan({ etap: 'bramka', sesja: result.session_id, deferred: result.deferred_tool_use ?? null, koszt: result.total_cost_usd, tury: result.num_turns });
    info(`BRAMKA: sesja czeka na zgode czlowieka. Zgoda: node scripts/zgoda.mjs ${projekt} ${result.session_id} · potem: node sdk/wykonawca.mjs ${cel} --wznow`);
    process.exit(3);
  }
  // 5. wymuszanie workflow: raport wg schematu + dowody; odeslanie najwyzej maksProb razy
  let raport = result.structured_output ?? null; let powody = sprawdzRaport(raport); let kosztSuma = result.total_cost_usd ?? 0, turySuma = result.num_turns ?? 0;
  while (powody.length && proby < maksProb) {
    proby++;
    info(`raport ODRZUCONY (proba ${proby}/${maksProb}): ${powody.join('; ')} -> odsylam do sesji`);
    ({ result } = await sesja(`Raport został odrzucony przez wykonawcę procesu z powodów: ${powody.join('; ')}. Uzupełnij raport prawdziwymi dowodami (polecenie -> wynik) i wynikiem testów ze skryptu testy-java. Nie zmieniaj kodu, jeśli nie trzeba. Oddaj raport według schematu.`, result.session_id));
    podsumuj(result, `poprawka ${proby}`); kosztSuma += result.total_cost_usd ?? 0; turySuma += result.num_turns ?? 0;
    raport = result.structured_output ?? null; powody = sprawdzRaport(raport);
  }
  const stan = powody.length ? 'ODRZUCONY' : raport.status;
  zapiszStan({ etap: 'koniec', sesja: result.session_id, stan, raport, powody, proby, koszt: Number(kosztSuma.toFixed(4)), tury: turySuma, narzedzia: [...new Set(narzedzia)] });
  console.log(JSON.stringify({ projekt, zadanie: zadanieId, stan, sesja: result.session_id, proby, koszt: Number(kosztSuma.toFixed(4)), tury: turySuma, raport, powody }, null, 1));
  info(powody.length ? `ODRZUCONY po ${proby} probach: ${powody.join('; ')}` : `${stan}: raport przyjety · stan w ${path.relative(root, plikStanu).replace(/\\/g, '/')}`);
  process.exit(powody.length ? 4 : 0);
}
main().catch((e) => blad(e?.message ?? String(e)));
