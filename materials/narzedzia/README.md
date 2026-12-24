# Narzędzia pomocnicze z nagrań

## kroki

`kroki.mjs` czyta strumień `claude -p --output-format stream-json --verbose` i wypisuje każdy krok pętli agenta w jednej linii: wywołanie narzędzia, jego wynik, subagenta, odmowę, a na końcu liczbę tur, czas, koszt i identyfikator sesji. Niczego nie dopisuje od siebie: każda linia to jedno zdarzenie ze strumienia, skrócone do najważniejszych pól. Tego narzędzia używają nagrania terminala w poprawionych wersjach odcinków E001–E005, E012, E013 i E015–E017 (24.12.2026).

Wymaga Node.js 20 lub nowszego, bez zależności npm.

```
node kroki.mjs claude -p "zlecenie" --output-format stream-json --verbose     # uruchamia polecenie i czyta jego wyjście na żywo
claude -p "zlecenie" --output-format stream-json --verbose | node kroki.mjs   # potok: bash albo PowerShell 7
node kroki.mjs --plik zapis.stream.jsonl                                      # to samo z zapisanego strumienia
```

W Windows PowerShell 5.1 potok oddaje wyjście dopiero na końcu, dlatego tam wygodniejsza jest pierwsza forma. Plik `cmd/kroki.cmd` pozwala pisać samo `kroki …`, jeśli dodasz folder `cmd` do zmiennej `PATH`.

Zmienna `KROKI_ZAPIS=<plik>` zapisuje obok surowy strumień, czyli dowód przebiegu, który można potem odtworzyć opcją `--plik`.
