# Docs-check E005 — Główny orkiestrator (M03)

Data: 26.11.2026. Źródła: wyłącznie oficjalna dokumentacja (code.claude.com/docs, platform.claude.com/docs). Zainstalowana wersja: Claude Code 2.1.332 (sprawdzić `claude --version` przed nagraniem). Cytaty pochodzą ze streszczeń stron pobranych narzędziem WebFetch; przed publikacją twierdzenia użyte w narracji sprawdzić jeszcze raz na stronie.

## Twierdzenia użyte w filmie

| # | Twierdzenie | Źródło | Cytat / uwaga |
|---|---|---|---|
| 1 | Subagent działa w osobnym oknie kontekstu: dostaje własny system prompt, treść zlecenia, CLAUDE.md (poza Explore/Plan lub `omitClaudeMd`), status gita i wstępnie załadowane skille; nie dostaje historii rozmowy | https://code.claude.com/docs/en/sub-agents | „fresh context window” |
| 2 | Do głównej rozmowy wraca tylko podsumowanie subagenta | https://code.claude.com/docs/en/how-claude-code-works | „Claude gets back a summary when the subagent finishes” |
| 3 | Narzędzie, które uruchamia subagenta, nazywa się `Agent`; `tool_input` ma `prompt`, `description`, `subagent_type`, `model` | https://code.claude.com/docs/en/hooks-guide, https://code.claude.com/docs/en/tools-reference | „The Agent tool spawns a subagent in a separate context window” |
| 4 | Główny agent sam wybiera subagenta, dopasowując zadanie do pola `description`; sformułowania „use proactively” zachęcają do delegowania | https://code.claude.com/docs/en/sub-agents | „Claude matches the task to each subagent's description” |
| 5 | Subagenta można wymusić: w zdaniu („Use the code-reviewer subagent”), przez `@"nazwa (agent)"`, `claude --agent <nazwa>` | https://code.claude.com/docs/en/sub-agents | |
| 6 | Definicje subagentów: `.claude/agents/*.md` (projekt), `~/.claude/agents/` (użytkownik), pluginy, `--agents <plik-lub-JSON>` na jedną sesję; przy kolizji nazw wygrywa wyższy priorytet: managed > `--agents` > projekt > użytkownik > plugin | https://code.claude.com/docs/en/sub-agents, https://code.claude.com/docs/en/headless | „When names collide, the higher-priority definition wins”; `--agents <file-or-json>` w tabeli flag trybu headless |
| 7 | Frontmatter: wymagane tylko `name` i `description`; opcjonalne m.in. `tools`, `disallowedTools`, `model`, `permissionMode`, `maxTurns`, `effort`, `skills`, `hooks`, `memory`, `background`, `isolation: worktree`; nieznane pola są ignorowane bez błędu | https://code.claude.com/docs/en/sub-agents | „Only name and description are required” |
| 8 | Reguły uprawnień dla subagentów: `Agent(nazwa)`, np. `"deny": ["Agent(Explore)"]`; `--disallowedTools "Agent(Explore)"` | https://code.claude.com/docs/en/sub-agents | |
| 9 | Gdy sesja główna działa w `acceptEdits`, `auto` lub `bypassPermissions`, `permissionMode` z frontmatteru subagenta jest ignorowany | https://code.claude.com/docs/en/sub-agents | „Any permissionMode in the subagent's frontmatter is ignored” |
| 10 | Subagenci mogą tworzyć subagentów do 3 poziomów (`CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH`); równolegle domyślnie 20 (`CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS`) | https://code.claude.com/docs/en/sub-agents | |
| 11 | Hook `SubagentStart`: odpala się przy starcie subagenta, matcher po typie agenta; exit 2 tylko pokazuje stderr, nie blokuje; `additionalContext` trafia przed pierwszy prompt subagenta | https://code.claude.com/docs/en/hooks | |
| 12 | Hook `SubagentStop`: odpala się, gdy subagent kończy; wejście m.in. `agent_id`, `agent_type`, `agent_transcript_path`, `last_assistant_message`, `stop_hook_active`; `{"decision":"block","reason":"…"}` zatrzymuje zakończenie i podaje `reason` subagentowi jako następną instrukcję | https://code.claude.com/docs/en/hooks | „the same decision control format as Stop hooks” |
| 13 | Hook `PreToolUse` może zwrócić `permissionDecision`: `allow`, `deny`, `ask`, `defer`; przy sprzeczności: deny > defer > ask > allow; exit 2 blokuje wywołanie nawet przy JSON `allow` | https://code.claude.com/docs/en/hooks | |
| 14 | `defer` działa tylko w trybie `-p` i tylko dla jednego wywołania na turę: kończy turę z `stop_reason: "tool_deferred"`, wywołanie nie wykonuje się i zostaje w transkrypcie; po `claude -p --resume <id>` hook odpala się ponownie, `allow` (opcjonalnie z `updatedInput`) uruchamia narzędzie; w sesji interaktywnej `defer` jest ignorowany z ostrzeżeniem | https://code.claude.com/docs/en/hooks | „Claude Code honors defer only in non-interactive mode” |
| 15 | W trybie `-p` wywołanie, które wymaga zgody, jest odrzucane, jeśli nic go nie zatwierdzi; przy `--output-format stream-json` odmowy to komunikaty `permission_denied`, a wynik ma listę `permission_denials`; `--permission-prompts none` odrzuca wszystko, co pytałoby, i mówi modelowi, że nikt nie może zatwierdzić | https://code.claude.com/docs/en/headless | „a call that needs approval is denied unless something approves it” |
| 16 | Wbudowani subagenci: Explore (tylko odczyt), Plan (tylko odczyt), general-purpose (wszystkie narzędzia), claude-code-guide, statusline-setup, web-fetch | https://code.claude.com/docs/en/sub-agents | |
| 17 | `maxTurns` w definicji subagenta ogranicza liczbę tur; `--max-turns` dla sesji `-p` | https://code.claude.com/docs/en/tools-reference, https://code.claude.com/docs/en/cli-reference | „To cap how many turns a subagent runs, set maxTurns” |
| 18 | Dobre praktyki: wąskie, wyspecjalizowane subagenty; opisy, które jednoznacznie wskazują jednego subagenta; ograniczony dostęp do narzędzi; definicje projektowe w gicie; łączny budżet opisów 15 000 tokenów (ostrzeżenie przy starcie) | https://code.claude.com/docs/en/sub-agents | |
| 19 | Koszt: każdy subagent ma własny kontekst i liczy się do zużycia; deleguj gadatliwe operacje (testy, logi), żeby do głównej rozmowy wracało tylko podsumowanie; proste zadania na `model: haiku` | https://code.claude.com/docs/en/costs | „Delegate these to subagents so the verbose output stays in the subagent's context” |
| 20 | Samo przekazanie zadania subagentowi nie poprawia wyniku; pomaga świeży kontekst przy weryfikacji (reviewer) | https://code.claude.com/docs/en/best-practices | (z audytu planu, §2 pkt 6) |
| 21 | Orchestrator-worker: lider z subagentami zużywa ok. 15× więcej tokenów niż czat; opłaca się przy zadaniach o wysokiej wartości, dających się zrównoleglić; precyzyjne zlecenia dla subagentów | https://www.anthropic.com/engineering/multi-agent-research-system | (z audytu planu) |

