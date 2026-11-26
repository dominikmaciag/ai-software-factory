# docs-check E002 v4 (sprawdzono 26.11.2026, Claude Code 2.1.332)

Twierdzenia o zachowaniu Claude Code użyte w narracji i na ekranie, zweryfikowane w audycie (`course/audyt-dokumentacji-2026-11.md`, sekcja 4) oraz własnym dowodem (`evidence/v4/`).

| Twierdzenie w odcinku | Status | Źródło |
|---|---|---|
| `.claude/` to katalog natywny (settings, rules, hooks, agents, skills) | potwierdzone | https://code.claude.com/docs/en/claude-directory.md |
| Pliki w korzeniu czytane natywnie: CLAUDE.md, CLAUDE.local.md, AGENTS.md, .mcp.json | potwierdzone (v3 pomijało) | https://code.claude.com/docs/en/memory.md, https://code.claude.com/docs/en/mcp.md |
| settings.json projektu: wspólne uprawnienia i hooki, w gicie; allow z tego pliku wymaga zaufania folderu, deny i ask działają od razu | potwierdzone; trust udokumentowany (`evidence/v4/trust-orchestrator.txt`) | https://code.claude.com/docs/en/settings.md, https://code.claude.com/docs/en/permissions.md |
| settings.local.json: tylko ty, poza gitem; Claude Code dodaje go do wykluczeń, gdy sam go tworzy; w repo leży przy korzeniu | potwierdzone | https://code.claude.com/docs/en/settings.md |
| Reguła bez nagłówka ładowana zawsze; z `paths` po dotknięciu pasującego pliku | potwierdzone | https://code.claude.com/docs/en/memory.md |
| Zły JSON: cały plik pominięty, znikają allow, deny i hooki | potwierdzone + własny dowód | https://code.claude.com/docs/en/settings.md; `evidence/v4/zepsuty-json-stderr.txt` |
| Komunikat: dialog Settings Error (interaktywnie), stderr w `-p`, `/status`, `claude doctor` | potwierdzone + własny dowód (`claude doctor`: „Invalid settings”) | https://code.claude.com/docs/en/settings.md, changelog 2.1.327; `evidence/v4/zepsuty-json-claude-doctor.txt` |
| W `-p` pytanie o zgodę = odrzucenie; acceptEdits przepuszcza edycje | potwierdzone | https://code.claude.com/docs/en/headless.md, https://code.claude.com/docs/en/permission-modes.md |
| Reguła allow `Bash(node scripts/*)` nie obejmuje `node --check …` (dopasowanie tekstu polecenia) | potwierdzone | https://code.claude.com/docs/en/permissions.md |
| SessionStart: stdout hooka trafia do kontekstu; hook nie blokuje | potwierdzone | https://code.claude.com/docs/en/hooks.md |
| `claude doctor` i `/status` to natywna diagnostyka Claude Code; „doctor” kursu to własna konwencja | potwierdzone (rozróżnienie w narracji) | https://code.claude.com/docs/en/cli-reference.md |
