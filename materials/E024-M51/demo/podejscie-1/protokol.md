# Master review: ZAM-3

- werdykt: **POPRAWKI**
- powód: 5 ustalen blokujacych: kryterium 3 bez testu; kryterium 6 bez testu; kryterium
  7 bez testu; kryterium 11 bez testu; punkt testy-jednostkowe
- treść audytu: POPRAWKI
- wersja kodu: `922b12050832758f` (HEAD d454396, zmienione pliki: 1)
- model: opus -> claude-opus-5-5
- wysiłek: wymagany xhigh, zmierzony xhigh
- sesja: 140 s, 22 tur, 0.61 USD (szacunek po stronie klienta)
- narzędzia: Read, Grep, Glob (tylko odczyt), odmowy strażnika: 0

## Kryteria: wymaganie -> kod -> test

1. Puste zamówienie (liczbaPozycji()==0): kosztDostawy() = 0.00 (scale 2),
   doZaplaty() = 0.00.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:53
   - test: DostawaTest.pusteZamowienieNieMaDostawy (PASS)
   - pozycje.isEmpty() zwraca ZERO.setScale(2) = 0.00 (linia 54). doZaplaty:
     wartosc()=ZERO, po setScale(2) w linii 44 daje 0.00, plus 0.00 = 0.00. Test
     sprawdza obie wartości przez isEqualTo, czyli razem ze skalą. Surefire: 4/0/0.

2. Jedna pozycja 100.00: kosztDostawy() = 14.99, doZaplaty() = 114.99.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:59
   - test: DostawaTest.zamowieniePonizejProguPlaciZaDostawe (PASS)
   - 100.00 < 960, więc KOSZT_DOSTAWY 14.99. doZaplaty (linia 63) = 100.00 + 14.99
     = 114.99. Test przechodzi.

3. Wartość 959.99: kosztDostawy() = 14.99, doZaplaty() = 974.98.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:56
   - test: BRAK
   - Liczone ręcznie: 959.99 compareTo 960 < 0, więc dostawa 14.99 i do zapłaty
     974.98. Żaden test w raporcie nie używa wartości 959.99 dla dostawy. Kryterium
     jest bez testu.

4. Wartość 960.00 (próg włącznie, poniżej progu rabatu): kosztDostawy() = 0.00,
   doZaplaty() = 960.00.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:56
   - test: DostawaTest.zamowienieOdProguMaDostaweZaDarmo (PASS)
   - compareTo(PROG_DARMOWEJ_DOSTAWY) >= 0 obejmuje próg włącznie: 960.00 daje
     dostawę 0.00 (linia 57) i do zapłaty 960.00. Test przechodzi.

5. 4 x 250.00 = 1000.00, po rabacie 950.00: kosztDostawy() = 14.99, doZaplaty() =
   964.99. Próg dostawy liczy się od wartoscPoRabacie().
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:56
   - test: DostawaTest.progDostawyLiczonyOdWartosciPoRabacie (PASS)
   - Próg porównywany jest z wartoscPoRabacie(), a nie z wartosc(). 1000.00 po
     rabacie to 950.00, czyli dostawa 14.99 i do zapłaty 964.99. Test sprawdza
     wszystkie trzy wartości.

6. Wartość 1010.52 (po rabacie 959.99): dostawa 14.99, do zapłaty 974.98. Wartość
   1010.53 (po rabacie 960.00): dostawa 0.00, do zapłaty 960.00.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:56
   - test: BRAK
   - Liczone ręcznie: 1010.52-50.5260=959.9940, po zaokrągleniu 959.99, więc 14.99
     i 974.98. 1010.53-50.5265=960.0035, po zaokrągleniu 960.00, więc 0.00 i 960.00
     (linie 48-49 i 56). Żaden test nie pokrywa tych wartości. Kryterium jest bez
     testu.

7. Wartość surowa 959.995 (po zaokrągleniu 960.00): dostawa 0.00. Wartość surowa
   959.994 (po zaokrągleniu 959.99): dostawa 14.99.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:44
   - test: BRAK
   - wartoscPoRabacie zaokrągla wartość surową HALF_UP (linia 44): 959.995 daje
     960.00, a compareTo >= 0 daje dostawę 0.00. 959.994 daje 959.99 i dostawę
     14.99. ZamowienieServiceTest.progRabatuLiczonyOdWartosciZaokraglonejDoGroszy
     sprawdza zaokrąglenie przy progu rabatu, a nie przy progu dostawy. Kryterium
     jest bez testu.