## Czego dokumentacja NIE opisuje (w filmie mówimy wprost, że to nasza konwencja)

- Priorytety, zależności między podzadaniami, kolejki zadań i eskalacja: brak natywnego mechanizmu. Nasz orkiestrator robi to w zleceniu (brief) i w hookach; w docs są tylko narzędzia listy zadań (`TaskCreate`, zdarzenia hooków `TaskCreated`/`TaskCompleted`), których semantyki nie zweryfikowano.
- Klasyfikacja zadania (ryzyko, typ): nasza konwencja w CLAUDE.md orkiestratora i w briefie.
- „Bramka człowieka” jako nazwa: nasza; mechanizm pod spodem to `permissionDecision: "defer"` w hooku `PreToolUse` na narzędziu `Agent` plus `--resume`.
- „Dowód” w raporcie subagenta: nasza konwencja (zasada Evidence over Claims), egzekwowana hookiem `SubagentStop`.

## Niezweryfikowane (sprawdzić dowodem w evidence/ podczas implementacji)

- Czy `--agents <plik>` z definicjami w JSON działa w `-p` w zainstalowanej wersji (docs: tak, w trybie nieinteraktywnym).
- Czy narzędzie `Agent` w sesji `-p --permission-mode acceptEdits` wymaga wpisu w `allow` (brak w docs; dowód z `permission_denials`).
- Dokładny tekst odmowy, jaki model widzi w `-p`; wpis `AskUserQuestion` w tools-reference i jego dostępność w subagentach i w `-p` (nie używamy w filmie).
- Pełny wiersz `--agents` w cli-reference (potwierdzony tylko w headless).
- Czy `SubagentStop` z `decision: block` działa, gdy subagent uruchomiony jest z `-p` (dowód z transkryptu subagenta w `~/.claude/projects/.../subagents/agent-<id>.jsonl`).
