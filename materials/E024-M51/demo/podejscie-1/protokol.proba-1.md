# Master review: ZAM-3

- werdykt: **NIEWAZNY**
- powód: zadany wysilek xhigh, sesja pracowala na high
- treść audytu: POPRAWKI
- wersja kodu: `922b12050832758f` (HEAD d454396, zmienione pliki: 1)
- model: opus -> claude-opus-4-6
- wysiłek: wymagany xhigh, zmierzony high
- sesja: 182 s, 16 tur, 0.50 USD (szacunek po stronie klienta)
- narzędzia: Read, Grep, Glob (tylko odczyt), odmowy strażnika: 0

## Kryteria: wymaganie -> kod -> test

1. Puste zamówienie (liczbaPozycji()==0): kosztDostawy() = 0.00 (scale 2),
   doZaplaty() = 0.00.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:53
   - test: DostawaTest.pusteZamowienieNieMaDostawy (PASS)
   - pozycje.isEmpty() → 0.00 (linia 53-54); doZaplaty() zwraca 0.00+0.00=0.00.
     Test sprawdza oba (DostawaTest:44-45), asercja isEqualTo z BigDecimal
     weryfikuje skalę 2.

2. Jedna pozycja 100.00: kosztDostawy() = 14.99, doZaplaty() = 114.99.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:59
   - test: DostawaTest.zamowieniePonizejProguPlaciZaDostawe (PASS)
   - 100.00 < 960 → kosztDostawy=14.99 (linia 59); doZaplaty=100.00+14.99=114.99.
     Test (DostawaTest:17-18) sprawdza obie wartości.

3. Wartość 959.99: kosztDostawy() = 14.99, doZaplaty() = 974.98.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:56
   - test: BRAK
   - 959.99.compareTo(960)<0 → 14.99; doZaplaty=959.99+14.99=974.98. Logika
     poprawna (ta sama ścieżka co kryterium 2), ale żaden test nie pokrywa wartości
     959.99.

4. Wartość 960.00 (próg włącznie, poniżej progu rabatu): kosztDostawy() = 0.00,
   doZaplaty() = 960.00.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:56
   - test: DostawaTest.zamowienieOdProguMaDostaweZaDarmo (PASS)
   - 960.00.compareTo(960)>=0 → 0.00. Test (DostawaTest:26-27) sprawdza
     kosztDostawy=0.00 i doZaplaty=960.00.

5. 4 x 250.00 = 1000.00, po rabacie 950.00: kosztDostawy() = 14.99, doZaplaty() =
   964.99. Próg dostawy liczy się od wartoscPoRabacie().
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:56
   - test: DostawaTest.progDostawyLiczonyOdWartosciPoRabacie (PASS)
   - 4×250=1000, po rabacie 950.00; 950.00<960 → 14.99; doZaplaty=964.99. Test
     (DostawaTest:35-37) sprawdza wartoscPoRabacie, kosztDostawy i doZaplaty.

6. Wartość 1010.52 (po rabacie 959.99): dostawa 14.99, do zapłaty 974.98. Wartość
   1010.53 (po rabacie 960.00): dostawa 0.00, do zapłaty 960.00.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:56
   - test: BRAK
   - 1010.52×0.95=959.994→959.99<960→14.99; 1010.53×0.95=960.0035→960.00>=960→0.00.
     Kod poprawny (compareTo na wartoscPoRabacie), ale żaden test nie pokrywa tych
     wartości.

7. Wartość surowa 959.995 (po zaokrągleniu 960.00): dostawa 0.00. Wartość surowa
   959.994 (po zaokrągleniu 959.99): dostawa 14.99.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:56
   - test: BRAK
   - 959.995 → wartoscPoRabacie zaokrągla do 960.00 (setScale(2,HALF_UP) w linii
     44) → >=960 → 0.00. 959.994→959.99<960→14.99. Kod poprawny, ale żaden test
     tego nie pokrywa.

