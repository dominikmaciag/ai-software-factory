# Master review: ZAM-3

- werdykt: **NIEWAZNY**
- powód: zadany wysilek xhigh, sesja pracowala na high
- treść audytu: POPRAWKI
- wersja kodu: `922b12050832758f` (HEAD d454396, zmienione pliki: 1)
- model: opus -> claude-opus-4-6
- wysiłek: wymagany xhigh, zmierzony high
- sesja: 238 s, 17 tur, 0.59 USD (szacunek po stronie klienta)
- narzędzia: Read, Grep, Glob (tylko odczyt), odmowy strażnika: 0

## Kryteria: wymaganie -> kod -> test

1. Puste zamówienie (liczbaPozycji()==0): kosztDostawy() = 0.00 (scale 2),
   doZaplaty() = 0.00.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:53
   - test: DostawaTest.pusteZamowienieNieMaDostawy (PASS)
   - pozycje.isEmpty() zwraca 0.00 (linia 54), doZaplaty() = 0.00 + 0.00 = 0.00
     (linia 63). Test sprawdza oba wyniki z isEqualTo(new BigDecimal("0.00")) –
     weryfikuje też skalę.

2. Jedna pozycja 100.00: kosztDostawy() = 14.99, doZaplaty() = 114.99.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:59
   - test: DostawaTest.zamowieniePonizejProguPlaciZaDostawe (PASS)
   - 100.00 < 960, więc compareTo (linia 56) < 0, zwraca 14.99 (linia 59).
     doZaplaty = 100.00 + 14.99 = 114.99. Test potwierdza oba wyniki.

3. Wartość 959.99: kosztDostawy() = 14.99, doZaplaty() = 974.98.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:56
   - test: BRAK
   - Żaden test nie sprawdza wartości 959.99. Kod poprawny: 959.99 < 960 →
     compareTo < 0 → 14.99; doZaplaty = 959.99 + 14.99 = 974.98. Ale brak testu
     automatycznego.

4. Wartość 960.00 (próg włącznie, poniżej progu rabatu): kosztDostawy() = 0.00,
   doZaplaty() = 960.00.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:56
   - test: DostawaTest.zamowienieOdProguMaDostaweZaDarmo (PASS)
   - 960.00 compareTo(960) == 0, warunek >= 0 spełniony → zwraca 0.00 (linia 57).
     doZaplaty = 960.00 + 0.00 = 960.00. Test potwierdza.

5. 4 x 250.00 = 1000.00, po rabacie 950.00: kosztDostawy() = 14.99, doZaplaty() =
   964.99. Próg dostawy liczy się od wartoscPoRabacie().
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:56
   - test: DostawaTest.progDostawyLiczonyOdWartosciPoRabacie (PASS)
   - 4×250=1000, po rabacie 950.00 < 960 → 14.99. doZaplaty = 950.00 + 14.99 =
     964.99. Test sprawdza wartoscPoRabacie, kosztDostawy i doZaplaty.

6. Wartość 1010.52 (po rabacie 959.99): dostawa 14.99, do zapłaty 974.98. Wartość
   1010.53 (po rabacie 960.00): dostawa 0.00, do zapłaty 960.00.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:56
   - test: BRAK
   - Żaden test nie sprawdza 1010.52/1010.53. Analiza kodu:
     1010.52×0.95=959.994→959.99 < 960 → 14.99; 1010.53×0.95=960.0035→960.00 >= 960
     → 0.00. Poprawne, ale bez testu.

7. Wartość surowa 959.995 (po zaokrągleniu 960.00): dostawa 0.00. Wartość surowa
   959.994 (po zaokrągleniu 959.99): dostawa 14.99.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:44
   - test: BRAK
   - Żaden test nie sprawdza 959.995/959.994. Analiza: wartoscPoRabacie() najpierw
     robi setScale(2,HALF_UP) w linii 44 → 959.995→960.00 >= 960 → 0.00;
     959.994→959.99 < 960 → 14.99. Poprawne, ale bez testu.

