# docs-check E004 (sprawdzono 26.11.2026, Claude Code 2.1.332)

Twierdzenia o zachowaniu Claude Code użyte w odcinku, potwierdzone w aktualnej dokumentacji (agent docs-check 26.11.2026) i własnymi dowodami w `evidence/`.

| Twierdzenie w odcinku | Status | Źródło |
|---|---|---|
| `--settings <plik>` działa na jedną sesję; priorytet nad user/project/local, pod managed; listy allow/deny się scalają | potwierdzone | https://code.claude.com/docs/en/settings.md |
| Claude Code czyta `.claude/settings.json` projektu z katalogu roboczego także przy `--settings`; dlatego launcher nie kopiuje już ustawień projektu (źródła można ograniczyć flagą `--setting-sources`, czego nie robimy) | potwierdzone | https://code.claude.com/docs/en/settings.md, https://code.claude.com/docs/en/cli-reference.md |
| Kotwice wzorców: `./sciezka` i `sciezka` względem katalogu roboczego; `/sciezka` w pliku z `--settings` względem katalogu tego pliku; `~/` dom; `//` absolutna. Polityka używa `./src/test/**` | potwierdzone | https://code.claude.com/docs/en/permissions.md#how-path-patterns-match |
| `Edit(./src/test/**)` w deny blokuje Edit, Write, MultiEdit, NotebookEdit oraz rozpoznane zapisy z Bash (przekierowania, `sed`, `tee`); nie obejmuje skryptów w innym języku, które same zapisują plik | potwierdzone + własny dowód (demo 1 i 3: „File is in a directory that is denied by your permission settings”) | https://code.claude.com/docs/en/permissions.md#what-read-and-edit-rules-cover |
| SessionStart: stdout → kontekst (stempel z wersją); PreToolUse exit 2 blokuje, stderr do modelu; proces hooka dziedziczy środowisko (zmienne launchera ASF_*) | potwierdzone | https://code.claude.com/docs/en/hooks.md |
| `claude --version`; `claude install <wersja>` instaluje konkretną wersję, ale pełne przypięcie wymaga też `DISABLE_AUTOUPDATER=1` (lub `DISABLE_UPDATES`), bo auto-update może ją podnieść; `claude update` istnieje | potwierdzone (korekta planu: samo `install` nie przypina) | https://code.claude.com/docs/en/cli-reference.md, https://code.claude.com/docs/en/setup.md |
| Zapowiedź E011: plugin ma `version` w `plugin.json`, minimalną wersję Claude Code podaje `engines.claude-code`, marketplace przypina `ref`/`sha`; `claude plugin tag` tworzy tag `<name>--v<version>` | potwierdzone (korekta planu: `requiredMinimumVersion` to klucz managed settings, nie manifestu) | https://code.claude.com/docs/en/plugins/manifest-reference.md, https://code.claude.com/docs/en/plugins/cli-reference.md |
| Dokumentacja Claude Code nie opisuje wersjonowania własnej konfiguracji zespołu (SemVer, tagi) poza pluginami; nasz schemat (VERSION, tagi, pinning w rejestrze, worktree z tagu) to konwencja kursu | nie znaleziono w docs (konwencja) | — |
| `git worktree add --detach`, `git tag -a` | Git, nie Claude Code | https://git-scm.com/docs/git-worktree |
