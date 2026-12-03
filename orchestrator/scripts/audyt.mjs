// audyt.mjs - podsumowanie dziennika audytu sesji (czarna skrzynka, E008).
// Uzycie: node scripts/audyt.mjs <projekt> [session_id]   (bez session_id: ostatnio zmieniony dziennik)
// Wypisuje: liczbe zdarzen, wywolan narzedzi, odmow (deny), zapisanych plikow, zdarzenia subagentow; liste odmow i zmian.
// Kod wyjscia: 0 ok, 2 brak dziennika.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [projekt, sesjaArg] = process.argv.slice(2);
const blad = (m) => { console.error(`audyt: ${m}`); process.exit(2); };
if (!projekt) blad('uzycie: node scripts/audyt.mjs <projekt> [session_id]');
const dir = path.resolve(root, '..', 'runtime', projekt, 'audyt');
if (!existsSync(dir)) blad(`brak dziennika: ${dir}`);
const pliki = readdirSync(dir).filter((f) => f.endsWith('.jsonl'));
if (!pliki.length) blad('brak plikow dziennika');
const plik = sesjaArg ? `${sesjaArg}.jsonl` : pliki.map((f) => ({ f, m: statSync(path.join(dir, f)).mtimeMs })).sort((a, b) => b.m - a.m)[0].f;
if (!existsSync(path.join(dir, plik))) blad(`brak dziennika sesji ${sesjaArg}`);
const wpisy = readFileSync(path.join(dir, plik), 'utf8').split(/\r?\n/).filter(Boolean).map((l) => JSON.parse(l));

const licz = (f) => wpisy.filter(f).length;
const odmowy = wpisy.filter((w) => w.decyzja === 'deny');
const zmiany = wpisy.filter((w) => w.zmiana);
const agenci = [...new Set(wpisy.map((w) => w.agent_type))];
const mcp = wpisy.filter((w) => typeof w.narzedzie === 'string' && w.narzedzie.startsWith('mcp__') && w.zdarzenie !== 'PreToolUse'); // E010: tasma bilingowa centrali
console.log(`Dziennik: ${plik.replace('.jsonl', '')} · ${wpisy.length} zdarzen · ${wpisy[0]?.czas ?? '?'} -> ${wpisy.at(-1)?.czas ?? '?'}`);
console.log(`narzedzia: ${licz((w) => w.zdarzenie === 'PostToolUse')} ok · ${licz((w) => w.zdarzenie === 'PostToolUseFailure')} bledow · odmowy hookow: ${odmowy.length} · zapisane pliki: ${zmiany.length}`);
console.log(`subagenci: start ${licz((w) => w.zdarzenie === 'SubagentStart')} · stop ${licz((w) => w.zdarzenie === 'SubagentStop')} · agenci w dzienniku: ${agenci.join(', ')} · SessionEnd: ${licz((w) => w.zdarzenie === 'SessionEnd')}`);
console.log(`MCP: ${mcp.length} wywolan${mcp.length ? ' (' + [...new Set(mcp.map((w) => w.serwer ?? '?'))].join(', ') + ')' : ''} · bledy narzedzi MCP: ${mcp.filter((w) => w.blad).length} · rozlaczenia wlasny-projekt: ${odmowy.filter((o) => o.hook === 'wlasny-projekt').length}`);
{ const ins = wpisy.filter((w) => w.zdarzenie === 'InstructionsLoaded'); if (ins.length) console.log(`instrukcje: ${ins.length} zaladowan · z projektu: ${ins.filter((w) => w.czyj === 'projekt').length} · uzytkownika: ${ins.filter((w) => w.czyj === 'uzytkownik').length} · OBCE: ${ins.filter((w) => w.czyj === 'OBCY').length} (szczegoly: node scripts/kontekst.mjs ${projekt} ${plik.replace('.jsonl', '')})`); }
for (const m of mcp) console.log(`  MCP   ${m.czas.slice(11, 19)}  ${m.agent_type}  ${m.narzedzie}  ${m.argumenty ?? ''}${m.blad ? '  BLAD: ' + m.blad : ''}`);
for (const o of odmowy) console.log(`  DENY  ${o.czas.slice(11, 19)}  ${o.agent_type}  ${o.narzedzie}  ${o.plik ?? o.polecenie ?? o.projekt ?? ''}  (${o.hook})`);
for (const z of zmiany) console.log(`  ZAPIS ${z.czas.slice(11, 19)}  ${z.agent_type}  ${z.narzedzie}  ${z.cel ?? ''}`);