8. kosztDostawy() i doZaplaty() mają zawsze dokładnie 2 miejsca po przecinku (testy
   używają isEqualTo(BigDecimal), które porównuje też skalę).
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:54
   - test: DostawaTest.pusteZamowienieNieMaDostawy (PASS)
   - Wszystkie ścieżki return w kosztDostawy (linie 54, 57, 59) i doZaplaty (linia
     63) wywołują setScale(2, HALF_UP). Testy DostawaTest używają
     isEqualTo(BigDecimal) co porównuje też skalę – widać to np. w isEqualTo(new
     BigDecimal("0.00")) w linii 44 testu.

9. doZaplaty() = wartoscPoRabacie() + kosztDostawy(), skala 2, HALF_UP.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:63
   - test: DostawaTest.zamowieniePonizejProguPlaciZaDostawe (PASS)
   - Linia 63: wartoscPoRabacie().add(kosztDostawy()).setScale(2, HALF_UP).
     Wszystkie 4 testy DostawaTest sprawdzają doZaplaty() i pośrednio potwierdzają
     formułę.

10. wartosc() i wartoscPoRabacie() bez zmian. Pozostałe testy zielone, w tym
   ArchitekturaTest.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:37
   - test: DostawaTest.progDostawyLiczonyOdWartosciPoRabacie (PASS)
   - Diff +16/-0 linii, wartosc() i wartoscPoRabacie() nienaruszone. Raport
     surefire: ZamowienieServiceTest 8/0/0, ArchitekturaTest 2/0/0,
     ZwrotyServiceTest 2/0/0 – wszystkie zielone.

11. Zgodność z .claude/rules/kwoty.md: stałe z napisu (new BigDecimal("14.99"), new
   BigDecimal("960")), próg przez compareTo, zaokrąglanie przez setScale(2,
   RoundingMode.HALF_UP), bez double i float.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:18
   - test: BRAK
   - Kryterium konwencji kodowej – żaden test tego nie sprawdza. Weryfikacja kodu:
     stałe z napisu (linie 18-19), compareTo (linia 56), setScale(2, HALF_UP)
     (linie 54, 57, 59, 63), brak double/float (Grep potwierdza 0 trafień).

## Lista kontrolna: 28 punktów (OK 21, NIE 1, ND 6)

### Biznes

- [OK] zgodnosc-z-wymaganiem
  ZamowienieService.java:52-64 implementuje kosztDostawy() i doZaplaty() zgodnie z
  docs/dostawa.md. Puste zamówienie, próg 960 od wartoscPoRabacie, stała 14.99 –
  wszystko zgodne z dokumentem.
- [OK] kryteria-akceptacji
  Wszystkie 11 kryteriów spełnione przez kod (patrz sekcja KRYTERIA). Kryteria 3,
  6, 7 nie mają testu, ale kod je realizuje poprawnie.
- [OK] kompletnosc-funkcji
  docs/dostawa.md definiuje 3 ścieżki: puste zamówienie (linia 53), darmowa
  dostawa >= 960 (linia 56), płatna dostawa < 960 (linia 59). Wszystkie
  zaimplementowane. doZaplaty() pokrywa jedyną formułę (linia 63).
- [OK] brak-nieuzgodnionych-zalozen
  Próg 960, koszt 14.99, warunek >= – wprost z docs/dostawa.md. Jedyne założenie
  (pozycje z ceną 0.00 nie są 'puste') wynika z isEmpty() na liście pozycji, co
  jest logicznie spójne z istniejącym kodem.

### Architektura

- [OK] zgodnosc-z-architektura
  ArchitekturaTest 2/0/0
  (target/surefire-reports/pl.asf.zamowienia.ArchitekturaTest.txt). Reguły
  kwoty.md przestrzegane (BigDecimal, compareTo, setScale, stałe z napisu).
- [OK] granice-odpowiedzialnosci
  ZamowienieService.java już zawiera wartosc() i wartoscPoRabacie().
  kosztDostawy() i doZaplaty() to naturalne rozszerzenie odpowiedzialności klasy
  zamówienia.
- [OK] kontrakty-api
  Diff +16/-0: dodano tylko 2 nowe publiczne metody, 2 stałe prywatne. Istniejące
  metody nienaruszone (ZamowienieServiceTest 8/0/0 potwierdza).
