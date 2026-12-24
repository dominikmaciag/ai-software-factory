# Master review: ZAM-3

- werdykt: **POPRAWKI**
- powód: 5 ustalen blokujacych: kryterium 3 bez testu; kryterium 6 bez testu; kryterium
  7 bez testu; kryterium 11 bez testu; punkt testy-jednostkowe
- treść audytu: POPRAWKI
- wersja kodu: `922b12050832758f` (HEAD d454396, zmienione pliki: 1)
- model: opus -> claude-opus-5-5
- wysiłek: wymagany xhigh, zmierzony xhigh
- sesja: 154 s, 15 tur, 0.60 USD (szacunek po stronie klienta)
- narzędzia: Read, Grep, Glob (tylko odczyt), odmowy strażnika: 0

## Kryteria: wymaganie -> kod -> test

1. Puste zamówienie (liczbaPozycji()==0): kosztDostawy() = 0.00 (scale 2),
   doZaplaty() = 0.00.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:53
   - test: DostawaTest.pusteZamowienieNieMaDostawy (PASS)
   - pozycje.isEmpty() -> ZERO.setScale(2) (:54). doZaplaty() = 0.00
     (wartoscPoRabacie() pustego zamówienia to 0.00 z :44) + 0.00. Test sprawdza
     0.00 przez isEqualTo, czyli razem ze skalą; surefire: zielony.

2. Jedna pozycja 100.00: kosztDostawy() = 14.99, doZaplaty() = 114.99.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:59
   - test: DostawaTest.zamowieniePonizejProguPlaciZaDostawe (PASS)
   - 100.00 < 960, więc metoda zwraca KOSZT_DOSTAWY 14.99 (:59). doZaplaty() (:63)
     daje 114.99. Test zielony w raporcie surefire.

3. Wartość 959.99: kosztDostawy() = 14.99, doZaplaty() = 974.98.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:56
   - test: BRAK
   - Żaden test nie sprawdza wartości 959.99, choć ten wiersz jest w tabeli
     docs/dostawa.md:24. Analiza kodu: 959.99.compareTo(960) < 0, więc 14.99 (:59);
     doZaplaty = 974.98.

4. Wartość 960.00 (próg włącznie, poniżej progu rabatu): kosztDostawy() = 0.00,
   doZaplaty() = 960.00.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:56
   - test: DostawaTest.zamowienieOdProguMaDostaweZaDarmo (PASS)
   - compareTo(...) >= 0 obejmuje próg 960.00 włącznie i zwraca 0.00 (:57).
     doZaplaty = 960.00. Test zielony.

5. 4 x 250.00 = 1000.00, po rabacie 950.00: kosztDostawy() = 14.99, doZaplaty() =
   964.99. Próg dostawy liczy się od wartoscPoRabacie().
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:56
   - test: DostawaTest.progDostawyLiczonyOdWartosciPoRabacie (PASS)
   - Próg porównywany jest z wartoscPoRabacie(), a nie z wartosc(). Dla 1000.00 po
     rabacie 950.00 < 960, więc 14.99 i doZaplaty 964.99. Test sprawdza wszystkie
     trzy wartości i jest zielony.

6. Wartość 1010.52 (po rabacie 959.99): dostawa 14.99, do zapłaty 974.98. Wartość
   1010.53 (po rabacie 960.00): dostawa 0.00, do zapłaty 960.00.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:56
   - test: BRAK
   - Brak testu. Przeliczyłem kod ręcznie: 1010.52 - 50.5260 = 959.9940 -> 959.99
     (:49) -> 14.99, do zapłaty 974.98. 1010.53 - 50.5265 = 960.0035 -> 960.00 ->
     0.00, do zapłaty 960.00.

7. Wartość surowa 959.995 (po zaokrągleniu 960.00): dostawa 0.00. Wartość surowa
   959.994 (po zaokrągleniu 959.99): dostawa 14.99.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:44
   - test: BRAK
   - Brak testu dla dostawy. Kod: wartoscPoRabacie() zaokrągla w :44, więc 959.995
     -> 960.00 -> 0.00, a 959.994 -> 959.99 -> 14.99. Samo zaokrąglanie w :44
     sprawdza
     ZamowienieServiceTest.progRabatuLiczonyOdWartosciZaokraglonejDoGroszy, ale
     tylko przy progu rabatu, nie dostawy.

