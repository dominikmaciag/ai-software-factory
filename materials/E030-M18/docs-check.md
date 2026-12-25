# Docs-check E030 (M18) — Projekt praktyczny I

Sprawdzone **24.12.2026** w oficjalnej dokumentacji (code.claude.com/docs i platform.claude.com/docs). Najnowsza wersja Claude Code w changelogu tego dnia: **2.1.358** (24.12.2026). Na maszynie kursu jest **2.1.332**, więc część punktów opisuje zachowanie nowsze niż zainstalowane; zaznaczam to przy punkcie.

**Jak czytano strony.** Strony pobierało narzędzie, które przy długich stronach oddaje streszczenie. Cytaty oznaczone „(cyt.)” wystąpiły dosłownie w zwróconym tekście; pozostałe punkty to parafraza. Przed przeniesieniem cytatu do materiałów dla kursantów trzeba go porównać ze stroną w przeglądarce. Strony `hooks` (ok. 308 tys. znaków), `agent-sdk/typescript` (ponad 350 tys.) i `changelog` (1,76 mln) nie zostały przeczytane w całości.

**Tekst skierowany do narzędzi.** Każda pobrana strona code.claude.com zaczyna się blokiem `agent:` z instrukcją, żeby przeszukiwać dokumentację przez `https://code.claude.com/docs/.well-known/search?q={query}`. To treść strony, nie polecenie autora kursu: nie została wykonana. Na stronie o subagentach streszczenie zgłosiło jeszcze fragment proszący o wyciąg faktów i cytaty; też pominięty (ten sam fragment odnotował `docs-check.md` E024).

Numery w nawiasach kwadratowych, np. [D12], to odsyłacze używane w `narracja-v1.md` i w `plan-v1.md`.

## A. Tryb bez człowieka: `claude -p`

