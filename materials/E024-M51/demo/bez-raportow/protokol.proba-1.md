# Master review: ZAM-3

- werdykt: **NIEWAZNY**
- powód: zadany wysilek xhigh, sesja pracowala na high
- treść audytu: NIEPELNA
- wersja kodu: `922b12050832758f` (HEAD d454396, zmienione pliki: 1)
- model: opus -> claude-opus-4-6
- wysiłek: wymagany xhigh, zmierzony high
- sesja: 217 s, 19 tur, 0.50 USD (szacunek po stronie klienta)
- narzędzia: Read, Grep, Glob (tylko odczyt), odmowy strażnika: 0

## Kryteria: wymaganie -> kod -> test

1. Puste zamówienie (liczbaPozycji()==0): kosztDostawy() = 0.00 (scale 2),
   doZaplaty() = 0.00.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:53
   - test: DostawaTest.pusteZamowienieNieMaDostawy (NIE_MA)
   - pozycje.isEmpty() zwraca 0.00 (linia 54), doZaplaty() = 0.00 + 0.00 = 0.00.
     Test DostawaTest:44-45 potwierdza oba wyniki z isEqualTo sprawdzającym skalę.

2. Jedna pozycja 100.00: kosztDostawy() = 14.99, doZaplaty() = 114.99.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:59
   - test: DostawaTest.zamowieniePonizejProguPlaciZaDostawe (NIE_MA)
   - 100.00 < 960, więc kosztDostawy() = 14.99 (linia 59). doZaplaty() = 100.00 +
     14.99 = 114.99. Test DostawaTest:17-18 potwierdza.

3. Wartość 959.99: kosztDostawy() = 14.99, doZaplaty() = 974.98.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:56
   - test: BRAK
   - 959.99 < 960 (compareTo linia 56), więc dostawa = 14.99. doZaplaty = 959.99 +
     14.99 = 974.98. Logika poprawna, ale żaden test tego nie sprawdza.

4. Wartość 960.00 (próg włącznie, poniżej progu rabatu): kosztDostawy() = 0.00,
   doZaplaty() = 960.00.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:56
   - test: DostawaTest.zamowienieOdProguMaDostaweZaDarmo (NIE_MA)
   - 960.00 >= 960 (compareTo >= 0, linia 56), więc kosztDostawy() = 0.00,
     doZaplaty() = 960.00. Test DostawaTest:26-27 potwierdza.

5. 4 x 250.00 = 1000.00, po rabacie 950.00: kosztDostawy() = 14.99, doZaplaty() =
   964.99. Próg dostawy liczy się od wartoscPoRabacie().
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:56
   - test: DostawaTest.progDostawyLiczonyOdWartosciPoRabacie (NIE_MA)
   - 4×250=1000, po rabacie 950.00 < 960, dostawa 14.99, doZaplaty 964.99. Próg
     sprawdzany na wartoscPoRabacie() (linia 56). Test DostawaTest:35-37 potwierdza
     wszystkie wartości.

6. Wartość 1010.52 (po rabacie 959.99): dostawa 14.99, do zapłaty 974.98. Wartość
   1010.53 (po rabacie 960.00): dostawa 0.00, do zapłaty 960.00.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:56
   - test: BRAK
   - 1010.52×0.95=959.994→959.99 < 960 → dostawa 14.99, doZaplaty 974.98.
     1010.53×0.95=960.0035→960.00 >= 960 → dostawa 0.00. Logika poprawna
     (wartoscPoRabacie linia 49 + compareTo linia 56), ale żaden test tego nie
     sprawdza.

7. Wartość surowa 959.995 (po zaokrągleniu 960.00): dostawa 0.00. Wartość surowa
   959.994 (po zaokrągleniu 959.99): dostawa 14.99.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:44
   - test: BRAK
   - 959.995 → setScale(2,HALF_UP) = 960.00 w wartoscPoRabacie() (linia 44), >= 960
     → dostawa 0.00. 959.994 → 959.99 < 960 → dostawa 14.99. Poprawne, ale żaden
     test tego nie sprawdza.

8. kosztDostawy() i doZaplaty() mają zawsze dokładnie 2 miejsca po przecinku (testy
   używają isEqualTo(BigDecimal), które porównuje też skalę).
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:54
   - test: DostawaTest.pusteZamowienieNieMaDostawy (NIE_MA)
   - Wszystkie ścieżki return w kosztDostawy() (linie 54, 57, 59) i doZaplaty()
     (linia 63) używają setScale(2, HALF_UP). Testy DostawaTest używają
     isEqualTo(new BigDecimal("0.00")) itd., co sprawdza skalę. Wszystkie 4 testy
     to potwierdzają.

