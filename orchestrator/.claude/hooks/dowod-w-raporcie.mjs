// SubagentStop (E005, polityka orkiestratora): raport subagenta bez dowodu wraca do niego.
// Zasada Evidence over Claims: ostatnia wiadomosc developera/reviewera musi miec linie "DOWÓD: <polecenie> -> <wynik>".
// Mechanizm (docs: hooks, SubagentStop): {"decision":"block","reason":"..."} nie konczy subagenta, tylko podaje mu
// reason jako nastepna instrukcje. stop_hook_active = true oznacza, ze subagent juz kontynuuje po blokadzie:
// wtedy przepuszczamy, zeby nie zapetlic. Exit zawsze 0.
import { readFileSync, appendFileSync } from 'node:fs';
import path from 'node:path';

const wejscie = JSON.parse(readFileSync(0, 'utf8') || '{}');
const runtime = process.env.ASF_RUNTIME;
const loguj = (co) => { if (runtime) { try { appendFileSync(path.join(runtime, 'hooki.log'), JSON.stringify({ hook: 'dowod-w-raporcie', ...co }) + '\n'); } catch {} } };

const typ = String(wejscie.agent_type ?? '');
const raport = String(wejscie.last_assistant_message ?? '');
const maDowod = /DOW[ÓO]D:\s*\S.*(->|→|Tests run|exit)/i.test(raport);
loguj({ agent_type: typ, agent_id: wejscie.agent_id, stop_hook_active: wejscie.stop_hook_active, maDowod, dlugosc: raport.length });

if (!['developer', 'reviewer'].includes(typ) || maDowod || wejscie.stop_hook_active) process.exit(0);
console.log(JSON.stringify({ decision: 'block', reason: 'Raport bez dowodu. Uruchom polecenie weryfikujace (np. ./mvnw test) i zakoncz raport linia: DOWÓD: <polecenie> -> <wynik: Tests run: N, Failures: F, Errors: E, exit <kod>>' }));
process.exit(0);