8. kosztDostawy() i doZaplaty() mają zawsze dokładnie 2 miejsca po przecinku (testy
   używają isEqualTo(BigDecimal), które porównuje też skalę).
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:54
   - test: DostawaTest.pusteZamowienieNieMaDostawy (PASS)
   - Wszystkie gałęzie mają skalę 2: setScale(2) w :54, :57, :59 i :63. Gołe
     BigDecimal.ZERO nie przeszłoby isEqualTo(new BigDecimal("0.00")). Gałąź :57
     sprawdza też DostawaTest.zamowienieOdProguMaDostaweZaDarmo.

9. doZaplaty() = wartoscPoRabacie() + kosztDostawy(), skala 2, HALF_UP.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:63
   - test: DostawaTest.progDostawyLiczonyOdWartosciPoRabacie (PASS)
   - wartoscPoRabacie().add(kosztDostawy()).setScale(2, HALF_UP). Test sprawdza
     osobno oba składniki (950.00 i 14.99) oraz ich sumę 964.99.

10. wartosc() i wartoscPoRabacie() bez zmian. Pozostałe testy zielone, w tym
   ArchitekturaTest.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:43
   - test: ZamowienieServiceTest.zamowienieOdTysiacaDostajePiecProcentRabatu (PASS)
   - Diff ma +16/-0, a :37-50 są nietknięte. Surefire: ZamowienieServiceTest 8/0/0,
     ArchitekturaTest 2/0/0 (serwisyNieZalezaOdWarstwyWeb,
     klasySerwisowKonczaSieNaService), ZwrotyServiceTest 2/0/0.

11. Zgodność z .claude/rules/kwoty.md: stałe z napisu (new BigDecimal("14.99"), new
   BigDecimal("960")), próg przez compareTo, zaokrąglanie przez setScale(2,
   RoundingMode.HALF_UP), bez double i float.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:18
   - test: BRAK
   - Żaden test tego nie sprawdza, bo ArchitekturaTest nie egzekwuje reguł z
     kwoty.md. Sprawdziłem w kodzie: stałe z napisu w :18-19, próg przez compareTo
     w :56, setScale(2, HALF_UP) w :54-63. Grep "double|float" w src zwraca 0
     trafień.

## Lista kontrolna: 28 punktów (OK 22, NIE 1, ND 5)

### Biznes

- [OK] zgodnosc-z-wymaganiem
  ZamowienieService.java:52-64 realizuje docs/dostawa.md:7-16 (14.99, próg 960 po
  rabacie, puste = 0.00, suma). Nie robi nic sprzecznego z wymaganiem.
- [OK] kryteria-akceptacji
  Wszystkie 11 kryteriów jest spełnionych w kodzie: :53, :56, :59, :63. Kryteria
  3, 6 i 7 przeliczyłem ręcznie (959.994 -> 959.99, 960.0035 -> 960.00, 959.995 ->
  960.00).
- [OK] kompletnosc-funkcji
  Obsłużone są wszystkie ścieżki z dokumentu: puste zamówienie (:53), próg
  włącznie (:56), poniżej progu (:59), próg liczony od wartości po rabacie (:56),
  kwota do zapłaty (:63).
- [OK] brak-nieuzgodnionych-zalozen
  Definicja pustego zamówienia jako isEmpty() (:53) zgadza się z kryterium 1
  (liczbaPozycji()==0). Przypadek pozycji o cenie 0.00 jest nierozstrzygnięty
  (opisany w uwagach).

### Architektura

- [OK] zgodnosc-z-architektura
  Bramka architektura: PASS (2/0/0). Reguły z .claude/rules/kwoty.md spełnione w
  :18-19, :56 i :54-63. pom.xml i testy bez zmian (bramka zakres: 1 plik).
- [OK] granice-odpowiedzialnosci
  Metody są w ZamowienieService, tak jak wskazuje wymaganie. Stałe leżą obok
  PROG_RABATU (:16-19).
- [OK] kontrakty-api
  Doszły tylko dwie publiczne metody bezparametrowe z wymagania (:52, :62).
  Sygnatury istniejących metod (:23-50) bez zmian.
- [OK] brak-zbednych-abstrakcji
  Diff dodaje 2 stałe i 2 metody. Nie ma nowych klas, interfejsów ani
  konfiguracji.

### Kod

- [OK] czytelnosc
  Nazwy stałych KOSZT_DOSTAWY i PROG_DARMOWEJ_DOSTAWY (:18-19), w kodzie nie ma
  gołych liczb. Drobne powtórzenia w :54, :57 i :59 opisuję w uwagach.
