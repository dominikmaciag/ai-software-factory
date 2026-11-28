# Docs-check E012 — Project Registry (rejestr projektów i routing)

Data sprawdzenia: 28.11.2026. Rejestr projektów i routing to **nasza konwencja** (nazwy z kursu); z dokumentacji Claude Code pochodzą tylko mechanizmy, na których je opieramy. Źródła: [H] `code.claude.com/docs/en/hooks`, oraz twierdzenia sprawdzone w E010 i E011 (odwołania do ich `docs-check.md`).

## Hook UserPromptSubmit (strażnik zadania)

| # | Twierdzenie | Źródło |
|---|---|---|
| 1 | `UserPromptSubmit` uruchamia się po wysłaniu promptu, zanim Claude zacznie go przetwarzać; także przy niektórych turach niewpisanych ręcznie (np. raporty subagentów w tle). | [H] |
| 2 | Wejście zawiera `prompt` (tekst), `session_id`, `cwd`, `permission_mode`, `hook_event_name`. | [H] |
| 3 | Zdarzenie nie obsługuje matcherów: hook uruchamia się zawsze. | [H] (dosłownie w tabeli matcherów) |
| 4 | Blokada: kod wyjścia 2 (stderr jest komunikatem dla użytkownika) albo JSON `{"decision": "block", "reason": "…"}`; `reason` widzi użytkownik, nie trafia do kontekstu Claude. Inne niezerowe kody nie blokują. | [H] |
| 5 | Dodanie kontekstu: zwykły stdout przy kodzie 0 albo `hookSpecificOutput.additionalContext` (limit 10 000 znaków). Hook nie może przepisać promptu. | [H] |
| 6 | Domyślny limit czasu hooka typu `command` dla tego zdarzenia to 30 sekund. | [H] (dosłownie) |
| 7 | Hooki pluginu leżą w `hooks/hooks.json` i łączą się z hookami użytkownika i projektu. | [H], E011 #11 |

## Mechanizmy z poprzednich odcinków, na których stoi E012

| # | Twierdzenie | Źródło |
|---|---|---|
| 8 | Narzędzie własnego serwera MCP ma w sesji nazwę `mcp__<serwer>__<narzędzie>`; w `-p` wymaga `allow` w polityce. | E010 docs-check |
| 9 | `--strict-mcp-config` ogranicza sesję do serwerów z `--mcp-config` (wyłącza też serwery z pluginów). | E010, E011 (sprawdzone na 2.1.332) |
| 10 | Instalacja pluginu w zakresie projektu to wpis `enabledPlugins` w `.claude/settings.json` projektu. | E011 #18 |

## Czego dokumentacja nie mówi (sprawdzimy w demo)

- Czy `UserPromptSubmit` działa w trybie `-p` i czy obejmuje prompt podany w wierszu poleceń: **brak w przeczytanej stronie**. Sprawdzimy przebiegiem; gdyby nie działał, odmowę robi sam launcher (zanim uruchomi sesję), a hook zostaje dla sesji interaktywnych.
- Rejestr projektów, identyfikatory Jira i GitLab oraz routing nie są mechanizmem Claude Code: to format i skrypty orkiestratora (ADR 0011).

## Wynik sprawdzenia w demo (28.11.2026, Claude Code 2.1.332)

- `UserPromptSubmit` **działa w trybie `-p`** i obejmuje prompt podany w wierszu poleceń: zablokowany prompt kończy sesję wynikiem „UserPromptSubmit operation blocked by hook: …”, 0 tur, 0 USD (`evidence/straznik-sklep.stream.jsonl`).
- Hook dostarczony w pluginie (`asf-core`, `hooks/hooks.json`) uruchamia się tak samo jak hook z ustawień (twierdzenie 7).
