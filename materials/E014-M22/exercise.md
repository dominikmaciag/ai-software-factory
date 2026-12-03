# Ćwiczenie E014 — uporządkuj kontekst jednego projektu

Cel: rozdzielić to, co agent wie o Twoim projekcie, na trzy poziomy i sprawdzić, że nie dostaje niczego cudzego.

## 1. Zawsze: skróć opis projektu

Policz linie w `CLAUDE.md`. Zostaw w nim tylko to, co dotyczy każdego zadania: jak budować, jak testować, kilka zasad ogólnych. Cel: poniżej 50 linii.

## 2. Przy pliku: przenieś zasady dla części kodu

Wybierz jedną zasadę, która dotyczy tylko fragmentu kodu (na przykład warstwy danych albo testów). Przenieś ją do `.claude/rules/<nazwa>.md` z polem `paths`:

```markdown
---
paths:
  - "src/main/java/**/repository/**/*.java"
---
```

Uruchom sesję, otwórz pasujący plik i sprawdź poleceniem `/context all`, czy reguła weszła. Potem uruchom nową sesję, nie otwieraj takiego pliku i sprawdź jeszcze raz.

## 3. Na zadanie: dopisz mapę dokumentacji

Dodaj do `CLAUDE.md` sekcję „Dokumentacja” z jednym lub dwoma wskazaniami w formie „plik: kiedy czytać”. Nie wklejaj treści dokumentów. Zleć zadanie, które dotyczy jednego z nich, i sprawdź, czy agent go przeczytał.

## 4. Izolacja: sprawdź foldery nad projektem

Przejdź od folderu projektu w górę aż do dysku. W każdym folderze sprawdź, czy nie leży `CLAUDE.md`, `CLAUDE.local.md` albo `.claude/rules/`. Jeśli coś znajdziesz, zdecyduj: czy to naprawdę ma trafiać do każdego projektu poniżej?

## Dla chętnych

Dodaj hook na zdarzeniu `InstructionsLoaded`, który dopisuje do pliku jedną linię na każde załadowanie: ścieżkę i powód. Porównaj zapis z tym, co pokazuje `/context all`.

## Pytania kontrolne

- Dlaczego reguła z polem `paths` nie zastąpi zasady, która ma obowiązywać w każdym zadaniu?
- Co zobaczy sesja w projekcie B, jeśli „wspólne zasady” projektu A leżą w folderze nad oboma?
- Kto w Twoim zespole pilnuje, żeby opis projektu nie rósł?
