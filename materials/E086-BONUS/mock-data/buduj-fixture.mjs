// Buduje deterministyczny fixture symulacji E086 (wszystkie dane FIKCYJNE, mock). Uzycie: node mock-data/buduj-fixture.mjs
// Jedno zrodlo prawdy: events.json (strumien zdarzen wirtualnego dnia 09:00-15:40) + pliki opisowe, ktore walidator krzyzowo sprawdza ze strumieniem.
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const tu = path.dirname(fileURLToPath(import.meta.url));
const zapisz = (n, o) => writeFile(path.join(tu, n), JSON.stringify(o, null, 1) + '\n');

const SHA1 = 'a1b2c3d', SHA2 = 'e4f5a6b', BRANCH = 'feature/AI-124-agent-execution-export';
const KOMENTARZ = 'Export ignores status. Reuse list criteria and add regression coverage.';
const ODPOWIEDZ = 'Fixed shared criteria; regression expects 3 FAILED rows. See e4f5a6b.';
const TEST_FAIL = 'AgentExecutionExportIT > export_respectsStatusFilter: expected 3 data rows, got 12';

const epic = {
  mock: true, projekt: 'AI', key: 'AI-100', tytul: 'Agent AI: Observability & Execution Management',
  cel: 'Administratorzy bezpiecznie monitorują wykonania agentów, analizują niepowodzenia i eksportują historię z zachowaniem izolacji tenantów.',
  firma: 'Northstar Labs (nazwa ilustracyjna)', zespol: 'AI Platform', sprint: 'AI Platform — Sprint 12', produkt: 'Agent AI Hub', repo: 'agent-ai-hub', jira_url: 'https://jira.dominikmaciag.com/browse/',
  stack: ['Java 21', 'Spring Boot 3', 'Angular', 'PostgreSQL', 'Liquibase'], run_id: 'RUN-S12-D1', dzien: { od: '09:00', do: '15:40' },
};

const backlog = {
  mock: true,
  kolumny: ['Backlog', 'Refinement', 'Ready for Dev', 'In Progress', 'Code Review', 'QA', 'Ready for Acceptance', 'Done'],
  issues: [
    { key: 'AI-101', typ: 'Story', tytul: 'Uruchamianie sesji agentów', stan_poczatkowy: 'Done', sp: 5, priorytet: 'Medium', zespol: 'Backend', assignee_poczatkowy: 'Backend B', zaleznosc: null },
    { key: 'AI-102', typ: 'Task', tytul: 'Migracja tabeli agent_execution', stan_poczatkowy: 'Done', sp: 3, priorytet: 'Medium', zespol: 'Database', assignee_poczatkowy: 'Database Engineer', zaleznosc: null },
    { key: 'AI-123', typ: 'Story', tytul: 'Izolacja tenantów w historii wykonań', stan_poczatkowy: 'Code Review', sp: 5, priorytet: 'High', zespol: 'Security / Backend B', assignee_poczatkowy: 'Reviewer', zaleznosc: 'AI-102' },
    { key: 'AI-124', typ: 'Story', tytul: 'Filtrowanie i eksport historii wykonań agentów', stan_poczatkowy: 'Refinement', sp: 5, priorytet: 'High', zespol: 'Analityk → squad', assignee_poczatkowy: null, zaleznosc: 'AI-123', blocker_poczatkowy: 'AI-123', glowny: true },
    { key: 'AI-125', typ: 'Story', tytul: 'Dashboard aktywnych agentów', stan_poczatkowy: 'In Progress', sp: 5, priorytet: 'Medium', zespol: 'Frontend B', assignee_poczatkowy: 'Frontend B', zaleznosc: 'AI-101' },
    { key: 'AI-126', typ: 'Bug', tytul: 'Duplikaty zdarzeń po ponownym połączeniu', stan_poczatkowy: 'QA', sp: 3, priorytet: 'High', zespol: 'QA B / Backend B', assignee_poczatkowy: 'QA B', zaleznosc: null },
    { key: 'AI-127', typ: 'Task', tytul: 'Optymalizacja zapytań historii', stan_poczatkowy: 'Ready for Dev', sp: 3, priorytet: 'Low', zespol: 'Database', assignee_poczatkowy: null, zaleznosc: 'AI-102' },
    { key: 'AI-128', typ: 'Story', tytul: 'Powiadomienia o nieudanych wykonaniach', stan_poczatkowy: 'Backlog', sp: 5, priorytet: 'Low', zespol: 'Nieprzypisane', assignee_poczatkowy: null, zaleznosc: 'AI-126' },
  ],
  subtaski: [
    { key: 'AI-129', parent: 'AI-124', tytul: 'Kontrakt i backend API', rola: 'Backend A', agent: 'backend-a' },
    { key: 'AI-130', parent: 'AI-124', tytul: 'UI i pobranie CSV', rola: 'Frontend A', agent: 'frontend-a' },
    { key: 'AI-131', parent: 'AI-124', tytul: 'Testy AC i regresja', rola: 'QA A', agent: 'qa-a' },
    { key: 'AI-132', parent: 'AI-124', tytul: 'Weryfikacja uprawnień i izolacji', rola: 'Security', agent: 'security' },
  ],
  uwaga: 'Licznik epica dotyczy wyłącznie ośmiu issues; subtaski nie dublują story points ani licznika.',
};