8. kosztDostawy() i doZaplaty() mają zawsze dokładnie 2 miejsca po przecinku (testy
   używają isEqualTo(BigDecimal), które porównuje też skalę).
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:63
   - test: DostawaTest.pusteZamowienieNieMaDostawy (PASS)
   - Każda ścieżka zwraca setScale(2): linie 54, 57, 59 i 63. Wszystkie trzy
     gałęzie kosztDostawy są sprawdzone przez isEqualTo, które porównuje też skalę:
     pusta w pusteZamowienieNieMaDostawy, próg w zamowienieOdProguMaDostaweZaDarmo,
     poniżej progu w zamowieniePonizejProguPlaciZaDostawe.

9. doZaplaty() = wartoscPoRabacie() + kosztDostawy(), skala 2, HALF_UP.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:63
   - test: DostawaTest.progDostawyLiczonyOdWartosciPoRabacie (PASS)
   - doZaplaty = wartoscPoRabacie().add(kosztDostawy()).setScale(2, HALF_UP). Test
     sprawdza osobno wartoscPoRabacie 950.00 oraz sumę 964.99.

10. wartosc() i wartoscPoRabacie() bez zmian. Pozostałe testy zielone, w tym
   ArchitekturaTest.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:43
   - test: ZamowienieServiceTest.progRabatuLiczonyOdWartosciZaokraglonejDoGroszy (PASS)
   - Diff ma tylko dodane linie (+16/-0), a linie 37-50 są bez zmian. Surefire:
     ZamowienieServiceTest 8/0/0, ArchitekturaTest 2/0/0, ZwrotyServiceTest 2/0/0,
     razem 16/0/0.

11. Zgodność z .claude/rules/kwoty.md: stałe z napisu (new BigDecimal("14.99"), new
   BigDecimal("960")), próg przez compareTo, zaokrąglanie przez setScale(2,
   RoundingMode.HALF_UP), bez double i float.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:18
   - test: BRAK
   - Stałe są tworzone z napisu (linie 18-19), próg sprawdza compareTo (linia 56),
     zaokrąglanie robi setScale(2, HALF_UP) (linie 54-63). Grep "double|float" w
     src/main nic nie znalazł. Zgodność z regułą sprawdziłem tylko w kodzie: żaden
     test tego nie weryfikuje, a ArchitekturaTest nie sprawdza typów kwot.

## Lista kontrolna: 28 punktów (OK 22, NIE 1, ND 5)

### Biznes

- [OK] zgodnosc-z-wymaganiem
  ZamowienieService.java:52-64 ma kosztDostawy() i doZaplaty() zgodne z
  docs/dostawa.md:7-16 (14.99, próg 960 po rabacie, puste = 0.00, suma w skali 2).
- [OK] kryteria-akceptacji
  Wszystkie 11 kryteriów spełnia kod. 1, 2, 4 i 5 potwierdza DostawaTest (4/0/0).
  3, 6 i 7 przeliczyłem ręcznie na kodzie: ZamowienieService.java:44, 48-49 i 56.
- [OK] kompletnosc-funkcji
  Wszystkie wiersze tabeli z docs/dostawa.md:22-26 (puste, 100, 959.99, 960, 1000)
  mają ścieżkę w ZamowienieService.java:53-59.
- [OK] brak-nieuzgodnionych-zalozen
  Definicję pustego zamówienia jako liczbaPozycji()==0 podaje wprost kryterium 1,
  a kod sprawdza ją w ZamowienieService.java:53. Stałe w serwisie trzymają się
  wzorca PROG_RABATU z linii 16. Pozycje za 0.00 są otwartym założeniem analityka,
  opisanym w uwadze.

### Architektura

- [OK] zgodnosc-z-architektura
  bramka architektura: Tests run 2, Failures 0. Reguła kwoty.md spełniona w
  ZamowienieService.java:18-19, 56 i 63. pom.xml bez zmian (bramka zakres: 1
  plik).
- [OK] granice-odpowiedzialnosci
  Nowe metody są w ZamowienieService (pakiet pl.asf.zamowienia), tak jak wskazuje
  wymaganie ZAM-3.
- [OK] kontrakty-api
  Diff +16/-0: doszły tylko 2 publiczne metody wymagane przez ZAM-3
  (ZamowienieService.java:52 i 62). Sygnatury istniejących metod (linie 23-50) są
  bez zmian.
- [OK] brak-zbednych-abstrakcji
  Diff nie dodaje klas, interfejsów ani konfiguracji, tylko 2 stałe i 2 metody
  (ZamowienieService.java:18-19 i 52-64).

### Kod

