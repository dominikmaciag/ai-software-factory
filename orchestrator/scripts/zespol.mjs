// zespol.mjs - archiwum i podsumowanie sesji zespolowej (Agent Teams, E009, ADR 0008).
// Uzycie: node scripts/zespol.mjs <projekt> [session_id]   (bez session_id: ostatnio zmieniony dziennik audytu projektu)
// Co robi: kopiuje ~/.claude/teams/session-<8 znakow>/ (config.json, inboxes/*.json) i ~/.claude/tasks/session-<8 znakow>/
// do ../runtime/<projekt>/zespol/<session_id>/ (docs agent-teams: katalog zespolu znika po sesji, zadania zostaja do cleanupPeriodDays),
// i wypisuje podsumowanie z dziennika audytu: teammates, zadania (utworzone/zamkniete/odrzucone), wiadomosci, blokady hookow, testy.
// Kod wyjscia: 0 ok, 2 brak dziennika.
import { existsSync, readdirSync, readFileSync, statSync, mkdirSync, cpSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [projekt, sesjaArg] = process.argv.slice(2);
const blad = (m) => { console.error(`zespol: ${m}`); process.exit(2); };
if (!projekt) blad('uzycie: node scripts/zespol.mjs <projekt> [session_id]');
const dirAudyt = path.resolve(root, '..', 'runtime', projekt, 'audyt');
if (!existsSync(dirAudyt)) blad(`brak dziennika audytu: ${dirAudyt}`);
const pliki = readdirSync(dirAudyt).filter((f) => f.endsWith('.jsonl'));
if (!pliki.length) blad('brak plikow dziennika');
const plik = sesjaArg ? `${sesjaArg}.jsonl` : pliki.map((f) => ({ f, m: statSync(path.join(dirAudyt, f)).mtimeMs })).sort((a, b) => b.m - a.m)[0].f;
if (!existsSync(path.join(dirAudyt, plik))) blad(`brak dziennika sesji ${sesjaArg}`);
const sesja = plik.replace('.jsonl', '');
const wpisy = readFileSync(path.join(dirAudyt, plik), 'utf8').split(/\r?\n/).filter(Boolean).map((l) => JSON.parse(l));

// archiwum katalogow zespolu (nazwa zespolu = session-<pierwsze 8 znakow session_id>, tak tworzy je Claude Code dla zespolu niejawnego)
const nazwaZespolu = wpisy.find((w) => w.zespol)?.zespol ?? `session-${sesja.slice(0, 8)}`;
const home = os.homedir();
const cel = path.resolve(root, '..', 'runtime', projekt, 'zespol', sesja);
mkdirSync(cel, { recursive: true });
let skopiowane = [];
for (const [zrodlo, nazwa] of [[path.join(home, '.claude', 'teams', nazwaZespolu), 'team'], [path.join(home, '.claude', 'tasks', nazwaZespolu), 'tasks']]) {
  if (existsSync(zrodlo)) { cpSync(zrodlo, path.join(cel, nazwa), { recursive: true }); skopiowane.push(nazwa); }
}

const licz = (f) => wpisy.filter(f).length;
const teammates = [...new Set(wpisy.filter((w) => w.agent_type && w.agent_type !== 'glowny').map((w) => w.agent_type))];
const utworzone = wpisy.filter((w) => w.zdarzenie === 'TaskCreated' && w.decyzja !== 'block');
const odrzucone = wpisy.filter((w) => w.zdarzenie === 'TaskCreated' && w.decyzja === 'block');
const zamkniete = wpisy.filter((w) => w.zdarzenie === 'TaskCompleted' && w.decyzja === 'allow');
const zatrzymane = wpisy.filter((w) => w.zdarzenie === 'TaskCompleted' && w.decyzja === 'block');
const wiadomosci = wpisy.filter((w) => w.zdarzenie === 'PostToolUse' && w.narzedzie === 'SendMessage');
const idle = wpisy.filter((w) => w.zdarzenie === 'TeammateIdle');
console.log(`Sesja zespolowa: ${sesja} · zespol ${nazwaZespolu} · archiwum: ${cel} (${skopiowane.join(', ') || 'brak katalogow do skopiowania'})`);
console.log(`teammates: ${teammates.join(', ') || 'brak'} · wiadomosci: ${wiadomosci.length} (lead ${wiadomosci.filter((w) => w.agent_type === 'glowny').length}, teammates ${wiadomosci.filter((w) => w.agent_type !== 'glowny').length})`);
console.log(`zadania: utworzone ${utworzone.length} · odrzucone przez bon-z-numerem ${odrzucone.length} · zamkniete ${zamkniete.length} · zatrzymane przez talerz-na-przejsciu ${zatrzymane.length} · idle: ${idle.length} (block ${idle.filter((w) => w.decyzja === 'block').length})`);
console.log(`narzedzia: ${licz((w) => w.zdarzenie === 'PostToolUse')} ok · ${licz((w) => w.zdarzenie === 'PostToolUseFailure')} bledow · zapisane pliki: ${licz((w) => w.zmiana)} · odmowy PreToolUse: ${licz((w) => w.decyzja === 'deny')}`);
for (const z of [...utworzone, ...odrzucone]) console.log(`  BON   #${z.zadanie ?? '?'}  ${z.decyzja === 'block' ? 'ODRZUCONY' : 'ok'}  ${z.temat ?? ''}`);
for (const z of [...zamkniete, ...zatrzymane]) console.log(`  TALERZ #${z.zadanie ?? '?'}  ${z.decyzja === 'allow' ? 'OK' : 'WRACA'}  ${z.agent_type}  ${z.testy ? `testy ${z.testy.status} (${z.testy.tests}/${z.testy.failures}/${z.testy.errors})` : z.powod ?? ''}`);
for (const w of wiadomosci) console.log(`  MSG   ${w.czas.slice(11, 19)}  ${w.agent_type}  ${w.cel ?? ''}`);
for (const w of wpisy.filter((x) => x.zmiana)) console.log(`  ZAPIS ${w.czas.slice(11, 19)}  ${w.agent_type}  ${w.cel ?? ''}`);
