// launch.mjs - uruchamia Claude Code w wybranym projekcie z rejestru, z polityka orkiestratora (E003).
// Uzycie:
//   node scripts/launch.mjs <projekt> [--check] [-- <argumenty claude...>]
//   --check   wypisz efektywna konfiguracje i zakoncz (bez uruchamiania Claude)
// Dlaczego launcher: konfiguracja z sasiedniego repozytorium NIE jest dziedziczona. Launcher sklada
// efektywne ustawienia (polityka orkiestratora + ustawienia projektu), zapisuje je w ../runtime/<projekt>/
// i przekazuje do Claude przez --settings. Kod wyjscia: 0 ok, 2 blad rejestru/argumentow.
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const sep = args.indexOf('--');
const wlasne = sep >= 0 ? args.slice(0, sep) : args;
const claudeArgs = sep >= 0 ? args.slice(sep + 1) : [];
const check = wlasne.includes('--check');
const id = wlasne.find((a) => !a.startsWith('--'));

const blad = (msg) => { console.error(`launch: ${msg}`); process.exit(2); };
if (!id) blad('podaj identyfikator projektu: node scripts/launch.mjs <projekt> [--check] [-- <argumenty claude>]');

// --- rejestr: minimalny parser YAML dla struktury projects.<id>.<klucz>: <wartosc> ---
export function czytajRejestr(plik) {
  const projects = {};
  let biezacy = null;
  for (const linia of readFileSync(plik, 'utf8').split(/\r?\n/)) {
    if (!linia.trim() || linia.trim().startsWith('#')) continue;
    const m2 = /^  ([\w-]+):\s*$/.exec(linia);
    const m4 = /^    ([\w_]+):\s*'?([^'#]+?)'?\s*(#.*)?$/.exec(linia);
    if (m2) { biezacy = m2[1]; projects[biezacy] = {}; }
    else if (m4 && biezacy) projects[biezacy][m4[1]] = m4[2].trim();
  }
  return projects;
}

const rejestr = czytajRejestr(path.join(root, 'registry', 'projects.yaml'));
const wpis = rejestr[id];
if (!wpis) blad(`projekt "${id}" nie istnieje w registry/projects.yaml (dostepne: ${Object.keys(rejestr).join(', ') || 'brak'})`);
const projektDir = path.resolve(root, wpis.path ?? '');
if (!wpis.path || !existsSync(projektDir)) blad(`sciezka projektu "${id}" nie istnieje: ${projektDir}`);
const wersja = readFileSync(path.join(root, 'VERSION'), 'utf8').trim();
if (wpis.orchestrator_version && wpis.orchestrator_version !== wersja) console.warn(`launch: UWAGA projekt przypiety do orkiestratora ${wpis.orchestrator_version}, uruchamiam ${wersja} (pinning: E004)`);

// --- efektywne ustawienia: polityka orkiestratora + ustawienia projektu (listy sumowane, hooki sumowane) ---
const polityka = JSON.parse(readFileSync(path.join(root, 'policies', 'project-base.json'), 'utf8').split('${ORCHESTRATOR}').join(root.replace(/\\/g, '/')));
delete polityka._opis;
let projektowe = {};
const plikProjektu = path.join(projektDir, '.claude', 'settings.json');
if (existsSync(plikProjektu)) { try { projektowe = JSON.parse(readFileSync(plikProjektu, 'utf8')); } catch (e) { blad(`niepoprawny JSON w ${plikProjektu}: ${e.message.split('\n')[0]}`); } }
const unikalne = (a = [], b = []) => [...new Set([...a, ...b])];
const efektywne = {
  permissions: {
    allow: unikalne(polityka.permissions?.allow, projektowe.permissions?.allow),
    deny: unikalne(polityka.permissions?.deny, projektowe.permissions?.deny),
  },
  hooks: { ...(projektowe.hooks ?? {}) },
};
for (const [zd, grupy] of Object.entries(polityka.hooks ?? {})) efektywne.hooks[zd] = [...(efektywne.hooks[zd] ?? []), ...grupy];

const runtime = path.resolve(root, '..', 'runtime', id);
mkdirSync(runtime, { recursive: true });
const plikEfektywny = path.join(runtime, 'settings.effective.json');
writeFileSync(plikEfektywny, JSON.stringify(efektywne, null, 2));

const env = { ...process.env, ASF_PROJECT: id, ASF_PROFILE: wpis.profile ?? '', ASF_ORCHESTRATOR: root, ASF_ORCHESTRATOR_VERSION: wersja, ASF_RUNTIME: runtime };
delete env.CLAUDECODE; delete env.CLAUDE_CODE_ENTRYPOINT;

// komunikaty launchera na stderr, zeby stdout sesji (np. --output-format stream-json) pozostal czysty
console.error(`launch: projekt ${id} (${wpis.profile}) · ${projektDir}`);
console.error(`launch: orkiestrator ${wersja} · efektywne ustawienia: ${plikEfektywny}`);
console.error(`launch: allow ${efektywne.permissions.allow.length} · deny ${efektywne.permissions.deny.length} · hooki: ${Object.keys(efektywne.hooks).join(', ') || 'brak'}`);
if (check) process.exit(0);

// shell: true jest potrzebne na Windows (claude to skrypt .cmd/.ps1), wiec argumenty ze spacjami trzeba zacytowac samemu
const cytuj = (a) => (/[\s"]/.test(a) ? '"' + a.replace(/"/g, '\\"') + '"' : a);
const polecenie = ['claude', '--settings', cytuj(plikEfektywny), ...claudeArgs.map(cytuj)].join(' ');
const r = spawnSync(polecenie, { cwd: projektDir, env, stdio: 'inherit', shell: true });
process.exit(r.status ?? 1);
