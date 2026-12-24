# Master review: ZAM-3

- werdykt: **NIEWAZNY**
- powód: audyt niepelny albo bez pokrycia: kryterium 1: testu
  DostawaTest.pusteZamowienieNieMaDostawy nie ma w raporcie testow; kryterium 2:
  testu DostawaTest.zamowieniePonizejProguPlaciZaDostawe nie ma w raporcie
  testow; kryterium 4: testu DostawaTest.zamowienieOdProguMaDostaweZaDarmo nie
  ma w raporcie testow; kryterium 5: testu
  DostawaTest.progDostawyLiczonyOdWartosciPoRabacie nie ma w raporcie testow
  (+4)
- treść audytu: NIEPELNA
- wersja kodu: `922b12050832758f` (HEAD d454396, zmienione pliki: 1)
- model: opus -> claude-opus-5-5
- wysiłek: wymagany xhigh, zmierzony xhigh
- sesja: 149 s, 21 tur, 0.48 USD (szacunek po stronie klienta)
- narzędzia: Read, Grep, Glob (tylko odczyt), odmowy strażnika: 0

## Kryteria: wymaganie -> kod -> test

1. Puste zamówienie (liczbaPozycji()==0): kosztDostawy() = 0.00 (scale 2),
   doZaplaty() = 0.00.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:53
   - test: DostawaTest.pusteZamowienieNieMaDostawy (NIE_MA)
   - pozycje.isEmpty() (to samo co liczbaPozycji()==0) zwraca ZERO.setScale(2) =
     0.00. doZaplaty: wartoscPoRabacie() pustego zamówienia = 0.00 (linia 44), suma
     0.00. Test porównuje isEqualTo("0.00"), czyli też skalę.

2. Jedna pozycja 100.00: kosztDostawy() = 14.99, doZaplaty() = 114.99.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:59
   - test: DostawaTest.zamowieniePonizejProguPlaciZaDostawe (NIE_MA)
   - 100.00 < 960, więc wynik to KOSZT_DOSTAWY = 14.99, a doZaplaty (linia 63) =
     114.99.

3. Wartość 959.99: kosztDostawy() = 14.99, doZaplaty() = 974.98.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:56
   - test: BRAK
   - Ręcznie: 959.99 < 960, więc 14.99, a doZaplaty = 974.98. Żaden test tego nie
     sprawdza, choć przykład stoi w tabeli docs/dostawa.md:24. W DostawaTest nie ma
     przypadku 959.99.

4. Wartość 960.00 (próg włącznie, poniżej progu rabatu): kosztDostawy() = 0.00,
   doZaplaty() = 960.00.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:56
   - test: DostawaTest.zamowienieOdProguMaDostaweZaDarmo (NIE_MA)
   - compareTo(PROG_DARMOWEJ_DOSTAWY) >= 0 obejmuje próg włącznie: 960.00 daje
     0.00, a doZaplaty = 960.00.

5. 4 x 250.00 = 1000.00, po rabacie 950.00: kosztDostawy() = 14.99, doZaplaty() =
   964.99. Próg dostawy liczy się od wartoscPoRabacie().
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:56
   - test: DostawaTest.progDostawyLiczonyOdWartosciPoRabacie (NIE_MA)
   - Próg jest porównywany z wartoscPoRabacie(), a nie z wartosc(): 1000.00 daje
     950.00, potem 14.99 i doZaplaty = 964.99. Test sprawdza wszystkie trzy
     wartości.

6. Wartość 1010.52 (po rabacie 959.99): dostawa 14.99, do zapłaty 974.98. Wartość
   1010.53 (po rabacie 960.00): dostawa 0.00, do zapłaty 960.00.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:56
   - test: BRAK
   - Ręcznie przez linie 48-49: 1010.52-50.5260=959.9940, po zaokrągleniu 959.99,
     więc 14.99 i 974.98. 1010.53-50.5265=960.0035, po zaokrągleniu 960.00, więc
     0.00 i 960.00. Kod jest poprawny, ale żaden test tego nie sprawdza.

7. Wartość surowa 959.995 (po zaokrągleniu 960.00): dostawa 0.00. Wartość surowa
   959.994 (po zaokrągleniu 959.99): dostawa 14.99.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:44
   - test: BRAK
   - wartoscPoRabacie() najpierw zaokrągla wartość surową: 959.995 daje 960.00,
     więc 0.00; 959.994 daje 959.99, więc 14.99. Żaden test nie dotyczy dostawy.
     ZamowienieServiceTest.progRabatuLiczonyOdWartosciZaokraglonejDoGroszy sprawdza
     tylko próg rabatu.

