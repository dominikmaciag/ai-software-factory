// launch.mjs - uruchamia Claude Code w projekcie z rejestru, z polityka PRZYPIETEJ wersji orkiestratora (E003 + E004).
// Uzycie:
//   node scripts/launch.mjs <projekt> [--check] [--zezwol "<regula>"]... [-- <argumenty claude...>]
//   --zezwol  E015 (ADR 0014): zezwolenie dopisane na te jedna sesje (warstwa zadania; tylko allow), ze sladem w dzienniku audytu
//   --check   wypisz rozwiazana wersje i efektywna polityke, zakoncz bez uruchamiania Claude
// Dlaczego launcher: konfiguracja z sasiedniego repozytorium NIE jest dziedziczona (ADR 0002). Launcher przekazuje
// polityke orkiestratora przez --settings; ustawienia projektu (.claude/settings.json) Claude Code czyta sam z katalogu
// roboczego, wiec ich nie kopiujemy (E004: naprawa po audycie, wczesniej dublowalo hooki projektu).
// Pinning (E004, ADR 0003): rejestr przypina projekt do wersji orkiestratora; launcher wyciaga te wersje z tagu Git
// do ../runtime/orchestrator/<wersja>/ (git worktree) i stamtad bierze polityke i hooki. 'latest' = biezacy checkout, bez pinningu.
// Delegowanie (E005): definicje subagentow z .claude/agents/*.md przypietej wersji ida do sesji przez --agents <plik JSON>
// (docs: sub-agents, headless); w projekcie nie kopiujemy niczego.
// Skille (E007): procedury z .claude/skills/ przypietej wersji laduja sie przez --add-dir <katalog wersji> (docs: skills).
// Kod wyjscia: 0 ok, 2 blad rejestru/argumentow/wersji.
import { existsSync, readFileSync, writeFileSync, mkdirSync, readdirSync, appendFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const sep = args.indexOf('--');
const wlasne = sep >= 0 ? args.slice(0, sep) : args;
const claudeArgs = sep >= 0 ? args.slice(sep + 1) : [];
const check = wlasne.includes('--check');
const zespol = wlasne.includes('--zespol'); // E009: tor badawczy (Agent Teams), tylko sesja interaktywna
// E012 (ADR 0011): --zadanie <identyfikator> (np. MAG-7): projekt wybiera routing z rejestru, nie czlowiek i nie model
const zezwol = wlasne.flatMap((a, i) => (a === '--zezwol' && wlasne[i + 1] ? [wlasne[i + 1]] : [])); // E015 (ADR 0014): warstwa zadania, tylko allow, jedna sesja
const iz = wlasne.indexOf('--zadanie');
const zadanie = iz >= 0 ? wlasne[iz + 1] : null;
let id = wlasne.find((a, i) => !a.startsWith('--') && (iz < 0 || i !== iz + 1) && wlasne[i - 1] !== '--zezwol');

const blad = (msg) => { console.error(`launch: ${msg}`); process.exit(2); };
const git = (cwd, ...a) => spawnSync('git', a, { cwd, encoding: 'utf8' });
if (iz >= 0 && (!zadanie || zadanie.startsWith('--'))) blad('--zadanie wymaga identyfikatora, np. --zadanie MAG-7');
if (!id && !zadanie) blad('podaj projekt albo zadanie: node scripts/launch.mjs <projekt> | --zadanie <identyfikator> [--check] [-- <argumenty claude>]');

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
if (zadanie) {
  const { routuj } = await import('../.claude/hooks/routing.mjs');
  const r = routuj(zadanie, rejestr, { root });
  if (!r.ok) blad(`ODMOWA routingu: ${r.powod}${r.kandydaci.length ? ' · kandydaci: ' + r.kandydaci.join(', ') : ''}. Sesja nie startuje.`);
  if (id && id !== r.projekt) blad(`zadanie ${zadanie} nalezy do projektu ${r.projekt}, a podano ${id}`);
  id = r.projekt;
  console.error(`launch: routing: ${zadanie} -> ${id} (${r.regula}: ${r.dopasowanie})`);
}
const wpis = rejestr[id];
if (!wpis) blad(`projekt "${id}" nie istnieje w registry/projects.yaml (dostepne: ${Object.keys(rejestr).join(', ') || 'brak'})`);
const projektDir = path.resolve(root, wpis.path ?? '');
if (!wpis.path || !existsSync(projektDir)) blad(`sciezka projektu "${id}" nie istnieje: ${projektDir}`);

// --- pinning: ktora wersja orkiestratora prowadzi te sesje ---
const biezacaWersja = readFileSync(path.join(root, 'VERSION'), 'utf8').trim();
const przypieta = wpis.orchestrator_version || 'latest';
let wersja = biezacaWersja, wersjaDir = root, zrodlo = 'biezacy checkout (latest, bez pinningu)';
if (przypieta !== 'latest') {
  if (!/^\d+\.\d+\.\d+$/.test(przypieta)) blad(`orchestrator_version projektu "${id}" nie jest SemVer: "${przypieta}"`);
  const tag = `v${przypieta}`;
  if (!git(root, 'tag', '-l', tag).stdout.trim()) blad(`projekt "${id}" jest przypiety do ${przypieta}, ale tag ${tag} nie istnieje (wydaj: ASF_RELEASE=1 node scripts/release.mjs ...)`);
  wersjaDir = path.resolve(root, '..', 'runtime', 'orchestrator', przypieta);
  if (!existsSync(wersjaDir)) {
    mkdirSync(path.dirname(wersjaDir), { recursive: true });
    const r = git(root, 'worktree', 'add', '--detach', wersjaDir, tag);
    if (r.status !== 0) blad(`nie udalo sie wyciagnac ${tag}: ${(r.stderr || r.stdout).trim()}`);
    console.error(`launch: wyciagnieto ${tag} do ${wersjaDir}`);
  }
  wersja = przypieta; zrodlo = `tag ${tag} -> runtime/orchestrator/${przypieta}`;
}

// --- efektywna polityka: TYLKO polityka orkiestratora z przypietej wersji (ustawienia projektu czyta sam Claude Code) ---
const plikPolityki = path.join(wersjaDir, 'policies', 'project-base.json');
if (!existsSync(plikPolityki)) blad(`wersja ${wersja} nie ma policies/project-base.json`);
const polityka = JSON.parse(readFileSync(plikPolityki, 'utf8').split('${ORCHESTRATOR}').join(wersjaDir.replace(/\\/g, '/')));
// E015 (ADR 0014): cztery warstwy: fabryka (ten plik) -> profil (policies/profil/<profil>.json w przypietej wersji; od 0.13.0) -> projekt
// (.claude/settings.json, czyta sam Claude Code) -> zadanie (--zezwol). Listy sie sumuja, zadna warstwa nie moze zdjac zakazu wyzszej.
const modulWarstw = existsSync(path.join(wersjaDir, '.claude', 'hooks', 'warstwy.mjs')) ? await import(pathToFileURL(path.join(wersjaDir, '.claude', 'hooks', 'warstwy.mjs')).href) : null;
let efektywne, warstwy = null;
if (modulWarstw) {
  warstwy = modulWarstw.czytajWarstwy({ wersjaDir, profil: wpis.profile, projektDir, zadanie: zezwol });
  if (!warstwy.maProfil && wpis.profile) console.error(`launch: UWAGA: brak warstwy profilu policies/profil/${wpis.profile}.json w wersji ${wersja}`);
  for (const o of warstwy.ostrzezenia) console.error(`launch: OSTRZEZENIE: ${o}`);
  efektywne = warstwy.efektywne;
} else {
  if (zezwol.length) blad(`--zezwol wymaga orkiestratora >= 0.13.0 (projekt przypiety do ${wersja})`);
  efektywne = { permissions: { allow: polityka.permissions?.allow ?? [], deny: polityka.permissions?.deny ?? [] }, hooks: polityka.hooks ?? {} };
}

// E011 (ADR 0010): od 0.9.0 role, skille i hooki przychodza z pluginow zainstalowanych w projekcie (scripts/install.mjs).
// Launcher zostawia sobie to, czego plugin nie niesie: polityke uprawnien (--settings) i serwer MCP (--mcp-config + --strict-mcp-config,
// bo tryb scisly wylacza takze serwery z pluginow). Wersje < 0.9.0 dzialaja po staremu (--add-dir, --agents, hooki w polityce).
const plikKatalogu = path.join(wersjaDir, '.claude-plugin', 'marketplace.json');
const pluginowa = existsSync(plikKatalogu);
let wymaganePluginy = [];
if (pluginowa) {
  const PROFILE = { 'java-spring': 'asf-profil-java', angular: 'asf-profil-angular' };
  const katalogNazwa = JSON.parse(readFileSync(plikKatalogu, 'utf8')).name;
  wymaganePluginy = ['asf-core', PROFILE[wpis.profile]].filter(Boolean).map((n) => `${n}@${katalogNazwa}`);
  efektywne.hooks = {}; // hooki z pluginu asf-core (hooks/hooks.json), nie z polityki
  let wlaczone = {}; try { wlaczone = JSON.parse(readFileSync(path.join(projektDir, '.claude', 'settings.json'), 'utf8')).enabledPlugins ?? {}; } catch {}
  const brak = wymaganePluginy.filter((pl) => wlaczone[pl] !== true);
  if (brak.length) { const m = `projekt "${id}" nie ma zainstalowanych pluginow wersji ${wersja}: ${brak.join(', ')}. Uruchom: node scripts/install.mjs ${id} --wersja ${wersja}`; if (check) console.error('launch: UWAGA: ' + m); else blad(m); }
}

const runtime = path.resolve(root, '..', 'runtime', id);
mkdirSync(runtime, { recursive: true });
const plikEfektywny = path.join(runtime, 'settings.effective.json');
writeFileSync(plikEfektywny, JSON.stringify(efektywne, null, 2));
if (warstwy) writeFileSync(path.join(runtime, 'settings.warstwy.json'), JSON.stringify({ projekt: id, wersja, profil: wpis.profile, zadanie: zezwol, pochodzenie: warstwy.pochodzenie, ostrzezenia: warstwy.ostrzezenia }, null, 1));
if (zezwol.length) { try { mkdirSync(path.join(runtime, 'audyt'), { recursive: true }); appendFileSync(path.join(runtime, 'audyt', 'zezwolenia-zadan.jsonl'), JSON.stringify({ czas: new Date().toISOString(), projekt: id, wersja, zezwol, kto: process.env.USERNAME ?? process.env.USER ?? '?' }) + '\n'); } catch {} }

// --- subagenci orkiestratora (E005): .claude/agents/*.md przypietej wersji -> JSON dla --agents ---
export function czytajAgentow(dir) {
  const agenci = {};
  if (!existsSync(dir)) return agenci;
  for (const plik of readdirSync(dir).filter((f) => f.endsWith('.md'))) {
    const tresc = readFileSync(path.join(dir, plik), 'utf8').replace(/\r\n/g, '\n');
    const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(tresc);
    if (!m) continue;
    const pola = {};
    for (const linia of m[1].split('\n')) { const k = /^([\w-]+):\s*(.*)$/.exec(linia); if (k) pola[k[1]] = k[2].trim(); }
    if (!pola.name || !pola.description) continue;
    const def = { description: pola.description, prompt: m[2].trim() };
    if (pola.tools) def.tools = pola.tools.split(',').map((t) => t.trim()).filter(Boolean);
    if (pola.model && pola.model !== 'inherit') def.model = pola.model;
    if (pola.skills) def.skills = pola.skills.split(',').map((t) => t.trim()).filter(Boolean); // E007: preload pelnej tresci skilli roli
    agenci[pola.name] = def;
  }
  return agenci;
}
const agenci = pluginowa ? {} : czytajAgentow(path.join(wersjaDir, '.claude', 'agents')); // 0.9.0: role z pluginu profilu
const plikAgentow = path.join(runtime, 'agents.json');
writeFileSync(plikAgentow, JSON.stringify(agenci, null, 2));

const env = { ...process.env, ASF_PROJECT: id, ASF_PROFILE: wpis.profile ?? '', ASF_ORCHESTRATOR: wersjaDir, ASF_ORCHESTRATOR_VERSION: wersja, ASF_RUNTIME: runtime, ASF_REJESTR: path.join(root, 'registry', 'projects.yaml'), ...(zadanie ? { ASF_ZADANIE: zadanie, ASF_SESJA_RECZNA: '1' } : {}) }; // E028 (ADR 0028): znak sesji prowadzonej recznie dla zadania; sesje silnika go nie maja (hook dod-przed-koncem)
delete env.CLAUDECODE; delete env.CLAUDE_CODE_ENTRYPOINT;
// E009 (ADR 0008): --zespol = tor badawczy: Agent Teams (docs: eksperymentalne, CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS=1), wspolna lista zadan
// (docs tools-reference: narzedzia TaskCreate/TaskUpdate/TaskList/TaskGet sa domyslnie tylko na starszych modelach; na innych
// wlacza je CLAUDE_CODE_ENABLE_TODO_TOOLS=1), teammates na tanszym modelu (docs costs). W -p teammates nie startuja (docs agent-teams), wiec odmowa.
if (zespol) {
  if (claudeArgs.some((a) => a === '-p' || a === '--print')) blad('--zespol dziala tylko w sesji interaktywnej: w trybie -p Claude Code nie uruchamia teammates (docs: agent-teams). Tor produkcyjny to zwykly launch bez --zespol.');
  Object.assign(env, { ASF_ZESPOL: '1', CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS: '1', CLAUDE_CODE_ENABLE_TODO_TOOLS: '1', CLAUDE_CODE_SUBAGENT_MODEL: env.CLAUDE_CODE_SUBAGENT_MODEL ?? 'claude-sonnet-5-5' });
}

// E010 (ADR 0009): serwery MCP przypietej wersji (.mcp.json orkiestratora) ida do sesji projektu przez --mcp-config <wygenerowany plik>
// + --strict-mcp-config (docs: cli-reference; zakres project to .mcp.json PROJEKTU, nie orkiestratora, a w -p serwery uzytkownika/projektu
// ladowalyby sie bez pytania). ${ORCHESTRATOR}, ${ASF_RUNTIME}, ${ASF_PROJECT} podstawiane tutaj; "node" -> pelna sciezka biezacego Node
// (docs milcza o rozwiazywaniu node z PATH przez Claude Code na Windows).
const plikMcpWersji = path.join(wersjaDir, '.mcp.json');
let mcp = { mcpServers: {} };
if (existsSync(plikMcpWersji)) {
  try {
    const tresc = readFileSync(plikMcpWersji, 'utf8').split('${ORCHESTRATOR}').join(wersjaDir.replace(/\\/g, '/')).split('${ASF_RUNTIME}').join(runtime.replace(/\\/g, '/')).split('${ASF_PROJECT}').join(id).split('${ASF_REJESTR}').join(path.join(root, 'registry', 'projects.yaml').replace(/\\/g, '/')); // 0.8.1: zywy rejestr dla serwera MCP (kopia wersji ma zamrozony)
    mcp = JSON.parse(tresc);
    for (const s of Object.values(mcp.mcpServers ?? {})) if (s.command === 'node') s.command = process.execPath;
  } catch (e) { blad(`niepoprawny .mcp.json wersji ${wersja}: ${e.message}`); }
}
const serweryMcp = Object.keys(mcp.mcpServers ?? {});
const plikMcp = path.join(runtime, 'mcp.json');
writeFileSync(plikMcp, JSON.stringify(mcp, null, 2));

// komunikaty launchera na stderr, zeby stdout sesji (np. --output-format stream-json) pozostal czysty
console.error(`launch: projekt ${id} (${wpis.profile}) · ${projektDir}`);
console.error(`launch: MCP: ${serweryMcp.length ? serweryMcp.map((s) => `${s} (${mcp.mcpServers[s].type ?? 'stdio'}: ${[mcp.mcpServers[s].command, ...(mcp.mcpServers[s].args ?? [])].join(' ').replace(/\\/g, '/').slice(0, 120)})`).join(', ') : 'brak serwerow'} · --mcp-config ${plikMcp} --strict-mcp-config`);
console.error(`launch: orkiestrator ${wersja} · ${zrodlo}`);
console.error(`launch: polityka: allow ${efektywne.permissions.allow.length} · deny ${efektywne.permissions.deny.length} · hooki: ${Object.keys(efektywne.hooks).join(', ') || 'brak'} · plik: ${plikEfektywny}`);
if (warstwy) console.error(`launch: warstwy: fabryka ${warstwy.warstwy.fabryka.allow.length}+${warstwy.warstwy.fabryka.deny.length} · profil ${wpis.profile} ${warstwy.warstwy.profil.allow.length} · projekt ${warstwy.warstwy.projekt.allow.length}+${warstwy.warstwy.projekt.deny.length} (czyta Claude Code) · zadanie ${zezwol.length}${zezwol.length ? ': ' + zezwol.join(', ') : ''}`);
console.error(pluginowa ? `launch: pluginy: ${wymaganePluginy.join(', ')} · role, skille i hooki z pluginow (zakres project)` : `launch: subagenci: ${Object.keys(agenci).join(', ') || 'brak'}${Object.keys(agenci).length ? ' · plik: ' + plikAgentow : ''}`);
if (zespol) console.error(`launch: ZESPOL (tor badawczy, ADR 0008): Agent Teams + lista zadan wlaczone · teammates: ${env.CLAUDE_CODE_SUBAGENT_MODEL} · hooki zespolowe: ${['TaskCreated', 'TaskCompleted', 'TeammateIdle'].filter((z) => efektywne.hooks[z]).join(', ') || 'brak'} · zasady: policies/zespol.md`);
if (check) process.exit(0);

// E009: claude jako natywny plik .exe (claude install) uruchamiamy BEZ powloki: argumenty ida 1:1 (JSON, spacje, znaki > | &).
// Gdy claude to skrypt .cmd/.ps1 (instalacja npm), zostaje shell: true i wlasne cytowanie argumentow ze spacjami.
const gdzie = spawnSync(process.platform === 'win32' ? 'where.exe' : 'which', ['claude'], { encoding: 'utf8' }).stdout.split(/\r?\n/).map((l) => l.trim()).find(Boolean) ?? '';
const natywny = process.platform === 'win32' ? /\.exe$/i.test(gdzie) : Boolean(gdzie);
const cytuj = natywny ? (a) => a : (a) => (/[\s"]/.test(a) ? '"' + a.replace(/"/g, '\\"') + '"' : a);
// E009: --agents z pliku dziala tylko w -p (docs: headless); sesja interaktywna (zespol, Agent Teams) dostaje definicje inline jako JSON
const trybP = claudeArgs.some((a) => a === '-p' || a === '--print');
const agentsArg = trybP ? plikAgentow : JSON.stringify(agenci);
// E007 (ADR 0006): skille orkiestratora z przypietej wersji laduja sie w sesji projektu przez --add-dir (docs: skills), bez kopiowania
const skillsDir = path.join(wersjaDir, '.claude', 'skills');
const skille = pluginowa ? [] : existsSync(skillsDir) ? readdirSync(skillsDir).filter((d) => existsSync(path.join(skillsDir, d, 'SKILL.md'))) : [];
if (!pluginowa) console.error(`launch: skille: ${skille.join(', ') || 'brak'}${skille.length ? ' · --add-dir ' + wersjaDir : ''}`);
// --add-dir jest wieloargumentowy (zjada kolejne tokeny az do nastepnej opcji), wiec idzie PIERWSZY, przed --settings; prompt z claudeArgs zostaje promptem
// 0.9.2: pliki pluginow (skrypt skilla testy-java, checklista review-java) leza poza katalogiem projektu, a blokada odczytu poza katalogiem roboczym
// odcina od nich role (sprawdzone w przebiegu sklepu na 0.9.1). --add-dir na katalog plugins/ przypietej wersji daje odczyt, jak wczesniej --add-dir na cala wersje.
const katalogPluginow = path.join(wersjaDir, 'plugins');
if (pluginowa) console.error(`launch: odczyt plikow pluginow: --add-dir ${katalogPluginow}`);
const argumenty = [...(pluginowa ? ['--add-dir', cytuj(katalogPluginow)] : skille.length ? ['--add-dir', cytuj(wersjaDir)] : []), '--settings', cytuj(plikEfektywny), ...(Object.keys(agenci).length ? ['--agents', cytuj(agentsArg)] : []), '--mcp-config', cytuj(plikMcp), '--strict-mcp-config', ...claudeArgs.map(cytuj)];
// od 0.25.2: sciezka w katalogu domowym jest skracana do ~ (nazwa konta nie trafia na ekran ani do logow)
const bezDomu = (s) => (String(s).toLowerCase().startsWith(os.homedir().toLowerCase()) ? '~' + String(s).slice(os.homedir().length) : s);
console.error(`launch: claude: ${natywny ? bezDomu(gdzie) + ' (bez powloki)' : 'przez powloke'} · agenci: ${trybP ? 'z pliku (-p)' : 'inline JSON (sesja interaktywna)'}`);
const r = natywny
  ? spawnSync(gdzie, argumenty, { cwd: projektDir, env, stdio: 'inherit' })
  : spawnSync(['claude', ...argumenty].join(' '), { cwd: projektDir, env, stdio: 'inherit', shell: true });
process.exit(r.status ?? 1);
