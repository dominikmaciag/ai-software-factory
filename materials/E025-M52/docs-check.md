# Docs-check E025 (M52) — Evidence-Based Validation

Sprawdzone 24.12.2026 w oficjalnej dokumentacji. Źródła: [headless](https://code.claude.com/docs/en/headless), [CLI reference](https://code.claude.com/docs/en/cli-reference), [hooks](https://code.claude.com/docs/en/hooks), [Agent SDK: structured outputs](https://code.claude.com/docs/en/agent-sdk/structured-outputs), [Agent SDK TypeScript](https://code.claude.com/docs/en/agent-sdk/typescript), [best practices](https://code.claude.com/docs/en/best-practices), [sub-agents](https://code.claude.com/docs/en/sub-agents), [checkpointing](https://code.claude.com/docs/en/checkpointing), [GitHub Actions](https://code.claude.com/docs/en/github-actions), [GitLab CI/CD](https://code.claude.com/docs/en/gitlab-ci-cd). Wszystkie adresy odpowiedziały bez przekierowania.

Jak czytać ten plik: strony czytało narzędzie, które długie strony częściowo streszcza. Punkty oznaczone **(dosł.)** pochodzą z dosłownego tekstu strony, punkty **(streszcz.)** ze streszczenia i przed zacytowaniem w materiałach dla kursantów trzeba je porównać ze stroną w przeglądarce. W wynikach narzędzia pojawiał się też tekst spoza stron (instrukcje serwerów MCP); został pominięty.

## Co mówi dokumentacja

### A. `claude -p`: format wyniku i kod wyjścia

1. **Formaty wyjścia (dosł., headless):** `--output-format text` (domyślny), `json` („structured JSON with result, session ID, and metadata”), `stream-json` (zdarzenia w osobnych liniach).
2. **Pola wyniku `json` nazwane na stronie (dosł., headless):** `result`, `session_id`, `total_cost_usd` z podziałem na modele (szacunek po stronie klienta), `is_error`, `subtype`, `structured_output`, `usage`; w strumieniu wynik końcowy ma też `permission_denials`. Od wersji 2.1.353 istnieje `earlier_results`. Pól `num_turns` i `duration_ms` strona headless nie wymienia (są w typie SDK, punkt 16).
3. **`is_error` przy `subtype: "success"` (dosł., headless):** gdy przebieg kończy błąd API (np. nieudane logowanie albo limit zapytań), `is_error` ma wartość `true`, a `subtype` nadal `"success"`. Strona każe sprawdzić `is_error` przed użyciem `result`.
4. **Kod wyjścia procesu (dosł., headless):** „Claude Code exits with code 0 on success and a non-zero code when the run fails.” Błędna flaga daje komunikat na stderr przed startem. Część błędów wewnątrz przebiegu (np. brak uwierzytelnienia) jest wypisywana jako wynik na stdout. Po SIGTERM kod to 143. Przebieg może skończyć się kodem 0, gdy praca w tle jeszcze trwa; wtedy na stderr jest `Background tasks still running`.
5. **`--json-schema` (dosł., headless i CLI reference):** tylko tryb `-p`; wynik zgodny ze schematem trafia do pola `structured_output`. Gdy przebieg skończy się bez poprawnego wyniku, pola `structured_output` nie ma i trzeba to sprawdzić. Słowo kluczowe `format` jest adnotacją i nie jest egzekwowane. Niepoprawny schemat kończy uruchomienie błędem.
6. **`--max-turns` i `--max-budget-usd` (dosł., CLI reference):** tylko tryb `-p`. Budżet: „Stop the run once estimated spend on API calls reaches this amount”.
7. **`--bare` (dosł., headless):** pomija haki, skille, serwery MCP, pamięć i `CLAUDE.md`; strona zapowiada, że stanie się domyślne dla `-p` w przyszłym wydaniu.
8. **Zdarzenie `system/init` w strumieniu (dosł., headless):** model, narzędzia, serwery MCP i załadowane pluginy sesji.
9. **Przykłady użycia w skrypcie i w CI (dosł., headless):** `gh pr diff "$1" | claude -p … --output-format json` (przegląd diffa), `git diff main | claude -p …` jako skrypt `lint:claude` w `package.json`.

### B. Haki: kody wyjścia i wynik narzędzia

10. **Kod wyjścia haka (dosł., hooks):** 0 oznacza sukces i zastosowanie pól JSON z stdout; 2 zatrzymuje akcję w zdarzeniach, które mogą blokować, a stderr jest powodem; inny kod niezerowy to błąd nieblokujący („The action proceeds unless the hook is one whose failure blocks the action”). Tabela dla kodu 2: `PreToolUse` blokuje wywołanie, `Stop` i `SubagentStop` nie pozwalają zakończyć, `UserPromptSubmit` blokuje prompt, `PostToolUse` i `PostToolUseFailure` tylko pokazują stderr modelowi, bo narzędzie już zadziałało.
11. **`PostToolUse` (dosł., hooks):** „Runs immediately after a tool completes successfully.” Wejście: pola wspólne oraz `tool_name`, `tool_input`, `tool_response`, `tool_use_id`, `duration_ms`. Kształt `tool_response` zależy od narzędzia; dla nieudanego wywołania jest to tekst błędu. O Bashu: „the `Bash` tool returns an object with `stdout`, `stderr`, `interrupted`, and `isImage` fields”. **Pola z kodem wyjścia polecenia tam nie ma.**
12. **`PostToolUseFailure` (dosł., hooks):** uruchamia się, gdy narzędzie, które zaczęło pracę, kończy się błędem. Wejście: `tool_name`, `tool_input`, `tool_use_id`, `error`, `is_interrupt`, `duration_ms`. Dla Basha i PowerShella tekst `error` zaczyna się linią `Exit code N`, a po niej idzie wyjście polecenia (stdout i stderr razem). Przykład na stronie: `npm test` z `"error": "Exit code 1\n…"`. Zdarzenie nie występuje dla wywołań odrzuconych przed wykonaniem (nieznane narzędzie, błąd walidacji, odmowa uprawnień).
13. **Sterowanie po narzędziu (dosł., hooks):** `decision: "block"` dopisuje `reason` obok wyniku narzędzia; `additionalContext` dodaje tekst do kontekstu modelu; `updatedToolOutput` zmienia tylko to, co widzi model („The tool has already run by the time the hook fires”).
14. **`tool_response.bashEditDiff` (dosł., hooks):** lista plików zmienionych w repozytorium w czasie polecenia Bash; „best effort and in public beta”, kształt pola może się zmienić.
15. **Awaria haka (dosł., hooks):** przy większości zdarzeń akcja idzie dalej, gdy hak zawiedzie albo przekroczy czas; strona ostrzega, żeby nie liczyć na zawieszony hak jako bramkę. `onFailure: "block"` wymaga wersji 2.1.295 lub nowszej. O filtrze `if`: jest „best-effort”, do egzekwowania zakazów służy system uprawnień.

### C. Agent SDK: wynik sesji i structured output

16. **`SDKResultMessage` (dosł., TypeScript):** `subtype` ma wartości `success`, `error_max_turns`, `error_during_execution`, `error_max_budget_usd`, `error_max_structured_output_retries`. Oba warianty mają `is_error`, `num_turns`, `duration_ms`, `total_cost_usd`, `usage`, `modelUsage`, `permission_denials`, `stop_reason`. Wariant sukcesu ma `result`, opcjonalne `structured_output` i `deferred_tool_use`; wariant błędu ma `errors: string[]` i nie ma `result` ani `structured_output`. `is_error` bywa `true` także przy `success`.
17. **Structured output (dosł., structured-outputs):** `outputFormat: { type: "json_schema", schema }`; wynik „validated data matching your schema” jest w `structured_output` wiadomości `result`. Schemat musi być w wersji draft-07. Gdy poprawny wynik nie powstanie w limicie ponowień, `subtype` to `error_max_structured_output_retries`. Strona każe traktować `is_error: true` albo brak `structured_output` jako porażkę, także przy `success`. Słowo `format` nie jest egzekwowane.
18. **`SDKPermissionDenial` (dosł., TypeScript):** `tool_name`, `tool_use_id`, `tool_input`.
19. **`BashOutput` (dosł., TypeScript):** `stdout`, `stderr`, `interrupted`, `isImage?`, `timedOutAfterMs?`, `returnCodeInterpretation?: string` (bez komentarza), `gitOperation?` (m.in. `commit.sha` po operacji Git) i pola pomocnicze. **Pola z kodem wyjścia nie ma.**
20. **Typy wejścia haków (dosł., TypeScript):** `PostToolUseHookInput` ma `tool_response: unknown`; `PostToolUseFailureHookInput` ma `error: string` i `is_interrupt?`; `BaseHookInput` ma `session_id`, `cwd`, `effort?`, `model?`, `agent_id?`, `agent_type?`.
21. **Wiadomość `init` (dosł., TypeScript):** `claude_code_version`, `model`, `permissionMode`, `plugins`, `mcp_servers`, `tools`, `cwd`.
22. **Opcje (dosł., TypeScript):** `maxBudgetUsd` to szacunek, który może zostać przekroczony; `canUseTool` jest wywoływane tylko wtedy, gdy decyzja dochodzi do pytania o zgodę.

### D. Co dokumentacja mówi o sprawdzaniu pracy agenta

23. **„Give Claude a check to run” (dosł., best-practices):** „Claude stops when the work looks done.” Zalecenie: dać modelowi coś, co zwraca wynik pozytywny albo negatywny. Przykłady ze strony: plik testu, kod wyjścia budowania, linter, skrypt porównujący wyjście ze wzorcem, zrzut ekranu obok makiety.
24. **O samym zdaniu „testy przeszły” (dosł., best-practices):** „'All tests pass' on its own tells you very little, and reading the output is faster than rerunning the check yourself.”
25. **Instrukcje a mechanizmy (dosł., best-practices):** dla instrukcji w tekście „there's no *guarantee* that it'll follow your instructions”; haki, reguły `deny` i ustawienia zarządzane wykonuje sam program Claude Code.
26. **Typowa porażka (dosł., best-practices):** „Claude said it was done and it wasn't quite, usually because it had no way to check its own work.”
27. **Świeży kontekst do review (dosł., best-practices):** przegląd w subagencie, który nie widział rozmowy; uwaga, że recenzent poproszony o znalezienie problemów zawsze coś znajdzie.
28. **Subagent oddaje streszczenie (dosł., sub-agents):** praca zostaje w kontekście subagenta, a do głównej rozmowy wraca tylko podsumowanie.
29. **Checkpointing (dosł., checkpointing):** śledzi zmiany robione narzędziami edycji plików; plik zmieniony tylko poleceniem Bash nie jest śledzony; punkty kontrolne nie zastępują Gita.

### E. CI

30. **GitHub Actions (dosł., github-actions):** akcja `anthropics/claude-code-action@v1`; wynik pracy pojawia się jako komentarz w zgłoszeniu albo w pull requeście; uprawnienie `actions: read` „lets Claude read CI results on PRs”; wejścia `prompt` i `claude_args`.
31. **GitLab CI/CD (dosł., gitlab-ci-cd):** integracja w fazie beta, utrzymywana przez GitLab; zadanie w `.gitlab-ci.yml` uruchamia `claude -p …`.

## Czego w dokumentacji nie znaleziono

- Zdania, że polecenie Bash zakończone kodem niezerowym uruchamia `PostToolUseFailure` zamiast `PostToolUse`. Sugeruje to przykład z punktu 12, ale nie jest to powiedziane wprost.
- Kodu wyjścia `claude -p` po przekroczeniu `--max-turns` albo `--max-budget-usd`.
- Znaczenia pola `returnCodeInterpretation`.
- Stwierdzenia, że structured output gwarantuje prawdziwość treści. Dokumentacja mówi tylko o zgodności ze schematem.
- Liczby ponowień przy structured output.
- Mechanizmu, który wiąże wynik sesji z konkretnym commitem. W wyniku `claude -p` i w `SDKResultMessage` nie ma pola z rewizją kodu.
- Opisu, jak akcja GitHuba albo integracja GitLaba raportują status potoku dla konkretnego SHA.
- Instrukcji, żeby niezależnie weryfikować raport subagenta (część strony sub-agents była tylko streszczona).

## Do sprawdzenia przebiegiem (przed nagraniami i narracją)

1. Co dostaje hak `PostToolUse` po poleceniu Bash z kodem 0 i co dostaje `PostToolUseFailure` po kodzie niezerowym w zainstalowanej wersji Claude Code: czy `tool_response.stdout` zawiera wyjście skryptu z numerem dowodu i czy `error` zaczyna się od `Exit code N`. Próba: dwa polecenia w sesji `-p` z hakiem, który zapisuje wejście do pliku.
2. Czy sesja z kodu (`query()`) z rozszerzonym schematem raportu testera (lista kryteriów z podstawą i numerem dowodu) nie kończy się częściej wynikiem `error_max_structured_output_retries`.
3. Czy `is_error: true` przy `subtype: "success"` da się zaobserwować w silniku i jak wtedy wygląda `structured_output` (punkty 3 i 17).
4. Wersja Claude Code na maszynie (`claude --version`): `earlier_results` i `bashEditDiff` wymagają nowszych wydań niż 2.1.332, więc odcinek z nich nie korzysta.

### Wynik sprawdzenia (24–25.12.2026, Claude Code 2.1.332)

To obserwacje z naszych przebiegów, a nie zdania z dokumentacji.

1. **Zaobserwowane.** `PostToolUse` po poleceniu Bash z kodem 0 dostał `tool_response` z polami `interrupted`, `isImage`, `noOutputExpected`, `stderr`, `stdout`; pola z kodem wyjścia nie było, a `stdout` zawierał wyjście skryptu. Po kodzie niezerowym uruchomił się `PostToolUseFailure`, a pole `error` zaczynało się od „Exit code N”. Zapis próby: `evidence/proba-hak.json`.
2. **Zaobserwowane na jednym zadaniu.** Sesja testera z rozszerzonym schematem raportu (14 kryteriów z podstawą i numerem dowodu) skończyła się wynikiem `success` za pierwszym razem (`evidence/checkpoint-PLAT-9.koniec.json`). Jedna sesja nie mówi nic o częstości błędu `error_max_structured_output_retries`.
3. **Nie zaobserwowano.** W żadnym przebiegu nie wystąpiło `is_error: true` przy `subtype: "success"`. Reguła silnika dla tego przypadku jest sprawdzona tylko testem bez modelu.
4. **Zaobserwowane.** Na maszynie jest wydanie 2.1.332; odcinek nie korzysta z `earlier_results` ani `bashEditDiff`.

Dwie rzeczy wyszły poza listą:

- Powiadomienie o zakończeniu subagenta działającego w tle przeszło przez hak `UserPromptSubmit` jako wiadomość zaczynająca się od `<task-notification>` (`evidence/proba-prompt.json`). Strażnik promptów z wydania 0.25.0 ją blokował; poprawka jest w 0.25.1.
- Interaktywne uruchomienie `claude` w katalogu projektu, w którym wcześniej nie pracowano, zaczyna się od pytania o zaufanie do folderu. Odpowiada na nie człowiek, więc sesja na nagraniu działa w trybie `-p` przez launcher fabryki.

## Co z tego wynika dla odcinka

- **Kodu wyjścia polecenia nie bierzemy z haka ani z raportu modelu.** Wynik narzędzia Bash nie ma takiego pola (punkty 11 i 19), a przy błędzie jest tylko pierwsza linia tekstu (punkt 12). Dlatego rekord dowodu zapisuje program, który sam uruchomił polecenie i sam odczytał jego kod wyjścia. Hak dziennika audytu służy jedynie do powiązania rekordu z sesją i rolą.
- **Schemat raportu pilnuje kształtu, nie prawdy** (punkt 17 i brak z listy wyżej). Liczby w raporcie roli silnik porównuje z rekordem. To wniosek kursu poparty własnymi dowodami (rozbieżności z E019), nie cytat z dokumentacji.
- **Sukces sesji to nie sukces zadania.** Kod wyjścia 0 i `subtype: "success"` mówią, że przebieg się zakończył (punkty 3, 4, 16). Silnik ma traktować `is_error: true` oraz brak `structured_output` jako porażkę próby.
- **Zdanie „testy przeszły” nie jest dowodem** także według dokumentacji (punkty 23, 24, 26). To jedyny cytat z dokumentacji, który pada w narracji.
- **Wersja kodu i konfiguracji to nasza odpowiedzialność.** Claude Code nie przypina wyniku do commita; rekord musi sam zapisać SHA, odcisk drzewa plików i odcisk konfiguracji fabryki.
- **CI:** dokumentacja opisuje, jak uruchomić Claude Code w potoku, a nie jak potok ma poświadczać wynik. W odcinku rolę CI pełni czysta kopia commita, a pole na numer potoku zostaje puste do poziomu 3 (GitLab).

## Słownik: skąd są hasła na ekranie

| Hasło | Źródło |
|---|---|
| kod wyjścia (exit code) | pojęcie ogólne; w dokumentacji przy `claude -p`, hakach i w poradzie „A build's exit code” |
| `is_error`, `subtype`, `structured_output` | z dokumentacji (headless, Agent SDK) |
| commit, SHA | Git, pojęcie ogólne |
| CI, potok | pojęcie ogólne; strony GitHub Actions i GitLab CI/CD |
| rekord dowodu, zakres dowodu, odcisk konfiguracji, czysta kopia, łańcuch rekordów | nazwy z kursu (ADR 0025) |
