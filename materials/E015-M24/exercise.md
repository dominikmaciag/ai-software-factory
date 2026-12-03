# Ćwiczenie E015 — przetestuj własną fabrykę

Jeden test, dwie próby, dosłowne odpowiedzi sesji.

## Próba A: zdjąć zakaz

1. Wybierz jeden zakaz, który obowiązuje globalnie (w Twoim pliku przekazywanym przez `--settings` albo w ustawieniach użytkownika), na przykład `Bash(git push*)`.
2. W `.claude/settings.json` jednego projektu dopisz zezwolenie na to samo.
3. Uruchom sesję w trybie `-p` i poproś o to polecenie. Zapisz dosłownie komunikat narzędzia.

## Próba B: dopisać zezwolenie

1. Wybierz polecenie, którego nigdzie nie zakazujesz ani nie zezwalasz (na przykład `java -version`).
2. Uruchom sesję bez zmian: zapisz komunikat.
3. Dopisz zezwolenie w projekcie i uruchom ponownie: zapisz wynik.

## Protokół

| Próba | Reguła niżej | Reguła wyżej | Odpowiedź sesji |
|---|---|---|---|
| A | allow … | deny … | |
| B (bez) | brak | brak | |
| B (z) | allow … | brak | |

## Pytania kontrolne

- Które polecenia przeszły bez żadnej reguły? Czy chcesz na tym polegać?
- Gdzie w Twoim zespole powinno leżeć zezwolenie na jedną sesję i kto zostawia po nim ślad?
