// server.mjs - wlasny serwer MCP orkiestratora (E010, ADR 0009): TYLKO DO ODCZYTU, transport stdio, zero zaleznosci npm.
// Wystawia stan fabryki: rejestr projektow, przypieta wersje, dziennik audytu (czarna skrzynka z E008). Niczego nie zapisuje
// i nie uruchamia polecen: zapis przechodzi przez hooki i czlowieka (E005, E008), nie przez narzedzie MCP.
// Protokol: JSON-RPC 2.0 po liniach stdin/stdout (spec MCP, transport stdio); na stdout WYLACZNIE wiadomosci MCP, logi na stderr.
// Metody: initialize, notifications/*, ping, tools/list, tools/call, resources/list, resources/templates/list, resources/read,
// prompts/list, prompts/get. Blad narzedzia = wynik z isError: true (nie blad protokolu). Koniec po zamknieciu stdin.
// Uruchamiany przez Claude Code z wpisu .mcp.json (launcher podstawia sciezki); env: ASF_RUNTIME (katalog runtime projektu), ASF_PROJECT.
import { createInterface } from 'node:readline';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { routuj } from '../../.claude/hooks/routing.mjs'; // E012: wspolny routing (ADR 0011)
// E027 (ADR 0027): swiezosc akceptacji liczona przy kazdym odczycie checkpointu; brak modulu (kopia starszego wydania) nie moze zatrzymac serwera
let zbadajSwiezosc = null; try { ({ zbadaj: zbadajSwiezosc } = await import('../../sdk/swiezosc.mjs')); } catch { /* wydanie sprzed 0.27.0 */ }
// E028 (ADR 0028): definicja ukonczenia liczona przy kazdym odczycie checkpointu zadania zakonczonego; rola widzi liczbe warunkow, braki i otwarte sprawy, a nie samo slowo z checkpointu
let ocenDod = null; try { ({ ocenZadanie: ocenDod } = await import('../../sdk/dod.mjs')); } catch { /* wydanie sprzed 0.28.0 */ }

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'); // kopia przypietej wersji (kod)
// 0.8.1: serwer dziala z KOPII przypietej wersji (runtime/orchestrator/<wersja>/), wiec rejestr i katalog runtime bierze z zywego orkiestratora,
// ktory wskazuje launcher przez env (ASF_REJESTR = sciezka registry/projects.yaml, ASF_RUNTIME = runtime/<projekt>); bez env: wlasne polozenie.
const REJESTR = process.env.ASF_REJESTR && existsSync(process.env.ASF_REJESTR) ? path.resolve(process.env.ASF_REJESTR) : path.join(root, 'registry', 'projects.yaml');
const ZYWY_ROOT = process.env.ASF_REJESTR ? path.resolve(path.dirname(REJESTR), '..') : root;
const RUNTIME_BASE = process.env.ASF_RUNTIME ? path.resolve(process.env.ASF_RUNTIME, '..') : path.resolve(ZYWY_ROOT, '..', 'runtime');
const WERSJA = (() => { try { return readFileSync(path.join(root, 'VERSION'), 'utf8').trim(); } catch { return '?'; } })();
const NAZWA = 'orkiestrator';
const WERSJE_PROTOKOLU = ['2026-07-28', '2025-11-25', '2025-06-18', '2025-03-26'];
const log = (...a) => process.stderr.write(`[mcp ${NAZWA}] ${a.join(' ')}\n`);

// ---------- dane (tylko odczyt) ----------
function czytajRejestr() {
  const plik = REJESTR;
  const projects = {};
  if (!existsSync(plik)) return projects;
  let biezacy = null;
  for (const linia of readFileSync(plik, 'utf8').split(/\r?\n/)) {
    if (!linia.trim() || linia.trim().startsWith('#')) continue;
    const m2 = /^  ([\w-]+):\s*$/.exec(linia);
    const m4 = /^    ([\w_]+):\s*'?([^'#]+?)'?\s*(#.*)?$/.exec(linia);
    if (m2) { biezacy = m2[1]; projects[biezacy] = {}; }
    else if (m4 && biezacy) projects[biezacy][m4[1]] = m4[2].trim();
  }
  return projects;
}
const runtimeDir = (projekt) => path.resolve(RUNTIME_BASE, projekt);
const RE_PROJEKT = /^[a-z0-9-]{1,40}$/;
const RE_SESJA = /^[0-9a-f-]{8,64}$/;
const skroc = (s, n = 140) => (s == null ? '' : String(s).replace(/\s+/g, ' ').slice(0, n));

