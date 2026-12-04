# Ćwiczenie E019 — siódma śluza

## 1. Dodaj bramkę tylko w definicji

W `orchestrator/guardians/bramki.json` dopisz do profilu `java-spring` siódmą bramkę, jedną z dwóch:

- `zaleznosci`: `{ "id": "zaleznosci", "typ": "polecenie", "opis": "zaleznosci zadeklarowane = uzywane", "mvn": ["-q", "dependency:analyze", "-DfailOnWarning=true"] }`
- albo własny skaner `todo.mjs` (`typ: "skrypt"`): FAIL, gdy w zmienionych plikach pojawi się `TODO` albo `FIXME` bez numeru zgłoszenia.

Uruchom `node scripts/doctor.mjs` (sprawdzenie 8i) i `asf gates <projekt> --tylko zaleznosci`. Pokaż jeden FAIL i jeden PASS z dowodem.

## 2. Słowo przeciwko dowodowi u siebie

Weź dowolny raport roli z własnego dziennika audytu (`runtime/<projekt>/audyt/*.jsonl`, wpisy `SubagentStop`) i wypisz z niego trzy twierdzenia. Dla każdego wskaż, która bramka je sprawdza, a które nie ma bramki. To drugie jest listą zadań na następne odcinki.

## 3. Hook

Zmień jeden plik w projekcie po uruchomieniu bramek i spróbuj w sesji `-p` zlecić review. Zapisz dokładny powód odmowy i hash drzewa z komunikatu. Potem uruchom bramki i powtórz.

## 4. Pytanie (do notatki)

Bramka `zakres` korzysta z listy plików z analizy. Co zrobić, gdy developer słusznie musi dotknąć pliku spoza listy? Zaproponuj regułę, która nie osłabia bramki (podpowiedź: nowa decyzja człowieka, nie cicha zgoda).
