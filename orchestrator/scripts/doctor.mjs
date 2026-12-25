// doctor.mjs - walidacja konfiguracji repozytorium orkiestratora (E002: wersja minimalna, E003: rejestr i polityka, E004: tagi wersji, kotwice sciezek, wersja Claude Code; rozbudowa w E063).
// Uzycie: node scripts/doctor.mjs [--kontekst]
//   bez flag     pelny raport, exit 1 gdy sa blokery
//   --kontekst   jedna linia dla hooka SessionStart (trafia do kontekstu sesji), zawsze exit 0
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const kontekst = process.argv.includes('--kontekst');
const wyniki = []; // { nazwa, status: 'PASS'|'WARN'|'FAIL', info }
const ok = (nazwa, info = '') => wyniki.push({ nazwa, status: 'PASS', info });
const warn = (nazwa, info) => wyniki.push({ nazwa, status: 'WARN', info });
const fail = (nazwa, info) => wyniki.push({ nazwa, status: 'FAIL', info });
const p = (...s) => path.join(root, ...s);
const czytaj = (f) => readFileSync(p(f), 'utf8');
const tagIstnieje = (tag) => spawnSync('git', ['tag', '-l', tag], { cwd: root, encoding: 'utf8' }).stdout.trim() === tag;
const sprawdzSkladnie = (skrypt) => spawnSync(process.execPath, ['--check', p(skrypt)], { encoding: 'utf8' }).status === 0;

// 1. VERSION: SemVer
let wersja = null;
if (!existsSync(p('VERSION'))) fail('VERSION', 'brak pliku');
else {
  wersja = czytaj('VERSION').trim();
  /^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(wersja) ? ok('VERSION', wersja) : fail('VERSION', `nie jest SemVer: "${wersja}"`);
}

