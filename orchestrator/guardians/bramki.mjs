// bramki.mjs - runner bramek jakosci (E019, ADR 0018): straznicy techniczni jako KOD, nie opinia modelu.
// 0.19.0 (ADR 0019): profil angular: polecenia przez npx (tsc, ng test, eslint), raport testow z JUnit XML (karma-junit-reporter / jest-junit);
// parser Surefire rozszerzony do ogolnego JUnit XML (ten sam format), wiec jedna funkcja czyta oba.
// Uruchamia bramki z guardians/bramki.json dla profilu projektu, kazda z dowodem (polecenie, kod wyjscia, kluczowe linie, czas),
// zapisuje wynik do runtime/<projekt>/bramki/<zadanie>-<czas>.json i ostatnie.json (z hashem drzewa roboczego: hook bramki-przed-review
// sprawdza, czy wynik jest swiezy).
// 0.25.0 (E025, ADR 0025): runner jest JEDYNYM producentem rekordow dowodow. Kazda bramka z listy guardians/dowody.json (rekordy_dla)
// zostawia rekord D-NNNN w runtime/<projekt>/dowody/<zadanie>/: polecenie, kod wyjscia, liczby z raportu JUnit XML z TEGO uruchomienia,
// lista wykonanych testow, wersja kodu, odcisk konfiguracji, pelny log. Role wolaja runner przez skrypt skilla testow (--zrodlo rola).
// Uzycie:
//   node guardians/bramki.mjs <projekt> [--zadanie PLAT-6] [--tylko kompilacja,testy] [--filtr KlasaTest] [--json]
//     --filtr <wzorzec>   zaweza bramke "testy" do wskazanych klas; rekord ma to zapisane i nie liczy sie jako pelny przebieg
//     --zrodlo <start|rola|bramka|czysta-kopia|commit|naprawa>   kto uruchamia (domyslnie bramka; naprawa = petla poprawek, E026)
//     --katalog <kopia>   uruchom w kopii projektu zamiast w katalogu roboczym (czysta kopia)
//     --przerwij-na-fail  nie uruchamiaj kolejnych bramek po pierwszej nieudanej
//   node guardians/bramki.mjs --check
// Bez nazwy projektu runner bierze ASF_PROJECT albo projekt z rejestru, ktorego katalogiem jest katalog biezacy.
// Kod wyjscia: 0 wszystkie PASS, 1 ktoras FAIL, 2 blad.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { czytajRejestr } from '../.claude/hooks/routing.mjs';
import { czytajReguly, odciskKodu, odciskKonfiguracji, zDysku, zapiszDowod, katalogDowodow, ZRODLA } from './dowody.mjs';

const GUARDIANS = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(GUARDIANS, '..');
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const DEF = JSON.parse(readFileSync(path.join(GUARDIANS, 'bramki.json'), 'utf8'));
const info = (m) => console.error(`bramki: ${m}`);

if (args.includes('--check')) {
  let zle = 0; for (const [profil, lista] of Object.entries(DEF.profile ?? {})) { const ids = new Set(); for (const b of lista) { if (!b.id || ids.has(b.id)) { zle++; console.log(`bramki: ${profil}: brak/duplikat id`); } ids.add(b.id); if (!['polecenie', 'testy', 'skrypt', 'zakres'].includes(b.typ)) { zle++; console.log(`bramki: ${profil}/${b.id}: nieznany typ ${b.typ}`); } if (b.typ === 'skrypt' && !existsSync(path.join(GUARDIANS, b.skrypt ?? ''))) { zle++; console.log(`bramki: ${profil}/${b.id}: brak skryptu ${b.skrypt}`); } if (b.typ === 'polecenie' && !Array.isArray(b.mvn) && !Array.isArray(b.npx)) { zle++; console.log(`bramki: ${profil}/${b.id}: polecenie bez mvn ani npx`); } if (b.typ === 'testy' && b.npx && !b.junit) { zle++; console.log(`bramki: ${profil}/${b.id}: testy przez npx wymagaja pola junit (katalog raportow)`); } } console.log(`bramki: profil ${profil}: ${lista.map((b) => b.id).join(' -> ')}${zle ? '' : ' ok'}`); }
  if (!existsSync(path.join(GUARDIANS, 'checkstyle.xml'))) { zle++; console.log('bramki: brak guardians/checkstyle.xml'); }
  process.exit(zle ? 1 : 0);
}

