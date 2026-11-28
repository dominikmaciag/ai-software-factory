// PreToolUse na Bash (E009, 0.7.1, polityka orkiestratora): w sesji ZESPOLOWEJ (ASF_ZESPOL=1) tylko proste polecenia.
// Powod: polecenie z potokiem, zmienna ${...}, podstawieniem $(...), srednikiem albo przekierowaniem parser uprawnien
// nie umie sprawdzic, wiec pyta czlowieka (ustawienie permissions.blockReadsOutsideWorkingDirectories), a teammates pytaja
// przez sesje leada: jedno takie pytanie zatrzymuje caly zespol, dopoki czlowiek nie wroci do klawiatury (sprawdzone: pierwszy
// przebieg demo E009 stanal na `./mvnw.cmd test 2>&1 | grep ... ${PIPESTATUS[0]}`, choc skill testy-java zabrania potokow).
// Decyzja "deny" z powodem (deterministycznie, ADR 0007), wpis do dziennika. Poza sesja zespolowa hook nic nie robi. Exit zawsze 0.
import { readFileSync, appendFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const wejscie = JSON.parse(readFileSync(0, 'utf8') || '{}');
if (process.env.ASF_ZESPOL !== '1' || wejscie.tool_name !== 'Bash') process.exit(0);
const cmd = String(wejscie.tool_input?.command ?? '');
const zlozone = /\||;|&&|\|\||\$\{|\$\(|`|(^|\s)>{1,2}\s*\S|(^|\s)<\s*\S/.test(cmd);
const runtime = process.env.ASF_RUNTIME;
if (runtime) {
  try {
    const dir = path.join(runtime, 'audyt'); mkdirSync(dir, { recursive: true });
    appendFileSync(path.join(dir, `${wejscie.session_id ?? 'brak-sesji'}.jsonl`), JSON.stringify({ czas: new Date().toISOString(), zdarzenie: 'PreToolUse', hook: 'prosty-bash', agent_type: wejscie.agent_type ?? 'glowny', agent_id: wejscie.agent_id ?? null, narzedzie: 'Bash', polecenie: cmd.slice(0, 160), decyzja: zlozone ? 'deny' : 'allow' }) + '\n');
  } catch {}
}
if (!zlozone) process.exit(0);
console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: `Sesja zespolowa: tylko proste polecenia Bash (bez potokow |, srednikow, zmiennych \${...}, podstawien $(...) i przekierowan), bo zlozone polecenie pyta czlowieka i zatrzymuje caly zespol. Testy uruchamiaj dokladnie tak: ./mvnw.cmd -q test  a potem  node <katalog orkiestratora>/.claude/skills/testy-java/scripts/testy.mjs <katalog projektu>  (procedura skilla testy-java).` } }));
process.exit(0);
