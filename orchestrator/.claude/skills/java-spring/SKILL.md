---
name: java-spring
description: Konwencje kodu Java 21 / Spring Boot w projektach kursu (BigDecimal, nazwane stałe, wyjątki, testy jako wymagania, Maven Wrapper). Użyj przy każdej zmianie kodu w src/main, zanim napiszesz pierwszą linię.
---

Konwencje projektów kursu. Szczegóły i przykłady: `konwencje.md` w tym katalogu (czytaj, gdy reguła budzi wątpliwość).

- Pieniądze i ilości: `BigDecimal` tworzony ze Stringa (`new BigDecimal("50.00")`), nigdy z double; wynik zawsze `setScale(2, RoundingMode.HALF_UP)`; porównania przez `compareTo`, nie `equals`.
- Progi i stawki jako `private static final BigDecimal` z nazwą po polsku (`PROG_DARMOWEJ_DOSTAWY`), obok innych stałych klasy; żadnych magicznych liczb w metodach.
- Walidacja wejścia: `IllegalArgumentException` z komunikatem po polsku; `null` traktuj tak, jak dotychczasowe metody klasy (nie zmieniaj zachowania bez polecenia).
- Testy w `src/test/` to wymagania: nie edytujesz ich; jeśli zadanie ich wymaga, wpisujesz to w BLOKADY raportu.
- Styl pliku: wcięcia tabulatorami, polskie nazwy metod i stałych, bez nowych zależności w `pom.xml`, bez nowych plików poza tym, czego wymaga zadanie.
- Zmiana minimalna: nie refaktoryzuj przy okazji; sygnatury istniejących metod bez zmian.
- Po zmianie uruchom testy wg skilla `testy-java` i podaj wynik w jego formacie.
