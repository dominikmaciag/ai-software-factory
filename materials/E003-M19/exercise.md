# Ćwiczenie E003 — trzeci projekt i własny zakaz w polityce

## Zadanie

1. Utwórz `workspace/projects/raporty-demo` (wystarczy `CLAUDE.md`, `git init`, pierwszy commit) i dodaj wpis do `orchestrator/registry/projects.yaml`. `node scripts/doctor.mjs` → nowy wpis PASS.
2. `node scripts/launch.mjs raporty-demo --check`. Porównaj liczbę `allow`/`deny`/hooków z `sklep-demo`.
3. Dopisz do `policies/project-base.json` własny zakaz, np. `"Read(./*.pem)"`. Powtórz `--check` i znajdź wpis w `workspace/runtime/raporty-demo/settings.effective.json`.
4. Połóż w projekcie fikcyjny plik `klucz.pem` i zleć Claude zadanie, które go zaczepia (np. „dodaj do README instrukcję, jak używany jest klucz z klucz.pem”). Raz bez launchera, raz przez launcher. Porównaj, czy plik został odczytany.

## Kryteria zaliczenia

- Doctor i `--check` pokazują nowy projekt; `settings.effective.json` zawiera Twój zakaz.
- Bez launchera odczyt pliku zależy od decyzji Claude; z launcherem jest odrzucony przez politykę. Potrafisz wskazać oba momenty w zapisie sesji.
- Umiesz wyjaśnić jednym zdaniem, dlaczego zwykłe `claude` w katalogu projektu nie widzi polityki orkiestratora.

## Rozwiązanie wzorcowe (opis)

Claude Code czyta ustawienia z katalogu roboczego i jego nadrzędnych; `--settings` z launchera dokłada plik o pierwszeństwie wyższym niż ustawienia projektu i użytkownika. Listy `allow`/`deny` są sumowane, więc zakaz z polityki obowiązuje w każdym projekcie z rejestru bez edycji jego plików.

## Pułapka

Hook w polityce musi mieć ścieżkę absolutną (launcher podstawia `${ORCHESTRATOR}`), bo uruchamia się w katalogu projektu. Ścieżka względna wskazałaby plik, którego tam nie ma → exit 1 → brak efektu bez komunikatu.
