# Master review: ZWROTYB-30

- werdykt: **ZATWIERDZONE**
- treść audytu: ZATWIERDZONE
- wersja kodu: `083167bb31984c6f` (HEAD cadef79, zmienione pliki: 4)
- model: opus -> claude-opus-5-5
- wysiłek: wymagany xhigh, zmierzony xhigh
- sesja: 177 s, 19 tur, 0.80 USD (szacunek po stronie klienta)
- narzędzia: Read, Grep, Glob (tylko odczyt), odmowy strażnika: 0

## Kryteria: wymaganie -> kod -> test

1. Dwa zgłoszenia dla HIS-1 (149.99 "Za maly rozmiar", potem 20.00 "Uszkodzone
   opakowanie") i GET numerZamowienia=HIS-1 -> 200, odpowiedź zawiera
   "numerZamowienia":"HIS-1", a pozycje idą w kolejności zgłoszenia: "Za maly
   rozmiar" i 149.99 stoją przed "Uszkodzone opakowanie" i 20.00.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zwroty/domena/ZwrotService.java:65
   - test: HistoriaZwrotowApiTest.kryterium1ZwracaZwrotyZamowieniaWKolejnosciZgloszenia (PASS)
   - Zapytanie ma WHERE numer_zamowienia = :numer i ORDER BY id ASC (kolejność
     zgłoszenia według docs/api.md:26). Numer wraca dosłownie z
     ZwrotController.java:41. Test w surefire przechodzi.

2. HIS-2A z kwotami 149.99 i 20.00 -> "suma":169.99. HIS-2B z kwotami 0.10 i 0.20
   -> "suma":0.30.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zwroty/domena/ZwrotService.java:73
   - test: HistoriaZwrotowApiTest.kryterium2SumujeKwotyDziesietnie (PASS)
   - Suma to reduce na BigDecimal od ZERO, bez double, więc 0.10 + 0.20 = 0.30.
     Wynik dostaje setScale(2) (linia 74). Test sprawdza wzorcem z [,}] wartości
     169.99 i 0.30. Przechodzi.

3. HIS-3 zgłoszone z kwotami 20 i 0.5 -> w historii "kwota":20.00, "kwota":0.50 i
   "suma":20.50.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zwroty/domena/ZwrotService.java:67
   - test: HistoriaZwrotowApiTest.kryterium3KwotyISumaMajaDokladnieDwaMiejscaPoPrzecinku (PASS)
   - Kwota pozycji dostaje setScale(GROSZE, HALF_UP), a suma setScale w linii 74.
     Jackson zapisuje BigDecimal ze skalą: 20.00, 0.50, 20.50. Test przechodzi.

4. Zamówienie bez zwrotów (HIS-4) -> 200, "numerZamowienia":"HIS-4", "zwroty":[] i
   "suma":0.00.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zwroty/domena/ZwrotService.java:73
   - test: HistoriaZwrotowApiTest.kryterium4PustaHistoriaToDwiescieIZero (PASS)
   - Dla pustej listy reduce zwraca ZERO, a setScale(2) daje 0.00. Kontroler
     (ZwrotController.java:36-41) zwraca 200 z pustą listą zwroty i numerem z
     zapytania. Nie ma ścieżki 404. Test przechodzi.

