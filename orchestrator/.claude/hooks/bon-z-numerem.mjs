// TaskCreated (E009, polityka orkiestratora): "bon z numerem stolika" - zadanie na wspolnej liscie zespolu musi byc adresowalne.
// Zasady (policies/zespol.md): temat zaczyna sie od [<projekt>] (ASF_PROJECT), opis ma linie PLIKI: z karta wlasnosci plikow
// (kazdy teammate ma rozlaczny zestaw plikow; docs agent-teams: dwoch teammates w jednym pliku = nadpisania).
// Mechanizm (docs: hooks, TaskCreated): {"decision":"block","reason":...} na stdout anuluje zadanie, a powod wraca do modelu;
// exit 2 dziala tak samo, ale bez pola JSON. Wpis do dziennika audytu. Exit zawsze 0.
import { readFileSync, appendFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const wejscie = JSON.parse(readFileSync(0, 'utf8') || '{}');
const projekt = process.env.ASF_PROJECT ?? '';
const temat = String(wejscie.task_subject ?? '');
const opis = String(wejscie.task_description ?? '');
const braki = [];
if (projekt && !temat.startsWith(`[${projekt}]`)) braki.push(`temat musi zaczynac sie od [${projekt}] (numer stolika: ktory projekt)`);
if (!/(^|\n)\s*PLIKI\s*:/i.test(opis)) braki.push('opis musi miec linie PLIKI: z lista plikow, ktore wolno zmieniac w tym zadaniu (karta wlasnosci; rozlaczna z innymi zadaniami)');

const runtime = process.env.ASF_RUNTIME;
if (runtime) {
  try {
    const dir = path.join(runtime, 'audyt'); mkdirSync(dir, { recursive: true });
    appendFileSync(path.join(dir, `${wejscie.session_id ?? 'brak-sesji'}.jsonl`), JSON.stringify({ czas: new Date().toISOString(), zdarzenie: 'TaskCreated', hook: 'bon-z-numerem', agent_type: wejscie.agent_type ?? 'glowny', agent_id: wejscie.agent_id ?? null, zadanie: wejscie.task_id ?? null, temat: temat.slice(0, 120), decyzja: braki.length ? 'block' : 'allow' }) + '\n');
  } catch {}
}
if (!braki.length) process.exit(0);
console.log(JSON.stringify({ decision: 'block', reason: `Bon bez numeru stolika (hook bon-z-numerem): ${braki.join('; ')}. Utworz zadanie ponownie z poprawnym tematem i opisem.` }));
process.exit(0);
