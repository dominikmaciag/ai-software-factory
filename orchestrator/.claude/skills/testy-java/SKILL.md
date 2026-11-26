---
name: testy-java
description: Uruchomienie testów Maven i raport wyniku w ustalonym formacie (JSON ze skryptu, który czyta target/surefire-reports). Użyj zawsze, gdy masz uruchomić testy i podać ich wynik w raporcie.
allowed-tools: Bash(./mvnw test), Bash(.\mvnw.cmd test), Bash(node ${CLAUDE_SKILL_DIR}/scripts/testy.mjs *)
---

Procedura testów (nie improwizuj formatu, nie czytaj 40 linii logu do kontekstu):

1. Uruchom testy w katalogu projektu: `./mvnw test` (bash) albo `.\mvnw.cmd test` (PowerShell). Nie dopisuj `| tail`, `; echo $?` ani przekierowań: polityka je odrzuci.
2. Uruchom skrypt podsumowania: `node ${CLAUDE_SKILL_DIR}/scripts/testy.mjs <katalog projektu>`. Skrypt czyta `target/surefire-reports/*.xml` i wypisuje jedną linię JSON: `{"tests":N,"failures":F,"errors":E,"skipped":S,"status":"PASS|FAIL","klasy":[...]}`. Skrypt jest wykonywany, nie ładowany: do kontekstu wraca tylko ta linia.
3. W raporcie podaj dokładnie:
```
WYNIK TESTÓW: <linia JSON ze skryptu>
DOWÓD: ./mvnw test -> Tests run: N, Failures: F, Errors: E (status z JSON)
```
4. Jeśli skrypt zgłosi brak raportów (`"status":"BRAK_RAPORTOW"`), testy się nie uruchomiły: podaj to w BLOKADY i nie zgaduj wyniku.
