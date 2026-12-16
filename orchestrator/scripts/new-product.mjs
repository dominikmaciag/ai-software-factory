// new-product.mjs - szablon produktu: backend Java/Spring Boot + frontend Angular pod jednym orkiestratorem (ADR 0019).
// Uzycie:
//   node scripts/new-product.mjs <nazwa> [--katalog ../projects] [--jira-backend KLUCZ] [--jira-frontend KLUCZ] [--angular 19] [--check] [--bez-testow]
//   <nazwa>         nazwa produktu (male litery, cyfry, myslniki); powstaja repozytoria <nazwa>-backend i <nazwa>-frontend
//   --katalog       katalog nadrzedny nowych repozytoriow (domyslnie ../projects, wzgledem orkiestratora)
//   --jira-*        klucz zgloszen (domyslnie NAZWA bez myslnikow, do 9 znakow, + B albo F; klucz Jira nie ma myslnikow)
//   --angular       wersja Angular CLI dla ng new (domyslnie 19: ostatnia zgodna z Node 20.12; Angular 20+ wymaga Node 20.19+/22.12+)
//   --check         tylko walidacja i plan: niczego nie zmienia
//   --bez-testow    proba startowa bootstrapu bez testow projektow
// Piec krokow w stalej kolejnosci: 1. walidacja (bez zmian), 2. backend ze szkieletu templates/produkt/backend (git init + commit),
// 3. frontend: ng new + config karma + karma-junit-reporter + angular-eslint + CLAUDE.md (commit), 4. scripts/bootstrap.mjs dla kazdego
// repozytorium (szablon, rejestracja, instalacja, proba startowa; ta sama logika co dla jednego projektu, bez powielania), 5. podsumowanie.
// Kod wyjscia: 0 ok, 2 odmowa albo nieudany krok.
import { existsSync, readFileSync, writeFileSync, mkdirSync, readdirSync, appendFileSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { czytajRejestr, sprawdzRejestr } from '../.claude/hooks/routing.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const OPCJE = ['--katalog', '--jira-backend', '--jira-frontend', '--angular'];
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const check = args.includes('--check');
const bezTestow = args.includes('--bez-testow');
const nazwa = args.find((a, i) => !a.startsWith('--') && !OPCJE.includes(args[i - 1]));
const info = (m) => console.log(`new-product: ${m}`);
if (!nazwa) {
  console.log('Uzycie: node scripts/new-product.mjs <nazwa> [--katalog ../projects] [--jira-backend KLUCZ] [--jira-frontend KLUCZ] [--angular 19] [--check] [--bez-testow]\n  np. node scripts/new-product.mjs firstmate   -> ../projects/firstmate-backend (java-spring) + ../projects/firstmate-frontend (angular)');
  process.exit(2);
}

const ANGULAR_CLI = opt('--angular', '19');
const SZABLON = path.join(root, 'templates', 'produkt');
const baza = path.resolve(root, opt('--katalog', '../projects'));
const czesci = {
  backend: { dir: path.join(baza, `${nazwa}-backend`), profil: 'java-spring', jira: opt('--jira-backend'), litera: 'B' },
  frontend: { dir: path.join(baza, `${nazwa}-frontend`), profil: 'angular', jira: opt('--jira-frontend'), litera: 'F' },
};
const klucz = (lit) => nazwa.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 9) + lit;
for (const c of Object.values(czesci)) { c.jira ??= klucz(c.litera); c.nazwa = path.basename(c.dir); c.gitlab = `${nazwa}/${c.nazwa}`; }
const pakiet = nazwa.replace(/[^a-z0-9]/g, '');
const klasa = nazwa.split(/[^a-z0-9]+/).filter(Boolean).map((s) => s[0].toUpperCase() + s.slice(1)).join('');
const wersja = readFileSync(path.join(root, 'VERSION'), 'utf8').trim();
const pola = (tekst, c) => tekst.replaceAll('{{NAZWA}}', c.nazwa).replaceAll('{{PRODUKT}}', nazwa).replaceAll('{{PAKIET}}', pakiet).replaceAll('{{KLASA}}', klasa).replaceAll('{{PARA}}', c === czesci.backend ? czesci.frontend.nazwa : czesci.backend.nazwa);
// polecenia .cmd (npx, npm) ida przez powloke z pelna sciezka: NoDefaultCurrentDirectoryInExePath=1 na Windows (jak mvnw w bootstrap 0.11.1)
const gdzie = (cmd) => { const r = spawnSync(process.platform === 'win32' ? 'where.exe' : 'which', [cmd], { encoding: 'utf8' }); return (r.stdout ?? '').split(/\r?\n/).map((l) => l.trim()).find((l) => process.platform !== 'win32' || /\.cmd$/i.test(l)) ?? null; };
const NPX = gdzie('npx'), NPM = gdzie('npm');
const uruchom = (cmd, a, cwd, { cicho = false, timeout = 900_000 } = {}) => {
  const t0 = Date.now(); const env = { ...process.env, CI: 'true', NO_COLOR: '1', NG_CLI_ANALYTICS: 'false' };
  const r = /\.cmd$/i.test(cmd) ? spawnSync(`"${cmd}"`, a, { cwd, encoding: 'utf8', shell: true, windowsHide: true, timeout, env }) : spawnSync(cmd, a, { cwd, encoding: 'utf8', windowsHide: true, timeout, env });
  const out = `${r.stdout ?? ''}${r.stderr ?? ''}${r.error ? r.error.message : ''}`.replace(/\x1b\[[0-9;]*[A-Za-z]/g, '');
  if (!cicho) info(`  ${path.basename(cmd)} ${a.join(' ').slice(0, 90)} -> exit ${r.status ?? -1} (${Math.round((Date.now() - t0) / 1000)} s)`);
  return { status: r.status ?? -1, out };
};
const git = (cwd, ...a) => spawnSync('git', a, { cwd, encoding: 'utf8' });
const kroki = [];
const krok = (nr, co, status, opis) => { kroki.push({ nr, krok: co, status, opis }); info(`${status.padEnd(4)} ${nr}. ${co}: ${opis}`); };
const ostatnia = (s) => s.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).at(-1) ?? '';

