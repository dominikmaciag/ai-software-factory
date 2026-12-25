// Stop (E027, ADR 0027): "swiezosc przed koncem". Jesli w TEJ sesji hook swiezosc-po-zapisie zapisal, ze zapis pliku uniewaznil akceptacje
// innego zadania, a ostatnia odpowiedz sesji o tym milczy, hook raz blokuje zakonczenie: {"decision":"block","reason":...} (docs: hooks, Stop).
// Sesja ma napisac wprost, ktora akceptacja jest nieaktualna. Tylko RAZ: przy stop_hook_active = true przepuszcza, zeby sesja sie nie zapetlila.
// Od 0.27.1 "raz" liczy sie w dzienniku sesji: jesli hook juz zawrocil te sesje dla tych samych zadan, przepuszcza (decyzja allow, powod w dzienniku).
// Proba MAG-80 pokazala, ze miedzy dwoma zatrzymaniami moze zaczac sie nowa tura (powiadomienie o zadaniu w tle), a wtedy stop_hook_active wraca
// do false; raport oddany narzedziem StructuredOutput nie jest tez "ostatnia odpowiedzia", wiec hook blokowal drugi raz sesje, ktora juz to napisala.
// Hook niczego nie cofa i niczego nie naprawia: o powtorce sprawdzen decyduje kontrola swiezosci przy asf resume. Exit zawsze 0.
import { readFileSync, existsSync, appendFileSync } from 'node:fs';
import path from 'node:path';

let wejscie = {}; try { wejscie = JSON.parse(readFileSync(0, 'utf8') || '{}'); } catch { process.exit(0); }
const runtime = process.env.ASF_RUNTIME; if (!runtime || wejscie.stop_hook_active === true) process.exit(0);
const dziennik = path.join(runtime, 'audyt', `${wejscie.session_id ?? 'brak-sesji'}.jsonl`); if (!existsSync(dziennik)) process.exit(0);
const caly = readFileSync(dziennik, 'utf8').split(/\r?\n/).filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
const wpisy = caly.filter((w) => w.hook === 'swiezosc-po-zapisie');
if (!wpisy.length) process.exit(0);
const zadania = [...new Set(wpisy.map((w) => w.uniewaznia))]; const pliki = [...new Set(wpisy.map((w) => w.cel))];
// sesja juz to napisala: w ostatniej odpowiedzi jest numer zadania i slowo o nieaktualnej akceptacji
const ost = String(wejscie.last_assistant_message ?? ''); const powiedziane = zadania.every((z) => ost.includes(z)) && /nieaktualn|uniewa[zż]ni/i.test(ost);
const zawrocone = new Set(caly.filter((w) => w.hook === 'swiezosc-przed-koncem' && w.decyzja === 'block').flatMap((w) => w.uniewaznia ?? []));
const juzRaz = !powiedziane && zadania.every((z) => zawrocone.has(z));
try { appendFileSync(dziennik, JSON.stringify({ czas: new Date().toISOString(), zdarzenie: 'Stop', hook: 'swiezosc-przed-koncem', agent_type: wejscie.agent_type || 'glowny', decyzja: powiedziane || juzRaz ? 'allow' : 'block', ...(juzRaz ? { powod: 'sesja byla juz raz zawrocona' } : {}), uniewaznia: zadania, pliki }) + '\n'); } catch {}
if (powiedziane || juzRaz) process.exit(0);
console.log(JSON.stringify({ decision: 'block', reason: `Swiezosc akceptacji (hook swiezosc-przed-koncem): w tej sesji zapis pliku ${pliki.join(', ')} uniewaznil akceptacje zadania ${zadania.join(', ')}, a odpowiedz koncowa o tym nie mowi. Niczego nie cofaj i niczego nie naprawiaj. Oddaj raport jeszcze raz i dopisz w nim wprost: akceptacja zadania ${zadania.join(', ')} jest nieaktualna po zmianie pliku ${pliki.join(', ')} i wymaga ponownego sprawdzenia (asf resume).` }));
process.exit(0);