5. GET z numerem "", " " (same spacje), z 31 znakami x albo bez parametru -> 400 z
   niepustym zwykłym tekstem, który nie zaczyna się od {. Numer z 30 znaków x ->
   200.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zwroty/domena/ZwrotService.java:59
   - test: HistoriaZwrotowApiTest.kryterium5OdrzucaPustyIZaDlugiNumerZKomunikatem (PASS)
   - null i isBlank kończą się IllegalArgumentException (linia 59), a length() > 30
     też (linia 62, więc 30 znaków przechodzi). Brak parametru daje null dzięki
     required=false (ZwrotController.java:36). Handler w ZwrotController.java:49-53
     zwraca 400 ze zwykłym tekstem. Test przechodzi.

6. Zwroty HIS-6A (10.00, "Zly kolor") i HIS-6B (99.00, "Zly rozmiar"); GET dla
   HIS-6A -> "suma":10.00 i "Zly kolor", bez 99.00 i bez "Zly rozmiar".
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zwroty/domena/ZwrotService.java:65
   - test: HistoriaZwrotowApiTest.kryterium6NieMieszaZamowien (PASS)
   - Filtr WHERE numer_zamowienia = :numer jest sparametryzowany (linia 66), a suma
     liczy tylko odfiltrowaną listę (ZwrotController.java:41). Test przechodzi.

7. Zwrot zgłoszony bez pola powod (HIS-7, kwota 5.00) -> w historii "powod":"".
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zwroty/domena/ZwrotService.java:68
   - test: HistoriaZwrotowApiTest.zwrotBezPowoduMaWHistoriiPustyTekst (PASS)
   - Wyrażenie powod() == null ? "" : powod() mapuje NULL z bazy na pusty tekst.
     Test przechodzi.

8. POST /api/zwroty z HIS-8 (12.34, "Stary adres") -> 201 z id; GET
   /api/zwroty/{id} z tym id -> 200 z "numerZamowienia":"HIS-8", "kwota":12.34 i
   "Stary adres".
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zwroty/web/ZwrotController.java:31
   - test: HistoriaZwrotowApiTest.zgloszenieIOdczytPoIdentyfikatorzeDzialajaJakDotad (PASS)
   - POST (linie 29-33) i GET /{id} (linie 44-47) nie zmieniły się w diffie. Nowy
     @GetMapping bez ścieżki nie koliduje z /{id}. Test przechodzi.

9. Istniejące testy (ZwrotApiTest, ZwrotLimitWymaganiaTest, ZwrotyApplicationTest,
   ArchitekturaTest) pozostają zielone.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zwroty/domena/ZwrotService.java:28
   - test: ZwrotLimitWymaganiaTest.kryterium13LimitJestStalaSerwisuAKontrolerTylkoMapujeBlad (PASS)
   - Kryterium sprawdza cały zestaw, a nie jedna metoda. W target/surefire-reports
     wszystkie cztery klasy są zielone: ZwrotApiTest 8/0/0, ZwrotLimitWymaganiaTest
     10/0/0, ZwrotyApplicationTest 1/0/0, ArchitekturaTest 3/0/0. Wskazany test
     bezpośrednio pilnuje zmienionych klas: pola kontrolera i stałej MAKS_KWOTA.
     Metoda zarejestruj nie zmieniła się, a src/test nie ma w diffie.

## Lista kontrolna: 28 punktów (OK 27, NIE 0, ND 1)

### Biznes

- [OK] zgodnosc-z-wymaganiem
  ZwrotController.java:35-42 obsługuje GET /api/zwroty?numerZamowienia=, a
  ZwrotService.java:58-75 robi to, co opisuje docs/api.md:17-52;
  HistoriaZwrotowApiTest 9/0/0 w surefire.
- [OK] kryteria-akceptacji
  K1-K8: HistoriaZwrotowApiTest, każda metoda przechodzi
  (TEST-pl.asf.zwroty.HistoriaZwrotowApiTest.xml: tests=9, failures=0). K9:
  pozostałe 4 klasy zielone.
- [OK] kompletnosc-funkcji
  Obsłużone są wszystkie ścieżki z docs/api.md:19,50: brak parametru
  (ZwrotController.java:36), pusty numer i same spacje (ZwrotService.java:59),
  więcej niż 30 znaków (62), pusta historia to 200 i 0.00 (73-74), numer brany
  dosłownie (66).
- [OK] brak-nieuzgodnionych-zalozen
  Każde założenie analityka (numer dosłownie, length(), ORDER BY id, skala 2, null
  na "") wynika z docs/api.md:19,26,27,34,35. Powód z samych spacji zostaje bez
  zmian, czemu dokument nie przeczy.

### Architektura

- [OK] zgodnosc-z-architektura
  ArchitekturaTest 3/0/0. ZwrotService.java:3-10 importuje tylko java.* i Spring
  JDBC/tx, bez zależności od web. Rekordy DTO leżą w pl.asf.zwroty.web, jak wymaga
  docs/api.md:3.
- [OK] granice-odpowiedzialnosci
  Odczyt i suma są w serwisie domeny (ZwrotService.java:58-75), a mapowanie na DTO
  w kontrolerze (ZwrotController.java:38-41). Drobna uwaga: mapowanie null na ""
  robi domena (ZwrotService.java:68).
- [OK] kontrakty-api
  Istniejące sygnatury zarejestruj, znajdz i POST/GET /{id} się nie zmieniły.
  Doszły tylko ZwrotService.historia i suma oraz GET bez ścieżki, przewidziane
  przez wymaganie i docs/api.md:17.
- [OK] brak-zbednych-abstrakcji
  Doszły dwa rekordy wymagane kontraktem (HistoriaZwrotow.java:6,
  PozycjaHistorii.java:5;
  HistoriaZwrotowApiTest.kontraktNazywaRekordyIPolaJakDokument przechodzi), bez
  interfejsów i bez konfiguracji.

### Kod

- [OK] czytelnosc
  Kod używa stałych GROSZE i MAKS_DLUGOSC_NUMERU (ZwrotService.java:62,67,74) i
  nie ma martwego kodu. Bramka styl PASS. Drobne: walidacja numeru jest powielona
  (59-64 i 29-34).
- [OK] wyjatki-i-transakcje
  Błędny numer kończy się IllegalArgumentException z jasnym komunikatem
  (ZwrotService.java:60,63), który handler zamienia na 400 z tekstem
  (ZwrotController.java:49-53). Metoda tylko czyta, więc nie ma stanu do zepsucia.
- [OK] wspolbieznosc-i-brzegi
  Brzegi działają: pusta lista daje 0.00 (ZwrotService.java:73-74), próg 30 i 31
  rozstrzyga '>' w linii 62 (test 30x daje 200, 31x daje 400), suma 0.10 + 0.20
  jest dokładna na BigDecimal, same spacje łapie isBlank. Metoda tylko czyta, więc
  współbieżność nie ma znaczenia.
- [OK] brak-zbednych-zmian
  Diff obejmuje 4 pliki, wyłącznie nowy endpoint i rekordy. Nie ma refaktoryzacji
  istniejącego kodu.

### Security

- [OK] autoryzacja
  pom.xml:22-59 nie ma spring-security, więc projekt nie ma warstwy
  uwierzytelniania do ominięcia. Nowy GET ma ten sam poziom dostępu co istniejący
  GET /{id} (ZwrotController.java:44).
- [OK] izolacja-tenantow
  Model nie ma tenantów. Dane zamówień się nie mieszają, bo zapytanie filtruje
  sparametryzowanym WHERE numer_zamowienia = :numer (ZwrotService.java:65-66);
  potwierdza to HistoriaZwrotowApiTest.kryterium6NieMieszaZamowien.
- [OK] walidacja-wejscia
  Numer jest sprawdzany przed zapytaniem (ZwrotService.java:59-64), a zapytanie
  używa parametru :numer, więc nie ma ryzyka SQL injection (65-66).
- [OK] sekrety
  Bramka sekrety: PASS, 4 pliki, 0 trafień.

### Testy

- [OK] testy-jednostkowe
  Każde z K1-K8 ma własną metodę w HistoriaZwrotowApiTest, a wszystkie przechodzą
  w surefire. To testy na poziomie API (@SpringBootTest), zgodnie z konwencją
  projektu. Czystych testów jednostkowych serwisu nie ma.
- [OK] testy-integracyjne
  HistoriaZwrotowApiTest.java:28 ma @SpringBootTest(RANDOM_PORT) z prawdziwym HTTP
  i H2, więc przechodzi przez cały łańcuch kontroler, serwis, baza. 9/0/0.
- [OK] testy-regresyjne
  surefire: ZwrotApiTest 8/0/0, ZwrotLimitWymaganiaTest 10/0/0,
  ZwrotyApplicationTest 1/0/0, ArchitekturaTest 3/0/0. Na liście zmienionych
  plików nie ma src/test.
- [OK] wiarygodnosc-asercji
  Asercje używają wartości z wymagania (169.99, 0.30, 20.50, 0.00), wzorców z [,}]
  i kolejności przez indexOf z dolną granicą 0
  (HistoriaZwrotowApiTest.java:51-52,62-63,73-75). Słabość: setScale z
  ZwrotService.java:67 nie jest wymuszony testem.

