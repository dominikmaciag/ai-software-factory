# Docs-check E014 — Project Context Loader (kontekst projektu)

Data sprawdzenia: 28.11.2026. „Kontekst projektu” w tym odcinku to pliki instrukcji i dokumentacja, które trafiają do sesji agenta. Mechanizmy ładowania pochodzą z dokumentacji Claude Code; plan kontekstu, mapa dokumentacji i kontrola izolacji to **nasza konwencja**. Źródła: [M] `code.claude.com/docs/en/memory`, [H] `code.claude.com/docs/en/hooks`, [X] `code.claude.com/docs/en/context-window`, oraz twierdzenia z E002, E006 i E013.

## Co ładuje się samo i kiedy

| # | Twierdzenie | Źródło |
|---|---|---|
| 1 | Na starcie sesji Claude Code czyta `CLAUDE.md` i `CLAUDE.local.md` z katalogu roboczego **i z każdego katalogu nad nim**; treść jest układana od korzenia dysku w dół do katalogu roboczego. | [M] |
| 2 | `CLAUDE.md` w podkatalogach nie ładuje się na starcie: wchodzi do kontekstu dopiero wtedy, gdy Claude czyta, zapisuje albo edytuje plik w tym podkatalogu (odczyt przez Bash też się liczy). | [M] |
| 3 | Reguła w `.claude/rules/` z polem `paths` ładuje się, gdy sesja dotyka pasującego pliku; reguła bez `paths` ładuje się na starcie jak `CLAUDE.md`. | [M], E002 |
| 4 | Kolejność zakresów: zarządzany, użytkownika, projektu, lokalny; szersze instrukcje wchodzą wcześniej. | [M] |
| 5 | `/context all` pokazuje w sekcji „Memory files”, które pliki załadowały się na starcie; `/memory` wypisuje lokalizacje plików instrukcji. Plik z podkatalogu ładowany na żądanie nie pojawia się w tej sekcji. | [M], [X] |
| 6 | Zalecany rozmiar `CLAUDE.md`: do około 200 linii. Import `@ścieżka` porządkuje treść, ale nie zmniejsza kosztu kontekstu. | [M], E013 #2, #4 |
| 7 | Po kompakcji pliki `CLAUDE.md` z podkatalogów są ładowane ponownie na żądanie. | [M] |

## Zdarzenie InstructionsLoaded

| # | Twierdzenie | Źródło |
|---|---|---|
| 8 | Hook `InstructionsLoaded` uruchamia się, gdy plik `CLAUDE.md` albo `.claude/rules/*.md` wchodzi do kontekstu: na starcie dla plików ładowanych od razu i później dla ładowanych na żądanie. | [H] |
| 9 | Wejście hooka zawiera ścieżkę pliku, zakres (`User`, `Project`, `Local`, `Managed`) i powód załadowania: `session_start`, `nested_traversal`, `path_glob_match`, `include`, `compact`. Dla ładowania na żądanie dochodzi ścieżka pliku, który je wywołał. | [H] |
| 10 | Matcher tego zdarzenia dopasowuje się do powodu załadowania. | [H] |
| 11 | Hook nie może zablokować ani zmienić ładowania instrukcji i działa asynchronicznie: służy do obserwacji i audytu. | [H] |

## Mechanizmy z poprzednich odcinków

| # | Twierdzenie | Źródło |
|---|---|---|
| 12 | Subagent dostaje `CLAUDE.md` projektu, system prompt roli, brief i preloadowane skille; nie dostaje historii rozmowy. | E006 |
| 13 | Launcher blokuje odczyt poza katalogiem projektu (z wyjątkiem katalogu paczek). | E003, E011 |
| 14 | Bootstrap dodaje do projektu `CLAUDE.md` z szablonu profilu. | E013, ADR 0012 |

## Konsekwencja dla izolacji (ważne)

Z twierdzenia 1 wynika, że plik `CLAUDE.md` położony w katalogu nadrzędnym (na przykład w `projects/`, obok wszystkich repozytoriów) trafi do **każdej** sesji w każdym projekcie pod nim, mimo że nie należy do żadnego z nich. Hook nie może tego zablokować (twierdzenie 11), więc izolację trzeba sprawdzać: przed startem (kontrola katalogów nadrzędnych) i po fakcie (dziennik załadowanych instrukcji).

## Czego nie potwierdziłem (nie używać w filmie bez sprawdzenia)

- Ustawienia `claudeMdExcludes` i zmiennej `CLAUDE_CODE_ADDITIONAL_DIRECTORIES_CLAUDE_MD`: wyszukiwanie w dokumentacji nie zwróciło ich opisu. Jeśli okażą się potrzebne, sprawdzę je osobno przed nagraniem.
- Czy hook `InstructionsLoaded` z pluginu (`hooks/hooks.json`) uruchamia się w trybie `-p` i dla subagentów: **do sprawdzenia przebiegiem**.
- Dokładny format pól wejścia hooka (nazwy pól): odczytam z prawdziwego wywołania i zapiszę w dowodach.

## Wynik sprawdzenia w demo (29.11.2026, Claude Code 2.1.332)

- Hook `InstructionsLoaded` **działa w trybie `-p`**, także dostarczony w paczce (`hooks/hooks.json`). Pola wejścia odczytane z prawdziwego wywołania: `file_path`, `memory_type`, `load_reason`, a dla ładowania przy pliku także `trigger_file_path` i `globs` (`evidence/proba-instructionsloaded.jsonl`).
- Twierdzenie 1 potwierdzone: `CLAUDE.md` z katalogu nadrzędnego wszedł do sesji z powodem `session_start` i zakresem `Project` (`evidence/wyciek-dziennik.txt`).
- U zwykłego subagenta (`general-purpose`) reguła z `paths` ładuje się przy odczycie pliku i hook to notuje (`evidence/proba-subagent.jsonl`).
- **Nie potwierdzono** dla ról z paczki: w przebiegu `ZAM-2` subagenci z pluginu czytali pasujący plik, a zdarzenia `path_glob_match` w dzienniku nie ma (`evidence/zam2-audyt.jsonl`). Przyczyna nieustalona.
- Claude Code nie ładuje `CLAUDE.md` z katalogu brudnopisu sesji (log diagnostyczny: „not loading … is in a session's scratchpad”); próby trzeba robić w zwykłym katalogu.
