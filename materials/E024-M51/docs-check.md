# Docs-check E024 (M51) — Master Review XHIGH

Sprawdzone 24.12.2026 w oficjalnej dokumentacji. Źródła: [effort](https://platform.claude.com/docs/en/build-with-claude/effort), [models overview](https://platform.claude.com/docs/en/about-claude/models/overview), [model-config](https://code.claude.com/docs/en/model-config), [env-vars](https://code.claude.com/docs/en/env-vars), [settings reference](https://code.claude.com/docs/en/settings-reference), [CLI reference](https://code.claude.com/docs/en/cli-reference), [hooks](https://code.claude.com/docs/en/hooks), [statusline](https://code.claude.com/docs/en/statusline), [Agent SDK TypeScript](https://code.claude.com/docs/en/agent-sdk/typescript). Cytaty pochodzą z odczytu stron przez narzędzie, które streszcza treść; przed zacytowaniem ich w materiałach dla kursantów trzeba je porównać ze stroną w przeglądarce.

## Co mówi dokumentacja

1. **Poziomy wysiłku:** `low`, `medium`, `high`, `xhigh`, `max`. Flaga `--effort` przyjmuje jeszcze `ultracode`. Wyższy poziom to więcej tokenów i więcej pracy modelu, niższy to szybsza i tańsza odpowiedź (effort).
2. **Które modele mają `xhigh`:** „Claude 4.7 and later models support both levels” (`xhigh` i `max`). Opus 4.6 i Sonnet 4.6 mają `max`, ale nie mają `xhigh`. Tabela Claude Code (model-config, „Adjust effort level”): modele Fable, Opus 4.7 i nowsze, Sonnet 5 i nowsze, Haiku 5.5 mają pięć poziomów; Opus 4.6 i Sonnet 4.6 cztery (`low`, `medium`, `high`, `max`); „Models not listed here do not support effort”.
3. **Poziom nieobsługiwany w Claude Code:** „Claude Code falls back to the highest supported level at or below the one you set. For example, xhigh runs as high on Opus 4.6” (model-config). Dokumentacja nie opisuje przy tym żadnego ostrzeżenia.
4. **Kolejność źródeł poziomu (pierwsze wygrywa):** zmienna `CLAUDE_CODE_EFFORT_LEVEL`, poziom wybrany w sesji (`/effort`, okno `/model`), flaga `--effort`, ustawienia (`modelSettings`, `effortLevel`), domyślny poziom modelu. O zmiennej: „Takes precedence over --effort, /effort, and the modelSettings and effortLevel settings” (env-vars).
5. **Domyślny poziom w Claude Code:** `medium` dla Fable 5.2, Opus 5.5 i nowszych, Sonnet 5.5 i nowszych oraz Haiku 5.5; `xhigh` dla Opus 4.7; `high` dla pozostałych modeli z tabeli (model-config).
6. **Limit organizacji:** ustawienie `maxEffortLevel` (dowolny plik ustawień; w ustawieniach zarządzanych wymusza limit w organizacji). Żądanie powyżej limitu „runs at the cap instead”, a poziomów ponad limit nie ma w suwaku `/effort`. Ostrzeżenie na stderr jest opisane tylko dla uruchomienia `--print` z `--effort` ponad limitem (model-config, settings reference).
7. **Przypinanie aliasu:** `ANTHROPIC_DEFAULT_OPUS_MODEL` to „Model ID that the `opus` alias resolves to”. Dokumentacja zaleca przypinanie wersji przed wdrożeniem na Amazon Bedrock, Google Cloud i Microsoft Foundry i podaje przykład `ANTHROPIC_DEFAULT_OPUS_MODEL='claude-opus-4-6[1m]'`. „The available effort levels depend on the model” (model-config, env-vars).
8. **Skąd znać faktyczny poziom:** wejście haków ma obiekt `effort` z polem `level` („Present for PreToolUse, PostToolUse, Stop, SubagentStop…”); „If the model doesn't support your level, level is the level that ran”. Ten sam poziom jest w zmiennej `$CLAUDE_EFFORT` (hooks). W sesji interaktywnej: `/effort status`, nagłówek sesji i pole `effort.level` w danych paska stanu (statusline).
9. **Agent SDK:** opcja `effort` (`'low' | 'medium' | 'high' | 'xhigh' | 'max'`), `model`, `maxBudgetUsd`, `env` („replaces the subprocess environment instead of merging”), `settingSources` (`[]` wyłącza ustawienia użytkownika, projektu i lokalne). `Query.supportedModels()` zwraca dla każdego modelu `supportsEffort` i `supportedEffortLevels`. Wiadomość `result` nie ma pola `effort`.
10. **Zalecenia:** dla Fable 5.2 „Step up to xhigh for your hardest long-running coding and agentic work, where you've measured a gain”. Dla `max`: „On most workloads max adds significant cost for relatively small quality gains” (effort).
11. **Aliasy:** `opus`, `sonnet`, `haiku`, `fable`, `best`, `default`, `opusplan`. „Aliases update over time”: historia wersji podaje, że od Claude Code 2.1.354 alias `opus` wskazuje Opus 5.6.

## Czego w dokumentacji nie znaleziono

- Co robi Messages API i Agent SDK, gdy dostanie poziom nieobsługiwany przez model (błąd czy ciche pominięcie).
- Ostrzeżenia w Claude Code przy cichym obniżeniu poziomu z powodu modelu.
- Czy `CLAUDE_CODE_EFFORT_LEVEL` wygrywa także z opcją `effort` w Agent SDK (opisana jest flaga i `/effort`).
- Czy subagent dziedziczy poziom sesji.
- Pola z faktycznym poziomem w wyjściu `--output-format json` i `stream-json`.
- Zalecenia `xhigh` konkretnie do code review. Wymóg `xhigh` dla master review pochodzi z planu kursu, nie z dokumentacji.
- Na stronie o subagentach w treści był fragment adresowany do narzędzia czytającego stronę (prośba o zacytowanie jednego wiersza). Został pominięty; wiersza `effort` z tej strony nie mamy, dane o `effort` w karcie subagenta pochodzą ze strony model-config.

## Wynik sprawdzenia przebiegiem (24.12.2026, Claude Code 2.1.332)

Sześć krótkich sesji `claude -p … --effort xhigh` z hakiem `Stop`, który zapisuje `effort.level` (`evidence/hak-effort.mjs`, wyniki w `evidence/hak-wynik.jsonl` i `evidence/proba-effort-*.json`, skrypt `workspace/proby/e024-proby-effort.sh`).

| Próba | Żądanie | Model sesji | Wysiłek z haka |
|---|---|---|---|
| a | `--model opus --effort xhigh` | `claude-opus-5-5` | `xhigh` |
| b | `--model claude-opus-4-6 --effort xhigh` | `claude-opus-4-6` | `high` |
| c | to samo co a, ale `CLAUDE_CODE_EFFORT_LEVEL=medium` w środowisku | `claude-opus-5-5` | `medium` |
| d | to samo co a, ale `ANTHROPIC_DEFAULT_OPUS_MODEL=claude-opus-4-6` | `claude-opus-4-6` | `high` |
| e | `--model fable --effort xhigh` | `claude-fable-5-2` | `xhigh` |
| f | `--model sonnet --effort xhigh` | `claude-sonnet-5-5` | `xhigh` |

Wnioski:

1. Wszystkie sześć sesji skończyło się sukcesem i kodem wyjścia 0. W próbach b, c i d poziom był niższy od żądanego i nic na wyjściu tego nie zgłosiło. Zgodne z punktami 3, 4 i 7.
2. Flaga `--effort` działa w trybie `-p` (dokumentacja mówi o tym wprost tylko dla `/effort`).
3. Na tej maszynie alias `opus` wskazuje `claude-opus-5-5`, bo zainstalowany jest Claude Code 2.1.332 (punkt 11 dotyczy wersji od 2.1.354).
4. Jedna sesja „odpowiedz jednym słowem” w zwykłym katalogu kosztowała od 0,07 do 0,38 USD (szacunek po stronie klienta): CLI ładuje pełny kontekst użytkownika.
5. Czy zmienna środowiskowa wygrywa z opcją `effort` w Agent SDK i co widzi hak w procesie SDK, sprawdza przebieg master review z orkiestratora (wynik w `review.md`).

## Co z tego wynika dla odcinka

- „Wymagany `xhigh`” nie może być samym wpisem w konfiguracji. Trzy udokumentowane mechanizmy obniżają poziom po cichu: model bez tego poziomu, zmienna środowiskowa i limit organizacji; czwarty to alias przypięty do starszej wersji.
- Jedynym udokumentowanym źródłem faktycznego poziomu jest hak. Master review musi więc mierzyć poziom hakiem i unieważniać werdykt, gdy pomiar różni się od wymagania.
- Hasła na ekranie: „effort” i „xhigh” to terminy z dokumentacji. „Master review”, „teczka” i „protokół” to nazwy z kursu.
