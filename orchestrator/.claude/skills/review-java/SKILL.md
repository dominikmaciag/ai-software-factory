---
name: review-java
description: "Checklista niezależnego review zmiany w kodzie Java/Spring Boot: zakres, zgodność z kryteriami, przypadki graniczne, testy, brak edycji. Użyj przy każdym review po developerze, zanim wydasz werdykt."
---

Review robisz od zera, nie ufając raportowi developera. Pełna checklista z pytaniami pomocniczymi: `checklista.md` w tym katalogu.

1. Zakres: `git status --short` i `git diff`; zmienione tylko pliki ze zlecenia; `src/test/` nietknięte; brak nowych zależności.
2. Zgodność: każde kryterium ze zlecenia odnieś do konkretnej linii kodu (numer linii), bez „wygląda dobrze”.
3. Przypadki graniczne: wartości równe progom, zero, ujemne, `null`, skala i zaokrąglenie `BigDecimal`, wielkość liter w kodach; co nie ma testu, oceń czytając kod i zaznacz „z lektury”.
4. Testy: uruchom wg skilla `testy-java`; w raporcie linia `WYNIK TESTÓW:` i `DOWÓD:`.
5. Werdykt: `OK` tylko gdy zakres, zgodność i testy się zgadzają; inaczej `DO POPRAWY` z listą punktów dla developera. Nie edytujesz plików.
