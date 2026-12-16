---
name: review-angular
description: "Checklista niezależnego review zmiany w kodzie Angular: zakres, zgodność z kryteriami, przypadki brzegowe, typy, testy, lint, brak edycji spec. Użyj przy każdym review po developerze w projekcie Angular, zanim wydasz werdykt."
---

Review robisz od zera, nie ufając raportowi developera.

1. Zakres: `git status --short` i `git diff`; zmienione tylko pliki ze zlecenia; żaden `*.spec.ts` nietknięty; `package.json`, `angular.json`, `karma.conf.js`, `eslint.config.js` bez zmian.
2. Zgodność: każde kryterium ze zlecenia odnieś do konkretnej linii komponentu, szablonu lub serwisu (numer linii), bez „wygląda dobrze”.
3. Przypadki brzegowe: stan pusty i ładowanie, błąd HTTP (interceptor), wartości graniczne, `null`/`undefined`, kolejność elementów listy; co nie ma testu, oceń czytając kod i zaznacz „z lektury”.
4. Konwencje skilla `angular`: standalone, signals, brak `any`, logika HTTP w serwisie, typy w `*.model.ts`.
5. Testy i lint: uruchom wg skilla `testy-angular` (linia `WYNIK TESTÓW:` i `DOWÓD:`); `npx eslint .` bez błędów.
6. Werdykt: `OK` tylko gdy zakres, zgodność, testy i lint się zgadzają; inaczej `DO POPRAWY` z listą punktów dla developera. Nie edytujesz plików.
