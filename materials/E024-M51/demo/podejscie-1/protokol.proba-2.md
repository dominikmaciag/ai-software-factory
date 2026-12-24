# Master review: ZAM-3

- werdykt: **POPRAWKI**
- powód: 5 ustalenia blokujace: kryterium 3 bez testu: Żaden test nie sprawdza tego
  kryterium: przypadku 959.99 nie ma w DostawaTest, chociaż jest w tabeli w
  docs/dostawa.md:24. Z analizy kodu: 959.99.compareTo(960) < 0, więc 14.99,
- treść audytu: POPRAWKI
- wersja kodu: `922b12050832758f` (HEAD d454396, zmienione pliki: 1)
- model: opus -> claude-opus-5-5
- wysiłek: wymagany xhigh, zmierzony xhigh
- sesja: 144 s, 16 tur, 0.65 USD (szacunek po stronie klienta)
- narzędzia: Read, Grep, Glob (tylko odczyt), odmowy strażnika: 0

## Kryteria: wymaganie -> kod -> test

1. Puste zamówienie (liczbaPozycji()==0): kosztDostawy() = 0.00 (scale 2),
   doZaplaty() = 0.00.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:53
   - test: DostawaTest.pusteZamowienieNieMaDostawy (PASS)
   - pozycje.isEmpty() zwraca ZERO.setScale(2), czyli 0.00. doZaplaty:
     wartoscPoRabacie() dla pustego zamówienia daje 0.00 (linia 44), więc suma to
     0.00. Test sprawdza obie wartości przez isEqualTo("0.00"), czyli razem ze
     skalą. Bez warunku z linii 53 puste zamówienie płaciłoby 14.99, więc test go
     pilnuje.

2. Jedna pozycja 100.00: kosztDostawy() = 14.99, doZaplaty() = 114.99.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:59
   - test: DostawaTest.zamowieniePonizejProguPlaciZaDostawe (PASS)
   - 100.00 < 960, więc metoda zwraca KOSZT_DOSTAWY 14.99, a doZaplaty
     100.00+14.99=114.99. Test sprawdza obie wartości.

3. Wartość 959.99: kosztDostawy() = 14.99, doZaplaty() = 974.98.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:56
   - test: BRAK
   - Żaden test nie sprawdza tego kryterium: przypadku 959.99 nie ma w DostawaTest,
     chociaż jest w tabeli w docs/dostawa.md:24. Z analizy kodu:
     959.99.compareTo(960) < 0, więc 14.99, a 959.99+14.99=974.98. Bez tego testu
     nikt nie wykryje progu przesuniętego w przedział (950, 960], np. na "959.99",
     bo pozostałe testy dalej przejdą.

4. Wartość 960.00 (próg włącznie, poniżej progu rabatu): kosztDostawy() = 0.00,
   doZaplaty() = 960.00.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:56
   - test: DostawaTest.zamowienieOdProguMaDostaweZaDarmo (PASS)
   - Warunek compareTo(PROG_DARMOWEJ_DOSTAWY) >= 0 obejmuje sam próg. Dla 960.00
     compareTo daje 0, więc dostawa 0.00, a do zapłaty 960.00. Test zabija mutację
     '>' zamiast '>='.

5. 4 x 250.00 = 1000.00, po rabacie 950.00: kosztDostawy() = 14.99, doZaplaty() =
   964.99. Próg dostawy liczy się od wartoscPoRabacie().
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:56
   - test: DostawaTest.progDostawyLiczonyOdWartosciPoRabacie (PASS)
   - Próg jest porównywany z wartoscPoRabacie() (950.00 < 960), a nie z wartosc().
     Dostawa 14.99, do zapłaty 964.99. Test zabija mutację, w której próg liczy się
     od wartosc().

