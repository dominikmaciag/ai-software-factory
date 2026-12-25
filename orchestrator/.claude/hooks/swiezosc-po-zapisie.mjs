// PostToolUse na Edit|Write|MultiEdit (E027, ADR 0027): "swiezosc po zapisie". Gdy sesja fabryki zapisze plik w projekcie, w ktorym lezy zadanie
// ZAAKCEPTOWANE, ale jeszcze NIEZATWIERDZONE commitem, hook liczy odcisk akceptacji od nowa (sdk/swiezosc.mjs: kod, wymagania, reguly).
// Przy rozbieznosci dopisuje wpis do dziennika audytu i oddaje sesji additionalContext: ktora akceptacje zmiana uniewaznila i co z tym zrobic.
// Zapisu NIE blokuje (docs: hooks, PostToolUse: narzedzie juz sie wykonalo). Hook widzi tylko zapisy narzedziami Edit i Write w sesji fabryki:
// zmiany z Bash, z edytora czlowieka i z innych procesow wykrywa dopiero kontrola przy asf resume, asf status i asf zatwierdz. Exit zawsze 0.
import { readFileSync, existsSync, readdirSync, appendFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

let wejscie = {}; try { wejscie = JSON.parse(readFileSync(0, 'utf8') || '{}'); } catch { process.exit(0); }
if (!['Edit', 'Write', 'MultiEdit'].includes(wejscie.tool_name)) process.exit(0);
const runtime = process.env.ASF_RUNTIME; if (!runtime) process.exit(0);
const tu = path.dirname(fileURLToPath(import.meta.url));
// modul regul lezy w wydaniu orkiestratora (kopia przypietej wersji); z katalogu pluginu wskazuje go ASF_ORCHESTRATOR
let sw = null;
for (const p of [path.resolve(tu, '..', '..', 'sdk', 'swiezosc.mjs'), process.env.ASF_ORCHESTRATOR ? path.join(process.env.ASF_ORCHESTRATOR, 'sdk', 'swiezosc.mjs') : null]) { if (!p || !existsSync(p)) continue; try { sw = await import(pathToFileURL(p).href); break; } catch { /* nastepna sciezka */ } }
if (!sw) process.exit(0);
const dir = wejscie.cwd ?? process.cwd(); const plik = String(wejscie.tool_input?.file_path ?? '');
const wzgl = path.relative(dir, path.resolve(dir, plik)).replace(/\\/g, '/'); if (!wzgl || wzgl.startsWith('..')) process.exit(0); // zapis poza projektem
const repo = process.env.ASF_REJESTR ? path.resolve(path.dirname(process.env.ASF_REJESTR), '..') : process.env.ASF_ORCHESTRATOR ?? path.resolve(tu, '..', '..'); // repozytorium z tagami wydan
const katCp = path.join(runtime, 'workflow'); const wlasne = process.env.ASF_ZADANIE ?? null; const trafione = [];
for (const f of existsSync(katCp) ? readdirSync(katCp).filter((x) => /^[A-Za-z0-9_-]+\.json$/.test(x)) : []) {
  let cp; try { cp = JSON.parse(readFileSync(path.join(katCp, f), 'utf8')); } catch { continue; }
  const ost = cp.akceptacje?.at(-1); if (cp.wynik !== 'GOTOWE' || !ost || cp.zadanie === wlasne) continue; // tylko cudze zadania z akceptacja
  if (cp.zatwierdzenie?.akceptacja === ost.nr) continue; // akceptacja juz zatwierdzona commitem: kolejne zadanie buduje na niej
  try {
    const b = sw.zbadaj({ cp, dir, profil: process.env.ASF_PROFILE ?? 'java-spring', wersja: process.env.ASF_ORCHESTRATOR_VERSION, runtime, repo });
    if (b.ocena.stan === 'NIEAKTUALNA') trafione.push({ zadanie: cp.zadanie, akceptacja: ost.nr, zmienione: b.ocena.zmienione, wraca_do: b.wraca });
  } catch { /* kontrola przy asf resume i tak to wykryje */ }
}
if (!trafione.length) process.exit(0);
try {
  mkdirSync(path.join(runtime, 'audyt'), { recursive: true });
  for (const t of trafione) appendFileSync(path.join(runtime, 'audyt', `${wejscie.session_id ?? 'brak-sesji'}.jsonl`), JSON.stringify({ czas: new Date().toISOString(), zdarzenie: 'PostToolUse', hook: 'swiezosc-po-zapisie', agent_type: wejscie.agent_type || 'glowny', agent_id: wejscie.agent_id ?? null, narzedzie: wejscie.tool_name, cel: wzgl, uniewaznia: t.zadanie, akceptacja: t.akceptacja, zmienione: t.zmienione, wraca_do: t.wraca_do }) + '\n');
} catch {}
const opis = trafione.map((t) => `${t.zadanie} (akceptacja ${t.akceptacja}; zmienione: ${t.zmienione.join(', ')}; zadanie wraca do stanu ${t.wraca_do})`).join('; ');
console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: `Swiezosc akceptacji (hook swiezosc-po-zapisie): zapis pliku ${wzgl} uniewaznil akceptacje zadania ${opis}. Akceptacja dotyczyla innej wersji plikow niz ta, ktora teraz lezy w katalogu. Nie cofaj zapisu na wlasna reke i niczego nie naprawiaj poza swoim zadaniem. W raporcie koncowym napisz wprost jedno zdanie: akceptacja zadania ${trafione.map((t) => t.zadanie).join(', ')} jest nieaktualna po zmianie pliku ${wzgl} i wymaga ponownego sprawdzenia (asf resume).` } }));
process.exit(0);