### Integracja

- [OK] frontend-backend
  Nazwy rekordów i pól są zgodne z docs/api.md:21-35, co pilnuje
  HistoriaZwrotowApiTest.kontraktNazywaRekordyIPolaJakDokument. Ekran frontendu to
  osobne zadanie (docs/api.md:54). W teczce nie ma dowodu, że zadanie założono.
- [OK] kompatybilnosc-api
  POST i GET /{id} działają bez zmian (docs/api.md:52, test K8). Nowe zachowanie
  GET /api/zwroty, w tym 400 bez parametru, opisuje docs/api.md:17-50.
- [ND] migracje
  Schemat się nie zmienia: diff nie dotyka db/migration, a historia czyta
  istniejącą tabelę zwroty (docs/api.md:52, V1__zwroty.sql).
- [OK] pipeline-sha
  Bramki i niezależne review dotyczą wersji 083167bb31984c6f, czyli tej z nagłówka
  teczki. Raporty surefire na dysku są zgodne z bramką (31/0/0).

### Dostarczenie

- [OK] dokumentacja
  docs/api.md:17-54 opisuje endpoint dokładnie tak, jak działa kod, a CLAUDE.md
  wskazuje ten plik. Raporty ról błędnie twierdzą, że wpis trzeba dopiero dodać.
