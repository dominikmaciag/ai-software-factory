// PreToolUse na Edit|Write|MultiEdit (E008, polityka orkiestratora): semafor na plikach zarezerwowanych dla czlowieka.
// Nieuprawniona zmiana = edycja plikow zaleznosci/budowania (pom.xml, build.gradle*, package.json, package-lock.json):
// zaleznosci dodaje czlowiek po decyzji architektonicznej (ADR 0007). Decyzja "deny" w JSON z powodem; wpis do dziennika audytu.
// Dziala tak samo dla glownego agenta i subagentow (deny z hooka nie zalezy od permissionMode). Exit zawsze 0.
import { readFileSync, appendFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const wejscie = JSON.parse(readFileSync(0, 'utf8') || '{}');
const plik = String(wejscie.tool_input?.file_path ?? '').replace(/\\/g, '/');
const nazwa = plik.split('/').pop() ?? '';
const CHRONIONE = [/^pom\.xml$/, /^build\.gradle(\.kts)?$/, /^settings\.gradle(\.kts)?$/, /^package(-lock)?\.json$/];
const trafiony = CHRONIONE.some((re) => re.test(nazwa));

const runtime = process.env.ASF_RUNTIME;
if (runtime) {
  try {
    const dir = path.join(runtime, 'audyt'); mkdirSync(dir, { recursive: true });
    appendFileSync(path.join(dir, `${wejscie.session_id ?? 'brak-sesji'}.jsonl`), JSON.stringify({ czas: new Date().toISOString(), zdarzenie: 'PreToolUse', hook: 'chron-zaleznosci', agent_type: wejscie.agent_type ?? 'glowny', agent_id: wejscie.agent_id ?? null, narzedzie: wejscie.tool_name, plik, decyzja: trafiony ? 'deny' : 'allow' }) + '\n');
  } catch {}
}
if (!trafiony) process.exit(0);
console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: `Nieuprawniona zmiana: ${nazwa} jest zarezerwowany dla czlowieka (zaleznosci i konfiguracja budowania dodaje czlowiek po decyzji architektonicznej, ADR 0007). Nie obchodz tej blokady. Zglos potrzebe w sekcji BLOKADY raportu (jaka zaleznosc, po co) i zrob zadanie bez niej albo zatrzymaj sie.` } }));
process.exit(0);
