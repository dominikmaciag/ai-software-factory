# asf-orchestrator

Orkiestrator budowany w kursie **AI Software Factory**: niezależnie wersjonowana platforma zarządzająca zespołem agentów Claude Code, wieloma repozytoriami i cyklem SDLC.

## Stan: E002 — szkielet repozytorium

```
orchestrator/
├── CLAUDE.md              instrukcje projektu (kontekst, nie egzekwowanie)
├── README.md · CHANGELOG.md · VERSION
├── .mcp.json              serwery MCP projektu (na razie pusto)
├── .gitignore             m.in. .claude/settings.local.json
├── .claude/
│   ├── settings.json      uprawnienia + hooki (wspolne, w Git)
│   ├── rules/             dowody.md (zawsze), skrypty.md (paths: scripts/**, .claude/hooks/**)
│   ├── hooks/             chron-wersje.mjs (PreToolUse, exit 2)
│   ├── agents/ · skills/  puste do E006 / E007
├── scripts/doctor.mjs     walidacja konfiguracji
├── registry/              rejestr projektow (E003)
└── docs/decisions/        ADR
```

## Polecenia

```powershell
node scripts/doctor.mjs            # raport, exit 1 przy blokerach
node scripts/doctor.mjs --kontekst # jedna linia (uzywana przez hook SessionStart)
```