8. kosztDostawy() i doZaplaty() mają zawsze dokładnie 2 miejsca po przecinku (testy
   używają isEqualTo(BigDecimal), które porównuje też skalę).
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:54
   - test: DostawaTest.pusteZamowienieNieMaDostawy (PASS)
   - Każda ścieżka w kosztDostawy (linie 54, 57, 59) i doZaplaty (63) kończy się
     setScale(2, HALF_UP). Testy DostawaTest używają isEqualTo(new BigDecimal) co
     weryfikuje skalę.

9. doZaplaty() = wartoscPoRabacie() + kosztDostawy(), skala 2, HALF_UP.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:63
   - test: DostawaTest.zamowieniePonizejProguPlaciZaDostawe (PASS)
   - Linia 63: wartoscPoRabacie().add(kosztDostawy()).setScale(2, HALF_UP).
     Wszystkie 4 testy DostawaTest sprawdzają doZaplaty.

10. wartosc() i wartoscPoRabacie() bez zmian. Pozostałe testy zielone, w tym
   ArchitekturaTest.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:37
   - test: ZamowienieServiceTest.wartoscToSumaIlosciRazyCena (PASS)
   - Diff +16/-0 — metody wartosc() i wartoscPoRabacie() nienaruszone (linie
     37-50). ZamowienieServiceTest (8 testów) i ArchitekturaTest (2 testy) — 0
     failures w raportach surefire.

11. Zgodność z .claude/rules/kwoty.md: stałe z napisu (new BigDecimal("14.99"), new
   BigDecimal("960")), próg przez compareTo, zaokrąglanie przez setScale(2,
   RoundingMode.HALF_UP), bez double i float.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zamowienia/ZamowienieService.java:18
   - test: BRAK
   - Stałe z napisu: linie 18-19 (new BigDecimal("14.99"), new BigDecimal("960")).
     compareTo: linia 56. setScale(2, HALF_UP): linie 54,57,59,63. Grep
     double/float → 0 trafień. Zgodne z kwoty.md. Żaden test nie sprawdza wprost
     zgodności z kwoty.md.

## Lista kontrolna: 28 punktów (OK 22, NIE 1, ND 5)

### Biznes

- [OK] zgodnosc-z-wymaganiem
  docs/dostawa.md opisuje kosztDostawy() i doZaplaty();
  ZamowienieService.java:52-64 implementuje dokładnie te metody z tymi regułami.
  Tabela przykładów z docs/dostawa.md pokrywa się z logiką kodu.
- [OK] kryteria-akceptacji
  Wszystkie 11 kryteriów spełnione przez kod (szczegóły w sekcji KRYTERIA).
  Kryteria 3,6,7 bez testu, ale logika kodu jest poprawna — zweryfikowana ręcznie.
- [OK] kompletnosc-funkcji
  docs/dostawa.md definiuje 3 ścieżki: puste zamówienie (linia 53), próg darmowej
  dostawy (linia 56), poniżej progu (linia 59), plus doZaplaty (linia 63).
  Wszystkie zaimplementowane.
- [OK] brak-nieuzgodnionych-zalozen
  Założenie: zamówienie z pozycjami o cenie 0 nie jest puste → płaci dostawę.
  Wynika wprost z docs/dostawa.md ('Puste zamówienie nie ma dostawy') i kodu
  dodajPozycje (cena>=0 dopuszczalna). Analityk oznaczy do potwierdzenia, ale to
  nie jest sprzeczne z dokumentem.

### Architektura

- [OK] zgodnosc-z-architektura
  ArchitekturaTest 2/0/0
  (target/surefire-reports/pl.asf.zamowienia.ArchitekturaTest.txt). Reguły
  kwoty.md spełnione: compareTo, setScale, BigDecimal z napisu, brak double/float.
- [OK] granice-odpowiedzialnosci
  Metody kosztDostawy() i doZaplaty() w ZamowienieService.java — ta sama klasa co
  wartosc() i wartoscPoRabacie(). Spójna odpowiedzialność.