const task = {
  mock: true, key: 'AI-124', epic: 'AI-100', typ: 'Story', priorytet: 'High', sp: 5, sprint: 'AI Platform — Sprint 12', reporter: 'Product Owner',
  user_story: 'Jako administrator tenantu chcę filtrować historię wykonań agentów po statusie i eksportować dokładnie ten sam zbiór do CSV, aby analizować błędy poza aplikacją.',
  ac: {
    przed: [
      { id: 'AC1', tekst: 'Filtr RUNNING / SUCCEEDED / FAILED działa dla listy; bez wyboru statusu widać wszystkie dozwolone rekordy.' },
      { id: 'AC2', tekst: 'Eksport do CSV respektuje filtr i zakres tenantu.', niejasne: 'bieżąca strona czy wszystkie rekordy? jaki limit?' },
      { id: 'AC3', tekst: 'Dostęp tylko dla roli AGENT_ADMIN; tenant z uwierzytelnionego kontekstu.' },
      { id: 'AC4', tekst: 'Poprawne nagłówki i kodowanie CSV; testy jednostkowe, integracyjne i E2E.' },
      { id: 'AC5', tekst: 'Akceptacja w środowisku testowym na danych syntetycznych.' },
    ],
    po: [
      { id: 'AC1', tekst: 'Filtr RUNNING / SUCCEEDED / FAILED działa dla listy; bez wyboru statusu widać wszystkie dozwolone rekordy.' },
      { id: 'AC2', tekst: 'Eksport respektuje identyczny filtr i zakres tenantu; eksportuje wszystkie pasujące rekordy (nie tylko bieżącą stronę), w limicie 10 000; przekroczenie limitu daje jawny błąd, nie obcięty plik.', zmienione: true },
      { id: 'AC3', tekst: 'Dostęp tylko dla roli AGENT_ADMIN; tenant z uwierzytelnionego kontekstu, nie z parametru żądania; próby cross-tenant nie ujawniają danych.' },
      { id: 'AC4', tekst: 'Poprawne nagłówki i kodowanie CSV, neutralizacja formuł w polach tekstowych; testy jednostkowe, integracyjne i E2E.' },
      { id: 'AC5', tekst: 'Akceptacja w środowisku testowym na danych syntetycznych; bez automatycznego deployu produkcyjnego.' },
    ],
  },
  linki: [
    { typ: 'is blocked by', cel: 'AI-123', uwaga: 'blokuje odbiór i merge, nie development' },
    { typ: 'Confluence', cel: 'Agent Execution History (rev. 2)' }, { typ: 'ADR', cel: 'ADR-012' }, { typ: 'OpenAPI', cel: 'agent-executions v1' },
    { typ: 'MR', cel: '!248' }, { typ: 'Test run', cel: 'QA-42' },
  ],
  definition_of_done: ['review aktualnego SHA', 'zielony pipeline aktualnego SHA', 'QA-42 zaliczony', 'UAT przyjęty przez PO', 'merge !248 po zgodzie Captaina', 'AI-123 Done'],
};

const agents = {
  mock: true, uwaga: 'Przykładowa flota (koncepcja własna). Firstmate dokumentuje role captain / first mate / crewmate; role specjalistów są nasze.',
  agenci: [
    { id: 'po', typ: 'human', nazwa: 'Product Owner', skrot: 'PO', kolor: 'ink' },
    { id: 'captain', typ: 'human', nazwa: 'Captain', skrot: 'CPT', kolor: 'ink' },
    { id: 'firstmate', typ: 'agent', nazwa: 'Firstmate', skrot: 'FM', kolor: 'violet' },
    { id: 'ba', typ: 'agent', nazwa: 'Analityk', skrot: 'BA', kolor: 'ink2' },
    { id: 'techlead', typ: 'agent', nazwa: 'Tech Lead', skrot: 'TL', kolor: 'ink2' },
    { id: 'backend-a', typ: 'agent', nazwa: 'Backend A', skrot: 'BE-A', kolor: 'cyan' },
    { id: 'backend-b', typ: 'agent', nazwa: 'Backend B', skrot: 'BE-B', kolor: 'cyan' },
    { id: 'frontend-a', typ: 'agent', nazwa: 'Frontend A', skrot: 'FE-A', kolor: 'sky' },
    { id: 'frontend-b', typ: 'agent', nazwa: 'Frontend B', skrot: 'FE-B', kolor: 'sky' },
    { id: 'db', typ: 'agent', nazwa: 'Database Engineer', skrot: 'DB', kolor: 'ink2' },
    { id: 'reviewer', typ: 'agent', nazwa: 'Reviewer', skrot: 'REV', kolor: 'amber' },
    { id: 'security', typ: 'agent', nazwa: 'Security', skrot: 'SEC', kolor: 'magenta' },
    { id: 'qa-a', typ: 'agent', nazwa: 'QA A', skrot: 'QA-A', kolor: 'mint' },
    { id: 'qa-b', typ: 'agent', nazwa: 'QA B', skrot: 'QA-B', kolor: 'mint' },
    { id: 'devops', typ: 'agent', nazwa: 'DevOps / CI', skrot: 'CI', kolor: 'faint' },
  ],
};