// ---------- 1. walidacja: zadnej zmiany na dysku ----------
const bledy = [];
if (!/^[a-z][a-z0-9-]{1,30}$/.test(nazwa)) bledy.push(`nazwa "${nazwa}" ma zly format (male litery, cyfry, myslniki; 2-31 znakow)`);
if (!existsSync(baza)) bledy.push(`katalog nadrzedny nie istnieje: ${baza}`);
for (const c of Object.values(czesci)) if (existsSync(c.dir)) bledy.push(`katalog juz istnieje: ${c.dir} (szablon tworzy nowe repozytoria; istniejace podlaczasz przez asf init)`);
const rejestr = czytajRejestr(path.join(root, 'registry', 'projects.yaml'));
for (const c of Object.values(czesci)) if (rejestr[c.nazwa]) bledy.push(`projekt "${c.nazwa}" juz jest w rejestrze`);
const proba = { ...rejestr }; for (const c of Object.values(czesci)) proba[c.nazwa] = { path: path.relative(root, c.dir).replace(/\\/g, '/'), jira: c.jira, gitlab: c.gitlab, profile: c.profil, orchestrator_version: wersja };
for (const b of sprawdzRejestr(proba, { root })) bledy.push(b);
if (!/^\d+\.\d+\.\d+$/.test(wersja)) bledy.push(`VERSION nie jest SemVer: "${wersja}"`);
else if (!git(root, 'tag', '-l', `v${wersja}`).stdout.trim()) bledy.push(`biezaca wersja ${wersja} nie ma tagu v${wersja}: najpierw wydanie (release.mjs)`);
for (const f of ['README.md', 'backend/pom.xml', 'backend/mvnw.cmd', 'backend/mvnw', 'backend/.mvn/wrapper/maven-wrapper.properties', 'backend/CLAUDE.md', 'backend/src/main/java/Application.java', 'backend/src/test/java/ArchitekturaTest.java', 'backend/src/test/java/ApplicationTest.java', 'frontend/karma.conf.js', 'frontend/CLAUDE.md']) if (!existsSync(path.join(SZABLON, f))) bledy.push(`brak pliku szablonu templates/produkt/${f}`);
if (!NPX || !NPM) bledy.push('brak npx/npm w PATH (Node.js z npm)');
if (spawnSync('java', ['-version'], { encoding: 'utf8' }).status !== 0) bledy.push('brak java w PATH (JDK 21+)');
const chrome = process.platform === 'win32' ? ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', process.env.CHROME_BIN].filter(Boolean).find((p) => existsSync(p)) : (process.env.CHROME_BIN ?? 'chrome');
info(`produkt ${nazwa} · katalog ${baza}`);
for (const [k, c] of Object.entries(czesci)) info(`${k.padEnd(8)} ${c.nazwa} · profil ${c.profil} · jira ${c.jira} · gitlab ${c.gitlab}`);
info(`orkiestrator ${wersja} · Angular CLI ${ANGULAR_CLI} · pakiet pl.asf.${pakiet} · klasa ${klasa}Application${chrome ? '' : ' · UWAGA: nie znaleziono Chrome (Karma ChromeHeadless; ustaw CHROME_BIN)'}`);
if (bledy.length) { for (const b of bledy) console.error(`new-product: ODMOWA: ${b}`); console.error(`new-product: ${bledy.length} ${bledy.length === 1 ? 'powod' : 'powody'} odmowy. Niczego nie zmieniono.`); process.exit(2); }
krok(1, 'walidacja', 'PASS', `katalogi wolne, nazwy i klucze ${czesci.backend.jira}/${czesci.frontend.jira} unikalne w rejestrze, tag v${wersja}, szablon kompletny, npx/java w PATH`);
if (check) {
  info(`[check] 2. backend: ${czesci.backend.dir} ze szkieletu templates/produkt/backend (pom, wrapper, ${klasa}Application, ArchitekturaTest, ApplicationTest, CLAUDE.md), git init + commit`);
  info(`[check] 3. frontend: npx -p @angular/cli@${ANGULAR_CLI} ng new ${czesci.frontend.nazwa} --defaults --style=css --ssr=false; ng generate config karma; npm i -D karma-junit-reporter; karma.conf.js z szablonu; ng add angular-eslint@${ANGULAR_CLI}; CLAUDE.md; commit`);
  info(`[check] 4. bootstrap x2: ${czesci.backend.nazwa} (java-spring, ${czesci.backend.jira}) i ${czesci.frontend.nazwa} (angular, ${czesci.frontend.jira})${bezTestow ? ' --bez-testow' : ' z testami'}`);
  info('[check] bez zmian'); process.exit(0);
}

