// SessionStart (uruchamiany przez launcher w sesji PROJEKTU): jedna linia kontekstu o tym, kto i w jakiej wersji prowadzi sesje.
// Stdout hooka SessionStart trafia do kontekstu Claude. Zawsze exit 0 (SessionStart nie blokuje).
const projekt = process.env.ASF_PROJECT ?? '(nieznany)';
const profil = process.env.ASF_PROFILE ?? '(brak profilu)';
const wersja = process.env.ASF_ORCHESTRATOR_VERSION ?? '?';
const katalog = (process.env.ASF_ORCHESTRATOR ?? '(brak)').replace(/\\/g, '/');
console.log(`[orkiestrator v${wersja}] projekt: ${projekt} (${profil}) · polityka z: ${katalog}/policies/project-base.json`);
process.exit(0);
