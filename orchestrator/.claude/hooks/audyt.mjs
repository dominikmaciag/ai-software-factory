// Czarna skrzynka (E008, polityka orkiestratora): dziennik audytu sesji z hookow OBSERWUJACYCH.
// Podpiety pod PostToolUse, PostToolUseFailure, SubagentStart, SubagentStop, SessionEnd (zadne z nich nie blokuje tu niczego).
// Od 0.7.0 (E009) loguje tez ruch zespolu: wiadomosci (SendMessage), zadania (TaskCreate/TaskUpdate) i zdarzenia TeammateIdle,
// TaskCreated, TaskCompleted (te trzy maja wlasne hooki bramkujace, ktore dopisuja decyzje; tu tylko slad obserwacyjny, gdy hook
// jest podpiety osobno). Teammates in-process przychodza jak subagenci: agent_type = nazwa teammate'a, agent_id, teammate_name.
// Kazde zdarzenie = jedna linia JSONL w ../runtime/<projekt>/audyt/<session_id>.jsonl. Exit zawsze 0.
import { readFileSync, appendFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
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
  agent_type: wejscie.agent_type || wejscie.teammate_name || 'glowny',
  agent_id: wejscie.agent_id ?? null,
};
if (zd === 'PostToolUse' || zd === 'PostToolUseFailure') {
  wpis.narzedzie = wejscie.tool_name;
  if (wejscie.tool_name === 'SendMessage') { const m = ti.summary ?? ti.message ?? ''; wpis.cel = skroc(`-> ${ti.to ?? '?'}: ${typeof m === 'string' ? m : JSON.stringify(m)}`); } // message bywa obiektem (powiadomienia zespolu)
  else if (wejscie.tool_name === 'TaskCreate') wpis.cel = skroc(`zadanie: ${ti.subject ?? ''}`);
  else if (wejscie.tool_name === 'TaskUpdate') wpis.cel = skroc(`zadanie #${ti.taskId ?? ti.task_id ?? '?'} -> ${ti.status ?? ''}${ti.owner ? ' (' + ti.owner + ')' : ''}`);
  else wpis.cel = skroc(ti.file_path ?? ti.command ?? ti.pattern ?? ti.subagent_type ?? ti.skill ?? ti.description);
  if (wejscie.tool_name?.startsWith('mcp__')) { wpis.serwer = wejscie.mcp_server?.name ?? null; wpis.argumenty = skroc(JSON.stringify(ti), 120); const tr = wejscie.tool_response; const txt = typeof tr === 'string' ? tr : Array.isArray(tr?.content) ? tr.content.map((c) => c.text ?? '').join(' ') : JSON.stringify(tr ?? ''); if (tr?.isError || /^BLAD:/.test(txt)) wpis.blad = skroc(txt, 120); } // E010: tasma bilingowa centrali
  if (wejscie.tool_name === 'Bash') { // E025 (ADR 0025): wejscie haka nie ma pola z kodem wyjscia; przy bledzie tekst zaczyna sie od "Exit code N" (docs: hooks)
    const tr = wejscie.tool_response; const out = typeof tr === 'string' ? tr : String(tr?.stdout ?? ''); const err = String(wejscie.error ?? '');
    const m = /Exit code (\d+)/.exec(err.slice(0, 200)); wpis.exit = m ? Number(m[1]) : zd === 'PostToolUse' ? 0 : null;
    const d = /"dowod":\s*"(D-\d{4})"/.exec(out + err); if (d) wpis.dowod = d[1]; // numer rekordu z linii JSON skryptu skilla testow
  }
  if (zd === 'PostToolUseFailure') wpis.blad = skroc(wejscie.error ?? wejscie.tool_response?.error ?? wejscie.tool_response);
  else if (wejscie.tool_name === 'Edit' || wejscie.tool_name === 'Write' || wejscie.tool_name === 'MultiEdit') {
    wpis.zmiana = 'plik zapisany';
    // 0.27.2 (ADR 0027): skrot tresci po zapisie, niezalezny od znakow konca linii. Po nim sdk/swiezosc.mjs poznaje, czy plik na dysku to nadal ta tresc.
    try { wpis.skrot = createHash('sha256').update(readFileSync(path.resolve(wejscie.cwd ?? '.', String(ti.file_path ?? '')), 'utf8').replace(/\r\n/g, '\n')).digest('hex').slice(0, 16); } catch {}
  }
}
if (zd === 'SubagentStop') wpis.raport = skroc(wejscie.last_assistant_message).slice(0, 120);
if (zd === 'SessionEnd') wpis.powod = wejscie.reason ?? null;
if (zd === 'TaskCreated' || zd === 'TaskCompleted') { wpis.zadanie = wejscie.task_id ?? null; wpis.temat = skroc(wejscie.task_subject); }
if (zd === 'TeammateIdle' || zd === 'TaskCompleted') wpis.zespol = wejscie.team_name ?? null;
try {
  const dir = path.join(runtime, 'audyt'); mkdirSync(dir, { recursive: true });
  appendFileSync(path.join(dir, `${wejscie.session_id ?? 'brak-sesji'}.jsonl`), JSON.stringify(wpis) + '\n');
} catch {}
process.exit(0);
