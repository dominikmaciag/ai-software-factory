# Eskalacja: ZWROTYF-30

**Powód:** sprawa nie dla developera: developer zglosil blokade: Bramka zakresu nie przejdzie, dopóki zmiana w src/app/zwrot/historia.component.spec.ts jest w drzewie roboczym. Człowiek musi ją zatwierdzić (commit wymagania albo poszerzenie zakresu analizy o ten plik) albo sam ją cofnąć. Żadna rola tego nie zrobi. (+1).

Pętla poprawek zatrzymała się po rundzie 2 (limit 3) i oddaje sprawę człowiekowi. Katalog projektu zostaje taki, jaki jest po ostatniej rundzie.

## Rundy

| runda | wyzwalacz | lista | próby poprawki | wynik | koszt |
|---|---|---|---|---|---|
| 1 | review: DO_CZLOWIEKA | P1 | 1 (OK) | NOWE_UWAGI | 2.08 USD |
| 2 | bramki: FAIL | P1 | 1 (odrzucony) | NIEUDANA | 0.42 USD |

Koszt pętli razem: 2.50 USD (budżet 8.0821 USD).

## Otwarte pozycje

- **P1** (bramka:zakres): bramka zakres nie przechodzi: zmienione: 7 · dozwolone z analizy: 6
- do człowieka: developer zglosil blokade: Bramka zakresu nie przejdzie, dopóki zmiana w src/app/zwrot/historia.component.spec.ts jest w drzewie roboczym. Człowiek musi ją zatwierdzić (commit wymagania albo poszerzenie zakresu analizy o ten plik) albo sam ją cofnąć. Żadna rola tego nie zrobi.
- do człowieka: pozycja P1 sporna: P1 da się zamknąć tylko przez cofnięcie albo edycję src/app/zwrot/historia.component.spec.ts: git diff HEAD pokazuje tam +22 linie, czyli dwa nowe testy. Zasada repo z CLAUDE.md brzmi „Testy *.spec.ts opisują wymagania. Naprawiamy kod, nie testy”, a developer nie edytuje spec. Pierwszy nowy test (plus w numerze kodowany jako %2B) doprecyzowuje kryteria 1 i 7. Drugi (ta sama czcionka i wcięcia pola i przycisku) jest testem kryterium 12, które analiza opisała jako bez testu. Dziennik audytu poprzedniej sesji nie ma zapisu tego pliku przez żadną rolę, więc zmianę wprowadził ktoś spoza ról. Decyzja należy do człowieka: zatwierdzić wymaganie albo poszerzyć zakres o spec, albo cofnąć zmianę.

## Stan katalogu projektu

```
 src/app/app.component.ts                 |  5 +++--
 src/app/zwrot/historia.component.spec.ts | 22 ++++++++++++++++++++++
 src/app/zwrot/zwrot.model.ts             | 12 ++++++++++++
 src/app/zwrot/zwrot.service.ts           | 29 +++++++++++++++++++++++++++--
 4 files changed, 64 insertions(+), 4 deletions(-)
```

Migawka sprzed rundy 2: `petla/ZWROTYF-30/runda-2/migawka` (kopie plików i `zmiana.diff`).

## Co możesz zrobić

1. Dać pętli nowe rundy: `node scripts/asf.mjs resume ZWROTYF-30 --odblokuj`
2. Odrzucić uwagę własną decyzją (decyzja zostaje w checkpoincie): `node scripts/asf.mjs resume ZWROTYF-30 --rozstrzygnij U1=odrzucona`
3. Poprawić ręcznie i uruchomić same sprawdzenia: popraw kod, potem `node scripts/asf.mjs resume ZWROTYF-30 --odblokuj`. Pętla najpierw uruchomi testy otwartych pozycji; zielone odpadają z listy, a przy pustej liście sprawdzenia idą od bramek bez zużycia rundy.
4. Pozycję bez testu załatwić samemu (na przykład dopisać brakujący test wymagania) i zdjąć ją z listy: `node scripts/asf.mjs resume ZWROTYF-30 --odblokuj --zalatwione P1 --powod "<co zrobiłeś>"`. Sprawdzenia idą wtedy od bramek, a decyzja zostaje w checkpoincie.
