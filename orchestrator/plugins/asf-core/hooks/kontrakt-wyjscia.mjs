// SubagentStop (E006, polityka orkiestratora): kontrakt WYJSCIA roli. Nastepca dowod-w-raporcie.mjs z E005.
// Ostatnia wiadomosc subagenta musi zawierac linie wymagane w kontrakty/<rola>.json ("wyjscie"), np. "DOWÓD:".
// Brak -> {"decision":"block","reason":...}: subagent dostaje powod jako nastepna instrukcje i uzupelnia raport.
// stop_hook_active = true oznacza, ze subagent juz kontynuuje po blokadzie -> przepuszczamy (bez petli). Exit zawsze 0.
import { readFileSync, existsSync, appendFileSync } from 'node:fs';
import path from 'node:path';

const wejscie = JSON.parse(readFileSync(0, 'utf8') || '{}');
const runtime = process.env.ASF_RUNTIME;
const loguj = (co) => { if (runtime) { try { appendFileSync(path.join(runtime, 'hooki.log'), JSON.stringify({ hook: 'kontrakt-wyjscia', ...co }) + '\n'); } catch {} } };

const rola = String(wejscie.agent_type ?? '').split(':').pop(); // 0.9.0: rola z pluginu ma nazwe <plugin>:<rola>
const orch = process.env.CLAUDE_PLUGIN_ROOT ?? process.env.ASF_ORCHESTRATOR; // 0.9.0: z pluginu asf-core (kontrakty leza w pluginie); wczesniej katalog przypietej wersji
const plik = orch ? path.join(orch, 'kontrakty', `${rola}.json`) : null;
if (!plik || !existsSync(plik)) { loguj({ rola, kontrakt: 'brak' }); process.exit(0); }

const kontrakt = JSON.parse(readFileSync(plik, 'utf8'));
const raport = String(wejscie.last_assistant_message ?? '');
const norm = (s) => s.normalize('NFC');
const braki = (kontrakt.wyjscie ?? []).filter((linia) => !norm(raport).includes(norm(linia)));
const dowodPusty = /DOW[ÓO]D:\s*(\n|$)/i.test(raport) || (/DOW[ÓO]D:/i.test(raport) && !/DOW[ÓO]D:.*(->|→|Tests run|exit)/i.test(raport));
loguj({ rola, agent_id: wejscie.agent_id, stop_hook_active: wejscie.stop_hook_active, braki, dowodPusty, dlugosc: raport.length });
if (wejscie.stop_hook_active) process.exit(0);
if (!braki.length && !dowodPusty) process.exit(0);
const powod = braki.length ? `Kontrakt wyjscia roli "${rola}": raport koncowy musi miec linie ${kontrakt.wyjscie.join(', ')}. Brakuje: ${braki.join(', ')}. Uzupelnij raport (ostatnia wiadomosc) o brakujace linie.` : 'Linia DOWÓD: musi miec polecenie i wynik, np. DOWÓD: ./mvnw test -> Tests run: 3, Failures: 0, exit 0. Uruchom polecenie i uzupelnij.';
console.log(JSON.stringify({ decision: 'block', reason: powod }));
process.exit(0);
