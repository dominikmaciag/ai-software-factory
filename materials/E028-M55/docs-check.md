# Docs-check E028 (M55) — Definition of Done Enforcement

Sprawdzone 24.12.2026 w oficjalnej dokumentacji. Strony: [hooks](https://code.claude.com/docs/en/hooks), [hooks-guide](https://code.claude.com/docs/en/hooks-guide), [headless](https://code.claude.com/docs/en/headless), [CLI reference](https://code.claude.com/docs/en/cli-reference), [Agent SDK: structured outputs](https://code.claude.com/docs/en/agent-sdk/structured-outputs), [Agent SDK: hooks](https://code.claude.com/docs/en/agent-sdk/hooks), [Agent SDK: TypeScript](https://code.claude.com/docs/en/agent-sdk/typescript), [Agent SDK: subagents](https://code.claude.com/docs/en/agent-sdk/subagents), [sub-agents](https://code.claude.com/docs/en/sub-agents), [env-vars](https://code.claude.com/docs/en/env-vars), [permissions](https://code.claude.com/docs/en/permissions), [structured outputs: schema rules](https://platform.claude.com/docs/en/build-with-claude/structured-outputs/schema-rules). Adresy `platform.claude.com/docs/en/agent-sdk/...` przekierowują (307) na `code.claude.com/docs/en/agent-sdk/...`.

Jak czytać ten plik. Strony czytało narzędzie, które długie strony częściowo streszcza. Oznaczenia: **[D]** treść odczytana z dosłownego tekstu strony, **[S]** treść znana tylko ze streszczenia (dotyczy końcówek stron `typescript`, `env-vars`, `permissions`, `sub-agents`). Do lektora idą wyłącznie punkty [D] i własne dowody z `evidence/`. Cytaty są celowo krótkie; przed zacytowaniem czegokolwiek w materiałach dla kursantów trzeba porównać brzmienie ze stroną w przeglądarce.

Wersja Claude Code na komputerze autora przy ostatnim pomiarze: 2.1.332 (ADR 0024). Kilka opisanych niżej pól ma w dokumentacji wyższą wersję minimalną (zaznaczone przy punkcie), więc przed produkcją trzeba odczytać `claude --version`.

## A. Hook `Stop`: koniec pracy głównego agenta

1. **[D] Kiedy działa.** Gdy główny agent skończył odpowiadać („has finished responding”). Nie działa, gdy pracę przerwał użytkownik (do tego służy zdarzenie `Interrupt`). Gdy tura kończy się błędem API, zamiast `Stop` uruchamia się `StopFailure`, którego wyjście i kod wyjścia są ignorowane, więc niczego nie zablokuje. — [hooks](https://code.claude.com/docs/en/hooks), sekcje „Stop” i „StopFailure”
2. **[D] Działa po każdej odpowiedzi, nie tylko na końcu zadania.** Poradnik: „`Stop` hooks fire whenever Claude finishes responding.” — [hooks-guide](https://code.claude.com/docs/en/hooks-guide), sekcja „Limitations”
3. **[D] Bez dopasowania.** `Stop` nie obsługuje pola `matcher` i uruchamia się przy każdym wystąpieniu. — [hooks](https://code.claude.com/docs/en/hooks), sekcja „Matcher patterns”
4. **[D] Wejście.** Pola wspólne (`session_id`, `prompt_id`, `transcript_path`, `cwd`, `scratchpad_dir`, `permission_mode`, `effort`, `model`, `context_window`, `hook_event_name`) oraz własne: `stop_hook_active`, `last_assistant_message`, `background_tasks`, `session_crons`. Pole `model` dla `Stop` jest opisane od wersji 2.1.345. — [hooks](https://code.claude.com/docs/en/hooks), sekcje „Common input fields” i „Stop input”
5. **[D] Jak zatrzymuje zakończenie.** Dwa sposoby: kod wyjścia 2 (tekst ze stderr trafia do Claude jako powód, dla którego ma pracować dalej) albo JSON `{"decision": "block", "reason": "..."}`. Bez pola `decision` agent kończy normalnie. Żeby tylko dopisać wskazówkę bez blokady, służy `hookSpecificOutput.additionalContext`. — [hooks](https://code.claude.com/docs/en/hooks), sekcja „Stop decision control”
6. **[D] `stop_hook_active`.** Ma wartość `true`, gdy Claude Code już kontynuuje pracę po wcześniejszej blokadzie haka `Stop`. Dokumentacja każe to pole sprawdzać, żeby nie blokować na warunku, który nigdy się nie spełni. — [hooks](https://code.claude.com/docs/en/hooks), sekcja „Stop input”; [hooks-guide](https://code.claude.com/docs/en/hooks-guide), sekcja „Stop hook hits the block cap”
7. **[D] Limit blokad.** Po ośmiu kontynuacjach z rzędu Claude Code pomija następną blokadę i kończy turę („overrides the next block and ends the turn”). Licznik zeruje wywołanie narzędzia. Limit zmienia zmienna `CLAUDE_CODE_STOP_HOOK_BLOCK_CAP`. — [hooks](https://code.claude.com/docs/en/hooks), sekcja „Stop input”. **[S]** Strona `env-vars` podaje dla tej zmiennej wartość domyślną 8 i `0` jako wyłączenie limitu.
8. **[D] `continue: false` wygrywa z blokadą.** Pole wspólne `continue: false` kończy turę po haku; dla `Stop` i `SubagentStop` ma pierwszeństwo przed kodem wyjścia 2. `stopReason` to komunikat dla użytkownika. — [hooks](https://code.claude.com/docs/en/hooks), sekcje „JSON output” i „Exit code 2”
9. **[D] Hak oparty na prompcie albo agencie.** `Stop` obsługuje typy `prompt` i `agent`. Odpowiedź modelu ma postać `{ "ok": true | false, "reason": "...", "impossible": true | false }`; przy `ok: false` powód wraca do Claude i tura trwa dalej, a przy dodatkowym `impossible: true` Claude Code pozwala zakończyć. Poradnik podaje przykład promptu „Check if all tasks are complete”. Limity czasu: 30 s dla `prompt`, 60 s dla `agent`. — [hooks](https://code.claude.com/docs/en/hooks), sekcje „Prompt-based hooks”, „Agent-based hooks”, „Timeouts”; [hooks-guide](https://code.claude.com/docs/en/hooks-guide), sekcja „Prompt-based hooks”

## B. Hook `SubagentStop`: koniec pracy roli

10. **[D] Kiedy działa i jak dopasowuje.** Gdy subagent skończył odpowiadać. `matcher` dopasowuje typ agenta (te same wartości co `SubagentStart`). — [hooks](https://code.claude.com/docs/en/hooks), sekcja „SubagentStop”
11. **[D] Wejście.** `stop_hook_active`, `agent_id`, `agent_type`, `agent_transcript_path`, `last_assistant_message` oraz `background_tasks` i `session_crons` (z sesji nadrzędnej). `transcript_path` to zapis sesji głównej, a `agent_transcript_path` zapis samego subagenta. — [hooks](https://code.claude.com/docs/en/hooks), sekcja „SubagentStop”
12. **[D] Blokada.** Tak samo jak w `Stop`: `decision: "block"` z `reason` albo kod wyjścia 2 („Prevents the subagent from stopping”). — [hooks](https://code.claude.com/docs/en/hooks), sekcje „SubagentStop” i „Exit code 2 behavior per event”
13. **[D] Hooki w karcie roli.** Hak `Stop` wpisany we frontmatter subagenta Claude Code zamienia na `SubagentStop`. Pole `hooks` w karcie jest ignorowane dla subagentów z pluginów. — [hooks](https://code.claude.com/docs/en/hooks), sekcja „Hooks in skills and agents”; [sub-agents](https://code.claude.com/docs/en/sub-agents), tabela „Frontmatter reference”
14. **[D] Co z raportu roli dociera do głównego agenta.** Do rodzica wraca tylko końcowa wiadomość subagenta, a rodzic może ją streścić we własnej odpowiedzi („may summarize it in its own response”). — [Agent SDK: subagents](https://code.claude.com/docs/en/agent-sdk/subagents), sekcje „Subagent reports” i „Benefits of using subagents”

## C. Inne zdarzenia, które kończą pracę (już używane w fabryce od E009)

15. **[D] `TaskCompleted`.** Uruchamia się, gdy zadanie z listy zadań jest oznaczane jako zakończone. Kod wyjścia 2 albo `decision: "block"` zostawia zadanie otwarte, a powód trafia do modelu. — [hooks](https://code.claude.com/docs/en/hooks), sekcja „TaskCompleted”
16. **[D] `TeammateIdle`.** Uruchamia się, gdy członek zespołu agentów ma przejść w bezczynność. Kod wyjścia 2 albo `decision: "block"` każe mu pracować dalej. — [hooks](https://code.claude.com/docs/en/hooks), sekcja „TeammateIdle”

## D. Kody wyjścia haków

17. **[D] Znaczenie kodów.** 0 to sukces (Claude Code stosuje pola JSON ze stdout). 2 to błąd blokujący w zdarzeniach, które mogą blokować; powodem jest stderr. Każdy inny kod to błąd nieblokujący, chyba że hak ma `"onFailure": "block"`. Dokumentacja ostrzega osobno, że kod 1 bez poprawnego JSON niczego nie blokuje. — [hooks](https://code.claude.com/docs/en/hooks), sekcja „Exit code output”
18. **[D] Tabela dla kodu 2.** `PreToolUse` blokuje wywołanie narzędzia, `UserPromptSubmit` blokuje prompt, `Stop` nie pozwala zakończyć i kontynuuje rozmowę, `SubagentStop` nie pozwala zakończyć subagentowi, `TaskCompleted` nie pozwala oznaczyć zadania jako zakończonego, `TeammateIdle` nie pozwala przejść w bezczynność, `SessionEnd` nie blokuje (stderr widzi tylko użytkownik). — [hooks](https://code.claude.com/docs/en/hooks), sekcja „Exit code 2 behavior per event”
19. **[D] Wyjątek przy brakującym skrypcie.** Dla `Stop`, `SubagentStop`, `TaskCompleted` i `TeammateIdle` kod 2 z pustym stdout i tekstem „No such file” albo „can't open” na stderr jest traktowany jako błąd nieblokujący. — [hooks](https://code.claude.com/docs/en/hooks), sekcja „Exit code output”
20. **[D] Czas i równoległość.** Domyślny limit czasu haka typu `command` to 600 s. Haki pasujące do jednego zdarzenia uruchamiają się równolegle. — [hooks](https://code.claude.com/docs/en/hooks), sekcje „Timeouts” i „Hook handler fields”

## E. Hooki w trybie `-p` i w Agent SDK

21. **[D] Tryb `-p` uruchamia haki projektu.** Bez `--bare` polecenie `claude -p` wykonuje haki z `.claude/settings.json` projektu także w folderze, któremu nikt jeszcze nie zaufał. — [headless](https://code.claude.com/docs/en/headless), sekcja „Start faster with bare mode”; to samo w [hooks](https://code.claude.com/docs/en/hooks), sekcja „Workspace trust”
22. **[D] `--bare` wyłącza haki.** Tryb minimalny pomija haki, skille, subagentów, serwery MCP, pamięć i `CLAUDE.md`; nie działają wtedy także haki przekazane przez `--settings`, haki z pluginów ani wywołania zwrotne Agent SDK. Dokumentacja zapowiada, że `--bare` stanie się domyślne dla `-p` w przyszłym wydaniu. — [headless](https://code.claude.com/docs/en/headless), sekcja „Start faster with bare mode”; [CLI reference](https://code.claude.com/docs/en/cli-reference)
23. **[D] Zdarzenia dostępne w SDK.** W TypeScript SDK dostępne są wszystkie zdarzenia z tabeli, w tym `Stop`, `SubagentStop`, `TaskCompleted`, `TeammateIdle`. W Python SDK są `Stop` i `SubagentStop`, a `TaskCompleted` i `TeammateIdle` nie. — [Agent SDK: hooks](https://code.claude.com/docs/en/agent-sdk/hooks), tabela „Available hooks”
24. **[D] Haki z plików ustawień w sesji SDK.** Działają, gdy włączone jest źródło ustawień, w którym leżą (`settingSources`); przykład ze strony: `settingSources: ["project"]`. Wywołania zwrotne SDK używają tego samego formatu JSON co haki poleceń. — [Agent SDK: hooks](https://code.claude.com/docs/en/agent-sdk/hooks)
25. **[S] Wejście wywołań zwrotnych.** Typ `StopHookInput` ma `stop_hook_active` i `last_assistant_message`; `SubagentStopHookInput` dodatkowo `agent_id`, `agent_type`, `agent_transcript_path`. Strona SDK nie opisuje wprost, jak wywołanie zwrotne `Stop` blokuje zakończenie; odsyła do opisu haków Claude Code. — [Agent SDK: hooks](https://code.claude.com/docs/en/agent-sdk/hooks), [Agent SDK: TypeScript](https://code.claude.com/docs/en/agent-sdk/typescript)

## F. `claude -p`: kod wyjścia i wynik

26. **[D] Kod wyjścia procesu.** Jedyne ogólne zdanie w dokumentacji: 0 przy sukcesie, kod niezerowy, gdy przebieg się nie powiódł („when the run fails”). Osobno opisane: błędna flaga (komunikat na stderr przed startem), SIGTERM (kod 143), wejście większe niż 10 MB (kod niezerowy), niepoprawny schemat w `--json-schema` (błąd przy starcie). — [headless](https://code.claude.com/docs/en/headless), sekcje „Basic usage”, „Stop a run with SIGTERM”, „Pipe data through Claude”
27. **[D] Czego dokumentacja NIE podaje.** Nie ma osobnych kodów wyjścia dla przekroczenia `--max-turns`, przekroczenia `--max-budget-usd`, wyniku niezgodnego ze schematem, odmowy uprawnień ani odroczonego wywołania narzędzia. Kod wyjścia mówi o przebiegu sesji, nie o tym, co agent ustalił. — [headless](https://code.claude.com/docs/en/headless), [CLI reference](https://code.claude.com/docs/en/cli-reference) (brak zapisu na obu stronach)
28. **[D] `is_error` przy `subtype: "success"`.** Gdy przebieg kończy błąd API, wynik JSON ma `is_error: true`, a `subtype` nadal `"success"`. — [headless](https://code.claude.com/docs/en/headless), sekcja „Get structured output”
29. **[D] `--json-schema`.** Tylko tryb `-p`; po zakończeniu pracy agenta wynik zgodny ze schematem trafia do pola `structured_output`. Gdy poprawnego wyniku nie ma (na przykład Claude odmówił), pola `structured_output` w odpowiedzi brakuje. Słowo kluczowe `format` jest przyjmowane jako adnotacja, bez sprawdzania. — [headless](https://code.claude.com/docs/en/headless), sekcja „Get structured output”; [CLI reference](https://code.claude.com/docs/en/cli-reference), tabela „CLI flags”
30. **[D] Limity.** `--max-turns` ogranicza liczbę tur (tylko `-p`, domyślnie bez limitu). `--max-budget-usd` zatrzymuje przebieg po osiągnięciu szacowanego kosztu; koszt może limit przekroczyć. — [CLI reference](https://code.claude.com/docs/en/cli-reference), tabela „CLI flags”
31. **[D] Pola wyniku `--output-format json` nazwane na stronie.** `result`, `session_id`, `is_error`, `subtype`, `total_cost_usd`, `usage`, `structured_output`; w strumieniu końcowy wynik ma też `permission_denials`. Od wersji 2.1.353 istnieje `earlier_results`. — [headless](https://code.claude.com/docs/en/headless)

## G. Agent SDK: structured output i schematy

32. **[D] Jak podać schemat i gdzie jest wynik.** TypeScript: `outputFormat: { type: "json_schema", schema }` w opcjach `query()`; Python: `output_format={"type": "json_schema", "schema": schema}`. Wynik zgodny ze schematem jest w polu `structured_output` wiadomości `result`. Agent może przed oddaniem wyniku używać narzędzi przez wiele tur. — [Agent SDK: structured outputs](https://code.claude.com/docs/en/agent-sdk/structured-outputs), sekcje „Quick start” i „Output format configuration”
33. **[D] Sam `subtype: "success"` nie wystarcza.** Wynik należy uznać za nieudany także wtedy, gdy `is_error` jest prawdą albo pola `structured_output` nie ma. Gdy agent mimo ponowień nie odda poprawnego wyniku, `subtype` to `error_max_structured_output_retries`; pojedyncze `query()` po takim wyniku zgłasza wyjątek. — [Agent SDK: structured outputs](https://code.claude.com/docs/en/agent-sdk/structured-outputs), sekcja „Error handling”
34. **[D] Co schemat potrafi.** Obsługiwane: typy podstawowe, `enum`, `const`, `required`, zagnieżdżone obiekty, definicje `$ref`. SDK waliduje według JSON Schema draft-07; schemat z nowszą wersją jest odrzucany. `format` nie jest egzekwowany. — [Agent SDK: structured outputs](https://code.claude.com/docs/en/agent-sdk/structured-outputs), sekcja „Output format configuration”
35. **[D] Ograniczenia schematów.** Nieobsługiwane między innymi: schematy rekurencyjne, `oneOf`, `not`, ograniczenia liczbowe (`minimum`, `maximum`), `minItems` większe niż 1, `additionalProperties` inne niż `false`; `minLength` i `maxLength` są przyjmowane, ale nie egzekwowane. — [structured outputs: schema rules](https://platform.claude.com/docs/en/build-with-claude/structured-outputs/schema-rules), sekcja „JSON Schema limitations”
36. **[D] Typy wyniku sesji.** `SDKResultMessage` ma podtypy `success`, `error_max_turns`, `error_during_execution`, `error_max_budget_usd`, `error_max_structured_output_retries`. Wynik udany ma między innymi `is_error`, `num_turns`, `total_cost_usd`, `modelUsage`, `permission_denials`, `structured_output` i `deferred_tool_use`; wynik błędu ma `errors` i nie ma `structured_output`. — [Agent SDK: TypeScript](https://code.claude.com/docs/en/agent-sdk/typescript), sekcja „SDKResultMessage”

## H. Uprawnienia i środowisko (do ochrony rejestru blokerów)

37. **[D] Kolejność reguł.** Reguły są sprawdzane w kolejności: odmowa, pytanie, zezwolenie; rozstrzyga pierwsze dopasowanie. — [permissions](https://code.claude.com/docs/en/permissions), sekcja „Manage permissions”
38. **[D] Wzorce Bash są kruche.** Dokumentacja ostrzega, że wzorce próbujące ograniczać argumenty polecenia łatwo obejść, i poleca do tego haki `PreToolUse` albo sandbox. Spacja przed końcową gwiazdką należy do reguły. — [permissions](https://code.claude.com/docs/en/permissions), sekcje „Bash” i „Wildcard patterns”
39. **[D] Zmienna `CLAUDECODE`.** Ma wartość `1` w procesach uruchamianych przez Claude Code: narzędzia Bash i PowerShell, polecenia haków, polecenia paska stanu, serwery MCP stdio. — [env-vars](https://code.claude.com/docs/en/env-vars), tabela zmiennych
40. **[S] Odmowa z wyższego poziomu.** Jeśli narzędzie jest zabronione na którymkolwiek poziomie ustawień, żaden inny poziom nie może go dopuścić. — [permissions](https://code.claude.com/docs/en/permissions), sekcja o pierwszeństwie ustawień. Fabryka korzysta z tej zasady od E015 (ADR 0014).

## Czego w dokumentacji nie ma

- Pojęcia „Definition of Done”, „bloker” ani żadnej wbudowanej listy warunków ukończenia zadania. Claude Code daje mechanizmy (haki końca pracy, wynik według schematu, kod wyjścia), a definicję trzeba napisać samemu.
- Kodu wyjścia `claude -p`, który odróżniałby „agent skończył i zrobił” od „agent skończył i napisał, że się nie dało”.
- Opisu, jak wywołanie zwrotne `Stop` w Agent SDK blokuje zakończenie (jest tylko odesłanie do opisu haków).
- Gwarancji, że blokada z haka `Stop` doprowadzi do wykonania pracy: po ośmiu blokadach z rzędu tura się kończy (punkt 7), a `continue: false` z innego haka kończy ją od razu (punkt 8).

## Wnioski dla odcinka

1. **Trzy głosy mówią dziś „skończone” i żaden nie jest definicją.** Rola w swoim raporcie (tekst), proces sesji kodem wyjścia 0 (punkt 26: to sukces przebiegu) i silnik workflow, gdy skończyła mu się lista stanów. Odcinek dodaje czwarty głos, który ma definicję: walidator.
2. **Hak `Stop` nie nadaje się na jedyne miejsce egzekwowania.** Uruchamia się po każdej odpowiedzi (punkt 2), nie uruchamia się po przerwaniu i po błędzie API (punkt 1), ma limit ośmiu blokad (punkt 7) i znika w trybie `--bare` (punkt 22). W fabryce robi tylko jedno: w sesji prowadzonej ręcznie nie pozwala zakończyć odpowiedzi bez podania prawdziwego stanu definicji. Blokuje jeden raz i sprawdza `stop_hook_active` (punkt 6).
3. **Hak `SubagentStop` jest właściwym miejscem na zapisanie blokady zgłoszonej przez rolę.** Dostaje pełną ostatnią wiadomość roli (punkt 11), zanim główny agent zdąży ją streścić (punkt 14). Musi leżeć w ustawieniach, nie w karcie roli, bo role fabryki pochodzą z pluginów (punkt 13).
4. **Schemat raportu gwarantuje, że pole istnieje, a nie że jest prawdziwe.** `required` jest obsługiwane (punkt 34), więc pole `zalozenia` w raporcie analizy może być obowiązkowe. Liczby elementów schemat nie wymusi (punkt 35), więc „zero założeń” musi ocenić kod.
5. **Raport stanu przyjmujemy tylko przy trzech warunkach naraz:** `subtype: "success"`, `is_error` fałszywe i obecne `structured_output` (punkty 28, 33). Silnik 0.24.2 sprawdza pierwszy i trzeci; drugi dopisujemy.
6. **Własny kod wyjścia.** Skoro `claude -p` nie mówi, czy zadanie jest ukończone (punkt 27), mówi to polecenie fabryki: `asf dod <zadanie>` kończy się kodem 0 tylko przy spełnionej definicji.
7. **Zamknięcie blokera to decyzja człowieka.** Polecenie odmawia, gdy widzi `CLAUDECODE=1` (punkt 39), a polityka fabryki ma na nie regułę odmowy (punkt 37). Reguła Bash jest tylko pierwszą linią (punkt 38), dlatego właściwą kontrolę robi samo polecenie.

## Do sprawdzenia przebiegiem przed produkcją (dokumentacja tego nie rozstrzyga)

| Nr | Co | Jak | Co zmienia w planie |
|---|---|---|---|
| P1 | Jak blokada haka `Stop` wygląda w prawdziwym oknie Claude Code (czy widz zobaczy powód) | sesja interaktywna przez launcher z hakiem `dod-przed-koncem`, jedno pytanie | jeśli powodu nie widać na ekranie, scena 8 pokazuje wpis haka w dzienniku audytu zamiast okna sesji |
| P2 | Kod wyjścia `claude -p`, gdy agent kończy raportem ze statusem `BLOKADA` | krótka sesja `-p` z promptem, którego nie da się wykonać, potem `$LASTEXITCODE` | zdanie w scenie 6 („kod 0 mimo blokady”) pada tylko, jeśli wynik to potwierdzi |
| P3 | Czy `last_assistant_message` w `SubagentStop` zawiera całą linię `BLOKADY:` roli z pluginu | wpis próbny haka `blokery-z-raportu` w `hooki.log` z prawdziwej delegacji | jeśli wiadomość jest obcinana, hak czyta `agent_transcript_path` |
| P4 | Czy `CLAUDECODE=1` jest widoczne w poleceniu Bash uruchomionym w sesji z Agent SDK (silnik usuwa tę zmienną ze środowiska sesji w `sdk/sesja.mjs`) | polecenie próbne wypisujące zmienną w sesji stanu | jeśli nie, polecenie rozpoznaje sesję po `ASF_RUNTIME` i `ASF_PROJECT` |
| P5 | Czy dwa haki `Stop` (świeżość z E027 i definicja z E028) blokujące w tej samej turze dają jeden czy dwa powody | sesja próbna z oboma hakami | jeśli powody się zlewają, łączymy je w jeden hak z dwoma sprawdzeniami |
| P6 | Wersja Claude Code (pole `model` w wejściu `Stop` od 2.1.345, `earlier_results` od 2.1.353) | `claude --version` | plan nie używa żadnego z tych pól; zapis tylko dla porządku |

## Słownik odcinka: skąd termin

| Termin na ekranie | Źródło | Uwaga |
|---|---|---|
| hook `Stop`, hook `SubagentStop` | docs | punkty 1–14 |
| structured output, schemat | docs | punkty 32–35 |
| kod wyjścia (`exit code`) | docs | punkty 17, 26 |
| Definition of Done, definicja ukończenia | kurs | termin branżowy, nie występuje w dokumentacji Claude; w odcinku bez powoływania się na źródło zewnętrzne |
| warunek, ocena | kurs | elementy pliku `dod/zadanie.json` i wynik walidatora |
| bloker, rejestr blokerów | kurs | nie mylić z `decision: "block"` z dokumentacji: tamto to decyzja haka, a bloker to otwarta sprawa zadania |
| decyzja człowieka | kurs | zamknięcie blokera z powodem |
