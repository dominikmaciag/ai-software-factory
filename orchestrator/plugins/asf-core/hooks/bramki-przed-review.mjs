// PreToolUse na narzedziu Agent (E019, ADR 0018): straznik "bramki przed review". Delegacja do reviewera jest dozwolona tylko wtedy,
// gdy runtime/<projekt>/bramki/ostatnie.json istnieje, ma status PASS i hash drzewa roboczego rowny biezacemu (ten sam HEAD, status, diff).
// Inaczej permissionDecision "deny" z powodem: uruchom bramki (guardians/bramki.mjs). Deterministyczne: hook nie ocenia, tylko porownuje.
// Hash liczony tak samo jak w guardians/bramki.mjs (HEAD + git status --porcelain --untracked-files=all + git diff). Exit zawsze 0.
import { readFileSync, existsSync, appendFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import path from 'node:path';

const wejscie = JSON.parse(readFileSync(0, 'utf8') || '{}');
if (wejscie.tool_name !== 'Agent') process.exit(0);
const rola = String(wejscie.tool_input?.subagent_type ?? '').split(':').pop();
if (rola !== 'reviewer') process.exit(0);
const runtime = process.env.ASF_RUNTIME; const projekt = process.env.ASF_PROJECT ?? '<projekt>';
const dir = wejscie.cwd ?? process.cwd();
const odpowiedz = (decision, reason, dane) => {
  if (runtime) { try { appendFileSync(path.join(runtime, 'audyt', `${wejscie.session_id ?? 'brak-sesji'}.jsonl`), JSON.stringify({ czas: new Date().toISOString(), zdarzenie: 'PreToolUse', hook: 'bramki-przed-review', agent_type: wejscie.agent_type ?? 'glowny', narzedzie: 'Agent', rola, decyzja: decision, ...dane }) + '\n'); } catch {} }
  if (decision === 'allow') process.exit(0);
  console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: decision, permissionDecisionReason: reason } })); process.exit(0);
};
if (!runtime) odpowiedz('deny', 'bramki przed review: brak ASF_RUNTIME (sesja nie z launchera orkiestratora)', {});
const g = (...a) => String(spawnSync('git', a, { cwd: dir, encoding: 'utf8' }).stdout ?? '');
const hash = createHash('sha256').update(g('rev-parse', 'HEAD') + g('status', '--porcelain', '--untracked-files=all') + g('diff')).digest('hex').slice(0, 16);
const plik = path.join(runtime, 'bramki', 'ostatnie.json');
const polecenie = `node "${process.env.ASF_ORCHESTRATOR ?? '<orkiestrator>'}/guardians/bramki.mjs" ${projekt}`;
if (!existsSync(plik)) odpowiedz('deny', `Bramki przed review: brak wyniku bramek jakosci dla ${projekt}. Review bez bramek nie ma sensu: najpierw uruchom ${polecenie} (kompilacja, testy, architektura, styl, sekrety, zakres), potem deleguj do reviewera.`, { powod: 'brak wyniku', hash });
let ost; try { ost = JSON.parse(readFileSync(plik, 'utf8')); } catch { odpowiedz('deny', 'Bramki przed review: wynik bramek nieczytelny; uruchom bramki ponownie.', { powod: 'nieczytelny', hash }); }
if (ost.hash_drzewa !== hash) odpowiedz('deny', `Bramki przed review: wynik bramek jest NIEAKTUALNY (liczony dla drzewa ${ost.hash_drzewa}, teraz ${hash}: kod zmienil sie od ostatniego przebiegu). Uruchom ${polecenie} i deleguj ponownie.`, { powod: 'nieaktualny', hash, hash_bramek: ost.hash_drzewa });
if (ost.status !== 'PASS') { const zle = (ost.bramki ?? []).filter((b) => b.status === 'FAIL').map((b) => `${b.id}: ${b.dowod?.[0] ?? ''}`); odpowiedz('deny', `Bramki przed review: ostatni przebieg bramek to FAIL (${zle.join(' | ')}). Najpierw napraw i uruchom ${polecenie}, review przychodzi po bramkach.`, { powod: 'FAIL', hash, bramki: zle }); }
odpowiedz('allow', '', { powod: 'PASS i aktualny', hash, czas_bramek: ost.czas });
