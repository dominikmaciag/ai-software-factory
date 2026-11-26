# Ćwiczenie E003 — trzeci projekt w rejestrze

## Zadanie

1. Utwórz `workspace/projects/raporty-demo` (może być pusty Spring Boot albo tylko `CLAUDE.md` + `git init` + pierwszy commit).
2. Dodaj wpis do `orchestrator/registry/projects.yaml` (`path`, `profile`, `orchestrator_version: '0.0.1'`). Uruchom `node scripts/doctor.mjs` — nowy wpis ma być na liście PASS.
3. `node scripts/launch.mjs raporty-demo --check`. Porównaj liczbę `allow`/`deny`/hooków z wynikiem dla `sklep-demo`. Skąd różnica?
4. Dopisz w `raporty-demo/.claude/settings.json` własny wpis `permissions.allow` (np. `Bash(./gradlew*)`) i powtórz `--check`. Otwórz `workspace/runtime/raporty-demo/settings.effective.json` i znajdź swój wpis.
5. Zepsuj ścieżkę w rejestrze i uruchom doctor oraz launcher. Zanotuj oba kody wyjścia. Przywróć plik.

## Kryteria zaliczenia

- Doctor pokazuje `PASS registry raporty-demo …`, a po zepsuciu ścieżki `FAIL … exit 1`; launcher odpowiednio exit 0 / exit 2.
- Potrafisz wskazać w `settings.effective.json`, które wpisy pochodzą z polityki orkiestratora, a które z projektu.
- Umiesz wyjaśnić, dlaczego sesja uruchomiona zwykłym `claude` w katalogu projektu nie widzi polityki orkiestratora.

## Rozwiązanie wzorcowe (opis)

Różnica w liczbie wpisów między projektami wynika z sumowania list: polityka bazowa (8 allow, 3 deny, hook SessionStart) + ustawienia projektu. `sklep-demo` dodaje 2 wpisy allow i hook PreToolUse (chron-testy), `magazyn-demo` dodaje wpisy, które pokrywają się z polityką (deduplikacja). Zwykłe `claude` czyta tylko katalog roboczy i jego nadrzędne; `--settings` z launchera ma pierwszeństwo przed ustawieniami projektu i użytkownika (poniżej managed).

## Pułapka

Polecenie hooka w polityce musi mieć ścieżkę absolutną (launcher podstawia `${ORCHESTRATOR}`), bo hook uruchamia się w katalogu projektu. Ścieżka względna wskazywałaby plik w projekcie, którego tam nie ma → exit 1 → brak efektu i brak komunikatu (patrz E001/E002).
