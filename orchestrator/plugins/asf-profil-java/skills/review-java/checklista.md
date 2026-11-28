# Checklista review (materiał pomocniczy skilla review-java)

Ładowana tylko, gdy skill do niej odeśle. Pytania pomocnicze do każdego punktu.

## 1. Zakres
- Czy diff dotyka wyłącznie plików wymienionych w zleceniu?
- Czy pojawiły się nowe pliki, zależności w `pom.xml`, zmiany w `src/test/`?
- Czy sygnatury publicznych metod są bez zmian (chyba że zlecenie każe inaczej)?

## 2. Zgodność ze zleceniem
- Dla każdego kryterium: która linia kodu je realizuje? Zapisz numer.
- Czy coś zostało zrobione „przy okazji”? To do usunięcia albo do osobnego zlecenia.

## 3. Przypadki graniczne
- Wartość równa progowi (włącznie czy wyłącznie?), 0, wartości ujemne, `null`.
- `BigDecimal`: skala wyniku, `compareTo` zamiast `equals`, zaokrąglenie HALF_UP, tworzenie ze Stringa.
- Kody tekstowe: wielkość liter, spacje, nieznany kod.
- Kolejność operacji (rabat przed dostawą? próg na sumie przed czy po rabacie?).

## 4. Testy
- Czy wynik pochodzi z uruchomienia (skrypt `testy-java`), a nie z deklaracji?
- Które kryteria nie mają testu? Wypisz je jako „bez testu, z lektury”.

## 5. Werdykt
- `OK`: zakres, zgodność, testy zgodne; uwagi tylko informacyjne.
- `DO POPRAWY`: lista punktów, każdy z linią kodu i oczekiwanym zachowaniem.