const decisions = {
  mock: true,
  decyzje: [
    { id: 'DEC-1', kto: 'po', czas: '09:25', pytanie: 'Eksport: bieżąca strona czy wszystkie pasujące rekordy? Jaki limit?', decyzja: 'Wszystkie pasujące rekordy, limit 10 000; powyżej limitu jawny błąd zamiast obciętego pliku.', skutek: 'AC2 zaktualizowane; Agent Execution History rev. 2' },
    { id: 'ADR-012', kto: 'techlead', czas: '09:55', tytul: 'Shared query criteria for list and export', decyzja: 'Lista i eksport budują zapytanie z tych samych kryteriów (tenantId + status); eksport nie przyjmuje paginacji.' },
  ],
  zgody: [
    { id: 'mr_publication', etykieta: 'Approve MR publication', kto: 'captain', czas: '11:50', zakres: 'publikacja gałęzi story jako MR !248' },
    { id: 'uat', etykieta: 'Accept UAT', kto: 'po', czas: '14:30', zakres: 'odbiór biznesowy AC1–AC5 na środowisku testowym' },
    { id: 'merge', etykieta: 'Approve merge', kto: 'captain', czas: '14:45', zakres: 'merge !248 do chronionej gałęzi main; bez wdrożenia produkcyjnego' },
  ],
  kolejnosc: ['mr_publication', 'review aktualnego SHA', 'pipeline aktualnego SHA', 'QA-42', 'uat', 'merge', 'AI-124 Done'],
};

const contracts = {
  mock: true, wersja: 'v1', id: 'OPENAPI-AEH',
  endpointy: [
    { metoda: 'GET', sciezka: '/api/v1/agent-executions', parametry: ['status', 'page', 'size'], przyklad: 'GET /api/v1/agent-executions?status=FAILED&page=0&size=20', odpowiedz: 'application/json (strona wyników)' },
    { metoda: 'GET', sciezka: '/api/v1/agent-executions/export', parametry: ['status'], przyklad: 'GET /api/v1/agent-executions/export?status=FAILED', odpowiedz: 'text/csv', uwaga: 'bez paginacji; limit 10 000; 422 po przekroczeniu limitu' },
  ],
  bezpieczenstwo: { rola: 'AGENT_ADMIN', tenant: 'z uwierzytelnionego kontekstu, nie z parametru żądania' },
  adr: { id: 'ADR-012', tytul: 'Shared query criteria for list and export' },
  confluence: { tytul: 'Agent Execution History', rewizja: 2, autor: 'Analityk' },
};

const mergeRequests = {
  mock: true,
  mr: {
    iid: 248, tytul: 'AI-124 Filter and export agent execution history', issue: 'AI-124', source: BRANCH, target: 'main', chroniona: true,
    worktrees: ['../wt-ai-129', '../wt-ai-130'],
    pliki: ['AgentExecutionController.java', 'AgentExecutionService.java', 'AgentExecutionRepository.java', 'ExecutionCsvExporter.java', 'agent-execution-list.component.ts', 'agent-execution-api.service.ts', 'AgentExecutionExportIT.java', 'agent-executions.spec.ts'],
    rewizje: [
      { sha: SHA1, czas: '11:45', autor: 'firstmate', opis: 'Integrate backend (AI-129) and frontend (AI-130)', pipeline: 8421, review: 'changes_requested' },
      { sha: SHA2, czas: '12:40', autor: 'backend-a', opis: 'Share list criteria with export; add regression case', pipeline: 8422, review: 'approved' },
    ],
    dyskusje: [{ sha: SHA1, plik: 'AgentExecutionService.java', linia: 58, autor: 'reviewer', tekst: KOMENTARZ, odpowiedz: { autor: 'backend-a', tekst: ODPOWIEDZ } }],
    diff: {
      uwaga: 'Fragment poglądowy (mock), nie pełny kompilowalny kod.',
      plik: 'src/main/java/com/northstar/hub/execution/AgentExecutionService.java',
      przed: { sha: SHA1, od: 56, linia_bledu: 58, linie: [
        '  public List<AgentExecution> export(UUID tenantId, ExecutionStatus status) {',
        '    // status is not used yet',
        '    return repository.findByTenantId(tenantId);',
        '  }',
      ] },
      po: { sha: SHA2, od: 56, linie: [
        '  public List<AgentExecution> export(UUID tenantId, ExecutionStatus status) {',
        '    var criteria = ExecutionCriteria.of(tenantId, status);',
        '    long total = repository.count(criteria);',
        '    if (total > EXPORT_LIMIT) throw new ExportLimitExceeded(total);',
        '    return repository.findAll(criteria);',
        '  }',
      ] },
    },
  },
};

const pipelines = {
  mock: true, etapy: ['build', 'test', 'security', 'package'],
  pipelines: [
    { id: 8421, sha: SHA1, wynik: 'failed', etapy: { build: 'passed', test: 'failed', security: 'skipped', package: 'skipped' }, log: [
      '$ ./mvnw -B verify', '[INFO] Tests run: 46, Failures: 1, Errors: 0, Skipped: 0', '[ERROR] ' + TEST_FAIL, '[ERROR] BUILD FAILURE',
    ] },
    { id: 8422, sha: SHA2, wynik: 'passed', etapy: { build: 'passed', test: 'passed', security: 'passed', package: 'passed' }, log: [
      '$ ./mvnw -B verify', '[INFO] AgentExecutionExportIT > export_respectsStatusFilter: 3 data rows', '[INFO] Tests run: 47, Failures: 0, Errors: 0, Skipped: 0', '[INFO] BUILD SUCCESS',
    ], artefakt: 'agent-ai-hub-' + SHA2 + '.jar (środowisko testowe, bez wdrożenia produkcyjnego)' },
  ],
};

