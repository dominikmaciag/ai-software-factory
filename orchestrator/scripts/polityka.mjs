// polityka.mjs - ustawienia projektu warstwa po warstwie (E015, ADR 0014): fabryka -> profil -> projekt -> zadanie.
// Uzycie:
//   node scripts/polityka.mjs <projekt> [--zezwol "<regula>"]...
// Pokazuje, co kazda warstwa wnosi, jaki plik efektywny dostanie sesja (fabryka + profil + zadanie; warstwe projektu Claude Code
// czyta sam) i ostrzega, gdy projekt probuje zezwolic na cos, co fabryka zakazuje (odmowa wygrywa, wiec to nie zadziala).
// Kod wyjscia: 0 ok, 1 sa ostrzezenia, 2 blad argumentow.
import path from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { czytajRejestr } from '../.claude/hooks/routing.mjs';
import { czytajWarstwy } from '../.claude/hooks/warstwy.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const zadanie = args.flatMap((a, i) => (a === '--zezwol' && args[i + 1] ? [args[i + 1]] : []));
const projekt = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--zezwol');
if (!projekt) { console.log('Uzycie: node scripts/polityka.mjs <projekt> [--zezwol "<regula>"]...\n  np. node scripts/polityka.mjs sklep-demo --zezwol "Bash(git rev-parse*)"'); process.exit(2); }
const rejestr = czytajRejestr(path.join(root, 'registry', 'projects.yaml'));
const wpis = rejestr[projekt];
if (!wpis) { console.error(`polityka: projekt "${projekt}" nie istnieje w rejestrze`); process.exit(2); }
const wersja = wpis.orchestrator_version;
const wersjaDir = wersja && wersja !== 'latest' ? path.resolve(root, '..', 'runtime', 'orchestrator', wersja) : root;
const dir = existsSync(wersjaDir) ? wersjaDir : root;
const w = czytajWarstwy({ wersjaDir: dir, profil: wpis.profile, projektDir: path.resolve(root, wpis.path), zadanie });

const linia = (rodzaj, r) => `    ${rodzaj === 'deny' ? 'NIE WOLNO' : 'wolno    '}  ${r}`;
console.log(`polityka: ${projekt} · profil ${wpis.profile} · orkiestrator ${wersja}${dir === root ? ' (biezacy checkout)' : ''}`);
console.log(`1. FABRYKA (${path.relative(root, w.pliki.fabryka).replace(/\\/g, '/')}): zakazy i straznicy wspolne dla wszystkich projektow`);
for (const r of w.warstwy.fabryka.deny) console.log(linia('deny', r));
for (const r of w.warstwy.fabryka.allow) console.log(linia('allow', r));
console.log(`    hooki: ${Object.keys(w.warstwy.fabryka.hooks).join(', ') || 'brak'}`);
console.log(`2. PROFIL ${wpis.profile}${w.maProfil ? '' : ' (brak pliku profilu: nic nie dopisuje)'}: narzedzia technologii`);
for (const r of w.warstwy.profil.allow) console.log(linia('allow', r));
console.log(`3. PROJEKT (${w.pliki.projekt ? '.claude/settings.json' : 'brak'}): to, co projekt dopisuje sam; Claude Code czyta ten plik z katalogu`);
for (const r of w.warstwy.projekt.deny) console.log(linia('deny', r));
for (const r of w.warstwy.projekt.allow) console.log(linia('allow', r));
if (!w.warstwy.projekt.allow.length && !w.warstwy.projekt.deny.length) console.log('    (bez regul uprawnien)');
console.log(`4. ZADANIE (launch --zezwol): zezwolenia na jedna sesje`);
for (const r of w.warstwy.zadanie.allow) console.log(linia('allow', r));
if (!w.warstwy.zadanie.allow.length) console.log('    (brak)');
console.log(`PLIK EFEKTYWNY (--settings): allow ${w.efektywne.permissions.allow.length} · deny ${w.efektywne.permissions.deny.length} · kazda regula z podpisem warstwy w runtime/<projekt>/settings.warstwy.json`);
for (const o of w.ostrzezenia) console.log(`OSTRZEZENIE: ${o}`);
console.log(w.ostrzezenia.length ? `polityka: ${w.ostrzezenia.length} ostrzezen` : 'polityka: warstwy spojne (projekt niczego z gory nie probuje zdjac)');
process.exit(w.ostrzezenia.length ? 1 : 0);
