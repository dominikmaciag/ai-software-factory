// Walidator fixture E086 (bramka przed kazdym renderem). Uzycie: node evidence/walidacja-fixture.mjs
// 1) sklada stan z events.json reducerem (mock-data/reducer.mjs), 2) sprawdza reguly i spojnosc z plikami opisowymi,
// 3) testy mutacyjne: celowo psuje strumien i wymaga, zeby walidator to wykryl, 4) zapisuje migawki dla scen (evidence/mission.demo.json).
// To dowod spojnosci SYMULACJI, nie dowod dzialania Firstmate ani zadnej integracji.
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { odtworz } from '../mock-data/reducer.mjs';

const tu = path.dirname(fileURLToPath(import.meta.url));
const md = (n) => readFile(path.join(tu, '../mock-data', n), 'utf8').then(JSON.parse);
const [epic, backlog, task, agents, decisions, contracts, mrs, pipes, runs, evs] = await Promise.all(['epic.json', 'backlog.json', 'task.json', 'agents.json', 'decisions.json', 'contracts.json', 'merge-requests.json', 'pipelines.json', 'test-runs.json', 'events.json'].map(md));
const SHA1 = mrs.mr.rewizje[0].sha, SHA2 = mrs.mr.rewizje[1].sha;
const min = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/** Pelna walidacja strumienia; zwraca liste bledow (pusta = OK) oraz wynik reducera. */
function waliduj(events) {
  const b = [];
  const ok = (war, m) => { if (!war) b.push(m); };
  // --- struktura ---
  const ids = new Set();
  let poprz = 0;
  const znaneIssue = new Set([...backlog.issues.map((i) => i.key), ...backlog.subtaski.map((s) => s.key)]);
  const znaniAgenci = new Map(agents.agenci.map((a) => [a.id, a]));
  for (const e of events) {
    ok(!ids.has(e.event_id), `duplikat event_id ${e.event_id}`); ids.add(e.event_id);
    for (const k of ['event_id', 'timestamp', 'run_id', 'event_type', 'actor_type', 'correlation_id', 'epic_key', 'project_key']) ok(e[k] != null, `${e.event_id}: brak pola ${k}`);
    ok(/^\d\d:\d\d$/.test(e.timestamp ?? ''), `${e.event_id}: zly format czasu ${e.timestamp}`);
    const m = min(e.timestamp ?? '00:00');
    ok(m >= poprz, `${e.event_id}: czas ${e.timestamp} cofa sie`); poprz = Math.max(poprz, m);
    ok(m >= min(epic.dzien.od) && m <= min(epic.dzien.do), `${e.event_id}: czas ${e.timestamp} poza dniem ${epic.dzien.od}-${epic.dzien.do}`);
    if (e.agent_id) { ok(znaniAgenci.has(e.agent_id), `${e.event_id}: nieznany agent ${e.agent_id}`); ok(e.actor_type === znaniAgenci.get(e.agent_id)?.typ, `${e.event_id}: actor_type ${e.actor_type} niezgodny z ${e.agent_id}`); }
    if (e.issue_key) ok(znaneIssue.has(e.issue_key), `${e.event_id}: nieznane issue ${e.issue_key}`);
    if (e.commit_sha) ok([SHA1, SHA2].includes(e.commit_sha), `${e.event_id}: nieznany SHA ${e.commit_sha}`);
    if (e.mr_iid) ok(e.mr_iid === mrs.mr.iid, `${e.event_id}: nieznany MR ${e.mr_iid}`);
  }
  // sesja = jeden agent i jedno zadanie
  const sesje = new Map();
  for (const e of events) if (e.session_id) { const k = `${e.agent_id}|${e.issue_key}`; ok(!sesje.has(e.session_id) || sesje.get(e.session_id) === k, `${e.event_id}: sesja ${e.session_id} uzyta dla ${k} i ${sesje.get(e.session_id)}`); sesje.set(e.session_id, k); }

  // --- reducer: cztery maszyny stanow, zgody, SHA ---
  const { stan, migawki } = odtworz({ epic, backlog, agents, events });
  b.push(...stan.bledy);

  // --- stan poczatkowy i koncowy ---
  const s0 = migawki[0].stan;
  ok(s0.epic.done === 2 && s0.epic.total === 8, `epic na starcie ${s0.epic.done}/${s0.epic.total}, oczekiwano 2/8`);
  ok(stan.epic.done === 5 && stan.epic.total === 8, `epic na koncu ${stan.epic.done}/${stan.epic.total}, oczekiwano 5/8`);
  ok(stan.epic.status === 'In Progress', 'epic nie moze zostac zamkniety');
  const oczek = { 'AI-101': 'Done', 'AI-102': 'Done', 'AI-123': 'Done', 'AI-124': 'Done', 'AI-125': 'In Progress', 'AI-126': 'Done', 'AI-127': 'In Progress', 'AI-128': 'Backlog' };
  for (const [k, v] of Object.entries(oczek)) ok(stan.issues[k]?.status === v, `${k} konczy jako ${stan.issues[k]?.status}, oczekiwano ${v}`);
  for (const s of Object.values(stan.subtaski)) ok(s.status === 'Done', `subtask ${s.key} konczy jako ${s.status}`);
  ok(stan.mr.stan === 'Merged' && stan.mr.sha === SHA2 && stan.mr.approved_sha === SHA2, `MR konczy jako ${stan.mr.stan} @${stan.mr.sha}`);
  ok(stan.mr.dyskusje.every((d) => d.rozwiazana), 'nierozwiazana dyskusja w MR');
  ok(Object.values(stan.agenci).every((a) => a.typ === 'human' || a.status !== 'Working' || ['AI-125', 'AI-127'].includes(a.issue)), 'na koncu dnia pracuja tylko sesje AI-125 i AI-127');

  // --- kolejnosc zgod i kontroli dla AI-124 ---
  const kiedy = (f) => { const i = events.findIndex(f); return i < 0 ? null : i; };
  const kroki = [
    ['zgoda na publikacje MR', kiedy((e) => e.event_type === 'approval' && e.zgoda === 'mr_publication')],
    ['otwarcie MR', kiedy((e) => e.event_type === 'mr.open')],
    ['pipeline #8421 failed', kiedy((e) => e.event_type === 'pipeline.finish' && e.pipeline_id === 8421)],
    ['Changes Requested', kiedy((e) => e.event_type === 'mr.review' && e.wynik === 'changes_requested')],
    ['nowa rewizja', kiedy((e) => e.event_type === 'commit' && e.commit_sha === SHA2)],
    ['pipeline #8422 passed', kiedy((e) => e.event_type === 'pipeline.finish' && e.pipeline_id === 8422)],
    ['review aktualnego SHA', kiedy((e) => e.event_type === 'mr.review' && e.wynik === 'approved')],
    ['QA-42 passed', kiedy((e) => e.event_type === 'test.finish' && e.test_run_id === 'QA-42')],
    ['UAT', kiedy((e) => e.event_type === 'approval' && e.zgoda === 'uat')],
    ['zgoda na merge', kiedy((e) => e.event_type === 'approval' && e.zgoda === 'merge')],
    ['merge', kiedy((e) => e.event_type === 'mr.merge')],
    ['AI-124 Done', kiedy((e) => e.event_type === 'issue.status' && e.issue_key === 'AI-124' && e.new_status === 'Done')],
  ];
  for (let i = 0; i < kroki.length; i++) { ok(kroki[i][1] != null, `brak kroku: ${kroki[i][0]}`); if (i && kroki[i][1] != null && kroki[i - 1][1] != null) ok(kroki[i][1] > kroki[i - 1][1], `kolejnosc: "${kroki[i][0]}" przed "${kroki[i - 1][0]}"`); }
  // blokada AI-123 zdjeta przed odbiorem AI-124
  const odblok = kiedy((e) => e.event_type === 'issue.blocker' && e.issue_key === 'AI-124' && e.blocker == null);
  const ai123 = kiedy((e) => e.event_type === 'issue.status' && e.issue_key === 'AI-123' && e.new_status === 'Done');
  const rfa = kiedy((e) => e.event_type === 'issue.status' && e.issue_key === 'AI-124' && e.new_status === 'Ready for Acceptance');
  ok(ai123 != null && odblok != null && rfa != null && ai123 <= odblok && odblok < rfa, 'blokada AI-123 musi zniknac po AI-123 Done i przed Ready for Acceptance AI-124');
  // development ruszyl mimo blokady (blokada dotyczy odbioru)
  const dev = kiedy((e) => e.event_type === 'issue.status' && e.issue_key === 'AI-124' && e.new_status === 'In Progress');
  ok(dev != null && odblok != null && dev < odblok, 'development AI-124 ma ruszyc przed zdjeciem blokady (blokada dotyczy odbioru)');
  // QA nie raportuje wynikow przed test runem na aktualnym SHA
  const pierwszyTC = kiedy((e) => e.event_type === 'test.case');
  ok(pierwszyTC != null && pierwszyTC > kroki[4][1], 'wyniki QA przed nowa rewizja');

  // --- spojnosc z plikami opisowymi ---
  for (const p of pipes.pipelines) {
    const st = events.find((e) => e.event_type === 'pipeline.start' && e.pipeline_id === p.id), fin = events.find((e) => e.event_type === 'pipeline.finish' && e.pipeline_id === p.id);
    ok(st?.commit_sha === p.sha, `pipelines.json #${p.id}: SHA ${p.sha} != zdarzenie ${st?.commit_sha}`);
    ok(fin?.status === p.wynik, `pipelines.json #${p.id}: wynik ${p.wynik} != zdarzenie ${fin?.status}`);
    ok(JSON.stringify(stan.pipelines[p.id]?.etapy) === JSON.stringify(p.etapy), `pipelines.json #${p.id}: etapy niezgodne ze strumieniem`);
    ok(events.filter((e) => e.pipeline_id === p.id).every((e) => e.commit_sha === p.sha), `pipeline #${p.id} przypisany do innego SHA`);
    const rew = mrs.mr.rewizje.find((r) => r.sha === p.sha); ok(rew?.pipeline === p.id, `merge-requests.json: rewizja ${p.sha} nie wskazuje #${p.id}`);
  }
  for (const r of mrs.mr.rewizje) {
    const c = events.find((e) => e.event_type === 'commit' && e.commit_sha === r.sha); ok(c && c.timestamp === r.czas && c.agent_id === r.autor, `rewizja ${r.sha}: brak zgodnego commita`);
    const rv = events.find((e) => e.event_type === 'mr.review' && e.commit_sha === r.sha); ok(rv?.wynik === r.review, `rewizja ${r.sha}: review ${r.review} != ${rv?.wynik}`);
  }
  ok(events.find((e) => e.event_type === 'commit')?.branch === mrs.mr.source, 'branch commita != source MR');
  const d = mrs.mr.dyskusje[0], kom = events.find((e) => e.event_type === 'mr.comment'), odp = events.find((e) => e.event_type === 'mr.resolve');
  ok(kom?.tekst === d.tekst && kom?.commit_sha === d.sha && kom?.linia === d.linia && kom?.plik === d.plik, 'komentarz review niezgodny z merge-requests.json');
  ok(odp?.tekst === d.odpowiedz.tekst && odp?.dyskusja === kom?.event_id, 'odpowiedz na review niezgodna z merge-requests.json');
  for (const z of decisions.zgody) { const e = events.find((x) => x.event_type === 'approval' && x.zgoda === z.id); ok(e && e.agent_id === z.kto && e.timestamp === z.czas, `decisions.json: zgoda ${z.id} niezgodna ze strumieniem`); }
  for (const dc of decisions.decyzje) { const e = events.find((x) => x.event_type === 'decision' && x.artifact_id === dc.id); ok(e && e.agent_id === dc.kto && e.timestamp === dc.czas, `decisions.json: decyzja ${dc.id} niezgodna ze strumieniem`); }
  ok(events.some((e) => e.event_type === 'contract.publish' && e.artifact_id === contracts.id && e.wersja === contracts.wersja), 'kontrakt z contracts.json nie zostal opublikowany w strumieniu');
  ok(!contracts.endpointy[1].parametry.some((p) => ['page', 'size'].includes(p)), 'eksport nie moze miec paginacji');
  const run = runs.runy[0];
  ok(events.find((e) => e.event_type === 'test.run')?.commit_sha === run.sha && run.sha === SHA2, 'QA-42 nie jest przypisany do aktualnego SHA');
  ok(JSON.stringify(Object.keys(stan.testRuny['QA-42']?.przypadki ?? {})) === JSON.stringify(run.przypadki.map((p) => p.id)), 'przypadki QA-42 niezgodne ze strumieniem');
  ok(['AC1', 'AC2', 'AC3', 'AC4'].every((ac) => run.przypadki.some((p) => p.ac === ac)), 'QA-42 nie pokrywa AC1-AC4');
  ok(task.ac.przed.length === 5 && task.ac.po.length === 5 && task.ac.po[1].tekst.includes('10 000'), 'task.json: AC niekompletne');
  ok(mrs.mr.worktrees.every((w) => events.some((e) => e.worktree === w)), 'worktree z MR nie wystepuje w strumieniu');
  ok(backlog.subtaski.every((s) => events.some((e) => e.event_type === 'agent.status' && e.agent_id === s.agent && e.issue_key === s.key)), 'subtask bez sesji wlasciwej roli');

  ok(epic.jira_url === 'https://jira.dominikmaciag.com/browse/', 'adres makiety Jira ma byc na domenie autora (jira.dominikmaciag.com)');
  ok(backlog.issues.every((i) => i.sprint === epic.sprint_nr), 'kazde zadanie epica musi nalezec do biezacego sprintu');
  ok(epic.sprint_dzien >= 1 && epic.sprint_dzien <= epic.sprint_dni, 'dzien sprintu poza zakresem');
  // --- regresja 12 -> 3 ---
  const W = runs.dane.wykonania, lic = (st) => W.filter((w) => w.status === st).length;
  ok(W.length === 12 && lic('FAILED') === 3 && lic('SUCCEEDED') === 5 && lic('RUNNING') === 4, `dane tenantu A: ${W.length} (${lic('FAILED')}/${lic('SUCCEEDED')}/${lic('RUNNING')}), oczekiwano 12 (3/5/4)`);
  ok(runs.dane.tenantB_wykonania.length === 2 && runs.dane.tenantB_wykonania.every((w) => w.status === 'FAILED' && w.tenant === 'B'), 'dane tenantu B: oczekiwano 2 FAILED');
  ok(new Set([...W, ...runs.dane.tenantB_wykonania].map((w) => w.id)).size === 14, 'duplikaty ID wykonan');
  const fail = events.find((e) => e.event_type === 'pipeline.stage' && e.status === 'failed');
  ok(fail?.pipeline_id === 8421 && fail?.etap === 'test' && /expected 3 .*got 12/.test(fail?.tekst ?? ''), 'blad pipeline #8421 nie mowi "expected 3 ... got 12"');
  ok(runs.regresja.oczekiwane === lic('FAILED') && runs.regresja.przed.wynik === W.length && runs.regresja.po.wynik === lic('FAILED') && runs.regresja.przed.sha === SHA1 && runs.regresja.po.sha === SHA2, 'test-runs.json: regresja niezgodna z danymi');
  ok(pipes.pipelines[0].log.some((l) => l.includes(fail?.tekst ?? '???')), 'log #8421 nie zawiera bledu ze strumienia');
  ok(/3 FAILED/.test(d.odpowiedz.tekst) && d.odpowiedz.tekst.includes(SHA2), 'odpowiedz nie wskazuje 3 FAILED i nowego SHA');
  const dp = mrs.mr.diff.przed; ok(dp.linie[dp.linia_bledu - dp.od]?.includes('findByTenantId(tenantId)') && d.linia === dp.linia_bledu, 'komentarz nie stoi przy linii findByTenantId(tenantId)');
  ok(mrs.mr.diff.po.linie.some((l) => l.includes('ExecutionCriteria.of(tenantId, status)')) && mrs.mr.diff.po.linie.some((l) => l.includes('EXPORT_LIMIT')), 'poprawka nie pokazuje wspolnych kryteriow i limitu');
  ok(run.przypadki.find((p) => p.id === 'TC-01').then.includes('3') && run.przypadki.find((p) => p.id === 'TC-02').then.includes('3'), 'TC-01/TC-02 nie oczekuja 3');
  return { bledy: b, stan, migawki };
}

