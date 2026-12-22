# ADR 0022: Spójność między projektami (E022)

Data: 2026-12-16. Status: przyjęta.

## Kontekst

Te same dane przechodzą przez formularz, API, bazę, zdarzenie i odbiorcę w innym repozytorium. Testy i bramki każdego projektu sprawdzają tylko jego własne przykłady. Review z E021 widzi jeden projekt. Niezgodność między projektami wychodzi dopiero po wdrożeniu.

Dokumentacja: sesja uruchomiona w jednym pakiecie nie ma dostępu do sąsiedniego, dopóki go nie dostanie (`additionalDirectories`, `--add-dir`), a nadany dostęp obejmuje też edycję.

## Decyzja

1. **Trasa w jednym pliku**: `trasy/<nazwa>/trasa.json` wymienia przystanki (projekt, plik, czytnik), połączenia nadawca–odbiorca i przystanki docelowe z wymagania. Należy do produktu, nie do jednego repozytorium, dlatego leży w orkiestratorze.
2. **Program porównuje to, co da się porównać bez modelu**: nazwę pola, klasę typu i długość. Wynik ma plik i linię po obu stronach. Migracje czyta po kolei i liczy stan po ostatniej.
3. **Reviewer szuka różnic w znaczeniu.** Jedna sesja tylko do odczytu, z kopią wszystkich projektów trasy. Uprawnień do projektów nie poszerzamy. Dostaje listę tego, co znalazł program, żeby tego nie powtarzał.
4. **Sonda rozstrzyga.** Skrypt trasy przeprowadza prawdziwe dane od formularza w Chrome do odbiorcy. Status niezgodności bierze się z porównania wartości: `POTWIERDZONA`, `OBALONA`, `ZASLONIETA` (wcześniejsza niezgodność gubi pole) albo `DO_CZLOWIEKA`.
5. **Werdykt liczy kod.** `OK` wymaga, żeby przykład z trasy doszedł bez zmian. Różnica, której nikt nie wskazał, też daje `POPRAWKI`.
6. **Bez reviewera albo bez sondy** najlepszy wynik to `NIEPELNE`. Zmiana plików w trakcie daje `NIEWAZNE`.

## Ograniczenia

- Czytniki znają interfejs TypeScript, rekord Java i migracje SQL (`CREATE TABLE`, `ALTER COLUMN`). Inny format wymaga czytnika.
- Sondę pisze się dla każdej trasy osobno.
- Zdarzenie przechodzi jako plik JSON, bez brokera.
- Program porównuje tylko połączenia wymienione w trasie.

## Co pokazały próby (16.12.2026)

- Trzy podłożone niezgodności przy 23 zielonych testach w trzech projektach. Program znalazł nazwę i długość, reviewer jednostkę (grosze czytane jako złote).
- Długość powodu była `ZASLONIETA`, bo pole ginęło wcześniej. Po poprawieniu nazwy ten sam przebieg dał HTTP 500.
- Reviewer znalazł dwie niezgodności, których nikt nie podłożył: zaokrąglanie ułamka grosza w bazie i brak limitu numeru zamówienia. Drugą wykrywa od 0.22.1 program, bo to długość pola.
- Trzy sesje reviewera kosztowały 1,27 USD. Czwarty przebieg: werdykt `OK`.