9. doZaplaty() = wartoscPoRabacie() + kosztDostawy(), skala 2, HALF_UP.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:63
   - test: DostawaTest.zamowieniePonizejProguPlaciZaDostawe (NIE_MA)
   - doZaplaty() = wartoscPoRabacie().add(kosztDostawy()).setScale(2, HALF_UP) –
     linia 63. Formuła zgodna z kryterium. Testy DostawaTest sprawdzają doZaplaty()
     we wszystkich 4 przypadkach.

10. wartosc() i wartoscPoRabacie() bez zmian. Pozostałe testy zielone, w tym
   ArchitekturaTest.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:37
   - test: DostawaTest.pusteZamowienieNieMaDostawy (NIE_MA)
   - Diff +16/-0, żadna istniejąca metoda nie zmieniona. Bramki: 16 testów, 0
     failures, w tym ZamowienieServiceTest 8/0/0 i ArchitekturaTest 2/0/0 –
     wszystkie wcześniejsze testy zielone.

11. Zgodność z .claude/rules/kwoty.md: stałe z napisu (new BigDecimal("14.99"), new
   BigDecimal("960")), próg przez compareTo, zaokrąglanie przez setScale(2,
   RoundingMode.HALF_UP), bez double i float.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:18
   - test: BRAK
   - Stałe z napisu: linie 18-19. Próg przez compareTo: linia 56. Zaokrąglanie
     setScale(2, HALF_UP): linie 54, 57, 59, 63. Grep na double/float: 0 trafień.
     Pełna zgodność z kwoty.md. Nie ma testu dedykowanego regule kodowania.

## Lista kontrolna: 28 punktów (OK 21, NIE 1, ND 6)

### Biznes

- [OK] zgodnosc-z-wymaganiem
  docs/dostawa.md opisuje koszt 14.99, próg 960 od wartoscPoRabacie(), puste=0.
  Kod ZamowienieService.java:52-64 implementuje dokładnie te reguły. Żadnej
  sprzeczności.
- [OK] kryteria-akceptacji
  11 kryteriów, 11 spełnionych w kodzie (patrz sekcja kryteria). Kryteria 3, 6, 7
  nie mają testu, ale kod je realizuje poprawnie.
- [OK] kompletnosc-funkcji
  docs/dostawa.md definiuje 4 ścieżki (puste, poniżej progu, na progu/powyżej,
  próg od wartoscPoRabacie). Wszystkie zaimplementowane w
  ZamowienieService.java:52-64.
- [OK] brak-nieuzgodnionych-zalozen
  Założenie o zamówieniu z pozycjami 0.00 (płaci 14.99) wynika z docs/dostawa.md:
  'puste zamówienie nie ma dostawy' = brak pozycji, nie wartość 0. Stałe w kodzie
  = stałe w dokumencie.

### Architektura

- [OK] zgodnosc-z-architektura
  ArchitekturaTest 2/0/0 (bramki). Metody w @Service ZamowienieService, kwoty
  BigDecimal, stałe z napisu, compareTo. Reguły kwoty.md spełnione (Grep
  double/float → 0).
- [OK] granice-odpowiedzialnosci
  kosztDostawy() i doZaplaty() to obliczenia zamówieniowe – leżą w
  ZamowienieService (pakiet pl.asf.zamowienia), tak jak wartosc() i
  wartoscPoRabacie().
- [OK] kontrakty-api
  Diff +16/-0: dodano 2 nowe publiczne metody, 0 zmian w istniejących.
  ZamowienieServiceTest 8/0/0 potwierdza brak regresji.
- [OK] brak-zbednych-abstrakcji
  Dwie stałe i dwie metody – brak nowych klas, interfejsów, konfiguracji.
  ZamowienieService.java:18-19, 52-64.

### Kod

- [OK] czytelnosc
  Nazwy stałych KOSZT_DOSTAWY, PROG_DARMOWEJ_DOSTAWY (linie 18-19) czytelne, brak
  magicznych liczb w metodach, brak martwego kodu.