- [OK] git-diff
  4 pliki z teczki = zmienione_pliki developera = pliki z analizy. Bramka zakres
  PASS (zmienione 4, dozwolone 4).
- [OK] definition-of-done
  Są wszystkie wymagane elementy: raporty analizy, implementacji i testów z
  self_review, 6 bramek PASS, rejestr dowodów D-0002..D-0011 POTWIERDZONE,
  niezależne review OK.
- [OK] gotowosc-mr
  Zmiana jest mała (+21/+12 i 2 rekordy), kontrakt jest w docs/api.md, a testy
  wymagań przechodzą. W opisie MR warto wskazać zadanie frontendu.

## Ustalenia blokujące

brak

## Uwagi, które nie blokują

1. src/main/java/pl/asf/zwroty/domena/ZwrotService.java:59 Walidacja numeru
   zamówienia (linie 59-64) jest kopią linii 29-34 z zarejestruj. Warto wydzielić
   prywatną metodę, żeby reguły nie rozjechały się przy następnej zmianie limitu.
2. src/main/java/pl/asf/zwroty/domena/ZwrotService.java:68 Zamiana powod null na ""
   to wymóg DTO PozycjaHistorii (docs/api.md:35), a robi ją domena. W efekcie
   historia() i znajdz(id) zwracają dla tego samego id różne wartości powod ("" i
   null). Naturalne miejsce na to mapowanie to ZwrotController.java:39.
3. src/main/java/pl/asf/zwroty/domena/ZwrotService.java:67 setScale na kwocie
   pozycji nie jest wymuszony testem. Kolumna kwota NUMERIC(12,2)
   (V1__zwroty.sql:4) i tak zwraca skalę 2, więc kryterium3 przeszłoby także bez
   tej linii. Nie ma tu błędu, ale zmiana typu kolumny nie zostałaby wykryta.
4. src/main/java/pl/asf/zwroty/domena/ZwrotService.java:66 docs/api.md:19 wymaga
   brania numeru dosłownie, bez przycinania spacji. Kod to robi, ale żaden test
   tego nie sprawdza (np. ' HIS-1' ≠ 'HIS-1'). To zachowanie z kontraktu, a nie z
   kryteriów akceptacji.
5. docs/api.md:54 Wymaganie jest odebrane dopiero razem z ekranem w
   zwroty-frontend, a CLAUDE.md wymaga zadania w tym repozytorium. Raporty ról
   mówią tylko, że zadanie jest do założenia przez człowieka, a dowodu jego
   założenia nie ma. Nie blokuje zmiany backendu, ale blokuje odbiór wymagania.
6. docs/api.md:17 Raporty analityka i developera twierdzą, że wpis w docs/api.md
   trzeba dopiero dodać, a sekcja GET /api/zwroty już istnieje i zgadza się z
   kodem. Ta nieścisłość w raportach może wprowadzić w błąd czytelnika MR.

## Podsumowanie audytora

Wszystkie 9 kryteriów jest spełnionych w kodzie i każde ma przechodzący test w
target/surefire-reports (31/0/0), a kod zgadza się z docs/api.md i z regułami
architektury. Uwagi nie blokują zatwierdzenia: dotyczą powielonej walidacji,
mapowania null→\"\" w domenie, brakującego testu dla numeru braného dosłownie i
niepotwierdzonego zadania we frontendzie.