- [OK] brak-zbednych-abstrakcji
  2 stałe (linie 18-19) i 2 metody (linie 52-64). Brak nowych klas, interfejsów,
  konfiguracji.

### Kod

- [OK] czytelnosc
  Nazwy stałych KOSZT_DOSTAWY, PROG_DARMOWEJ_DOSTAWY (linie 18-19) jasne. Logika
  kosztDostawy() 3 ścieżki w 8 liniach, czytelna.
- [OK] wyjatki-i-transakcje
  Metody kosztDostawy() i doZaplaty() to czyste obliczenia bez efektów ubocznych.
  Walidacja danych wejściowych (dodajPozycje linie 24-29) istnieje i nie została
  zmieniona.
- [OK] wspolbieznosc-i-brzegi
  Pusta lista: linia 53. Próg dokładnie 960.00: compareTo >= 0 w linii 56 (test
  DostawaTest:22). Zaokrąglenie HALF_UP w każdym return (linie 54, 57, 59, 63).
  Brak współbieżności – obiekt bezstanowy per request.
- [OK] brak-zbednych-zmian
  Diff: +16 linii, 0 usunięć. Wyłącznie nowe stałe i metody wymagane przez ZAM-3.
  Bramka zakres: PASS.

### Security

- [ND] autoryzacja
  Zmiana dotyczy logiki obliczeniowej wewnątrz serwisu. Brak warstwy web,
  endpointów, zabezpieczeń.
- [ND] izolacja-tenantow
  Projekt nie ma koncepcji multi-tenancy. ZamowienieService działa na własnej
  liście pozycji.
- [ND] walidacja-wejscia
  kosztDostawy() i doZaplaty() nie przyjmują parametrów – operują na wewnętrznym
  stanie obiektu, walidowanym w dodajPozycje (linie 24-29).
- [OK] sekrety
  Bramka sekrety: PASS, 1 plik, 0 trafień. Diff zawiera wyłącznie stałe BigDecimal
  i logikę obliczeniową.

### Testy

- [NIE] testy-jednostkowe
  Kryteria 3 (959.99), 6 (1010.52/1010.53), 7 (959.994/959.995) nie mają testu w
  DostawaTest. Kryterium 11 (konwencja kwoty.md) nie ma testu. 4 z 11 kryteriów
  bez testu automatycznego.
- [ND] testy-integracyjne
  Zmiana nie dotyka połączeń między modułami – metody obliczeniowe w jednej klasie
  serwisowej.
- [OK] testy-regresyjne
  target/surefire-reports: ZamowienieServiceTest 8/0/0, ArchitekturaTest 2/0/0,
  ZwrotyServiceTest 2/0/0 – wszystkie istniejące testy zielone. Bramka testy:
  PASS, 16 testów.
- [OK] wiarygodnosc-asercji
  DostawaTest.java:17-18, 26-27, 35-37, 44-45 – wartości oczekiwane pokrywają się
  z tabelą w docs/dostawa.md (100→14.99/114.99, 960→0.00/960.00,
  4×250→14.99/964.99, puste→0.00). isEqualTo sprawdza też skalę.

### Integracja

- [ND] frontend-backend
  Brak warstwy web, kontrolerów, API. Zmiana wyłącznie w logice domenowej.
- [OK] kompatybilnosc-api
  Diff +16/-0: żadna istniejąca metoda nie zmieniona. Dodano 2 nowe publiczne
  metody. ZamowienieServiceTest 8/0/0 potwierdza brak regresji.
- [ND] migracje
  Brak bazy danych i persystencji w projekcie. Zmiana dotyczy obliczania kwot w
  pamięci.
- [OK] pipeline-sha
  Bramki jakości: wersja kodu 922b12050832758f, niezależne review:
  922b12050832758f – zgodne z wersją w teczce.

### Dostarczenie

- [OK] dokumentacja
  docs/dostawa.md opisuje próg 960, koszt 14.99, puste zamówienie, formułę
  doZaplaty. Kod w liniach 18-19, 52-64 realizuje te reguły wprost.