const wykonania = (() => {
  const st = ['FAILED', 'SUCCEEDED', 'RUNNING', 'SUCCEEDED', 'FAILED', 'RUNNING', 'SUCCEEDED', 'SUCCEEDED', 'RUNNING', 'FAILED', 'SUCCEEDED', 'RUNNING'];
  const ag = ['invoice-triage', 'ticket-summarizer', 'log-analyst', 'release-notes', 'invoice-triage', 'kb-indexer', 'ticket-summarizer', 'log-analyst', 'kb-indexer', 'release-notes', 'invoice-triage', 'log-analyst'];
  const blad = { 0: 'Tool timeout after 30 s', 4: '=HYPERLINK("http://x")', 9: 'Upstream 502 from kb-search' };
  return st.map((s, i) => ({ id: 'EX-' + (1041 + i), tenant: 'A', agent: ag[i], status: s, start: `2026-11-26 ${String(8 + i).padStart(2, '0')}:1${i % 6}`, blad: blad[i] ?? '' }));
})();
const testRuns = {
  mock: true,
  dane: { tenantA: { razem: 12, FAILED: 3, SUCCEEDED: 5, RUNNING: 4 }, tenantB: { razem: 2, FAILED: 2 }, wykonania, tenantB_wykonania: [{ id: 'EX-2007', tenant: 'B', agent: 'contract-review', status: 'FAILED' }, { id: 'EX-2011', tenant: 'B', agent: 'contract-review', status: 'FAILED' }] },
  regresja: { test: 'AgentExecutionExportIT > export_respectsStatusFilter', oczekiwane: 3, przed: { sha: SHA1, wynik: 12 }, po: { sha: SHA2, wynik: 3 } },
  runy: [{ id: 'QA-42', sha: SHA2, wynik: 'passed', przypadki: [
    { id: 'TC-01', ac: 'AC1', tytul: 'Lista z filtrem FAILED', given: 'tenant A ma 12 wykonań (3 FAILED)', when: 'filtr status = FAILED', then: 'lista pokazuje 3 rekordy', typ: 'E2E' },
    { id: 'TC-02', ac: 'AC2', tytul: 'Eksport z filtrem FAILED', given: 'ten sam filtr', when: 'Export CSV', then: '3 wiersze danych + nagłówek', typ: 'E2E' },
    { id: 'TC-03', ac: 'AC2', tytul: 'Limit eksportu', given: '10 001 pasujących rekordów', when: 'Export CSV', then: 'jawny błąd 422, brak pliku', typ: 'IT' },
    { id: 'TC-04', ac: 'AC3', tytul: 'Brak roli AGENT_ADMIN', given: 'użytkownik bez roli', when: 'GET /export', then: '403', typ: 'IT' },
    { id: 'TC-05', ac: 'AC3', tytul: 'Izolacja tenantów', given: 'tenant B ma 2 FAILED', when: 'eksport jako tenant A', then: 'brak rekordów B', typ: 'IT' },
    { id: 'TC-06', ac: 'AC1', tytul: 'Zero wyników', given: 'filtr bez dopasowań', when: 'lista i eksport', then: 'pusta lista; sam nagłówek CSV', typ: 'E2E' },
    { id: 'TC-07', ac: 'AC4', tytul: 'Neutralizacja formuł', given: 'pole zaczyna się od =', when: 'Export CSV', then: 'wartość poprzedzona apostrofem', typ: 'IT' },
    { id: 'TC-08', ac: 'AC4', tytul: 'Nagłówki i kodowanie', given: 'polskie znaki w nazwie agenta', when: 'Export CSV', then: 'UTF-8, text/csv, nagłówek kolumn', typ: 'IT' },
  ] }],
};

// teksty strumienia aktywnosci po polsku; identyfikatory statusow w polach danych zostaja angielskie
const SLOWA = [['Ready for Acceptance', 'Do odbioru'], ['Ready for Dev', 'Gotowe do pracy'], ['In Progress', 'W trakcie'], ['Code Review', 'Przegląd kodu'], ['Changes Requested', 'Do poprawki'], ['→ Approved', '→ Zatwierdzony'], ['→ Done', '→ Zakończone'], ['2/8 Done', '2/8 zakończone'],
  ['Dependency cleared', 'zależność zdjęta'], ['assigned', 'przydzielony'], ['Reviewer reading diff', 'Reviewer czyta diff'], ['Reviewer reading', 'Reviewer czyta'], ['Frontend B working', 'Frontend B pracuje'], ['QA B testing', 'QA B testuje'],
  ['opened', 'otwarty'], ['merged into main', 'scalony z main'], ['started', 'uruchomiony'], ['FAILED', 'NIEUDANY'], ['PASSED', 'ZALICZONY'], ['Test run', 'Przebieg testów']];
const plT = (s) => SLOWA.reduce((a, [z, na]) => a.split(z).join(na), s).replace(/→ QA$/, "→ Testy").replace("→ QA (", "→ Testy (");