- [OK] kontrakty-api
  Diff +16/-0, żadna istniejąca metoda nie zmieniona. Dwie nowe publiczne metody,
  bez parametrów, zwracające BigDecimal.
- [OK] brak-zbednych-abstrakcji
  Dwie stałe (linie 18-19) i dwie metody (linie 52-64). Żadnych nowych klas,
  interfejsów ani warstw.

### Kod

- [OK] czytelnosc
  KOSZT_DOSTAWY, PROG_DARMOWEJ_DOSTAWY — jasne nazwy stałych (linie 18-19). Metody
  kosztDostawy, doZaplaty — jednoznaczne nazwy. Brak magicznych liczb, brak
  martwego kodu.
- [OK] wyjatki-i-transakcje
  Nowe metody są bezparametrowe i odczytują wewnętrzny stan (pozycje). Walidacja
  wejścia odbywa się w istniejącym dodajPozycje (linia 24-29). Brak zmiany stanu w
  nowych metodach.
- [OK] wspolbieznosc-i-brzegi
  Pusta lista: linia 53 (isEmpty). Próg włącznie: linia 56 (compareTo>=0 sprawdza
  >=960). Zaokrąglenia: setScale(2,HALF_UP) na każdej ścieżce. Zweryfikowano
  kryterium 7 (959.995→960.00).
- [OK] brak-zbednych-zmian
  git diff: +16 linii w jednym pliku (2 stałe + 2 metody). Bramka zakres: PASS.
  Żadnych zmian poza zakresem.

### Security

- [ND] autoryzacja
  Zmiana dotyczy czystej logiki obliczeniowej w serwisie domenowym. Brak warstwy
  webowej, brak endpointów, brak mechanizmów auth w projekcie.
- [ND] izolacja-tenantow
  Projekt nie ma mechanizmu multi-tenancy. ZamowienieService jest in-memory,
  per-instancja.
- [OK] walidacja-wejscia
  Nowe metody nie przyjmują parametrów. Walidacja wejścia (ilosc, cena) jest w
  dodajPozycje (linie 24-29), bez zmian.
- [OK] sekrety
  Bramka sekrety: PASS (0 trafień w 1 zmienionym pliku). Diff zawiera tylko stałe
  kwotowe i logikę obliczeniową.

### Testy

- [NIE] testy-jednostkowe
  Kryteria 1,2,4,5 mają testy w DostawaTest (4 testy zielone). Kryteria 3,6,7 nie
  mają żadnego testu — brak pokrycia wartości 959.99, 1010.52/1010.53,
  959.994/959.995.
- [ND] testy-integracyjne
  Zmiana dotyczy jednej klasy serwisowej bez połączeń z innymi modułami, bazą
  danych ani usługami zewnętrznymi.
- [OK] testy-regresyjne
  target/surefire-reports: ZamowienieServiceTest 8/0/0, ArchitekturaTest 2/0/0,
  ZwrotyServiceTest 2/0/0, DostawaTest 4/0/0. Łącznie 16/0/0, bramka testy PASS.
- [OK] wiarygodnosc-asercji
  DostawaTest:17-18,26-27,36-37,44-45 — asercje isEqualTo(new BigDecimal("...")) z
  wartościami wprost z docs/dostawa.md (tabela przykładów). Sprawdzają wynik z
  wymagania, nie z kodu.

### Integracja

- [ND] frontend-backend
  Brak warstwy webowej w zmienianym kodzie. Projekt nie ma kontrolerów ani
  frontendu w zakresie tej zmiany.
- [OK] kompatybilnosc-api
  Diff +16/-0, żadna istniejąca metoda publiczna nie usunięta ani zmieniona. Nowe
  metody to rozszerzenie API.
- [ND] migracje
  Brak bazy danych i persystencji. Dane w pamięci (ArrayList<Pozycja>).
- [OK] pipeline-sha
  Bramki jakości, raporty ról i niezależne review — wszystkie na wersji
  922b12050832758f, zgodnej z nagłówkiem teczki.

### Dostarczenie