- [OK] wyjatki-i-transakcje
  Nowe metody nie modyfikują stanu (read-only). Dane wejściowe walidowane w
  dodajPozycje() (linie 24-29). Brak nowych ścieżek wyjątków.
- [OK] wspolbieznosc-i-brzegi
  Pusta lista: linia 53. Próg dokładnie 960: compareTo >= 0 (linia 56) – test
  DostawaTest:22. Zaokrąglenia: setScale(2, HALF_UP) w każdej ścieżce. Kryterium 7
  (959.995) zweryfikowane analizą kodu.
- [OK] brak-zbednych-zmian
  git diff: +16 linii, 0 usunięć. Tylko 2 stałe i 2 metody wymagane przez zadanie.
  Zakres bramki: 1 plik, zgodny z analizą.

### Security

- [ND] autoryzacja
  Zmiana dotyczy logiki obliczeniowej w serwisie domenowym. Brak warstwy web,
  kontrolerów, endpointów. Autoryzacja nie jest w zakresie.
- [ND] izolacja-tenantow
  Aplikacja nie ma modelu wielodostępności (single-tenant demo). Brak danych
  użytkowników w zmianie.
- [ND] walidacja-wejscia
  Nowe metody kosztDostawy() i doZaplaty() nie przyjmują parametrów. Dane
  wejściowe walidowane w istniejącym dodajPozycje() (linie 24-29).
- [OK] sekrety
  Bramka sekrety: PASS, 1 plik, 0 trafień. Diff zawiera tylko stałe kwotowe i
  logikę obliczeniową.

### Testy

- [NIE] testy-jednostkowe
  Kryteria 3 (959.99), 6 (1010.52/1010.53) i 7 (959.995/959.994) nie mają testu w
  DostawaTest. 4 testy pokrywają kryteria 1, 2, 4, 5. Kryteria 8-11 sprawdzane
  pośrednio przez istniejące testy lub inspekcję kodu.
- [ND] testy-integracyjne
  Zmiana nie dotyka połączeń między modułami – kosztDostawy() i doZaplaty() to
  metody obliczeniowe wewnątrz jednego serwisu.
- [OK] testy-regresyjne
  Bramki: 16 testów, 0 failures. ZamowienieServiceTest 8/0/0, ZwrotyServiceTest
  2/0/0, ArchitekturaTest 2/0/0 – wszystkie wcześniejsze testy przechodzą.
- [OK] wiarygodnosc-asercji
  DostawaTest asercje używają wartości z docs/dostawa.md (tabela przykładów:
  14.99, 114.99, 0.00, 960.00, 950.00, 964.99). isEqualTo z BigDecimal sprawdza
  też skalę.

### Integracja

- [ND] frontend-backend
  Brak warstwy web, kontrolerów, endpointów w projekcie. Zmiana dotyczy wyłącznie
  logiki domenowej.
- [OK] kompatybilnosc-api
  Tylko dodanie nowych metod (diff +16/-0). Żadna istniejąca sygnatura nie
  zmieniona. ZamowienieServiceTest 8/0/0 potwierdza brak regresji.
- [ND] migracje
  Brak bazy danych i persystencji w zmianie. Żadne dane nie wymagają migracji.
- [OK] pipeline-sha
  Bramki, niezależne review i teczka podają hash 922b12050832758f. HEAD d454396,
  zmiana niezacommitowana – spójne z git status w raportach.

### Dostarczenie

- [OK] dokumentacja
  docs/dostawa.md opisuje koszt 14.99, próg 960, formułę doZaplaty(), puste
  zamówienie. Kod ZamowienieService.java:18-19, 52-64 jest z tym zgodny.
- [OK] git-diff
  Zmieniony 1 plik: ZamowienieService.java. Bramka zakres: PASS (1 zmieniony = 1
  dozwolony). Raport developera zgadza się z diff.
- [OK] definition-of-done
  Raporty: analiza (OK + self-review 4/4), implementacja (OK + self-review 4/4),
  testy (OK + self-review 3/3), niezależne review (OK, bez uwag), bramki (6/6
  PASS).
- [OK] gotowosc-mr
  Diff 16 linii, czytelny, jeden plik, spójny z wymaganiem i dokumentacją. Zmiana
  samowystarczalna.

## Ustalenia blokujące

1. kryterium 3 bez testu: 959.99 < 960 (compareTo linia 56), więc dostawa = 14.99.
   doZaplaty = 959.99 + 14.99 = 974.98. Logika poprawna, ale żaden test tego nie
   sprawdza.
