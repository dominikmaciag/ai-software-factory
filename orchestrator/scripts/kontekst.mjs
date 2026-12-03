// kontekst.mjs - kontekst projektu: co agent dostanie i co naprawde dostal (E014, ADR 0013).
// Uzycie:
//   node scripts/kontekst.mjs <projekt>                 plan kontekstu: co zaladuje sie na starcie, przy pliku i na zadanie
//   node scripts/kontekst.mjs <projekt> <sesja|ostatnia> to samo z dziennika sesji: co naprawde sie zaladowalo i dlaczego
// Trzy poziomy:
//   ZAWSZE     CLAUDE.md projektu i reguly bez pola paths (start sesji); docs: takze pliki z katalogow NAD projektem
//   PRZY PLIKU reguly .claude/rules z polem paths i CLAUDE.md w podkatalogach (wchodza, gdy agent dotyka pasujacego pliku)
//   NA ZADANIE dokumenty wskazane w sekcji "Dokumentacja" pliku CLAUDE.md (agent czyta je, gdy zadanie ich dotyczy)
// Kod wyjscia: 0 kontekst czysty, 2 plik instrukcji spoza projektu (plan albo dziennik) lub blad argumentow.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { czytajRejestr } from '../.claude/hooks/routing.mjs';
import { instrukcjeNadProjektem, wKatalogu, norm } from '../.claude/hooks/izolacja.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [projekt, sesjaArg] = process.argv.slice(2);
if (!projekt) { console.log('Uzycie: node scripts/kontekst.mjs <projekt> [sesja|ostatnia]\n  np. node scripts/kontekst.mjs zamowienia-demo'); process.exit(2); }
const rejestr = czytajRejestr(path.join(root, 'registry', 'projects.yaml'));
const wpis = rejestr[projekt];
if (!wpis) { console.error(`kontekst: projekt "${projekt}" nie istnieje w rejestrze (dostepne: ${Object.keys(rejestr).join(', ')})`); process.exit(2); }
const dir = path.resolve(root, wpis.path);
const rel = (p) => (wKatalogu(p, dir) ? path.relative(dir, p).replace(/\\/g, '/') || '.' : norm(p));
const linie = (p) => readFileSync(p, 'utf8').split(/\r?\n/).length;
let obce = 0;