const Z_WARTOSCIA = ['--zadanie', '--tylko', '--filtr', '--zrodlo', '--katalog'];
// zywy rejestr: runner uruchomiony z przypietej kopii wydania (sesja roli) ma w kopii rejestr zamrozony w chwili wydania, wiec bierze ASF_REJESTR z launchera
const plikRejestru = process.env.ASF_REJESTR ?? path.join(root, 'registry', 'projects.yaml');
const rootRej = path.resolve(path.dirname(plikRejestru), '..');
const rejestr = czytajRejestr(plikRejestru);
const projekt = args.find((a, i) => !a.startsWith('--') && !Z_WARTOSCIA.includes(args[i - 1])) ?? process.env.ASF_PROJECT ?? Object.keys(rejestr).find((k) => path.resolve(rootRej, rejestr[k].path).toLowerCase() === process.cwd().toLowerCase());
if (!projekt) { console.log('uzycie: node guardians/bramki.mjs <projekt> [--zadanie X] [--tylko a,b] [--filtr KlasaTest] [--zrodlo rola] [--katalog kopia] [--json] | --check'); process.exit(2); }
const w = rejestr[projekt]; if (!w) { info(`projekt "${projekt}" nie istnieje w rejestrze`); process.exit(2); }
const kopia = opt('--katalog', null);
const dir = kopia ? path.resolve(kopia) : path.resolve(rootRej, w.path); const profil = w.profile ?? 'java-spring';
if (kopia && !existsSync(dir)) { info(`--katalog: nie ma katalogu ${kopia}`); process.exit(2); }
const lista = (DEF.profile[profil] ?? []).filter((b) => !opt('--tylko') || opt('--tylko').split(',').includes(b.id));
if (!lista.length) { info(`brak bramek dla profilu ${profil}`); process.exit(2); }
const zadanie = opt('--zadanie', process.env.ASF_PROJECT === projekt ? process.env.ASF_ZADANIE ?? null : null);
const zrodlo = opt('--zrodlo', 'bramka'); if (!ZRODLA.includes(zrodlo) || zrodlo === 'ci') { info(`--zrodlo: start | rola | bramka | czysta-kopia | commit | naprawa`); process.exit(2); }
const filtrU = opt('--filtr', null); const przerwij = args.includes('--przerwij-na-fail');
const runtime = path.resolve(rootRej, '..', 'runtime', projekt);
const git = (...a) => { const r = spawnSync('git', a, { cwd: dir, encoding: 'utf8' }); return String(r.stdout ?? ''); };
export const hashDrzewa = (d) => { const g = (...a) => String(spawnSync('git', a, { cwd: d, encoding: 'utf8' }).stdout ?? ''); return createHash('sha256').update(g('rev-parse', 'HEAD') + g('status', '--porcelain', '--untracked-files=all') + g('diff')).digest('hex').slice(0, 16); };
const mvnw = process.platform === 'win32' ? path.join(dir, 'mvnw.cmd') : path.join(dir, 'mvnw');
// npx z PATH pelna sciezka (where.exe), bo .cmd idzie przez powloke jak mvnw; CI=true wylacza pytania i kolory npm/ng
const npx = (() => { const r = spawnSync(process.platform === 'win32' ? 'where.exe' : 'which', ['npx'], { encoding: 'utf8' }); return (r.stdout ?? '').split(/\r?\n/).map((l) => l.trim()).find((l) => process.platform !== 'win32' || /\.cmd$/i.test(l)) ?? 'npx'; })();
// kluczowe linie bez sciezki katalogu, w ktorym dziala runner (czysta kopia ma dluga sciezke; w liniach zostaje sciezka wzgledem projektu)
const bezKatalogu = (l) => { let x = l; for (const p of [dir.replace(/\\/g, '/'), dir]) x = x.split('/' + p + '/').join('').split(p + '/').join('').split(p + '\\').join(''); return x; };
const kluczoweNpx = (txt, n = 6) => txt.split(/\r?\n/).map((l) => bezKatalogu(l.replace(/\x1b\[[0-9;]*m/g, '').trim())).filter((l) => l && /error|fail|problem|TS\d{4}|Executed \d+ of|SUCCESS|FAILED|✖|✔|Cannot|not found/i.test(l)).slice(-n);
const kluczowe = (txt, n = 6) => txt.split(/\r?\n/).map((l) => bezKatalogu(l.trim())).filter((l) => l && !/^\[INFO\]\s*(-|Scanning|Building|Tests run: .*Time elapsed|$)/.test(l) && !/^WARNING: A (terminally deprecated|restricted method)/.test(l) && !/^WARNING: /.test(l) && !/Re-run Maven|For more information|please read|Help [0-9]|^\[ERROR\]$/.test(l)).filter((l) => /ERROR|FAIL|error:|warning:|Tests run:|BUILD|violation|rule|Rule|\.java/i.test(l)).slice(-n);
// .cmd na Windows wymaga powloki (NoDefaultCurrentDirectoryInExePath=1 na tej maszynie: pelna sciezka w cudzyslowie; patrz bootstrap 0.11.1)
const uruchom = (cmd, a) => { const t0 = Date.now(); const env = { ...process.env, CI: 'true', NO_COLOR: '1' }; const r = /.cmd$/i.test(cmd) ? spawnSync(`"${cmd}"`, a, { cwd: dir, encoding: 'utf8', shell: true, windowsHide: true, timeout: 600000, env }) : spawnSync(cmd, a, { cwd: dir, encoding: 'utf8', windowsHide: true, timeout: 600000, env }); return { exit: r.status ?? -1, out: (r.stdout ?? '') + (r.stderr ?? '') + (r.error ? String(r.error.message) : ''), ms: Date.now() - t0 }; };
// JUnit XML: Surefire (target/surefire-reports/TEST-*.xml) albo katalog raportu z karma-junit-reporter / jest-junit (dowolne *.xml); jeden format <testsuite tests failures errors skipped> + <testcase>/<failure|error>
const reFiltru = (filtr) => (filtr ? new RegExp('(' + filtr.split(',').map((f) => f.trim().replace(/\./g, '\\.').replace(/\*/g, '.*')).join('|') + ')$') : null);
const junit = (sdir, filtr, prefix = '') => {
  const suma = { tests: 0, failures: 0, errors: 0, skipped: 0, klasy: [], lista: [] };
  if (!existsSync(sdir)) return { ...suma, status: 'BRAK_RAPORTOW' };
  const re = reFiltru(filtr);
  const odkoduj = (t) => t.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  for (const f of readdirSync(sdir).filter((x) => x.startsWith(prefix) && x.endsWith('.xml'))) {
    const xml = readFileSync(path.join(sdir, f), 'utf8');
    for (const ts of xml.matchAll(/<testsuite\b([^>]*)>([\s\S]*?)(?=<testsuite\b|<\/testsuites>|$)/g)) {
      const atr = ts[1]; const nazwa = (/\bname="([^"]*)"/.exec(atr) ?? [])[1] || f;
      if (re && !re.test(nazwa)) continue;
      const n = (k) => Number((new RegExp(`\\b${k}="(\\d+)"`).exec(atr) ?? [0, 0])[1]);
      const k = { klasa: nazwa, tests: n('tests'), failures: n('failures'), errors: n('errors'), skipped: n('skipped') };
      if (!k.tests && !k.failures && !k.errors) continue; // pusty kontener
      // komunikat bledu: atrybut message (Surefire) albo tresc elementu (karma-junit-reporter); do 240 znakow
      const bledy = [...ts[2].matchAll(/<testcase[^>]*\bname="([^"]+)"[^>]*>\s*<(failure|error)\b([^>]*)>?([\s\S]{0,400}?)(?=<\/(failure|error)>|<\/testcase>|<testcase\b)/g)].map((m) => `${m[1]}: ${odkoduj((/\bmessage="([^"]*)"/.exec(m[3]) ?? [, ''])[1] || m[4].replace(/<!\[CDATA\[|\]\]>/g, '')).slice(0, 240)}`);
      // E025: lista wykonanych testow "STATUS Klasa#metoda" (zakres dowodu)
      for (const t of ts[2].matchAll(/<testcase\b([^>]*?)(\/>|>([\s\S]*?)<\/testcase>)/g)) { const a = (x) => new RegExp(`\\b${x}="([^"]*)"`).exec(t[1])?.[1] ?? ''; const c = t[3] ?? ''; suma.lista.push(`${/<(failure|error)\b/.test(c) ? 'FAIL' : /<skipped\b/.test(c) ? 'SKIP' : 'PASS'} ${odkoduj(a('classname') || nazwa).split('.').pop()}#${odkoduj(a('name')).replace(/\(.*$/, '')}`); }
      suma.klasy.push({ ...k, bledy }); suma.tests += k.tests; suma.failures += k.failures; suma.errors += k.errors; suma.skipped += k.skipped;
    }
  }
  return { ...suma, status: suma.klasy.length ? (suma.failures + suma.errors ? 'FAIL' : 'PASS') : 'BRAK_RAPORTOW' };
};
const katSurefire = path.join(dir, 'target', 'surefire-reports');
const surefire = (filtr) => junit(katSurefire, filtr, 'TEST-');
// E025: raport ma pochodzic z TEGO uruchomienia. Pelny przebieg usuwa wszystkie stare raporty, przebieg z filtrem tylko raporty klas objetych filtrem
// (bramka architektura nie kasuje raportow pelnego przebiegu, ktorych potrzebuje master review).
const czyscSurefire = (filtr) => { if (!existsSync(katSurefire)) return; const re = reFiltru(filtr); if (!re) { rmSync(katSurefire, { recursive: true, force: true }); return; } for (const f of readdirSync(katSurefire)) { const klasa = f.replace(/^TEST-/, '').replace(/\.(xml|txt)$/, '').replace(/-output$/, ''); if (re.test(klasa)) rmSync(path.join(katSurefire, f), { force: true }); } };