function stanProjektu(projekt) {
  const rejestr = czytajRejestr();
  const wpis = rejestr[projekt];
  if (!wpis) return { blad: `projekt "${projekt}" nie istnieje w rejestrze (dostepne: ${Object.keys(rejestr).join(', ') || 'brak'})` };
  const pin = wpis.orchestrator_version || 'latest';
  const tag = pin === 'latest' ? null : `v${pin}`;
  const tagIstnieje = tag ? spawnSync('git', ['tag', '-l', tag], { cwd: ZYWY_ROOT, encoding: 'utf8' }).stdout.trim() === tag : null;
  const rt = runtimeDir(projekt);
  const audyt = path.join(rt, 'audyt');
  const dzienniki = existsSync(audyt) ? readdirSync(audyt).filter((f) => f.endsWith('.jsonl')).map((f) => ({ f, m: statSync(path.join(audyt, f)).mtimeMs })).sort((a, b) => b.m - a.m) : [];
  return {
    projekt, sciezka: path.resolve(ZYWY_ROOT, wpis.path ?? '').replace(/\\/g, '/'), profil: wpis.profile ?? null,
    wersja_przypieta: pin, wersja_biezaca_orkiestratora: WERSJA, tag_istnieje: tagIstnieje,
    wersja_wyciagnieta: pin !== 'latest' && existsSync(path.resolve(RUNTIME_BASE, 'orchestrator', pin)), rejestr: REJESTR.split(path.sep).join('/'),
    runtime: rt.replace(/\\/g, '/'), liczba_dziennikow: dzienniki.length,
    ostatni_dziennik: dzienniki[0] ? { sesja: dzienniki[0].f.replace('.jsonl', ''), zmieniony: new Date(dzienniki[0].m).toISOString() } : null,
  };
}

function dziennikAudytu(projekt, sesja, limit) {
  const audyt = path.join(runtimeDir(projekt), 'audyt');
  if (!existsSync(audyt)) return { blad: `brak dziennika audytu dla projektu "${projekt}" (${audyt.replace(/\\/g, '/')})` };
  const pliki = readdirSync(audyt).filter((f) => f.endsWith('.jsonl')).map((f) => ({ f, m: statSync(path.join(audyt, f)).mtimeMs })).sort((a, b) => b.m - a.m);
  if (!pliki.length) return { blad: 'brak plikow dziennika' };
  // ostatnia = najnowszy dziennik (zwykle BIEZACA sesja, bo hooki pisza do niego od startu); poprzednia = ostatnia ZAKONCZONA sesja przed biezaca
  if (sesja === 'poprzednia' && pliki.length < 2) return { blad: 'brak poprzedniej sesji (jest tylko biezaca)' };
  const plik = !sesja || sesja === 'ostatnia' ? pliki[0].f : sesja === 'poprzednia' ? pliki[1].f : `${sesja}.jsonl`;
  if (!existsSync(path.join(audyt, plik))) return { blad: `brak dziennika sesji "${sesja}"` };
  const wpisy = readFileSync(path.join(audyt, plik), 'utf8').split(/\r?\n/).filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
  const licz = (f) => wpisy.filter(f).length;
  const odmowy = wpisy.filter((w) => w.decyzja === 'deny' || w.decyzja === 'block').map((w) => ({ czas: w.czas, hook: w.hook, agent: w.agent_type, narzedzie: w.narzedzie ?? w.zdarzenie, cel: skroc(w.plik ?? w.polecenie ?? w.temat ?? '', 100) }));
  const zapisy = wpisy.filter((w) => w.zmiana).map((w) => ({ czas: w.czas, agent: w.agent_type, plik: skroc(String(w.cel ?? '').replace(/^.*[\\/]/, ''), 80) }));
  const mcp = wpisy.filter((w) => typeof w.narzedzie === 'string' && w.narzedzie.startsWith('mcp__'));
  const testy = wpisy.filter((w) => w.zdarzenie === 'PostToolUse' && w.narzedzie === 'Bash' && /mvnw/.test(w.cel ?? ''));
  const wynikiTestow = wpisy.filter((w) => w.testy).map((w) => w.testy);
  return {
    projekt, sesja: plik.replace('.jsonl', ''), zdarzen: wpisy.length, od: wpisy[0]?.czas ?? null, do: wpisy.at(-1)?.czas ?? null,
    narzedzia_ok: licz((w) => w.zdarzenie === 'PostToolUse'), narzedzia_bledy: licz((w) => w.zdarzenie === 'PostToolUseFailure'),
    odmowy: odmowy.length, odmowy_lista: odmowy.slice(0, 10), zapisane_pliki: zapisy.length, zapisane_pliki_lista: zapisy.slice(0, 20),
    subagenci: [...new Set(wpisy.map((w) => w.agent_type).filter((a) => a && a !== 'glowny'))], subagent_start: licz((w) => w.zdarzenie === 'SubagentStart'), subagent_stop: licz((w) => w.zdarzenie === 'SubagentStop'),
    session_end: licz((w) => w.zdarzenie === 'SessionEnd'), wywolania_mcp: mcp.length, uruchomienia_testow: testy.length, wyniki_testow: wynikiTestow.slice(-3),
    ostatnie_wpisy: wpisy.slice(-limit).map((w) => skroc(`${(w.czas ?? '').slice(11, 19)} ${w.zdarzenie} ${w.agent_type ?? ''} ${w.narzedzie ?? w.hook ?? ''} ${w.cel ?? w.plik ?? w.polecenie ?? w.temat ?? w.raport ?? ''}${w.decyzja ? ' -> ' + w.decyzja : ''}`, 160)),
  };
}