- [OK] git-diff
  Diff: 1 plik (ZamowienieService.java). Raport developera: zmieniony 1 plik.
  Bramka zakres: PASS, 1 zmieniony = 1 dozwolony.
- [OK] definition-of-done
  Raporty: analiza (OK), implementacja (OK, self-review 4/4), testy (OK, 8
  kryteriów PASS), niezależne review (OK, bez uwag), bramki (6×PASS).
- [OK] gotowosc-mr
  Zmiana +16 linii, czytelna, 1 plik, 16 testów zielonych, bramki PASS, review OK.
  Jedyna uwaga to brak testów dla 3 kryteriów granicznych, co jest jawnie
  udokumentowane.

## Ustalenia blokujące

1. kryterium 3 bez testu: Żaden test nie sprawdza wartości 959.99. Kod poprawny:
   959.99 < 960 → compareTo < 0 → 14.99; doZaplaty = 959.99 + 14.99 = 974.98. Ale
   brak testu automatycznego.
2. kryterium 6 bez testu: Żaden test nie sprawdza 1010.52/1010.53. Analiza kodu:
   1010.52×0.95=959.994→959.99 < 960 → 14.99; 1010.53×0.95=960.0035→960.00 >= 960 →
   0.00. Poprawne, ale bez testu.
3. kryterium 7 bez testu: Żaden test nie sprawdza 959.995/959.994. Analiza:
   wartoscPoRabacie() najpierw robi setScale(2,HALF_UP) w linii 44 → 959.995→960.00
   >= 960 → 0.00; 959.994→959.99 < 960 → 14.99. Poprawne, ale bez testu.
4. kryterium 11 bez testu: Kryterium konwencji kodowej – żaden test tego nie
   sprawdza. Weryfikacja kodu: stałe z napisu (linie 18-19), compareTo (linia 56),
   setScale(2, HALF_UP) (linie 54, 57, 59, 63), brak double/float (Grep potwierdza
   0 trafień).
5. punkt testy-jednostkowe: Kryteria 3 (959.99), 6 (1010.52/1010.53), 7
   (959.994/959.995) nie mają testu w DostawaTest. Kryterium 11 (konwencja
   kwoty.md) nie ma testu. 4 z 11 kryteriów bez testu automatycznego.

## Uwagi, które nie blokują

1. src/test/java/pl/asf/zamowienia/DostawaTest.java:10 Kryteria 3 (959.99), 6
   (1010.52/1010.53) i 7 (959.994/959.995) nie mają testu w DostawaTest. Są to
   przypadki graniczne wokół progu darmowej dostawy i zaokrąglania. Kod jest
   poprawny (zweryfikowano analizą), ale brakuje automatycznej siatki
   bezpieczeństwa. Reguła CLAUDE.md mówi, że testy zmienia człowiek – warto je
   dopisać.
2. src/main/java/pl/asf/zamowienia/ZamowienieService.java:63 doZaplaty() wywołuje
   wartoscPoRabacie() (linia 63) i kosztDostawy() (linia 63→56), a kosztDostawy()
   ponownie wywołuje wartoscPoRabacie(). Podwójne obliczenie dla każdego
   doZaplaty(). Pomijalne przy małej liczbie pozycji, ale warto wiedzieć przy
   ewentualnej rozbudowie.
3. src/main/java/pl/asf/zamowienia/ZamowienieService.java:53 Zamówienie z pozycjami
   o cenie 0.00 nie jest 'puste' (isEmpty() = false), więc kosztDostawy = 14.99.
   Logicznie spójne z kodem, ale biznesowo nieoczywiste – do potwierdzenia.

## Podsumowanie audytora

Implementacja kosztDostawy() i doZaplaty() jest poprawna, zgodna z docs/dostawa.md i
zasadami kwoty.md; wszystkie 11 kryteriów spełnione kodem, 16 testów zielonych,
bramki PASS, diff minimalny. Jedyny brak: kryteria graniczne 3, 6, 7 nie mają testu
automatycznego (reguła projektu rezerwuje testy dla człowieka) – nie blokuje
zatwierdzenia, ale warto je dopisać.