8. kosztDostawy() i doZaplaty() mają zawsze dokładnie 2 miejsca po przecinku (testy
   używają isEqualTo(BigDecimal), które porównuje też skalę).
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:54
   - test: DostawaTest.pusteZamowienieNieMaDostawy (NIE_MA)
   - Każda ścieżka kończy się setScale(2, HALF_UP) (linie 54, 57, 59, 63).
     Wszystkie testy DostawaTest używają isEqualTo(BigDecimal), czyli equals ze
     skalą. Gdyby kod zwracał samo BigDecimal.ZERO, test pustego zamówienia by nie
     przeszedł.

9. doZaplaty() = wartoscPoRabacie() + kosztDostawy(), skala 2, HALF_UP.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:63
   - test: DostawaTest.progDostawyLiczonyOdWartosciPoRabacie (NIE_MA)
   - wartoscPoRabacie().add(kosztDostawy()).setScale(2, HALF_UP). Test sprawdza
     osobno składnik 950.00 i sumę 964.99.

10. wartosc() i wartoscPoRabacie() bez zmian. Pozostałe testy zielone, w tym
   ArchitekturaTest.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:43
   - test: ZamowienieServiceTest.zamowienieOdTysiacaDostajePiecProcentRabatu (NIE_MA)
   - Diff ma 16 linii dodanych i 0 usuniętych. Linie 37-50 (wartosc,
     wartoscPoRabacie) są bez zmian. Bramki: testy 16/0/0, architektura 2/0/0 dla
     922b12050832758f, a w src/test jest 16 adnotacji @Test/@ArchTest.

11. Zgodność z .claude/rules/kwoty.md: stałe z napisu (new BigDecimal("14.99"), new
   BigDecimal("960")), próg przez compareTo, zaokrąglanie przez setScale(2,
   RoundingMode.HALF_UP), bez double i float.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:18
   - test: BRAK
   - Stałe są tworzone z napisu (linie 18-19), próg sprawdza compareTo (linia 56),
     zaokrąglanie robi setScale(2, HALF_UP) (linie 54-63). Grep "double|float" w
     src/main nic nie znajduje. To reguła kodu, której nie sprawdza żaden test
     jednostkowy: ocena pochodzi z przeglądu kodu i bramki styl PASS.

## Lista kontrolna: 28 punktów (OK 21, NIE 1, ND 6)

### Biznes

- [OK] zgodnosc-z-wymaganiem
  ZamowienieService.java:52-64 realizuje docs/dostawa.md:7-15: 14.99, próg 960 od
  wartoscPoRabacie, puste zamówienie 0.00, suma ze skalą 2.
- [OK] kryteria-akceptacji
  Wszystkie 11 kryteriów są spełnione w kodzie. Kryteria 3, 6, 7 przeliczyłem
  ręcznie: 959.9940 daje 959.99, a 960.0035 daje 960.00
  (ZamowienieService.java:44,49,56).
- [OK] kompletnosc-funkcji
  Każda ścieżka z docs/dostawa.md ma kod: puste zamówienie (:53), od progu (:56),
  poniżej progu (:59), kwota do zapłaty (:63).
- [OK] brak-nieuzgodnionych-zalozen
  Puste zamówienie to pozycje.isEmpty() (:53), zgodnie z kryterium 1
  (liczbaPozycji()==0). Stałe są w serwisie, jak PROG_RABATU (:16). Przypadek
  pozycji za 0.00 zgłosił analityk i czeka on na potwierdzenie biznesu (uwaga).

### Architektura

- [OK] zgodnosc-z-architektura
  Reguły z .claude/rules/kwoty.md są przestrzegane (:18-19, :56, :54-63). Bramka
  architektura: Tests run 2, Failures 0.
- [OK] granice-odpowiedzialnosci
  Metody leżą w ZamowienieService (pakiet pl.asf.zamowienia), zgodnie z treścią
  wymagania.
- [OK] kontrakty-api
  Diff dodaje 16 linii i nic nie usuwa: dochodzą tylko publiczne kosztDostawy()
  (:52) i doZaplaty() (:62), istniejące sygnatury są bez zmian.
- [OK] brak-zbednych-abstrakcji
  Zmiana to dwie stałe (:18-19) i dwie metody, bez interfejsów i bez konfiguracji.

### Kod

- [OK] czytelnosc
  Stałe mają nazwy (:18-19), nie ma martwego kodu. Drobne powtórzenia w :54/:57 i
  zbędne setScale w :59 opisuję w uwadze.
- [ND] wyjatki-i-transakcje
  Nowe metody nie mają parametrów, tylko czytają stan i niczego nie zmieniają.
  Błędne dane odrzuca już istniejące dodajPozycje (:24-29), którego zmiana nie
  dotyka.