// ---- strumien zdarzen ----
const events = []; let n = 0;
const typAktora = Object.fromEntries(agents.agenci.map((a) => [a.id, a.typ]));
const ev = (timestamp, event_type, pola = {}) => {
  const event_id = 'EV-' + String(++n).padStart(3, '0');
  const e = { event_id, timestamp, run_id: epic.run_id, project_key: 'AI', epic_key: 'AI-100', event_type, actor_type: pola.agent_id ? typAktora[pola.agent_id] : 'system', ...pola };
  if (e.tekst && !['mr.comment', 'mr.resolve', 'pipeline.stage', 'approval', 'decision', 'contract.publish'].includes(event_type)) e.tekst = plT(e.tekst);
  for (const k of Object.keys(e)) if (e[k] === null || e[k] === undefined) { if (k !== 'blocker') delete e[k]; }
  if (!e.correlation_id) e.correlation_id = e.parent_task_id ?? e.issue_key ?? 'AI-100';
  events.push(e); return event_id;
};
const status = (t, issue_key, previous_status, new_status, agent_id, tekst, extra = {}) => ev(t, 'issue.status', { issue_key, previous_status, new_status, board_column: new_status, agent_id, tekst, ...extra });
const sub = (t, issue_key, previous_status, new_status, agent_id, extra = {}) => ev(t, 'issue.status', { issue_key, parent_task_id: 'AI-124', previous_status, new_status, agent_id, strumien: false, ...extra });
const agent = (t, agent_id, new_status, issue_key, tekst, extra = {}) => ev(t, 'agent.status', { agent_id, new_status, issue_key, tekst, ...extra });
const plik = (t, agent_id, p, issue_key) => ev(t, 'agent.file', { agent_id, plik: p, issue_key, parent_task_id: 'AI-124', tekst: 'edit ' + p, strumien: false });

