// release.mjs - wydanie nowej wersji orkiestratora (E004): SemVer w VERSION, wpis w CHANGELOG.md, commit i tag vX.Y.Z.
// Uzycie: ASF_RELEASE=1 node scripts/release.mjs <major|minor|patch> [-- opis zmian]
// Dlaczego osobny skrypt: VERSION i CHANGELOG.md chroni hook chron-wersje (E002); wydanie to osobne, swiadome zadanie,
// nie efekt uboczny edycji w zwyklej sesji. Kod wyjscia: 0 ok, 2 blad (brak ASF_RELEASE, brudne drzewo, zly argument).
import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const blad = (msg) => { console.error(`release: ${msg}`); process.exit(2); };
const git = (...a) => { const r = spawnSync('git', a, { cwd: root, encoding: 'utf8' }); if (r.status !== 0) blad(`git ${a.join(' ')}: ${(r.stderr || r.stdout).trim()}`); return r.stdout.trim(); };

const args = process.argv.slice(2);
const sep = args.indexOf('--');
const poziom = (sep >= 0 ? args.slice(0, sep) : args)[0];
const opis = sep >= 0 ? args.slice(sep + 1).join(' ') : '';
if (process.env.ASF_RELEASE !== '1') blad('wydanie wykonuje sie tylko w zadaniu wydania: ustaw ASF_RELEASE=1 (hook chron-wersje chroni VERSION i CHANGELOG.md)');
if (!['major', 'minor', 'patch'].includes(poziom)) blad('podaj poziom: major | minor | patch');
if (git('status', '--porcelain')) blad('drzewo robocze nie jest czyste: najpierw commit lub stash zmian');

const biezaca = readFileSync(path.join(root, 'VERSION'), 'utf8').trim();
const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(biezaca);
if (!m) blad(`VERSION nie jest SemVer: "${biezaca}"`);
let [maj, min, pat] = m.slice(1).map(Number);
if (poziom === 'major') { maj++; min = 0; pat = 0; } else if (poziom === 'minor') { min++; pat = 0; } else pat++;
const nowa = `${maj}.${min}.${pat}`;
const tag = `v${nowa}`;
if (git('tag', '-l', tag)) blad(`tag ${tag} juz istnieje`);

const data = new Date().toISOString().slice(0, 10);
writeFileSync(path.join(root, 'VERSION'), nowa + '\n');
const plikCl = path.join(root, 'CHANGELOG.md');
const cl = readFileSync(plikCl, 'utf8');
const sekcja = `## [${nowa}] - ${data}\n- ${opis || `wydanie ${poziom}`}\n\n`;
writeFileSync(plikCl, cl.includes('# Changelog') ? cl.replace(/# Changelog\s*\n/, (h) => h + '\n' + sekcja) : `# Changelog\n\n${sekcja}${cl}`);
// E011 (ADR 0010): pluginy niosa numer wersji, wiec pakujemy je po podbiciu VERSION i dokladamy do commita wydania
{ const r = spawnSync(process.execPath, [path.join(root, 'scripts', 'pack.mjs')], { cwd: root, encoding: 'utf8' }); if (r.status !== 0) blad(`pack: ${(r.stderr || r.stdout).trim()}`); console.log(r.stdout.trim()); }
git('add', '-A', 'VERSION', 'CHANGELOG.md', 'plugins', '.claude-plugin');
git('commit', '-q', '-m', `release: ${tag}${opis ? ' - ' + opis : ''}`);
git('tag', '-a', tag, '-m', `orkiestrator ${nowa}${opis ? ': ' + opis : ''}`);
const sha = git('rev-parse', '--short', 'HEAD');
console.log(`release: ${biezaca} -> ${nowa} (${poziom}) · tag ${tag} · commit ${sha}`);
console.log(`release: projekty przypinasz w registry/projects.yaml (orchestrator_version: '${nowa}'); launcher uruchomi te wersje z tagu`);