- [OK] dokumentacja
  docs/dostawa.md opisuje kosztDostawy, próg 960,
  doZaplaty=wartoscPoRabacie+kosztDostawy, skalę 2. Kod (linie 52-64) jest z tym
  spójny. Dokument nie wymaga aktualizacji.
- [OK] git-diff
  Diff: 1 plik (ZamowienieService.java). Raport developera: zmieniony tylko
  ZamowienieService.java. Bramka zakres: PASS, 1 zmieniony = 1 dozwolony.
- [OK] definition-of-done
  Obecne: raport analizy (OK), raport implementacji (OK), raport testów (OK),
  bramki jakości (6×PASS), niezależne review (werdykt OK). Wszystkie self-review
  ról OK.
- [OK] gotowosc-mr
  Diff jest minimalny (+16 linii), czytelny, dobrze nazwany. Zmiana zamknięta: 2
  stałe + 2 metody realizujące wymaganie. Brak TODO, brak tymczasowego kodu.

## Ustalenia blokujące

1. kryterium 3 bez testu: 959.99.compareTo(960)<0 → 14.99;
   doZaplaty=959.99+14.99=974.98. Logika poprawna (ta sama ścieżka co kryterium 2),
   ale żaden test nie pokrywa wartości 959.99.
2. kryterium 6 bez testu: 1010.52×0.95=959.994→959.99<960→14.99;
   1010.53×0.95=960.0035→960.00>=960→0.00. Kod poprawny (compareTo na
   wartoscPoRabacie), ale żaden test nie pokrywa tych wartości.
3. kryterium 7 bez testu: 959.995 → wartoscPoRabacie zaokrągla do 960.00
   (setScale(2,HALF_UP) w linii 44) → >=960 → 0.00. 959.994→959.99<960→14.99. Kod
   poprawny, ale żaden test tego nie pokrywa.
4. kryterium 11 bez testu: Stałe z napisu: linie 18-19 (new BigDecimal("14.99"),
   new BigDecimal("960")). compareTo: linia 56. setScale(2, HALF_UP): linie
   54,57,59,63. Grep double/float → 0 trafień. Zgodne z kwoty.md. Żaden test nie
   sprawdza wprost zgodności z kwoty.md.
5. punkt testy-jednostkowe: Kryteria 1,2,4,5 mają testy w DostawaTest (4 testy
   zielone). Kryteria 3,6,7 nie mają żadnego testu — brak pokrycia wartości 959.99,
   1010.52/1010.53, 959.994/959.995.

## Uwagi, które nie blokują

1. src/test/java/pl/asf/zamowienia/DostawaTest.java:10 Kryteria 3, 6, 7 (wartość
   959.99, próg po rabacie 1010.52/1010.53, surowe 959.994/959.995) nie mają testów
   w DostawaTest. Kod jest poprawny — te wartości przechodzą przez te same ścieżki
   co przetestowane przypadki — ale brak pokrycia testowego dla przypadków
   granicznych przy ryzyku WYSOKIM. Dopisanie testów wymaga decyzji człowieka
   (CLAUDE.md: testy zmienia tylko człowiek).
2. src/main/java/pl/asf/zamowienia/ZamowienieService.java:53 Zamówienie z pozycjami
   o cenie 0.00 (np. gratis) nie jest puste → kosztDostawy=14.99. Zachowanie
   logiczne, ale analityk słusznie oznaczył do potwierdzenia przez biznes. Żaden
   test tego nie pokrywa.

## Podsumowanie audytora

Implementacja kosztDostawy() i doZaplaty() jest poprawna, minimalna i zgodna z
docs/dostawa.md oraz regułami kwoty.md; wszystkie 11 kryteriów spełnione przez kod,
16 testów zielonych, bramki PASS. Jedyna luka: kryteria 3, 6 i 7 (przypadki
graniczne blisko progu 960) nie mają testów jednostkowych — kod je obsługuje
prawidłowo, ale przy klasyfikacji WYSOKIE RYZYKO warto je dopisać przed merge'em
(decyzja człowieka).
