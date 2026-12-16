# Ćwiczenie E020 — piąty punkt odprawy

## 1. Dopisz punkt do kontraktu

W `orchestrator/kontrakty/reviewer.json` dodaj do `samokontrola` punkt `uwaga-ma-poprawke` („każda uwaga ma propozycję zmiany: plik, linia, co zamienić na co”). Uruchom `node scripts/pack.mjs` i `node scripts/doctor.mjs` (sprawdzenie 8j). Karta roli bierze listę z kontraktu przy pakowaniu? Nie: sprawdź, gdzie jeszcze trzeba dopisać punkt (`.claude/agents/reviewer.md`, `.claude/agents/angular/reviewer.md`) i zrób to, żeby rola znała nowy wymóg.

## 2. Zobacz zawrócenie

W sesji `-p` zleć reviewerowi przegląd dowolnej zmiany (najpierw `asf gates`, bo hook z E019 wymaga świeżych bramek, i self-review testera albo checkpoint, bo hook `handoff` tego wymaga; najprościej: przez silnik na małym zadaniu). Zapisz z dziennika audytu wpis `samokontrola` z `braki` zawierającymi `uwaga-ma-poprawke` i drugi wpis po dopełnieniu.

## 3. Rozbieżność w silniku

Uruchom zadanie, w którym developer odhaczy `testy-uruchomione: OK`, a bramka `testy` da FAIL (np. dodaj test, który nie przejdzie, po implementacji). Pokaż wpis `rozbieznosc` w checkpoincie z dwoma twierdzeniami: `testy.status` i `self-review developera`.

## 4. Pytanie (do notatki)

Self-review sprawdza kompletność i dowód, nie prawdę. Które punkty z czterech list da się sprawdzić kodem (bramką), a które naprawdę wymagają innej roli? Zaznacz je: to lista na E021.
