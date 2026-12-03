# Docs-check E017 — Claude Agent SDK

Data sprawdzenia: 3.12.2026 (strony dokumentacji odczytane przez agenta pomocniczego; strona TypeScript częściowo). Źródła: [O] `code.claude.com/docs/en/agent-sdk/overview`, [S] `…/agent-sdk/structured-outputs`, [SE] `…/agent-sdk/sessions`, [H] `…/agent-sdk/hooks`, [T] `…/agent-sdk/typescript`.

## Twierdzenia do użycia w filmie

| # | Twierdzenie | Źródło |
|---|---|---|
| 1 | Agent SDK to biblioteka (Python i TypeScript), która uruchamia program Claude Code w procesie Twojej aplikacji: te same narzędzia, pętla agenta i zarządzanie kontekstem co w CLI. Dla innych języków: uruchom CLI jako podproces z `-p` i `--output-format json`. | [O] wprost |
| 2 | Minimalne wywołanie w TypeScript: `for await (const message of query({ prompt, options }))`; w Pythonie `async for message in query(prompt=..., options=ClaudeAgentOptions(...))`. | [S], [SE] wprost |
| 3 | Wynik ustrukturyzowany: `outputFormat: { type: "json_schema", schema }` (TS) / `output_format={...}` (Python); pole `structured_output` w wiadomości `result`; sprawdzać `subtype === "success"` i `!is_error`; po wyczerpaniu prób `subtype` = `error_max_structured_output_retries`; schemat w JSON Schema draft-07. | [S] wprost |
| 4 | Wiadomość `result` ma `session_id` (zawsze) i `total_cost_usd`; w TS także `num_turns`; limit tur: `maxTurns` / `max_turns`. | [SE] wprost; [T] streszczenie |
| 5 | Wznowienie: `options.resume = sessionId`; rozwidlenie: `forkSession: true` (TS) / `fork_session=True` (Python) tworzy nową sesję z własnym identyfikatorem, oryginał zostaje; kontynuacja ostatniej: `continue: true` / `continue_conversation=True`. Sesje zapisują rozmowę, nie system plików. | [SE] wprost |
| 6 | Subagenci programistycznie: opcja `agents: Record<string, AgentDefinition>` z polami `description`, `prompt`, opcjonalnie `tools`, `model`, `maxTurns`. | [T] wprost (pola: streszczenie) |
| 7 | Hook w SDK blokuje narzędzie przez `hookSpecificOutput.permissionDecision: "deny"` z `permissionDecisionReason` i `hookEventName`; wartości: `allow`, `deny`, `ask`, `defer`; przy wielu hookach priorytet deny > defer > ask > allow; rejestracja `hooks: { PreToolUse: [{ matcher, hooks: [cb] }] }`. | [H] wprost |
| 8 | Hooki z plików ustawień działają, gdy `settingSources` jest włączone, co jest domyślne dla `query()`; wartości `"user" | "project" | "local"`, pusta lista wyłącza. | [H] wprost; [T] streszczenie |
| 9 | Własne narzędzia w procesie: `tool(name, description, inputSchema, handler)` i `createSdkMcpServer({ name, tools })` działają w tym samym procesie co aplikacja; serwer podaje się w `mcpServers`. | [T] wprost (przykład `mcpServers`: brak) |

## Czego dokumentacja nie potwierdza (sprawdzę przebiegiem)

- Czy przy `settingSources: ["project"]` ładują się także **pluginy** z `enabledPlugins` w `.claude/settings.json` projektu (role i hooki z paczki). **Kluczowe dla nas.**
- Czy `CLAUDE.md` projektu ładuje się domyślnie w SDK (strona hooków tylko to sugeruje przez zdarzenie `InstructionsLoaded`).
- Nazwa paczki npm SDK dla TypeScript i jej wymagania (Node) — do odczytu z `npm view` przy instalacji.
- Czy `--settings` z launchera ma odpowiednik w SDK (opcja `settings`?); jeśli nie, politykę fabryki trzeba przekazać inaczej (`permissions` w opcjach albo hook w procesie).
- Zachowanie `ask`/`defer` z hooka bramki człowieka w SDK (w CLI `-p` `defer` zatrzymuje sesję; w SDK jest wywołanie zwrotne `canUseTool`?). Do sprawdzenia na stronie permissions przed nagraniem.

## Sprawdzone przebiegiem (3.12.2026, SDK `@anthropic-ai/claude-agent-sdk` 0.3.335)

| Pytanie | Wynik | Dowód |
|---|---|---|
| pluginy przy `settingSources: ["project"]` | TAK: wiadomość `init` wymienia `asf-core@0.16.0`, `asf-profil-java@0.16.0` i cztery role profilu | `evidence/run1-bramka.txt`, `evidence/proba-sdk-1.txt` |
| `CLAUDE.md` projektu | ładuje się (sesja odwołuje się do zasad projektu; hook `zaladowane-instrukcje` w dzienniku) | `evidence/plat3-audyt.jsonl` |
| paczka npm i Node | `@anthropic-ai/claude-agent-sdk` 0.3.335, `engines.node >= 18.14`; w `sdk/package.json` wersja dokładna | `orchestrator/sdk/package.json` |
| odpowiednik `--settings` | opcja `settings` (ścieżka do pliku albo obiekt); polityka z warstw działa bez zmian | `sdk/wykonawca.mjs`, `run6` (odmowy polityki w `permission_denials`) |
| `defer` z hooka bramki w SDK | zatrzymuje sesję: wynik ma `deferred_tool_use` (narzędzie `Agent`, pełne wejście), `subtype` nadal `success`; `resume` z tym samym `session_id` wraca do rozmowy, hook odpala się ponownie i przy zgodzie zwraca `allow` | `evidence/run1-stan-bramka.json`, `evidence/run3-wznowienie.txt` |
| hook w procesie + hooki z paczki | działają równolegle; odmowa z hooka w procesie trafia do `permission_denials` i do dziennika audytu | `evidence/run6-straznik-push.txt`, `evidence/run6-audyt-wpis.jsonl` |

Twierdzenie 6 (opcja `agents`) nie jest użyte: role przychodzą z paczki profilu (ADR 0016).

## Rozbieżność z zasadami orkiestratora

Reguła `.claude/rules/skrypty.md` mówi: skrypty bez zależności npm. SDK jest zależnością npm, więc wykonawca procesu dostaje osobny katalog `sdk/` z własnym `package.json`, a reguła dostaje wyjątek opisany w ADR 0016.
