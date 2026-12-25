# Eskalacja: MAG-8

**Powód:** sprawa nie dla developera: pozycja P2 sporna: Kryterium 6 i zakres: git status --short pokazuje tylko StanMagazynowyService.java, README.md i DoZamowieniaTest.java nie mają zmian w drzewie roboczym, więc nie ma czego naprawiać; testów nie edytowano..

Pętla poprawek zatrzymała się po rundzie 1 (limit 2) i oddaje sprawę człowiekowi. Katalog projektu zostaje taki, jaki jest po ostatniej rundzie.

## Rundy

| runda | wyzwalacz | lista | próby poprawki | wynik | koszt |
|---|---|---|---|---|---|
| 1 | bramki: FAIL | P1, P2 | 2 (odrzucony, odrzucony) | NIEUDANA | 0.42 USD |

Koszt pętli razem: 0.42 USD (budżet 6 USD).

## Otwarte pozycje

- **P1** (bramka:testy): bramka testy nie przechodzi: Tests run: 15, Failures: 2, Errors: 0 · exit 1
- **P2** (bramka:zakres): bramka zakres nie przechodzi: zmienione: 3 · dozwolone z analizy: 1
- do człowieka: pozycja P2 sporna: Kryterium 6 i zakres: git status --short pokazuje tylko StanMagazynowyService.java, README.md i DoZamowieniaTest.java nie mają zmian w drzewie roboczym, więc nie ma czego naprawiać; testów nie edytowano.

## Stan katalogu projektu

```
 src/main/java/pl/asf/magazyn/StanMagazynowyService.java | 12 ++++++++++++
 1 file changed, 12 insertions(+)
```

Migawka sprzed rundy 1: `petla/MAG-8/runda-1/migawka` (kopie plików i `zmiana.diff`).

## Co możesz zrobić

1. Dać pętli nowe rundy: `node scripts/asf.mjs resume MAG-8 --odblokuj`
2. Odrzucić uwagę własną decyzją (decyzja zostaje w checkpoincie): `node scripts/asf.mjs resume MAG-8 --rozstrzygnij U1=odrzucona`
3. Poprawić ręcznie i uruchomić same sprawdzenia: popraw kod, potem `node scripts/asf.mjs resume MAG-8 --odblokuj`. Pętla najpierw uruchomi testy otwartych pozycji; zielone odpadają z listy, a przy pustej liście sprawdzenia idą od bramek bez zużycia rundy.