- [OK] wspolbieznosc-i-brzegi
  Zero i pusta lista: :53. Próg włącznie: >=0 w :56. Zaokrąglanie przed progiem:
  :44 i :49 (959.995 daje 0.00, 1010.53 daje 0.00). Stanowy singleton istniał
  wcześniej i jest poza zakresem (uwaga).
- [OK] brak-zbednych-zmian
  Diff dotyczy jednego pliku i ma 16 dodanych linii. Bramka zakres: zmienione 1,
  dozwolone 1.

### Security

- [ND] autoryzacja
  To czysta logika domenowa bez endpointów i zabezpieczeń. W src/main nie ma
  warstwy web (Grep ZamowienieService: tylko serwis i testy).
- [ND] izolacja-tenantow
  Zmiana nie wprowadza danych klientów ani pojęcia tenanta, a obliczenia działają
  w pamięci jednego obiektu.
- [OK] walidacja-wejscia
  Nowe metody nie przyjmują wejścia. Dane pozycji sprawdza dodajPozycje: ilosc<=0
  oraz cena null lub ujemna kończą się IllegalArgumentException (:24-29).
- [OK] sekrety
  Bramka sekrety: PASS, 1 plik, 0 trafień. Diff zawiera tylko stałe kwotowe.

### Testy

- [NIE] testy-jednostkowe
  DostawaTest.java:12-46 ma 4 testy dla kryteriów 1, 2, 4, 5 (oraz pośrednio 8,
  9). Kryteria 3 (959.99), 6 (1010.52/1010.53) i 7 (959.994/959.995) nie mają
  testu, a kryterium 11 sprawdza tylko przegląd kodu.
- [ND] testy-integracyjne
  Zmiana dotyczy jednej klasy i nie łączy modułów. Nowe metody nie mają połączeń z
  innymi modułami.
- [OK] testy-regresyjne
  Bramka testy: 16/0/0. Zgadza się to z liczbą 16 adnotacji @Test/@ArchTest w
  src/test (ZamowienieServiceTest 8, ArchitekturaTest 2, ZwrotyServiceTest 2,
  DostawaTest 4). src/test jest bez zmian (bramka zakres).
- [OK] wiarygodnosc-asercji
  DostawaTest sprawdza wartości z tabeli docs/dostawa.md:22-26 przez isEqualTo,
  czyli ze skalą. Testy napisał człowiek, zanim powstał kod (były czerwone).

### Integracja

- [ND] frontend-backend
  Nie ma frontendu ani innych serwisów: Grep ZamowienieService znajduje tylko
  serwis, testy i CLAUDE.md.
- [OK] kompatybilnosc-api
  wartosc() i wartoscPoRabacie() są bez zmian (:37-50), zmiana tylko dodaje
  metody. ZamowienieServiceTest daje 8/0/0.
- [ND] migracje
  Nie ma utrwalania danych ani schematu, stan jest trzymany w pamięci (:21).
- [OK] pipeline-sha
  Bramki i niezależne review mają wersję 922b12050832758f, tę samą co teczka.
  Plików target/surefire-reports nie ma na dysku (Grep: Path does not exist),
  opisuję to w uwadze.

### Dostarczenie

- [OK] dokumentacja
  docs/dostawa.md:7-26 opisuje to zachowanie i zgadza się z kodem: "co najmniej
  960,00" odpowiada >=0 w :56.
- [OK] git-diff
  Zmieniony plik ZamowienieService.java jest tym samym, który podaje raport
  developera i analiza w sekcji pliki. Bramka zakres: PASS.
- [OK] definition-of-done
  Teczka ma self-review analityka, developera i testera, 6 bramek PASS i
  niezależne review (3 ślepe sesje, OK).
- [OK] gotowosc-mr
  Diff jest mały (+16, jeden plik) i czytelny. W opisie MR trzeba podać otwarte
  punkty: brak testów dla kryteriów 3, 6, 7 i założenie o pozycjach za 0.00.

## Ustalenia blokujące

1. kryterium 3 bez testu: Ręcznie: 959.99 < 960, więc 14.99, a doZaplaty = 974.98.
   Żaden test tego nie sprawdza, choć przykład stoi w tabeli docs/dostawa.md:24. W
   DostawaTest nie ma przypadku 959.99.
2. kryterium 6 bez testu: Ręcznie przez linie 48-49: 1010.52-50.5260=959.9940, po
   zaokrągleniu 959.99, więc 14.99 i 974.98. 1010.53-50.5265=960.0035, po
   zaokrągleniu 960.00, więc 0.00 i 960.00. Kod jest poprawny, ale żaden test tego
   nie sprawdza.
