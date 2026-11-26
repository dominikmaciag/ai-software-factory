// doctor.mjs - walidacja konfiguracji repozytorium orkiestratora (E002: wersja minimalna, rozbudowa w E063).
// Uzycie: node scripts/doctor.mjs [--kontekst]
//   bez flag     pelny raport, exit 1 gdy sa blokery
//   --kontekst   jedna linia dla hooka SessionStart (trafia do kontekstu sesji), zawsze exit 0
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const kontekst = process.argv.includes('--kontekst');
const wyniki = []; // { nazwa, status: 'PASS'|'WARN'|'FAIL', info }
const ok = (nazwa, info = '') => wyniki.push({ nazwa, status: 'PASS', info });
const warn = (nazwa, info) => wyniki.push({ nazwa, status: 'WARN', info });
const fail = (nazwa, info) => wyniki.push({ nazwa, status: 'FAIL', info });
const p = (...s) => path.join(root, ...s);
const czytaj = (f) => readFileSync(p(f), 'utf8');

// 1. VERSION: SemVer
if (!existsSync(p('VERSION'))) fail('VERSION', 'brak pliku');
else {
  const v = czytaj('VERSION').trim();
  /^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(v) ? ok('VERSION', v) : fail('VERSION', `nie jest SemVer: "${v}"`);
}

// 2. CLAUDE.md: istnieje, <= 200 linii, importy @plik wskazuja na istniejace pliki
if (!existsSync(p('CLAUDE.md'))) fail('CLAUDE.md', 'brak pliku');
else {
  const tresc = czytaj('CLAUDE.md');
  const linie = tresc.split('\n').length;
  linie <= 200 ? ok('CLAUDE.md', `${linie} linii`) : warn('CLAUDE.md', `${linie} linii (zalecane <= 200)`);
  const importy = [...tresc.matchAll(/^@([^\s`]+)/gm)].map((m) => m[1]);
  for (const imp of importy) if (!existsSync(p(imp))) fail('CLAUDE.md import', `@${imp} nie istnieje`);
}

// 3. settings.json: poprawny JSON, hooki wskazuja na istniejace skrypty, ktore przechodza node --check
let settings = null;
try {
  settings = JSON.parse(czytaj('.claude/settings.json'));
  ok('.claude/settings.json', 'poprawny JSON');
} catch (e) {
  fail('.claude/settings.json', `niepoprawny JSON: ${e.message.split('\n')[0]}`);
}
if (settings?.hooks) {
  for (const [zdarzenie, grupy] of Object.entries(settings.hooks)) {
    for (const grupa of grupy) for (const h of grupa.hooks ?? []) {
      if (h.type !== 'command') continue;
      const m = /node\s+"?([^\s"]+\.mjs)"?/.exec(h.command ?? '');
      if (!m) { warn(`hook ${zdarzenie}`, `polecenie bez skryptu .mjs: ${h.command}`); continue; }
      const skrypt = m[1].replace(/^\$CLAUDE_PROJECT_DIR\//, '');
      if (m[1].includes('$CLAUDE_PROJECT_DIR')) warn(`hook ${zdarzenie}`, '$CLAUDE_PROJECT_DIR nie jest rozwijany na Windows; uzyj sciezki wzglednej');
      if (!existsSync(p(skrypt))) { fail(`hook ${zdarzenie}`, `brak skryptu ${skrypt}`); continue; }
      const r = spawnSync(process.execPath, ['--check', p(skrypt)], { encoding: 'utf8' });
      r.status === 0 ? ok(`hook ${zdarzenie}`, skrypt) : fail(`hook ${zdarzenie}`, `${skrypt}: blad skladni -> hook zakonczy sie exit 1 i NIE zablokuje`);
    }
  }
}

// 4. rules/*.md: frontmatter paths (jesli jest) to lista stringow
const rulesDir = p('.claude', 'rules');
if (existsSync(rulesDir)) {
  for (const f of readdirSync(rulesDir).filter((x) => x.endsWith('.md'))) {
    const tresc = czytaj(`.claude/rules/${f}`);
    const fm = /^---\n([\s\S]*?)\n---/.exec(tresc);
    if (!fm) { ok(`rule ${f}`, 'zawsze ladowana'); continue; }
    const paths = [...fm[1].matchAll(/^\s*-\s*"?([^"\n]+)"?\s*$/gm)].map((m) => m[1].trim());
    if (!/^paths:/m.test(fm[1])) warn(`rule ${f}`, 'frontmatter bez paths');
    else if (!paths.length) fail(`rule ${f}`, 'paths jest puste');
    else ok(`rule ${f}`, `paths: ${paths.join(', ')}`);
  }
} else warn('.claude/rules', 'brak katalogu');

// 5. .mcp.json: poprawny JSON z mcpServers
if (existsSync(p('.mcp.json'))) {
  try { const j = JSON.parse(czytaj('.mcp.json')); j.mcpServers ? ok('.mcp.json', `${Object.keys(j.mcpServers).length} serwerow`) : fail('.mcp.json', 'brak klucza mcpServers'); }
  catch (e) { fail('.mcp.json', `niepoprawny JSON: ${e.message.split('\n')[0]}`); }
}

// 6. settings.local.json nie trafia do Git
if (existsSync(p('.gitignore'))) {
  /settings\.local\.json/.test(czytaj('.gitignore')) ? ok('.gitignore', 'settings.local.json ignorowany') : fail('.gitignore', 'brak wpisu .claude/settings.local.json');
} else fail('.gitignore', 'brak pliku');

// 7. katalogi zadeklarowane w CLAUDE.md istnieja
for (const d of ['.claude/hooks', '.claude/rules', 'scripts', 'registry', 'docs/decisions']) {
  existsSync(p(d)) && statSync(p(d)).isDirectory() ? ok(`katalog ${d}`) : fail(`katalog ${d}`, 'brak');
}

const fails = wyniki.filter((w) => w.status === 'FAIL');
const warns = wyniki.filter((w) => w.status === 'WARN');
if (kontekst) {
  console.log(`[doctor] konfiguracja orkiestratora: ${fails.length ? 'BLOKERY ' + fails.length : 'OK'}, ostrzezenia ${warns.length}` + (fails.length ? ' -> ' + fails.map((f) => f.nazwa + ': ' + f.info).join('; ') : ''));
  process.exit(0);
}
for (const w of wyniki) console.log(`${w.status.padEnd(4)} ${w.nazwa}${w.info ? '  ' + w.info : ''}`);
console.log(`\nPASS ${wyniki.length - fails.length - warns.length} · WARN ${warns.length} · FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