const zakoncz = () => {
  const dobrze = kroki.every((k) => k.status === 'PASS');
  const raportDir = path.resolve(root, '..', 'runtime', nazwa); mkdirSync(raportDir, { recursive: true });
  writeFileSync(path.join(raportDir, 'new-product.json'), JSON.stringify({ produkt: nazwa, czesci: Object.fromEntries(Object.entries(czesci).map(([k, c]) => [k, { projekt: c.nazwa, katalog: c.dir.replace(/\\/g, '/'), profil: c.profil, jira: c.jira, gitlab: c.gitlab }])), wersja, angular_cli: ANGULAR_CLI, czas: new Date().toISOString(), wynik: dobrze ? 'PASS' : 'FAIL', kroki }, null, 1) + '\n');
  info(`raport: ../runtime/${nazwa}/new-product.json`);
  if (dobrze) { info(`GOTOWE: produkt ${nazwa} = ${czesci.backend.nazwa} + ${czesci.frontend.nazwa} · rejestr dopisany (commit w orkiestratorze robi czlowiek)`); info(`dalej: node scripts/asf.mjs status ${czesci.backend.nazwa} · asf gates ${czesci.backend.nazwa} · asf gates ${czesci.frontend.nazwa} · pierwsze zadania: ${czesci.backend.jira}-1, ${czesci.frontend.jira}-1`); }
  else info('NIEUDANE: popraw przyczyne; gotowe repozytoria podlaczysz ponownie przez node scripts/asf.mjs init <katalog> --profil ... (bootstrap nie powtarza wykonanych krokow)');
  process.exit(dobrze ? 0 : 2);
};
const kopiujSzablon = (zrodlo, cel, c, mapa = {}) => { const lista = []; const idz = (d) => { for (const e of readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) idz(f); else { const rel = path.relative(zrodlo, f).replace(/\\/g, '/'); const docelowy = path.join(cel, mapa[rel] ?? rel); mkdirSync(path.dirname(docelowy), { recursive: true }); const bin = /\.(png|jar|ico)$/.test(e.name); writeFileSync(docelowy, bin ? readFileSync(f) : pola(readFileSync(f, 'utf8'), c)); lista.push(mapa[rel] ?? rel); } } }; idz(zrodlo); return lista; };

