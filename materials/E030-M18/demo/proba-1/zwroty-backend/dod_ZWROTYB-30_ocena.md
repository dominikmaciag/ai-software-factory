# Protokol odbioru: ZWROTYB-30

Projekt: zwroty-backend · wydanie fabryki 0.29.1 · definicja: dod/zadanie.json · ocena z 2026-12-25 05:12

**Wynik: GOTOWE · 12 z 12 warunkow**

Zadanie: Historia zwrotow zamowienia: GET /api/zwroty wedlug docs/api.md i testu HistoriaZwrotowApiTest

## Kryteria

| Warunek | Wynik | Podstawa |
|---|---|---|
| kryteria-z-testem | SPELNIONY | 9 z 9 kryteriow: test wykonany, rekord wazny; ocen z czytania kodu 0; macierz audytu 9 TAK |
| kryteria-policzone | SPELNIONY | analiza 9 · tester 9 PASS, 0 FAIL |

## Raporty

| Warunek | Wynik | Podstawa |
|---|---|---|
| raport-analiza | SPELNIONY | raport przyjety · zalozenia 9 · kryteria 9 · pliki 4 · self-review 4 OK |
| raport-implementacja | SPELNIONY | raport przyjety · zmienione_pliki 4 · testy 28/0/0 D-0002 · self-review 4 OK |
| raport-bramki | SPELNIONY | 6 z 6 bramek PASS: kompilacja, testy, architektura, styl, sekrety, zakres |
| raport-testy | SPELNIONY | raport przyjety · kryteria 9 · testy 31/0/0 D-0018 · self-review 3 OK |
| raport-review | SPELNIONY | werdykt OK · recenzje 3 · uwagi 0 |
| raport-master | SPELNIONY | ZATWIERDZONE · claude-opus-5-5 · wysilek xhigh zmierzony · punkty 28 |
| dowody-wazne | SPELNIONY | WAZNE · potwierdzone 19 · ocena 0 · niewazne 0 · rekordow 22 |
| jedna-wersja | SPELNIONY | bramki, dowody, review i master review: drzewo 68cf6343cda0 · na dysku to samo |

## Blokery

| Warunek | Wynik | Podstawa |
|---|---|---|
| blokery-zamkniete | SPELNIONY | 10 spraw, kazda zamknieta decyzja czlowieka z powodem |
| decyzje-zapisane | SPELNIONY | zgoda na implementacje: 1 z plikiem · decyzje w checkpoincie: 3 · decyzje w rejestrze spraw: 10 · kazda z powodem |

## Decyzje czlowieka

- zgoda na stan implementacja: 2026-12-25 04:44 (sesja e5e20b5c)
- odblokuj poprawka: 2026-12-25 04:58 · powod: Dopisalem brakujace testy wymagania: komunikat 400, stary adres po id, dokladnosc kwot. Kod bez zmian.
- odblokuj poprawka: 2026-12-25 05:02 · powod: Dopisalem brakujace testy wymagania: komunikat 400 i stary adres po id. Kod bez zmian.
- zalatwione: 2026-12-25 05:02 · powod: Dopisalem brakujace testy wymagania: komunikat 400 i stary adres po id. Kod bez zmian.
- sprawa Z1 (analiza:analiza): Kolejność zgłoszenia oznacza rosnące id (ORDER BY id), bo tabela nie ma kolumny z datą zgłoszenia.
  - zamknieta 2026-12-25 05:12 · powod: Zgoda, te ustalenia sa teraz zapisane w kontrakcie docs/api.md i maja testy
- sprawa Z2 (analiza:analiza): Numer z zapytania nie jest przycinany (trim): sama spacja daje 400, a numer ze spacjami po bokach jest traktowany dosłownie, zgodnie z regułą isBlank z zarejestruj.
  - zamknieta 2026-12-25 05:12 · powod: Zgoda, te ustalenia sa teraz zapisane w kontrakcie docs/api.md i maja testy
- sprawa Z3 (analiza:analiza): Długość 30 znaków jest dozwolona, a 31 daje 400, zgodnie z MAKS_DLUGOSC_NUMERU w ZwrotService.
  - zamknieta 2026-12-25 05:12 · powod: Zgoda, te ustalenia sa teraz zapisane w kontrakcie docs/api.md i maja testy
- sprawa Z4 (analiza:analiza): Brak parametru obsługuje @RequestParam(required = false) z walidacją w serwisie, żeby 400 miał tekstowy komunikat (domyślny wyjątek Springa go nie daje).
  - zamknieta 2026-12-25 05:12 · powod: Zgoda, te ustalenia sa teraz zapisane w kontrakcie docs/api.md i maja testy
- sprawa Z5 (analiza:analiza): Pole powod równe null w bazie (kolumna nullable) jest zwracane jako pusty tekst, bo kontrakt mówi, że może być pusty. Test tego nie pokrywa.
  - zamknieta 2026-12-25 05:12 · powod: Zgoda, te ustalenia sa teraz zapisane w kontrakcie docs/api.md i maja testy
- sprawa Z6 (analiza:analiza): Kwota w JSON zachowuje skalę 2 dzięki NUMERIC(12,2) i serializacji BigDecimal przez Jacksona, więc konfiguracja Jacksona nie wymaga zmian.
  - zamknieta 2026-12-25 05:12 · powod: Zgoda, te ustalenia sa teraz zapisane w kontrakcie docs/api.md i maja testy
- sprawa Z7 (analiza:analiza): Suma ma zawsze skalę 2 (setScale(2)), także dla pustej listy (BigDecimal.ZERO.setScale(2)).
  - zamknieta 2026-12-25 05:12 · powod: Zgoda, te ustalenia sa teraz zapisane w kontrakcie docs/api.md i maja testy
- sprawa Z8 (analiza:analiza): Numer w odpowiedzi jest dosłownie numerem z zapytania.
  - zamknieta 2026-12-25 05:12 · powod: Zgoda, te ustalenia sa teraz zapisane w kontrakcie docs/api.md i maja testy
- sprawa Z9 (analiza:analiza): Zadanie w zwroty-frontend nie jest potrzebne, bo kontrakt w docs/api.md jest już uzgodniony.
  - zamknieta 2026-12-25 05:12 · powod: Ekran powstaje osobnym zadaniem we frontendzie, a brakujace testy dopisalem sam
- sprawa R1 (rola:developer): brak. Brakujące testy dla K5 (komunikat 400) i K8 (`GET /{id}`) może dopisać tylko człowiek w src/test.
  - zamknieta 2026-12-25 05:12 · powod: Ekran powstaje osobnym zadaniem we frontendzie, a brakujace testy dopisalem sam

Oceny nie przechowujemy jako flagi: liczy ja `node scripts/asf.mjs dod ZWROTYB-30` za kazdym razem z plikow.
