// PreToolUse na narzedziach mcp__orkiestrator__.* (E010, polityka orkiestratora): "operator pyta, z ktorego dzialu dzwonisz".
// Reguly uprawnien nie ograniczaja ARGUMENTOW narzedzia MCP (docs: reguly mcp__ z nawiasami sa pomijane), wiec robi to hook:
// argument `projekt` musi byc projektem biezacej sesji (ASF_PROJECT z launchera). Inny projekt -> permissionDecision "deny" z powodem
// (nie poprawiamy argumentu po cichu przez updatedInput: cicha korekta ukrylaby blad agenta przed tasma). Wejscie hooka niesie
// mcp_server.name (docs: hooks, od v2.1.274). Wpis do dziennika audytu. Exit zawsze 0.
import { readFileSync, appendFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const wejscie = JSON.parse(readFileSync(0, 'utf8') || '{}');
const narzedzie = String(wejscie.tool_name ?? '');
if (!narzedzie.startsWith('mcp__orkiestrator__')) process.exit(0);
const sesjaProjekt = process.env.ASF_PROJECT ?? '';
const projekt = String(wejscie.tool_input?.projekt ?? '');
const zgodny = !sesjaProjekt || projekt === sesjaProjekt;
const runtime = process.env.ASF_RUNTIME;
if (runtime) {
  try {
    const dir = path.join(runtime, 'audyt'); mkdirSync(dir, { recursive: true });
    appendFileSync(path.join(dir, `${wejscie.session_id ?? 'brak-sesji'}.jsonl`), JSON.stringify({ czas: new Date().toISOString(), zdarzenie: 'PreToolUse', hook: 'wlasny-projekt', agent_type: wejscie.agent_type ?? 'glowny', agent_id: wejscie.agent_id ?? null, narzedzie, serwer: wejscie.mcp_server?.name ?? null, projekt, decyzja: zgodny ? 'allow' : 'deny' }) + '\n');
  } catch {}
}
if (zgodny) process.exit(0);
console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: `Rozlaczone (hook wlasny-projekt): narzedzie ${narzedzie} wolno wolac tylko dla projektu tej sesji ("${sesjaProjekt}"), a poproszono o "${projekt.slice(0, 40)}". Stan innych projektow sprawdza czlowiek w ich sesjach. Powtorz wywolanie z projekt: "${sesjaProjekt}" albo pomin.` } }));
process.exit(0);
