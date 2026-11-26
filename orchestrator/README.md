# asf-orchestrator

Orkiestrator budowany w kursie **AI Software Factory**: niezależnie wersjonowana platforma zarządzająca zespołem agentów Claude Code, wieloma repozytoriami i cyklem SDLC.

## Stan: E003 — wiele projektów z jednego orkiestratora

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
├── scripts/doctor.mjs     walidacja konfiguracji (rowniez rejestr i polityka)
├── scripts/launch.mjs     uruchamia Claude Code w projekcie z rejestru z polityka orkiestratora
├── policies/project-base.json  polityka bazowa sesji projektowych
├── registry/projects.yaml rejestr projektow (sklep-demo, magazyn-demo)
└── docs/decisions/        ADR
```

## Wersje i pinning (E004)

- `VERSION` (SemVer) + `CHANGELOG.md` + tag `vX.Y.Z`; wydanie: `$env:ASF_RELEASE=1; node scripts/release.mjs minor -- "opis"`.
- Projekt przypina sie w `registry/projects.yaml` (`orchestrator_version`); launcher wyciaga te wersje z tagu do `../runtime/orchestrator/<wersja>/` i stamtad bierze polityke. `latest` = biezacy checkout (bez pinningu, doctor ostrzega).
- Dwie wersje moga dzialac obok siebie w dwoch projektach (ADR 0003).

## Polecenia

```powershell
node scripts/doctor.mjs            # raport, exit 1 przy blokerach
node scripts/doctor.mjs --kontekst # jedna linia (uzywana przez hook SessionStart)
node scripts/launch.mjs sklep-demo --check          # efektywne ustawienia bez uruchamiania
node scripts/launch.mjs magazyn-demo -- -p "..."   # sesja Claude w projekcie z polityka orkiestratora
```
