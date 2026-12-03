# Rabaty: decyzje biznesowe

Odpowiedzi na pytania zostawione po zadaniu ZAM-1. Obowiązują dla całego serwisu zamówień.

## Rabat progowy

- Zamówienie o wartości **co najmniej 1000,00 zł** dostaje **5% rabatu**.
- Próg porównujemy z wartością zamówienia **zaokrągloną do groszy** (dwa miejsca, zaokrąglanie w górę od połowy). Zamówienie warte 999,995 zł to po zaokrągleniu 1000,00 zł, więc rabat przysługuje.
- Rabat liczymy od wartości zaokrąglonej do groszy, a wynik znowu zaokrąglamy do groszy.

## Wynik zawsze w groszach

- `wartoscPoRabacie()` zwraca kwotę z dokładnie dwoma miejscami po przecinku, także wtedy, gdy rabat nie przysługuje.
- `wartosc()` zostaje bez zmian: zwraca dokładną sumę pozycji.

## Przykłady

| Wartość zamówienia | Po zaokrągleniu | Rabat | Wynik |
|---|---|---|---|
| 999,994 | 999,99 | nie | 999,99 |
| 999,995 | 1000,00 | tak | 950,00 |
| 1000,10 | 1000,10 | tak | 950,10 |
| 100,004 | 100,00 | nie | 100,00 |