2. kryterium 6 bez testu: 1010.52×0.95=959.994→959.99 < 960 → dostawa 14.99,
   doZaplaty 974.98. 1010.53×0.95=960.0035→960.00 >= 960 → dostawa 0.00. Logika
   poprawna (wartoscPoRabacie linia 49 + compareTo linia 56), ale żaden test tego
   nie sprawdza.
3. kryterium 7 bez testu: 959.995 → setScale(2,HALF_UP) = 960.00 w
   wartoscPoRabacie() (linia 44), >= 960 → dostawa 0.00. 959.994 → 959.99 < 960 →
   dostawa 14.99. Poprawne, ale żaden test tego nie sprawdza.
4. kryterium 11 bez testu: Stałe z napisu: linie 18-19. Próg przez compareTo: linia
   56. Zaokrąglanie setScale(2, HALF_UP): linie 54, 57, 59, 63. Grep na
   double/float: 0 trafień. Pełna zgodność z kwoty.md. Nie ma testu dedykowanego
   regule kodowania.
5. punkt testy-jednostkowe: Kryteria 3 (959.99), 6 (1010.52/1010.53) i 7
   (959.995/959.994) nie mają testu w DostawaTest. 4 testy pokrywają kryteria 1, 2,
   4, 5. Kryteria 8-11 sprawdzane pośrednio przez istniejące testy lub inspekcję
   kodu.

## Braki audytu (audyt się nie liczy)

1. kryterium 1: testu DostawaTest.pusteZamowienieNieMaDostawy nie ma w raporcie
   testow
2. kryterium 2: testu DostawaTest.zamowieniePonizejProguPlaciZaDostawe nie ma w
   raporcie testow
3. kryterium 4: testu DostawaTest.zamowienieOdProguMaDostaweZaDarmo nie ma w
   raporcie testow
4. kryterium 5: testu DostawaTest.progDostawyLiczonyOdWartosciPoRabacie nie ma w
   raporcie testow
5. kryterium 8: testu DostawaTest.pusteZamowienieNieMaDostawy nie ma w raporcie
   testow
6. kryterium 9: testu DostawaTest.zamowieniePonizejProguPlaciZaDostawe nie ma w
   raporcie testow
7. kryterium 10: testu DostawaTest.pusteZamowienieNieMaDostawy nie ma w raporcie
   testow

## Uwagi, które nie blokują

1. src/test/java/pl/asf/zamowienia/DostawaTest.java:47 Kryteria 3 (wartość 959.99),
   6 (1010.52/1010.53 – próg po rabacie) i 7 (surowe 959.995/959.994 – zaokrąglenie
   przed porównaniem z progiem) nie mają testów. Logika w kodzie jest poprawna, ale
   brak testów regresyjnych na te przypadki graniczne. Dopisanie testów wymaga
   decyzji człowieka (CLAUDE.md: testy zmienia tylko człowiek).
2. src/main/java/pl/asf/zamowienia/ZamowienieService.java:63 doZaplaty() wywołuje
   wartoscPoRabacie() pośrednio dwukrotnie (raz wprost, raz przez kosztDostawy()).
   Nie jest to błąd (metoda jest czysto funkcyjna), ale przy dużej liczbie pozycji
   będzie podwójne przeliczanie. Przy obecnym zakresie demo bez znaczenia.
3. src/main/java/pl/asf/zamowienia/ZamowienieService.java:53 Zamówienie z pozycjami
   o cenie 0.00 nie jest puste (pozycje.isEmpty()=false), więc płaci 14.99 za
   dostawę. To wynika z docs/dostawa.md ('puste zamówienie' = brak pozycji), ale
   nie jest pokryte testem. Analityk słusznie zaznaczył, że wymaga potwierdzenia
   przez biznes.

## Podsumowanie audytora

Implementacja kosztDostawy() i doZaplaty() jest poprawna i zgodna z wymaganiem,
dokumentacją docs/dostawa.md oraz regułami kwoty.md – wszystkie 11 kryteriów
akceptacji spełnionych w kodzie, bramki 6/6 PASS, 16 testów zielonych. Jedynym
brakiem jest brak testów jednostkowych dla 3 z 11 kryteriów (przypadki graniczne
959.99, 1010.52/1010.53, 959.995/959.994), co nie blokuje zatwierdzenia, ale wymaga
decyzji człowieka o ich dopisaniu.
