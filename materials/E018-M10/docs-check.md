# Docs-check E018 — Workflow Engine

Data sprawdzenia: 3.12.2026. Źródła: [T] typy zainstalowanego pakietu `@anthropic-ai/claude-agent-sdk` 0.3.335 (`sdk.d.ts`, ten sam, na którym działa wykonawca z E017), [SE] `platform.claude.com/docs/en/agent-sdk/sessions` (odczytana 3.12 przy E017), [S] `…/agent-sdk/structured-outputs`. Silnik workflow (stany, checkpointy, retry, timeout, rollback, idempotencja) to nasza konstrukcja; dokumentacja daje tylko klocki poniżej.

## Twierdzenia do użycia w filmie

| # | Twierdzenie | Źródło |
|---|---|---|
| 1 | `query()` przyjmuje `abortController`: po `abort()` zapytanie zatrzymuje się i sprząta zasoby (zamknięcie stdin, ~2 s na łagodne zamknięcie procesu CLI). To nasz mechanizm limitu czasu na stan. | [T] `Options.abortController`, opis sygnału w transporcie |
| 2 | `maxBudgetUsd` zatrzymuje zapytanie po przekroczeniu budżetu; wynik ma `subtype: 'error_max_budget_usd'`. `maxTurns` analogicznie: `error_max_turns`. | [T] `Options.maxBudgetUsd`, `SDKResultError` |
| 3 | Wiadomość `result` z błędem ma `subtype` jedno z: `error_during_execution`, `error_max_turns`, `error_max_budget_usd`, `error_max_structured_output_retries`; zawsze `num_turns`, `total_cost_usd`, `session_id`. Sukces: `subtype: 'success'`. | [T] `SDKResultMessage = SDKResultSuccess \| SDKResultError` |
| 4 | `total_cost_usd` w wyniku jest skumulowany: sesja wznowiona przez `resume` kontynuuje sumę z zapisanego transkryptu. Silnik liczy koszt zadania jako koszt ostatniego wyniku każdej sesji, nie sumę wszystkich wyników. | [T] opis `total_cost_usd` |
| 5 | Sesje są zapisywane lokalnie (`persistSession`, domyślnie tak); `resume: sessionId` wraca do tej samej rozmowy; `forkSession: true` tworzy kopię z nowym identyfikatorem. | [SE] wprost; [T] `persistSession`, `resume`, `forkSession` |
| 6 | `query` ma metodę `interrupt()` do przerwania bieżącej tury z programu. | [T] `Query.interrupt()` |
| 7 | Wynik ustrukturyzowany per stan: `outputFormat: json_schema` (jak w E017), osobny schemat dla każdego stanu. | [S] |

## Czego dokumentacja nie potwierdza (sprawdzę przebiegiem)

- Czy po **zabiciu procesu** silnika w połowie stanu (nie `abort`, tylko `taskkill`) transkrypt sesji zostaje i `resume` działa od ostatniej wiadomości. Kluczowe dla „wznów przerwane zadanie”.
- Czy po `abortController.abort()` pętla `for await` kończy się wiadomością `result`, czy wyjątkiem (`AbortError`); silnik obsłuży oba.
- Czy przy `error_max_budget_usd` sesja da się wznowić z większym budżetem (budżet liczy się od startu `query()`, więc powinna).
- Jak Windows zamyka proces CLI po `abort()` (opis mówi o `TerminateProcess` po oknie łagodnego zamknięcia).

## Sprawdzone przebiegiem (3.12.2026)

| Pytanie | Wynik | Dowód |
|---|---|---|
| `resume` po zabiciu procesu (`taskkill /T /F`) | DZIAŁA: transkrypt sesji został, `resume` z tym samym `session_id` kontynuował pracę developera (wznowienie 2), raport przyjęty | `evidence/inc1-run2-kill.txt`, `evidence/inc1-run3-wznowienie.txt` |
| `abortController.abort()`: wyjątek czy `result`? | po `abort()` pętla `for await` kończy się NORMALNIE wiadomością `result` z `subtype: 'success'` (tury 4–5, kilkanaście sekund); silnik rozpoznaje przerwanie po własnej fladze, nie po wyniku | `evidence/proba-abort.txt`, `evidence/inc2-run3-limit-rollback.txt` |
| `abort()` na Windows | proces CLI zamyka się w ciągu kilku sekund; kolejne `query()` startuje normalnie | `evidence/inc2-run3-limit-rollback.txt` |
| budżet (`maxBudgetUsd`) | nie sprawdzony przebiegiem (ćwiczenie 3) | — |
| hook `UserPromptSubmit` w SDK | działa jak w CLI: `straznik-zadania` zablokował prompt z `ZAM-1`, sesja skończyła się z `num_turns: 0` i `subtype: success` | `evidence/inc0-prompt-zablokowany.txt`, `evidence/inc0-straznik-zadania-audyt.jsonl` |

## Co jest nasze, nie z dokumentacji

Definicja workflow (`workflows/zadanie.json`), plik checkpointu (`runtime/<projekt>/workflow/<zadanie>.json`), rollback przez Git do SHA sprzed stanu, idempotencja stanów (stan zakończony nie wykonuje się drugi raz), `asf resume`. Wszystko opisuje ADR 0017.
