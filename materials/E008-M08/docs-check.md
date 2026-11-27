# Docs-check E008 — Hooks (M08)

Data: 26.11.2026. Źródła: wyłącznie oficjalna dokumentacja code.claude.com/docs (hooks, hooks-guide, settings, sub-agents, skills). Zainstalowana wersja: Claude Code 2.1.332. Cytaty ze streszczeń WebFetch; twierdzenia z narracji sprawdzić na stronie przed publikacją. Strony permissions i best-practices nie dały się wyciągnąć w całości: twierdzenia o kolejności reguł uprawnień ograniczone do tego, co mówi strona hooks.

## Twierdzenia użyte w filmie

| # | Twierdzenie | Źródło | Cytat / uwaga |
|---|---|---|---|
| 1 | Dokumentacja wymienia 34 zdarzenia hooków; część może blokować (exit 2 albo decyzja w JSON), część tylko obserwuje | https://code.claude.com/docs/en/hooks | tabela zdarzeń |
| 2 | Zdarzenia sesji: `SessionStart` (startup/resume/clear/compact/fork; nie blokuje; stdout do kontekstu), `UserPromptSubmit` (blokuje prompt), `Stop` (`decision: "block"` + `reason`; limit 8 kolejnych kontynuacji), `SessionEnd` (nie blokuje), `PreCompact` (blokuje), `PostCompact`, `Setup`, `InstructionsLoaded`, `ConfigChange` (blokuje poza `policy_settings`) | https://code.claude.com/docs/en/hooks | |
| 3 | Zdarzenia narzędzi: `PreToolUse` (blokuje: exit 2 albo `permissionDecision: deny`), `PostToolUse` (po sukcesie; nie cofnie wywołania), `PostToolUseFailure` (po błędzie), `PostToolBatch` (exit 2 zatrzymuje pętlę przed następnym wywołaniem modelu), `PermissionRequest` (decyzja tylko przez JSON `decision.behavior`), `PermissionDenied` (tryb auto; `retry`) | https://code.claude.com/docs/en/hooks | |
| 4 | Zdarzenia subagentów i zespołu: `SubagentStart` (nie blokuje), `SubagentStop` (blokuje), `TeammateIdle`, `TaskCreated`/`TaskCompleted` (blokują) | https://code.claude.com/docs/en/hooks | |
| 5 | Pozostałe: `Notification` (typy: permission_prompt, idle_prompt, auth_success, elicitation_dialog, agent_completed), `MessageDisplay`, `CwdChanged`, `DirectoryAdded`, `FileChanged`, `WorktreeCreate`/`WorktreeRemove`, `PreModelSwitch`/`PostModelSwitch`, `Elicitation`/`ElicitationResult`, `PreSkillShellCommand`, `UserPromptExpansion`, `StopFailure` | https://code.claude.com/docs/en/hooks | |
| 6 | Typy hooków: `command` (shell; wejście na stdin, wynik exit code + stdout), `http` (POST JSON na `url`), `mcp_tool`, `prompt` (jednorazowa ocena przez model, `$ARGUMENTS`), `agent` (subagent z Read/Grep/Glob; eksperymentalny). Domyślne limity czasu: 600 s command/http/mcp_tool, 30 s prompt, 60 s agent | https://code.claude.com/docs/en/hooks | „Runs a shell command” |
| 7 | Pola handlera: `timeout`, `statusMessage`, `once` (tylko frontmatter skilla), `async` (command, w tle), `asyncRewake` (exit 2 budzi Claude), `if` (wyrażenie jak reguła uprawnień, tylko zdarzenia narzędzi), `onFailure` | https://code.claude.com/docs/en/hooks | |
| 8 | Exit 0: stdout parsowany jako JSON tylko gdy jest jednym obiektem; exit 2: blokada, stderr = powód; inny kod: błąd niebl okujący, akcja idzie dalej, chyba że `onFailure: "block"` | https://code.claude.com/docs/en/hooks | „Stderr is the reason” |
| 9 | Pola stdout: `continue` (domyślnie true), `stopReason`, `systemMessage`, `suppressOutput`; `hookSpecificOutput.permissionDecision`: allow/deny/ask/defer (defer tylko `-p`), `permissionDecisionReason`, `updatedInput` (zastępuje cały input), `additionalContext` (limit 10 000 znaków); `continue: false` samo nie blokuje PreToolUse | https://code.claude.com/docs/en/hooks | |
| 10 | Gdy kilka hooków PreToolUse się nie zgadza: deny > defer > ask > allow; reguły deny/ask z uprawnień są sprawdzane niezależnie od tego, co zwróci hook | https://code.claude.com/docs/en/hooks | „still evaluated regardless of what the hook returns” |
| 11 | Matchery: `*`/puste = wszystko; `Edit\|Write` lista; inne znaki = regex JS bez kotwic; narzędzia MCP `mcp__<serwer>__<narzędzie>`; SessionStart: startup/resume/clear/compact/fork; SubagentStart/Stop: typ agenta; bez matchera: UserPromptSubmit, Stop, TaskCreated/Completed, WorktreeCreate/Remove i in. | https://code.claude.com/docs/en/hooks | |
| 12 | Wejście hooka (stdin): `session_id`, `transcript_path`, `cwd`, `permission_mode`, `hook_event_name`; narzędzia: `tool_name`, `tool_input`, `tool_use_id`, (MCP: `mcp_server`); subagenci: `agent_id`, `agent_type`; Stop: `stop_hook_active`, `last_assistant_message` | https://code.claude.com/docs/en/hooks, https://code.claude.com/docs/en/sub-agents | |
| 13 | Gdzie: `~/.claude/settings.json`, `.claude/settings.json`, `.claude/settings.local.json`, managed, plugin `hooks/hooks.json`, frontmatter skilla i subagenta, `--settings`; wpisy łączą się między poziomami; identyczny handler z kilku plików uruchamia się raz; hooki działają równolegle | https://code.claude.com/docs/en/hooks, https://code.claude.com/docs/en/settings | „Hook entries merge across levels” |
| 14 | Zaufanie: w sesji interaktywnej hooki z plików ustawień czekają na akceptację zaufania do folderu; w `-p`/SDK dialog się nie pojawia i folder jest traktowany jako zaufany | https://code.claude.com/docs/en/hooks | „treats the folder as trusted” |
| 15 | Zmienne środowiskowe: `CLAUDE_PROJECT_DIR`, `CLAUDE_PLUGIN_ROOT`, `CLAUDE_ENV_FILE` (SessionStart dopisuje `export`), `CLAUDE_CODE_REMOTE`; brak `$CLAUDE_MODEL`; debug: `claude --debug` → `~/.claude/debug/<sesja>.txt`, `--debug-file` | https://code.claude.com/docs/en/hooks | |
| 16 | Bezpieczeństwo: hooki `command` działają z pełnymi uprawnieniami użytkownika; przeglądaj hooki projektu; `disableAllHooks`, `allowManagedHooksOnly`, `allowedHttpHookUrls`; cytuj zmienne, blokuj `..`, ścieżki absolutne, pomijaj `.env` i `.git/` | https://code.claude.com/docs/en/hooks, https://code.claude.com/docs/en/settings | „with your full user permissions” |
| 17 | Hooki `prompt`/`agent` nie są deterministyczne (ocena modelu); strażnik, który ma być pewny, to hook `command` albo reguła deny | https://code.claude.com/docs/en/hooks (z audytu planu §6/§7) | |
| 18 | Hook `Stop` w frontmatterze subagenta staje się `SubagentStop`; hooki subagenta żyją tylko podczas jego pracy | https://code.claude.com/docs/en/sub-agents | |

