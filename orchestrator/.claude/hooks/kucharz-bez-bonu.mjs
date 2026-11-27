// TeammateIdle (E009, polityka orkiestratora): "kucharz bez bonu" - teammate nie siada, dopoki jego bon nie zszedl z szyny.
// Teammate, ktory chce przejsc w stan idle, a w dzienniku audytu tej sesji nie ma dla niego ani TaskCompleted (allow), ani raportu
// z BLOKADY, dostaje raz {"decision":"block","reason":...} (docs: hooks, TeammateIdle: block = pracuj dalej, stderr/reason trafia do teammate).
// Tylko RAZ na teammate (znacznik w runtime), zeby hook nie zapetlil teammate'a, ktory naprawde nie ma nic do roboty. Exit zawsze 0.
import { readFileSync, existsSync, writeFileSync, appendFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const wejscie = JSON.parse(readFileSync(0, 'utf8') || '{}');
const runtime = process.env.ASF_RUNTIME;
const kto = wejscie.teammate_name ?? wejscie.agent_type ?? '';
if (!runtime || !kto) process.exit(0);
const sesja = wejscie.session_id ?? 'brak-sesji';
const dziennik = path.join(runtime, 'audyt', `${sesja}.jsonl`);
const wpisy = existsSync(dziennik) ? readFileSync(dziennik, 'utf8').split(/\r?\n/).filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean) : [];
const zamknal = wpisy.some((w) => w.zdarzenie === 'TaskCompleted' && w.decyzja === 'allow' && (w.agent_type === kto));
const zglosil = wpisy.some((w) => w.zdarzenie === 'SubagentStop' && w.agent_type === kto && /BLOKADY/i.test(w.raport ?? ''));
const znacznik = path.join(runtime, 'zespol', `${sesja}.${kto}.idle-block`);
const juzBylo = existsSync(znacznik);
const blokuj = !zamknal && !zglosil && !juzBylo;
try {
  mkdirSync(path.dirname(znacznik), { recursive: true });
  if (blokuj) writeFileSync(znacznik, new Date().toISOString());
  mkdirSync(path.dirname(dziennik), { recursive: true });
  appendFileSync(dziennik, JSON.stringify({ czas: new Date().toISOString(), zdarzenie: 'TeammateIdle', hook: 'kucharz-bez-bonu', agent_type: kto, agent_id: wejscie.agent_id ?? null, zespol: wejscie.team_name ?? null, decyzja: blokuj ? 'block' : 'allow', powod: zamknal ? 'zadanie zamkniete' : zglosil ? 'BLOKADY zgloszone' : juzBylo ? 'drugi raz: przepuszczam' : 'brak zamknietego zadania' }) + '\n');
} catch {}
if (!blokuj) process.exit(0);
console.log(JSON.stringify({ decision: 'block', reason: `Kucharz bez bonu (hook kucharz-bez-bonu): nie masz w tej sesji zamknietego zadania. Dokoncz swoje zadanie i oznacz je jako completed (TaskUpdate), albo - jesli nie mozesz - wyslij liderowi wiadomosc z sekcja BLOKADY: i dopiero wtedy konczysz.` }));
process.exit(0);
