// PreToolUse na Edit|Write|MultiEdit (E005, polityka orkiestratora): glowny agent nie edytuje kodu sam, deleguje.
// Rozpoznanie subagenta: pole agent_type w wejsciu hooka (docs: hooks, wspolne pola) albo sciezka transkryptu
// w katalogu subagents/. Decyzja "deny" w JSON (exit 0); exit 2 tez blokuje, ale bez powodu dla modelu w JSON.
import { readFileSync, appendFileSync } from 'node:fs';
import path from 'node:path';

const wejscie = JSON.parse(readFileSync(0, 'utf8') || '{}');
const runtime = process.env.ASF_RUNTIME;
const transkrypt = String(wejscie.transcript_path ?? wejscie.agent_transcript_path ?? '').replace(/\\/g, '/');
const subagent = Boolean(wejscie.agent_type) || /\/subagents\//.test(transkrypt);
if (runtime) { try { appendFileSync(path.join(runtime, 'hooki.log'), JSON.stringify({ hook: 'glowny-nie-edytuje', agent_type: wejscie.agent_type, agent_id: wejscie.agent_id, transcript_path: wejscie.transcript_path, subagent, plik: wejscie.tool_input?.file_path }) + '\n'); } catch {} }

if (subagent) process.exit(0);
console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: 'Glowny agent nie edytuje kodu sam. Zlec te zmiane subagentowi developer (narzedzie Agent, subagent_type developer) z pelnym briefem.' } }));
process.exit(0);