// ---------- 2. backend ze szkieletu ----------
{
  const c = czesci.backend; const pak = `pl/asf/${pakiet}`;
  const pliki = kopiujSzablon(path.join(SZABLON, 'backend'), c.dir, c, { 'src/main/java/Application.java': `src/main/java/${pak}/${klasa}Application.java`, 'src/test/java/ApplicationTest.java': `src/test/java/${pak}/${klasa}ApplicationTest.java`, 'src/test/java/ArchitekturaTest.java': `src/test/java/${pak}/ArchitekturaTest.java` });
  mkdirSync(path.join(c.dir, 'src', 'main', 'resources'), { recursive: true }); writeFileSync(path.join(c.dir, 'src', 'main', 'resources', 'application.properties'), `spring.application.name=${c.nazwa}\n`);
  let ok = git(c.dir, 'init', '-q').status === 0; if (ok) ok = git(c.dir, 'add', '-A').status === 0; if (ok) git(c.dir, 'update-index', '--chmod=+x', 'mvnw'); if (ok) ok = git(c.dir, 'commit', '-q', '-m', `szkielet backendu ${nazwa} (asf new-product, orkiestrator ${wersja})`).status === 0;
  krok(2, 'backend', ok ? 'PASS' : 'FAIL', ok ? `${c.dir} · ${pliki.length + 1} plikow ze szkieletu · repozytorium Git z pierwszym commitem` : 'git init/commit nie przeszedl');
  if (!ok) { krok(3, 'frontend', 'FAIL', 'pominiety'); krok(4, 'bootstrap', 'FAIL', 'pominiety'); zakoncz(); }
}

