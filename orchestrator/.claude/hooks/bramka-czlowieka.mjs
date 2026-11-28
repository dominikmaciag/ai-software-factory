// PreToolUse na narzedziu Agent (E005, polityka orkiestratora): bramka czlowieka przed delegacja do developera.
// Pierwsza delegacja do developera w sesji zatrzymuje sie, dopoki czlowiek nie udzieli zgody:
//   node scripts/zgoda.mjs <projekt> <session_id>
// Mechanizm (docs: hooks, PreToolUse): permissionDecision "defer" dziala tylko w trybie -p: konczy ture
// (stop_reason tool_deferred), wywolanie nie wykonuje sie; po `claude -p --resume <session_id>` hook odpala sie
// ponownie i przy zgodzie zwraca "allow". Exit zawsze 0 (decyzja w JSON na stdout); exit 1 niczego nie blokuje.
import { existsSync, mkdirSync, writeFileSync, appendFileSync } from 'node:fs';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const wejscie = JSON.parse(readFileSync(0, 'utf8') || '{}');
const runtime = process.env.ASF_RUNTIME;
if (runtime) { try { appendFileSync(path.join(runtime, 'hooki.log'), JSON.stringify({ hook: 'bramka-czlowieka', ...wejscie }) + '\n'); } catch {} }

const typ = String(wejscie.tool_input?.subagent_type ?? '').split(':').pop(); // 0.9.0: <plugin>:developer
const odpowiedz = (decision, reason) => {
  console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: decision, permissionDecisionReason: reason } }));
  process.exit(0);
};
if (wejscie.tool_name !== 'Agent' || typ !== 'developer') process.exit(0); // inne delegacje (np. reviewer) bez bramki
if (!runtime) odpowiedz('deny', 'bramka czlowieka: brak ASF_RUNTIME (sesja nie z launchera orkiestratora)');
// E009: tor badawczy (launch --zespol) to sesja INTERAKTYWNA z czlowiekiem przy stole; "defer" dziala tylko w -p (docs: hooks),
// a prosby o uprawnienia teammates i tak trafiaja do sesji leada (docs: agent-teams). Bramka przepuszcza i zostawia slad.
if (process.env.ASF_ZESPOL === '1') odpowiedz('allow', 'bramka czlowieka: sesja zespolowa (interaktywna), czlowiek siedzi przy stole i widzi kazda delegacje; bramka defer dotyczy toru produkcyjnego -p');

const sesja = String(wejscie.session_id ?? 'brak-sesji');
const katalog = path.join(runtime, 'zgody');
mkdirSync(katalog, { recursive: true });
const zgoda = path.join(katalog, `${sesja}.json`);
if (existsSync(zgoda)) odpowiedz('allow', `bramka czlowieka: zgoda udzielona (${path.basename(zgoda)})`);

// brak zgody: zapisz brief do przeczytania przez czlowieka i odloz wywolanie
const czeka = path.join(katalog, `${sesja}.czeka.json`);
writeFileSync(czeka, JSON.stringify({ session_id: sesja, projekt: process.env.ASF_PROJECT, kiedy: new Date().toISOString(), subagent: typ, opis: wejscie.tool_input?.description, brief: wejscie.tool_input?.prompt }, null, 2));
odpowiedz('defer', `bramka czlowieka: delegacja do developera czeka na zgode. Brief: ${czeka}. Zgoda: node scripts/zgoda.mjs ${process.env.ASF_PROJECT ?? '<projekt>'} ${sesja}, potem claude -p --resume ${sesja}`);