// E025: wersja kodu, odcisk konfiguracji i srodowisko sa wspolne dla wszystkich rekordow tego uruchomienia
const REG = czytajReguly(root); const katDowodow = katalogDowodow(runtime, zadanie);
const KOD = odciskKodu(dir); const KONF = odciskKonfiguracji(zDysku(root), profil, 'zadanie'); const WERSJA = readFileSync(path.join(root, 'VERSION'), 'utf8').trim();
const java = profil === 'java-spring' ? (/version "([^"]+)"/.exec(String(spawnSync('java', ['-version'], { encoding: 'utf8' }).stderr ?? '')) ?? [])[1] ?? null : null;
const SROD = { gdzie: zrodlo === 'commit' ? 'czysta kopia commita' : kopia ? 'czysta kopia' : 'katalog roboczy', java, node: process.versions.node, os: process.platform };
const rekord = (b, r, u, s, filtr) => {
  if (!REG.rekordy_dla.includes(b.id) || !Number.isInteger(r.exit)) return;
  try {
    const rek = zapiszDowod(katDowodow, { zadanie, projekt, typ: b.id, zrodlo, polecenie: r.polecenie, exit: r.exit, status: r.status,
      wynik: s ? { tests: s.tests, failures: s.failures, errors: s.errors, skipped: s.skipped } : null,
      zakres: s ? { filtr: b.filtr ? null : filtr ?? null, klasy: s.klasy.length, testy: s.lista.length, lista: null } : null,
      kod: KOD, konfiguracja: { orkiestrator: WERSJA, odcisk: KONF.odcisk }, srodowisko: SROD, ci: null, czas: { start: new Date(Date.now() - u.ms).toISOString(), ms: u.ms } },
    { log: u.out, testy: s ? s.lista : null, konfiguracja: KONF });
    r.rekord = rek.id;
  } catch (e) { r.rekord = null; r.dowod.push(`rekord dowodu nie powstal: ${e?.message ?? e}`); r.status = 'FAIL'; }
};