// --- testy mutacyjne: kazda mutacja musi zostac wykryta ---
const kopia = () => structuredClone(evs.events);
const idx = (E, f) => E.findIndex(f);
const mutacje = [
  ['usun zgode na merge', (E) => E.splice(idx(E, (e) => e.zgoda === 'merge'), 1)],
  ['usun UAT', (E) => E.splice(idx(E, (e) => e.zgoda === 'uat'), 1)],
  ['usun zgode na publikacje MR', (E) => E.splice(idx(E, (e) => e.zgoda === 'mr_publication'), 1)],
  ['zgode na merge wydaje agent', (E) => { const e = E.find((x) => x.zgoda === 'merge'); e.agent_id = 'firstmate'; e.actor_type = 'agent'; }],
  ['AI-124 Done przed merge', (E) => { const i = idx(E, (e) => e.issue_key === 'AI-124' && e.new_status === 'Done'); const [x] = E.splice(i, 1); x.timestamp = E[idx(E, (e) => e.event_type === 'mr.merge')].timestamp; E.splice(idx(E, (e) => e.event_type === 'mr.merge'), 0, x); }],
  ['approve dotyczy starego SHA', (E) => { E.find((e) => e.event_type === 'mr.review' && e.wynik === 'approved').commit_sha = SHA1; }],
  ['pipeline #8422 na starym SHA', (E) => { for (const e of E) if (e.pipeline_id === 8422) e.commit_sha = SHA1; }],
  ['pipeline #8422 konczy sie failed', (E) => { E.find((e) => e.event_type === 'pipeline.finish' && e.pipeline_id === 8422).status = 'failed'; }],
  ['brak nowego review po nowej rewizji', (E) => E.splice(idx(E, (e) => e.event_type === 'mr.review' && e.wynik === 'approved'), 1)],
  ['blokada AI-123 nie zostaje zdjeta', (E) => E.splice(idx(E, (e) => e.event_type === 'issue.blocker'), 1)],
  ['QA-42 nie konczy sie przed merge', (E) => E.splice(idx(E, (e) => e.event_type === 'test.finish'), 1)],
  ['jeden przypadek QA failed, run passed', (E) => { E.find((e) => e.event_type === 'test.case' && e.przypadek === 'TC-05').status = 'failed'; }],
  ['niedozwolone przejscie Refinement -> In Progress', (E) => { const e = E.find((x) => x.issue_key === 'AI-124' && x.new_status === 'Ready for Dev'); e.new_status = 'In Progress'; }],
  ['jedna sesja, dwa zadania naraz', (E) => { const i = idx(E, (e) => e.agent_id === 'backend-a' && e.event_type === 'agent.file'); E.splice(i, 0, { ...E[i], event_id: 'EV-X01', event_type: 'agent.status', new_status: 'Working', issue_key: 'AI-127' }); }],
  ['duplikat event_id', (E) => { E[5].event_id = E[4].event_id; }],
  ['czas cofa sie', (E) => { E[40].timestamp = '09:01'; }],
  ['epic 6/8 (AI-125 Done bez sciezki)', (E) => E.push({ ...E.at(-1), event_id: 'EV-X02', event_type: 'issue.status', issue_key: 'AI-125', previous_status: 'In Progress', new_status: 'Done', agent_id: 'po', actor_type: 'human' })],
  ['blad testu mowi 10 zamiast 12', (E) => { const e = E.find((x) => x.event_type === 'pipeline.stage' && x.status === 'failed'); e.tekst = e.tekst.replace('got 12', 'got 10'); }],
  ['komentarz review inny niz w MR', (E) => { E.find((e) => e.event_type === 'mr.comment').tekst = 'Looks wrong.'; }],
  ['merge bez zielonego pipeline (usun #8422)', (E) => { for (let i = E.length - 1; i >= 0; i--) if (E[i].pipeline_id === 8422) E.splice(i, 1); }],
];

