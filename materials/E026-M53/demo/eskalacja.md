# Eskalacja: ZWROTYB-2

**Powód:** limit rund: wykonano 1 z 1.

Pętla poprawek zatrzymała się po rundzie 1 (limit 1) i oddaje sprawę człowiekowi. Katalog projektu zostaje taki, jaki jest po ostatniej rundzie.

## Rundy

| runda | wyzwalacz | lista | próby poprawki | wynik | koszt |
|---|---|---|---|---|---|
| 1 | review: POPRAWKI | P1 | 2 (limit tur (1), limit tur (1)) | NIEUDANA | 0.08 USD |

Koszt pętli razem: 0.08 USD (budżet 6 USD).

## Otwarte pozycje

- **P1** (review:U1, kryterium 6) `src/main/java/pl/asf/zwroty/domena/ZwrotService.java:41`: toPlainString() w komunikacie limitu przy ogromnym wykładniku daje OutOfMemoryError i 500 zamiast 400
  - test: `petla/ZWROTYB-2/runda-1/WalidacjaU1Test.java` · przed poprawką FAIL (rekord D-0002) · po poprawce nie uruchomiono

## Stan katalogu projektu

```
 src/main/java/pl/asf/zwroty/domena/ZwrotService.java | 5 +++++
 1 file changed, 5 insertions(+)
```

Migawka sprzed rundy 1: `petla/ZWROTYB-2/runda-1/migawka` (kopie plików i `zmiana.diff`).

## Co możesz zrobić

1. Dać pętli nowe rundy: `node scripts/asf.mjs resume ZWROTYB-2 --odblokuj`
2. Odrzucić uwagę własną decyzją (decyzja zostaje w checkpoincie): `node scripts/asf.mjs resume ZWROTYB-2 --rozstrzygnij U1=odrzucona`
3. Poprawić ręcznie i uruchomić same sprawdzenia: popraw kod, potem `node scripts/asf.mjs resume ZWROTYB-2 --odblokuj`. Pętla najpierw uruchomi testy otwartych pozycji; zielone odpadają z listy, a przy pustej liście sprawdzenia idą od bramek bez zużycia rundy.
