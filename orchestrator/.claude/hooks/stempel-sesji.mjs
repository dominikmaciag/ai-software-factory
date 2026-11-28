// SessionStart (uruchamiany przez launcher w sesji PROJEKTU): jedna linia kontekstu o tym, kto i w jakiej wersji prowadzi sesje.
// Stdout hooka SessionStart trafia do kontekstu Claude. Zawsze exit 0 (SessionStart nie blokuje).
const projekt = process.env.ASF_PROJECT ?? '(nieznany)';
const profil = process.env.ASF_PROFILE ?? '(brak profilu)';
const wersja = process.env.ASF_ORCHESTRATOR_VERSION ?? '?';
const katalog = (process.env.CLAUDE_PLUGIN_ROOT ?? process.env.ASF_ORCHESTRATOR ?? '(brak)') // 0.9.0: procedury leza w pluginie asf-core
.replace(/\\/g, '/');
const zrodloPolityki = (process.env.ASF_ORCHESTRATOR ?? katalog).replace(/\\/g, '/');
console.log(`[orkiestrator v${wersja}] projekt: ${projekt} (${profil}) · polityka z: ${zrodloPolityki}/policies/project-base.json${process.env.CLAUDE_PLUGIN_ROOT ? ' · role, skille i hooki z pluginow' : ''}`);
// E005: procedura delegowania przypietej wersji trafia do kontekstu razem ze stemplem (CLAUDE.md orkiestratora sesja projektu nie czyta)
try {
  const { readFileSync, existsSync } = await import('node:fs');
  const plik = `${katalog}/policies/delegowanie.md`;
  if (existsSync(plik)) console.log(readFileSync(plik, 'utf8').trim());
  // E009: w sesji zespolowej (launch --zespol, ASF_ZESPOL=1) dochodza zasady toru badawczego (karta wlasnosci plikow, bony, zamykanie)
  const zespol = `${katalog}/policies/zespol.md`;
  if (process.env.ASF_ZESPOL === '1' && existsSync(zespol)) console.log(readFileSync(zespol, 'utf8').trim());
} catch {}
process.exit(0);