// 09:00 start dnia
ev('09:00', 'note', { agent_id: 'po', tekst: 'Epic AI-100 otwarty: Sprint 12, 2/8 Done' });
agent('09:00', 'frontend-b', 'Working', 'AI-125', 'AI-125 → Frontend B working', { session_id: 'S-125', worktree: '../wt-ai-125' });
agent('09:00', 'qa-b', 'Working', 'AI-126', 'AI-126 → QA B testing', { session_id: 'S-126' });
agent('09:00', 'reviewer', 'Working', 'AI-123', 'AI-123 → Reviewer reading diff', { session_id: 'S-123-R' });
// refinement
ev('09:05', 'issue.assign', { issue_key: 'AI-124', agent_id: 'po', assignee_label: 'Analityk', tekst: 'AI-124 → wybrany do refinementu' });
agent('09:06', 'ba', 'Working', 'AI-124', 'AI-124 → Analityk: przegląd AC', { session_id: 'S-124-BA' });
ev('09:12', 'issue.comment', { issue_key: 'AI-124', agent_id: 'ba', tekst: 'Eksport: bieżąca strona czy wszystkie pasujące rekordy? Jaki limit?' });
agent('09:13', 'ba', 'Waiting', 'AI-124', 'needs-decision: zakres eksportu (PO)');
ev('09:25', 'decision', { issue_key: 'AI-124', agent_id: 'po', artifact_id: 'DEC-1', ac: 'po', tekst: 'Wszystkie pasujące rekordy, limit 10 000; powyżej limitu jawny błąd.' });
agent('09:27', 'ba', 'Working', 'AI-124', 'AI-124 → Analityk aktualizuje AC2');
ev('09:30', 'issue.comment', { issue_key: 'AI-124', agent_id: 'ba', artifact_id: 'CONF-AEH-r2', tekst: 'AC2 zaktualizowane; Agent Execution History rev. 2' });
agent('09:32', 'ba', 'Completed', 'AI-124', 'done: refinement AI-124');
// tech lead
ev('09:35', 'issue.assign', { issue_key: 'AI-124', agent_id: 'firstmate', assignee_label: 'Tech Lead', strumien: false });
agent('09:35', 'techlead', 'Working', 'AI-124', 'AI-124 → Tech Lead: kontrakt i zależności', { session_id: 'S-124-TL' });
agent('09:36', 'ba', 'Idle', null, null, { strumien: false });
ev('09:50', 'contract.publish', { issue_key: 'AI-124', agent_id: 'techlead', artifact_id: 'OPENAPI-AEH', wersja: 'v1', tekst: 'OpenAPI v1: lista + eksport (text/csv, bez paginacji)' });
ev('09:55', 'decision', { issue_key: 'AI-124', agent_id: 'techlead', artifact_id: 'ADR-012', tekst: 'ADR-012: Shared query criteria for list and export' });
ev('09:58', 'note', { issue_key: 'AI-124', agent_id: 'techlead', tekst: 'AI-123 blokuje odbiór AI-124; development rusza za kontraktem' });
for (const s of backlog.subtaski) sub('10:00', s.key, undefined, 'To Do', 'techlead', { assignee_label: s.rola });
status('10:05', 'AI-124', 'Refinement', 'Ready for Dev', 'techlead', 'AI-124 → Ready for Dev (4 subtaski)');
agent('10:06', 'techlead', 'Completed', 'AI-124', 'done: plan techniczny AI-124');
// zlecenie i start sesji
ev('10:10', 'note', { issue_key: 'AI-124', agent_id: 'captain', tekst: 'Captain zleca AI-124 first mate’owi' });
agent('10:10', 'firstmate', 'Working', 'AI-124', 'Firstmate: przydział AI-129, AI-130', { session_id: 'S-FM' });
agent('10:12', 'backend-a', 'Working', 'AI-129', 'AI-124 → Backend A assigned (wt-ai-129)', { session_id: 'S-129', worktree: '../wt-ai-129', parent_task_id: 'AI-124' });
sub('10:12', 'AI-129', 'To Do', 'In Progress', 'backend-a');
agent('10:12', 'frontend-a', 'Working', 'AI-130', 'AI-124 → Frontend A assigned (wt-ai-130)', { session_id: 'S-130', worktree: '../wt-ai-130', parent_task_id: 'AI-124' });
sub('10:12', 'AI-130', 'To Do', 'In Progress', 'frontend-a');
status('10:13', 'AI-124', 'Ready for Dev', 'In Progress', 'firstmate', 'AI-124 → In Progress', { assignee_label: 'Backend A · Frontend A' });
agent('10:15', 'qa-a', 'Working', 'AI-131', 'AI-131 → QA A pisze scenariusze (bez wyników)', { session_id: 'S-131', parent_task_id: 'AI-124' });
sub('10:15', 'AI-131', 'To Do', 'In Progress', 'qa-a');
agent('10:16', 'techlead', 'Idle', null, null, { strumien: false });
// rownolegle: AI-123, AI-126, AI-127
status('10:20', 'AI-123', 'Code Review', 'QA', 'reviewer', 'AI-123 → QA (review zatwierdzone)', { assignee_label: 'Security' });
agent('10:20', 'reviewer', 'Completed', 'AI-123', 'done: review AI-123');
agent('10:21', 'security', 'Working', 'AI-123', 'AI-123 → Security: testy negatywne tenantów', { session_id: 'S-123-S' });
plik('10:25', 'backend-a', 'AgentExecutionController.java', 'AI-129');
plik('10:28', 'frontend-a', 'agent-execution-api.service.ts', 'AI-130');
agent('10:30', 'reviewer', 'Idle', null, null, { strumien: false });
plik('10:32', 'backend-a', 'AgentExecutionService.java', 'AI-129');
agent('10:35', 'db', 'Working', 'AI-127', 'AI-127 → Database Engineer (wolny worker)', { session_id: 'S-127', worktree: '../wt-ai-127' });
status('10:35', 'AI-127', 'Ready for Dev', 'In Progress', 'firstmate', 'AI-127 → In Progress', { assignee_label: 'Database Engineer' });
plik('10:40', 'backend-a', 'ExecutionCsvExporter.java', 'AI-129');
status('10:40', 'AI-126', 'QA', 'Ready for Acceptance', 'qa-b', 'AI-126 → Ready for Acceptance', { assignee_label: 'Product Owner' });
agent('10:41', 'qa-b', 'Completed', 'AI-126', 'done: testy AI-126');
plik('10:45', 'frontend-a', 'agent-execution-list.component.ts', 'AI-130');
status('10:50', 'AI-123', 'QA', 'Ready for Acceptance', 'security', 'AI-123 → Ready for Acceptance', { assignee_label: 'Product Owner' });
agent('10:51', 'security', 'Completed', 'AI-123', 'done: izolacja tenantów potwierdzona');
ev('10:55', 'agent.log', { agent_id: 'qa-a', issue_key: 'AI-131', parent_task_id: 'AI-124', tekst: 'QA-42: 8 przypadków przygotowanych, wyniki: brak (nie uruchomiono)' });
ev('11:00', 'agent.log', { agent_id: 'backend-a', issue_key: 'AI-129', parent_task_id: 'AI-124', tekst: './mvnw test (wt-ai-129): 41 tests, 0 failures' });
plik('11:05', 'qa-a', 'AgentExecutionExportIT.java', 'AI-131');
plik('11:08', 'qa-a', 'agent-executions.spec.ts', 'AI-131');
status('11:10', 'AI-123', 'Ready for Acceptance', 'Done', 'po', 'AI-123 → Done');
ev('11:10', 'issue.blocker', { issue_key: 'AI-124', agent_id: 'firstmate', blocker: null, tekst: 'AI-123 → Dependency cleared (AI-124 odblokowane)' });
agent('11:12', 'security', 'Idle', null, null, { strumien: false });
agent('11:20', 'frontend-a', 'Completed', 'AI-130', 'done: AI-130 (UI + pobranie CSV)');
sub('11:20', 'AI-130', 'In Progress', 'Done', 'frontend-a');
agent('11:30', 'backend-a', 'Completed', 'AI-129', 'done: AI-129 (API + eksport)');
sub('11:30', 'AI-129', 'In Progress', 'Done', 'backend-a');
agent('11:35', 'qa-a', 'Waiting', 'AI-131', 'QA A czeka na zintegrowaną rewizję');
// integracja, MR, CI
ev('11:40', 'agent.log', { agent_id: 'firstmate', issue_key: 'AI-124', tekst: 'Integracja wt-ai-129 + wt-ai-130 → ' + BRANCH });
ev('11:45', 'commit', { agent_id: 'firstmate', issue_key: 'AI-124', commit_sha: SHA1, branch: BRANCH, tekst: 'commit ' + SHA1 + ' on ' + BRANCH });
agent('11:47', 'firstmate', 'Waiting', 'AI-124', 'needs-decision: publikacja MR (Captain)');
ev('11:50', 'approval', { agent_id: 'captain', issue_key: 'AI-124', zgoda: 'mr_publication', tekst: 'Captain: Approve MR publication' });
agent('11:51', 'firstmate', 'Working', 'AI-124', null, { strumien: false });
ev('11:51', 'mr.open', { agent_id: 'firstmate', issue_key: 'AI-124', mr_iid: 248, commit_sha: SHA1, branch: BRANCH, tekst: 'MR !248 opened (' + SHA1 + ')' });
status('11:51', 'AI-124', 'In Progress', 'Code Review', 'firstmate', 'AI-124 → Code Review', { assignee_label: 'Reviewer', mr_iid: 248 });
agent('11:52', 'devops', 'Working', 'AI-124', null, { session_id: 'S-CI', strumien: false });
ev('11:52', 'pipeline.start', { agent_id: 'devops', issue_key: 'AI-124', mr_iid: 248, pipeline_id: 8421, commit_sha: SHA1, tekst: 'Pipeline #8421 started (' + SHA1 + ')' });
agent('11:53', 'reviewer', 'Working', 'AI-124', 'AI-124 → Reviewer reading !248', { session_id: 'S-124-R' });
ev('11:54', 'pipeline.stage', { agent_id: 'devops', pipeline_id: 8421, commit_sha: SHA1, etap: 'build', status: 'passed', strumien: false });
ev('11:57', 'pipeline.stage', { agent_id: 'devops', pipeline_id: 8421, commit_sha: SHA1, etap: 'test', status: 'failed', tekst: TEST_FAIL });
ev('11:57', 'pipeline.stage', { agent_id: 'devops', pipeline_id: 8421, commit_sha: SHA1, etap: 'security', status: 'skipped', strumien: false });
ev('11:57', 'pipeline.stage', { agent_id: 'devops', pipeline_id: 8421, commit_sha: SHA1, etap: 'package', status: 'skipped', strumien: false });
ev('11:58', 'pipeline.finish', { agent_id: 'devops', issue_key: 'AI-124', mr_iid: 248, pipeline_id: 8421, commit_sha: SHA1, status: 'failed', tekst: 'Pipeline #8421 FAILED (' + SHA1 + ')' });
agent('11:59', 'devops', 'Completed', 'AI-124', null, { strumien: false });
const dysk = ev('12:03', 'mr.comment', { agent_id: 'reviewer', issue_key: 'AI-124', mr_iid: 248, commit_sha: SHA1, plik: 'AgentExecutionService.java', linia: 58, tekst: KOMENTARZ });
ev('12:05', 'mr.review', { agent_id: 'reviewer', issue_key: 'AI-124', mr_iid: 248, commit_sha: SHA1, wynik: 'changes_requested', tekst: 'MR !248 → Changes Requested (' + SHA1 + ')' });
status('12:06', 'AI-124', 'Code Review', 'In Progress', 'firstmate', 'AI-124 → In Progress (poprawka)', { assignee_label: 'Backend A', mr_iid: 248 });
sub('12:06', 'AI-129', 'Done', 'In Progress', 'firstmate');
agent('12:07', 'reviewer', 'Waiting', 'AI-124', 'Reviewer czeka na nową rewizję');
agent('12:07', 'backend-a', 'Working', 'AI-129', 'AI-124 → Backend A: poprawka eksportu', { parent_task_id: 'AI-124' });
status('12:20', 'AI-126', 'Ready for Acceptance', 'Done', 'po', 'AI-126 → Done');
agent('12:21', 'qa-b', 'Idle', null, null, { strumien: false });
plik('12:25', 'backend-a', 'AgentExecutionRepository.java', 'AI-129');
plik('12:32', 'backend-a', 'AgentExecutionExportIT.java', 'AI-129');
ev('12:40', 'commit', { agent_id: 'backend-a', issue_key: 'AI-124', commit_sha: SHA2, branch: BRANCH, tekst: 'commit ' + SHA2 + ': nowa rewizja unieważnia review i pipeline #8421' });
ev('12:42', 'mr.resolve', { agent_id: 'backend-a', issue_key: 'AI-124', mr_iid: 248, commit_sha: SHA2, dyskusja: dysk, tekst: ODPOWIEDZ });
agent('12:43', 'devops', 'Working', 'AI-124', null, { strumien: false });
ev('12:43', 'pipeline.start', { agent_id: 'devops', issue_key: 'AI-124', mr_iid: 248, pipeline_id: 8422, commit_sha: SHA2, tekst: 'Pipeline #8422 started (' + SHA2 + ')' });
ev('12:45', 'pipeline.stage', { agent_id: 'devops', pipeline_id: 8422, commit_sha: SHA2, etap: 'build', status: 'passed', strumien: false });
ev('12:49', 'pipeline.stage', { agent_id: 'devops', pipeline_id: 8422, commit_sha: SHA2, etap: 'test', status: 'passed', tekst: 'AgentExecutionExportIT > export_respectsStatusFilter: 3 data rows', strumien: false });
ev('12:51', 'pipeline.stage', { agent_id: 'devops', pipeline_id: 8422, commit_sha: SHA2, etap: 'security', status: 'passed', strumien: false });
ev('12:52', 'pipeline.stage', { agent_id: 'devops', pipeline_id: 8422, commit_sha: SHA2, etap: 'package', status: 'passed', strumien: false });
ev('12:52', 'pipeline.finish', { agent_id: 'devops', issue_key: 'AI-124', mr_iid: 248, pipeline_id: 8422, commit_sha: SHA2, status: 'passed', tekst: 'Pipeline #8422 PASSED (' + SHA2 + ')' });
agent('12:53', 'devops', 'Completed', 'AI-124', null, { strumien: false });
agent('12:53', 'backend-a', 'Completed', 'AI-129', 'done: poprawka AI-129 (' + SHA2 + ')');
sub('12:53', 'AI-129', 'In Progress', 'Done', 'backend-a');
status('12:54', 'AI-124', 'In Progress', 'Code Review', 'firstmate', 'AI-124 → Code Review (' + SHA2 + ')', { assignee_label: 'Reviewer', mr_iid: 248 });
agent('12:55', 'reviewer', 'Working', 'AI-124', 'AI-124 → Reviewer: ponowne review aktualnego diffu');
agent('13:00', 'security', 'Working', 'AI-132', 'AI-132 → Security: 403 i izolacja tenantów', { session_id: 'S-132', parent_task_id: 'AI-124' });
sub('13:00', 'AI-132', 'To Do', 'In Progress', 'security');
ev('13:05', 'mr.review', { agent_id: 'reviewer', issue_key: 'AI-124', mr_iid: 248, commit_sha: SHA2, wynik: 'approved', tekst: 'MR !248 → Approved (' + SHA2 + ')' });
agent('13:06', 'reviewer', 'Completed', 'AI-124', 'done: review !248');
status('13:10', 'AI-124', 'Code Review', 'QA', 'firstmate', 'AI-124 → QA', { assignee_label: 'QA A', mr_iid: 248 });
agent('13:12', 'qa-a', 'Working', 'AI-131', 'AI-131 → QA A uruchamia QA-42', { parent_task_id: 'AI-124' });
ev('13:15', 'test.run', { agent_id: 'qa-a', issue_key: 'AI-124', test_run_id: 'QA-42', commit_sha: SHA2, tekst: 'Test run QA-42 started (' + SHA2 + ')' });
agent('13:20', 'security', 'Completed', 'AI-132', 'done: testy negatywne (403, tenant B niewidoczny)');
sub('13:20', 'AI-132', 'In Progress', 'Done', 'security');
const czasyTC = ['13:22', '13:26', '13:30', '13:33', '13:36', '13:40', '13:44', '13:47'];
testRuns.runy[0].przypadki.forEach((p, i) => ev(czasyTC[i], 'test.case', { agent_id: 'qa-a', issue_key: 'AI-124', test_run_id: 'QA-42', commit_sha: SHA2, przypadek: p.id, ac: p.ac, status: 'passed', tekst: p.id + ' ' + p.tytul + ': ' + p.then, strumien: false }));
ev('13:50', 'test.finish', { agent_id: 'qa-a', issue_key: 'AI-124', test_run_id: 'QA-42', commit_sha: SHA2, status: 'passed', tekst: 'Test run QA-42 PASSED: 8/8 (' + SHA2 + ')' });
agent('13:51', 'qa-a', 'Completed', 'AI-131', 'done: AI-131');
sub('13:51', 'AI-131', 'In Progress', 'Done', 'qa-a');
status('13:55', 'AI-124', 'QA', 'Ready for Acceptance', 'firstmate', 'AI-124 → Ready for Acceptance', { assignee_label: 'Product Owner', mr_iid: 248 });
// odbior i merge
ev('14:30', 'approval', { agent_id: 'po', issue_key: 'AI-124', zgoda: 'uat', tekst: 'PO: Accept UAT (AC1–AC5, środowisko testowe)' });
agent('14:40', 'firstmate', 'Waiting', 'AI-124', 'needs-decision: merge !248 (Captain)');
ev('14:45', 'approval', { agent_id: 'captain', issue_key: 'AI-124', zgoda: 'merge', tekst: 'Captain: Approve merge' });
agent('14:46', 'firstmate', 'Working', 'AI-124', null, { strumien: false });
ev('14:50', 'mr.merge', { agent_id: 'firstmate', issue_key: 'AI-124', mr_iid: 248, commit_sha: SHA2, tekst: 'MR !248 merged into main (bez wdrożenia produkcyjnego)' });
status('14:52', 'AI-124', 'Ready for Acceptance', 'Done', 'firstmate', 'AI-124 → Done', { mr_iid: 248 });
agent('14:55', 'firstmate', 'Completed', 'AI-124', 'done: AI-124');
for (const a of ['backend-a', 'frontend-a', 'qa-a', 'security', 'reviewer', 'devops']) agent('15:00', a, 'Idle', null, null, { strumien: false });
ev('15:10', 'agent.log', { agent_id: 'frontend-b', issue_key: 'AI-125', tekst: 'AI-125: widget aktywnych agentów, w toku' });
ev('15:20', 'agent.log', { agent_id: 'db', issue_key: 'AI-127', tekst: 'AI-127: EXPLAIN, propozycja indeksu (tenant_id, status, started_at)' });
ev('15:40', 'note', { agent_id: 'firstmate', tekst: 'Koniec wirtualnego dnia: epic AI-100 5/8, nadal In Progress' });

