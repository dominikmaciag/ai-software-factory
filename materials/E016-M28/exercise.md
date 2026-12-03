# Ćwiczenie E016 — Twój dzień w poleceniach

## 1. Zapisz dzień

Wypisz, co robisz z agentami w zwykły dzień pracy, z godzinami: podłączenie projektu, zlecenie zadania, sprawdzenie stanu, przegląd dziennika, podniesienie wersji, powrót po awarii. Każdą pozycję zapisz jako jedno polecenie, nawet jeśli dziś wykonujesz ją ręcznie.

| Godzina | Polecenie | Co dziś robisz ręcznie |
|---|---|---|
| | | |

## 2. Zrób z tego jedno wejście

Napisz skrypt `moje <polecenie>`, który dla każdego wiersza z tabeli woła istniejące narzędzie. Nie przepisuj logiki: CLI ma tylko tłumaczyć polecenia dnia na skrypty.

## 3. Upgrade i rollback

1. Zapisz, w jakiej wersji jest Twój projekt, zanim ją podniesiesz.
2. Podnieś wersję na taką, która coś psuje (możesz to zrobić celowo).
3. Zmierz, ile trwa powrót jednym poleceniem. Jeśli powrót wymaga ręcznego grzebania w ustawieniach, to jest Twoje następne zadanie.

## 4. Własna bramka

Wypisz trzy warunki, które Twoja fabryka musi spełnić, zanim dostanie nowe możliwości. Dla każdego zapisz, jaki dowód to potwierdza (plik, polecenie, identyfikator sesji). Dopisz je do `status`.

## Pytania kontrolne

- Które z Twoich poleceń zmienia stan fabryki, a które tylko czyta? Czy widać to w nazwie?
- Skąd `rollback` wie, do czego wracać?
