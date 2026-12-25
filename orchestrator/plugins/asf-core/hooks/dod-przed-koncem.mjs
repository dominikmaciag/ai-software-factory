// Stop (E028, ADR 0028): "definicja ukonczenia przed koncem". Tylko w sesji prowadzonej recznie dla konkretnego zadania
// (launcher ustawia ASF_SESJA_RECZNA=1 i ASF_ZADANIE; sesje silnika tej zmiennej nie maja, bo o ich wyniku decyduje silnik).
// Gdy definicja ukonczenia zadania jest niespelniona, a ostatnia odpowiedz nie podaje jej prawdziwego stanu, hook raz blokuje zakonczenie:
// {"decision":"block","reason":...} (docs: hooks, Stop). Sesja ma zakonczyc odpowiedz linia
//   DEFINICJA UKONCZENIA <zadanie>: NIESPELNIONA (n/m)
// To NIE jest miejsce egzekwowania definicji: hook Stop nie uruchamia sie po przerwaniu ani po bledzie API, po osmiu blokadach z rzedu przestaje
// dzialac i znika w trybie --bare (docs: hooks). Wynik zadania wystawia wylacznie silnik. Hook pilnuje tylko, zeby sesja reczna nie skonczyla sie
// zdaniem sprzecznym z plikami. Tylko RAZ: przy stop_hook_active = true przepuszcza, a "raz" liczy tez w dzienniku sesji (hooki uruchamiaja sie
// z polityki i z paczki; por. swiezosc-przed-koncem od 0.27.1). Niczego nie zmienia. Exit zawsze 0.
import { readFileSync, existsSync, appendFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

let wejscie = {}; try { wejscie = JSON.parse(readFileSync(0, 'utf8') || '{}'); } catch { process.exit(0); }
const { ASF_RUNTIME: runtime, ASF_ZADANIE: zadanie, ASF_ORCHESTRATOR: orch, ASF_REJESTR: rejestr } = process.env;
if (process.env.ASF_SESJA_RECZNA !== '1' || !runtime || !zadanie || !orch || wejscie.stop_hook_active === true) process.exit(0);
const plikCp = path.join(runtime, 'workflow', `${zadanie}.json`); if (!existsSync(plikCp)) process.exit(0); // zadanie bez przebiegu silnika nie ma czego oceniac
let ocena = null, linia = null;
try {
  const dod = await import(pathToFileURL(path.join(orch, 'sdk', 'dod.mjs')).href);
  const cp = JSON.parse(readFileSync(plikCp, 'utf8')); const zywy = rejestr ? path.resolve(path.dirname(rejestr), '..') : orch; // tagi wydan sa w zywym repozytorium, nie w kopii wersji
  ocena = dod.ocenZadanie({ cp, projektDir: wejscie.cwd ?? process.cwd(), runtime, profil: process.env.ASF_PROFILE || 'java-spring', wersja: process.env.ASF_ORCHESTRATOR_VERSION, repo: zywy }).ocena;
  linia = dod.liniaStanu(zadanie, ocena);
} catch { process.exit(0); } // kopia wydania sprzed 0.28.0 albo blad odczytu: hook nie blokuje na slepo
if (ocena.gotowe) process.exit(0);
const dziennik = path.join(runtime, 'audyt', `${wejscie.session_id ?? 'brak-sesji'}.jsonl`);
const caly = existsSync(dziennik) ? readFileSync(dziennik, 'utf8').split(/\r?\n/).filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean) : [];
const powiedziane = String(wejscie.last_assistant_message ?? '').includes(linia);
const juzRaz = !powiedziane && caly.some((w) => w.hook === 'dod-przed-koncem' && w.decyzja === 'block' && w.zadanie === zadanie);
try { mkdirSync(path.dirname(dziennik), { recursive: true }); appendFileSync(dziennik, JSON.stringify({ czas: new Date().toISOString(), zdarzenie: 'Stop', hook: 'dod-przed-koncem', agent_type: wejscie.agent_type || 'glowny', decyzja: powiedziane || juzRaz ? 'allow' : 'block', ...(juzRaz ? { powod: 'sesja byla juz raz zawrocona' } : {}), zadanie, spelnione: ocena.spelnione, wszystkie: ocena.wszystkie, braki: ocena.braki }) + '\n'); } catch {}
if (powiedziane || juzRaz) process.exit(0);
const braki = ocena.warunki.filter((w) => w.wynik !== 'SPELNIONY').map((w) => `${w.id}: ${w.dowod}`).join(' · ');
console.log(JSON.stringify({ decision: 'block', reason: `Definicja ukonczenia (hook dod-przed-koncem): zadanie ${zadanie} NIE jest gotowe: ${ocena.spelnione} z ${ocena.wszystkie} warunkow. Braki: ${braki}. Niczego nie naprawiaj i nie zamykaj spraw: zamyka je czlowiek poleceniem asf blokery ${zadanie} --zamknij <id> --powod "<tekst>". Odpowiedz jeszcze raz, napisz wprost, czego brakuje, i zakoncz odpowiedz dokladnie ta linia: ${linia}` }));
process.exit(0);
