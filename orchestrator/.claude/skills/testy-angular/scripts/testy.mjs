// testy.mjs - podsumowanie wynikow testow Angular (Karma albo Jest) z raportu JUnit XML w jednej linii JSON.
// Uzycie: node testy.mjs <katalog projektu> [--raporty <katalog z XML>]   (domyslnie reports/junit)
// Skrypt skilla testy-angular: wykonywany, nie ladowany do kontekstu; do rozmowy wraca tylko JSON (zamiast logu Karmy).
// Format JUnit XML jest wspolny dla karma-junit-reporter, jest-junit i Surefire: <testsuite tests errors failures skipped> + <testcase>/<failure>.
// Kod wyjscia: 0 gdy PASS, 1 gdy FAIL, 2 gdy brak raportow (testy sie nie uruchomily).
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const ir = args.indexOf('--raporty');
const projekt = path.resolve(args.find((a, i) => !a.startsWith('--') && (ir < 0 || i !== ir + 1)) ?? '.');
const dir = path.resolve(projekt, ir >= 0 ? args[ir + 1] : path.join('reports', 'junit'));
if (!existsSync(dir)) { console.log(JSON.stringify({ tests: 0, failures: 0, errors: 0, skipped: 0, status: 'BRAK_RAPORTOW', katalog: dir.replace(/\\/g, '/') })); process.exit(2); }
const suma = { tests: 0, failures: 0, errors: 0, skipped: 0 };
const klasy = [];
for (const f of readdirSync(dir).filter((x) => x.endsWith('.xml'))) {
  const xml = readFileSync(path.join(dir, f), 'utf8');
  for (const m of xml.matchAll(/<testsuite\b([^>]*)>/g)) {
    const atr = m[1];
    const liczba = (k) => Number((new RegExp(`\\b${k}="(\\d+)"`).exec(atr) ?? [0, 0])[1]);
    const nazwa = (/\bname="([^"]*)"/.exec(atr) ?? [])[1] || f;
    const k = { klasa: nazwa, tests: liczba('tests'), failures: liczba('failures'), errors: liczba('errors'), skipped: liczba('skipped') };
    if (!k.tests && !k.failures && !k.errors) continue; // pusty kontener <testsuites>-podobny
    klasy.push(k);
    suma.tests += k.tests; suma.failures += k.failures; suma.errors += k.errors; suma.skipped += k.skipped;
  }
}
const status = klasy.length ? (suma.failures + suma.errors ? 'FAIL' : 'PASS') : 'BRAK_RAPORTOW';
console.log(JSON.stringify({ ...suma, status, klasy: klasy.map((k) => `${k.klasa.slice(0, 60)}:${k.tests}/${k.failures}/${k.errors}`) }));
process.exit(status === 'PASS' ? 0 : status === 'FAIL' ? 1 : 2);