const wyniki = [];
for (const b of lista) {
  const t0 = Date.now(); let r = { id: b.id, opis: b.opis, typ: b.typ, status: 'FAIL', polecenie: '', exit: null, dowod: [] };
  try {
    if (b.typ === 'polecenie' && b.npx) { r.polecenie = `npx ${b.npx.join(' ')}`; const u = uruchom(npx, b.npx); r.exit = u.exit; r.dowod = u.exit === 0 ? [`exit ${u.exit}`, ...kluczoweNpx(u.out, 2)] : kluczoweNpx(u.out, 6).concat([`exit ${u.exit}`]); r.status = u.exit === 0 ? 'PASS' : 'FAIL'; rekord(b, r, u, null); }
    else if (b.typ === 'polecenie') { const a = b.mvn.map((x) => x.replace('${GUARDIANS}', GUARDIANS.replace(/\\/g, '/'))); r.polecenie = `mvnw ${b.mvn.join(' ')}`; const u = uruchom(mvnw, a); r.exit = u.exit; r.dowod = u.exit === 0 ? [`exit ${u.exit}`, ...kluczowe(u.out, 2)] : kluczowe(u.out, 6).concat([`exit ${u.exit}`]); r.status = u.exit === 0 ? 'PASS' : 'FAIL'; rekord(b, r, u, null); }
    if (b.typ === 'testy' && b.npx) { // raport JUnit XML z TEGO uruchomienia: stary katalog raportow precz
      const jdir = path.join(dir, b.junit); rmSync(jdir, { recursive: true, force: true }); r.polecenie = `npx ${b.npx.join(' ')}`; const u = uruchom(npx, b.npx); r.exit = u.exit; const s = junit(jdir, b.filtr);
      r.junit = { tests: s.tests, failures: s.failures, errors: s.errors, skipped: s.skipped, status: s.status, katalog: b.junit, klasy: s.klasy.map((k) => `${k.klasa.slice(0, 60)}:${k.tests}/${k.failures}/${k.errors}`) };
      r.dowod = [`tests ${s.tests}, failures ${s.failures}, errors ${s.errors} · exit ${u.exit}`, ...s.klasy.flatMap((k) => k.bledy.slice(0, 3)), ...(u.exit !== 0 || s.status === 'BRAK_RAPORTOW' ? kluczoweNpx(u.out, 4) : [])]; r.status = u.exit === 0 && s.status === 'PASS' ? 'PASS' : 'FAIL'; rekord(b, r, u, s, null);
    } else
    if (b.typ === 'testy') { const filtr = b.filtr ?? (b.id === 'testy' ? filtrU : null); czyscSurefire(filtr); const a = ['test', ...(filtr ? [`-Dtest=${filtr}`, '-Dsurefire.failIfNoSpecifiedTests=true'] : [])]; r.polecenie = `mvnw ${a.join(' ')}`; const u = uruchom(mvnw, a); r.exit = u.exit; const s = surefire(filtr); r.surefire = { tests: s.tests, failures: s.failures, errors: s.errors, skipped: s.skipped, status: s.status, klasy: s.klasy.map((k) => `${k.klasa.split('.').pop()}:${k.tests}/${k.failures}/${k.errors}`) }; r.dowod = [`Tests run: ${s.tests}, Failures: ${s.failures}, Errors: ${s.errors} · exit ${u.exit}${!b.filtr && filtr ? ` · ZAWEZONE filtrem ${filtr}` : ''}`, ...s.klasy.flatMap((k) => k.bledy.slice(0, 3)), ...(u.exit !== 0 && s.status === 'BRAK_RAPORTOW' ? kluczowe(u.out, 4) : [])]; r.status = u.exit === 0 && s.status === 'PASS' ? 'PASS' : 'FAIL'; rekord(b, r, u, s, filtr); }
    if (b.typ === 'skrypt') { r.polecenie = `node guardians/${b.skrypt} <projekt>`; const u = uruchom(process.execPath, [path.join(GUARDIANS, b.skrypt), dir]); r.exit = u.exit; let j = null; try { j = JSON.parse(u.out); } catch {} r.dowod = j ? [`${j.zakres}: ${j.pliki} plikow · trafien ${j.trafienia?.length ?? 0}`, ...(j.trafienia ?? []).slice(0, 5).map((t) => `${t.plik}:${t.linia} ${t.wzorzec} ${t.fragment}${t.testowy ? ' (plik testowy)' : ''}`)] : kluczowe(u.out, 4); r.status = u.exit === 0 ? 'PASS' : 'FAIL'; }
    if (b.typ === 'zakres') {
      r.polecenie = 'git status --porcelain vs checkpoint stany.analiza.raport.pliki';
      const zmienione = git('status', '--porcelain', '--untracked-files=all').split(/\r?\n/).filter((l) => l.trim()).map((l) => (/^(..)\s(.*)$/.exec(l) ?? [])[2]).filter(Boolean).map((p) => p.replace(/^"|"$/g, '').replace(/\\/g, '/'));
      const cpPlik = zadanie ? path.join(runtime, 'workflow', `${zadanie}.json`) : null; let dozwolone = null;
      if (cpPlik && existsSync(cpPlik)) { try { const cp = JSON.parse(readFileSync(cpPlik, 'utf8')); dozwolone = (cp.stany?.analiza?.raport?.pliki ?? []).flatMap((p) => { const t = String(p).trim(); if (/^(tylko odczyt|do odczytu|bez zmian|nie zmienia)/i.test(t)) return []; const sc = t.match(/[\w.\-]+(?:[\/\\][\w.\-]+)+\/?|[\w\-]+\.[A-Za-z][\w]*/g); return sc ?? [t.split(/[\s(]/)[0]]; }).map((p) => p.replace(/\\/g, '/').replace(/^\.\//, '')).filter(Boolean); } catch {} } // 0.24.2: analityk pisze tez "Do zmiany: sciezka" i "Tylko odczyt: a, b" (przebieg ZAM-3 24.12.2026): z wpisu licza sie same sciezki, a wpis "tylko odczyt" nie daje prawa do zmiany // analityk dopisuje uwagi w nawiasie ("…java (do zmiany: …)"): liczy sie sama sciezka; blad znaleziony w przebiegu PLAT-6 4.12.2026
      if (!dozwolone || !dozwolone.length) { r.status = 'POMINIETA'; r.dowod = [`zmienione: ${zmienione.length} plikow`, 'brak listy plikow z analizy (checkpoint): zakres niesprawdzony']; }
      else { const poza = zmienione.filter((p) => !dozwolone.some((d) => p === d || p.endsWith('/' + d) || d.endsWith('/' + p) || p.startsWith(d.replace(/\/?$/, '/')))); r.status = poza.length ? 'FAIL' : 'PASS'; r.dowod = [`zmienione: ${zmienione.length} · dozwolone z analizy: ${dozwolone.length}`, ...(poza.length ? poza.map((p) => `poza zakresem: ${p}`) : zmienione.map((p) => `w zakresie: ${p}`))]; }
    }
  } catch (e) { r.status = 'FAIL'; r.dowod = [`wyjatek runnera: ${e?.message ?? e}`]; }
  r.czas_ms = Date.now() - t0; wyniki.push(r);
  info(`${r.status.padEnd(9)} ${b.id.padEnd(13)} ${(r.czas_ms / 1000).toFixed(1)} s · ${r.rekord ? r.rekord + ' · ' : ''}${r.dowod[0] ?? ''}`);
  if (przerwij && r.status === 'FAIL') break;
}
const status = wyniki.some((x) => x.status === 'FAIL') ? 'FAIL' : 'PASS';
const wynik = { projekt, profil, zadanie, zrodlo, czas: new Date().toISOString(), sha_head: git('rev-parse', 'HEAD').trim(), hash_drzewa: hashDrzewa(dir), drzewo: KOD.drzewo, konfiguracja: KONF.odcisk, status, bramki: wyniki };
// plik wyniku bramek zostaje dla zwyklego przebiegu w katalogu roboczym; uruchomienia rol, czystej kopii i punktu startowego maja same rekordy.
// Przebieg zawezony filtrem nie nadpisuje ostatnie.json: czesciowy wynik nie moze udawac swiezego kompletu dla haka bramki-przed-review.
let plik = null;
if (zrodlo === 'bramka' && !kopia) {
  const kat = path.join(runtime, 'bramki'); mkdirSync(kat, { recursive: true });
  plik = path.join(kat, `${zadanie ?? 'bez-zadania'}-${wynik.czas.replace(/[:.]/g, '-')}.json`);
  writeFileSync(plik, JSON.stringify(wynik, null, 1) + '\n'); if (!filtrU) writeFileSync(path.join(kat, 'ostatnie.json'), JSON.stringify(wynik, null, 1) + '\n');
}
if (args.includes('--json')) console.log(JSON.stringify(wynik, null, 1));
const rek = wyniki.map((x) => x.rekord).filter(Boolean);
info(`${status} · ${wyniki.filter((x) => x.status === 'PASS').length}/${wyniki.length} PASS · drzewo ${KOD.drzewo.slice(0, 8)} · konfiguracja ${KONF.odcisk.slice(0, 8)}${rek.length ? ` · rekordy ${rek[0]}${rek.length > 1 ? '..' + rek.at(-1) : ''}` : ''}${plik ? ` · ${path.relative(path.resolve(rootRej, '..'), plik).replace(/\\/g, '/')}` : ''}`);
process.exit(status === 'PASS' ? 0 : 1);