## Czego dokumentacja NIE opisuje (nasza konwencja)

- „Czarna skrzynka” (dziennik audytu z hooków `PostToolUse`/`PostToolUseFailure`/`SubagentStart`/`SubagentStop`/`SessionEnd` do `runtime/<projekt>/audyt/<sesja>.jsonl`): nasza nazwa i nasz format; docs opisują tylko zdarzenia i pola wejścia.
- „Nieuprawniona zmiana” = zmiana w plikach zarezerwowanych dla człowieka (tu `pom.xml`: zależności dodaje człowiek po decyzji architektonicznej): konwencja kursu, egzekwowana hookiem `PreToolUse` (deny z powodem).
- Mapa zdarzeń jako „linia metra”: metafora kursu.

## Niezweryfikowane (dowód w evidence/)

- Czy `PostToolUseFailure` odpala się przy odmowie uprawnień (prawdopodobnie nie: odmowa nie jest wykonaniem narzędzia); logujemy odmowy w samym hooku PreToolUse.
- Czy hooki `PostToolUse` dostają `agent_id`/`agent_type` w kontekście subagenta (E005: `glowny-nie-edytuje` widział `agent_type` w PreToolUse).
- Menu `/hooks` i przykład logowania z hooks-guide: nie wyciągnięte; nie używamy.
- Dokładna kolejność oceny reguł allow/ask/deny vs tryb uprawnień (strona permissions nie wyciągnięta); w filmie tylko to, co mówi strona hooks (deny/ask sprawdzane zawsze).