// ---------- 3. frontend: ng new + Karma JUnit + ESLint ----------
{
  const c = czesci.frontend; const log = [];
  const krokNg = (opis, cmd, a, cwd) => { const r = uruchom(cmd, a, cwd); log.push(`${opis}: exit ${r.status}`); if (r.status !== 0) { info(`  BLAD ${opis}: ${ostatnia(r.out).slice(0, 300)}`); return false; } return true; };
  let ok = krokNg('ng new', NPX, ['--yes', '-p', `@angular/cli@${ANGULAR_CLI}`, 'ng', 'new', c.nazwa, '--defaults', '--style=css', '--ssr=false', '--skip-install=false'], baza);
  ok = ok && existsSync(path.join(c.dir, 'angular.json'));
  ok = ok && krokNg('ng generate config karma', NPX, ['ng', 'generate', 'config', 'karma'], c.dir);
  ok = ok && krokNg('npm i -D karma-junit-reporter', NPM, ['install', '--save-dev', 'karma-junit-reporter'], c.dir);
  if (ok) { writeFileSync(path.join(c.dir, 'karma.conf.js'), pola(readFileSync(path.join(SZABLON, 'frontend', 'karma.conf.js'), 'utf8'), c)); appendFileSync(path.join(c.dir, '.gitignore'), '\n# raport JUnit dla skilla testy-angular i bramki testy (orkiestrator)\n/reports\n'); }
  ok = ok && krokNg(`ng add angular-eslint@${ANGULAR_CLI}`, NPX, ['ng', 'add', `angular-eslint@${ANGULAR_CLI}`, '--skip-confirmation'], c.dir);
  ok = ok && existsSync(path.join(c.dir, 'eslint.config.js'));
  if (ok) { writeFileSync(path.join(c.dir, 'CLAUDE.md'), pola(readFileSync(path.join(SZABLON, 'frontend', 'CLAUDE.md'), 'utf8'), c)); const s = path.join(c.dir, '.claude'); mkdirSync(s, { recursive: true }); writeFileSync(path.join(s, 'settings.json'), readFileSync(path.join(SZABLON, 'frontend', '.claude', 'settings.json'), 'utf8')); }
  if (ok) { ok = git(c.dir, 'add', '-A').status === 0 && git(c.dir, 'commit', '-q', '-m', `szkielet frontendu ${nazwa} (asf new-product, orkiestrator ${wersja}): Karma JUnit, angular-eslint, CLAUDE.md`).status === 0; }
  krok(3, 'frontend', ok ? 'PASS' : 'FAIL', ok ? `${c.dir} · Angular CLI ${ANGULAR_CLI} · karma.conf.js (ChromeHeadless, JUnit -> reports/junit) · angular-eslint · commit` : log.join(' · '));
  if (!ok) { krok(4, 'bootstrap', 'FAIL', 'pominiety'); zakoncz(); }
}

// ---------- 4. bootstrap x2 (ta sama logika co dla jednego projektu) ----------
{
  const wyniki = [];
  for (const c of Object.values(czesci)) {
    const a = [path.join(root, 'scripts', 'bootstrap.mjs'), path.relative(root, c.dir), '--profil', c.profil, '--jira', c.jira, '--gitlab', c.gitlab, ...(bezTestow ? ['--bez-testow'] : [])];
    const r = spawnSync(process.execPath, a, { cwd: root, encoding: 'utf8', timeout: 900_000 });
    const out = `${r.stdout ?? ''}${r.stderr ?? ''}`; for (const l of out.split(/\r?\n/).filter((l) => /^bootstrap: (PASS|FAIL|ODMOWA|GOTOWE|NIEUDANE)/.test(l))) info(`  ${l}`);
    // zmiany bootstrapu w projekcie (.claude/settings.json z enabledPlugins) wchodza do repozytorium produktu; wpis w rejestrze orkiestratora commituje czlowiek (ADR 0012)
    if (r.status === 0 && git(c.dir, 'status', '--porcelain').stdout.trim()) { git(c.dir, 'add', '-A'); git(c.dir, 'commit', '-q', '-m', `podlaczenie do fabryki: asf-core + ${c.profil === 'angular' ? 'asf-profil-angular' : 'asf-profil-java'} ${wersja}`); }
    wyniki.push({ projekt: c.nazwa, status: r.status === 0 ? 'PASS' : 'FAIL' });
  }
  const zle = wyniki.filter((w) => w.status !== 'PASS');
  krok(4, 'bootstrap', zle.length ? 'FAIL' : 'PASS', wyniki.map((w) => `${w.projekt} ${w.status}`).join(' · ') + (zle.length ? ' (szczegoly: ../runtime/<projekt>/bootstrap.json)' : ''));
}
zakoncz();
