# Stan minimalny towaru (MAG-9)

Kierownik magazynu chce ustawiać minimum osobno dla każdego towaru. Jeden próg 10 dla wszystkich pozycji (lista `doZamowienia()` z MAG-8) zostaje bez zmian i działa obok.

## Ustalone

1. `ustawMinimum(sku, minimum)` zapisuje minimum dla towaru. Kolejne wywołanie dla tego samego towaru zastępuje poprzednią wartość.
2. `braki()` zwraca kody towarów, których stan jest niższy od ich minimum. Stan równy minimum nie jest brakiem.
3. Lista braków jest alfabetyczna.
4. Minimum ujemne jest błędem (`IllegalArgumentException`). Minimum zero jest dozwolone i oznacza, że towar nigdy nie jest brakiem.
5. Po przyjęciu towaru do poziomu minimum pozycja znika z listy braków.

Każdy punkt ma test w `StanMinimalnyTest`.

## Do decyzji

- Towar ma ustawione minimum, ale nigdy nie został przyjęty na magazyn. Czy jest brakiem? Kierownik magazynu jeszcze nie odpowiedział. Do tego punktu nie ma testu.
