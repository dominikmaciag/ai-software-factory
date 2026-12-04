// sekrety.mjs - straznik Security/Secret (E019, ADR 0018): skan plikow zmienionych w repozytorium (git status) pod katem kluczy, tokenow i hasel.
// Deterministyczny, bez zaleznosci. Uzycie: node guardians/sekrety.mjs <katalog projektu> [--wszystko]  (domyslnie tylko zmienione i nowe pliki)
// Wyjscie: JSON { status: PASS|FAIL, pliki, trafienia: [{ plik, linia, wzorzec, fragment (zamaskowany) }] }. Kod wyjscia 0 PASS, 1 FAIL.
import { readFileSync, existsSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const dir = path.resolve(process.argv[2] ?? '.');
const wszystko = process.argv.includes('--wszystko');
const WZORCE = [
  ['klucz Anthropic', /sk-ant-[A-Za-z0-9_-]{8,}/],
  ['klucz OpenAI', /sk-[A-Za-z0-9]{20,}/],
  ['token GitHub', /gh[pousr]_[A-Za-z0-9]{20,}/],
  ['token GitLab', /glpat-[A-Za-z0-9_-]{15,}/],
  ['klucz AWS', /AKIA[0-9A-Z]{16}/],
  ['klucz prywatny', /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/],
  ['haslo w kodzie', /(password|passwd|haslo|secret|apiKey|api_key|token)\s*[:=]\s*["'][^"']{6,}["']/i],
  ['adres z haslem', /[a-z]+:\/\/[^\s/:]+:[^\s/@]+@/i],
];
const WYKLUCZ = /(^|\/)(target|node_modules|\.git|\.mvn)(\/|$)|\.(png|jpg|jpeg|gif|mp3|mp4|jar|class|zip)$/i;
const TESTOWE = /(^|\/)(src\/test|test|tests|fixtures|example)(\/|$)/;

let pliki = [];
if (wszystko) { const r = spawnSync('git', ['ls-files'], { cwd: dir, encoding: 'utf8' }); pliki = (r.stdout ?? '').split(/\r?\n/).filter(Boolean); }
else { const r = spawnSync('git', ['status', '--porcelain', '--untracked-files=all'], { cwd: dir, encoding: 'utf8' }); pliki = String(r.stdout ?? '').split(/\r?\n/).filter((l) => l.trim()).map((l) => (/^(..)\s(.*)$/.exec(l) ?? [])[2]).filter(Boolean).map((p) => p.replace(/^"|"$/g, '')); }
pliki = pliki.filter((p) => !WYKLUCZ.test(p)).filter((p) => existsSync(path.join(dir, p)) && statSync(path.join(dir, p)).isFile());
const trafienia = [];
for (const p of pliki) {
  let tekst; try { tekst = readFileSync(path.join(dir, p), 'utf8'); } catch { continue; }
  if (tekst.includes('\0')) continue;
  tekst.split(/\r?\n/).forEach((linia, i) => { for (const [nazwa, re] of WZORCE) { const m = re.exec(linia); if (m) { const f = m[0]; trafienia.push({ plik: p, linia: i + 1, wzorzec: nazwa, fragment: f.length > 12 ? f.slice(0, 8) + '…' + f.slice(-3) : f, testowy: TESTOWE.test(p) }); } } });
}
const status = trafienia.length ? 'FAIL' : 'PASS';
console.log(JSON.stringify({ status, pliki: pliki.length, zakres: wszystko ? 'wszystkie sledzone' : 'zmienione i nowe', trafienia }, null, 1));
process.exit(status === 'PASS' ? 0 : 1);