const wynik = waliduj(evs.events);
const linie = [];
const p = (s = '') => { linie.push(s); console.log(s); };
p('WALIDACJA FIXTURE E086 (symulacja, dane fikcyjne)');
p(`zdarzen: ${evs.events.length} · issues: ${backlog.issues.length} · subtaski: ${backlog.subtaski.length} · role: ${agents.agenci.length} · dzien ${epic.dzien.od}-${epic.dzien.do}`);
p(`epic ${epic.key}: ${wynik.migawki[0].stan.epic.done}/8 -> ${wynik.stan.epic.done}/8, status ${wynik.stan.epic.status}`);
p(`MR !${mrs.mr.iid}: ${wynik.stan.mr.stan} @ ${wynik.stan.mr.sha}; pipeline #8421 ${wynik.stan.pipelines[8421]?.stan} (${wynik.stan.pipelines[8421]?.sha}); #8422 ${wynik.stan.pipelines[8422]?.stan} (${wynik.stan.pipelines[8422]?.sha}); QA-42 ${wynik.stan.testRuny['QA-42']?.stan} (${wynik.stan.testRuny['QA-42']?.sha})`);
p(`regresja: oczekiwane ${runs.regresja.oczekiwane}, ${SHA1} -> ${runs.regresja.przed.wynik}, ${SHA2} -> ${runs.regresja.po.wynik}`);
p('');
p(`bledy fixture: ${wynik.bledy.length}`);
for (const x of wynik.bledy) p('  ✕ ' + x);
p('');
p('testy mutacyjne (kazda celowa usterka musi zostac wykryta):');
let niewykryte = 0;
for (const [nazwa, f] of mutacje) {
  const E = kopia(); f(E);
  let bl; try { bl = waliduj(E).bledy; } catch (err) { bl = ['wyjatek: ' + err.message]; }
  if (!bl.length) niewykryte++;
  p(`  ${bl.length ? '✓ wykryto' : '✕ NIE WYKRYTO'}  ${nazwa}${bl.length ? ' → ' + bl[0] : ''}`);
}
p('');
const OK = wynik.bledy.length === 0 && niewykryte === 0;
p(OK ? `WYNIK: OK (0 bledow, ${mutacje.length}/${mutacje.length} mutacji wykrytych)` : `WYNIK: BLAD (${wynik.bledy.length} bledow, ${niewykryte} niewykrytych mutacji)`);
await writeFile(path.join(tu, 'walidacja-fixture.txt'), linie.join('\n') + '\n');

