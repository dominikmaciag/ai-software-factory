---
name: testy-java
description: Uruchomienie testów Maven przez skrypt fabryki, który zapisuje rekord dowodu (numer D-NNNN) i oddaje wynik w jednej linii JSON. Użyj zawsze, gdy masz uruchomić testy i podać ich wynik w raporcie.
allowed-tools: Bash(node ${CLAUDE_SKILL_DIR}/scripts/testy.mjs*), Bash(./mvnw test), Bash(.\mvnw.cmd test)
---

Procedura testów (nie improwizuj formatu, nie czytaj logu Mavena do kontekstu):

1. Uruchom skrypt: `node ${CLAUDE_SKILL_DIR}/scripts/testy.mjs`. Skrypt sam uruchamia wszystkie testy projektu przez runner bramek fabryki, odczytuje kod wyjścia i raporty z tego uruchomienia, zapisuje rekord dowodu i wypisuje jedną linię JSON: `{"tests":N,"failures":F,"errors":E,"skipped":S,"status":"PASS|FAIL","exit":K,"dowod":"D-NNNN",...}`. Nie dopisuj `| tail`, `; echo $?` ani przekierowań: polityka je odrzuci.
2. W raporcie podaj dokładnie:
```
WYNIK TESTÓW: <linia JSON ze skryptu>
DOWÓD: D-NNNN -> Tests run: N, Failures: F, Errors: E, exit K
```
3. Liczb i numeru rekordu nie przepisujesz z pamięci ani z wcześniejszego uruchomienia: bierzesz je z ostatniej linii JSON. Fabryka porównuje raport z rekordem; raport z innymi liczbami, z rekordem sprzed ostatniej zmiany kodu albo bez numeru rekordu jest odrzucany.
4. Po każdej zmianie kodu uruchom skrypt ponownie: rekord dotyczy dokładnie tej wersji plików, na której testy się wykonały.
5. `./mvnw test` możesz uruchomić sam, żeby szybko coś sprawdzić w trakcie pracy, ale taki przebieg nie zostawia rekordu i nie jest dowodem.
6. Status `BRAK_RAPORTOW` znaczy, że testy się nie uruchomiły (na przykład błąd kompilacji), a `BRAK_FABRYKI`, że sesja nie została otwarta przez fabrykę. W obu przypadkach wpisz to w BLOKADY i nie zgaduj wyniku.
