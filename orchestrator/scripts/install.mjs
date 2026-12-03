// install.mjs - instaluje wersje orkiestratora w projekcie jako pluginy Claude Code (E011, ADR 0010).
// Uzycie:
//   node scripts/install.mjs <projekt> [--wersja X.Y.Z] [--check]
//   --wersja  wersja do zainstalowania (domyslnie biezaca z VERSION); musi miec tag vX.Y.Z i pluginy (od 0.9.0)
//   --check   pokaz, co zostaloby zrobione, niczego nie zmieniaj
// Co robi (docs: discover-plugins, plugin-marketplaces):
//   1. wyciaga wersje z tagu do ../runtime/orchestrator/<wersja>/ (ten sam mechanizm przypinania co launcher, ADR 0003)
//   2. dodaje te kopie jako katalog pluginow (marketplace) o nazwie asf-<wersja>: wersja jest w nazwie, wiec projekt wskazuje konkretne wydanie
//   3. w projekcie: claude plugin install asf-core@<katalog> i plugin profilu, zakres project (wpis enabledPlugins w .claude/settings.json projektu)
//   4. usuwa z projektu pluginy asf-* z innych katalogow (poprzednia wersja)
//   5. przypina projekt w registry/projects.yaml i wypisuje notatke migracji (co po spakowaniu nazywa sie inaczej)
// Kod wyjscia: 0 ok, 2 blad.
import { existsSync, readFileSync, writeFileSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const check = args.includes('--check');
const iw = args.indexOf('--wersja');
const id = args.find((a, i) => !a.startsWith('--') && (iw < 0 || i !== iw + 1));
const blad = (m) => { console.error(`install: ${m}`); process.exit(2); };
const info = (m) => console.log(`install: ${m}`);
if (!id) { console.log('Uzycie: node scripts/install.mjs <projekt> [--wersja X.Y.Z] [--check]'); process.exit(2); }

const PROFILE = { 'java-spring': 'asf-profil-java', angular: 'asf-profil-angular' };
const plikRejestru = path.join(root, 'registry', 'projects.yaml');
const rejestr = {}; { let b = null; for (const l of readFileSync(plikRejestru, 'utf8').split(/\r?\n/)) { const m2 = /^  ([\w-]+):\s*$/.exec(l), m4 = /^    ([\w_]+):\s*'?([^'#]+?)'?\s*(#.*)?$/.exec(l); if (m2) rejestr[b = m2[1]] = {}; else if (m4 && b) rejestr[b][m4[1]] = m4[2].trim(); } }
const wpis = rejestr[id];
if (!wpis) blad(`projekt "${id}" nie istnieje w registry/projects.yaml (dostepne: ${Object.keys(rejestr).join(', ')})`);
const projektDir = path.resolve(root, wpis.path ?? '');
if (!existsSync(projektDir)) blad(`sciezka projektu nie istnieje: ${projektDir}`);
const pluginProfilu = PROFILE[wpis.profile];
if (!pluginProfilu) blad(`profil "${wpis.profile}" nie ma pluginu (znane: ${Object.keys(PROFILE).join(', ')})`);

const wersja = iw >= 0 ? args[iw + 1] : readFileSync(path.join(root, 'VERSION'), 'utf8').trim();
if (!/^\d+\.\d+\.\d+$/.test(wersja ?? '')) blad(`wersja nie jest SemVer: "${wersja}"`);
const git = (...a) => spawnSync('git', a, { cwd: root, encoding: 'utf8' });
const tag = `v${wersja}`;
if (!git('tag', '-l', tag).stdout.trim()) blad(`tag ${tag} nie istnieje (wydaj: ASF_RELEASE=1 node scripts/release.mjs ...)`);
const wersjaDir = path.resolve(root, '..', 'runtime', 'orchestrator', wersja);
if (!existsSync(wersjaDir)) {
  if (check) info(`[check] wyciagnalbym ${tag} do ${wersjaDir}`);
  else { mkdirSync(path.dirname(wersjaDir), { recursive: true }); const r = git('worktree', 'add', '--detach', wersjaDir, tag); if (r.status !== 0) blad(`nie udalo sie wyciagnac ${tag}: ${(r.stderr || r.stdout).trim()}`); info(`wyciagnieto ${tag} do ${wersjaDir}`); }
}
const zrodlo = existsSync(wersjaDir) ? wersjaDir : root; // w --check przed wyciagnieciem czytamy biezacy checkout
const plikKatalogu = path.join(zrodlo, '.claude-plugin', 'marketplace.json');
if (!existsSync(plikKatalogu)) blad(`wersja ${wersja} nie ma katalogu pluginow (.claude-plugin/marketplace.json); pluginy sa od 0.9.0`);
const katalog = JSON.parse(readFileSync(plikKatalogu, 'utf8'));
const wymagane = ['asf-core', pluginProfilu].map((n) => `${n}@${katalog.name}`);
for (const n of ['asf-core', pluginProfilu]) { const pj = path.join(zrodlo, 'plugins', n, '.claude-plugin', 'plugin.json'); if (!existsSync(pj) || JSON.parse(readFileSync(pj, 'utf8')).version !== wersja) blad(`plugin ${n} w wersji ${wersja} nie istnieje albo ma inna wersje w manifescie`); }

// claude: natywny .exe bez powloki (jak w launcherze), inaczej przez powloke
const gdzie = spawnSync(process.platform === 'win32' ? 'where.exe' : 'which', ['claude'], { encoding: 'utf8' }).stdout.split(/\r?\n/).map((l) => l.trim()).find(Boolean) ?? '';
if (!gdzie) blad('nie znaleziono polecenia claude w PATH');
const natywny = process.platform === 'win32' ? /\.exe$/i.test(gdzie) : true;
const claude = (cwd, ...a) => { const r = natywny ? spawnSync(gdzie, a, { cwd, encoding: 'utf8' }) : spawnSync(['claude', ...a.map((x) => (/\s/.test(x) ? `"${x}"` : x))].join(' '), { cwd, encoding: 'utf8', shell: true }); return { status: r.status, out: `${r.stdout ?? ''}${r.stderr ?? ''}`.trim() }; };
const ostatnia = (s) => s.split(/\r?\n/).filter(Boolean).at(-1) ?? '';

const plikUst = path.join(projektDir, '.claude', 'settings.json');
const wlaczone = () => { try { return JSON.parse(readFileSync(plikUst, 'utf8')).enabledPlugins ?? {}; } catch { return {}; } };
const przed = wlaczone();
const stare = Object.keys(przed).filter((k) => /^asf-[\w-]+@asf-/.test(k) && !wymagane.includes(k));
const poprzednia = wpis.orchestrator_version ?? '?';

info(`projekt ${id} (${wpis.profile}) · ${projektDir}`);
info(`wersja ${poprzednia} -> ${wersja} · katalog pluginow ${katalog.name} · zrodlo ${wersjaDir}`);
info(`pluginy: ${wymagane.join(', ')}${stare.length ? ` · do usuniecia: ${stare.join(', ')}` : ''}`);
if (check) { info('[check] bez zmian'); process.exit(0); }

// 1. walidacja katalogu i pluginow (docs: claude plugin validate, --strict = ostrzezenia tez sa bledem)
for (const cel of [wersjaDir, ...['asf-core', pluginProfilu].map((n) => path.join(wersjaDir, 'plugins', n))]) { const r = claude(root, 'plugin', 'validate', cel, '--strict'); if (r.status !== 0) blad(`walidacja ${cel} nie przeszla:\n${r.out}`); }
info(`walidacja: katalog + ${wymagane.length} pluginy -> Validation passed (--strict)`);
// 2. katalog pluginow znany Claude Code (zakres uzytkownika): dodaj, jesli go nie ma
const lista = claude(root, 'plugin', 'marketplace', 'list');
if (!new RegExp(`\\b${katalog.name}\\b`).test(lista.out)) { const r = claude(root, 'plugin', 'marketplace', 'add', wersjaDir); if (r.status !== 0) blad(`marketplace add: ${r.out}`); info(`katalog: ${ostatnia(r.out)}`); } else info(`katalog ${katalog.name} juz znany`);
// 3. poprzednie pluginy asf-* z innych katalogow: usun z projektu
for (const k of stare) { const r = claude(projektDir, 'plugin', 'uninstall', k, '--scope', 'project'); info(`usun ${k}: ${ostatnia(r.out)}`); }
// 4. instalacja w zakresie projektu (wpis enabledPlugins w .claude/settings.json projektu)
for (const pl of wymagane) { if (przed[pl] === true) { info(`${pl} juz zainstalowany`); continue; } const r = claude(projektDir, 'plugin', 'install', pl, '--scope', 'project'); if (r.status !== 0) blad(`install ${pl}: ${r.out}`); info(ostatnia(r.out)); }
const po = wlaczone(); const brak = wymagane.filter((k) => po[k] !== true);
if (brak.length) blad(`po instalacji brakuje wpisow enabledPlugins: ${brak.join(', ')}`);
// 5. rejestr: przypnij projekt do zainstalowanej wersji
if (poprzednia !== wersja) {
  const linie = readFileSync(plikRejestru, 'utf8').split('\n'); let wProjekcie = false;
  let maPrev = false;
  for (let i = 0; i < linie.length; i++) { if (/^  [\w-]+:\s*$/.test(linie[i])) wProjekcie = linie[i].trim() === `${id}:`; else if (wProjekcie && /^\s+previous_version:/.test(linie[i])) { linie[i] = linie[i].replace(/previous_version:.*/, `previous_version: '${poprzednia}'`); maPrev = true; } }
  wProjekcie = false;
  for (let i = 0; i < linie.length; i++) { if (/^  [\w-]+:\s*$/.test(linie[i])) wProjekcie = linie[i].trim() === `${id}:`; else if (wProjekcie && /^\s+orchestrator_version:/.test(linie[i])) { linie[i] = linie[i].replace(/orchestrator_version:.*/, `orchestrator_version: '${wersja}'`); if (!maPrev && /^\d+\.\d+\.\d+$/.test(poprzednia)) { linie.splice(i + 1, 0, `    previous_version: '${poprzednia}'`); maPrev = true; } wProjekcie = false; } } // E016 (ADR 0015): previous_version dla rollback
  writeFileSync(plikRejestru, linie.join('\n')); info(`rejestr: ${id} przypiety do ${wersja} (bylo ${poprzednia}; previous_version zapamietane dla asf rollback)`);
}
// 6. migracja: przy przejsciu z wersji bez pluginow nazwy rol i skilli dostaja przedrostek pluginu
const [maj, min] = poprzednia.split('.').map(Number);
if (Number.isFinite(maj) && (maj === 0 && min < 9)) {
  const wzor = /Skill\(testy-java\)|subagent_type:\s*(developer|tester|reviewer|analityk)\b|\/(testy-java|java-spring|review-java)\b/;
  const pliki = []; const skan = (d) => { if (!existsSync(d)) return; for (const e of readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) { if (!['node_modules', 'target', '.git'].includes(e.name)) skan(f); } else if (/\.(md|json|ya?ml)$/.test(e.name) && statSync(f).size < 200_000 && wzor.test(readFileSync(f, 'utf8'))) pliki.push(path.relative(projektDir, f)); } };
  skan(path.join(projektDir, '.claude')); if (existsSync(path.join(projektDir, 'CLAUDE.md')) && wzor.test(readFileSync(path.join(projektDir, 'CLAUDE.md'), 'utf8'))) pliki.push('CLAUDE.md');
  info(`MIGRACJA ${poprzednia} -> ${wersja}: role i skille maja teraz przedrostek pluginu:`);
  info(`  rola   developer     -> ${pluginProfilu}:developer (tak samo analityk, tester, reviewer)`);
  info(`  skill  /testy-java   -> /${pluginProfilu}:testy-java (tak samo java-spring, review-java)`);
  info('  serwer MCP: bez zmian (mcp__orkiestrator__*), zostaje w launcherze, bo --strict-mcp-config wylacza serwery z pluginow');
  info(`  stare nazwy w plikach projektu: ${pliki.length ? pliki.join(', ') + ' (popraw recznie)' : '0 miejsc'}`);
}
info(`GOTOWE: ${id} na ${wersja} · enabledPlugins: ${wymagane.join(', ')} · uruchom: node scripts/launch.mjs ${id}`);
