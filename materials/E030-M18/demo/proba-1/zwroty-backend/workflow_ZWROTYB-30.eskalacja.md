# Eskalacja: ZWROTYB-30

**Powód:** sprawa nie dla developera: pozycja P1 sporna: Kryteria 5 i 8: kod je spełnia, a opis P1 jest nieaktualny wobec obecnych testów. K5: @RequestParam(required=false) w ZwrotController.java:36. Przy null, pustym tekście i samych spacjach serwis rzuca IllegalArgumentException (ZwrotService.java:68-69), przy ponad 30 znakach w ZwrotService.java:71-72. @ExceptionHandler zwraca 400 z tekstem (ZwrotController.java:49-53). Test komunikatu 400, także bez parametru, jest w HistoriaZwrotowApiTest.java:88-94 (linia 91: isNotBlank().doesNotStartWith("{")). K8: @GetMapping bez segmentu (ZwrotController.java:35) i @GetMapping("/{id}") (ZwrotController.java:44-47) się nie kolidują. Test GET /api/zwroty/{id} jest w HistoriaZwrotowApiTest.java:114-124 (linia 120), więc stwierdzenie, że grep daje 0 trafień, jest nieprawdziwe. Ewentualne dalsze luki w testach może uzupełnić tylko człowiek (CLAUDE.md: naprawiamy src/main, nie testy). Kodu nie zmieniono..

Pętla poprawek zatrzymała się po rundzie 2 (limit 3) i oddaje sprawę człowiekowi. Katalog projektu zostaje taki, jaki jest po ostatniej rundzie.

## Rundy

| runda | wyzwalacz | lista | próby poprawki | wynik | koszt |
|---|---|---|---|---|---|
| 1 | master: POPRAWKI | P1 | 1 (odrzucony) | NIEUDANA | 0.56 USD |
| 2 | poprawka: odblokowanie przez czlowieka | P1 | 1 (odrzucony) | NIEUDANA | 0.38 USD |

Koszt pętli razem: 0.94 USD (budżet 6.5583 USD).

## Otwarte pozycje

- **P1** (master:punkt-testy-jednostkowe): punkt testy-jednostkowe: Kryteria 1, 2, 4, 6 i 7 mają przechodzące testy (surefire). Kryterium 8: GET /api/zwroty/{id} nie ma żadnego testu (grep '/api/zwroty/' w src/test daje 0 trafień). Kryterium 5: test nie sprawdza komunikatu 400 (HistoriaZwrotowApiTest.java:72-78). Testów nie wolno zmieniać developerowi, a kod spełnia te części, więc luka nie blokuje.
- do człowieka: pozycja P1 sporna: Kryteria 5 i 8: kod je spełnia, a opis P1 jest nieaktualny wobec obecnych testów. K5: @RequestParam(required=false) w ZwrotController.java:36. Przy null, pustym tekście i samych spacjach serwis rzuca IllegalArgumentException (ZwrotService.java:68-69), przy ponad 30 znakach w ZwrotService.java:71-72. @ExceptionHandler zwraca 400 z tekstem (ZwrotController.java:49-53). Test komunikatu 400, także bez parametru, jest w HistoriaZwrotowApiTest.java:88-94 (linia 91: isNotBlank().doesNotStartWith("{")). K8: @GetMapping bez segmentu (ZwrotController.java:35) i @GetMapping("/{id}") (ZwrotController.java:44-47) się nie kolidują. Test GET /api/zwroty/{id} jest w HistoriaZwrotowApiTest.java:114-124 (linia 120), więc stwierdzenie, że grep daje 0 trafień, jest nieprawdziwe. Ewentualne dalsze luki w testach może uzupełnić tylko człowiek (CLAUDE.md: naprawiamy src/main, nie testy). Kodu nie zmieniono.

## Stan katalogu projektu

```
 .../java/pl/asf/zwroty/domena/ZwrotService.java    | 32 ++++++++++++++++++----
 .../java/pl/asf/zwroty/web/ZwrotController.java    | 12 ++++++++
 2 files changed, 38 insertions(+), 6 deletions(-)
```

Migawka sprzed rundy 2: `petla/ZWROTYB-30/runda-2/migawka` (kopie plików i `zmiana.diff`).

## Co możesz zrobić

1. Dać pętli nowe rundy: `node scripts/asf.mjs resume ZWROTYB-30 --odblokuj`
2. Odrzucić uwagę własną decyzją (decyzja zostaje w checkpoincie): `node scripts/asf.mjs resume ZWROTYB-30 --rozstrzygnij U1=odrzucona`
3. Poprawić ręcznie i uruchomić same sprawdzenia: popraw kod, potem `node scripts/asf.mjs resume ZWROTYB-30 --odblokuj`. Pętla najpierw uruchomi testy otwartych pozycji; zielone odpadają z listy, a przy pustej liście sprawdzenia idą od bramek bez zużycia rundy.
