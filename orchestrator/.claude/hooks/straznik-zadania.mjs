// UserPromptSubmit (E012, ADR 0011): straznik zadania. Jesli prompt zawiera numer zgloszenia (KLUCZ-123), ktorego klucz rejestr
// przypisuje do INNEGO projektu niz projekt tej sesji (ASF_PROJECT), albo do kilku projektow naraz, prompt jest blokowany z powodem.
// Docs (hooks): decision "block" + reason -> reason widzi uzytkownik, prompt nie trafia do Claude. Numery o nieznanym kluczu sa pomijane.
// Rejestr: ASF_REJESTR z launchera. Bez launchera (brak ASF_PROJECT albo rejestru) hook niczego nie blokuje. Exit zawsze 0.
import { readFileSync, appendFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { czytajRejestr, zgloszeniaWTekscie } from './routing.mjs';

const wejscie = JSON.parse(readFileSync(0, 'utf8') || '{}');
const projekt = process.env.ASF_PROJECT ?? '';
const runtime = process.env.ASF_RUNTIME;
const rejestr = czytajRejestr(process.env.ASF_REJESTR);
const loguj = (dane) => {
  if (!runtime) return;
  try {
    const dir = path.join(runtime, 'audyt'); mkdirSync(dir, { recursive: true });
    appendFileSync(path.join(dir, `${wejscie.session_id ?? 'brak-sesji'}.jsonl`), JSON.stringify({ czas: new Date().toISOString(), zdarzenie: 'UserPromptSubmit', hook: 'straznik-zadania', agent_type: 'glowny', ...dane }) + '\n');
  } catch {}
};
if (!projekt || !Object.keys(rejestr).length) process.exit(0);

const zgloszenia = zgloszeniaWTekscie(wejscie.prompt, rejestr);
const obce = zgloszenia.filter((z) => z.projekty.length !== 1 || z.projekty[0] !== projekt);
if (!obce.length) { if (zgloszenia.length) loguj({ decyzja: 'allow', zgloszenia: zgloszenia.map((z) => z.numer) }); process.exit(0); }

const z = obce[0];
const powod = z.projekty.length > 1
  ? `Straznik zadania: numer ${z.numer} jest niejednoznaczny, klucz ${z.klucz} maja w rejestrze projekty ${z.projekty.join(', ')}. Popraw rejestr (node scripts/doctor.mjs), zanim zlecisz to zadanie.`
  : `Straznik zadania: ${z.numer} nalezy do projektu ${z.projekty[0]}, a ta sesja prowadzi ${projekt}. Uruchom je tam: node scripts/launch.mjs --zadanie ${z.numer}`;
loguj({ decyzja: 'block', zgloszenie: z.numer, nalezy_do: z.projekty, powod });
console.log(JSON.stringify({ decision: 'block', reason: powod }));
process.exit(0);
