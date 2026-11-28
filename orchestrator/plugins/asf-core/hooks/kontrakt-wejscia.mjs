// PreToolUse na narzedziu Agent (E006, polityka orkiestratora): kontrakt WEJSCIA roli.
// Brief (tool_input.prompt) dla subagenta musi zawierac sekcje wymagane w kontrakty/<rola>.json ("wejscie"):
// kazda sekcja to linia zaczynajaca sie od NAZWA: (np. "KRYTERIA:"). Brak -> permissionDecision "deny" z lista brakow
// (docs: hooks, PreToolUse; przy kilku hookach deny wygrywa z defer, wiec bramka czlowieka odpala sie dopiero dla poprawnego briefu).
// Kontrakty czytane z katalogu przypietej wersji orkiestratora (ASF_ORCHESTRATOR). Exit zawsze 0.
import { readFileSync, existsSync, appendFileSync } from 'node:fs';
import path from 'node:path';

const wejscie = JSON.parse(readFileSync(0, 'utf8') || '{}');
const runtime = process.env.ASF_RUNTIME;
const loguj = (co) => { if (runtime) { try { appendFileSync(path.join(runtime, 'hooki.log'), JSON.stringify({ hook: 'kontrakt-wejscia', ...co }) + '\n'); } catch {} } };
const odpowiedz = (decision, reason) => { console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: decision, permissionDecisionReason: reason } })); process.exit(0); };

if (wejscie.tool_name !== 'Agent') process.exit(0);
const rola = String(wejscie.tool_input?.subagent_type ?? '').split(':').pop(); // 0.9.0: rola z pluginu ma nazwe <plugin>:<rola>
const orch = process.env.CLAUDE_PLUGIN_ROOT ?? process.env.ASF_ORCHESTRATOR; // 0.9.0: z pluginu asf-core (kontrakty leza w pluginie); wczesniej katalog przypietej wersji
const plik = orch ? path.join(orch, 'kontrakty', `${rola}.json`) : null;
if (!plik || !existsSync(plik)) { loguj({ rola, kontrakt: 'brak' }); process.exit(0); } // rola bez kontraktu (np. wbudowana): bez kontroli

const kontrakt = JSON.parse(readFileSync(plik, 'utf8'));
const brief = String(wejscie.tool_input?.prompt ?? '');
const braki = (kontrakt.wejscie ?? []).filter((sekcja) => !new RegExp(`(^|\\n)\\s*${sekcja}\\s*:`, 'i').test(brief));
loguj({ rola, wymagane: kontrakt.wejscie, braki, dlugoscBriefu: brief.length });
if (!braki.length) process.exit(0);
odpowiedz('deny', `Kontrakt wejscia roli "${rola}": brief musi miec sekcje ${kontrakt.wejscie.map((s) => s + ':').join(', ')}. Brakuje: ${braki.join(', ')}. ${braki.includes('KRYTERIA') ? 'Kryteria akceptacji przygotowuje subagent analityk: zlec mu to najpierw i wklej jego KRYTERIA do briefu.' : 'Uzupelnij brief i zlec ponownie.'}`);
