// testy.mjs - skrypt skilla testy-java: URUCHAMIA testy przez runner bramek fabryki i oddaje jedna linie JSON z numerem rekordu dowodu.
// Uzycie: node testy.mjs [--zadanie PLAT-9]            uruchom testy projektu sesji; rekord D-NNNN zapisuje runner, nie model (E025, ADR 0025)
//         node testy.mjs <katalog projektu> --raport   tylko podsumuj istniejace raporty Surefire, bez rekordu (hak zespolu, proba startowa bootstrapu)
// Skrypt jest wykonywany, nie ladowany do kontekstu; do rozmowy wraca tylko JSON (zamiast dziesiatek linii logu).
// Kod wyjscia: 0 gdy PASS, 1 gdy FAIL, 2 gdy testy sie nie uruchomily albo sesja nie pochodzi z fabryki.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const args = process.argv.slice(2);
const wypisz = (o, kod) => { console.log(JSON.stringify(o)); process.exit(kod); };
const iz = args.indexOf('--zadanie');

if (args.includes('--raport')) {
  const projekt = path.resolve(args.find((a, i) => !a.startsWith('--') && (iz < 0 || i !== iz + 1)) ?? '.');
  const dir = path.join(projekt, 'target', 'surefire-reports');
  if (!existsSync(dir)) wypisz({ tests: 0, failures: 0, errors: 0, skipped: 0, status: 'BRAK_RAPORTOW', katalog: dir.replace(/\\/g, '/') }, 2);
  const suma = { tests: 0, failures: 0, errors: 0, skipped: 0 }; const klasy = [];
  for (const f of readdirSync(dir).filter((x) => x.startsWith('TEST-') && x.endsWith('.xml'))) {
    const xml = readFileSync(path.join(dir, f), 'utf8'); const m = /<testsuite[^>]*\bname="([^"]+)"[^>]*/.exec(xml); if (!m) continue;
    const liczba = (k) => Number((new RegExp(`\\b${k}="(\\d+)"`).exec(xml.slice(0, 2000)) ?? [0, 0])[1]);
    const k = { klasa: m[1], tests: liczba('tests'), failures: liczba('failures'), errors: liczba('errors'), skipped: liczba('skipped') };
    klasy.push(k); suma.tests += k.tests; suma.failures += k.failures; suma.errors += k.errors; suma.skipped += k.skipped;
  }
  const status = klasy.length ? (suma.failures + suma.errors ? 'FAIL' : 'PASS') : 'BRAK_RAPORTOW';
  wypisz({ ...suma, status, klasy: klasy.map((k) => `${k.klasa}:${k.tests}/${k.failures}/${k.errors}`) }, status === 'PASS' ? 0 : status === 'FAIL' ? 1 : 2);
}

// Fabryke zna tylko sesja otwarta przez launcher albo silnik (asf run): to one ustawiaja ASF_ORCHESTRATOR (przypieta kopia wydania) i ASF_PROJECT.
const runner = process.env.ASF_ORCHESTRATOR ? path.join(process.env.ASF_ORCHESTRATOR, 'guardians', 'bramki.mjs') : null; const projekt = process.env.ASF_PROJECT;
if (!projekt || !runner || !existsSync(runner)) wypisz({ status: 'BRAK_FABRYKI', dowod: null, powod: 'sesja nie zostala otwarta przez fabryke (brak ASF_ORCHESTRATOR albo ASF_PROJECT) albo przypiete wydanie nie ma rejestru dowodow; otworz sesje poleceniem asf run. Wynik bez rekordu dowodu sie nie liczy.' }, 2);
const zadanie = iz >= 0 ? args[iz + 1] : process.env.ASF_ZADANIE ?? null;
const r = spawnSync(process.execPath, [runner, projekt, ...(zadanie ? ['--zadanie', zadanie] : []), '--tylko', 'testy', '--zrodlo', 'rola', '--json'], { encoding: 'utf8', windowsHide: true, maxBuffer: 32 * 1024 * 1024 });
let w = null; try { w = JSON.parse(r.stdout); } catch {}
const b = w?.bramki?.find((x) => x.id === 'testy');
if (!b) wypisz({ status: 'BRAK_RAPORTOW', dowod: null, powod: String(r.stderr ?? '').trim().split(/\r?\n/).slice(-2).join(' | ').slice(0, 300) }, 2);
const s = b.surefire ?? b.junit ?? {};
const status = b.status === 'PASS' ? 'PASS' : s.status === 'BRAK_RAPORTOW' ? 'BRAK_RAPORTOW' : 'FAIL';
wypisz({ tests: s.tests ?? 0, failures: s.failures ?? 0, errors: s.errors ?? 0, skipped: s.skipped ?? 0, status, exit: b.exit, dowod: b.rekord ?? null, zadanie, drzewo: w.drzewo, klasy: s.klasy ?? [], ...(status === 'PASS' ? {} : { bledy: (b.dowod ?? []).slice(1, 5) }) }, status === 'PASS' ? 0 : status === 'FAIL' ? 1 : 2);