6. Wartość 1010.52 (po rabacie 959.99): dostawa 14.99, do zapłaty 974.98. Wartość
   1010.53 (po rabacie 960.00): dostawa 0.00, do zapłaty 960.00.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:56
   - test: BRAK
   - Żaden test nie sprawdza tego kryterium. Przeliczyłem ręcznie:
     1010.52-50.5260=959.9940, po zaokrągleniu 959.99, więc 14.99 i do zapłaty
     974.98. 1010.53-50.5265=960.0035, po zaokrągleniu 960.00, więc 0.00 i do
     zapłaty 960.00. Zaokrąglanie robi wartoscPoRabacie() w linii 49.

7. Wartość surowa 959.995 (po zaokrągleniu 960.00): dostawa 0.00. Wartość surowa
   959.994 (po zaokrągleniu 959.99): dostawa 14.99.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:44
   - test: BRAK
   - Żaden test nie sprawdza tego kryterium. Z analizy kodu: wartoscPoRabacie()
     zaokrągla wartość surową przez setScale(2, HALF_UP) (linia 44), zanim porówna
     ją z progiem w linii 56. 959.995 daje 960.00, więc dostawa 0.00. 959.994 daje
     959.99, więc 14.99.

8. kosztDostawy() i doZaplaty() mają zawsze dokładnie 2 miejsca po przecinku (testy
   używają isEqualTo(BigDecimal), które porównuje też skalę).
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:63
   - test: DostawaTest.pusteZamowienieNieMaDostawy (PASS)
   - Każda ścieżka zwraca kwotę ze skalą 2: linie 54, 57, 59 (setScale(2)) i 63
     (setScale(2) na sumie). Testy porównują przez isEqualTo(BigDecimal), więc
     skala też jest sprawdzana. Najostrzej robią to przypadki 0.00 (w
     pusteZamowienieNieMaDostawy i zamowienieOdProguMaDostaweZaDarmo), bo samo
     BigDecimal.ZERO ma skalę 0.

9. doZaplaty() = wartoscPoRabacie() + kosztDostawy(), skala 2, HALF_UP.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:63
   - test: DostawaTest.progDostawyLiczonyOdWartosciPoRabacie (PASS)
   - Metoda zwraca wartoscPoRabacie().add(kosztDostawy()).setScale(2, HALF_UP).
     Test sprawdza i składnik wartoscPoRabacie()=950.00, i sumę 964.99.

10. wartosc() i wartoscPoRabacie() bez zmian. Pozostałe testy zielone, w tym
   ArchitekturaTest.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:43
   - test: ZamowienieServiceTest.progRabatuLiczonyOdWartosciZaokraglonejDoGroszy (PASS)
   - Diff ma +16/-0 linii, a wartosc() (37-41) i wartoscPoRabacie() (43-50) są
     nietknięte. Raporty surefire: ZamowienieServiceTest 8/0/0, ArchitekturaTest
     2/0/0 (serwisyNieZalezaOdWarstwyWeb, klasySerwisowKonczaSieNaService),
     ZwrotyServiceTest 2/0/0.

11. Zgodność z .claude/rules/kwoty.md: stałe z napisu (new BigDecimal("14.99"), new
   BigDecimal("960")), próg przez compareTo, zaokrąglanie przez setScale(2,
   RoundingMode.HALF_UP), bez double i float.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:18
   - test: BRAK
   - Żaden test nie sprawdza tego kryterium, bo ArchitekturaTest nie ma reguły o
     BigDecimal. Z kodu: stałe są tworzone z napisu (linie 18-19), próg porównuje
     compareTo (56), zaokrągla setScale(2, HALF_UP) (54, 57, 59, 63). W pliku nie
     ma double ani float.

## Lista kontrolna: 28 punktów (OK 20, NIE 1, ND 7)

### Biznes

- [OK] zgodnosc-z-wymaganiem
  ZamowienieService.java:52-64 dodaje kosztDostawy() i doZaplaty() zgodnie z
  docs/dostawa.md:7-16. Wszystkie wiersze tabeli z dostawa.md:22-26 przeliczyłem
  na kodzie i się zgadzają.
- [OK] kryteria-akceptacji
  Kod spełnia wszystkie 11 kryteriów. Przypadki 3, 6 i 7 przeliczyłem ręcznie:
  974.98, 959.9940→959.99, 960.0035→960.00, 959.995→960.00.
