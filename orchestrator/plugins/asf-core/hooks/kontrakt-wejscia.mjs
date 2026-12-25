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
// 0.26.0 (E026, ADR 0026): w otwartej rundzie poprawek brief roli z "wejscie_w_rundzie" musi miec tez te sekcje (developer: POPRAWKI: z lista rundy).
// Runde rozpoznajemy po checkpoincie zadania tej sesji (ASF_RUNTIME, ASF_ZADANIE); bez checkpointu albo bez otwartej rundy wymog nie obowiazuje.
let runda = null;
try { const z = process.env.ASF_ZADANIE; if (runtime && z && (kontrakt.wejscie_w_rundzie ?? []).length) { const cp = JSON.parse(readFileSync(path.join(runtime, 'workflow', `${z}.json`), 'utf8')); const R = (cp.petla?.rundy ?? []).at(-1); if (R && R.wynik == null) runda = R; } } catch {}
const wymagane = [...(kontrakt.wejscie ?? []), ...(runda ? kontrakt.wejscie_w_rundzie : [])];
const braki = wymagane.filter((sekcja) => !new RegExp(`(^|\\n)\\s*${sekcja}\\s*:`, 'i').test(brief));
// kazda pozycja listy rundy musi byc wymieniona w briefie z identyfikatorem (P1, P2...): developer nie dostaje listy okrojonej ani poszerzonej "na oko"
const bezPozycji = runda && !braki.includes('POPRAWKI') ? (runda.lista ?? []).map((x) => x.id).filter((id) => !new RegExp(`\\b${id}\\b`).test(brief)) : [];
loguj({ rola, wymagane, braki, runda: runda?.nr ?? null, bezPozycji, dlugoscBriefu: brief.length });
if (!braki.length && !bezPozycji.length) process.exit(0);
if (!braki.length) odpowiedz('deny', `Kontrakt wejscia roli "${rola}" w rundzie poprawek ${runda.nr}: sekcja POPRAWKI: musi wymieniac kazda pozycje listy z jej identyfikatorem. Brakuje: ${bezPozycji.join(', ')}. Liste pobierz narzedziem MCP checkpoint_workflow (pole petla.lista) i przepisz ja w calosci.`);
odpowiedz('deny', `Kontrakt wejscia roli "${rola}": brief musi miec sekcje ${wymagane.map((s) => s + ':').join(', ')}. Brakuje: ${braki.join(', ')}. ${braki.includes('KRYTERIA') ? 'Kryteria akceptacji przygotowuje subagent analityk: zlec mu to najpierw i wklej jego KRYTERIA do briefu.' : braki.includes('POPRAWKI') ? `Trwa runda poprawek ${runda.nr}: liste pobierz narzedziem MCP checkpoint_workflow (pole petla.lista) i przepisz ja do sekcji POPRAWKI:.` : 'Uzupelnij brief i zlec ponownie.'}`);