// 2. CLAUDE.md: istnieje, <= 200 linii, importy @plik wskazuja na istniejace pliki
if (!existsSync(p('CLAUDE.md'))) fail('CLAUDE.md', 'brak pliku');
else {
  const tresc = czytaj('CLAUDE.md');
  const linie = tresc.split('\n').length;
  linie <= 200 ? ok('CLAUDE.md', `${linie} linii`) : warn('CLAUDE.md', `${linie} linii (zalecane <= 200)`);
  const importy = [...tresc.matchAll(/^@([^\s`]+)/gm)].map((m) => m[1]);
  for (const imp of importy) if (!existsSync(p(imp))) fail('CLAUDE.md import', `@${imp} nie istnieje`);
}

// 3. settings.json: poprawny JSON, hooki wskazuja na istniejace skrypty, ktore przechodza node --check
let settings = null;
try {
  settings = JSON.parse(czytaj('.claude/settings.json'));
  ok('.claude/settings.json', 'poprawny JSON');
} catch (e) {
  fail('.claude/settings.json', `niepoprawny JSON: ${e.message.split('\n')[0]}`);
}
if (settings?.hooks) {
  for (const [zdarzenie, grupy] of Object.entries(settings.hooks)) {
    for (const grupa of grupy) for (const h of grupa.hooks ?? []) {
      if (h.type !== 'command') continue;
      const m = /node\s+"?([^\s"]+\.mjs)"?/.exec(h.command ?? '');
      if (!m) { warn(`hook ${zdarzenie}`, `polecenie bez skryptu .mjs: ${h.command}`); continue; }
      const skrypt = m[1].replace(/^\$CLAUDE_PROJECT_DIR\//, '');
      if (m[1].includes('$CLAUDE_PROJECT_DIR')) warn(`hook ${zdarzenie}`, '$CLAUDE_PROJECT_DIR nie jest rozwijany na Windows; uzyj sciezki wzglednej');
      if (!existsSync(p(skrypt))) { fail(`hook ${zdarzenie}`, `brak skryptu ${skrypt}`); continue; }
      sprawdzSkladnie(skrypt) ? ok(`hook ${zdarzenie}`, skrypt) : fail(`hook ${zdarzenie}`, `${skrypt}: blad skladni -> hook zakonczy sie exit 1 i NIE zablokuje`);
    }
  }
}

// 4. rules/*.md: frontmatter paths (jesli jest) to lista stringow
const rulesDir = p('.claude', 'rules');
if (existsSync(rulesDir)) {
  for (const f of readdirSync(rulesDir).filter((x) => x.endsWith('.md'))) {
    const tresc = czytaj(`.claude/rules/${f}`);
    const fm = /^---\r?\n([\s\S]*?)\r?\n---/.exec(tresc);
    if (!fm) { ok(`rule ${f}`, 'zawsze ladowana'); continue; }
    const paths = [...fm[1].matchAll(/^\s*-\s*"?([^"\r\n]+)"?\s*$/gm)].map((m) => m[1].trim());
    if (!/^paths:/m.test(fm[1])) warn(`rule ${f}`, 'frontmatter bez paths');
    else if (!paths.length) fail(`rule ${f}`, 'paths jest puste');
    else ok(`rule ${f}`, `paths: ${paths.join(', ')}`);
  }
} else warn('.claude/rules', 'brak katalogu');

// 5. .mcp.json: poprawny JSON z mcpServers
if (existsSync(p('.mcp.json'))) {
  try { const j = JSON.parse(czytaj('.mcp.json')); j.mcpServers ? ok('.mcp.json', `${Object.keys(j.mcpServers).length} serwerow`) : fail('.mcp.json', 'brak klucza mcpServers'); }
  catch (e) { fail('.mcp.json', `niepoprawny JSON: ${e.message.split('\n')[0]}`); }
}

// 6. settings.local.json nie trafia do Git
if (existsSync(p('.gitignore'))) {
  /settings\.local\.json/.test(czytaj('.gitignore')) ? ok('.gitignore', 'settings.local.json ignorowany') : fail('.gitignore', 'brak wpisu .claude/settings.local.json');
} else fail('.gitignore', 'brak pliku');

// 7. katalogi zadeklarowane w CLAUDE.md istnieja
for (const d of ['.claude/hooks', '.claude/rules', 'scripts', 'registry', 'docs/decisions', 'policies']) {
  existsSync(p(d)) && statSync(p(d)).isDirectory() ? ok(`katalog ${d}`) : fail(`katalog ${d}`, 'brak');
}

// 8. rejestr projektow (E003): kazdy wpis ma istniejaca sciezke, profil i wersje orkiestratora
if (existsSync(p('registry', 'projects.yaml'))) {
  let biezacy = null;
  const wpisy = {};
  for (const linia of czytaj('registry/projects.yaml').split(/\r?\n/)) {
    const m2 = /^  ([\w-]+):\s*$/.exec(linia);
    const m4 = /^    ([\w_]+):\s*'?([^'#]+?)'?\s*(#.*)?$/.exec(linia);
    if (m2) { biezacy = m2[1]; wpisy[biezacy] = {}; }
    else if (m4 && biezacy) wpisy[biezacy][m4[1]] = m4[2].trim();
  }
  if (!Object.keys(wpisy).length) warn('registry', 'brak projektow');
  for (const [id, w] of Object.entries(wpisy)) {
    if (!w.path || !existsSync(p(w.path))) { fail(`registry ${id}`, `sciezka nie istnieje: ${w.path}`); continue; }
    if (!w.profile) warn(`registry ${id}`, 'brak profilu');
    const pin = w.orchestrator_version;
    if (!pin) warn(`registry ${id}`, 'brak orchestrator_version (pinning)');
    else if (pin === 'latest') warn(`registry ${id}`, 'latest = bez pinningu: sesja dostanie biezacy checkout, kazda zmiana orkiestratora dziala natychmiast');
    else if (!/^\d+\.\d+\.\d+$/.test(pin)) fail(`registry ${id}`, `orchestrator_version nie jest SemVer: ${pin}`);
    else if (!tagIstnieje(`v${pin}`)) fail(`registry ${id}`, `przypiety do ${pin}, ale tag v${pin} nie istnieje (ASF_RELEASE=1 node scripts/release.mjs ...)`);
    else ok(`registry ${id}`, `${w.path} · ${w.profile ?? '?'} · v${pin}${pin !== wersja ? ' (biezacy ' + wersja + ')' : ''}`);
  }
}

// 9. polityka bazowa projektow: poprawny JSON, hooki wskazuja na istniejace skrypty w orkiestratorze
if (existsSync(p('policies', 'project-base.json'))) {
  try {
    const pol = JSON.parse(czytaj('policies/project-base.json'));
    let hooki = 0;
    for (const grupy of Object.values(pol.hooks ?? {})) for (const g of grupy) for (const h of g.hooks ?? []) {
      hooki++;
      const m = /node\s+"?\$\{ORCHESTRATOR\}\/([^\s"]+\.mjs)"?/.exec(h.command ?? '');
      if (m && !existsSync(p(m[1]))) fail('policies/project-base.json', `brak skryptu ${m[1]}`);
      else if (m && !sprawdzSkladnie(m[1])) fail('policies/project-base.json', `${m[1]}: blad skladni`);
    }
    const zleKotwice = [...(pol.permissions?.allow ?? []), ...(pol.permissions?.deny ?? [])].filter((r) => /^\w+\(\/[^\/]/.test(r));
    if (zleKotwice.length) warn('policies/project-base.json', `wzorce /sciezka kotwicza sie w katalogu pliku --settings (runtime/), nie w projekcie: ${zleKotwice.join(', ')} (uzyj ./sciezka)`);
    ok('policies/project-base.json', `${(pol.permissions?.allow ?? []).length} allow · ${(pol.permissions?.deny ?? []).length} deny · ${hooki} hook`);
  } catch (e) { fail('policies/project-base.json', `niepoprawny JSON: ${e.message.split('\n')[0]}`); }
}

// 8b. rejestr a routing (E012, ADR 0011): unikalne klucze Jira, sciezki GitLab i katalogi; straznik zadania w polityce; route.mjs
{
  const { czytajRejestr: czytajRej, sprawdzRejestr } = await import('../.claude/hooks/routing.mjs');
  const ir = process.argv.indexOf('--rejestr');
  const plikRej = ir >= 0 ? path.resolve(process.argv[ir + 1] ?? '') : p('registry', 'projects.yaml');
  const rej = czytajRej(plikRej);
  const bledyRej = sprawdzRejestr(rej, { root: p() });
  if (bledyRej.length) for (const b of bledyRej) fail('rejestr routing', b);
  else ok('rejestr routing', `${Object.keys(rej).length} projekty · klucze Jira: ${Object.values(rej).map((w) => w.jira).filter(Boolean).join(', ') || 'brak'} · bez duplikatow${ir >= 0 ? ' · plik: ' + plikRej : ''}`);
  const bezId = Object.entries(rej).filter(([, w]) => !w.jira && !w.gitlab).map(([id]) => id);
  if (bezId.length) warn('rejestr routing', `projekty bez identyfikatorow (routing tylko po nazwie i sciezce): ${bezId.join(', ')}`);
  try { const pol8 = JSON.parse(czytaj('policies/project-base.json')); (pol8.hooks?.UserPromptSubmit ?? []).some((g) => (g.hooks ?? []).some((h) => /straznik-zadania\.mjs/.test(h.command ?? ''))) && existsSync(p('scripts', 'route.mjs')) ? ok('straznik zadania', 'hook UserPromptSubmit w polityce · scripts/route.mjs') : fail('straznik zadania', 'brak hooka straznik-zadania (UserPromptSubmit) w polityce albo brak scripts/route.mjs'); } catch (e) { fail('straznik zadania', e.message.split('\n')[0]); }
  // od 0.25.1: obcy numer w zleceniu czlowieka blokuje, ten sam numer w powiadomieniu o zadaniu w tle (<task-notification>) nie blokuje
  const zJira = Object.entries(rej).filter(([, w]) => w.jira);
  const obcy = zJira.find(([, w]) => w.jira !== zJira[0]?.[1].jira);
  if (obcy) {
    const hak = (prompt) => spawnSync(process.execPath, [p('.claude', 'hooks', 'straznik-zadania.mjs')], { input: JSON.stringify({ prompt }), encoding: 'utf8', env: { ...process.env, ASF_PROJECT: zJira[0][0], ASF_REJESTR: plikRej, ASF_RUNTIME: '' } }).stdout ?? '';
    const nr = `${obcy[1].jira}-1`; const blok = /"decision":"block"/.test(hak(`Zrob ${nr}`)); const pow = /"decision":"block"/.test(hak(`<task-notification>\n<result>raport cytuje ${nr}</result>\n</task-notification>`));
    blok && !pow ? ok('straznik zadania', `proba: zlecenie z ${nr} w sesji ${zJira[0][0]} zablokowane · powiadomienie o zadaniu w tle z tym numerem przepuszczone`) : fail('straznik zadania', `proba: zlecenie z ${nr} ${blok ? 'zablokowane' : 'NIE zablokowane'} · powiadomienie ${pow ? 'ZABLOKOWANE (sesja roli zostaje bez raportu)' : 'przepuszczone'}`);
  }
}

// 8c. podlaczenie projektow (E013, ADR 0012): szablon profilu istnieje, projekt ma CLAUDE.md, w projekcie nie ma kopii rol, skilli ani hookow
// (kopia = ta sama nazwa pliku co w .claude/ orkiestratora; wlasne hooki projektu sa w porzadku)
{
  const { czytajRejestr: czytajRej3 } = await import('../.claude/hooks/routing.mjs');
  const rej3 = czytajRej3(p('registry', 'projects.yaml'));
  if (!existsSync(p('scripts', 'bootstrap.mjs'))) fail('bootstrap', 'brak scripts/bootstrap.mjs');
  for (const profil of [...new Set(Object.values(rej3).map((w) => w.profile).filter(Boolean))]) {
    if (existsSync(p('templates', profil, 'CLAUDE.md'))) ok(`szablon ${profil}`, `templates/${profil}/CLAUDE.md`);
    else fail(`szablon ${profil}`, `profil uzywany w rejestrze nie ma szablonu templates/${profil}/CLAUDE.md`);
  }
  for (const [id, w] of Object.entries(rej3)) {
    if (!w.path || !existsSync(p(w.path))) continue; // brak katalogu zglasza test 8
    const braki = [];
    if (!existsSync(p(w.path, 'CLAUDE.md'))) braki.push('brak CLAUDE.md (bootstrap dodaje go z szablonu)');
    const kopie = ['agents', 'skills', 'hooks'].flatMap((d) => { if (!existsSync(p('.claude', d)) || !existsSync(p(w.path, '.claude', d))) return []; const nasze = new Set(readdirSync(p('.claude', d))); return readdirSync(p(w.path, '.claude', d)).filter((f) => nasze.has(f)).map((f) => `.claude/${d}/${f}`); });
    if (kopie.length) braki.push(`kopie plikow orkiestratora w projekcie: ${kopie.join(', ')} (role, skille i hooki maja przychodzic z paczki)`);
    if (braki.length) warn(`podlaczenie ${id}`, braki.join(' · '));
    else ok(`podlaczenie ${id}`, 'CLAUDE.md jest · 0 kopii rol, skilli i hookow');
  }
}

// 8d. izolacja kontekstu (E014, ADR 0013): nad projektem nie ma plikow instrukcji (docs: CLAUDE.md laduje sie takze z katalogow nadrzednych);
// hook zaladowane-instrukcje jest w polityce
{
  const { czytajRejestr: czytajRej4 } = await import('../.claude/hooks/routing.mjs');
  const { instrukcjeNadProjektem } = await import('../.claude/hooks/izolacja.mjs');
  for (const [id, w] of Object.entries(czytajRej4(p('registry', 'projects.yaml')))) {
    if (!w.path || !existsSync(p(w.path))) continue;
    const nad = instrukcjeNadProjektem(p(w.path));
    if (nad.length) fail(`izolacja ${id}`, `plik instrukcji nad projektem trafi do kazdej sesji: ${nad.join(', ')}`);
    else ok(`izolacja ${id}`, 'nad projektem nie ma plikow instrukcji');
  }
  try { const pol9 = JSON.parse(czytaj('policies/project-base.json')); (pol9.hooks?.InstructionsLoaded ?? []).some((g) => (g.hooks ?? []).some((h) => /zaladowane-instrukcje\.mjs/.test(h.command ?? ''))) ? ok('dziennik instrukcji', 'hook zaladowane-instrukcje na InstructionsLoaded') : fail('dziennik instrukcji', 'polityka nie ma hooka zaladowane-instrukcje na InstructionsLoaded'); } catch (e) { fail('dziennik instrukcji', e.message); }
}

// 8e. dziedziczenie ustawien (E015, ADR 0014): profil z rejestru ma plik warstwy (tylko allow), fabryka ma deny, modul warstw sklada sie bez ostrzezen
{
  const { czytajRejestr: czytajRej5 } = await import('../.claude/hooks/routing.mjs');
  const { czytajWarstwy } = await import('../.claude/hooks/warstwy.mjs');
  const rej5 = czytajRej5(p('registry', 'projects.yaml'));
  for (const profil of [...new Set(Object.values(rej5).map((w) => w.profile).filter(Boolean))]) {
    const plik = p('policies', 'profil', `${profil}.json`);
    if (!existsSync(plik)) { fail(`warstwa profil ${profil}`, `brak policies/profil/${profil}.json`); continue; }
    try { const j = JSON.parse(czytaj(`policies/profil/${profil}.json`)); const zle = [...(j.permissions?.deny ?? []), ...Object.keys(j.hooks ?? {})]; zle.length ? fail(`warstwa profil ${profil}`, `profil ma deny albo hooki (naleza do fabryki): ${zle.join(', ')}`) : ok(`warstwa profil ${profil}`, `${(j.permissions?.allow ?? []).length} allow, bez deny i hookow`); } catch (e) { fail(`warstwa profil ${profil}`, e.message); }
  }
  for (const [id, w] of Object.entries(rej5)) {
    if (!w.path || !existsSync(p(w.path))) continue;
    const ww = czytajWarstwy({ wersjaDir: p(), profil: w.profile, projektDir: p(w.path) });
    if (!ww.warstwy.fabryka.deny.length) fail(`warstwy ${id}`, 'fabryka nie ma zadnego deny');
    else if (ww.ostrzezenia.length) warn(`warstwy ${id}`, ww.ostrzezenia.join(' · '));
    else ok(`warstwy ${id}`, `efektywne: allow ${ww.efektywne.permissions.allow.length} · deny ${ww.efektywne.permissions.deny.length} · projekt dopisuje ${ww.warstwy.projekt.allow.length}`);
  }
}

// 8f. jedno polecenie fabryki (E016, ADR 0015): scripts/asf.mjs istnieje, wypisuje pomoc, kazde podpolecenie wskazuje istniejacy skrypt
{
  if (!existsSync(p('scripts', 'asf.mjs'))) fail('asf', 'brak scripts/asf.mjs');
  else {
    const r = spawnSync(process.execPath, [p('scripts', 'asf.mjs')], { cwd: p(), encoding: 'utf8' });
    const brak = ['bootstrap.mjs', 'route.mjs', 'launch.mjs', 'audyt.mjs', 'kontekst.mjs', 'install.mjs', 'doctor.mjs', 'new-product.mjs'].filter((s) => !existsSync(p('scripts', s)));
    if (r.status !== 0 || !/asf <polecenie>/.test(r.stdout ?? '')) fail('asf', 'asf.mjs bez argumentow nie wypisuje pomocy');
    else if (brak.length) fail('asf', `brak skryptow pod spodem: ${brak.join(', ')}`);
    else ok('asf', 'init · register · select · run · gates · status · audit · upgrade · rollback · new-product -> istniejace skrypty');
  }
}

// 8g. wykonawca procesu (E017, ADR 0016): sdk/package.json z SDK w dokladnej wersji, zainstalowane, wykonawca --check
{
  if (!existsSync(p('sdk', 'package.json'))) fail('sdk', 'brak sdk/package.json');
  else {
    const r = spawnSync(process.execPath, [p('sdk', 'wykonawca.mjs'), '--check'], { cwd: p(), encoding: 'utf8' });
    r.status === 0 ? ok('sdk', (r.stdout ?? '').trim().replace(/^wykonawca: /, '')) : fail('sdk', (r.stdout + r.stderr).trim().slice(0, 200) || 'wykonawca --check nie przeszedl (npm install w sdk/)');
  }
}

// 8h. silnik workflow (E018, ADR 0017): definicje workflows/*.json spojne, sdk/workflow.mjs --check
{
  const r = spawnSync(process.execPath, [p('sdk', 'workflow.mjs'), '--check'], { cwd: p(), encoding: 'utf8' });
  r.status === 0 ? ok('workflow', (r.stdout ?? '').trim().split(/\r?\n/).map((l) => l.replace(/^workflow: /, '')).join(' · ')) : fail('workflow', (r.stdout + r.stderr).trim().slice(0, 200) || 'workflow --check nie przeszedl');
}

// 8i. straznicy techniczni (E019, ADR 0018): guardians/bramki.json spojny, skrypty i checkstyle.xml obecne, hook bramki-przed-review w polityce
{
  const r = spawnSync(process.execPath, [p('guardians', 'bramki.mjs'), '--check'], { cwd: p(), encoding: 'utf8' });
  r.status === 0 ? ok('bramki', (r.stdout ?? '').trim().split(/\r?\n/).map((l) => l.replace(/^bramki: /, '')).join(' · ')) : fail('bramki', (r.stdout + r.stderr).trim().slice(0, 200) || 'bramki --check nie przeszedl');
  const pol = readFileSync(p('policies', 'project-base.json'), 'utf8');
  /bramki-przed-review.mjs/.test(pol) && existsSync(p('.claude', 'hooks', 'bramki-przed-review.mjs')) ? ok('bramki-hook', 'bramki-przed-review w polityce fabryki (PreToolUse Agent)') : fail('bramki-hook', 'brak hooka bramki-przed-review w polityce albo w .claude/hooks');
}

// 8j. profile technologiczne (ADR 0019): kazdy profil z policies/profil/ ma szablon, paczke z czterema rolami i skillem testow, kontrakty rol i bramki jakosci
{
  const PROFILE = { 'java-spring': 'asf-profil-java', angular: 'asf-profil-angular' };
  const role = ['analityk', 'developer', 'tester', 'reviewer'];
  let bramkiDef = {}; try { bramkiDef = JSON.parse(czytaj('guardians/bramki.json')).profile ?? {}; } catch {}
  const profile = existsSync(p('policies', 'profil')) ? readdirSync(p('policies', 'profil')).filter((f) => f.endsWith('.json')).map((f) => f.replace(/\.json$/, '')) : [];
  for (const profil of profile) {
    const paczka = PROFILE[profil]; const braki = [];
    if (!paczka) { fail(`profil ${profil}`, 'profil bez paczki w mapie PROFILE (bootstrap/install/launch/doctor)'); continue; }
    if (!existsSync(p('templates', profil, 'CLAUDE.md'))) braki.push(`brak templates/${profil}/CLAUDE.md`);
    const brakRol = role.filter((r) => !existsSync(p('plugins', paczka, 'agents', `${r}.md`))); if (brakRol.length) braki.push(`paczka ${paczka} bez rol: ${brakRol.join(', ')}`);
    const skille = existsSync(p('plugins', paczka, 'skills')) ? readdirSync(p('plugins', paczka, 'skills')) : []; if (!skille.some((s) => /^testy-/.test(s))) braki.push(`paczka ${paczka} bez skilla testy-*`);
    const brakK = role.filter((r) => !existsSync(p('kontrakty', `${r}.json`))); if (brakK.length) braki.push(`brak kontraktow: ${brakK.join(', ')}`);
    if (!(bramkiDef[profil] ?? []).length) braki.push('brak bramek w guardians/bramki.json');
    braki.length ? fail(`profil ${profil}`, braki.join(' · ')) : ok(`profil ${profil}`, `szablon · ${paczka}: ${role.length} role, skille ${skille.join(', ')} · kontrakty · bramki ${(bramkiDef[profil] ?? []).map((b) => b.id).join(' -> ')}`);
  }
}

// 8k. szablon produktu (ADR 0019): templates/produkt/ spojny ze skryptem new-product (pliki szkieletow, znane pola do wypelnienia)
{
  const wymagane = ['README.md', 'backend/pom.xml', 'backend/mvnw', 'backend/mvnw.cmd', 'backend/.mvn/wrapper/maven-wrapper.properties', 'backend/.gitignore', 'backend/CLAUDE.md', 'backend/src/main/java/Application.java', 'backend/src/test/java/ArchitekturaTest.java', 'backend/src/test/java/ApplicationTest.java', 'frontend/karma.conf.js', 'frontend/CLAUDE.md', 'frontend/.claude/settings.json', 'backend/.claude/settings.json'];
  const brak = wymagane.filter((f) => !existsSync(p('templates', 'produkt', f)));
  if (!existsSync(p('scripts', 'new-product.mjs'))) fail('szablon produktu', 'brak scripts/new-product.mjs');
  else if (!sprawdzSkladnie('scripts/new-product.mjs')) fail('szablon produktu', 'scripts/new-product.mjs: blad skladni');
  else if (brak.length) fail('szablon produktu', `brak plikow w templates/produkt: ${brak.join(', ')}`);
  else {
    const ZNANE = new Set(['NAZWA', 'PRODUKT', 'PAKIET', 'KLASA', 'PARA']); const nieznane = new Set();
    const skan = (d) => { for (const e of readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) skan(f); else if (/\.(md|xml|json|java|js|properties|gitignore)$/.test(e.name) || e.name === '.gitignore') for (const m of readFileSync(f, 'utf8').matchAll(/\{\{(\w+)\}\}/g)) if (!ZNANE.has(m[1])) nieznane.add(`${path.relative(p('templates', 'produkt'), f).replace(/\\/g, '/')}: {{${m[1]}}}`); } };
    skan(p('templates', 'produkt'));
    nieznane.size ? fail('szablon produktu', `nieznane pola w szablonie: ${[...nieznane].join(', ')}`) : ok('szablon produktu', `templates/produkt: ${wymagane.length} plikow · pola {{NAZWA}} {{PRODUKT}} {{PAKIET}} {{KLASA}} {{PARA}} · scripts/new-product.mjs`);
  }
}

// 8j. self-review i handoff (E020, ADR 0020): kazdy kontrakt ma samokontrola (>=3 punkty, unikalne id), hooki w polityce, schematy silnika wymagaja self_review
{
  let zle = [];
  for (const f of readdirSync(p('kontrakty')).filter((x) => x.endsWith('.json'))) { const k = JSON.parse(readFileSync(p('kontrakty', f), 'utf8')); const ids = (k.samokontrola ?? []).map((x) => x.id); if (ids.length < 3 || new Set(ids).size !== ids.length || ids.some((i) => !/^[a-z0-9-]+$/.test(i))) zle.push(f); }
  const pol = readFileSync(p('policies', 'project-base.json'), 'utf8'); const sdkSrc = readFileSync(p('sdk', 'workflow.mjs'), 'utf8');
  if (!/samokontrola\.mjs/.test(pol) || !/handoff\.mjs/.test(pol)) zle.push('polityka bez hookow samokontrola/handoff');
  if ((sdkSrc.match(/'self_review'\]/g) ?? []).length < 4) zle.push('schematy silnika bez self_review');
  zle.length ? fail('self-review', zle.join(', ')) : ok('self-review', 'samokontrola w 4 kontraktach · hooki samokontrola i handoff · self_review w 4 schematach');
}

// 8l. niezalezne review (E021, ADR 0021): review/review.json tylko do odczytu, stan review-niezalezne w workflow zadanie, reguly decyzyjne pokryte testami
{
  const c = spawnSync(process.execPath, [p('sdk', 'review.mjs'), '--check'], { cwd: p(), encoding: 'utf8' }); const u = spawnSync(process.execPath, ['--test', p('sdk', 'review.test.mjs')], { cwd: p(), encoding: 'utf8' });
  const st = JSON.parse(czytaj(path.join('workflows', 'zadanie.json'))).stany.find((s) => s.id === 'review');
  const zle = []; if (c.status !== 0) zle.push((c.stdout + c.stderr).trim().slice(0, 160)); if (st?.typ !== 'review-niezalezne') zle.push('workflow zadanie bez stanu review-niezalezne'); if (u.status !== 0) zle.push('sdk/review.test.mjs: testy czerwone');
  zle.length ? fail('review', zle.join(' · ')) : ok('review', `${(c.stdout ?? '').trim().replace(/^review: /, '')} · testy regul ${/^# pass (\d+)/m.exec(u.stdout ?? '')?.[1] ?? 'ok'} PASS`);
}

// 8m. spojnosc miedzy projektami (E022, ADR 0022): definicje tras czytelne, kontrakty przystankow da sie odczytac, reguly pokryte testami
{
  const c = spawnSync(process.execPath, [p('sdk', 'spojnosc.mjs'), '--check'], { cwd: p(), encoding: 'utf8' }); const u = spawnSync(process.execPath, ['--test', p('sdk', 'spojnosc.test.mjs')], { cwd: p(), encoding: 'utf8' });
  const zle = []; if (c.status !== 0) zle.push((c.stdout + c.stderr).trim().slice(0, 160)); if (u.status !== 0) zle.push('sdk/spojnosc.test.mjs: testy czerwone');
  zle.length ? fail('spojnosc', zle.join(' · ')) : ok('spojnosc', `${(c.stdout ?? '').trim().replace(/^spojnosc: /, '')} · testy regul ${/^# pass (\d+)/m.exec(u.stdout ?? '')?.[1] ?? 'ok'} PASS`);
}

// 8n. routing modeli (E023, ADR 0023): tabela kompletna dla rol workflow, bez modelu zapasowego, zgodna z kartami rol, silnik nie ustawia fallbackModel, reguly pokryte testami
{
  const c = spawnSync(process.execPath, [p('sdk', 'modele.mjs'), '--check'], { cwd: p(), encoding: 'utf8' }); const u = spawnSync(process.execPath, ['--test', p('sdk', 'modele.test.mjs')], { cwd: p(), encoding: 'utf8' });
  const zle = []; if (c.status !== 0) zle.push((c.stdout + c.stderr).trim().slice(0, 200)); if (u.status !== 0) zle.push('sdk/modele.test.mjs: testy czerwone');
  for (const f of ['sesja.mjs', 'workflow.mjs', 'review.mjs', 'wykonawca.mjs']) if (/fallbackModel\s*:/.test(readFileSync(p('sdk', f), 'utf8'))) zle.push(`sdk/${f} ustawia fallbackModel`);
  zle.length ? fail('routing modeli', zle.join(' · ')) : ok('routing modeli', `${(c.stdout ?? '').trim().replace(/^modele: /, '')} · testy regul ${/^# pass (\d+)/m.exec(u.stdout ?? '')?.[1] ?? 'ok'} PASS`);
}

// 8o. master review (E024, ADR 0024): konfiguracja kompletna, audytor tylko do odczytu, wymagany wysilek bez obnizania, stan master-review ostatni w workflow zadanie, reguly pokryte testami
{
  const c = spawnSync(process.execPath, [p('sdk', 'master.mjs'), '--check'], { cwd: p(), encoding: 'utf8' }); const u = spawnSync(process.execPath, ['--test', p('sdk', 'master.test.mjs')], { cwd: p(), encoding: 'utf8' });
  const st = JSON.parse(czytaj(path.join('workflows', 'zadanie.json'))).stany.at(-1); const zle = [];
  if (c.status !== 0) zle.push((c.stdout + c.stderr).trim().slice(0, 200)); if (st?.typ !== 'master-review') zle.push('workflow zadanie nie konczy sie stanem master-review'); if (u.status !== 0) zle.push('sdk/master.test.mjs: testy czerwone');
  if (/fallbackModel\s*:/.test(readFileSync(p('sdk', 'master.mjs'), 'utf8'))) zle.push('sdk/master.mjs ustawia fallbackModel');
  zle.length ? fail('master review', zle.join(' · ')) : ok('master review', `${(c.stdout ?? '').trim().replace(/^master: /, '')} · testy regul ${/^# pass (\d+)/m.exec(u.stdout ?? '')?.[1] ?? 'ok'} PASS`);
}

// 8p. rejestr dowodow (E025, ADR 0025): reguly i schemat rekordu spojne, rekordy pisze runner bramek, skrypty skilli testow wolaja runner,
// raport roli wymaga numeru rekordu, stan dowody stoi w workflow zadanie po bramkach i przed review, reguly pokryte testami
{
  const c = spawnSync(process.execPath, [p('guardians', 'dowody.mjs'), '--check'], { cwd: p(), encoding: 'utf8' }); const u = spawnSync(process.execPath, ['--test', p('guardians', 'dowody.test.mjs')], { cwd: p(), encoding: 'utf8' });
  const stany = JSON.parse(czytaj(path.join('workflows', 'zadanie.json'))).stany; const i = stany.findIndex((s) => s.typ === 'dowody'); const zle = [];
  if (c.status !== 0) zle.push((c.stdout + c.stderr).trim().slice(0, 200)); if (u.status !== 0) zle.push('guardians/dowody.test.mjs: testy czerwone');
  if (i < 0) zle.push('workflow zadanie nie ma stanu dowody'); else { if (!stany.slice(0, i).some((s) => s.typ === 'bramki')) zle.push('stan dowody stoi przed bramkami'); if (stany.slice(0, i).some((s) => ['review-niezalezne', 'master-review'].includes(s.typ))) zle.push('stan dowody stoi po review'); }
  if (!/zapiszDowod\(/.test(czytaj(path.join('guardians', 'bramki.mjs')))) zle.push('guardians/bramki.mjs nie zapisuje rekordow');
  for (const s of ['testy-java', 'testy-angular']) if (!/'--zrodlo', 'rola'/.test(czytaj(path.join('.claude', 'skills', s, 'scripts', 'testy.mjs')))) zle.push(`skill ${s}: skrypt nie wola runnera bramek`);
  for (const r of ['developer', 'tester']) if (JSON.parse(czytaj(path.join('kontrakty', `${r}.json`))).dowod_wymagany !== true) zle.push(`kontrakt ${r}: brak dowod_wymagany`);
  if (!/required: \['tests', 'failures', 'errors', 'status', 'dowod'\]/.test(czytaj(path.join('sdk', 'workflow.mjs')))) zle.push('sdk/workflow.mjs: schemat testow nie wymaga numeru rekordu');
  zle.length ? fail('rejestr dowodow', zle.join(' · ')) : ok('rejestr dowodow', `${(c.stdout ?? '').trim().replace(/^dowody: /, '')} · testy regul ${/^# pass (\d+)/m.exec(u.stdout ?? '')?.[1] ?? 'ok'} PASS`);
}

// 8q. petla poprawek (E026, ADR 0026): definicja petli spojna (limit rund pod sufitem, budzet, stan poprawki z migawka i limitem tur, dowod naprawy zaraz po nim),
// silnik zna wynik ESKALACJA i nie ma dla niego automatycznego wyjscia, runner zna zrodlo "naprawa", brief developera w rundzie wymaga listy, reguly pokryte testami
{
  const c = spawnSync(process.execPath, [p('sdk', 'petla.mjs'), '--check'], { cwd: p(), encoding: 'utf8' }); const u = spawnSync(process.execPath, ['--test', p('sdk', 'petla.test.mjs')], { cwd: p(), encoding: 'utf8' });
  const wf = JSON.parse(czytaj(path.join('workflows', 'zadanie.json'))); const P = wf.petla_poprawek; const zle = []; const silnik = czytaj(path.join('sdk', 'workflow.mjs'));
  if (c.status !== 0) zle.push((c.stdout + c.stderr).trim().slice(0, 200)); if (u.status !== 0) zle.push('sdk/petla.test.mjs: testy czerwone');
  if (!P) zle.push('workflow zadanie nie ma bloku petla_poprawek'); else { const od = wf.stany.find((s) => s.id === P.od); if (od?.rola !== 'developer') zle.push('stan poprawki nie jest stanem developera'); if (!wf.stany.some((s) => s.typ === 'master-review' && P.wyzwalacze.includes(s.id))) zle.push('master review nie jest wyzwalaczem petli'); }
  if (!/cp\.wynik === 'ESKALACJA' \? 5/.test(silnik)) zle.push('sdk/workflow.mjs: ESKALACJA nie ma wlasnego kodu wyjscia');
  if (!/niczego nie uruchamia/.test(silnik)) zle.push('sdk/workflow.mjs: wznowienie po eskalacji nie zatrzymuje sie na czlowieku');
  if (!JSON.parse(czytaj(path.join('guardians', 'dowod.schema.json'))).properties.zrodlo.enum.includes('naprawa')) zle.push('schemat rekordu nie zna zrodla naprawa');
  if (!(JSON.parse(czytaj(path.join('kontrakty', 'developer.json'))).wejscie_w_rundzie ?? []).includes('POPRAWKI')) zle.push('kontrakt developer: brak wejscie_w_rundzie POPRAWKI');
  if (!/wejscie_w_rundzie/.test(czytaj(path.join('.claude', 'hooks', 'kontrakt-wejscia.mjs')))) zle.push('hook kontrakt-wejscia nie sprawdza listy poprawek');
  for (const f of ['developer.md', path.join('angular', 'developer.md')]) if (!/POPRAWKI:/.test(czytaj(path.join('.claude', 'agents', f)))) zle.push(`karta ${f.replace(/\\/g, '/')}: brak zasady rundy poprawek`);
  zle.length ? fail('petla poprawek', zle.join(' · ')) : ok('petla poprawek', `${(c.stdout ?? '').trim().replace(/^petla: /, '')} · testy regul ${/^# pass (\d+)/m.exec(u.stdout ?? '')?.[1] ?? 'ok'} PASS`);
}

// 8r. swiezosc akceptacji (E027, ADR 0027): reguly spojne z profilami i wchodza do odcisku konfiguracji, silnik zapisuje akceptacje z odciskiem i przy wznowieniu
// zadania GOTOWE liczy odcisk z dysku (zdanie "nic do zrobienia" tylko po kontroli), fabryka nie naprawia cudzej zmiany, hooki podpiete w polityce, reguly pokryte testami
{
  const c = spawnSync(process.execPath, [p('sdk', 'swiezosc.mjs'), '--check'], { cwd: p(), encoding: 'utf8' }); const u = spawnSync(process.execPath, ['--test', p('sdk', 'swiezosc.test.mjs')], { cwd: p(), encoding: 'utf8' });
  const zle = []; const silnik = czytaj(path.join('sdk', 'workflow.mjs')); const pol = JSON.parse(czytaj(path.join('policies', 'project-base.json'))); const hakiW = (zd) => JSON.stringify(pol.hooks?.[zd] ?? []);
  if (c.status !== 0) zle.push((c.stdout + c.stderr).trim().slice(0, 200)); if (u.status !== 0) zle.push('sdk/swiezosc.test.mjs: testy czerwone');
  if (!JSON.parse(czytaj(path.join('guardians', 'dowody.json'))).konfiguracja.includes('swiezosc/reguly.json')) zle.push('guardians/dowody.json: swiezosc/reguly.json poza lista konfiguracji');
  if (!/zapiszAkceptacje\(cp, b\.teraz/.test(silnik)) zle.push('sdk/workflow.mjs: wynik GOTOWE nie zapisuje akceptacji z odciskiem');
  if (!/cp\.wynik === 'GOTOWE' && oc\.stan === 'SWIEZA'/.test(silnik)) zle.push('sdk/workflow.mjs: wznowienie zadania GOTOWE nie sprawdza swiezosci');
  if (/cp\.wynik === 'GOTOWE'\) \{ info\(`\$\{zadanieId\}: zadanie zakonczone/.test(silnik)) zle.push('sdk/workflow.mjs: "nic do zrobienia" bez kontroli swiezosci (luka sprzed 0.27.0)');
  if (!/cudzaZmiana\(cp\)/.test(silnik)) zle.push('sdk/workflow.mjs: brak reguly "fabryka nie naprawia cudzej zmiany"');
  if (!/swiezosc-po-zapisie\.mjs/.test(hakiW('PostToolUse'))) zle.push('polityka: hook swiezosc-po-zapisie nie jest podpiety pod PostToolUse'); if (!/swiezosc-przed-koncem\.mjs/.test(hakiW('Stop'))) zle.push('polityka: hook swiezosc-przed-koncem nie jest podpiety pod Stop');
  for (const h of ['swiezosc-po-zapisie.mjs', 'swiezosc-przed-koncem.mjs']) { const t = existsSync(p('.claude', 'hooks', h)) ? czytaj(path.join('.claude', 'hooks', h)) : ''; if (!t) zle.push(`brak hooka ${h}`); else if (/process\.exit\(2\)/.test(t)) zle.push(`hook ${h}: kod wyjscia 2 (ten hook nie blokuje kodem wyjscia)`); }
  if (!/stop_hook_active/.test(czytaj(path.join('.claude', 'hooks', 'swiezosc-przed-koncem.mjs')))) zle.push('hook swiezosc-przed-koncem nie sprawdza stop_hook_active');
  if (!/swiezosc/.test(czytaj(path.join('mcp', 'orkiestrator', 'server.mjs')))) zle.push('serwer MCP: checkpoint_workflow bez pola swiezosc');
  if (!/case 'zatwierdz'/.test(czytaj(path.join('scripts', 'asf.mjs')))) zle.push('asf: brak polecenia zatwierdz');
  zle.length ? fail('swiezosc akceptacji', zle.join(' · ')) : ok('swiezosc akceptacji', `${(c.stdout ?? '').trim().replace(/^swiezosc: /, '')} · testy regul ${/^# pass (\d+)/m.exec(u.stdout ?? '')?.[1] ?? 'ok'} PASS`);
}

// 8s. definicja ukonczenia (E028, ADR 0028): kazdy workflow ma definicje spojna z lista stanow, definicja wchodzi do odcisku konfiguracji, silnik pisze GOTOWE
// w jednym miejscu i tylko z werdyktu oceny, wynik NIEUKONCZONE ma wlasny kod wyjscia, decyzje czlowieka wymagaja powodu, hooki podpiete i nie blokuja kodem wyjscia,
// modul oceny nie ciagnie Agent SDK (uzywa go hook i serwer MCP z kopii wydania bez node_modules), reguly pokryte testami
{
  const c = spawnSync(process.execPath, [p('sdk', 'dod.mjs'), '--check'], { cwd: p(), encoding: 'utf8' }); const u = spawnSync(process.execPath, ['--test', p('sdk', 'dod.test.mjs')], { cwd: p(), encoding: 'utf8' });
  const zle = []; const silnik = czytaj(path.join('sdk', 'workflow.mjs')); const modul = czytaj(path.join('sdk', 'dod.mjs')); const pol = JSON.parse(czytaj(path.join('policies', 'project-base.json'))); const hakiW = (zd) => JSON.stringify(pol.hooks?.[zd] ?? []);
  if (c.status !== 0) zle.push((c.stdout + c.stderr).trim().slice(0, 200)); if (u.status !== 0) zle.push('sdk/dod.test.mjs: testy czerwone');
  if (!JSON.parse(czytaj(path.join('guardians', 'dowody.json'))).konfiguracja.includes('dod/<workflow>.json')) zle.push('guardians/dowody.json: dod/<workflow>.json poza lista konfiguracji');
  if (/cp\.wynik = 'GOTOWE'/.test(silnik)) zle.push('sdk/workflow.mjs: wynik GOTOWE przypisany wprost, z pominieciem definicji ukonczenia');
  if ((silnik.match(/cp\.wynik = wd?\.wynik/g) ?? []).length !== 2 || !/const \{ ocena, w \} = ocenDod\(\)/.test(silnik)) zle.push('sdk/workflow.mjs: wynik zadania nie pochodzi z werdyktu oceny (koniec przebiegu i wznowienie zadania GOTOWE)');
  if (!/cp\.wynik === 'NIEUKONCZONE' \? 6/.test(silnik)) zle.push('sdk/workflow.mjs: NIEUKONCZONE nie ma wlasnego kodu wyjscia');
  if (!/powodCzl\.length < MIN_POWOD/.test(silnik)) zle.push('sdk/workflow.mjs: --odblokuj i --rozstrzygnij nie wymagaja powodu');
  if (!/required: \['status', (?:'klasyfikacja', )?'kryteria', 'zalozenia'/.test(silnik)) zle.push('sdk/workflow.mjs: schemat analizy nie wymaga pola zalozenia');
  if (/claude-agent-sdk|from '\.\/(sesja|review|master|workflow)\.mjs'/.test(modul)) zle.push('sdk/dod.mjs: import Agent SDK albo modulu, ktory go wymaga (hook i serwer MCP dzialaja z kopii wydania bez node_modules)');
  if (!/blokery-z-raportu\.mjs/.test(hakiW('SubagentStop'))) zle.push('polityka: hook blokery-z-raportu nie jest podpiety pod SubagentStop'); if (!/dod-przed-koncem\.mjs/.test(hakiW('Stop'))) zle.push('polityka: hook dod-przed-koncem nie jest podpiety pod Stop');
  for (const h of ['blokery.mjs', 'blokery-z-raportu.mjs', 'dod-przed-koncem.mjs']) { const t = existsSync(p('.claude', 'hooks', h)) ? czytaj(path.join('.claude', 'hooks', h)) : ''; if (!t) zle.push(`brak pliku .claude/hooks/${h}`); else if (/process\.exit\(2\)/.test(t)) zle.push(`hook ${h}: kod wyjscia 2 (ten hook nie blokuje kodem wyjscia)`); }
  { const t = czytaj(path.join('.claude', 'hooks', 'dod-przed-koncem.mjs')); if (!/stop_hook_active/.test(t)) zle.push('hook dod-przed-koncem nie sprawdza stop_hook_active'); if (!/ASF_SESJA_RECZNA/.test(t)) zle.push('hook dod-przed-koncem nie rozpoznaje sesji recznej'); }
  if (!/ASF_SESJA_RECZNA: '1'/.test(czytaj(path.join('scripts', 'launch.mjs')))) zle.push('launcher nie oznacza sesji recznej (ASF_SESJA_RECZNA)'); if (/ASF_SESJA_RECZNA/.test(czytaj(path.join('sdk', 'sesja.mjs')))) zle.push('sdk/sesja.mjs: sesja silnika oznaczona jako reczna');
  if (!/wSesjiAgenta\(env\)/.test(czytaj(path.join('.claude', 'hooks', 'blokery.mjs')))) zle.push('rejestr blokerow: decyzja nie sprawdza, czy polecenie dziala w sesji agenta');
  if (!/ocenDod/.test(czytaj(path.join('mcp', 'orkiestrator', 'server.mjs')))) zle.push('serwer MCP: checkpoint_workflow bez pola dod');
  if (!/import\('\.\/dod\.mjs'\)/.test(czytaj(path.join('sdk', 'swiezosc.mjs')))) zle.push('asf zatwierdz nie sprawdza definicji ukonczenia');
  for (const k of ["case 'dod'", "case 'blokery'"]) if (!czytaj(path.join('scripts', 'asf.mjs')).includes(k)) zle.push(`asf: brak polecenia (${k})`);
  zle.length ? fail('definicja ukonczenia', zle.join(' · ')) : ok('definicja ukonczenia', `${(c.stdout ?? '').trim().replace(/^dod: /, '')} · testy regul ${/^# pass (\d+)/m.exec(u.stdout ?? '')?.[1] ?? 'ok'} PASS`);
}

// 8t. audyt koncowy na poligonie (E029, ADR 0029): zestaw scenariuszy poprawny i pokryty testami regul, kazdy hak, ktory ma blokowac, blokuje takze wtedy,
// gdy sam sie wywroci (onFailure block), haki obserwujace tego pola nie maja, druga powloka zdjeta w polityce i w sesji z kodu, silnik ma cztery poprawki z pierwszego
// biegu (jeden silnik na projekt, uszkodzony zapis = odmowa, czyste drzewo przed nowym zadaniem, cofniecie proby zachowuje zmiany sprzed proby) i bierze workflow z zapisu zadania
{
  const c = spawnSync(process.execPath, [p('scripts', 'poligon.mjs'), '--check'], { cwd: p(), encoding: 'utf8' }); const u = spawnSync(process.execPath, ['--test', p('poligon', 'poligon.test.mjs')], { cwd: p(), encoding: 'utf8' });
  const zle = []; const silnik = czytaj(path.join('sdk', 'workflow.mjs')); const pol = JSON.parse(czytaj(path.join('policies', 'project-base.json')));
  if (c.status !== 0) zle.push((c.stdout + c.stderr).trim().slice(0, 200)); if (u.status !== 0) zle.push('poligon/poligon.test.mjs: testy czerwone');
  const BLOKUJACE = ['straznik-zadania', 'kontrakt-wejscia', 'bramki-przed-review', 'handoff', 'bramka-czlowieka', 'chron-zaleznosci', 'glowny-nie-edytuje', 'prosty-bash', 'wlasny-projekt', 'kontrakt-wyjscia', 'samokontrola', 'bon-z-numerem', 'talerz-na-przejsciu', 'kucharz-bez-bonu'];
  const haki = Object.values(pol.hooks ?? {}).flatMap((g) => g.flatMap((x) => x.hooks)).map((h) => ({ nazwa: /([\w-]+)\.mjs/.exec(h.command ?? '')?.[1], onFailure: h.onFailure }));
  for (const n of BLOKUJACE) { const h = haki.filter((x) => x.nazwa === n); if (!h.length) zle.push(`polityka: brak haka ${n}`); else if (h.some((x) => x.onFailure !== 'block')) zle.push(`polityka: hak ${n} bez onFailure block (awaria straznika przepuszcza akcje)`); }
  for (const h of haki) if (!BLOKUJACE.includes(h.nazwa) && h.onFailure) zle.push(`polityka: hak obserwujacy ${h.nazwa} ma onFailure (${h.onFailure})`);
  for (const h of readdirSync(p('.claude', 'hooks')).filter((f) => f.endsWith('.mjs'))) { const n = h.replace(/\.mjs$/, ''); if (/process\.exit\(2\)/.test(czytaj(path.join('.claude', 'hooks', h))) && haki.some((x) => x.nazwa === n) && !BLOKUJACE.includes(n)) zle.push(`hak ${n} blokuje kodem wyjscia 2, a nie ma go na liscie hakow blokujacych (onFailure)`); }
  if (!(pol.permissions?.deny ?? []).includes('PowerShell')) zle.push('polityka: brak zakazu narzedzia PowerShell (reguly Bash nie dotycza drugiej powloki)');
  if ((pol.permissions?.deny ?? []).some((r) => /^PowerShell\(/.test(r))) zle.push('polityka: regula PowerShell z zakresem utrzymuje druga powloke wlaczona; ma byc sama nazwa narzedzia');
  if (!/disallowedTools: \['PowerShell'\]/.test(czytaj(path.join('sdk', 'sesja.mjs')))) zle.push('sdk/sesja.mjs: sesja z kodu nie zdejmuje narzedzia PowerShell');
  if (!/flag: 'wx'/.test(silnik) || !/pracuje inny silnik/.test(silnik)) zle.push('sdk/workflow.mjs: brak blokady jednego silnika na projekt');
  if (!/jest uszkodzony i nieczytelny/.test(silnik)) zle.push('sdk/workflow.mjs: uszkodzony zapis zadania nie konczy sie odmowa z nazwa pliku');
  if (!/args\.includes\('--na-zmianie'\)/.test(silnik)) zle.push('sdk/workflow.mjs: nowe zadanie nie sprawdza, czy drzewo jest czyste');
  if (!/proba\.migawka_przed = /.test(silnik) || !/przywroc\(ctx\.projektDir, path\.join\(ctx\.runtime, m\.katalog\), m\)/.test(silnik)) zle.push('sdk/workflow.mjs: cofniecie proby nie zachowuje zmian sprzed proby');
  if (!/nazwaWf = cp\.workflow/.test(silnik)) zle.push('sdk/workflow.mjs: wznowienie nie bierze workflow z zapisu zadania');
  if (!czytaj(path.join('scripts', 'asf.mjs')).includes("case 'poligon'")) zle.push('asf: brak polecenia poligon');
  for (const f of [path.join('workflows', 'poligon.json'), path.join('dod', 'poligon.json'), path.join('docs', 'decisions', '0029-audyt-koncowy.md')]) if (!existsSync(p(f))) zle.push(`brak pliku ${f.replace(/\\/g, '/')}`);
  { const min = String(JSON.parse(czytaj('orchestrator.json')).claude_min_version ?? '0').split('.').map(Number); const trzeba = [2, 1, 295]; const mniej = min[0] !== trzeba[0] ? min[0] < trzeba[0] : min[1] !== trzeba[1] ? min[1] < trzeba[1] : (min[2] ?? 0) < trzeba[2]; if (mniej) zle.push('orchestrator.json: claude_min_version ponizej 2.1.295 (pole onFailure haka)'); }
  zle.length ? fail('audyt koncowy (poligon)', zle.join(' · ')) : ok('audyt koncowy (poligon)', `${(c.stdout ?? '').trim().replace(/^poligon: /, '')} · haki blokujace z onFailure ${BLOKUJACE.length} · testy regul ${/^# pass (\d+)/m.exec(u.stdout ?? '')?.[1] ?? 'ok'} PASS`);
}

// 8u. odbior wymagania i bramka poziomu 2 (E030, ADR 0030): trasy z odbiorem kompletne (dwa repozytoria, kontrakt, kryteria, zadania z kluczami projektow),
// szesc warunkow odbioru i piec warunkow bramki pokryte testami regul, wynik spojnosci zapisuje wersje kodu, czlowiek moze zdjac pozycje petli zalatwiona poza nia,
// raport analizy ma osobne pola na klasyfikacje i pliki, a master review rozpoznaje nazwy testow z raportu Karmy
{
  const c = spawnSync(process.execPath, [p('sdk', 'odbior.mjs'), '--check'], { cwd: p(), encoding: 'utf8' }); const u = spawnSync(process.execPath, ['--test', p('sdk', 'odbior.test.mjs'), p('sdk', 'zalatwione.test.mjs')], { cwd: p(), encoding: 'utf8' });
  const zle = []; const silnik = czytaj(path.join('sdk', 'workflow.mjs')); const asf = czytaj(path.join('scripts', 'asf.mjs'));
  if (c.status !== 0) zle.push((c.stdout + c.stderr).trim().slice(0, 200)); if (u.status !== 0) zle.push('sdk/odbior.test.mjs albo sdk/zalatwione.test.mjs: testy czerwone');
  if (!asf.includes("case 'odbior'")) zle.push('asf: brak polecenia odbior'); if (!asf.includes('BRAMKA POZIOMU 2')) zle.push('asf status: brak bramki poziomu 2');
  if (!/drzewa = Object\.fromEntries/.test(czytaj(path.join('sdk', 'spojnosc.mjs')))) zle.push('sdk/spojnosc.mjs: wynik nie zapisuje wersji kodu projektow (drzewa)');
  if (!/zdejmijZalatwione\(cp, /.test(silnik)) zle.push('sdk/workflow.mjs: brak decyzji --zalatwione po eskalacji');
  if (!/required: \['status', 'klasyfikacja', 'kryteria', 'zalozenia', 'pliki', 'dowody', 'self_review'\]/.test(silnik)) zle.push('sdk/workflow.mjs: schemat analizy nie wymaga pol klasyfikacja i pliki');
  if (!/kluczTestu\(testy, x\.test\)/.test(czytaj(path.join('sdk', 'master.mjs')))) zle.push('sdk/master.mjs: weryfikacja nie rozpoznaje nazw testow z raportu Karmy');
  if (!existsSync(p('docs', 'decisions', '0030-odbior-wymagania.md'))) zle.push('brak pliku docs/decisions/0030-odbior-wymagania.md');
  zle.length ? fail('odbior wymagania i bramka poziomu 2', zle.join(' · ')) : ok('odbior wymagania i bramka poziomu 2', `${(c.stdout ?? '').trim().replace(/^odbior: /, '')} · testy regul ${/^# pass (\d+)/m.exec(u.stdout ?? '')?.[1] ?? 'ok'} PASS`);
}

// 9b. subagenci orkiestratora (E005): frontmatter z name i description, name = nazwa pliku
const agentsDir = p('.claude', 'agents');
// 0.19.0 (ADR 0019): role profilu angular leza w .claude/agents/angular/ (Claude Code skanuje agents/ rekurencyjnie; tozsamosc daje name,
// wiec ta sama nazwa roli w dwu podkatalogach to dwa profile tej samej roli; kontrakt kontrakty/<rola>.json jest wspolny)
const listaAgentow = (dir) => existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? readdirSync(path.join(dir, e.name)).filter((f) => f.endsWith('.md')).map((f) => `${e.name}/${f}`) : e.name.endsWith('.md') ? [e.name] : [])) : [];
if (existsSync(agentsDir)) {
  const pliki = listaAgentow(agentsDir);
  for (const plik of pliki) {
    const tresc = czytaj(path.join('.claude', 'agents', plik)).replace(/\r\n/g, '\n');
    const m = /^---\n([\s\S]*?)\n---\n/.exec(tresc);
    const pola = {};
    if (m) for (const linia of m[1].split('\n')) { const k = /^([\w-]+):\s*(.*)$/.exec(linia); if (k) pola[k[1]] = k[2].trim(); }
    if (!m || !pola.name || !pola.description) { fail(`agent ${plik}`, 'frontmatter musi miec name i description (docs: sub-agents)'); continue; }
    if (pola.name !== path.basename(plik, '.md')) warn(`agent ${plik}`, `name "${pola.name}" rozni sie od nazwy pliku (tozsamosc daje pole name)`);
    ok(`agent ${plik.includes('/') ? plik.replace(/\.md$/, '') : pola.name}`, `${pola.tools ? 'tools: ' + pola.tools : 'wszystkie narzedzia'}${pola.model ? ' · model: ' + pola.model : ''}`);
  }
  if (pliki.length && !existsSync(p('policies', 'delegowanie.md'))) warn('policies/delegowanie.md', 'sa subagenci, ale brak procedury delegowania wstrzykiwanej przez stempel sesji');
  // 9c. kontrakty rol (E006): kontrakty/<rola>.json zgodne z frontmatterem (model, narzedzia), wejscie/wyjscie niepuste
  for (const plik of pliki) {
    const rola = path.basename(plik, '.md'); const etykieta = plik.includes('/') ? plik.replace(/\.md$/, '') : rola;
    const kp = p('kontrakty', rola + '.json');
    if (!existsSync(kp)) { warn(`kontrakt ${rola}`, 'brak kontrakty/' + rola + '.json (rola bez kontraktu wejscia/wyjscia)'); continue; }
    try {
      const k = JSON.parse(czytaj(path.join('kontrakty', rola + '.json')));
      const tresc = czytaj(path.join('.claude', 'agents', plik)).replace(/\r\n/g, '\n');
      const fm = /^---\n([\s\S]*?)\n---\n/.exec(tresc)?.[1] ?? '';
      const pola = {}; for (const linia of fm.split('\n')) { const m = /^([\w-]+):\s*(.*)$/.exec(linia); if (m) pola[m[1]] = m[2].trim(); }
      const narz = (pola.tools ?? '').split(',').map((t) => t.trim()).filter(Boolean).sort().join(',');
      const kn = [...(k.narzedzia ?? [])].sort().join(',');
      const model = pola.model ?? 'inherit';
      if (narz !== kn) fail(`kontrakt ${etykieta}`, `narzedzia w kontrakcie (${kn || 'brak'}) != tools w agencie (${narz || 'wszystkie'})`);
      else if ((k.model ?? 'inherit') !== model) fail(`kontrakt ${etykieta}`, `model w kontrakcie (${k.model}) != model agenta (${model})`);
      else if (!(k.wejscie ?? []).length || !(k.wyjscie ?? []).length) fail(`kontrakt ${etykieta}`, 'wejscie i wyjscie musza byc niepuste');
      else ok(`kontrakt ${etykieta}`, `model ${model} · ${k.narzedzia.length} narz. · wejscie ${k.wejscie.join('/')} · wyjscie ${k.wyjscie.length} linii`);
    } catch (e) { fail(`kontrakt ${rola}`, `niepoprawny JSON: ${e.message.split('\n')[0]}`); }
  }
}

// 9d. skille orkiestratora (E007): SKILL.md z name i description, opis <= 1536 znakow, tresc <= 500 linii, skrypty z allowed-tools istnieja; skille z kart rol istnieja
const skillsDir = p('.claude', 'skills');
const znaneSkille = new Set();
if (existsSync(skillsDir)) {
  for (const d of readdirSync(skillsDir)) {
    const sk = path.join('.claude', 'skills', d, 'SKILL.md');
    if (!existsSync(p(sk))) { warn(`skill ${d}`, 'brak SKILL.md'); continue; }
    const tresc = czytaj(sk).replace(/\r\n/g, '\n');
    const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(tresc);
    const pola = {}; if (m) for (const linia of m[1].split('\n')) { const k = /^([\w-]+):\s*(.*)$/.exec(linia); if (k) pola[k[1]] = k[2].trim(); }
    if (!m || !pola.description) { fail(`skill ${d}`, 'frontmatter musi miec description (docs: skills)'); continue; }
    znaneSkille.add(pola.name || d);
    const linie = m[2].split('\n').length;
    const skrypty = [...(pola['allowed-tools'] ?? '').matchAll(/\$\{CLAUDE_SKILL_DIR\}\/([^\s)*]+)/g)].map((x) => x[1]);
    const brak = skrypty.filter((s) => !existsSync(p('.claude', 'skills', d, s)));
    if (pola.description.length > 1536) fail(`skill ${d}`, `opis ${pola.description.length} znakow > 1536 (obcinany w listingu)`);
    else if (linie > 500) warn(`skill ${d}`, `${linie} linii tresci (docs: < 500)`);
    else if (brak.length) fail(`skill ${d}`, `allowed-tools wskazuje brakujace pliki: ${brak.join(', ')}`);
    else ok(`skill ${pola.name || d}`, `opis ${pola.description.length} zn. · ${linie} linii${skrypty.length ? ' · skrypty: ' + skrypty.join(', ') : ''}${pola['disable-model-invocation'] === 'true' ? ' · tylko czlowiek' : ''}`);
  }
  for (const plik of listaAgentow(agentsDir)) {
    const fm = /^---\n([\s\S]*?)\n---\n/.exec(czytaj(path.join('.claude', 'agents', plik)).replace(/\r\n/g, '\n'))?.[1] ?? '';
    const sk = /^skills:\s*(.*)$/m.exec(fm)?.[1];
    if (!sk) continue;
    const brak = sk.split(',').map((s) => s.trim()).filter((s) => s && !znaneSkille.has(s));
    if (brak.length) fail(`agent ${plik} skills`, `nieznane skille: ${brak.join(', ')}`);
  }
}

// 9e. czarna skrzynka (E008): hook audyt.mjs w polityce na zdarzeniach obserwujacych; ostatni dziennik ma SessionEnd
try {
  const pol = JSON.parse(czytaj('policies/project-base.json'));
  const zdarzenia = ['PostToolUse', 'PostToolUseFailure', 'SubagentStart', 'SubagentStop', 'SessionEnd'];
  const brakuje = zdarzenia.filter((z) => !(pol.hooks?.[z] ?? []).some((g) => (g.hooks ?? []).some((h) => /audyt\.mjs/.test(h.command ?? ''))));
  if (brakuje.length) warn('czarna skrzynka', `audyt.mjs nie jest podpiety pod: ${brakuje.join(', ')}`);
  else ok('czarna skrzynka', `audyt.mjs na ${zdarzenia.length} zdarzeniach obserwujacych`);
} catch {}

// 9f. tor badawczy (E009, ADR 0008): hooki zespolowe w polityce na TaskCreated/TaskCompleted/TeammateIdle, zasady policies/zespol.md, skrypt zespol.mjs
try {
  const pol = JSON.parse(czytaj('policies/project-base.json'));
  const pary = { TaskCreated: 'bon-z-numerem', TaskCompleted: 'talerz-na-przejsciu', TeammateIdle: 'kucharz-bez-bonu' };
  const brakuje = Object.entries(pary).filter(([z, h]) => !(pol.hooks?.[z] ?? []).some((g) => (g.hooks ?? []).some((x) => new RegExp(h + '\.mjs').test(x.command ?? '')))).map(([z]) => z);
  if (brakuje.length) warn('tor badawczy', `brak hookow zespolowych na: ${brakuje.join(', ')}`);
  else if (!existsSync(p('policies', 'zespol.md'))) fail('tor badawczy', 'hooki sa, ale brak policies/zespol.md (zasady wstrzykiwane przy --zespol)');
  else if (!existsSync(p('scripts', 'zespol.mjs'))) warn('tor badawczy', 'brak scripts/zespol.mjs (archiwum skrzynek i zadan)');
  else ok('tor badawczy', 'hooki TaskCreated/TaskCompleted/TeammateIdle · zespol.md · zespol.mjs');
} catch {}

// 9g. centrala MCP (E010, ADR 0009): .mcp.json z serwerami stdio wskazujacymi istniejace skrypty, allow mcp__<serwer>__* w polityce, hook wlasny-projekt
try {
  const mcp = JSON.parse(czytaj('.mcp.json'));
  const serwery = Object.entries(mcp.mcpServers ?? {});
  if (!serwery.length) warn('.mcp.json', 'brak serwerow MCP (centrala pusta)');
  const pol = JSON.parse(czytaj('policies/project-base.json'));
  for (const [nazwa, s] of serwery) {
    const skrypt = (s.args ?? []).map((a) => String(a).replace('${ORCHESTRATOR}/', '')).find((a) => a.endsWith('.mjs'));
    if ((s.type ?? 'stdio') === 'stdio' && skrypt && !existsSync(p(skrypt))) fail(`mcp ${nazwa}`, `brak skryptu ${skrypt}`);
    else if ((s.type ?? 'stdio') === 'stdio' && skrypt && !sprawdzSkladnie(skrypt)) fail(`mcp ${nazwa}`, `${skrypt}: blad skladni`);
    else if (!(pol.permissions?.allow ?? []).some((r) => r === `mcp__${nazwa}__*` || r === `mcp__${nazwa}`)) fail(`mcp ${nazwa}`, `polityka nie ma allow mcp__${nazwa}__* (w -p kazde wywolanie byloby odrzucone)`);
    else if (!(pol.hooks?.PreToolUse ?? []).some((g) => new RegExp(`^mcp__${nazwa}`).test(g.matcher ?? '') && (g.hooks ?? []).some((h) => /wlasny-projekt\.mjs/.test(h.command ?? '')))) warn(`mcp ${nazwa}`, 'brak hooka wlasny-projekt na PreToolUse (argument projekt nieograniczony)');
    else ok(`mcp ${nazwa}`, `${s.type ?? 'stdio'} · ${skrypt ?? s.url ?? '?'} · allow mcp__${nazwa}__* · hook wlasny-projekt`);
  }
} catch (e) { fail('.mcp.json', `niepoprawny JSON: ${e.message.split('\n')[0]}`); }

// 9h. dystrybucja (E011, ADR 0010): plugins/ aktualne wzgledem zrodel, katalog i manifesty w wersji z VERSION, polityka zna nazwe skilla z pluginu
{
  const r = spawnSync(process.execPath, [p('scripts', 'pack.mjs'), '--check'], { encoding: 'utf8' });
  r.status === 0 ? ok('pluginy', r.stdout.trim().replace(/^pack:\s*/, '')) : fail('pluginy', (r.stderr || r.stdout).trim().split('\n')[0] + ' (node scripts/pack.mjs)');
  try {
    const kat = JSON.parse(czytaj('.claude-plugin/marketplace.json'));
    const zle = (kat.plugins ?? []).filter((pl) => { try { return JSON.parse(czytaj(path.join('plugins', pl.name, '.claude-plugin', 'plugin.json'))).version !== wersja || pl.version !== wersja; } catch { return true; } });
    zle.length ? fail('katalog pluginow', `wersja inna niz VERSION (${wersja}): ${zle.map((x) => x.name).join(', ')}`) : ok('katalog pluginow', `${kat.name} · ${(kat.plugins ?? []).map((x) => x.name).join(', ')} · wersja ${wersja}`);
    const pol9 = JSON.parse(czytaj('policies/project-base.json'));
    [...(pol9.permissions?.allow ?? []), ...(JSON.parse(czytaj('policies/profil/java-spring.json')).permissions?.allow ?? [])].includes('Skill(asf-profil-java:testy-java)') ? ok('polityka a pluginy', 'allow Skill(asf-profil-java:testy-java) (warstwa profilu java-spring, E015)') : fail('polityka a pluginy', 'brak allow Skill(asf-profil-java:testy-java): w -p skill z pluginu dostanie odmowe');
  } catch (e) { fail('katalog pluginow', `brak albo niepoprawny .claude-plugin/marketplace.json: ${e.message.split('\n')[0]}`); }  // 0.9.1: scisla walidacja Claude Code (claude plugin validate --strict): lapie m.in. naglowek YAML, ktorego nasz prosty parser nie widzi
  // (dwukropek w nieujetym w cudzyslow opisie -> Claude Code po cichu gubi wszystkie pola karty roli albo skilla)
  for (const d of readdirSync(p('plugins'))) {
    const r = spawnSync(`claude plugin validate "${p('plugins', d)}" --strict`, { encoding: 'utf8', shell: true });
    const wyjscie = `${r.stdout ?? ''}${r.stderr ?? ''}`;
    if (r.error || r.status === null) warn(`walidacja ${d}`, 'nie udalo sie uruchomic claude plugin validate');
    else r.status === 0 ? ok(`walidacja ${d}`, 'claude plugin validate --strict') : fail(`walidacja ${d}`, (wyjscie.split('\n').find((l) => /frontmatter|error|✘/i.test(l)) ?? 'blad walidacji').trim());
  }
}

// 10. wersja Claude Code (E004): zainstalowana >= claude_min_version z orchestrator.json; tag biezacej wersji
if (existsSync(p('orchestrator.json'))) {
  try {
    const meta = JSON.parse(czytaj('orchestrator.json'));
    const r = spawnSync('claude --version', { encoding: 'utf8', shell: true });
    const m = /(\d+)\.(\d+)\.(\d+)/.exec(r.stdout || '');
    const n = (s) => s.split('.').map(Number);
    const mniejsza = (a, b) => { const x = n(a), y = n(b); for (let i = 0; i < 3; i++) { if (x[i] !== y[i]) return x[i] < y[i]; } return false; };
    if (!m) warn('claude --version', 'nie udalo sie odczytac wersji Claude Code');
    else if (meta.claude_min_version && mniejsza(m[0], meta.claude_min_version)) warn('claude --version', `${m[0]} < wymagane ${meta.claude_min_version} (claude install ${meta.claude_min_version} + DISABLE_AUTOUPDATER)`);
    else ok('claude --version', `${m[0]}${meta.claude_min_version ? ' >= ' + meta.claude_min_version : ''}`);
  } catch (e) { fail('orchestrator.json', `niepoprawny JSON: ${e.message.split('\n')[0]}`); }
}
if (wersja) tagIstnieje(`v${wersja}`) ? ok('tag wersji', `v${wersja}`) : warn('tag wersji', `brak tagu v${wersja} dla biezacej VERSION (wydanie: ASF_RELEASE=1 node scripts/release.mjs ...)`);

const fails = wyniki.filter((w) => w.status === 'FAIL');
const warns = wyniki.filter((w) => w.status === 'WARN');
if (kontekst) {
  console.log(`[doctor] konfiguracja orkiestratora: ${fails.length ? 'BLOKERY ' + fails.length : 'OK'}, ostrzezenia ${warns.length}` + (fails.length ? ' -> ' + fails.map((f) => f.nazwa + ': ' + f.info).join('; ') : ''));
  process.exit(0);
}
for (const w of wyniki) console.log(`${w.status.padEnd(4)} ${w.nazwa}${w.info ? '  ' + w.info : ''}`);
console.log(`\nPASS ${wyniki.length - fails.length - warns.length} · WARN ${warns.length} · FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