for (const i of backlog.issues) i.sprint = 12; // wszystkie osiem zadan epica jest w biezacym sprincie
epic.sprint_nr = 12; epic.telemetria = { przyklad: true, pozycje: [['czas pracy sesji', '6 h 40 min'], ['sesje agentów', '13'], ['tokeny', '1,8 mln'], ['koszt', '14,20 USD']] };
mergeRequests.mr.frontend = { uwaga: 'Fragment poglądowy (mock).', plik: 'agent-execution-list.component.ts', od: 41, linie: ['  exportCsv(): void {', '    const status = this.filter.status;', '    this.api.export(status)', "      .subscribe((csv) => save(csv, 'agent-executions.csv'));", '  }'] }; epic.sprint_dzien = 6; epic.sprint_dni = 10; // symulowany dzien to 6. dzien z 10 dni sprintu
await Promise.all([
  zapisz('epic.json', epic), zapisz('backlog.json', backlog), zapisz('task.json', task), zapisz('agents.json', agents), zapisz('decisions.json', decisions),
  zapisz('contracts.json', contracts), zapisz('merge-requests.json', mergeRequests), zapisz('pipelines.json', pipelines), zapisz('test-runs.json', testRuns), zapisz('events.json', { mock: true, events }),
]);
console.log(`fixture: ${events.length} zdarzen, ${backlog.issues.length} issues, ${backlog.subtaski.length} subtaski, ${agents.agenci.length} rol`);
