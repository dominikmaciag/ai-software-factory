// bootstrap.mjs - podlaczenie nowego repozytorium do fabryki jednym poleceniem (E013, ADR 0012).
// Uzycie:
//   node scripts/bootstrap.mjs <katalog> --profil <profil> --jira <KLUCZ> --gitlab <grupa/repo> [--nazwa <nazwa>] [--check] [--bez-testow]
//   <katalog>     katalog nowego repozytorium (musi istniec i byc repozytorium Git)
//   --nazwa       nazwa projektu w rejestrze (domyslnie nazwa katalogu)
//   --check       tylko walidacja i plan: niczego nie zmienia
//   --bez-testow  proba startowa bez uruchamiania testow projektu
// Piec krokow w stalej kolejnosci:
//   1. walidacja wejscia (bez zadnej zmiany; blad = odmowa, kod 2)
//   2. szablon: CLAUDE.md z templates/<profil>/ (istniejacego pliku nie nadpisuje)
//   3. rejestracja: wpis w registry/projects.yaml
//   4. instalacja: pluginy rdzenia i profilu w przypietej wersji (scripts/install.mjs)
//   5. proba startowa: rejestr, routing, launch --check, testy projektu (java-spring: Maven Wrapper; angular: ng test + skrypt testy-angular, 0.19.0), izolacja kontekstu (E014), brak kopii rol; raport ../runtime/<nazwa>/bootstrap.json
// Bootstrap NIE kopiuje rol, skilli ani hookow: przychodza z pluginow (ADR 0010). Kod wyjscia: 0 ok, 2 odmowa albo nieudany krok.
import { existsSync, readFileSync, writeFileSync, mkdirSync, statSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { czytajRejestr, sprawdzRejestr, routuj } from '../.claude/hooks/routing.mjs';
import { instrukcjeNadProjektem } from '../.claude/hooks/izolacja.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const OPCJE = ['--nazwa', '--profil', '--jira', '--gitlab'];
const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const check = args.includes('--check');
const bezTestow = args.includes('--bez-testow');
const katalogArg = args.find((a, i) => !a.startsWith('--') && !OPCJE.includes(args[i - 1]));
const info = (m) => console.log(`bootstrap: ${m}`);
if (!katalogArg) {
  console.log('Uzycie: node scripts/bootstrap.mjs <katalog> --profil <profil> --jira <KLUCZ> --gitlab <grupa/repo> [--nazwa <nazwa>] [--check] [--bez-testow]\n  np. node scripts/bootstrap.mjs ../projects/zamowienia-demo --profil java-spring --jira ZAM --gitlab asf/zamowienia-demo');
  process.exit(2);
}

const PROFILE = { 'java-spring': 'asf-profil-java', angular: 'asf-profil-angular' };
const projektDir = path.resolve(root, katalogArg);
const nazwa = opt('--nazwa') ?? path.basename(projektDir);
const profil = opt('--profil');
const jira = opt('--jira');
const gitlab = opt('--gitlab');
const plikRejestru = path.join(root, 'registry', 'projects.yaml');
const wersja = readFileSync(path.join(root, 'VERSION'), 'utf8').trim();
const sciezkaWRejestrze = path.relative(root, projektDir).replace(/\\/g, '/');
const git = (cwd, ...a) => spawnSync('git', a, { cwd, encoding: 'utf8' });
const node = (...a) => { const r = spawnSync(process.execPath, a, { cwd: root, encoding: 'utf8' }); return { status: r.status, out: `${r.stdout ?? ''}${r.stderr ?? ''}`.trim() }; };
// kopia = plik albo katalog w .claude/{agents,skills,hooks} projektu o tej samej nazwie co w orkiestratorze (wlasne pliki projektu sa w porzadku)
const kopieWProjekcie = (dir) => ['agents', 'skills', 'hooks'].flatMap((d) => { const src = path.join(root, '.claude', d), dst = path.join(dir, '.claude', d); if (!existsSync(src) || !existsSync(dst)) return []; const nasze = new Set(readdirSync(src)); return readdirSync(dst).filter((f) => nasze.has(f)).map((f) => `.claude/${d}/${f}`); });
const kroki = [];
const krok = (nr, nazwaKroku, status, opis) => { kroki.push({ nr, krok: nazwaKroku, status, opis }); info(`${status.padEnd(4)} ${nr}. ${nazwaKroku}: ${opis}`); };

// ---------- 1. walidacja wejscia: zadnej zmiany na dysku ----------
const bledy = [];
const rejestr = czytajRejestr(plikRejestru);
const istniejacy = rejestr[nazwa];
if (!existsSync(projektDir) || !statSync(projektDir).isDirectory()) bledy.push(`katalog nie istnieje: ${projektDir}`);
else {
  const top = git(projektDir, 'rev-parse', '--show-toplevel');
  if (top.status !== 0) bledy.push(`katalog nie jest repozytorium Git: ${projektDir} (git init)`);
  else if (path.resolve(top.stdout.trim()).toLowerCase() !== projektDir.toLowerCase()) bledy.push(`katalog lezy wewnatrz innego repozytorium Git (${top.stdout.trim()}): projekt musi miec wlasne repozytorium`);
}
if (!/^[a-z][a-z0-9-]{1,40}$/.test(nazwa)) bledy.push(`nazwa "${nazwa}" ma zly format (male litery, cyfry, myslniki; 2-41 znakow)`);
if (!profil) bledy.push('brak --profil');
else if (!PROFILE[profil]) bledy.push(`profil "${profil}" nie istnieje (znane: ${Object.keys(PROFILE).join(', ')})`);
else {
  if (!existsSync(path.join(root, 'templates', profil, 'CLAUDE.md'))) bledy.push(`profil "${profil}" nie ma szablonu templates/${profil}/CLAUDE.md`);
  if (!existsSync(path.join(root, 'plugins', PROFILE[profil], '.claude-plugin', 'plugin.json'))) bledy.push(`profil "${profil}" nie ma paczki plugins/${PROFILE[profil]}`);
}
if (!jira) bledy.push('brak --jira (klucz zgloszen, np. ZAM)');
if (!gitlab) bledy.push('brak --gitlab (sciezka repozytorium, np. asf/zamowienia-demo)');
if (!/^\d+\.\d+\.\d+$/.test(wersja)) bledy.push(`VERSION nie jest SemVer: "${wersja}"`);
else if (!git(root, 'tag', '-l', `v${wersja}`).stdout.trim()) bledy.push(`biezaca wersja ${wersja} nie ma tagu v${wersja}: najpierw wydanie (release.mjs)`);
const wpis = { path: sciezkaWRejestrze, jira, gitlab, profile: profil, orchestrator_version: wersja };
let juzZarejestrowany = false;
if (istniejacy) {
  const tenSam = ['path', 'jira', 'gitlab', 'profile'].every((k) => (istniejacy[k] ?? '') === (wpis[k] ?? ''));
  if (tenSam) juzZarejestrowany = true;
  else bledy.push(`projekt "${nazwa}" juz jest w rejestrze z innymi danymi (${['path', 'jira', 'gitlab', 'profile'].map((k) => `${k}: ${istniejacy[k] ?? '-'}`).join(', ')})`);
}
if (!juzZarejestrowany && jira && gitlab && profil) for (const b of sprawdzRejestr({ ...rejestr, [nazwa]: wpis }, { root })) bledy.push(b);
const kopie = existsSync(projektDir) ? kopieWProjekcie(projektDir) : [];

info(`projekt ${nazwa} · ${projektDir}`);
info(`profil ${profil ?? '?'} · jira ${jira ?? '?'} · gitlab ${gitlab ?? '?'} · wersja orkiestratora ${wersja}`);
if (bledy.length) {
  for (const b of bledy) console.error(`bootstrap: ODMOWA: ${b}`);
  console.error(`bootstrap: ${bledy.length} ${bledy.length === 1 ? 'powod' : 'powody'} odmowy. Niczego nie zmieniono.`);
  process.exit(2);
}
krok(1, 'walidacja', 'PASS', `repozytorium Git, nazwa, klucz ${jira} i sciezka ${gitlab} unikalne, profil ${profil} ma szablon i paczke${juzZarejestrowany ? ' · projekt juz zarejestrowany (ponowne uruchomienie)' : ''}`);
if (kopie.length) info(`UWAGA: w projekcie leza kopie plikow orkiestratora: ${kopie.join(', ')} (role, skille i hooki powinny przychodzic z paczki)`);

const maClaudeMd = existsSync(path.join(projektDir, 'CLAUDE.md'));
if (check) {
  info(`[check] 2. szablon: ${maClaudeMd ? 'CLAUDE.md istnieje, nie nadpisze' : `dodalbym CLAUDE.md z templates/${profil}/`}`);
  info(`[check] 3. rejestracja: ${juzZarejestrowany ? 'wpis juz jest' : `dopisalbym ${nazwa} do registry/projects.yaml`}`);
  info(`[check] 4. instalacja: asf-core i ${PROFILE[profil]} w wersji ${wersja} (zakres project)`);
  info('[check] 5. proba startowa: rejestr, routing, launch --check, testy projektu, brak kopii rol');
  info('[check] bez zmian');
  process.exit(0);
}

// ---------- 2. szablon ----------
if (maClaudeMd) krok(2, 'szablon', 'PASS', 'CLAUDE.md juz istnieje: nie nadpisuje');
else {
  const tresc = readFileSync(path.join(root, 'templates', profil, 'CLAUDE.md'), 'utf8').replaceAll('{{NAZWA}}', nazwa);
  writeFileSync(path.join(projektDir, 'CLAUDE.md'), tresc);
  krok(2, 'szablon', 'PASS', `dodano CLAUDE.md z templates/${profil}/ (${tresc.split('\n').length} linii)`);
}

// ---------- 3. rejestracja ----------
if (juzZarejestrowany) krok(3, 'rejestracja', 'PASS', 'wpis juz jest w rejestrze');
else {
  const stary = readFileSync(plikRejestru, 'utf8').replace(/\s*$/, '\n');
  const blok = `  ${nazwa}:\n    path: ${wpis.path}\n    jira: ${jira}\n    gitlab: ${gitlab}\n    profile: ${profil}\n    orchestrator_version: '${wersja}'\n`;
  writeFileSync(plikRejestru, stary + blok);
  krok(3, 'rejestracja', 'PASS', `dopisano ${nazwa} do registry/projects.yaml (${Object.keys(rejestr).length + 1} projekty)`);
}

const zakoncz = () => {
  const dobrze = kroki.every((k) => k.status === 'PASS');
  const raportDir = path.resolve(root, '..', 'runtime', nazwa);
  mkdirSync(raportDir, { recursive: true });
  const raport = { projekt: nazwa, katalog: sciezkaWRejestrze, profil, jira, gitlab, wersja, czas: new Date().toISOString(), wynik: dobrze ? 'PASS' : 'FAIL', kroki };
  writeFileSync(path.join(raportDir, 'bootstrap.json'), JSON.stringify(raport, null, 1) + '\n');
  info(`raport: ../runtime/${nazwa}/bootstrap.json`);
  info(dobrze ? `GOTOWE: ${nazwa} podlaczony · pierwsze zadanie: node scripts/launch.mjs --zadanie ${jira}-1` : 'NIEUDANE: popraw przyczyne i uruchom to samo polecenie jeszcze raz (kroki wykonane nie powtarzaja zmian)');
  process.exit(dobrze ? 0 : 2);
};

// ---------- 4. instalacja ----------
{
  const r = node(path.join(root, 'scripts', 'install.mjs'), nazwa);
  const ostatnia = r.out.split(/\r?\n/).filter(Boolean).at(-1) ?? '';
  if (r.status !== 0) { krok(4, 'instalacja', 'FAIL', ostatnia); krok(5, 'proba startowa', 'FAIL', 'pominieta: instalacja sie nie udala'); zakoncz(); }
  let wlaczone = {};
  try { wlaczone = JSON.parse(readFileSync(path.join(projektDir, '.claude', 'settings.json'), 'utf8')).enabledPlugins ?? {}; } catch {}
  krok(4, 'instalacja', 'PASS', `enabledPlugins: ${Object.keys(wlaczone).filter((k) => wlaczone[k] === true).join(', ')}`);
}

// ---------- 5. proba startowa ----------
{
  const czesci = []; let zle = 0;
  const p = (dobrze, tekst) => { czesci.push(`${dobrze ? 'ok' : 'BLAD'} ${tekst}`); if (!dobrze) zle++; };
  const rej = czytajRejestr(plikRejestru);
  const br = sprawdzRejestr(rej, { root });
  p(!br.length, br.length ? `rejestr: ${br[0]}` : 'rejestr bez duplikatow');
  const rt = routuj(`${jira}-1`, rej, { root });
  p(rt.ok && rt.projekt === nazwa, `routing ${jira}-1 -> ${rt.ok ? rt.projekt : 'odmowa'}`);
  const lc = node(path.join(root, 'scripts', 'launch.mjs'), nazwa, '--check');
  p(lc.status === 0, `launch --check ${lc.status === 0 ? 'przechodzi' : 'nie przechodzi: ' + (lc.out.split(/\r?\n/).filter(Boolean).at(-1) ?? '')}`);
  if (bezTestow) czesci.push('testy pominiete (--bez-testow)');
  else if (profil === 'java-spring') {
    const win = process.platform === 'win32';
    const wrapper = path.join(projektDir, win ? 'mvnw.cmd' : 'mvnw');
    if (!existsSync(wrapper)) p(false, `testy: brak ${win ? 'mvnw.cmd' : 'mvnw'} w projekcie`);
    else {
      const t0 = Date.now();
      // pelna sciezka w cudzyslowie: Windows z NoDefaultCurrentDirectoryInExePath=1 nie szuka polecen w biezacym katalogu (0.11.1)
      const t = spawnSync(`"${wrapper}"`, ['-q', 'test'], { cwd: projektDir, encoding: 'utf8', shell: true, timeout: 600000 });
      const pod = node(path.join(root, '.claude', 'skills', 'testy-java', 'scripts', 'testy.mjs'), projektDir, '--raport');
      let w = null; try { w = JSON.parse(pod.out.split(/\r?\n/).filter(Boolean).at(-1)); } catch {}
      p(t.status === 0 && w?.status === 'PASS', `testy projektu: ${w ? `${w.tests} testow, ${w.failures} bledow, ${w.status}` : 'brak raportu'} (${Math.round((Date.now() - t0) / 1000)} s)`);
    }
  } else if (profil === 'angular') { // 0.19.0: Karma w ChromeHeadless z reporterem JUnit (karma.conf.js z szablonu produktu), wynik ze skryptu skilla testy-angular
    const npx = (() => { const r = spawnSync(process.platform === 'win32' ? 'where.exe' : 'which', ['npx'], { encoding: 'utf8' }); return (r.stdout ?? '').split(/\r?\n/).map((l) => l.trim()).find((l) => process.platform !== 'win32' || /\.cmd$/i.test(l)) ?? null; })();
    if (!npx) p(false, 'testy: brak npx w PATH');
    else if (!existsSync(path.join(projektDir, 'karma.conf.js')) && !existsSync(path.join(projektDir, 'jest.config.js'))) p(false, 'testy: brak karma.conf.js (ani jest.config.js) w projekcie; szablon produktu daje karma.conf.js z reporterem JUnit');
    else {
      const t0 = Date.now();
      const t = spawnSync(`"${npx}"`, ['ng', 'test', '--watch=false'], { cwd: projektDir, encoding: 'utf8', shell: true, timeout: 600000, env: { ...process.env, CI: 'true', NO_COLOR: '1' } });
      const pod = node(path.join(root, '.claude', 'skills', 'testy-angular', 'scripts', 'testy.mjs'), projektDir, '--raport');
      let w = null; try { w = JSON.parse(pod.out.split(/\r?\n/).filter(Boolean).at(-1)); } catch {}
      p(t.status === 0 && w?.status === 'PASS', `testy projektu (ng test, JUnit): ${w ? `${w.tests} testow, ${w.failures} bledow, ${w.status}` : 'brak raportu'} (${Math.round((Date.now() - t0) / 1000)} s)`);
    }
  } else czesci.push(`testy: profil ${profil} nie ma jeszcze proby testow (sprawdz recznie)`);
  const nad = instrukcjeNadProjektem(projektDir);
  p(!nad.length, nad.length ? `plik instrukcji nad projektem: ${nad.join(', ')}` : 'nad projektem nie ma plikow instrukcji');
  const kopiePo = kopieWProjekcie(projektDir);
  p(!kopiePo.length, kopiePo.length ? `kopie plikow orkiestratora w projekcie: ${kopiePo.join(', ')}` : 'w projekcie 0 kopii rol, skilli i hookow');
  krok(5, 'proba startowa', zle ? 'FAIL' : 'PASS', czesci.join(' · '));
}
zakoncz();
