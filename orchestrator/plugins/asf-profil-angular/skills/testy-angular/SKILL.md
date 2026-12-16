---
name: testy-angular
description: Uruchomienie testów Angular (Karma albo Jest) i raport wyniku w ustalonym formacie (JSON ze skryptu, który czyta raport JUnit XML z reports/junit). Użyj zawsze, gdy masz uruchomić testy w projekcie Angular i podać ich wynik w raporcie.
allowed-tools: Bash(npx ng test --watch=false*), Bash(npx jest*), Bash(node ${CLAUDE_SKILL_DIR}/scripts/testy.mjs *)
---

Procedura testów (nie improwizuj formatu, nie czytaj logu Karmy do kontekstu):

1. Uruchom testy w katalogu projektu: `npx ng test --watch=false` (projekt ma w `karma.conf.js` przeglądarkę ChromeHeadless i reporter JUnit, który zapisuje `reports/junit/testy.xml`). Projekt z Jestem: `npx jest --ci` z reporterem `jest-junit`. Nie dopisuj `| tail`, `; echo $?` ani przekierowań: polityka je odrzuci.
2. Uruchom skrypt podsumowania: `node ${CLAUDE_SKILL_DIR}/scripts/testy.mjs <katalog projektu>`. Skrypt czyta `reports/junit/*.xml` i wypisuje jedną linię JSON: `{"tests":N,"failures":F,"errors":E,"skipped":S,"status":"PASS|FAIL","klasy":[...]}`. Skrypt jest wykonywany, nie ładowany: do kontekstu wraca tylko ta linia.
3. W raporcie podaj dokładnie:
```
WYNIK TESTÓW: <linia JSON ze skryptu>
DOWÓD: npx ng test --watch=false -> tests N, failures F, errors E, exit <kod> (status z JSON)
```
4. Jeśli skrypt zgłosi brak raportów (`"status":"BRAK_RAPORTOW"`), testy się nie uruchomiły (np. błąd kompilacji TypeScript albo brak przeglądarki): podaj to w BLOKADY i nie zgaduj wyniku.