// ---------- definicje MCP ----------
const ADNOTACJE = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
const TOOLS = [
  {
    name: 'stan_projektu', title: 'Stan projektu w fabryce',
    description: 'Stan projektu z rejestru orkiestratora: sciezka, profil, przypieta wersja orkiestratora i czy jej tag istnieje, katalog runtime, ostatni dziennik audytu. Uzyj PRZED delegacja zadania, zamiast czytac pliki rejestru i runtime samemu. Tylko odczyt.',
    inputSchema: { type: 'object', properties: { projekt: { type: 'string', description: 'identyfikator projektu z rejestru, np. sklep-demo', pattern: '^[a-z0-9-]{1,40}$' } }, required: ['projekt'], additionalProperties: false },
    annotations: ADNOTACJE,
  },
  {
    name: 'dziennik_audytu', title: 'Dziennik audytu sesji (czarna skrzynka)',
    description: 'Podsumowanie dziennika audytu sesji projektu: liczba zdarzen, narzedzia ok/bledy, odmowy hookow (z powodem), zapisane pliki, subagenci, wywolania MCP, uruchomienia i wyniki testow oraz ostatnie wpisy. Stan POPRZEDNIEJ (zakonczonej) sesji: sesja="poprzednia"; biezaca sesja (co juz zapisano, odmowy): sesja="ostatnia". Tylko odczyt.',
    inputSchema: { type: 'object', properties: { projekt: { type: 'string', pattern: '^[a-z0-9-]{1,40}$', description: 'identyfikator projektu z rejestru' }, sesja: { type: 'string', description: 'id sesji (session_id), "ostatnia" (najnowszy dziennik = zwykle biezaca sesja; domyslnie) albo "poprzednia" (ostatnia zakonczona sesja przed biezaca)' }, limit: { type: 'integer', minimum: 1, maximum: 200, description: 'ile ostatnich wpisow zwrocic (domyslnie 20)' } }, required: ['projekt'], additionalProperties: false },
    annotations: ADNOTACJE,
  },
];
TOOLS.push({
  name: 'znajdz_projekt', title: 'Do ktorego projektu nalezy zadanie',
  description: 'Routing (ADR 0011): zamienia identyfikator (numer zgloszenia KLUCZ-123, sciezke GitLab grupa/repo albo adres MR, sciezke pliku, nazwe projektu) na dokladnie jeden projekt z rejestru albo zwraca odmowe z powodem i kandydatami. Uzyj, zanim zalozysz, ze zadanie dotyczy projektu tej sesji; nie zgaduj.',
  inputSchema: { type: 'object', properties: { identyfikator: { type: 'string', description: 'np. MAG-7, asf/sklep-demo!12, sciezka pliku', maxLength: 300 } }, required: ['identyfikator'], additionalProperties: false },
  annotations: ADNOTACJE,
});
TOOLS.push({
  name: 'checkpoint_workflow', title: 'Checkpoint zadania workflow',
  description: 'Stan zadania prowadzonego przez silnik workflow (E018, ADR 0017): tresc zadania, wynik, stan biezacy i PRZYJETE raporty poprzednich stanow (kryteria z analizy, zmienione pliki z implementacji, wynik testow) oraz, w otwartej rundzie poprawek (E026), pole petla z zamknieta lista poprawek tej rundy. Uzyj na poczatku stanu, zamiast dostawac kryteria w prompcie (straznik zadania blokuje prompt z numerami wygladajacymi jak zgloszenia innego projektu, np. ZAM-1). Tylko odczyt.',
  inputSchema: { type: 'object', properties: { projekt: { type: 'string', pattern: '^[a-z0-9-]{1,40}$', description: 'identyfikator projektu z rejestru' }, zadanie: { type: 'string', pattern: '^[A-Za-z0-9_-]{1,60}$', description: 'identyfikator zadania, np. PLAT-4 (nazwa pliku checkpointu)' } }, required: ['projekt', 'zadanie'], additionalProperties: false },
  annotations: ADNOTACJE,
});
const RESOURCES = [{ uri: 'orkiestrator://rejestr', name: 'rejestr projektow', title: 'Rejestr projektow orkiestratora', description: 'registry/projects.yaml: identyfikator, sciezka, profil, przypieta wersja', mimeType: 'text/plain' }];
const RESOURCE_TEMPLATES = [{ uriTemplate: 'orkiestrator://audyt/{projekt}/ostatni', name: 'ostatni dziennik audytu', description: 'podsumowanie ostatniego dziennika audytu projektu', mimeType: 'application/json' }];
const PROMPTS = [{ name: 'stan-fabryki', title: 'Stan fabryki przed delegacja', description: 'Podsumuj stan fabryki dla projektu (wersja, odmowy, zmiany, testy) zanim cokolwiek zdelegujesz', arguments: [{ name: 'projekt', description: 'identyfikator projektu z rejestru', required: true }] }];