if (OK) {
  // migawki dla scen: vt = minuty od polnocy z ulamkiem (zdarzenia z tej samej minuty rozlozone rowno)
  const naMinute = {}; for (const e of evs.events) naMinute[e.timestamp] = (naMinute[e.timestamp] ?? 0) + 1;
  const licz = {};
  const migawki = wynik.migawki.map((m, i) => {
    let vt = min(m.timestamp);
    if (i > 0) { const k = (licz[m.timestamp] = (licz[m.timestamp] ?? 0) + 1) - 1; vt += k / naMinute[m.timestamp]; }
    const { bledy, ...stan } = m.stan;
    return { i, event_id: m.event_id, timestamp: m.timestamp, vt: Math.round(vt * 1000) / 1000, stan };
  });
  const demo = { mock: true, epic, kolumny: backlog.kolumny, subtaski: backlog.subtaski, task, agenci: agents.agenci, decyzje: decisions, kontrakt: contracts, mr: mrs.mr, pipelines: pipes.pipelines, testy: runs, events: evs.events, migawki };
  const out = JSON.stringify(demo);
  await writeFile(path.join(tu, 'mission.demo.json'), out);
  console.log(`mission.demo.json: ${migawki.length} migawek, ${(out.length / 1024).toFixed(0)} KB`);
}
process.exit(OK ? 0 : 1);
