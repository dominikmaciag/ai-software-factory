// route.mjs - routing: identyfikator -> jeden projekt z rejestru albo odmowa (E012, ADR 0011).
// Uzycie:
//   node scripts/route.mjs <identyfikator> [--json] [--rejestr <plik>]
//   identyfikator: nazwa projektu (sklep-demo), numer zgloszenia (SKLEP-12), sciezka GitLab albo adres/skrot MR (asf/magazyn-demo!3),
//                  sciezka pliku lub katalogu
//   --rejestr   inny plik rejestru (domyslnie registry/projects.yaml)
// Kod wyjscia: 0 = jeden projekt, 2 = odmowa (brak albo niejednoznacznosc) lub blad argumentow.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { czytajRejestr, routuj } from '../.claude/hooks/routing.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const json = args.includes('--json');
const ir = args.indexOf('--rejestr');
const plik = ir >= 0 ? path.resolve(args[ir + 1] ?? '') : path.join(root, 'registry', 'projects.yaml');
const ident = args.find((a, i) => !a.startsWith('--') && (ir < 0 || i !== ir + 1));
if (!ident) { console.log('Uzycie: node scripts/route.mjs <identyfikator> [--json] [--rejestr <plik>]\n  np. node scripts/route.mjs SKLEP-12'); process.exit(2); }

const rejestr = czytajRejestr(plik);
if (!Object.keys(rejestr).length) { console.error(`route: rejestr pusty albo nie istnieje: ${plik}`); process.exit(2); }
const w = routuj(ident, rejestr, { root });
if (json) console.log(JSON.stringify({ identyfikator: ident, ...w }));
else if (w.ok) console.log(`route: ${ident} -> ${w.projekt} (${w.regula}: ${w.dopasowanie}) · ${rejestr[w.projekt].path} · profil ${rejestr[w.projekt].profile} · wersja ${rejestr[w.projekt].orchestrator_version}`);
else console.error(`route: ODMOWA: ${w.powod}${w.kandydaci.length ? ' · kandydaci: ' + w.kandydaci.join(', ') : ''}`);
process.exit(w.ok ? 0 : 2);