3. kryterium 7 bez testu: wartoscPoRabacie() najpierw zaokrągla wartość surową:
   959.995 daje 960.00, więc 0.00; 959.994 daje 959.99, więc 14.99. Żaden test nie
   dotyczy dostawy.
   ZamowienieServiceTest.progRabatuLiczonyOdWartosciZaokraglonejDoGroszy sprawdza
   tylko próg rabatu.
4. kryterium 11 bez testu: Stałe są tworzone z napisu (linie 18-19), próg sprawdza
   compareTo (linia 56), zaokrąglanie robi setScale(2, HALF_UP) (linie 54-63). Grep
   "double|float" w src/main nic nie znajduje. To reguła kodu, której nie sprawdza
   żaden test jednostkowy: ocena pochodzi z przeglądu kodu i bramki styl PASS.
5. punkt testy-jednostkowe: DostawaTest.java:12-46 ma 4 testy dla kryteriów 1, 2,
   4, 5 (oraz pośrednio 8, 9). Kryteria 3 (959.99), 6 (1010.52/1010.53) i 7
   (959.994/959.995) nie mają testu, a kryterium 11 sprawdza tylko przegląd kodu.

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
6. kryterium 9: testu DostawaTest.progDostawyLiczonyOdWartosciPoRabacie nie ma w
   raporcie testow
7. kryterium 10: testu
   ZamowienieServiceTest.zamowienieOdTysiacaDostajePiecProcentRabatu nie ma w
   raporcie testow
8. uwaga (pipeline-sha): plik target/surefire-reports nie istnieje

## Uwagi, które nie blokują

1. src/test/java/pl/asf/zamowienia/DostawaTest.java:10 Kryteria 3, 6 i 7 nie mają
   testu. To przypadki graniczne, w których zaokrąglenie rabatu decyduje o progu
   dostawy, a ryzyko zmiany jest WYSOKIE (płatności). Ręcznie kod jest poprawny:
   1010.52 daje 959.99 i 14.99, 1010.53 daje 960.00 i 0.00, 959.995 daje 0.00. Bez
   testu nikt nie zauważy regresji, na przykład porównania surowej wartości z
   progiem. Brakuje też testu dla przykładu 959,99 z docs/dostawa.md:24. Dopisanie
   testów to decyzja człowieka. Niezależne review tego nie zgłosiło.
2. src/main/java/pl/asf/zamowienia/ZamowienieService.java:53 dodajPozycje przyjmuje
   cenę 0.00 (:27 odrzuca tylko signum<0). Zamówienie złożone wyłącznie z pozycji
   za 0.00 płaci więc 14.99 i doZaplaty = 14.99. docs/dostawa.md:10 nie mówi, co
   znaczy "puste", a kod trzyma się kryterium 1 (liczbaPozycji()==0). Założenie
   analityka wciąż czeka na potwierdzenie biznesu.
3. target/surefire-reports:0 Na dysku nie ma raportów testów: katalog target/ nie
   istnieje (Read i Grep: Path does not exist). Nazwy testów biorę ze źródeł
   src/test, a wyniki z bramek programu (16/0/0 dla 922b12050832758f), co zgadza
   się z 16 adnotacjami testowymi w źródłach. Wyniku poszczególnych metod nie da
   się sprawdzić w raporcie.
4. src/main/java/pl/asf/zamowienia/ZamowienieService.java:54
   BigDecimal.ZERO.setScale(2, HALF_UP) powtarza się w :54 i :57, a
   KOSZT_DOSTAWY.setScale(2, HALF_UP) w :59 nic nie zmienia, bo stała ma już skalę
   2. doZaplaty liczy wartoscPoRabacie() dwa razy: wprost i przez kosztDostawy().
   To sprawy kosmetyczne bez wpływu na wynik.
5. src/main/java/pl/asf/zamowienia/ZamowienieService.java:21 Problem istniał przed
   ZAM-3: klasa ma adnotację @Service, więc Spring tworzy ją jako singleton, a
   trzyma ona zmienną ArrayList pozycji. Wstrzyknięta przez Springa mieszałaby
   zamówienia różnych klientów, a ArrayList nie jest bezpieczna wątkowo. Nowe
   metody tylko czytają stan, więc tego nie pogarszają. Sprawa jest poza zakresem
   zmiany.

## Podsumowanie audytora

Zmiana w ZamowienieService.java (+16 linii) spełnia wszystkie 11 kryteriów: kryteria
3, 6 i 7 przeliczyłem ręcznie, a bramki dla wersji 922b12050832758f przeszły
(16/0/0). Nie blokuje, ale zostaje: kryteria 3, 6 i 7 nie mają testów
(testy-jednostkowe NIE, testy dopisuje człowiek), raportów surefire nie ma na dysku,
a założenie o pozycjach za 0.00 czeka na potwierdzenie biznesu.