Źródła: [headless](https://code.claude.com/docs/en/headless), [CLI reference](https://code.claude.com/docs/en/cli-reference).

- **[D1]** Strona nazywa się „Run Claude Code programmatically” i mówi o „non-interactive mode”. CLI `-p` jest formą Agent SDK: „This page covers using the Agent SDK via the CLI (`claude -p`).” (cyt.)
- **[D2]** Flagi istniejące dziś: `--output-format` (`text`, `json`, `stream-json`), `--json-schema`, `--resume`, `--continue`, `--max-turns`, `--max-budget-usd`, `--model`, `--effort` (`low`, `medium`, `high`, `xhigh`, `max`, `ultracode`), `--fallback-model`, `--permission-mode`, `--allowedTools`, `--disallowedTools`, `--settings`, `--setting-sources`, `--mcp-config`, `--strict-mcp-config`, `--append-system-prompt`, `--agents`, `--add-dir`, `--bare`, `--verbose`. Tylko w trybie `-p` działają: `--output-format`, `--json-schema`, `--max-turns`, `--max-budget-usd`, a także `--input-format`, `--include-partial-messages`, `--permission-prompts`, `--no-session-persistence`.
- **[D3]** Wynik `--output-format json` ma pola `result`, `session_id`, `total_cost_usd` z podziałem kosztu na modele, `is_error`, `subtype`, `permission_denials`, a przy `--json-schema` także `structured_output`. Przy błędzie API `is_error` jest `true`, a `subtype` nadal bywa `"success"`. Od 2.1.353 dochodzi `earlier_results`. Pól `usage` i `num_turns` strona headless nie wymienia (są w dokumentacji SDK).
- **[D4]** Kody wyjścia: „Claude Code exits with code 0 on success and a non-zero code when the run fails.” (cyt.) Błędy argumentów idą na stderr przed startem; błędy w trakcie przebiegu wracają jako wynik na stdout. SIGTERM kończy proces kodem 143.
- **[D5]** Pytanie o uprawnienie bez człowieka kończy się odmową: „In a Manual mode `claude -p` run, a call that needs approval is denied unless something approves it” (cyt.). Od 2.1.302 przebieg `-p` bez ustawionego trybu startuje w trybie Manual. `--permission-prompts none` odmawia wszystkiego, co wymagałoby pytania, i mówi modelowi, żeby nie ponawiał.
- **[D6]** `--bare` pomija wykrywanie hooków, skilli, serwerów MCP i `CLAUDE.md`; strona zapowiada, że „will become the default for `-p` in a future release” (cyt.). Skille z katalogu podanego przez `--add-dir` ładują się mimo `--bare`.
- **[D7]** Praca w tle w `-p` ma limit czekania, domyślnie 10 minut (`CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS`); po nim praca w tle przepada.

## B. Claude Agent SDK

Źródła: [overview](https://code.claude.com/docs/en/agent-sdk/overview), [TypeScript](https://code.claude.com/docs/en/agent-sdk/typescript), [structured outputs](https://code.claude.com/docs/en/agent-sdk/structured-outputs), [sessions](https://code.claude.com/docs/en/agent-sdk/sessions), [hooks](https://code.claude.com/docs/en/agent-sdk/hooks), [subagents](https://code.claude.com/docs/en/agent-sdk/subagents), [cost tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking), [migration guide](https://code.claude.com/docs/en/agent-sdk/migration-guide).

- **[D8]** Pakiet TypeScript to `@anthropic-ai/claude-agent-sdk`; w Pythonie import `claude_agent_sdk`. Eksperymentalny interfejs sesji V2 (`createSession()`) został usunięty w TypeScript Agent SDK 0.3.142.
- **[D9]** Opcje `query()` istniejące dziś: `model`, `effort`, `fallbackModel`, `maxBudgetUsd`, `maxTurns`, `allowedTools`, `disallowedTools`, `permissionMode`, `canUseTool`, `settingSources`, `hooks`, `agents`, `mcpServers`, `outputFormat`, `resume`, `forkSession`, `cwd`, `env`, `abortController`, `plugins`, `systemPrompt`. `canUseTool` jest wołane tylko wtedy, gdy przepływ uprawnień doszedłby do pytania. W TypeScript `env` zastępuje środowisko podprocesu, zamiast je uzupełniać.
- **[D10]** Pominięcie `settingSources` ładuje ustawienia użytkownika, projektu i lokalne, tak jak CLI: „Omitting settingSources on query() loads user, project, and local filesystem settings, matching the CLI.” (cyt.) Izolację daje `settingSources: []`. Domyślnie SDK nie używa system promptu Claude Code: „The SDK no longer uses Claude Code's system prompt by default.” (cyt.)
- **[D11]** Wynik według schematu: żądanie przez `outputFormat: { type: 'json_schema', schema }`; wynik w polu `structured_output` wiadomości `result`; gdy poprawnego wyniku nie ma po kilku próbach, `subtype` to `error_max_structured_output_retries`. Schemat jest walidowany w wersji draft-07; błędny schemat kończy przebieg na starcie.
- **[D12]** Wartości `subtype` wiadomości `result`: `success`, `error_max_turns`, `error_during_execution`, `error_max_budget_usd`, `error_max_structured_output_retries`. `session_id` jest w każdym wyniku, także przy błędzie.
- **[D13]** Koszty: „The `total_cost_usd` and `costUSD` fields are client-side estimates, not authoritative billing data.” (cyt.) `modelUsage` podaje wartości na każdy model razem z subagentami; `usage` obejmuje tylko główną pętlę agenta. `maxBudgetUsd` nie jest limitem co do centa: „Spend can pass the cap, so leave headroom” (cyt.).
- **[D14]** Sesje: wznowienie przez `resume: sessionId`; pliki sesji w `~/.claude/projects/<zakodowany-cwd>/*.jsonl`; wznowienie po identyfikatorze nie wymaga tego samego katalogu („Claude Code searches beyond the current project directory to find the ID”, cyt.). `forkSession: true` daje nowy identyfikator.
- **[D15]** Hooki w SDK działają razem z hookami z plików ustawień: „This includes callback hooks you pass in `options.hooks` and shell command hooks from settings files” (cyt.). Odmowa w `PreToolUse`: `hookSpecificOutput` z `permissionDecision: "deny"` i `permissionDecisionReason`.
- **[D16]** Subagenci w SDK: opcja `agents` z polami `description`, `prompt`, `tools`, `disallowedTools`, `model`, `skills`, `memory`, `mcpServers`, `initialPrompt`, `maxTurns`, `autoCompactWindow`, `background`, `omitClaudeMd`, `effort`, `permissionMode`. W wywołaniu narzędzie nazywa się `Agent`; w liście narzędzi z wiadomości `system:init` figuruje jako `Task`.

## C. Subagenci

Źródła: [sub-agents](https://code.claude.com/docs/en/sub-agents), [plugins reference](https://code.claude.com/docs/en/plugins-reference), [model-config](https://code.claude.com/docs/en/model-config).

- **[D17]** Pierwszeństwo definicji przy tej samej nazwie: ustawienia zarządzane, flaga `--agents`, `.claude/agents/` projektu, `~/.claude/agents/` użytkownika, katalog `agents/` pluginu (najniżej).
- **[D18]** Pola frontmattera: wymagane `name` i `description`; pozostałe `tools`, `disallowedTools`, `model`, `permissionMode`, `maxTurns`, `effort`, `background`, `isolation` (np. `worktree`), `skills`, `mcpServers`, `hooks`, `memory`, `autoCompactWindow`. Nieznane pola są ignorowane bez błędu: „Claude Code ignores unrecognized fields without reporting an error.” (cyt.)
- **[D19]** Zwykły subagent ma własne okno kontekstu i zaczyna bez historii rozmowy: dostaje system prompt, wiadomość delegującą, pliki `CLAUDE.md` i migawkę stanu Gita. Rozgałęzienie sesji (fork) dziedziczy całą historię.
- **[D20]** Subagenci mogą uruchamiać subagentów, domyślnie do trzech poziomów (`CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH`). Domyślny limit równoległych subagentów to 64, a 32 przy małej pamięci (`CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS`; podniesiony z 20 w wersji 2.1.349).
- **[D21]** Subagent z pluginu ma nazwę z przestrzenią nazw pluginu: „an agent `reviewer` in plugin `deploy-tools` appears as `deploy-tools:reviewer`” (cyt., plugins reference). Subagenci z pluginów ignorują pola `hooks`, `mcpServers` i `permissionMode` „for security reasons” (cyt.).
- **[D22]** Pole `model` subagenta przyjmuje aliasy, pełne identyfikatory i `inherit`; ma pierwszeństwo przed `CLAUDE_CODE_SUBAGENT_MODEL`.

## D. Hooki

Źródła: [hooks](https://code.claude.com/docs/en/hooks), [hooks guide](https://code.claude.com/docs/en/hooks-guide), [changelog](https://code.claude.com/docs/en/changelog).

- **[D23]** Dokumentacja wymienia dziś 35 zdarzeń (w listopadowym audycie było 34): SessionStart, Setup, UserPromptSubmit, UserPromptExpansion, PreSkillShellCommand, PreToolUse, PermissionRequest, PermissionDenied, PostToolUse, PostToolUseFailure, PostToolBatch, Notification, MessageDisplay, SubagentStart, SubagentStop, TaskCreated, TaskCompleted, Stop, StopFailure, Interrupt, TeammateIdle, InstructionsLoaded, ConfigChange, CwdChanged, DirectoryAdded, FileChanged, WorktreeCreate, WorktreeRemove, PreCompact, PostCompact, PreModelSwitch, PostModelSwitch, Elicitation, ElicitationResult, SessionEnd.
- **[D24]** Kod wyjścia 2 blokuje między innymi w zdarzeniach PreToolUse, UserPromptSubmit, Stop, SubagentStop, TaskCreated, TaskCompleted, TeammateIdle, ConfigChange, PreCompact. Zasada: „Choose one approach per hook: either use exit codes alone for signaling, or exit 0 and print JSON” (cyt.).
- **[D25]** `PreToolUse` przyjmuje `permissionDecision`: `allow`, `deny`, `ask`, `defer`. Przy kilku hookach wygrywa `deny`, potem `defer`, potem `ask`, potem `allow`. Reguły deny i ask z ustawień są sprawdzane niezależnie od decyzji hooka.
- **[D26]** `defer` działa w trybie `-p`: tura kończy się z `stop_reason: "tool_deferred"`, a po decyzji przebieg wznawia się przez `claude -p --resume <session-id>`; hook uruchamia się wtedy ponownie. W sesji interaktywnej wywołanie idzie zwykłym przepływem uprawnień.
- **[D27]** `Stop` i `SubagentStop`: `decision: "block"` z polem `reason` nie pozwala zakończyć pracy, a powód trafia do agenta albo subagenta. Pole `stop_hook_active` jest `true`, gdy Claude Code już kontynuuje z powodu takiego hooka. Po ośmiu kolejnych kontynuacjach Claude Code nadpisuje blokadę i kończy turę.
- **[D28]** Wspólne pola wejścia hooka: `session_id`, `transcript_path`, `cwd`, `permission_mode`, `effort`, `model`, `hook_event_name`, a w subagencie także `agent_id` i `agent_type`. `effort.level` to poziom, który naprawdę pracował; ten sam jest w `$CLAUDE_EFFORT`.
- **[D29]** Typy hooków: `command`, `http`, `mcp_tool`, `prompt`, `agent` (`agent` eksperymentalny; strona zaleca `command` w produkcji). Miejsca definicji: pliki ustawień użytkownika, projektu i lokalne, polityka zarządzana, `hooks/hooks.json` w pluginie, frontmatter skilla i subagenta.
- **[D30]** Changelog 2.1.354: cofnięto zmianę z 2.1.353, która pozwalała `SubagentStop` blokować wynik według schematu; zalecany jest hook `PreToolUse` na narzędziu `StructuredOutput`. Dotyczy wersji nowszych niż zainstalowana.

## E. Uprawnienia

Źródła: [permissions](https://code.claude.com/docs/en/permissions), [permission modes](https://code.claude.com/docs/en/permission-modes), [settings](https://code.claude.com/docs/en/settings).

- **[D31]** Kolejność reguł: „Rules are evaluated in order: deny, then ask, then allow. The first match in that order determines the outcome, and rule specificity doesn't change the order.” (cyt.) „An allow rule can't carve an exception out of a deny rule.” (cyt.)
- **[D32]** Tryby: `default` (alias `manual`), `acceptEdits`, `plan`, `auto`, `dontAsk`, `bypassPermissions`. `dontAsk` „auto-denies every tool call that would otherwise prompt you” (cyt.) i to jego dokumentacja pokazuje w przykładach dla CI. `auto` to klasyfikator bezpieczeństwa: „Auto mode reduces permission prompts but does not guarantee safety.” (cyt.) Od 2.1.283 `auto` jest trybem startowym sesji interaktywnej.
- **[D33]** Pierwszeństwo ustawień: zarządzane, wiersz poleceń (`--settings`), lokalne projektu, wspólne projektu, użytkownika. Listy reguł (`permissions.allow` i podobne) są łączone między poziomami, a nie nadpisywane. `permissions.defaultMode` o wartości `auto` albo `bypassPermissions` nie działa z plików projektu.
- **[D34]** Składnia reguł: `Bash(npm run test *)`, `Read(./.env)`, `Agent(nazwa)` („Use `Agent(AgentName)` deny rules to control which subagents Claude can use”, cyt.), `mcp__<serwer>__*` i `mcp__<serwer>__<narzędzie>`. Ostrzeżenie: „Bash permission patterns that try to constrain command arguments are fragile.” (cyt.)
- **[D35]** Katalog dodany przez `--add-dir`: ładują się skille; z ustawień tylko klucze `enabledPlugins` i `extraKnownMarketplaces`; `CLAUDE.md` tylko przy `CLAUDE_CODE_ADDITIONAL_DIRECTORIES_CLAUDE_MD=1`.

## F. Wysiłek i modele

Źródła: [model-config](https://code.claude.com/docs/en/model-config), [effort](https://platform.claude.com/docs/en/build-with-claude/effort), [models overview](https://platform.claude.com/docs/en/about-claude/models/overview).

- **[D36]** Poziomy wysiłku: `low`, `medium`, `high`, `xhigh`, `max`. Poziom `xhigh` mają modele Fable, Opus 4.7 i nowsze, Sonnet 5 i nowsze, Haiku 5.5; Opus 4.6 i Sonnet 4.6 go nie mają („They don't support xhigh.”, cyt.).
- **[D37]** Poziom nieobsługiwany przez model: Claude Code używa najwyższego obsługiwanego poziomu nie wyższego od żądanego (przykład z dokumentacji: `xhigh` działa jako `high` na Opus 4.6). Dokumentacja nie opisuje przy tym ostrzeżenia.
- **[D38]** Kolejność źródeł poziomu, pierwsze wygrywa: zmienna `CLAUDE_CODE_EFFORT_LEVEL`, wybór w sesji (`/effort`, okno `/model`), flaga `--effort`, ustawienia (`modelSettings`, `effortLevel`), domyślny poziom modelu. Domyślne w Claude Code: `medium` dla Fable 5.2, Opus 5.5 i nowszych, Sonnet 5.5 i nowszych oraz Haiku 5.5; `xhigh` dla Opus 4.7; `high` dla pozostałych.
- **[D39]** Aliasy dziś: `opus` i `best` wskazują Opus 5.6, `sonnet` Sonnet 5.6 (oba od 2.1.354), `haiku` Haiku 5.5, `fable` Fable 5.2, `opusplan` to Opus w planowaniu i Sonnet w wykonaniu. Pełne identyfikatory: `claude-opus-5-6`, `claude-sonnet-5-6`, `claude-haiku-5-5`, `claude-fable-5-2`. Na zainstalowanej wersji 2.1.332 alias `opus` wskazuje `claude-opus-5-5` (dowód: `docs-check.md` E024).
- **[D40]** `--fallback-model` i `fallbackModel`: do trzech modeli; włącza się, gdy model główny jest przeciążony, niedostępny, zwraca nienaprawialny błąd serwera albo konto nie ma do niego dostępu; nie włącza się przy limitach zapytań, błędach transportu i uwierzytelnienia. „Claude Code uses the fallback model for the current turn only” (cyt.).
- **[D41]** `maxEffortLevel` ogranicza poziom z dowolnego pliku ustawień (wygrywa niższy limit, od 2.1.267); `availableModels` w ustawieniach zarządzanych ogranicza listę modeli także dla subagentów.

## G. Mechanizmy natywne o podobnym celu

Źródła: [code review](https://code.claude.com/docs/en/code-review), [code review local](https://code.claude.com/docs/en/code-review-local), [workflows](https://code.claude.com/docs/en/workflows), [agent teams](https://code.claude.com/docs/en/agent-teams), [checkpointing](https://code.claude.com/docs/en/checkpointing), [worktrees](https://code.claude.com/docs/en/worktrees), [best practices](https://code.claude.com/docs/en/best-practices), [costs](https://code.claude.com/docs/en/costs).

- **[D42]** `/code-review` działa lokalnie w sesji (alias `/review`), z poziomami `low`, `medium`, `high`, `xhigh`, `max`; `ultra` uruchamia przegląd wieloagentowy w chmurze. Jest też `/security-review`. Usługa Code Review dla GitHuba (plany Team i Enterprise) używa kilku agentów i kroku weryfikacji; sama nie zatwierdza ani nie blokuje zmian.
- **[D43]** Dynamic workflows: „A dynamic workflow is a JavaScript script that orchestrates many subagents at once.” (cyt.) Bez wejścia użytkownika w trakcie biegu, bez dostępu skryptu do plików i powłoki, domyślnie do 16 równoległych agentów i do 1000 wywołań agenta na bieg.
- **[D44]** Agent Teams: „Agent teams are experimental and disabled by default.” (cyt.) W trybie `-p` i w Agent SDK członkowie zespołu nie są tworzeni.
- **[D45]** Checkpointing (`/rewind`) cofa zmiany zrobione narzędziami edycji. „A file that only Bash commands changed isn't tracked and stays as it is.” (cyt.) Nie cofa edycji subagentów ani zmian zewnętrznych.
- **[D46]** Worktree: `claude --worktree <nazwa>` tworzy `.claude/worktrees/<nazwa>/`; subagent z `isolation: worktree` dostaje tymczasowe drzewo robocze.
- **[D47]** Dobre praktyki: „When Claude can verify its own work, it catches issues before you need to request fixes.” (cyt.) Zalecany jest reviewer, który nie widział powstawania kodu: „Getting a reviewer that hasn't seen how the code was written.” (cyt.) `/goal` ustawia warunek, który osobny model sprawdza po każdej turze.
- **[D48]** Koszty: zapytania subagentów liczą się do zużycia konta („The subagent's own requests still draw on your usage.”, cyt.). `/cost` jest aliasem `/usage`.

## Czego w dokumentacji nie znaleziono

- Czy subagent dziedziczy poziom wysiłku sesji i jaka jest domyślna wartość pola `model` subagenta. (Dowód własny z E023: wysiłek sesji nie przeszedł na wykonawcę z własnym modelem w karcie.)
- Zdania, że hooki nie są jedyną granicą bezpieczeństwa. Najbliższe dotyczy tylko filtra `if`: „use the permission system rather than a hook to enforce an allow or deny” (cyt.).
- Składni `Agent(plugin:agent)` w regułach uprawnień dla subagentów z pluginu.
- Pola z faktycznym poziomem wysiłku w wyniku `-p` i w wiadomości `result` SDK (bez zmian względem E024: jedynym źródłem jest wejście hooka).
- Natywnego mechanizmu, który unieważnia review po zmianie kodu, oraz natywnej walidacji dowodów albo definicji ukończenia liczonej programem (`/goal` ocenia model).
- Nazwy pakietu Agent SDK do instalacji przez pip (jest tylko nazwa importu).
- Osobnej strony „What's new” dla Agent SDK; przewodnik migracji kończy się na wersji 0.1.0.

## Rozbieżności i miejsca niepewne

1. Domyślny wysiłek: strona Claude Code podaje `medium` dla Sonnet 5.5 i nowszych oraz Fable 5.2, strona API podaje `high`. Dla sesji Claude Code obowiązuje strona Claude Code (tak przyjęto w E023 i E024).
2. Nazwa narzędzia delegowania: `Agent` w wywołaniu i w regułach uprawnień, `Task` w liście narzędzi z `system:init` [D16]. Kod, który filtruje po nazwie, musi znać obie.
3. `SubagentStop` a wynik według schematu [D30]: zachowanie zmieniło się w 2.1.353 i wróciło w 2.1.354. Nasze hooki `samokontrola` i `kontrakt-wyjscia` działają na `SubagentStop`; po aktualizacji Claude Code trzeba je sprawdzić przebiegiem.
4. Długość strony `permissions` różniła się między dwoma odczytami tego samego dnia (130 654 i 98 977 znaków); punkt [D31] pochodzi z trzeciego odczytu wersji markdown.
5. Strona modeli oznacza Opus 4.5 jako wycofywany z datą 2026-11-23, która już minęła; nie dotyczy modeli używanych w kursie.

## Co z tego wynika dla odcinka

- Narracja nie tłumaczy żadnego z tych mechanizmów od nowa. Każde zdanie lektora o zachowaniu Claude Code jest krótkim przypomnieniem i ma odsyłacz [D…] albo dowód z `evidence/`.
- Hasła na ekranie z dokumentacji: „subagent”, „hook”, „effort”, „xhigh”, „structured output”, „permission mode”. Nazwy z kursu: „bramka człowieka”, „self-review”, „bramki jakości”, „niezależne review”, „master review”, „rekord dowodu”, „pętla poprawek”, „odcisk akceptacji”, „definicja ukończenia”, „spójność”, „odbiór”, „raport odbioru”, „pionowy przekrój”.
- Sesje w przebiegu uruchamia program przez Agent SDK [D1, D9]; brak człowieka przy sesji oznacza odmowę wszystkiego, co wymagałoby pytania [D5], dlatego zgoda człowieka jest osobnym, jawnym krokiem [D26].
- Koszt podawany w filmie jest szacunkiem po stronie klienta i tak ma być nazwany [D13].
- Wymagany `xhigh` w master review jest mierzony z wejścia hooka, bo wynik sesji tego nie podaje [D28, D37].

## Do sprawdzenia przebiegiem przed narracją

1. Czy role profilu `angular` wywoływane przez silnik dostają nazwę `asf-profil-angular:<rola>` [D21] i czy kontrakty oraz hooki `samokontrola` i `handoff` rozpoznają je tak samo jak role Javy.
2. Czy test Karma w ChromeHeadless uruchamiany z sesji roli mieści się w uprawnieniach profilu bez pytania [D5, D31] i w limicie czasu stanu.
3. Czy po ewentualnej aktualizacji Claude Code alias `opus` zmienia model [D39] i czy para `opus/xhigh` nadal przechodzi `asf modele --sprawdz`.
4. Czy na wersji Claude Code użytej w przebiegu `SubagentStop` nadal zawraca raport roli bez sekcji self-review [D27, D30].
5. Ile kosztuje i trwa jeden pełny przebieg zadania klasy wysokiej z master review (`modelUsage` wszystkich sesji [D13]).

## Lista do audytu bramki poziomu 2

Zasada 0a planu kursu wymaga przy bramce poziomu audytu całego planu względem dokumentacji (`course/audyt-dokumentacji-<rok>-<miesiąc>.md`). Poprzedni i jedyny audyt ma datę 26.11.2026 i opisuje Claude Code 2.1.332; przy bramce poziomu 1 (E016, 3.12.2026) osobny plik nie powstał. Audyt przy E030 powinien objąć:

**1. Zmiany w dokumentacji od 26.11.2026 (2.1.332 → wersja z dnia audytu), które dotykają kodu poziomu 2**

- Aliasy modeli: `opus` → Opus 5.6, `sonnet` → Sonnet 5.6 [D39]. Skutki dla `routing/modele.json`, sprawdzonych par i kosztów; decyzja, czy tabela ma używać aliasów, czy pełnych identyfikatorów.
- `SubagentStop` i wynik według schematu [D30]; narzędzie `StructuredOutput` jako punkt zaczepienia hooka.
- Liczba zdarzeń hooków 34 → 35 i nowe zdarzenia (`PreModelSwitch`, `PostModelSwitch`, `PostToolBatch`, `MessageDisplay`, `Interrupt`) [D23]: czy `PreModelSwitch` nadaje się do pilnowania zakazu cichej zmiany modelu z E023.
- `defer` w `PreToolUse` [D25, D26] kontra nasza bramka człowieka: czy opis w E005, E017 i E018 jest nadal zgodny (wznowienie, 30 dni trzymania sesji).
- Zapowiedź `--bare` jako domyślnego w `-p` [D6]: launcher i wykonawca polegają na hookach i paczkach, więc nie mogą działać w `--bare`.
- Tryb startowy: `auto` w sesji interaktywnej, Manual w `-p` [D5, D32]; `permissions.defaultMode` z plików projektu [D33].
- Limit równoległych subagentów 20 → 64 [D20] i zagnieżdżanie do trzech poziomów.
- Usunięcie interfejsu V2 w Agent SDK [D8], domyślne `settingSources` [D10], pole `earlier_results` [D3], `is_error: true` przy `subtype: "success"` [D3].
- `maxEffortLevel` z dowolnego pliku ustawień [D41] jako czwarta droga cichego obniżenia wysiłku (E024).

**2. Mechanizmy natywne kontra to, co zbudował poziom 2** (dla każdego: co natywne robi, czego nie robi, czy własna implementacja jest nadal uzasadniona)

| Odcinek | Własny mechanizm | Natywny odpowiednik do porównania |
|---|---|---|
| E017 | wykonawca na Agent SDK | `claude -p` z `--json-schema` [D2, D11] |
| E018 | silnik workflow z checkpointami | dynamic workflows [D43], checkpointing [D45] |
| E019 | bramki jako kod | hook `Stop` z kodem 2, `TaskCompleted` [D24, D27] |
| E020 | self-review wymuszane hookiem | `SubagentStop` z `decision: "block"` [D27, D30] |
| E021 | trzy ślepe sesje i walidacja uwag | `/code-review` z poziomami, `ultra`, krok weryfikacji w Code Review [D42] |
| E022 | spójność między repozytoriami | brak odpowiednika w przeczytanych stronach; potwierdzić |
| E023 | routing modeli i wysiłku | `availableModels`, `maxEffortLevel`, `fallbackModel`, pole `effort` subagenta [D18, D40, D41] |
| E024 | master review na `xhigh` | `/code-review xhigh`, `effort.level` w hooku [D28, D42] |
| E025 | rekordy dowodów | brak odpowiednika; `PostToolUse` i `PostToolUseFailure` jako źródło powiązania |
| E026 | pętla poprawek | `/goal` [D47], limit ośmiu kontynuacji hooka `Stop` [D27] |
| E027 | świeżość akceptacji | brak odpowiednika; `FileChanged` i `PostToolUse` jako sygnał |
| E028 | definicja ukończenia | `/goal`, `TaskCompleted` |
| E029 | test odporności | `claude plugin eval` (sprawdzić dostępność w zainstalowanej wersji) |
| E030 | odbiór przez dwa repozytoria | `--add-dir` [D35], worktree [D46] |

**3. Gotowe odcinki E017–E029: zdania lektora i hasła na ekranie**

- Każde twierdzenie o Claude Code z `docs-check.md` tych odcinków porównane z dokumentacją z dnia audytu; lista zdań nieaktualnych z propozycją erraty w materiałach (wzór: errata E003).
- Hasła słownika ze znacznikiem `docs` w `course/concepts.yaml` dla E017–E030: czy termin nadal istnieje pod tą nazwą.
- Numery wersji i identyfikatory modeli widoczne na nagraniach (alias `opus` jako Opus 5.5) a stan dokumentacji: dopisek w materiałach, bez ponownych nagrań.

**4. Plan kursu, sekcje 5–7, 13, 14 i wiersze E017–E030**

- Sekcja 13: tabela modeli (Opus, Sonnet, Haiku; brak rodziny Fable), `allow_effort_downgrade`, kolejność kontroli (review przed bramkami w planie, bramki przed review w kodzie).
- Sekcja 14: lista stanów workflow a stany silnika po E029.
- Sekcja 7: strażnicy „Effort”, „Review Freshness”, „Completion”, „Evidence” a to, co powstało.
- Proponowany tag `v0.2.0` a faktyczne wydanie.
- Propozycje zmian planu zapisane jako lista; plan pozostaje nadrzędny, numeracja modułów bez zmian.

**5. Wejście w poziom 3 (E031–E049)**

- Stan dokumentacji MCP (transporty, zakresy, autoryzacja, skille z serwerów MCP), integracji GitLab CI/CD, channels i routines w dniu audytu, żeby plan E031 nie startował od stanu z listopada.
- Czy konektor Atlassian i testowe instancje Jira i GitLab są dostępne (zasada autora: prawdziwe instancje, prośba o dostępy przed odcinkiem).

**6. Dobre praktyki**

- Zalecenia ze strony best practices o weryfikacji, reviewerze ze świeżym kontekstem, przebiegach nienadzorowanych i koszcie pracy wieloagentowej [D47, D48] zestawione z tym, co poziom 2 faktycznie egzekwuje, i z rachunkiem pełnego przebiegu z E030.

Wynik audytu, który zmienia kod albo narrację E030, wchodzi przed nagraniami. Reszta trafia do raportu dla autora jako decyzje podjęte i decyzje otwarte.
