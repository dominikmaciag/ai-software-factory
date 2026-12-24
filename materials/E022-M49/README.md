# E022 · Cross-Domain Review

Level 2 · Professional · moduł M49 · kod: `orchestrator/` @ tag `E022` (wydania `v0.22.0`–`v0.22.2`), `projects/zwroty-frontend`, `projects/zwroty-backend`, `projects/zamowienia-demo` @ tag `E022`

## O czym jest odcinek

Klient prosi o zwrot 149,99 zł, strona odpowiada „Zwrot przyjęty.”, a system zamówień zapisuje 14 999 zł. W tym czasie 23 testy w trzech projektach są zielone. Jedziemy z jednym zwrotem przez pięć przystanków i sprawdzamy, co zmienia się po drodze. Trzy niezgodności są podłożone ręcznie.

| Przystanek | Projekt | Co się dzieje z danymi |
|---|---|---|
| formularz | `zwroty-frontend` | wysyła pole `powod`, do 200 znaków |
| API | `zwroty-backend` | czeka na `powodZwrotu`, nieznane pole pomija bez błędu |
| baza | `zwroty-backend` | kolumna `powod VARCHAR(50)` |
| zdarzenie | `zwroty-backend` | kwota przeliczona na grosze |
| zamówienia | `zamowienia-demo` | czyta tę samą liczbę jako złote |

## Jak to działa

1. Trasa jest zapisana w jednym pliku: przystanki, miejsca w kodzie i połączenia nadawcy z odbiorcą.
2. Program czyta interfejs TypeScript, rekordy Javy i migracje SQL, a potem porównuje nazwę pola, klasę typu i długość. Model tu nie pracuje.
3. Reviewer dostaje kopię wszystkich projektów trasy, tylko do odczytu, i pytanie o znaczenie wartości. Ma `Read`, `Grep` i `Glob`.
4. Sonda wypełnia prawdziwy formularz w Chrome i odczytuje wartości na kolejnych przystankach.
5. Werdykt liczy kod. `OK` wymaga, żeby przykład z trasy doszedł do końca bez zmian.

| Status niezgodności | Skąd się bierze |
|---|---|
| `POTWIERDZONA` | wartość na przystanku docelowym jest inna niż wpisana albo zwrot został odrzucony |
| `OBALONA` | wartość doszła bez zmian |
| `ZASLONIETA` | pole ginie wcześniej na trasie, więc tej niezgodności nie da się jeszcze sprawdzić |
| `DO_CZLOWIEKA` | brak sondy albo sonda nie wpisuje tego pola |

## Gdzie to jest w kodzie

| Plik | Co robi |
|---|---|
| `trasy/zwroty/trasa.json` | przystanki, połączenia, przykład danych |
| `trasy/zwroty/wymaganie.json` | wymaganie ZWROT-1 i kryteria |
| `trasy/zwroty/sonda.mjs` | prawdziwy przebieg: Chrome, backend, plik zdarzenia, odbiorca |
| `sdk/spojnosc.mjs` | czytniki kontraktów, porównanie, sesja reviewera, statusy, werdykt |
| `review/spojnosc.json` | prompt i pytanie reviewera |
| `docs/decisions/0022-spojnosc-miedzy-projektami.md` | dlaczego tak |

Polecenie: `node scripts/asf.mjs spojnosc zwroty`. Z `--tylko-program --bez-sondy` działa w świeżej kopii bez `npm install`.

## Co wyszło

| Przebieg | Wynik | Koszt | Dowód |
|---|---|---|---|
| bramki przed review | PASS w trzech projektach, testy 4 + 7 + 12 | 0 | `demo/bramki-przed.txt` |
| 1: stan z podłożonymi niezgodnościami | program: nazwa i długość; reviewer: grosze i zaokrąglenie; 3 potwierdzone, 1 zasłonięta | 0,43 USD | `demo/przebieg1.txt` |
| 2: poprawiona tylko nazwa pola | długi powód kończy się HTTP 500, kwota nadal 14999 | 0 | `demo/przebieg2.txt` |
| 3: po trzech poprawkach | reviewer: numer zamówienia dłuższy niż 30 znaków daje HTTP 500 | 0,47 USD | `demo/przebieg3.txt` |
| 4: po wszystkich poprawkach | werdykt `OK`, 149.99 i powód na każdym przystanku | 0,37 USD | `demo/przebieg4.txt` |
| ćwiczenie w czystej kopii | waluta ginie na bazie, werdykt `DO_CZLOWIEKA` | 0 | `demo/cwiczenie-czysta-kopia.txt` |

Zrzuty formularza z Chrome są w `demo/zrzuty/`. Dwóch niezgodności nikt nie podłożył: zaokrąglenia 149.999 do 150 i braku limitu numeru zamówienia. Drugą od wersji 0.22.1 wykrywa program.

## Czego to nie załatwia

- Wynik dotyczy tylko pól i połączeń zapisanych w trasie.
- Czytniki znają interfejs TypeScript, rekord Javy i migracje SQL. Inny format wymaga nowego czytnika.
- Sondę pisze się osobno dla każdej trasy.
- Zdarzenie przechodzi tu jako plik JSON, bez brokera wiadomości.
- To trzy sesje reviewera na jednej trasie. Nie wynika z nich, jak często reviewer ma rację.
- Poprawki po review wpisał człowiek. Naprawa prowadzona przez fabrykę to temat E026.

Źródła: [Large codebases](https://code.claude.com/docs/en/large-codebases), [Permissions](https://code.claude.com/docs/en/permissions), [Sub-agents](https://code.claude.com/docs/en/sub-agents).

## Ponowny przebieg 24.12.2026 (wersja 2 filmu, nagranie prawdziwego ekranu)

W wersji 2 linie „testy zielone w trzech projektach” na początku odcinka to nagranie prawdziwego terminala, na stanie z trzema podłożonymi niezgodnościami:

```
node scripts/asf.mjs gates zwroty-frontend --tylko testy    # tests 4, failures 0, errors 0
node scripts/asf.mjs gates zwroty-backend --tylko testy     # Tests run: 7, Failures: 0, Errors: 0
node scripts/asf.mjs gates zamowienia-demo --tylko testy    # Tests run: 12, Failures: 0, Errors: 0
```

Razem 23 testy zielone, a zwrot i tak ma w systemie zamówień inną kwotę. Opcja `--tylko testy` uruchamia samą bramkę testów; bez niej idą wszystkie bramki, tak jak w dniu odcinka.
