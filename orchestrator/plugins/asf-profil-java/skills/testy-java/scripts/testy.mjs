// testy.mjs - podsumowanie wynikow testow Maven (surefire) w jednej linii JSON. Uzycie: node testy.mjs <katalog projektu>
// Skrypt skilla testy-java: wykonywany, nie ladowany do kontekstu; do rozmowy wraca tylko JSON (zamiast dziesiatek linii logu).
// Kod wyjscia: 0 gdy PASS, 1 gdy FAIL, 2 gdy brak raportow (testy sie nie uruchomily).
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const projekt = path.resolve(process.argv[2] ?? '.');
const dir = path.join(projekt, 'target', 'surefire-reports');
if (!existsSync(dir)) { console.log(JSON.stringify({ tests: 0, failures: 0, errors: 0, skipped: 0, status: 'BRAK_RAPORTOW', katalog: dir.replace(/\\/g, '/') })); process.exit(2); }
const suma = { tests: 0, failures: 0, errors: 0, skipped: 0 };
const klasy = [];
for (const f of readdirSync(dir).filter((x) => x.startsWith('TEST-') && x.endsWith('.xml'))) {
  const xml = readFileSync(path.join(dir, f), 'utf8');
  const m = /<testsuite[^>]*\bname="([^"]+)"[^>]*\btests="(\d+)"[^>]*\berrors="(\d+)"[^>]*\bskipped="(\d+)"[^>]*\bfailures="(\d+)"/.exec(xml) ?? /<testsuite[^>]*\bname="([^"]+)"[^>]*/.exec(xml);
  if (!m) continue;
  const liczba = (k) => Number((new RegExp(`\\b${k}="(\\d+)"`).exec(xml.slice(0, 2000)) ?? [0, 0])[1]);
  const k = { klasa: m[1], tests: liczba('tests'), failures: liczba('failures'), errors: liczba('errors'), skipped: liczba('skipped') };
  klasy.push(k);
  suma.tests += k.tests; suma.failures += k.failures; suma.errors += k.errors; suma.skipped += k.skipped;
}
const status = klasy.length ? (suma.failures + suma.errors ? 'FAIL' : 'PASS') : 'BRAK_RAPORTOW';
console.log(JSON.stringify({ ...suma, status, klasy: klasy.map((k) => `${k.klasa}:${k.tests}/${k.failures}/${k.errors}`) }));
process.exit(status === 'PASS' ? 0 : status === 'FAIL' ? 1 : 2);
