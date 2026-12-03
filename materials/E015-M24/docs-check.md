# Docs-check E015 — Configuration Inheritance (dziedziczenie ustawień)

Data sprawdzenia: 3.12.2026. Warstwy „fabryka → profil → projekt → zadanie” to **nasza konwencja** (nazwy z kursu). Z dokumentacji Claude Code pochodzą: kolejność źródeł ustawień, sposób łączenia list i zasada „odmowa wygrywa”. Źródła: [S] `code.claude.com/docs/en/settings`, [P] `code.claude.com/docs/en/permissions`, [R] `code.claude.com/docs/en/settings-reference`, [H] `code.claude.com/docs/en/hooks`, oraz twierdzenia z E003, E010 i E011.

## Kolejność źródeł ustawień

| # | Twierdzenie | Źródło |
|---|---|---|
| 1 | Kolejność od najsilniejszego: ustawienia zarządzane (organizacja), `--settings` z wiersza poleceń, lokalne projektu (`.claude/settings.local.json`), współdzielone projektu (`.claude/settings.json`), użytkownika (`~/.claude/settings.json`). | [S] |
| 2 | Klucz ustawiony w `--settings` nadpisuje ten sam klucz w ustawieniach projektu i użytkownika; klucz pominięty zachowuje wartość z tych plików. Większość kluczy łączy się klucz po kluczu. | [S] |
| 3 | Listy uprawnień (`permissions.allow`, `permissions.deny`) są łączone: niższy poziom może dopisać reguły, ale nie może usunąć reguł z poziomu wyższego. | [P] |
| 4 | Reguły są sprawdzane w kolejności: deny, potem ask, potem allow; pierwsze trafienie rozstrzyga. **Odmowa na dowolnym poziomie nie może być odwołana przez zezwolenie na innym** (np. deny użytkownika blokuje allow projektu). | [P] |
| 5 | Decyzja hooka `PreToolUse` nie omija reguł uprawnień: pasująca reguła deny blokuje wywołanie, nawet gdy hook zwróci „allow”. | [P], [H] |
| 6 | `--settings` nie może ustawiać kluczy zarządzanych ani niektórych kluczy użytkownika. | [S] |
| 7 | Ustawienia zarządzane (plik `managed-settings.json`, MDM albo ustawienia z konsoli organizacji) są ponad wszystkim; `allowManagedPermissionRulesOnly` każe ignorować reguły uprawnień z pozostałych poziomów. | [S], [R] |

## Mechanizmy z poprzednich odcinków

| # | Twierdzenie | Źródło |
|---|---|---|
| 8 | Launcher przekazuje politykę przypiętej wersji przez `--settings` (plik `settings.effective.json`); ustawienia projektu Claude Code czyta sam z katalogu. | E003, E004 |
| 9 | Deny ma pierwszeństwo przed allow także wewnątrz jednego pliku; reguły `mcp__` z nawiasami są pomijane. | E010 |
| 10 | Role, skille i hooki przychodzą z paczek; polityka uprawnień zostaje w launcherze, bo dokumentacja nie opisuje reguł uprawnień dostarczanych przez plugin. | E011, ADR 0010 |

## Konsekwencja dla odcinka (ważne)

Z twierdzeń 3 i 4 wynika, że **odmowy z polityki fabryki nie da się osłabić w projekcie**: projekt może dopisać własne `allow`, ale jeśli ta sama rzecz jest w `deny` wyżej, odmowa wygrywa. To jest dokładnie wymaganie programu kursu („bez możliwości osłabienia polityk nadrzędnych”) i da się je **pokazać na prawdziwej sesji**, a nie tylko zadeklarować.

Druga konsekwencja: nasza polityka jest dziś jednym plikiem (`project-base.json`). Warstwy profilu i zadania trzeba złożyć **w launcherze**, bo `--settings` przyjmuje jeden plik; składanie jest naszą konwencją i musi zachowywać zasadę „niżej tylko dopisujesz”.

## Czego nie potwierdziłem (sprawdzę przebiegiem)

- Czy `--settings` przyjmuje kilka plików naraz (dokumentacja `--mcp-config` tak, dla `--settings` nie znalazłem). Plan zakłada jeden złożony plik.
- Czy `deny` z `--settings` (launcher) blokuje `allow` z `.claude/settings.json` projektu w trybie `-p`: wynika z twierdzeń 3 i 4, ale to kluczowe demo odcinka, więc dowód musi być z sesji.
- Zachowanie `ask` w `-p`: z E010 wiadomo, że pytanie bez odpowiedzi oznacza odmowę.
