# Docs-check E023 (M50) — Dynamic Model & Effort Routing

Sprawdzone 24.12.2026 w oficjalnej dokumentacji. Źródła: [model-config](https://code.claude.com/docs/en/model-config), [CLI reference](https://code.claude.com/docs/en/cli-reference), [sub-agents](https://code.claude.com/docs/en/sub-agents), [Agent SDK TypeScript](https://code.claude.com/docs/en/agent-sdk/typescript), [cost tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking), [effort](https://platform.claude.com/docs/en/build-with-claude/effort), [choosing a model](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model).

## Co mówi dokumentacja

1. **Aliasy modeli:** `default`, `best`, `fable`, `sonnet`, `opus`, `haiku`, `sonnet[1m]`, `opus[1m]`, `opusplan`. Wersję przypina pełna nazwa, np. `claude-opus-5-5`.
2. **Kolejność wyboru modelu:** `/model` w sesji, `claude --model`, `ANTHROPIC_MODEL`, `model` w ustawieniach, `ANTHROPIC_DEFAULT_MODEL` dla nowych sesji.
3. **Ograniczenie listy modeli:** `availableModels` w ustawieniach zarządzanych. `/model` na niedozwolony model kończy się błędem. `--model`, zmienna i ustawienie są podmieniane przy starcie z ostrzeżeniem. Subagent dostaje inny model.
4. **Poziomy wysiłku:** `low`, `medium`, `high`, `xhigh`, `max`. `max` nie jest przyjmowany w `effortLevel`.
5. **Jak ustawić wysiłek:** `/effort`, `--effort`, `CLAUDE_CODE_EFFORT_LEVEL`, `effortLevel` w ustawieniach, `effort` we frontmatterze skilla i subagenta. Wygrywa zmienna środowiskowa, potem sesja, potem flaga, potem ustawienia, potem domyślny poziom modelu.
6. **Nieobsługiwany poziom:** Claude Code używa najwyższego obsługiwanego poziomu poniżej żądanego. To cicha zamiana, bez błędu.
7. **Subagent:** pole `model` (także `inherit`) i pole `effort`. Parametr wywołania wygrywa z definicją, definicja z `CLAUDE_CODE_SUBAGENT_MODEL`, a ta z modelem sesji.
8. **Fallback:** `--fallback-model sonnet,haiku` (do 3 modeli). Włącza się, gdy model główny jest przeciążony, niedostępny, zwraca nienaprawialny błąd 5xx albo konto nie ma do niego dostępu. Nie włącza się przy limitach zapytań, błędach sieci i autoryzacji. Dotyczy jednej tury. W sesji interaktywnej jest komunikat.
9. **Inne samoczynne zmiany modelu:** `opusplan` (Opus w planowaniu, Sonnet w wykonaniu) i fallback po oznaczeniu zapytania przez klasyfikator bezpieczeństwa.
10. **Agent SDK:** opcje `model`, `fallbackModel`, `effort`, `maxBudgetUsd`, `maxTurns`. Wiadomość `system` typu init ma pola `model` i `effort`. Wiadomość `result` ma `modelUsage` z tokenami i kosztem na każdy model.
11. **Przekroczony budżet:** wynik `error_max_budget_usd`. `maxBudgetUsd` to szacunek po stronie klienta, dokumentacja każe zostawić zapas.
12. **Koszty:** `total_cost_usd` i `costUSD` to szacunki, nie rachunek. Do rozliczenia całego drzewa służy `modelUsage`, bo `usage` pomija subagentów.
13. **CLI:** `--max-budget-usd` i `--max-turns` działają tylko w trybie `-p`.
14. **Dobór modelu:** Haiku 5.5 do zadań subagentów i pracy wrażliwej na koszt, Fable 5.2 do najtrudniejszego rozumowania. Strona o wysiłku podaje `low` jako poziom „such as subagents”.

## Czego w dokumentacji nie znaleziono

- Jak tryb `-p` i SDK informują o użyciu modelu zapasowego. Trzeba to sprawdzić przebiegiem: porównać `model` z init z kluczami `modelUsage`.
- Pełnej listy wartości pola `model` w subagencie i jego wartości domyślnej.
- Wiersza `CLAUDE_CODE_SUBAGENT_MODEL` w tabeli zmiennych środowiskowych.
- Samoczynnego przejścia z Opus na Sonnet po wyczerpaniu limitu.
- Rozbieżność: strona Claude Code podaje domyślny wysiłek `medium` dla Sonnet 5.5+, strona API podaje `high` dla Sonnet 5.5. Dla Claude Code przyjmujemy stronę Claude Code.

## Do sprawdzenia przebiegiem (przed narracją)

1. Czy silnik widzi, jaki model naprawdę pracował: `init.model` kontra klucze `modelUsage`.
2. Co się dzieje, gdy rola żąda poziomu, którego model nie obsługuje: czy w ogóle da się to wykryć z `init.effort`.
3. Czy fallback da się wywołać w kontrolowany sposób (np. model spoza `availableModels`) i co wtedy widać w wyniku.
4. Ile kosztuje to samo zadanie na trzech parach model i wysiłek. Wynik nie jest założony z góry.
5. Czy `error_max_budget_usd` zatrzymuje stan workflow tak, jak opisuje dokumentacja.

## Wynik sprawdzenia przebiegiem (24.12.2026, Claude Code 2.1.332)

1. **Model sesji widać.** `init.model` i klucze `modelUsage` podają pełne nazwy modeli. Silnik porównuje oba z żądanym modelem po każdej sesji.
2. **Wysiłek widać tylko w hakach.** Wiadomość `init` nie miała pola `effort` w żadnej z prób. Wejście haków `Stop` i `PreToolUse` ma `effort.level`. `claude-opus-4-6` z żądaniem `xhigh` pracował na `high`, bez błędu i bez ostrzeżenia. Zgodne z punktem 6 dokumentacji.
3. **Fallbacku nie wywoływaliśmy.** Silnik nie ustawia `fallbackModel` (ADR 0023, punkt 5), więc pytanie, jak SDK informuje o użyciu modelu zapasowego, zostaje otwarte.
4. **To samo zadanie na różnych parach:** `haiku/low` i `haiku/medium` zatrzymane (0,08 i 0,01 USD), `sonnet/low` gotowe (0,85 USD), `--model opus` zatrzymane (0,97 USD). Jedno zadanie, więc to obserwacja, nie ranking.
5. **Budżet:** `maxBudgetUsd` 0,01 dał `error_max_budget_usd` po pierwszej turze przy koszcie 0,036 USD. Zgodne z punktem 11: budżet działa po przekroczeniu.
6. **Model w rachunku, o który nikt nie prosił.** W zwykłym terminalu rachunek sesji miał `claude-haiku-5-5` za 0,0001–0,0003 USD. Strona [env-vars](https://code.claude.com/docs/en/env-vars) opisuje model aliasu `haiku` jako „also used for background functionality”. W tabeli jest wpisany jako model pomocniczy z limitem.
7. **Pole `model` w karcie subagenta wygrywa z modelem sesji.** Karta analityka z `model: haiku` dała pracę na haiku przy sesji `sonnet/low`, a wysiłek sesji nie przeszedł na wykonawcę (pracował na `medium`). Dlatego karty ról nie mają pola `model`, a doctor tego pilnuje.