- [OK] wyjatki-i-transakcje
  Nowe metody tylko czytają stan i nie mają parametrów, więc nie dodają ścieżek
  błędu. Błędne dane odrzuca już dodajPozycje:24-29 (IllegalArgumentException).
- [OK] wspolbieznosc-i-brzegi
  Przypadki graniczne: zero pozycji (:53), dokładnie 960.00 (>= w :56),
  zaokrąglenie przed porównaniem (:44, :49). Problem współbieżności istniał już
  przed zmianą (uwaga do izolacji).
- [OK] brak-zbednych-zmian
  git diff: +16/-0, tylko w ZamowienieService.java, bez zmian formatowania ani
  istniejącego kodu.

### Security

- [ND] autoryzacja
  Czysta logika domenowa w serwisie. Nie ma endpointów ani warstwy security, którą
  można by ominąć.
- [ND] izolacja-tenantow
  Zmiana nie dodaje nowego stanu ani danych klientów. Współdzielona lista pozycje
  w singletonie @Service (:10, :21) istniała przed zmianą (uwaga).
- [OK] walidacja-wejscia
  Nowe metody nie przyjmują danych. Dane do obliczeń sprawdza dodajPozycje:24-29
  (ilosc > 0, cena != null i >= 0).
- [OK] sekrety
  Bramka sekrety: PASS, 1 plik, 0 trafień. Diff zawiera tylko stałe kwotowe.

### Testy

- [NIE] testy-jednostkowe
  DostawaTest ma 4 testy, które pokrywają kryteria 1, 2, 4, 5 (oraz 8 i 9).
  Kryteria 3 (959.99), 6 (1010.52/1010.53), 7 (959.994/959.995) i 11 nie mają
  żadnego testu w target/surefire-reports.
- [ND] testy-integracyjne
  Zmiana jest w jednej klasie i nie dotyka połączeń między modułami. Grep
  pokazuje, że ZamowienieService nie jest wstrzykiwany nigdzie w src/main.
- [OK] testy-regresyjne
  Surefire: ZamowienieServiceTest 8/0/0, ZwrotyServiceTest 2/0/0, ArchitekturaTest
  2/0/0. Bramka zakres pokazuje, że żaden plik testu nie został zmieniony.
- [OK] wiarygodnosc-asercji
  DostawaTest.java:17-45 sprawdza wartości z tabeli docs/dostawa.md:22-26 przez
  isEqualTo(BigDecimal), czyli razem ze skalą. Testy powstały przed implementacją
  (były czerwone).

### Integracja

- [ND] frontend-backend
  Projekt nie ma warstwy web ani klientów tych metod. kosztDostawy i doZaplaty
  występują tylko w serwisie i w DostawaTest.
- [OK] kompatybilnosc-api
  Zmiana tylko dodaje kod (+16/-0). wartosc() i wartoscPoRabacie() działają jak
  wcześniej, co potwierdza ZamowienieServiceTest 8/0/0.
- [ND] migracje
  Brak trwałego przechowywania danych: zamówienie to lista w pamięci (:21), nic do
  migrowania.
- [OK] pipeline-sha
  Bramki i niezależne review dotyczą wersji 922b12050832758f, czyli tej z nagłówka
  teczki. Surefire (16 testów, w tym DostawaTest 4/0/0) mógł przejść tylko na
  kodzie, który ma już nowe metody.

### Dostarczenie

- [OK] dokumentacja
  docs/dostawa.md:5-26 opisuje dokładnie to zachowanie, a CLAUDE.md odsyła do tego
  dokumentu. Kod mu nie przeczy.
- [OK] git-diff
  Bramka zakres: zmieniony 1 plik, dozwolony 1. Ten sam plik wskazują raport
  developera (git status) i sekcja pliki analityka.
- [OK] definition-of-done
  Są self-review analityka, developera i testera, 6 bramek PASS, surefire 16/0/0 i
  niezależne review OK. Self-review developera jest nieścisły co do kryterium 3
  (uwaga).
- [OK] gotowosc-mr
  Diff ma 16 linii i jest zrozumiały bez komentarza. W opisie MR trzeba tylko
  wspomnieć o brakujących testach i o otwartym założeniu dla ceny 0.00.

## Ustalenia blokujące

1. kryterium 3 bez testu: Żaden test nie sprawdza wartości 959.99, choć ten wiersz
   jest w tabeli docs/dostawa.md:24. Analiza kodu: 959.99.compareTo(960) < 0, więc
   14.99 (:59); doZaplaty = 974.98.