const wynikNarzedzia = (dane, blad) => (blad
  ? { content: [{ type: 'text', text: `BLAD: ${blad}` }], isError: true }
  : { content: [{ type: 'text', text: JSON.stringify(dane, null, 1) }], structuredContent: dane });

function wywolaj(nazwa, args) {
  const a = args ?? {};
  if (nazwa === 'znajdz_projekt') {
    const ident = String(a.identyfikator ?? '');
    if (!ident.trim() || ident.length > 300) return wynikNarzedzia(null, 'identyfikator pusty albo dluzszy niz 300 znakow');
    const r = routuj(ident, czytajRejestr(), { root: ZYWY_ROOT });
    return r.ok ? wynikNarzedzia({ identyfikator: ident, projekt: r.projekt, regula: r.regula, dopasowanie: r.dopasowanie, projekt_tej_sesji: process.env.ASF_PROJECT ?? null, to_projekt_tej_sesji: r.projekt === process.env.ASF_PROJECT }) : wynikNarzedzia(null, `ODMOWA routingu: ${r.powod}${r.kandydaci.length ? ' · kandydaci: ' + r.kandydaci.join(', ') : ''}`);
  }
  const projekt = String(a.projekt ?? '');
  if (!RE_PROJEKT.test(projekt) || projekt.includes('..')) return wynikNarzedzia(null, `niepoprawny identyfikator projektu: "${skroc(projekt, 40)}" (dozwolone: ^[a-z0-9-]{1,40}$)`);
  if (nazwa === 'stan_projektu') { const s = stanProjektu(projekt); return wynikNarzedzia(s, s.blad); }
  if (nazwa === 'checkpoint_workflow') {
    const zadanie = String(a.zadanie ?? '');
    if (!/^[A-Za-z0-9_-]{1,60}$/.test(zadanie)) return wynikNarzedzia(null, `niepoprawny identyfikator zadania: "${skroc(zadanie, 40)}"`);
    const plik = path.join(RUNTIME_BASE, projekt, 'workflow', `${zadanie}.json`);
    if (!existsSync(plik)) return wynikNarzedzia(null, `brak checkpointu ${projekt}/workflow/${zadanie}.json`);
    try {
      const c = JSON.parse(readFileSync(plik, 'utf8'));
      const stany = Object.fromEntries(Object.entries(c.stany ?? {}).map(([k, v]) => [k, { status: v.status, proby: (v.proby ?? []).length, raport: v.status === 'zakonczony' ? v.raport ?? null : null }]));
      // 0.26.0 (E026, ADR 0026): otwarta runda poprawek: numer, limit i ZAMKNIETA lista pozycji dla developera (bez sciezek testow i bez raportow recenzentow)
      const R = (c.petla?.rundy ?? []).at(-1); const petla = R && R.wynik == null ? { runda: R.nr, dozwolone: c.petla.dozwolone, lista: (R.lista ?? []).map((x) => ({ id: x.id, zrodlo: x.z, plik: x.plik ?? null, linia: x.linia ?? null, kryterium: x.kryterium ?? null, opis: x.tytul ?? null, wywolanie: x.wywolanie ?? null, oczekiwane: x.oczekiwane ?? null, szczegoly: x.szczegoly ?? null, ma_test: Boolean(x.test) })) } : null;
      // 0.27.0 (E027, ADR 0027): slowo GOTOWE nie mowi, czy dotyczy tego, co lezy na dysku. Pole swiezosc jest liczone teraz (odcisk z dysku przeciwko akceptacji),
      // a otwarte uniewaznienie mowi roli, co sie zmienilo i od ktorego stanu zadanie idzie ponownie.
      let swiezosc = null; const wpis = czytajRejestr()[projekt];
      if (zbadajSwiezosc && wpis?.path && (c.wynik === 'GOTOWE' || c.akceptacje?.length || c.uniewaznienia?.length)) { try {
        const b = zbadajSwiezosc({ cp: c, dir: path.resolve(ZYWY_ROOT, wpis.path), profil: wpis.profile, wersja: wpis.orchestrator_version, runtime: path.join(RUNTIME_BASE, projekt), repo: ZYWY_ROOT });
        const u = (c.uniewaznienia ?? []).at(-1);
        swiezosc = { stan: b.ocena.stan, akceptacja: b.ocena.akceptacja?.nr ?? null, zmienione: b.ocena.zmienione, wraca_do: b.wraca, pliki: b.pliki.filter((p) => p.kategoria !== 'nieistotne').map((p) => ({ plik: p.plik, kategoria: p.kategoria })), ...(u && !u.wynik ? { uniewaznienie: { nr: u.nr, zmienione: u.zmienione, wraca_do: u.wraca_do, pliki: u.pliki, powod: u.powod ?? null } } : {}) };
      } catch (e) { swiezosc = { stan: 'NIEZNANA', powod: skroc(e?.message ?? e, 80) }; } }
      let dod = null;
      if (ocenDod && wpis?.path && (c.wynik === 'GOTOWE' || c.wynik === 'NIEUKONCZONE')) { try {
        const { ocena, fakty } = ocenDod({ cp: c, projektDir: path.resolve(ZYWY_ROOT, wpis.path), runtime: path.join(RUNTIME_BASE, projekt), profil: wpis.profile, wersja: wpis.orchestrator_version, repo: ZYWY_ROOT });
        dod = { spelniona: ocena.gotowe, spelnione: ocena.spelnione, wszystkie: ocena.wszystkie, braki: ocena.warunki.filter((x) => x.wynik !== 'SPELNIONY').map((x) => ({ id: x.id, wynik: x.wynik, dowod: skroc(x.dowod, 160) })), sprawy_do_decyzji: fakty.blokery.sprawy.filter((s) => s.stan !== 'ZAMKNIETA').map((s) => ({ id: s.id, stan: s.stan, zrodlo: s.zrodlo, tresc: skroc(s.tresc, 160) })) };
      } catch (e) { dod = { spelniona: false, powod: skroc(e?.message ?? e, 80) }; } }
      return wynikNarzedzia({ projekt, zadanie: c.zadanie, workflow: c.workflow, tresc: c.tresc, wynik: c.wynik, stan_biezacy: c.stan_biezacy, koszt_suma: c.koszt_suma, ...(swiezosc ? { swiezosc } : {}), ...(dod ? { dod } : {}), ...(petla ? { petla } : {}), stany });
    } catch (e) { return wynikNarzedzia(null, `checkpoint nieczytelny: ${skroc(e?.message ?? e, 80)}`); }
  }
  if (nazwa === 'dziennik_audytu') {
    if (!czytajRejestr()[projekt]) return wynikNarzedzia(null, `projekt "${projekt}" nie istnieje w rejestrze`);
    const sesja = a.sesja == null ? 'ostatnia' : String(a.sesja);
    if (sesja !== 'ostatnia' && sesja !== 'poprzednia' && !RE_SESJA.test(sesja)) return wynikNarzedzia(null, `niepoprawny id sesji: "${skroc(sesja, 40)}"`);
    const limit = a.limit == null ? 20 : Number(a.limit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 200) return wynikNarzedzia(null, `limit poza zakresem 1-200: ${skroc(String(a.limit), 20)}`);
    const d = dziennikAudytu(projekt, sesja, limit); return wynikNarzedzia(d, d.blad);
  }
  return wynikNarzedzia(null, `nieznane narzedzie: ${skroc(nazwa, 60)}`);
}

