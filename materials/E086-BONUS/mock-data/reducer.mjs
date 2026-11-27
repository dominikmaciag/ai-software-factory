// Reducer stanu symulacji E086 (jedno zrodlo prawdy dla wszystkich ekranow). Wszystkie dane sa FIKCYJNE (mock).
// Stan = wynik zlozenia zdarzen z events.json w kolejnosci; cztery OSOBNE maszyny stanow: issue (Jira), agent (sesja), MR, pipeline.
// Uzywany przez walidator (evidence/walidacja-fixture.mjs) i do wygenerowania migawek dla scen (evidence/mission.demo.json).

export const KOLUMNY = ['Backlog', 'Refinement', 'Ready for Dev', 'In Progress', 'Code Review', 'QA', 'Ready for Acceptance', 'Done'];
// dozwolone przejscia statusu issue (story/bug/task); powrot z Code Review / QA do In Progress to poprawka
export const PRZEJSCIA_ISSUE = {
  Backlog: ['Refinement', 'Ready for Dev'],
  Refinement: ['Ready for Dev', 'Backlog'],
  'Ready for Dev': ['In Progress'],
  'In Progress': ['Code Review'],
  'Code Review': ['QA', 'In Progress'],
  QA: ['Ready for Acceptance', 'In Progress'],
  'Ready for Acceptance': ['Done', 'In Progress'],
  Done: [],
};
export const PRZEJSCIA_SUBTASK = { 'To Do': ['In Progress'], 'In Progress': ['Done', 'To Do'], Done: ['In Progress'] };
export const PRZEJSCIA_MR = { none: ['Open'], Open: ['Changes Requested', 'Approved'], 'Changes Requested': ['Open'], Approved: ['Merged', 'Open'], Merged: [] };
export const PRZEJSCIA_AGENT = {
  Idle: ['Queued', 'Working'], Queued: ['Working', 'Idle'], Working: ['Waiting', 'Completed', 'Blocked', 'Idle'], Waiting: ['Working', 'Completed', 'Idle'], Blocked: ['Working', 'Idle'], Completed: ['Idle', 'Working', 'Queued'],
};

export function stanPoczatkowy({ epic, backlog, agents }) {
  return {
    czas: '09:00',
    epic: { key: epic.key, tytul: epic.tytul, status: 'In Progress', done: 0, total: backlog.issues.length },
    issues: Object.fromEntries(backlog.issues.map((i) => [i.key, { ...i, status: i.stan_poczatkowy, assignee: i.assignee_poczatkowy ?? null, blocker: i.blocker_poczatkowy ?? null, mr: null }])),
    subtaski: Object.fromEntries((backlog.subtaski ?? []).map((s) => [s.key, { ...s, status: null, assignee: null }])),
    agenci: Object.fromEntries(agents.agenci.map((a) => [a.id, { ...a, status: a.typ === 'human' ? 'Human' : 'Idle', issue: null, session_id: null, worktree: null, pliki: [], ostatnie: null }])),
    mr: { iid: null, stan: 'none', sha: null, approved_sha: null, dyskusje: [], branch: null },
    pipelines: {},
    testRuny: {},
    zgody: {},
    decyzje: [],
    kontrakt: null,
    ac: 'przed',
    strumien: [],
    bledy: [],
  };
}

const przejdz = (mapa, z, na) => (mapa[z] ?? []).includes(na);

