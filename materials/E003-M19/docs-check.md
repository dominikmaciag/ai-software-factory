# docs-check E003 v3.1 (sprawdzono 26.11.2026, Claude Code 2.1.332)

Twierdzenia o zachowaniu Claude Code użyte w narracji i na ekranie, z potwierdzeniem w aktualnej dokumentacji (audyt: `course/audyt-dokumentacji-2026-11.md`, sekcja 4 i 6).

| Twierdzenie w odcinku | Status | Źródło |
|---|---|---|
| CLAUDE.md czytany z katalogu roboczego w górę, aż do korzenia systemu plików | potwierdzone | https://code.claude.com/docs/en/memory.md |
| settings.json projektu czytany tylko z katalogu roboczego (plus local przy korzeniu repo), bez przechodzenia w górę; ustawienia użytkownika z ~/.claude zawsze | potwierdzone | https://code.claude.com/docs/en/settings.md |
| Sąsiedni katalog nie istnieje **jako źródło konfiguracji** (pliki są dostępne przez --add-dir / zgodę) | potwierdzone | https://code.claude.com/docs/en/permissions.md, https://code.claude.com/docs/en/how-claude-code-works.md |
| Drogi przez lukę: plugin (E011), launcher z --settings (E003), Agent SDK (E017); dodatkowo ustawienia zarządzane dla całej maszyny | potwierdzone (uzupełnione) | https://code.claude.com/docs/en/plugins/overview.md, https://code.claude.com/docs/en/agent-sdk/overview.md, https://code.claude.com/docs/en/managed-settings.md |
| Flaga --settings przyjmuje plik lub JSON; priorytet nad user/project/local, pod managed; listy się scalają | potwierdzone | https://code.claude.com/docs/en/settings.md, https://code.claude.com/docs/en/cli-reference.md |
| Deny blokuje bez pytania w każdym trybie; deny Read obejmuje cat/head/tail/sed/tee | potwierdzone | https://code.claude.com/docs/en/permissions.md, https://code.claude.com/docs/en/best-practices.md |
| W trybie -p polecenie wymagające zgody jest odrzucane (nie czeka na zgodę) | potwierdzone | https://code.claude.com/docs/en/headless.md |
| Read .env w katalogu roboczym bez reguły deny nie wymaga zgody | potwierdzone | https://code.claude.com/docs/en/permissions.md |
| Kontekst sesji zapisywany w historii rozmowy na dysku (JSONL w ~/.claude/projects) | potwierdzone | https://code.claude.com/docs/en/how-claude-code-works.md |
| SessionStart: stdout hooka trafia do kontekstu (stempel orkiestratora) | potwierdzone | https://code.claude.com/docs/en/hooks.md |
| Kod wyjścia 2 launchera = odmowa (konwencja kursu, nie Claude Code) | konwencja | — |

## Znane słabości projektowe (do naprawy w kodzie orkiestratora, nie w narracji v3.1)

- Launcher kopiuje `.claude/settings.json` projektu do pliku efektywnego, a Claude Code i tak czyta plik projektu z katalogu roboczego; hook PreToolUse może być zarejestrowany dwukrotnie (deduplikacji między źródłami nie potwierdza dokumentacja). Plan: launcher przekazuje przez `--settings` tylko politykę orkiestratora (E004, przy wersjonowaniu).
- Wzorce `/path` w pliku przekazanym przez `--settings` kotwiczą się w katalogu tego pliku (`runtime/`); polityka używa `./.env` (kotwica w cwd), więc dziś działa, ale doctor powinien to sprawdzać.
- `--bare` wyłącza hooki z `--settings`; launcher nie może go używać.
- Nazwa „launcher” koliduje z „corporate launcher” z dokumentacji (`CLAUDE_CODE_PROCESS_WRAPPER`); w materiałach dopisać rozróżnienie.