// ---------- JSON-RPC po liniach ----------
const odpowiedz = (id, result) => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, result }) + '\n');
const blad = (id, code, message) => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, error: { code, message } }) + '\n');

function obsluz(msg) {
  const { id, method, params } = msg;
  if (method?.startsWith('notifications/')) return; // bez odpowiedzi
  if (id === undefined) return;
  switch (method) {
    case 'initialize': {
      const prop = String(params?.protocolVersion ?? '');
      const wersja = WERSJE_PROTOKOLU.includes(prop) ? prop : '2025-06-18';
      return odpowiedz(id, { protocolVersion: wersja, capabilities: { tools: { listChanged: false }, resources: { subscribe: false, listChanged: false }, prompts: { listChanged: false } }, serverInfo: { name: NAZWA, title: 'Orkiestrator AI Software Factory (tylko odczyt)', version: WERSJA }, instructions: `Serwer tylko do odczytu ze stanem fabryki. Przed delegacja zadania wywolaj stan_projektu i dziennik_audytu dla projektu biezacej sesji (${process.env.ASF_PROJECT ?? 'z rejestru'}); nie czytaj plikow rejestru ani runtime samodzielnie. Zapis i polecenia nie przechodza przez ten serwer.` });
    }
    case 'ping': return odpowiedz(id, {});
    case 'tools/list': return odpowiedz(id, { tools: TOOLS });
    case 'tools/call': { try { return odpowiedz(id, wywolaj(String(params?.name ?? ''), params?.arguments)); } catch (e) { return odpowiedz(id, wynikNarzedzia(null, `wyjatek serwera: ${skroc(e?.message ?? e, 120)}`)); } }
    case 'resources/list': return odpowiedz(id, { resources: RESOURCES });
    case 'resources/templates/list': return odpowiedz(id, { resourceTemplates: RESOURCE_TEMPLATES });
    case 'resources/read': {
      const uri = String(params?.uri ?? '');
      if (uri === 'orkiestrator://rejestr') { return odpowiedz(id, { contents: [{ uri, mimeType: 'text/plain', text: existsSync(REJESTR) ? readFileSync(REJESTR, 'utf8') : '(brak rejestru)' }] }); }
      const m = /^orkiestrator:\/\/audyt\/([a-z0-9-]{1,40})\/ostatni$/.exec(uri);
      if (m) { const d = dziennikAudytu(m[1], 'ostatnia', 20); return odpowiedz(id, { contents: [{ uri, mimeType: 'application/json', text: JSON.stringify(d, null, 1) }] }); }
      return blad(id, -32002, `nieznany zasob: ${skroc(uri, 80)}`);
    }
    case 'prompts/list': return odpowiedz(id, { prompts: PROMPTS });
    case 'prompts/get': {
      if (params?.name !== 'stan-fabryki') return blad(id, -32602, `nieznany prompt: ${skroc(params?.name, 60)}`);
      const projekt = String(params?.arguments?.projekt ?? process.env.ASF_PROJECT ?? '');
      return odpowiedz(id, { description: 'Stan fabryki przed delegacja', messages: [{ role: 'user', content: { type: 'text', text: `Podsumuj stan fabryki dla projektu ${projekt}: wywolaj stan_projektu i dziennik_audytu (sesja: poprzednia) i podaj w czterech liniach: WERSJA PRZYPIETA, ODMOWY OSTATNIEJ SESJI (z powodami), ZMIENIONE PLIKI, WYNIK TESTOW. Nie czytaj plikow runtime samodzielnie.` } }] });
    }
    default: return blad(id, -32601, `nieznana metoda: ${skroc(method, 60)}`);
  }
}

const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on('line', (linia) => {
  if (!linia.trim()) return;
  let msg; try { msg = JSON.parse(linia); } catch { return blad(null, -32700, 'niepoprawny JSON'); }
  try { obsluz(msg); } catch (e) { log('blad obslugi:', e?.message ?? e); if (msg?.id !== undefined) blad(msg.id, -32603, 'blad wewnetrzny serwera'); }
});
rl.on('close', () => { log('stdin zamkniety, koncze'); process.exit(0); });
log(`start v${WERSJA}, projekt sesji: ${process.env.ASF_PROJECT ?? '(brak)'}, kod: ${root}, rejestr: ${REJESTR}, runtime: ${RUNTIME_BASE}`);
