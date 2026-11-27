// Czarna skrzynka (E008, polityka orkiestratora): dziennik audytu sesji z hookow OBSERWUJACYCH.
// Podpiety pod PostToolUse, PostToolUseFailure, SubagentStart, SubagentStop, SessionEnd (zadne z nich nie blokuje tu niczego).
// Kazde zdarzenie = jedna linia JSONL w ../runtime/<projekt>/audyt/<session_id>.jsonl: czas, zdarzenie, agent, narzedzie, plik/polecenie, wynik.
// Odmowy z hookow PreToolUse loguja same te hooki (chron-zaleznosci, kontrakt-wejscia, glowny-nie-edytuje). Exit zawsze 0.
import { readFileSync, appendFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const wejscie = JSON.parse(readFileSync(0, 'utf8') || '{}');
const runtime = process.env.ASF_RUNTIME;
if (!runtime) process.exit(0);
const zd = wejscie.hook_event_name ?? '?';
const ti = wejscie.tool_input ?? {};
const skroc = (s) => (s == null ? undefined : String(s).replace(/\s+/g, ' ').slice(0, 160));
const wpis = {
  czas: new Date().toISOString(),
  zdarzenie: zd,
  agent_type: wejscie.agent_type ?? 'glowny',
  agent_id: wejscie.agent_id ?? null,
};
if (zd === 'PostToolUse' || zd === 'PostToolUseFailure') {
  wpis.narzedzie = wejscie.tool_name;
  wpis.cel = skroc(ti.file_path ?? ti.command ?? ti.pattern ?? ti.subagent_type ?? ti.skill ?? ti.description);
  if (zd === 'PostToolUseFailure') wpis.blad = skroc(wejscie.error ?? wejscie.tool_response?.error ?? wejscie.tool_response);
  else if (wejscie.tool_name === 'Edit' || wejscie.tool_name === 'Write' || wejscie.tool_name === 'MultiEdit') wpis.zmiana = 'plik zapisany';
}
if (zd === 'SubagentStop') wpis.raport = skroc(wejscie.last_assistant_message).slice(0, 120);
if (zd === 'SessionEnd') wpis.powod = wejscie.reason ?? null;
try {
  const dir = path.join(runtime, 'audyt'); mkdirSync(dir, { recursive: true });
  appendFileSync(path.join(dir, `${wejscie.session_id ?? 'brak-sesji'}.jsonl`), JSON.stringify(wpis) + '\n');
} catch {}
process.exit(0);