- [OK] czytelnosc
  Stałe mają nazwy KOSZT_DOSTAWY i PROG_DARMOWEJ_DOSTAWY
  (ZamowienieService.java:18-19), nie ma liczb wpisanych w kod ani martwego kodu.
  Drobna redundancja setScale w linii 59 opisana w uwadze.
- [OK] wyjatki-i-transakcje
  Nowe metody tylko czytają stan i nie biorą parametrów
  (ZamowienieService.java:52-64). Błędne dane odrzuca już dodajPozycje przez
  IllegalArgumentException (linie 24-29).
- [OK] wspolbieznosc-i-brzegi
  Brzegi sprawdzone: pusta lista (linia 53), próg włącznie przez >= 0 (linia 56),
  zaokrąglenie przed porównaniem (linia 44), 1010.52 i 1010.53 (linie 48-49).
  Współdzielony stan singletona istniał już wcześniej i jest opisany w uwadze.
- [OK] brak-zbednych-zmian
  Diff obejmuje tylko ZamowienieService.java: +16 linii, same stałe i metody
  ZAM-3. Brak zmian formatowania i refaktorów.

### Security

- [ND] autoryzacja
  W src/main nie ma warstwy web ani endpointów (Glob src/main/** -> 5 plików,
  żadnego kontrolera). Zmiana to czysta logika domenowa.
- [ND] izolacja-tenantow
  Zmiana nie dodaje stanu ani pojęcia klienta, metody tylko czytają istniejącą
  listę pozycji. Grep pokazuje, że ZamowienieService nie jest nigdzie
  wstrzykiwany.
- [OK] walidacja-wejscia
  Nowe metody nie przyjmują wejścia. Dane do obliczeń sprawdza dodajPozycje w
  ZamowienieService.java:24-29 (ilosc > 0, cena nie null i nie ujemna).
- [OK] sekrety
  bramka sekrety: 1 plik, 0 trafień. W ZamowienieService.java:18-19 są tylko stałe
  kwotowe.

### Testy

- [NIE] testy-jednostkowe
  Kryteria 3 (959.99), 6 (1010.52/1010.53), 7 (959.994/959.995) i 11 nie mają
  testu: DostawaTest.java:12-46 ma tylko 4 przypadki (100, 960, 4x250, puste). Tak
  samo piszą raporty analityka, developera i testera.
- [ND] testy-integracyjne
  Zmiana nie dotyka połączeń między modułami. Wszystko dzieje się w jednej klasie,
  a pakiet zwroty z niej nie korzysta (ZwrotyService.java:1-34).
- [OK] testy-regresyjne
  surefire-reports: ZamowienieServiceTest 8/0/0, ZwrotyServiceTest 2/0/0,
  ArchitekturaTest 2/0/0. Bramka zakres pokazuje 1 zmieniony plik, więc testy nie
  były ruszane.
- [OK] wiarygodnosc-asercji
  DostawaTest.java:17-45: isEqualTo(new BigDecimal(...)) z wartościami z tabeli
  docs/dostawa.md:22-26, razem ze skalą. Testy powstały przed implementacją (były
  czerwone według wymagania).

### Integracja

- [ND] frontend-backend
  W projekcie nie ma frontendu ani innych konsumentów. Grep kosztDostawy|doZaplaty
  znajduje te metody tylko w ZamowienieService i DostawaTest.
- [OK] kompatybilnosc-api
  Diff +16/-0: wartosc() i wartoscPoRabacie() bez zmian
  (ZamowienieService.java:37-50), a ZamowienieServiceTest przechodzi 8/0/0.
- [ND] migracje
  Nie ma utrwalania danych: stan to lista w pamięci (ZamowienieService.java:21).
  Brak schematu i migracji.
- [OK] pipeline-sha
  Bramki i niezależne review mają wersję kodu 922b12050832758f, tę samą co teczka.
  Surefire 16/0/0 jest zgodny z bramką testy.

### Dostarczenie

- [OK] dokumentacja
  docs/dostawa.md:7-16 opisuje dokładnie to, co robi ZamowienieService.java:18-19
  i 52-64. Nie znalazłem sprzeczności.
- [OK] git-diff
  Teczka i raport developera (git status --short) pokazują tylko
  src/main/java/pl/asf/zamowienia/ZamowienieService.java. Bramka zakres: 1
  zmieniony, 1 dozwolony z analizy.
- [OK] definition-of-done
  Są wszystkie raporty: analityk, developer i tester (każdy z self_review), 6
  bramek PASS oraz niezależne review OK na wersji 922b12050832758f.
- [OK] gotowosc-mr
  Mały diff (+16) z nazwanymi stałymi, a zachowanie opisuje docs/dostawa.md.
  Otwarte sprawy (brak testów kryteriów 3, 6 i 7, pozycje za 0.00) są jawnie
  zapisane w raportach i w uwagach.

## Ustalenia blokujące

1. kryterium 3 bez testu: Liczone ręcznie: 959.99 compareTo 960 < 0, więc dostawa
   14.99 i do zapłaty 974.98. Żaden test w raporcie nie używa wartości 959.99 dla
   dostawy. Kryterium jest bez testu.
2. kryterium 6 bez testu: Liczone ręcznie: 1010.52-50.5260=959.9940, po
   zaokrągleniu 959.99, więc 14.99 i 974.98. 1010.53-50.5265=960.0035, po
   zaokrągleniu 960.00, więc 0.00 i 960.00 (linie 48-49 i 56). Żaden test nie
   pokrywa tych wartości. Kryterium jest bez testu.
3. kryterium 7 bez testu: wartoscPoRabacie zaokrągla wartość surową HALF_UP (linia
   44): 959.995 daje 960.00, a compareTo >= 0 daje dostawę 0.00. 959.994 daje
   959.99 i dostawę 14.99.
   ZamowienieServiceTest.progRabatuLiczonyOdWartosciZaokraglonejDoGroszy sprawdza
   zaokrąglenie przy progu rabatu, a nie przy progu dostawy. Kryterium jest bez
   testu.
4. kryterium 11 bez testu: Stałe są tworzone z napisu (linie 18-19), próg sprawdza
   compareTo (linia 56), zaokrąglanie robi setScale(2, HALF_UP) (linie 54-63). Grep
   "double|float" w src/main nic nie znalazł. Zgodność z regułą sprawdziłem tylko w
   kodzie: żaden test tego nie weryfikuje, a ArchitekturaTest nie sprawdza typów
   kwot.
5. punkt testy-jednostkowe: Kryteria 3 (959.99), 6 (1010.52/1010.53), 7
   (959.994/959.995) i 11 nie mają testu: DostawaTest.java:12-46 ma tylko 4
   przypadki (100, 960, 4x250, puste). Tak samo piszą raporty analityka, developera
   i testera.

## Uwagi, które nie blokują

1. src/test/java/pl/asf/zamowienia/DostawaTest.java:10 Kryteria 3, 6 i 7 nie mają
   testu: 959.99, 1010.52/1010.53 oraz surowe 959.994/959.995. To najbardziej
   ryzykowne brzegi zaokrągleń w zmianie o wysokim ryzyku płatności. Kod jest
   poprawny według mojego ręcznego przeliczenia, ale nic nie chroni go przed
   regresją. Proponuję, żeby człowiek dopisał te przypadki do DostawaTest, bo testy
   zmienia tylko człowiek.
2. src/main/java/pl/asf/zamowienia/ZamowienieService.java:53 Zamówienie z pozycjami
   za 0.00 nie jest puste, więc płaci 14.99 za dostawę. Wynika to z definicji w
   kryterium 1 (liczbaPozycji()==0), ale docs/dostawa.md:10 tego nie rozstrzyga.
   Analityk oznaczył to do potwierdzenia przez biznes.
3. src/main/java/pl/asf/zamowienia/ZamowienieService.java:59
   KOSZT_DOSTAWY.setScale(2, HALF_UP) nic nie zmienia, bo stała ma już skalę 2.
   BigDecimal.ZERO.setScale(2, HALF_UP) jest powtórzone w liniach 54 i 57. To
   kosmetyka i nie wpływa na wynik.
4. src/main/java/pl/asf/zamowienia/ZamowienieService.java:63 doZaplaty() liczy
   wartoscPoRabacie() dwa razy: raz wprost i raz przez kosztDostawy() w linii 56.
   ZamowienieService to singleton @Service z mutowalnym ArrayList (linie 10 i 21).
   Gdyby lista zmieniła się w trakcie obliczeń, wynik może być niespójny. To wada
   projektu sprzed tej zmiany; dziś serwis nie jest nigdzie wstrzykiwany.

## Podsumowanie audytora

Kod spełnia wszystkie 11 kryteriów: kosztDostawy() i doZaplaty() działają zgodnie z
docs/dostawa.md i regułą kwoty.md, a bramki i surefire pokazują 16/0/0 na wersji
922b12050832758f. Jedyna istotna luka to brak testów dla kryteriów 3, 6, 7 i 11
(brzegi 959.99, 1010.52/1010.53, 959.994/959.995), które potwierdziłem tylko ręcznym
przeliczeniem; nie blokuje, ale testy powinien dopisać człowiek.
