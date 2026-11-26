# docs-check E001 v2 (sprawdzono 26.11.2026, Claude Code 2.1.332)

Twierdzenia o zachowaniu Claude Code użyte w narracji i na ekranie, zweryfikowane w audycie (`course/audyt-dokumentacji-2026-11.md`, sekcja 4) i poprawione względem v1.

| Twierdzenie w odcinku | Status | Źródło |
|---|---|---|
| Pętla: zbierz kontekst → wykonaj akcję → zweryfikuj wynik | potwierdzone | https://code.claude.com/docs/en/how-claude-code-works.md |
| Warstwa wokół modelu (narzędzia, uprawnienia, transkrypt) to harness | potwierdzone | https://code.claude.com/docs/en/how-claude-code-works.md |
| Glob/Grep w zestawie domyślnym na Windows; na macOS/Linux Claude częściej szuka przez Bash | potwierdzone | https://code.claude.com/docs/en/tools-reference.md |
| PowerShell na Windows (Git Bash) domyślnie dla kont claude.ai/Console | potwierdzone | https://code.claude.com/docs/en/tools-reference.md |
| Tryby: manual (default) pyta; acceptEdits przepuszcza edycje i polecenia plikowe w cwd; plan czyta i eksploruje, nie edytuje; auto = domyślny start sesji interaktywnej z klasyfikatorem; dontAsk odrzuca, czego nie ma na liście; bypass tylko izolowany kontener; deny działa w każdym trybie | potwierdzone (v1: 4 tryby, nieaktualne) | https://code.claude.com/docs/en/permission-modes.md, https://code.claude.com/docs/en/how-claude-code-works.md, https://code.claude.com/docs/en/best-practices.md |
| W trybie -p pytanie o zgodę zamienia się w odrzucenie; -p startuje w manual | potwierdzone | https://code.claude.com/docs/en/headless.md |
| Okno kontekstu: polecenia, odpowiedzi, pliki, wyniki, CLAUDE.md, pamięć, skille, instrukcje systemowe; kompaktowanie przy limicie; streszczenie zachowuje prośby i kod, szczegóły mogą zniknąć | potwierdzone | https://code.claude.com/docs/en/how-claude-code-works.md, https://code.claude.com/docs/en/context-window.md |
| Po kompaktowaniu wracają CLAUDE.md z korzenia projektu i reguły bez paths; zagnieżdżone CLAUDE.md i reguły z paths dopiero po dotknięciu pliku | potwierdzone (v1: „CLAUDE.md czytany z dysku na nowo”, nieścisłe) | https://code.claude.com/docs/en/context-window.md |
| /context, /compact z opisem, /clear | potwierdzone | https://code.claude.com/docs/en/context-window.md |
| CLAUDE.md: managed → user → project (+ AGENTS.md) → local, sklejane; rules przy starcie lub po dotknięciu ścieżek | potwierdzone | https://code.claude.com/docs/en/memory.md |
| „CLAUDE.md to kontekst, nie wymuszona konfiguracja”; pewność: deny, hook, managed settings | potwierdzone (v1: tylko hook) | https://code.claude.com/docs/en/memory.md, https://code.claude.com/docs/en/best-practices.md |
| settings: managed > CLI > local > project > user; listy się sumują; deny wygrywa | potwierdzone | https://code.claude.com/docs/en/settings.md |
| Skill: w kontekście tylko opis, treść na żądanie | potwierdzone | https://code.claude.com/docs/en/features-overview.md |
| Subagent: własny kontekst, prompt, narzędzia; oddaje podsumowanie | potwierdzone | https://code.claude.com/docs/en/sub-agents.md |
| Hook: exit 2 blokuje; exit 1 = błąd nieblokujący; JSON deny też blokuje; onFailure: block = wywrócony hook blokuje | potwierdzone (v1: „blokuje wyłącznie exit 2”, nieścisłe) | https://code.claude.com/docs/en/hooks.md, https://code.claude.com/docs/en/best-practices.md |
| MCP dodaje narzędzia (i zasoby, prompty) do tej samej pętli | potwierdzone | https://code.claude.com/docs/en/mcp.md |
| stream-json w trybie -p wymaga --verbose; total_cost_usd to szacunek | potwierdzone | https://code.claude.com/docs/en/headless.md |