/** reguly projektu: { plik, paths | null } */
function reguly() {
  const d = path.join(dir, '.claude', 'rules'); if (!existsSync(d)) return [];
  const wynik = [];
  const skan = (k) => { for (const e of readdirSync(k, { withFileTypes: true })) { const f = path.join(k, e.name); if (e.isDirectory()) skan(f); else if (e.name.endsWith('.md')) { const t = readFileSync(f, 'utf8'); const fm = /^---\r?\n([\s\S]*?)\r?\n---/.exec(t); const paths = fm ? [...fm[1].matchAll(/^\s*-\s*["']?([^"'\r\n]+)["']?\s*$/gm)].map((m) => m[1].trim()) : []; wynik.push({ plik: f, paths: fm && /^paths:/m.test(fm[1]) ? paths : null }); } } };
  skan(d); return wynik;
}
/** CLAUDE.md w podkatalogach projektu (ladowane na zadanie, gdy agent tam zajrzy) */
function zagniezdzone() {
  const wynik = [];
  const skan = (k, gl) => { if (gl > 6) return; for (const e of readdirSync(k, { withFileTypes: true })) { if (!e.isDirectory() || ['.git', 'target', 'node_modules', '.claude', '.mvn'].includes(e.name)) continue; const f = path.join(k, e.name); if (existsSync(path.join(f, 'CLAUDE.md'))) wynik.push(path.join(f, 'CLAUDE.md')); skan(f, gl + 1); } };
  skan(dir, 0); return wynik;
}
/** dokumenty wskazane w sekcji "Dokumentacja" pliku CLAUDE.md: `docs/...md` */
function dokumenty() {
  const p = path.join(dir, 'CLAUDE.md'); if (!existsSync(p)) return [];
  const t = readFileSync(p, 'utf8'); const i = t.search(/^##\s+Dokumentacja/m); if (i < 0) return [];
  const sekcja = t.slice(i).split(/\r?\n(?=##\s)/)[0];
  return [...sekcja.matchAll(/`([\w./-]+\.md)`\s*:?\s*([^\r\n]*)/g)].map((m) => ({ plik: m[1], kiedy: m[2].trim(), jest: existsSync(path.join(dir, m[1])) }));
}

if (!sesjaArg) {
  console.log(`kontekst: PLAN dla ${projekt} · ${norm(dir)}`);
  console.log('ZAWSZE (start sesji):');
  const cm = path.join(dir, 'CLAUDE.md');
  if (existsSync(cm)) { const n = linie(cm); console.log(`  projekt   CLAUDE.md · ${n} linii${n > 200 ? ' · UWAGA: ponad 200 linii (docs: dluzsze pliki sa gorzej sluchane)' : ''}`); }
  else console.log('  projekt   BRAK CLAUDE.md (bootstrap dodaje go z szablonu)');
  if (existsSync(path.join(dir, 'CLAUDE.local.md'))) console.log('  projekt   CLAUDE.local.md');
  const R = reguly();
  for (const r of R.filter((x) => !x.paths)) console.log(`  projekt   ${rel(r.plik)} · regula bez paths`);
  const nad = instrukcjeNadProjektem(dir);
  for (const p of nad) { console.log(`  OBCY      ${p} · lezy NAD projektem, wiec trafi do kazdej sesji pod tym katalogiem`); obce++; }
  console.log('PRZY PLIKU (gdy agent dotknie pasujacego pliku):');
  const lazy = [...R.filter((x) => x.paths).map((r) => `  regula    ${rel(r.plik)} · paths: ${r.paths.join(', ')}`), ...zagniezdzone().map((p) => `  podkatalog ${rel(p)}`)];
  console.log(lazy.length ? lazy.join('\n') : '  (brak)');
  console.log('NA ZADANIE (dokumenty wskazane w CLAUDE.md, sekcja Dokumentacja):');
  const D = dokumenty();
  console.log(D.length ? D.map((d) => `  dokument  ${d.plik}${d.jest ? '' : ' · BRAK PLIKU'} · ${d.kiedy}`).join('\n') : '  (brak)');
  console.log(obce ? `kontekst: IZOLACJA NARUSZONA: ${obce} ${obce === 1 ? 'plik instrukcji lezy' : 'pliki instrukcji leza'} poza projektem` : 'kontekst: izolacja ok (nad projektem nie ma plikow instrukcji)');
  process.exit(obce ? 2 : 0);
}

// ---------- z dziennika sesji ----------
const adir = path.resolve(root, '..', 'runtime', projekt, 'audyt');
if (!existsSync(adir)) { console.error(`kontekst: brak dziennika: ${adir}`); process.exit(2); }
const pliki = readdirSync(adir).filter((f) => f.endsWith('.jsonl'));
const plik = sesjaArg === 'ostatnia' ? pliki.map((f) => ({ f, m: statSync(path.join(adir, f)).mtimeMs })).sort((a, b) => b.m - a.m)[0]?.f : `${sesjaArg}.jsonl`;
if (!plik || !existsSync(path.join(adir, plik))) { console.error(`kontekst: brak dziennika sesji ${sesjaArg}`); process.exit(2); }
const wpisy = readFileSync(path.join(adir, plik), 'utf8').split(/\r?\n/).filter(Boolean).map((l) => JSON.parse(l));
const zal = wpisy.filter((w) => w.zdarzenie === 'InstructionsLoaded');
const POWOD = { session_start: 'start sesji', path_glob_match: 'przy pliku', nested_traversal: 'podkatalog', include: 'import', compact: 'po kompakcji' };
console.log(`kontekst: DZIENNIK ${plik.replace('.jsonl', '')} · ${projekt} · zaladowane instrukcje: ${zal.length}`);
const widziane = new Set();
for (const w of zal) {
  const klucz = `${w.plik}|${w.powod}|${w.agent_type}`; if (widziane.has(klucz)) continue; widziane.add(klucz);
  if (w.czyj === 'OBCY') obce++;
  console.log(`  ${w.czas.slice(11, 19)}  ${(w.czyj ?? '?').padEnd(10)} ${(POWOD[w.powod] ?? w.powod ?? '?').padEnd(12)} ${w.agent_type.padEnd(28)} ${rel(w.plik)}${w.wyzwalacz ? '  <- ' + rel(w.wyzwalacz) : ''}`);
}
const D = dokumenty();
const odczyty = wpisy.filter((w) => w.zdarzenie === 'PostToolUse' && w.narzedzie === 'Read' && typeof w.cel === 'string');
console.log('NA ZADANIE (dokumenty z mapy, przeczytane w tej sesji):');
if (!D.length) console.log('  (CLAUDE.md nie ma sekcji Dokumentacja)');
for (const d of D) { const kto = [...new Set(odczyty.filter((o) => norm(o.cel).toLowerCase().endsWith('/' + d.plik.toLowerCase())).map((o) => o.agent_type))]; console.log(`  ${kto.length ? 'przeczytany' : 'pominiety  '}  ${d.plik}${kto.length ? ' · ' + kto.join(', ') : ''}`); }
console.log(obce ? `kontekst: IZOLACJA NARUSZONA: ${obce} ${obce === 1 ? 'plik instrukcji spoza projektu wszedl' : 'pliki instrukcji spoza projektu weszly'} do sesji` : 'kontekst: izolacja ok (wszystkie instrukcje z projektu albo z zakresu uzytkownika)');
process.exit(obce ? 2 : 0);