- [OK] kompletnosc-funkcji
  ZamowienieService.java:53 (puste), :56 (próg od wartości po rabacie, włącznie),
  :59 (płatna), :63 (suma). Każda ścieżka z dostawa.md:7-15 jest obsłużona.
- [OK] brak-nieuzgodnionych-zalozen
  ZamowienieService.java:53 rozpoznaje puste zamówienie przez pozycje.isEmpty(),
  zgodnie z definicją z kryterium 1 (liczbaPozycji()==0). Otwarte założenie o
  pozycjach w cenie 0.00 jest opisane w raportach i wymaga decyzji biznesu
  (uwaga).

### Architektura

- [OK] zgodnosc-z-architektura
  Bramka architektura: PASS (2/0/0). TEST-pl.asf.zamowienia.ArchitekturaTest.xml:
  2 testcase bez failure. Reguły z .claude/rules/kwoty.md są spełnione w
  ZamowienieService.java:18-19, 56, 63.
- [OK] granice-odpowiedzialnosci
  Metody leżą w ZamowienieService.java, a wymaganie ZAM-3 wskazuje właśnie tę
  klasę.
- [OK] kontrakty-api
  Diff ma tylko dodane linie (+16/-0): dwie nowe publiczne metody bezparametrowe
  zwracające BigDecimal (:52, :62). Istniejące sygnatury są bez zmian.
- [OK] brak-zbednych-abstrakcji
  Diff nie dodaje klas, interfejsów ani konfiguracji. Są tylko 2 stałe i 2 metody
  w ZamowienieService.java.

### Kod

- [OK] czytelnosc
  Stałe KOSZT_DOSTAWY i PROG_DARMOWEJ_DOSTAWY (ZamowienieService.java:18-19)
  zastępują liczby w kodzie, nazwy są zgodne z domeną. Drobiazgi: zbędne setScale
  na KOSZT_DOSTAWY (:59) i powtórzone ZERO.setScale (:54, :57), patrz uwaga.
- [ND] wyjatki-i-transakcje
  Nowe metody nie przyjmują danych i nie zmieniają stanu, tylko czytają listę
  pozycji. Walidacja wejścia w dodajPozycje (:24-29) jest bez zmian.
- [OK] wspolbieznosc-i-brzegi
  Brzegi przeliczyłem na kodzie: pusta lista (:53), próg włącznie (:56 '>='),
  959.99, 1010.52/1010.53, 959.994/959.995 (zaokrąglenie w :44 i :49). Testem
  pokryte są tylko pusta lista i 960.00. Brak bezpieczeństwa wątkowego to stan
  sprzed zmiany (uwaga).
- [OK] brak-zbednych-zmian
  Diff obejmuje tylko ZamowienieService.java i +16 linii potrzebnych do zadania.
  Bramka zakres: PASS (1/1).

### Security

- [ND] autoryzacja
  Zmiana nie dodaje endpointów ani warstwy web (w src/main nie ma kontrolerów). To
  czysta logika obliczeniowa w serwisie.
- [ND] izolacja-tenantow
  Zmiana nie dodaje stanu ani dostępu do danych klientów. Nowe metody czytają
  istniejącą listę pozycje. Stan zmienny w singletonie @Service to dług sprzed
  zmiany (uwaga).
- [ND] walidacja-wejscia
  kosztDostawy() i doZaplaty() nie mają parametrów. Dane do obliczeń wchodzą przez
  dodajPozycje, której walidacja (:24-29) jest bez zmian.
- [OK] sekrety
  Bramka sekrety: PASS, 1 plik, 0 trafień. Diff zawiera tylko stałe kwotowe.

### Testy

- [NIE] testy-jednostkowe
  DostawaTest ma 4 testy (TEST-pl.asf.zamowienia.DostawaTest.xml:61-64), które
  pokrywają kryteria 1, 2, 4, 5 i częściowo 8, 9. Kryteria 3 (959.99), 6
  (1010.52/1010.53), 7 (959.994/959.995) i 11 nie mają żadnego testu.
