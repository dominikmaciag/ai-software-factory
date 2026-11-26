// zgoda.mjs - zgoda czlowieka na delegacje do developera w danej sesji (E005, bramka czlowieka).
// Uzycie: node scripts/zgoda.mjs <projekt> <session_id> [--pokaz]
//   --pokaz   tylko wypisz brief czekajacy na zgode, bez udzielania zgody
// Zapisuje ../runtime/<projekt>/zgody/<session_id>.json; hook bramka-czlowieka.mjs przepuszcza delegacje, gdy plik istnieje.
// Kod wyjscia: 0 ok, 2 blad argumentow / brak czekajacego briefu.
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [projekt, sesja] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const pokaz = process.argv.includes('--pokaz');
const blad = (msg) => { console.error(`zgoda: ${msg}`); process.exit(2); };
if (!projekt || !sesja) blad('uzycie: node scripts/zgoda.mjs <projekt> <session_id> [--pokaz]');

const katalog = path.resolve(root, '..', 'runtime', projekt, 'zgody');
const czeka = path.join(katalog, `${sesja}.czeka.json`);
if (existsSync(czeka)) {
  const b = JSON.parse(readFileSync(czeka, 'utf8'));
  console.log(`Brief czekajacy na zgode (${b.kiedy}) · subagent: ${b.subagent} · ${b.opis ?? ''}\n---\n${b.brief ?? ''}\n---`);
} else if (pokaz) blad(`brak briefu czekajacego na zgode dla sesji ${sesja}`);
if (pokaz) process.exit(0);

mkdirSync(katalog, { recursive: true });
const plik = path.join(katalog, `${sesja}.json`);
writeFileSync(plik, JSON.stringify({ session_id: sesja, projekt, kto: process.env.USERNAME || process.env.USER || 'czlowiek', kiedy: new Date().toISOString() }, null, 2));
console.log(`zgoda: zapisano ${plik}\nwznow: node scripts/launch.mjs ${projekt} -- -p --resume ${sesja} ...`);
