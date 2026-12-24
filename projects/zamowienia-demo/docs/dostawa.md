# Dostawa: decyzje biznesowe

Decyzje do zadania ZAM-3. Obowiązują dla całego serwisu zamówień.

## Koszt dostawy

- Dostawa kosztuje **14,99 zł**.
- Zamówienie, którego wartość **po rabacie** wynosi **co najmniej 960,00 zł**, ma dostawę za darmo.
- Próg porównujemy z wynikiem `wartoscPoRabacie()`, a nie z wartością przed rabatem. Zamówienie warte 1000,00 zł po rabacie kosztuje 950,00 zł, więc płaci za dostawę.
- Puste zamówienie nie ma dostawy: koszt dostawy to 0,00 zł.

## Kwota do zapłaty

- `kosztDostawy()` zwraca koszt dostawy z dokładnie dwoma miejscami po przecinku.
- `doZaplaty()` zwraca sumę `wartoscPoRabacie()` i `kosztDostawy()`, także z dwoma miejscami po przecinku.
- `wartosc()` i `wartoscPoRabacie()` zostają bez zmian.

## Przykłady

| Wartość zamówienia | Po rabacie | Dostawa | Do zapłaty |
|---|---|---|---|
| puste | 0,00 | 0,00 | 0,00 |
| 100,00 | 100,00 | 14,99 | 114,99 |
| 959,99 | 959,99 | 14,99 | 974,98 |
| 960,00 | 960,00 | 0,00 | 960,00 |
| 1000,00 | 950,00 | 14,99 | 964,99 |