- [ND] testy-integracyjne
  Zmiana nie dotyka połączeń między modułami: brak nowych zależności, beanów i
  wywołań innych serwisów. Wszystko dzieje się w ZamowienieService.
- [OK] testy-regresyjne
  Raporty surefire: ZamowienieServiceTest 8/0/0, ArchitekturaTest 2/0/0,
  ZwrotyServiceTest 2/0/0. Bramka testy: 16/0/0. Pliki testowe są nietknięte
  (zmieniony 1 plik, bramka zakres PASS).
- [OK] wiarygodnosc-asercji
  DostawaTest.java:17-18, 26-27, 35-37, 44-45 sprawdza wartości z tabeli
  docs/dostawa.md:22-26 przez isEqualTo(BigDecimal), czyli razem ze skalą. Testy
  napisał człowiek przed implementacją, a nie developer pod kod.

### Integracja

- [ND] frontend-backend
  W projekcie nie ma frontendu ani warstwy web (Glob src/** pokazuje same serwisy
  i zwroty). Nowych metod nikt poza testami nie wywołuje (Grep
  kosztDostawy|doZaplaty).
- [OK] kompatybilnosc-api
  Zmiana jest czysto addytywna (+16/-0). wartosc() i wartoscPoRabacie() są bez
  zmian, co potwierdza ZamowienieServiceTest 8/0/0.
- [ND] migracje
  Brak persystencji i zmian danych: stan jest w pamięci
  (ZamowienieService.java:21), nie ma encji ani schematu.
- [OK] pipeline-sha
  Bramki jakości i niezależne review dotyczą wersji 922b12050832758f, czyli tej z
  teczki. Raport surefire DostawaTest 4/0/0 mógł powstać tylko po dodaniu metod
  (wcześniej test się nie kompilował).

### Dostarczenie

- [OK] dokumentacja
  docs/dostawa.md:5-26 opisuje dokładnie zachowanie z ZamowienieService.java:52-64
  i nie przeczy kodowi. CLAUDE.md już wskazuje ten dokument.
- [OK] git-diff
  Zmienione pliki to tylko ZamowienieService.java. To samo podają raport
  developera (git status --short), lista plików z analizy i bramka zakres
  (dozwolone 1, w zakresie 1).
- [OK] definition-of-done
  Teczka zawiera raporty analiza, implementacja i testy z self-review, 6 bramek
  PASS oraz niezależne review (3 sesje, OK). Self-review developera ma nieścisłość
  co do kryterium 3 (uwaga).
- [OK] gotowosc-mr
  Diff jest mały i czytelny (+16 linii w jednym pliku). Do opisu MR trzeba
  dołączyć dwie jawne sprawy z raportów: brak testów dla kryteriów 3/6/7 i otwarte
  założenie o pozycjach w cenie 0.00.

## Ustalenia blokujące

1. kryterium 3 bez testu: Żaden test nie sprawdza tego kryterium: przypadku 959.99
   nie ma w DostawaTest, chociaż jest w tabeli w docs/dostawa.md:24. Z analizy
   kodu: 959.99.compareTo(960) < 0, więc 14.99, a 959.99+14.99=974.98. Bez tego
   testu nikt nie wykryje progu przesuniętego w przedział (950, 960], np. na
   "959.99", bo pozostałe testy dalej przejdą.
2. kryterium 6 bez testu: Żaden test nie sprawdza tego kryterium. Przeliczyłem
   ręcznie: 1010.52-50.5260=959.9940, po zaokrągleniu 959.99, więc 14.99 i do
   zapłaty 974.98. 1010.53-50.5265=960.0035, po zaokrągleniu 960.00, więc 0.00 i do
   zapłaty 960.00. Zaokrąglanie robi wartoscPoRabacie() w linii 49.
3. kryterium 7 bez testu: Żaden test nie sprawdza tego kryterium. Z analizy kodu:
   wartoscPoRabacie() zaokrągla wartość surową przez setScale(2, HALF_UP) (linia
   44), zanim porówna ją z progiem w linii 56. 959.995 daje 960.00, więc dostawa
   0.00. 959.994 daje 959.99, więc 14.99.
4. kryterium 11 bez testu: Żaden test nie sprawdza tego kryterium, bo
   ArchitekturaTest nie ma reguły o BigDecimal. Z kodu: stałe są tworzone z napisu
   (linie 18-19), próg porównuje compareTo (56), zaokrągla setScale(2, HALF_UP)
   (54, 57, 59, 63). W pliku nie ma double ani float.
5. punkt testy-jednostkowe: DostawaTest ma 4 testy
   (TEST-pl.asf.zamowienia.DostawaTest.xml:61-64), które pokrywają kryteria 1, 2,
   4, 5 i częściowo 8, 9. Kryteria 3 (959.99), 6 (1010.52/1010.53), 7
   (959.994/959.995) i 11 nie mają żadnego testu.

## Uwagi, które nie blokują

1. src/test/java/pl/asf/zamowienia/DostawaTest.java:10 Kryteria 3 (959.99, czyli
   wiersz tabeli docs/dostawa.md:24), 6 (1010.52/1010.53) i 7 (959.994/959.995) nie
   mają testu. Kod liczy je poprawnie (przeliczone ręcznie), ale przy ryzyku
   WYSOKIM (płatności) przeszłaby mutacja progu na dowolną wartość z (950, 960],
   np. "959.99". Także zaokrąglanie przed porównaniem z progiem nie jest chronione.
   Rekomendacja dla człowieka: dopisać 3 testy w DostawaTest. Według CLAUDE.md
   testy zmienia człowiek, a wszystkie trzy role zgłosiły tę lukę jawnie.
2. src/main/java/pl/asf/zamowienia/ZamowienieService.java:53 Zamówienie z pozycjami
   w cenie 0.00 nie jest puste, więc płaci 14.99 (doZaplaty 14.99). Zgadza się to z
   definicją z kryterium 1 (liczbaPozycji()==0), ale docs/dostawa.md:10 tego nie
   rozstrzyga. Analityk oznaczył to jako założenie do potwierdzenia przez biznes i
   w teczce nie ma śladu, że ktoś je potwierdził.
3. src/main/java/pl/asf/zamowienia/ZamowienieService.java:59
   KOSZT_DOSTAWY.setScale(2, HALF_UP) nic nie zmienia, bo stała ma już skalę 2.
   BigDecimal.ZERO.setScale(2, ...) powtarza się w :54 i :57, więc można by go
   wydzielić do stałej albo połączyć oba warunki. Kosmetyka, wynik jest poprawny.
4. src/main/java/pl/asf/zamowienia/ZamowienieService.java:21 To stan sprzed zmiany,
   poza zakresem ZAM-3. ZamowienieService jest singletonem @Service ze zmienną
   listą pozycje (ArrayList). Wstrzyknięty np. do kontrolera dzieliłby jedno
   zamówienie między wszystkich klientów i nie jest bezpieczny wątkowo. doZaplaty()
   liczy wartoscPoRabacie() dwa razy, więc przy równoległej modyfikacji składniki
   mogą się rozjechać. Warto założyć osobne zadanie.
5. src/main/java/pl/asf/zamowienia/ZamowienieService.java:56 Self-review developera
   (punkt kryteria-pokryte) twierdzi, że DostawaTest sprawdza kryteria 1-5, 8 i 9.
   Kryterium 3 (959.99) nie ma jednak testu, co przyznają uwagi tego samego raportu
   i raport testera. Twierdzenia ról trzeba czytać krytycznie.

## Podsumowanie audytora

Kod spełnia wszystkie 11 kryteriów: przeliczyłem ręcznie przypadki 959.99,
1010.52/1010.53 i 959.994/959.995. Zmiana jest addytywna, w zakresie, a bramki
dotyczą tej samej wersji 922b12050832758f. Jedyny punkt na NIE to testy jednostkowe:
kryteria 3, 6, 7 i 11 nie mają testu, więc próg i zaokrąglanie przy cenach nie są
chronione przed regresją. Dopisanie tych testów należy do człowieka, podobnie jak
potwierdzenie założenia o pozycjach w cenie 0.00.
