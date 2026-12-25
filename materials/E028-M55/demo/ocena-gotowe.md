# Protokol odbioru: MAG-9

Projekt: magazyn-demo · wydanie fabryki 0.28.0 · definicja: dod/zadanie.json · ocena z 2026-12-25 02:59

**Wynik: GOTOWE · 12 z 12 warunkow**

Zadanie: Stan minimalny osobno dla towaru: metody ustawMinimum(String sku, int minimum) i braki() w StanMagazynowyService. Wymagania: docs/stan-minimalny.md, testy wymagania: StanMinimalnyTest. Kryteria akceptacji to dokladnie piec zachowan z testow StanMinimalnyTest.

## Kryteria

| Warunek | Wynik | Podstawa |
|---|---|---|
| kryteria-z-testem | SPELNIONY | 5 z 5 kryteriow: test wykonany, rekord wazny; ocen z czytania kodu 0; macierz audytu 5 TAK |
| kryteria-policzone | SPELNIONY | analiza 5 · tester 5 PASS, 0 FAIL |

## Raporty

| Warunek | Wynik | Podstawa |
|---|---|---|
| raport-analiza | SPELNIONY | raport przyjety · zalozenia 6 · kryteria 5 · pliki 3 · self-review 4 OK |
| raport-implementacja | SPELNIONY | raport przyjety · zmienione_pliki 1 · testy 20/0/0 D-0002 · self-review 4 OK |
| raport-bramki | SPELNIONY | 6 z 6 bramek PASS: kompilacja, testy, architektura, styl, sekrety, zakres |
| raport-testy | SPELNIONY | raport przyjety · kryteria 5 · testy 20/0/0 D-0007 · self-review 3 OK |
| raport-review | SPELNIONY | werdykt OK · recenzje 3 · uwagi 0 |
| raport-master | SPELNIONY | ZATWIERDZONE · claude-opus-5-5 · wysilek xhigh zmierzony · punkty 28 |
| dowody-wazne | SPELNIONY | WAZNE · potwierdzone 15 · ocena 0 · niewazne 0 · rekordow 11 |
| jedna-wersja | SPELNIONY | bramki, dowody, review i master review: drzewo a4a370202039 · na dysku to samo |

## Blokery

| Warunek | Wynik | Podstawa |
|---|---|---|
| blokery-zamkniete | SPELNIONY | 8 spraw, kazda zamknieta decyzja czlowieka z powodem |
| decyzje-zapisane | SPELNIONY | zgoda na implementacje: 1 z plikiem · decyzje w checkpoincie: 0 · decyzje w rejestrze spraw: 8 · kazda z powodem |

## Decyzje czlowieka

- zgoda na stan implementacja: 2026-12-25 02:37 (sesja b62ffbac)
- sprawa C1 (czlowiek): Decyzja kierownika: czy towar z minimum, ktorego nigdy nie przyjeto, jest brakiem
  - zamknieta 2026-12-25 02:58 · powod: Kierownik magazynu: taki towar jest brakiem, minimum ustawia sie po to, zeby towar byl
- sprawa Z1 (analiza:analiza): Dokument docs/stan-minimalny.md twierdzi, że każdy punkt ma test, ale punkt 1 (kolejne ustawMinimum zastępuje poprzednią wartość) nie ma testu w StanMinimalnyTest; kryteria wyprowadzono z pięciu testów, a nadpisanie traktuję jako wymaganie z dokumentu, nie szóste kryterium.
  - zamknieta 2026-12-25 02:58 · powod: Racja, nadpisanie minimum nie ma testu. Dopisze go jako osobne wymaganie
- sprawa Z2 (analiza:analiza): Punkt czekający na decyzję w docs/stan-minimalny.md: towar z ustawionym minimum, który nigdy nie był przyjęty, nie jest objęty kryteriami (brak testu, kierownik nie odpowiedział); implementacja nie ma tego rozstrzygać sama, naturalne zachowanie (stan 0 = brak przy minimum > 0) nie jest zatwierdzone.
  - zamknieta 2026-12-25 02:58 · powod: Kierownik magazynu: taki towar jest brakiem, minimum ustawia sie po to, zeby towar byl
- sprawa Z3 (analiza:analiza): braki() zwraca List<String> (jak doZamowienia()), bo testy używają containsExactly i isEmpty.
  - zamknieta 2026-12-25 02:57 · powod: Zgoda: lista kodow towarow, tak jak w doZamowienia
- sprawa Z4 (analiza:analiza): Towar bez ustawionego minimum nie jest brakiem w braki(), bo osobny próg 10 obsługuje doZamowienia(); żaden test tego nie sprawdza.
  - zamknieta 2026-12-25 02:57 · powod: Zgoda: bez minimum towaru pilnuje tylko prog 10
- sprawa Z5 (analiza:analiza): Walidacja ujemnego minimum odbywa się przed jakimkolwiek zapisem, tak jak w przyjmij i wydaj; test wymaga tylko wyjątku.
  - zamknieta 2026-12-25 02:57 · powod: Zgoda: bledne minimum nie moze niczego zapisac
- sprawa Z6 (analiza:analiza): git status jest czysty wg migawki z początku sesji; analityk nie miał narzędzia do ponownego sprawdzenia.
  - zamknieta 2026-12-25 02:57 · powod: Sprawdzilem sam: przed startem git status byl czysty
- sprawa R1 (rola:developer): brak. Uwaga: punkt „minimum ustawione, towar nigdy nieprzyjęty” czeka na decyzję kierownika. Implementacja używa `stan(sku)`, które dla nieprzyjętego towaru zwraca 0. W efekcie taki towar z minimum większym od 0 jest dziś brakiem. Tak wyszło z użytego `stan(sku)`, a nie z decyzji. Nie ma na to testu. Gdy kierownik zdecyduje inaczej, trzeba będzie zmienić `braki()`.
  - zamknieta 2026-12-25 02:58 · powod: Kierownik magazynu: taki towar jest brakiem, minimum ustawia sie po to, zeby towar byl

Oceny nie przechowujemy jako flagi: liczy ja `node scripts/asf.mjs dod MAG-9` za kazdym razem z plikow.
