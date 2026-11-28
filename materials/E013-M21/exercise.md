# Ćwiczenie E013 — podłączenie jednym poleceniem

Cel: zamienić własną listę ręcznych kroków w jedno polecenie, które kończy się sprawdzeniem.

## 1. Wypisz kroki

Przypomnij sobie, jak ostatnio podłączałeś nowe repozytorium do pracy z agentem. Wypisz wszystko, co zrobiłeś ręcznie: pliki, wpisy, instalacje, sprawdzenia. Zaznacz kroki, które zdarzyło Ci się pominąć.

## 2. Napisz szablon opisu projektu

Dla swojej technologii przygotuj krótki `CLAUDE.md` (do około 30 linii):

- jak zbudować projekt i jak uruchomić testy,
- trzy lub cztery zasady, które obowiązują zawsze,
- skąd pochodzą role i skille (jeśli używasz paczek).

Zostaw w nim jedno pole do wypełnienia, na przykład nazwę projektu.

## 3. Połącz kroki w jedno polecenie

Skrypt ma:

1. sprawdzić dane wejściowe i **niczego nie zmieniać**, jeśli coś się nie zgadza,
2. dodać plik opisu z szablonu, o ile go nie ma,
3. zapisać projekt tam, gdzie trzymasz listę projektów,
4. na końcu uruchomić testy projektu i wypisać wynik każdego kroku.

Uruchom go dwa razy pod rząd. Drugie uruchomienie nie powinno niczego zmienić.

## 4. Sprawdź odmowę

Podaj nazwę albo klucz, który już istnieje. Po odmowie uruchom `git status` w projekcie i w repozytorium z listą projektów: oba powinny być czyste.

## Pytania kontrolne

- Który krok Twojego polecenia odpowiada próbie startowej i co dokładnie sprawdza?
- Co stanie się z projektem, jeśli skrypt przerwie pracę po trzecim kroku?
- Dlaczego role i skille nie powinny leżeć w katalogu projektu?