/** Zastosuj jedno zdarzenie; zwraca NOWY stan (plytka kopia galezi, ktore sie zmienily). Bledy regul trafiaja do stan.bledy. */
export function zastosuj(stan, e) {
  const s = { ...stan, czas: e.timestamp, issues: { ...stan.issues }, subtaski: { ...stan.subtaski }, agenci: { ...stan.agenci }, mr: { ...stan.mr, dyskusje: [...stan.mr.dyskusje] }, pipelines: { ...stan.pipelines }, testRuny: { ...stan.testRuny }, zgody: { ...stan.zgody }, decyzje: [...stan.decyzje], bledy: [...stan.bledy] };
  const blad = (m) => s.bledy.push(`${e.event_id} ${e.timestamp} ${e.event_type}: ${m}`);
  const agent = (id, zmiana) => { if (!s.agenci[id]) return blad(`nieznany agent ${id}`); s.agenci[id] = { ...s.agenci[id], ...zmiana, ostatnie: e.tekst ?? s.agenci[id].ostatnie }; };
  switch (e.event_type) {
    case 'issue.status': {
      const isSub = Boolean(s.subtaski[e.issue_key]);
      const zb = isSub ? s.subtaski : s.issues;
      const it = zb[e.issue_key];
      if (!it) { blad(`nieznane issue ${e.issue_key}`); break; }
      const z = it.status;
      if (isSub ? (z !== null && !przejdz(PRZEJSCIA_SUBTASK, z, e.new_status)) : !przejdz(PRZEJSCIA_ISSUE, z, e.new_status)) blad(`niedozwolone przejscie ${e.issue_key}: ${z} -> ${e.new_status}`);
      if (e.previous_status !== undefined && e.previous_status !== z) blad(`previous_status ${e.previous_status} != stan ${z} (${e.issue_key})`);
      if (!isSub && e.new_status === 'Done') {
        if (it.blocker) blad(`${e.issue_key} Done mimo blokady ${it.blocker}`);
        if (e.issue_key === 'AI-124' && s.mr.stan !== 'Merged') blad('AI-124 Done przed merge MR');
      }
      zb[e.issue_key] = { ...it, status: e.new_status, assignee: e.assignee_label ?? it.assignee };
      if (!isSub) s.epic = { ...s.epic, done: Object.values(s.issues).filter((i) => i.status === 'Done').length };
      break;
    }
    case 'issue.assign': { const zb = s.subtaski[e.issue_key] ? s.subtaski : s.issues; if (!zb[e.issue_key]) { blad(`nieznane issue ${e.issue_key}`); break; } zb[e.issue_key] = { ...zb[e.issue_key], assignee: e.assignee_label }; break; }
    case 'issue.blocker': { const it = s.issues[e.issue_key]; if (!it) { blad(`nieznane issue ${e.issue_key}`); break; } s.issues[e.issue_key] = { ...it, blocker: e.blocker ?? null }; break; }
    case 'issue.comment': break;
    case 'decision': s.decyzje.push({ id: e.artifact_id, tekst: e.tekst, kto: e.agent_id, czas: e.timestamp }); if (e.ac) s.ac = e.ac; break;
    case 'contract.publish': s.kontrakt = { id: e.artifact_id, wersja: e.wersja ?? 'v1' }; break;
    case 'agent.status': {
      const a = s.agenci[e.agent_id];
      if (!a) { blad(`nieznany agent ${e.agent_id}`); break; }
      if (a.typ === 'human') { blad(`czlowiek ${e.agent_id} nie ma statusu agenta`); break; }
      if (a.status !== e.new_status && !przejdz(PRZEJSCIA_AGENT, a.status, e.new_status)) blad(`niedozwolone przejscie agenta ${e.agent_id}: ${a.status} -> ${e.new_status}`);
      // jedna sesja = jedno zadanie naraz
      if (e.new_status === 'Working' && a.issue && e.issue_key && a.issue !== e.issue_key && a.status === 'Working') blad(`agent ${e.agent_id} pracuje juz nad ${a.issue}, a dostaje ${e.issue_key}`);
      agent(e.agent_id, { status: e.new_status, issue: e.new_status === 'Idle' ? null : (e.issue_key ?? a.issue), session_id: e.session_id ?? a.session_id, worktree: e.worktree ?? a.worktree });
      break;
    }
    case 'agent.file': agent(e.agent_id, { pliki: [...new Set([...(s.agenci[e.agent_id]?.pliki ?? []), e.plik])] }); break;
    case 'agent.log': agent(e.agent_id, {}); break;
    case 'commit': s.mr = { ...s.mr, branch: e.branch ?? s.mr.branch }; if (s.mr.stan !== 'none' && s.mr.stan !== 'Merged') { // nowa rewizja uniewaznia review
        s.mr.sha = e.commit_sha; if (s.mr.stan === 'Approved' || s.mr.stan === 'Changes Requested') s.mr.stan = 'Open'; s.mr.approved_sha = null; } else if (s.mr.stan === 'none') s.mr.sha = e.commit_sha; break;
    case 'approval': {
      const kolej = ['mr_publication', 'uat', 'merge'];
      if (!kolej.includes(e.zgoda)) { blad(`nieznana zgoda ${e.zgoda}`); break; }
      if (s.agenci[e.agent_id]?.typ !== 'human') blad(`zgode ${e.zgoda} wydal nie-czlowiek ${e.agent_id}`);
      if (e.zgoda === 'uat' && !s.zgody.mr_publication) blad('UAT przed zgoda na publikacje MR');
      if (e.zgoda === 'merge') {
        if (!s.zgody.uat) blad('merge przed UAT');
        if (s.mr.stan !== 'Approved' || s.mr.approved_sha !== s.mr.sha) blad(`merge bez review aktualnego SHA (stan ${s.mr.stan}, approved ${s.mr.approved_sha}, sha ${s.mr.sha})`);
        const p = Object.values(s.pipelines).filter((x) => x.sha === s.mr.sha).at(-1);
        if (!p || p.stan !== 'passed') blad(`merge bez zielonego pipeline dla ${s.mr.sha}`);
        const q = Object.values(s.testRuny).filter((x) => x.sha === s.mr.sha).at(-1);
        if (!q || q.stan !== 'passed') blad(`merge bez zaliczonego test runu dla ${s.mr.sha}`);
        if (s.issues['AI-124']?.blocker) blad('merge mimo blokady AI-124');
      }
      s.zgody[e.zgoda] = { kto: e.agent_id, czas: e.timestamp };
      break;
    }
    case 'mr.open': if (!s.zgody.mr_publication) blad('MR otwarty bez zgody na publikacje'); if (!przejdz(PRZEJSCIA_MR, s.mr.stan, 'Open')) blad(`MR ${s.mr.stan} -> Open`); s.mr = { ...s.mr, iid: e.mr_iid, stan: 'Open', sha: e.commit_sha ?? s.mr.sha, branch: e.branch ?? s.mr.branch }; if (s.issues[e.issue_key]) s.issues[e.issue_key] = { ...s.issues[e.issue_key], mr: e.mr_iid }; break;
    case 'mr.comment': if (e.commit_sha && e.commit_sha !== s.mr.sha) blad(`komentarz do ${e.commit_sha}, a MR ma ${s.mr.sha}`); s.mr.dyskusje.push({ id: e.event_id, kto: e.agent_id, tekst: e.tekst, sha: e.commit_sha ?? s.mr.sha, plik: e.plik, linia: e.linia, rozwiazana: false }); break;
    case 'mr.resolve': s.mr.dyskusje = s.mr.dyskusje.map((d) => (d.id === e.dyskusja ? { ...d, rozwiazana: true, odpowiedz: e.tekst } : d)); break;
    case 'mr.review': {
      if (e.commit_sha !== s.mr.sha) blad(`review ${e.commit_sha} nie dotyczy aktualnego SHA ${s.mr.sha}`);
      const na = e.wynik === 'approved' ? 'Approved' : 'Changes Requested';
      if (!przejdz(PRZEJSCIA_MR, s.mr.stan, na)) blad(`MR ${s.mr.stan} -> ${na}`);
      s.mr.stan = na; s.mr.approved_sha = na === 'Approved' ? e.commit_sha : null; break;
    }
    case 'mr.merge': if (!s.zgody.merge) blad('merge bez zgody czlowieka'); if (!przejdz(PRZEJSCIA_MR, s.mr.stan, 'Merged')) blad(`MR ${s.mr.stan} -> Merged`); s.mr.stan = 'Merged'; break;
    case 'pipeline.start': if (s.pipelines[e.pipeline_id]) blad(`pipeline ${e.pipeline_id} juz istnieje`); if (e.commit_sha !== s.mr.sha) blad(`pipeline ${e.pipeline_id} dla ${e.commit_sha}, a MR ma ${s.mr.sha}`); s.pipelines[e.pipeline_id] = { id: e.pipeline_id, sha: e.commit_sha, stan: 'running', etapy: { build: 'pending', test: 'pending', security: 'pending', package: 'pending' }, komunikat: null }; break;
    case 'pipeline.stage': { const p = s.pipelines[e.pipeline_id]; if (!p) { blad(`brak pipeline ${e.pipeline_id}`); break; } s.pipelines[e.pipeline_id] = { ...p, etapy: { ...p.etapy, [e.etap]: e.status }, komunikat: e.status === 'failed' ? e.tekst : p.komunikat }; break; }
    case 'pipeline.finish': { const p = s.pipelines[e.pipeline_id]; if (!p) { blad(`brak pipeline ${e.pipeline_id}`); break; } const fail = Object.values(p.etapy).includes('failed'); if ((e.status === 'passed') === fail) blad(`pipeline ${e.pipeline_id} ${e.status} sprzeczny z etapami`); s.pipelines[e.pipeline_id] = { ...p, stan: e.status }; break; }
    case 'test.run': s.testRuny[e.test_run_id] = { id: e.test_run_id, sha: e.commit_sha, stan: 'running', przypadki: {} }; if (e.commit_sha !== s.mr.sha) blad(`test run ${e.test_run_id} dla ${e.commit_sha}, a MR ma ${s.mr.sha}`); break;
    case 'test.case': { const r = s.testRuny[e.test_run_id]; if (!r) { blad(`brak test runu ${e.test_run_id}`); break; } s.testRuny[e.test_run_id] = { ...r, przypadki: { ...r.przypadki, [e.przypadek]: { ac: e.ac, status: e.status, tekst: e.tekst } } }; break; }
    case 'test.finish': { const r = s.testRuny[e.test_run_id]; if (!r) { blad(`brak test runu ${e.test_run_id}`); break; } const fail = Object.values(r.przypadki).some((p) => p.status === 'failed'); if ((e.status === 'passed') === fail) blad(`test run ${e.test_run_id} ${e.status} sprzeczny z przypadkami`); s.testRuny[e.test_run_id] = { ...r, stan: e.status }; break; }
    case 'note': break;
    default: blad(`nieznany typ zdarzenia ${e.event_type}`);
  }
  if (e.tekst && e.strumien !== false) s.strumien = [...stan.strumien.slice(-11), { czas: e.timestamp, kto: e.agent_id ?? e.actor_type, tekst: e.tekst, issue: e.issue_key ?? null, typ: e.event_type }];
  return s;
}

export function odtworz(dane) {
  let s = stanPoczatkowy(dane);
  s.epic.done = Object.values(s.issues).filter((i) => i.status === 'Done').length;
  const migawki = [{ event_id: null, timestamp: '09:00', stan: s }];
  for (const e of dane.events) { s = zastosuj(s, e); migawki.push({ event_id: e.event_id, timestamp: e.timestamp, stan: s }); }
  return { stan: s, migawki };
}