2. kryterium 6 bez testu: Brak testu. Przeliczyłem kod ręcznie: 1010.52 - 50.5260 =
   959.9940 -> 959.99 (:49) -> 14.99, do zapłaty 974.98. 1010.53 - 50.5265 =
   960.0035 -> 960.00 -> 0.00, do zapłaty 960.00.
3. kryterium 7 bez testu: Brak testu dla dostawy. Kod: wartoscPoRabacie() zaokrągla
   w :44, więc 959.995 -> 960.00 -> 0.00, a 959.994 -> 959.99 -> 14.99. Samo
   zaokrąglanie w :44 sprawdza
   ZamowienieServiceTest.progRabatuLiczonyOdWartosciZaokraglonejDoGroszy, ale tylko
   przy progu rabatu, nie dostawy.
4. kryterium 11 bez testu: Żaden test tego nie sprawdza, bo ArchitekturaTest nie
   egzekwuje reguł z kwoty.md. Sprawdziłem w kodzie: stałe z napisu w :18-19, próg
   przez compareTo w :56, setScale(2, HALF_UP) w :54-63. Grep "double|float" w src
   zwraca 0 trafień.
5. punkt testy-jednostkowe: DostawaTest ma 4 testy, które pokrywają kryteria 1, 2,
   4, 5 (oraz 8 i 9). Kryteria 3 (959.99), 6 (1010.52/1010.53), 7 (959.994/959.995)
   i 11 nie mają żadnego testu w target/surefire-reports.

## Uwagi, które nie blokują

1. src/test/java/pl/asf/zamowienia/DostawaTest.java:10 Kryteria 3, 6 i 7 nie mają
   testu, a to zmiana o wysokim ryzyku (płatności). Kryterium 3 to wiersz z tabeli
   docs/dostawa.md:24. Kryterium 7 jako jedyne wykryłoby porównanie progu z kwotą
   przed zaokrągleniem. Kod jest poprawny, ale człowiek powinien dopisać testy
   959.99, 1010.52/1010.53 i 959.994/959.995 (testy zmienia tylko człowiek).
2. src/test/java/pl/asf/zamowienia/DostawaTest.java:21 W self-review developer
   pisze, że DostawaTest sprawdza kryteria 1-5, 8 i 9. To nieprawda dla kryterium 3
   (w DostawaTest nie ma 959.99), a w uwagach ten sam raport przyznaje, że testu
   brak. Raport jest wewnętrznie sprzeczny.
3. src/main/java/pl/asf/zamowienia/ZamowienieService.java:53 dodajPozycje:27
   dopuszcza cenę 0.00. Zamówienie złożone wyłącznie z darmowych pozycji płaci więc
   14.99 za dostawę, a doZaplaty() = 14.99. Analityk oznaczył to założenie do
   potwierdzenia przez biznes, ale potwierdzenia nie ma i żaden test tego nie
   pokrywa.
4. src/main/java/pl/asf/zamowienia/ZamowienieService.java:59
   KOSZT_DOSTAWY.setScale(2, HALF_UP) niczego nie zmienia, bo stała ma już skalę 2.
   ZERO.setScale(2, ...) powtarza się w :54 i :57; wystarczyłaby jedna stała albo
   połączony warunek. To kosmetyka.
5. src/main/java/pl/asf/zamowienia/ZamowienieService.java:21 Problem istniał przed
   zmianą i jest poza jej zakresem: singleton @Service trzyma zmienną listę
   pozycje. W kontekście Springa wszyscy klienci dzieliliby jedno zamówienie, a
   ArrayList nie jest bezpieczna wątkowo. Nowe doZaplaty() czyta ten stan dwa razy
   (:63 i przez :56). Do osobnego zadania.

## Podsumowanie audytora

Kod spełnia wszystkie 11 kryteriów i docs/dostawa.md; bramki, surefire (16/0/0, w
tym DostawaTest 4/0/0) i niezależne review dotyczą wersji 922b12050832758f, a diff
obejmuje jeden plik i tylko dodaje kod. Jedyny punkt na NIE to testy jednostkowe:
kryteria 3, 6, 7 (przypadki graniczne progu i zaokrąglenia) oraz 11 nie mają testu,
a założenie dotyczące zamówienia z pozycjami za 0.00 nie jest potwierdzone; obie
sprawy wymagają decyzji człowieka, ale nie blokują zmiany.
