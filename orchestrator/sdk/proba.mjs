// proba.mjs - pierwsza sesja z kodu (E017): czy SDK laduje paczki z .claude/settings.json projektu, polityke fabryki (settings),
// serwer MCP z launchera, czy oddaje structured_output i jak wyglada wynik. Uzycie: node sdk/proba.mjs <projekt> "<prompt>"
import { query } from '@anthropic-ai/claude-agent-sdk';
import { readFileSync, existsSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { czytajRejestr } from '../.claude/hooks/routing.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [projekt, prompt] = process.argv.slice(2);
const rej = czytajRejestr(path.join(root, 'registry', 'projects.yaml'));
const w = rej[projekt]; if (!w) { console.error('brak projektu'); process.exit(2); }
const projektDir = path.resolve(root, w.path);
const runtime = path.resolve(root, '..', 'runtime', projekt);
const wersjaDir = path.resolve(root, '..', 'runtime', 'orchestrator', w.orchestrator_version);
const settings = path.join(runtime, 'settings.effective.json');
const mcp = JSON.parse(readFileSync(path.join(runtime, 'mcp.json'), 'utf8')).mcpServers ?? {};
if (!existsSync(settings)) { console.error('brak settings.effective.json: uruchom launch --check'); process.exit(2); }

const schema = { type: 'object', additionalProperties: false, required: ['status', 'podsumowanie', 'dowody'], properties: { status: { type: 'string', enum: ['OK', 'BLOKADA', 'BLAD'] }, podsumowanie: { type: 'string' }, dowody: { type: 'array', items: { type: 'string' } } } };
const log = [];
const env = { ...process.env, ASF_PROJECT: projekt, ASF_PROFILE: w.profile, ASF_ORCHESTRATOR: wersjaDir, ASF_ORCHESTRATOR_VERSION: w.orchestrator_version, ASF_RUNTIME: runtime, ASF_REJESTR: path.join(root, 'registry', 'projects.yaml') };
delete env.CLAUDECODE; delete env.CLAUDE_CODE_ENTRYPOINT;
const t0 = Date.now();
const q = query({
  prompt, options: {
    cwd: projektDir, env, settings, settingSources: ['project'], mcpServers: mcp, strictMcpConfig: true, permissionMode: 'acceptEdits',
    addDirs: [path.join(wersjaDir, 'plugins')], model: 'claude-haiku-5-5', maxTurns: 8, outputFormat: { type: 'json_schema', schema },
    canUseTool: async (tool, input) => ({ behavior: 'deny', message: `wykonawca: brak zezwolenia na ${tool} (sesja automatyczna)` }),
    hooks: { PreToolUse: [{ matcher: 'Bash', hooks: [async (inp) => { const cmd = inp.tool_input?.command ?? ''; log.push({ hook: 'PreToolUse', cmd: String(cmd).slice(0, 80) }); if (/git push/.test(cmd)) return { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: 'straznik w procesie: push tylko przez czlowieka' } }; return {}; }] }] },
  },
});
let init = null, result = null;
for await (const m of q) {
  if (m.type === 'system' && m.subtype === 'init') { init = m; console.log('INIT', JSON.stringify({ session: m.session_id, plugins: m.plugins, agents: m.agents, mcp: m.mcp_servers, mode: m.permissionMode, model: m.model, tools: (m.tools ?? []).length })); }
  if (m.type === 'assistant') for (const b of m.message?.content ?? []) if (b.type === 'tool_use') console.log('TOOL', b.name, JSON.stringify(b.input).slice(0, 100));
  if (m.type === 'result') { result = m; console.log('RESULT', JSON.stringify({ subtype: m.subtype, is_error: m.is_error, turns: m.num_turns, cost: m.total_cost_usd, deferred: m.deferred_tool_use ?? null, denials: m.permission_denials, structured: m.structured_output ?? null, stop: m.stop_reason })); console.log('TEXT', String(m.result ?? '').slice(0, 300)); }
}
console.log('hooki w procesie:', JSON.stringify(log));
console.log('czas', Math.round((Date.now() - t0) / 1000), 's');
writeFileSync(path.join(runtime, 'proba-sdk.json'), JSON.stringify({ init, result, log }, null, 1));
