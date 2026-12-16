// pack.mjs - sklada pluginy Claude Code ze zrodel orkiestratora (E011, ADR 0010).
// Uzycie:
//   node scripts/pack.mjs            zbuduj plugins/ i .claude-plugin/marketplace.json dla wersji z VERSION
//   node scripts/pack.mjs --check    sprawdz, czy plugins/ odpowiada zrodlom (exit 1, gdy nieaktualne)
// Zrodla zostaja tam, gdzie byly (.claude/agents, .claude/skills, .claude/hooks, kontrakty, policies, mcp): to jedyne miejsce edycji.
// plugins/ jest wynikiem pakowania, ale lezy w Git, bo przypieta wersja (tag -> runtime/orchestrator/<wersja>) musi go zawierac.
// Trzy pluginy (docs: plugins, plugins-reference): asf-core (hooki, kontrakty, procedury), asf-profil-java (role + skille Java),
// asf-profil-angular (od 0.19.0, ADR 0019: role z .claude/agents/angular/ + skille angular, testy-angular, review-angular; Claude Code skanuje
// .claude/agents/ rekurencyjnie, tozsamosc daje pole name, wiec role obu profili maja te same nazwy w osobnych podkatalogach).
// Po spakowaniu Claude Code nadaje nazwy z przedrostkiem pluginu (docs: components):
//   skill  testy-java            -> /asf-profil-java:testy-java
//   rola   developer             -> asf-profil-java:developer
// Serwer MCP NIE jedzie w pluginie: launcher uzywa --strict-mcp-config (ADR 0009), a ten tryb wylacza takze serwery z pluginow
// (sprawdzone 27.11.2026 na 2.1.332: mcp_servers = []). Serwer zostaje w .mcp.json orkiestratora i idzie przez --mcp-config jak w 0.8.
// Kod wyjscia: 0 ok, 1 nieaktualne (--check), 2 blad.
import { existsSync, readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync, statSync, cpSync, mkdtempSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const check = process.argv.includes('--check');
const p = (...a) => path.join(root, ...a);
const czytaj = (...a) => readFileSync(p(...a), 'utf8');
const wersja = czytaj('VERSION').trim();
const meta = JSON.parse(czytaj('orchestrator.json'));
export const CORE = 'asf-core', JAVA = 'asf-profil-java', ANGULAR = 'asf-profil-angular';
export const nazwaKatalogu = (w) => `asf-${w.replace(/\./g, '-')}`; // marketplace z wersja w nazwie: projekt przypina sie do konkretnego wydania
const ROLE = /analityk|developer|tester|reviewer/;
const HOOKI_PROFILU_JAVA = ['talerz-na-przejsciu.mjs']; // uruchamia Mavena i skrypt skilla testy-java, wiec nalezy do profilu
const HOOKI_REPO = ['chron-wersje.mjs']; // hook samego repozytorium orkiestratora, nie sesji projektow

function buduj(out) {
  const zapisz = (rel, tresc) => { const f = path.join(out, rel); mkdirSync(path.dirname(f), { recursive: true }); writeFileSync(f, tresc.replace(/\r\n/g, '\n')); };
  const kopiuj = (zrodlo, rel) => { const f = path.join(out, rel); mkdirSync(path.dirname(f), { recursive: true }); statSync(p(zrodlo)).isDirectory() ? cpSync(p(zrodlo), f, { recursive: true }) : zapisz(rel, czytaj(zrodlo)); };
  const manifest = (nazwa, opis) => JSON.stringify({ name: nazwa, version: wersja, description: opis, author: { name: 'AI Software Factory' }, engines: { 'claude-code': `>=${meta.claude_min_version}` } }, null, 2) + '\n';
  const polecenie = (plik) => `node "\${CLAUDE_PLUGIN_ROOT}/hooks/${plik}"`;

  // --- asf-core ---
  const core = `plugins/${CORE}`;
  zapisz(`${core}/.claude-plugin/plugin.json`, manifest(CORE, 'Rdzen orkiestratora: hooki (kontrakty rol, bramka czlowieka, semafory, dziennik audytu) i procedura delegowania.'));
  zapisz(`${core}/VERSION`, wersja + '\n');
  for (const h of readdirSync(p('.claude', 'hooks')).filter((f) => f.endsWith('.mjs') && !HOOKI_REPO.includes(f) && !HOOKI_PROFILU_JAVA.includes(f))) kopiuj(`.claude/hooks/${h}`, `${core}/hooks/${h}`);
  // hooks.json powstaje z sekcji hooks polityki (jedno zrodlo): sciezki -> ${CLAUDE_PLUGIN_ROOT}, matchery -> nazwy z przedrostkiem pluginu
  const pol = JSON.parse(czytaj('policies', 'project-base.json'));
  const hooksCore = {}, hooksJava = {};
  for (const [zdarzenie, grupy] of Object.entries(pol.hooks ?? {})) for (const g of grupy) {
    const dla = (lista, cel) => { if (!lista.length) return; (cel[zdarzenie] ??= []).push({ ...(g.matcher ? { matcher: ROLE.test(g.matcher) ? `(.*:)?(${g.matcher})` : g.matcher } : {}), hooks: lista.map((h) => ({ ...h, command: polecenie(/([\w-]+\.mjs)/.exec(h.command)[1]) })) }); };
    const plik = (h) => /([\w-]+\.mjs)/.exec(h.command ?? '')?.[1] ?? '';
    dla(g.hooks.filter((h) => !HOOKI_PROFILU_JAVA.includes(plik(h))), hooksCore);
    dla(g.hooks.filter((h) => HOOKI_PROFILU_JAVA.includes(plik(h))), hooksJava);
  }
  zapisz(`${core}/hooks/hooks.json`, JSON.stringify({ hooks: hooksCore }, null, 2) + '\n');
  kopiuj('kontrakty', `${core}/kontrakty`);
  kopiuj('policies/delegowanie.md', `${core}/policies/delegowanie.md`);
  kopiuj('policies/zespol.md', `${core}/policies/zespol.md`);

  // --- asf-profil-java: role i skille dla Java/Spring Boot ---
  const java = `plugins/${JAVA}`;
  zapisz(`${java}/.claude-plugin/plugin.json`, manifest(JAVA, 'Profil Java/Spring Boot: role analityk, developer, tester, reviewer oraz skille java-spring, testy-java, review-java.'));
  for (const a of readdirSync(p('.claude', 'agents')).filter((f) => f.endsWith('.md'))) zapisz(`${java}/agents/${a}`, czytaj('.claude', 'agents', a).replace(/^skills:\s*(.*)$/m, (_, l) => 'skills: ' + l.split(',').map((s) => `${JAVA}:${s.trim()}`).join(', '))); // skille roli pod pelna nazwa z przedrostkiem pluginu
  for (const s of ['java-spring', 'testy-java', 'review-java']) kopiuj(`.claude/skills/${s}`, `${java}/skills/${s}`);
  for (const h of HOOKI_PROFILU_JAVA) kopiuj(`.claude/hooks/${h}`, `${java}/hooks/${h}`);
  zapisz(`${java}/hooks/hooks.json`, JSON.stringify({ hooks: hooksJava }, null, 2) + '\n');

  // --- asf-profil-angular: role i skille dla Angular (0.19.0) ---
  const ng = `plugins/${ANGULAR}`;
  zapisz(`${ng}/.claude-plugin/plugin.json`, manifest(ANGULAR, 'Profil Angular: role analityk, developer, tester, reviewer oraz skille angular, testy-angular, review-angular.'));
  for (const a of readdirSync(p('.claude', 'agents', 'angular')).filter((f) => f.endsWith('.md'))) zapisz(`${ng}/agents/${a}`, czytaj('.claude', 'agents', 'angular', a).replace(/^skills:\s*(.*)$/m, (_, l) => 'skills: ' + l.split(',').map((s) => `${ANGULAR}:${s.trim()}`).join(', ')));
  for (const s of ['angular', 'testy-angular', 'review-angular']) kopiuj(`.claude/skills/${s}`, `${ng}/skills/${s}`);

  // --- katalog pluginow (docs: plugin-marketplaces): sciezki wzgledne, wersja = VERSION ---
  zapisz('.claude-plugin/marketplace.json', JSON.stringify({ name: nazwaKatalogu(wersja), owner: { name: 'AI Software Factory' }, metadata: { description: `Orkiestrator AI Software Factory ${wersja}` }, plugins: [CORE, JAVA, ANGULAR].map((n) => ({ name: n, source: `./plugins/${n}`, version: wersja })) }, null, 2) + '\n');
}

const lista = (dir, baza = dir) => (existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? lista(path.join(dir, e.name), baza) : [path.relative(baza, path.join(dir, e.name)).replace(/\\/g, '/')])) : []);
const porownaj = (a, b) => {
  const roznice = [];
  for (const sub of ['plugins', '.claude-plugin']) {
    const la = lista(path.join(a, sub)).sort(), lb = lista(path.join(b, sub)).sort();
    for (const f of new Set([...la, ...lb])) {
      if (!la.includes(f)) roznice.push(`${sub}/${f}: brak w repozytorium`); else if (!lb.includes(f)) roznice.push(`${sub}/${f}: zbedny w repozytorium`);
      else if (readFileSync(path.join(a, sub, f), 'utf8').replace(/\r\n/g, '\n') !== readFileSync(path.join(b, sub, f), 'utf8').replace(/\r\n/g, '\n')) roznice.push(`${sub}/${f}: rozni sie od zrodel`);
    }
  }
  return roznice;
};

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (check) {
      const tmp = mkdtempSync(path.join(os.tmpdir(), 'asf-pack-'));
      buduj(tmp);
      const r = porownaj(root, tmp); rmSync(tmp, { recursive: true, force: true });
      if (r.length) { console.error(`pack: plugins/ NIEAKTUALNE wzgledem zrodel (${r.length}):`); for (const x of r.slice(0, 12)) console.error('  ' + x); console.error('pack: uruchom node scripts/pack.mjs'); process.exit(1); }
      console.log(`pack: plugins/ aktualne (wersja ${wersja}, katalog ${nazwaKatalogu(wersja)})`);
    } else {
      rmSync(p('plugins'), { recursive: true, force: true });
      buduj(root);
      console.log(`pack: ${wersja} -> plugins/${CORE}, plugins/${JAVA}, plugins/${ANGULAR} · katalog ${nazwaKatalogu(wersja)} (.claude-plugin/marketplace.json) · ${lista(p('plugins')).length} plikow`);
    }
  } catch (e) { console.error(`pack: ${e.message}`); process.exit(2); }
}
