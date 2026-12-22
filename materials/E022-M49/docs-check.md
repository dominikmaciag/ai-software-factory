# Docs-check E022 (M49) — Cross-Domain Review

Data: 16.12.2026. Źródło: code.claude.com/docs, pobrane w Markdownie tego dnia.

## Twierdzenia z dokumentacji

| # | Twierdzenie | Źródło | Co z tego w odcinku |
|---|---|---|---|
| 1 | Claude uruchomiony w jednym pakiecie czyta i edytuje pliki tylko w nim. Dostęp do sąsiedniego pakietu albo osobnego repozytorium trzeba nadać. | large-codebases, „Grant access across packages or repositories” | Powód, dla którego review jednego projektu nie widzi niezgodności z drugim. |
| 2 | Dostęp daje `additionalDirectories` albo `--add-dir`. Daje on odczyt i edycję. | large-codebases | My nie poszerzamy dostępu do projektów. Reviewer dostaje kopię tylko do odczytu, jak w E021. |
| 3 | `additionalDirectories` nie ładuje `CLAUDE.md` z tamtego katalogu. | large-codebases, memory | Zasady drugiego projektu trzeba podać jawnie. |
| 4 | Zmiana schematu, przy której trzeba znaleźć wszystkich czytających stary kształt, to przykład zadania na wyższy poziom wysiłku. | best-practices | Uzasadnienie tematu. |
| 5 | Zmiany obejmujące frontend, backend i testy to jeden z głównych przypadków dla zespołów agentów. Zespół kosztuje wyraźnie więcej tokenów. | agent-teams | Alternatywa, której nie wybieramy: potrzebne jest porównanie, nie rozmowa. |
| 6 | Code Review czyta diff i otaczający kod, ale go nie buduje i nie uruchamia. | code-review, „What a review can access” | U nas niezgodność musi potwierdzić przebieg. |

Porównywarka kontraktów, „przystanek” i „przesyłka” to nazwy z kursu. Dokumentacja Claude Code nie opisuje takiego mechanizmu.

## Wynik sprawdzenia przebiegiem (16.12.2026, orkiestrator 0.22.0 i 0.22.1)

1. `asf new-product zwroty` utworzył działającą parę: backend 4 testy, frontend 3 testy, oba PASS (`evidence/new-product.txt`).
2. Z trzema podłożonymi niezgodnościami testy są zielone: 4 + 7 + 12 = 23, bramki PASS w trzech projektach (`evidence/bramki-przed.txt`). W `zamowienia-demo` brakowało testu architektury z E019 i bramka padała, test został dopisany przed przebiegiem.
3. Program znalazł nazwę (`zwrot.model.ts:4` i `ZwrotRequest.java:5`) oraz długość (200 i 50, `V1__zwroty.sql:5`). Jednostki nie znalazł.
4. Reviewer znalazł jednostkę w 40 s za 0,43 USD. Znalazł też dwie niezgodności, których nikt nie podłożył: zaokrąglenie 149.999 do 150 w bazie i numer zamówienia dłuższy niż 30 znaków (HTTP 500). To trzy sesje na jednej trasie, nie pomiar skuteczności.
5. Spring Boot 4.2 pomija nieznane pole w JSON: API odpowiada 201, powód jest `null`, strona pokazuje „Zwrot przyjęty.” (`evidence/zrzuty/przebieg1-formularz-po.png`).
6. Długość powodu miała status `ZASLONIETA`. Po poprawieniu samej nazwy ten sam przebieg dał HTTP 500 (`evidence/przebieg2.txt`).
7. Czwarty przebieg: werdykt `OK`, 149.99 i powód na każdym przystanku (`evidence/przebieg4.txt`). Poprawki wpisane ręcznie, naprawa po review to temat E026.
8. Ćwiczenie sprawdzone: pole `waluta` tylko w formularzu i API daje „formularz wysyla waluta, a baza nie ma takiego pola” i werdykt `DO_CZLOWIEKA` (`evidence/cwiczenie-waluta.txt`).

Nie sprawdzono: brokera wiadomości (zdarzenie to plik JSON), innych formatów kontraktu niż interfejs TypeScript, rekord Java i migracje SQL.
