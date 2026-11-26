# Docs-check E006 — Agenci i subagenci (M04)

Data: 26.11.2026. Źródła: wyłącznie oficjalna dokumentacja code.claude.com/docs (sub-agents, hooks, skills, model-config, headless, workflows, costs, settings). Zainstalowana wersja: Claude Code 2.1.332. Cytaty ze streszczeń WebFetch; przed publikacją twierdzenia z narracji sprawdzić na stronie. Fakty z E005 (`../E005-M03/docs-check.md`) obowiązują nadal i nie są tu powtarzane.

## Twierdzenia użyte w filmie

| # | Twierdzenie | Źródło | Cytat / uwaga |
|---|---|---|---|
| 1 | `model` subagenta: `sonnet`, `opus`, `haiku`, `fable`, pełny identyfikator albo `inherit`; bez pola Claude Code wybiera wg kolejności: parametr wywołania → frontmatter → `CLAUDE_CODE_SUBAGENT_MODEL` → model głównej rozmowy | https://code.claude.com/docs/en/sub-agents | „picks the model in the subagent model order” |
| 2 | `effort` subagenta: `low`, `medium`, `high`, `xhigh`, `max` | https://code.claude.com/docs/en/sub-agents | |
| 3 | `tools` pominięte = subagent dziedziczy wszystkie narzędzia dostępne subagentom; `disallowedTools` odejmuje; najpierw stosowane jest `disallowedTools`, potem `tools` z reszty | https://code.claude.com/docs/en/sub-agents | „Inherits every tool available to subagents if omitted” |
| 4 | Subagenci w tle mają mniejszy wbudowany zestaw narzędzi niż na pierwszym planie | https://code.claude.com/docs/en/sub-agents | „Background subagents run with a smaller built-in tool set” |
| 5 | Narzędzia MCP w `tools` przez wzorzec, np. `mcp__github__*`; pole `mcpServers` | https://code.claude.com/docs/en/sub-agents | |
| 6 | Subagent dostaje świeży kontekst: własny system prompt (nie prompt Claude Code), pliki CLAUDE.md, zrzut `git status`, wstępnie załadowane skille (`skills`); nie dostaje auto memory ani stylu wyjścia; `omitClaudeMd` wyłącza CLAUDE.md | https://code.claude.com/docs/en/sub-agents | „fresh, isolated context window” |
| 7 | Do głównej rozmowy wraca tylko podsumowanie; wznowiony subagent (`SendMessage`) pamięta całą swoją historię; transkrypt w `~/.claude/projects/{projekt}/{sesja}/subagents/agent-{id}.jsonl` | https://code.claude.com/docs/en/sub-agents | „Resumed subagents retain their full conversation history” |
| 8 | Brak natywnego schematu wejścia/wyjścia dla zwykłego subagenta (narzędzie `Agent`); schemat JSON istnieje dla `agent()` w Workflow (`schema`, do 5 prób) i dla sesji `-p` (`--json-schema`, wynik w `structured_output`) | https://code.claude.com/docs/en/workflows, https://code.claude.com/docs/en/headless | „If you pass a schema on an agent() call…” |
| 9 | Hooki w frontmatterze subagenta: żyją tylko podczas jego pracy; `Stop` jest zamieniany na `SubagentStop`; hooki projektowych subagentów działają dopiero po zaakceptowaniu zaufania do folderu | https://code.claude.com/docs/en/hooks | „converts a Stop hook here to SubagentStop” |
| 10 | `SubagentStop`: exit 2 albo `{"decision":"block","reason":…}` nie pozwala subagentowi skończyć; wejście ma `last_assistant_message` | https://code.claude.com/docs/en/hooks | (potwierdzone dowodem w E005) |
| 11 | `memory: user|project|local` = trwała pamięć subagenta między sesjami; `isolation: worktree` = praca w tymczasowym worktree; `maxTurns`; `background: true`; `color` | https://code.claude.com/docs/en/sub-agents | |
| 12 | Dobre praktyki: wąskie, wyspecjalizowane subagenty, ograniczony dostęp do narzędzi, definicje w gicie, „use proactively” w opisie, łączny budżet opisów 15 000 tokenów | https://code.claude.com/docs/en/sub-agents | |
| 13 | Koszt: proste role na `model: haiku`; żądania subagenta liczą się do zużycia; limit 20 równoległych subagentów | https://code.claude.com/docs/en/costs, https://code.claude.com/docs/en/sub-agents | |
| 14 | `--forward-subagent-text` w `-p` dodaje tekst subagentów do strumienia (domyślnie tylko tool_use/tool_result) | https://code.claude.com/docs/en/headless | |
| 15 | Reguły `Agent(nazwa)` w `permissions.deny` wyłączają subagenta; `Agent(fork)` wyłącza forki | https://code.claude.com/docs/en/sub-agents | |

## Czego dokumentacja NIE opisuje (w filmie: nasza konwencja)

- Kontrakt wejścia (wymagane pola briefu) i wyjścia (wymagane linie raportu) dla zwykłego subagenta: brak natywnego mechanizmu; nasz `kontrakty/<rola>.json` egzekwowany hookami `PreToolUse` na `Agent` (brief) i `SubagentStop` (raport).
- Role zespołu (analityk, developer, tester, reviewer) i ich kolejność: nasza konwencja z planu kursu (§5).

## Niezweryfikowane (sprawdzić dowodem w evidence/)

- Czy `permissionMode` subagenta i reguły `deny` z `--settings` obowiązują subagenta tak samo jak sesję główną (E005: deny `Edit(./src/test/**)` zadziałało w sesji głównej; dla subagenta dowód z B2: developer nie próbował edytować testów).
- `SubagentStart` + `additionalContext` (nie w widocznej części docs): nie używamy w filmie.
- `--append-subagent-system-prompt`: nie potwierdzone na stronie headless; nie używamy.
- Dokładny zestaw narzędzi subagentów w tle.
