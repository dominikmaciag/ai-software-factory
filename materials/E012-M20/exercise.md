# Ćwiczenie E012 — jeden projekt albo odmowa

Cel: zbudować najmniejszy możliwy rejestr i routing dla własnych projektów. Wystarczą dwa repozytoria.

## 1. Wypisz projekty

Utwórz plik rejestru (YAML albo JSON) i przy każdym projekcie zapisz:

- katalog repozytorium,
- klucz zgłoszeń (na przykład `SKLEP`),
- ścieżkę repozytorium w systemie Git (na przykład `asf/sklep-demo`).

## 2. Sprawdź, czy rejestr jest jednoznaczny

Napisz kontrolę, która kończy się błędem, gdy:

- dwa projekty mają ten sam klucz zgłoszeń albo tę samą ścieżkę repozytorium,
- katalog jednego projektu leży w katalogu drugiego.

Dopisz na próbę trzeci projekt z powtórzonym kluczem i zobacz, czy kontrola go złapie.

## 3. Napisz routing

Skrypt przyjmuje jeden identyfikator i:

- dla numeru zgłoszenia (`KLUCZ-123`) szuka klucza w rejestrze,
- wypisuje nazwę projektu i regułę, która zadziałała (kod wyjścia 0),
- przy zerze albo wielu kandydatach wypisuje powód i kandydatów (kod wyjścia 2).

Podaj mu numer, którego rejestr nie zna, oraz numer z powtórzonym kluczem z kroku 2.

## 4. Dla chętnych: strażnik zadania

Dodaj hook `UserPromptSubmit`, który czyta pole `prompt` ze standardowego wejścia i zwraca `{"decision": "block", "reason": "…"}`, gdy w poleceniu pada numer zgłoszenia innego projektu niż ten, w którym działa sesja.

## Pytania kontrolne

- Dlaczego routing nie powinien mieć projektu domyślnego?
- Co stanie się z poleceniem, w którym pada `UTF-8`, jeśli strażnik blokuje każdy nieznany klucz?
- Kto w Twoim zespole poprawia rejestr, gdy routing odmówi?
