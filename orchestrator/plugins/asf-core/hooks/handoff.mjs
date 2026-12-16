// PreToolUse na narzedziu Agent (E020, ADR 0020): HANDOFF tylko po self-review poprzedniej roli.
// Kolejnosc rol: analityk -> developer -> tester -> reviewer. Delegacja do roli N+1 przechodzi, gdy self-review roli N jest OK:
//   (a) w dzienniku audytu biezacej sesji (wpis hooka samokontrola: self_review OK), albo
//   (b) w checkpoincie zadania silnika (ASF_ZADANIE: runtime/<projekt>/workflow/<zadanie>.json, stany.<stan roli N>.raport.self_review bez NIE),
// inaczej permissionDecision "deny" z nazwa roli i brakami. Sygnal do startu daje kod, nie rola. Exit zawsze 0.
import { readFileSync, existsSync, appendFileSync } from 'node:fs';
import path from 'node:path';

const wejscie = JSON.parse(readFileSync(0, 'utf8') || '{}');
if (wejscie.tool_name !== 'Agent') process.exit(0);
const rola = String(wejscie.tool_input?.subagent_type ?? '').split(':').pop();
const POPRZEDNIK = { developer: 'analityk', tester: 'developer', reviewer: 'tester' };
const STAN = { analityk: 'analiza', developer: 'implementacja', tester: 'testy' };
const poprzednik = POPRZEDNIK[rola];
if (!poprzednik) process.exit(0); // analityk i role wbudowane: bez warunku
const runtime = process.env.ASF_RUNTIME;
const odpowiedz = (decision, reason, dane) => {
  if (runtime) { try { appendFileSync(path.join(runtime, 'audyt', `${wejscie.session_id ?? 'brak-sesji'}.jsonl`), JSON.stringify({ czas: new Date().toISOString(), zdarzenie: 'PreToolUse', hook: 'handoff', agent_type: wejscie.agent_type ?? 'glowny', narzedzie: 'Agent', rola, poprzednik, decyzja: decision, ...dane }) + '\n'); } catch {} }
  if (decision === 'allow') process.exit(0);
  console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: decision, permissionDecisionReason: reason } })); process.exit(0);
};
if (!runtime) odpowiedz('deny', 'handoff: brak ASF_RUNTIME (sesja nie z launchera orkiestratora)', {});

// (a) dziennik biezacej sesji
let zrodlo = null, szczegoly = '';
const dziennik = path.join(runtime, 'audyt', `${wejscie.session_id ?? ''}.jsonl`);
if (existsSync(dziennik)) {
  const wpisy = readFileSync(dziennik, 'utf8').split(/\r?\n/).filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return {}; } });
  const ost = [...wpisy].reverse().find((w) => w.hook === 'samokontrola' && w.rola === poprzednik);
  if (ost) { if (ost.self_review === 'OK') zrodlo = `dziennik sesji (${ost.czas})`; else szczegoly = `ostatni self-review roli ${poprzednik} w tej sesji: ${ost.self_review}${ost.braki?.length ? ' (' + ost.braki.join(', ') + ')' : ''}${ost.nie?.length ? ' NIE: ' + ost.nie.join(', ') : ''}`; }
}
// (b) checkpoint silnika
if (!zrodlo && process.env.ASF_ZADANIE) {
  const cpPlik = path.join(runtime, 'workflow', `${process.env.ASF_ZADANIE}.json`);
  if (existsSync(cpPlik)) { try { const cp = JSON.parse(readFileSync(cpPlik, 'utf8')); const st = cp.stany?.[STAN[poprzednik]]; const sr = st?.raport?.self_review; if (st?.status === 'zakonczony' && Array.isArray(sr) && sr.length && sr.every((x) => x.wynik === 'OK')) zrodlo = `checkpoint ${process.env.ASF_ZADANIE}: stan ${STAN[poprzednik]} zakonczony, self_review ${sr.length}/${sr.length} OK`; else if (st) szczegoly = szczegoly || `checkpoint: stan ${STAN[poprzednik]} ${st.status}, self_review ${Array.isArray(sr) ? sr.filter((x) => x.wynik === 'OK').length + '/' + sr.length + ' OK' : 'brak'}`; } catch {} }
}
if (zrodlo) odpowiedz('allow', '', { zrodlo });
odpowiedz('deny', `Handoff do roli "${rola}" wymaga udokumentowanego self-review roli "${poprzednik}" (sekcja SELF-REVIEW: w jej raporcie, wszystkie punkty OK z dowodem). ${szczegoly || `W tej sesji nie ma raportu roli ${poprzednik} z self-review, a checkpoint zadania go nie potwierdza.`} Najpierw ${poprzednik} konczy odprawe (zlec mu dopelnienie raportu), potem deleguj do ${rola}.`, { powod: szczegoly || 'brak self-review poprzednika' });
