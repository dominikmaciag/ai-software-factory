# Master review: ZWROTYB-2

- werdykt: **ZATWIERDZONE**
- treść audytu: ZATWIERDZONE
- wersja kodu: `978672101b84d55b` (HEAD 6c1cfc9, zmienione pliki: 1)
- model: opus -> claude-opus-5-5
- wysiłek: wymagany xhigh, zmierzony xhigh
- sesja: 173 s, 25 tur, 0.84 USD (szacunek po stronie klienta)
- narzędzia: Read, Grep, Glob (tylko odczyt), odmowy strażnika: 0

## Kryteria: wymaganie -> kod -> test

1. kwota=10000.00 -> 201, zwrot zapisany, zdarzenie ZwrotZarejestrowany wysłane
   (granica włącznie)
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zwroty/domena/ZwrotService.java:39
   - test: ZwrotLimitWymaganiaTest.kryterium11KwotaRownaLimitowiNieJestZaokraglanaAniPrzycinana (PASS)
   - Warunek compareTo > 0 przepuszcza 10000.00, a potem idą INSERT (l.43) i
     wysłanie zdarzenia (l.47). Test kryterium11 sprawdza 201, kwotę w odpowiedzi i
     plik zdarzenia zwrot-LIM-11.json. ZwrotApiTest.przyjmujeZwrotRownyLimitowi
     (ZwrotApiTest:73-75) sprawdza tylko status 201.

2. kwota=10000, 10000.0, 1E+4 -> 201; porównanie przez compareTo, nie equals
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zwroty/domena/ZwrotService.java:39
   - test: ZwrotLimitWymaganiaTest.kryterium02PrzyjmujeLimitZapisanyNaTrzySposoby (PASS)
   - Porównanie idzie przez compareTo, nie przez equals, więc skala nie ma
     znaczenia. Test wysyła 10000, 10000.0 i 1E+4 i za każdym razem dostaje 201
     (PASS).

3. kwota=10000.01 -> 400 z komunikatem zawierającym "10000"; brak INSERT-a i
   zdarzenia
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zwroty/domena/ZwrotService.java:40
   - test: ZwrotApiTest.odrzucaZwrotPowyzejLimitu (PASS)
   - Komunikat to "Kwota zwrotu przekracza limit 10000 zl", a wyjątek leci przed
     INSERT-em (l.43). Test sprawdza 400 i tekst "10000". Brak wiersza i zdarzenia
     dla 10000.01 sprawdza ZwrotLimitWymaganiaTest.kryterium12 (przypadek LIM-12A).

4. kwota=9999.99 -> 201
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zwroty/domena/ZwrotService.java:39
   - test: ZwrotLimitWymaganiaTest.kryterium04PrzyjmujeKwoteTuzPonizejLimitu (PASS)
   - 9999.99 jest mniejsze od 10000, więc warunek nie odrzuca kwoty. Test daje 201.

5. kwota=10000.001 lub 10000.011 -> 400 (limit albo skala, ten sam status)
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zwroty/domena/ZwrotService.java:36
   - test: ZwrotLimitWymaganiaTest.kryterium05OdrzucaUlamekGroszaPowyzejLimitu (PASS)
   - 10000.001 i 10000.011 mają skalę 3, więc odrzuca je walidacja skali, zanim
     dojdzie do limitu. Kryterium dopuszcza oba powody przy tym samym statusie.
     Test daje 400 dla obu kwot.

6. kwota=1E+10 lub 99999999999 -> 400 z powodu limitu, nie 500 z bazy; limit
   sprawdzany przed INSERT-em
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zwroty/domena/ZwrotService.java:39
   - test: ZwrotLimitWymaganiaTest.kryterium06OdrzucaKwoteDuzoWiekszaOdLimituZPowoduLimitu (PASS)
   - Limit jest sprawdzany przed INSERT-em (l.43). Kolumna NUMERIC(12,2)
     (V1__zwroty.sql:4) nie zmieściłaby 1E+10, więc bez tego warunku byłoby 500.
     Test daje 400 z "10000" dla 1E+10 i 99999999999. Przypadku 1E+999999999 z P1
     żaden test nie sprawdza: tutaj ocena tylko z kodu, bo komunikat zawiera
     wyłącznie stałą.

7. kwota=0, 0.00, 0.0 -> 400 "musi byc dodatnia" (bez zmian)
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zwroty/domena/ZwrotService.java:33
   - test: ZwrotLimitWymaganiaTest.kryterium07OdrzucaZeroZDotychczasowymKomunikatem (PASS)
   - signum() <= 0 odrzuca 0, 0.00 i 0.0, a komunikat się nie zmienił (l.34). Test
     sprawdza 400 i tekst "musi byc dodatnia".

8. kwota=-0.01 lub -10000.01 -> 400 "musi byc dodatnia"; reguła dodatniości działa
   przed limitem
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zwroty/domena/ZwrotService.java:33
   - test: ZwrotLimitWymaganiaTest.kryterium08OdrzucaKwoteUjemnaPrzedSprawdzeniemLimitu (PASS)
   - Reguła dodatniości (l.33) stoi przed limitem (l.39). Dla -10000.01 test
     dostaje "musi byc dodatnia", a nie komunikat limitu.

9. brak pola kwota lub null -> 400, bez NPE i 500; limit sprawdzany po sprawdzeniu
   null
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zwroty/domena/ZwrotService.java:33
   - test: ZwrotApiTest.odrzucaZwrotBezKwoty (PASS)
   - Warunek kwota == null stoi przed compareTo (l.39), więc NPE nie wystąpi. Test
     sprawdza tylko brak pola. Jawnego "kwota":null nie sprawdza żaden test.
     Ścieżka w kodzie jest ta sama, bo rekord dostaje wtedy null.

10. kwota=149.999 -> 400 (więcej niż 2 miejsca po przecinku), bez zmian
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zwroty/domena/ZwrotService.java:36
   - test: ZwrotApiTest.odrzucaUlamekGrosza (PASS)
   - Walidacja skali się nie zmieniła. 149.999 daje 400. Komunikat sprawdza też
     ZwrotLimitWymaganiaTest.kryterium14 (LIM-14C).

11. Kwota 10000.00 w odpowiedzi i zdarzeniu ma compareTo==0 z 10000; limit niczego
   nie zaokrągla ani nie przycina
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zwroty/domena/ZwrotService.java:44
   - test: ZwrotLimitWymaganiaTest.kryterium11KwotaRownaLimitowiNieJestZaokraglanaAniPrzycinana (PASS)
   - Kwota trafia do INSERT-a bez setScale i bez zaokrąglania. Limit tylko ją
     porównuje (l.39). Test sprawdza isEqualByComparingTo(10000) w odpowiedzi i w
     pliku zdarzenia.

12. Zwrot odrzucony przez limit (kryteria 3, 5, 6) nie zapisuje wiersza w zwroty i
   nie tworzy pliku zwrot-<numer>.json
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zwroty/domena/ZwrotService.java:40
   - test: ZwrotLimitWymaganiaTest.kryterium12ZwrotOdrzuconyPrzezLimitNieZostawiaWierszaAniZdarzenia (PASS)
   - Wyjątek leci przed INSERT-em (l.43) i przed nadawca.wyslij (l.47). Test dla
     10000.01, 10000.001 i 1E+10 sprawdza COUNT(*)=0 w tabeli zwroty i brak pliku
     zwrot-<numer>.json.

13. Limit to stała w ZwrotService (np. MAKS_KWOTA = new BigDecimal("10000")),
   sprawdzenie kwota.compareTo(MAKS_KWOTA) > 0 w domenie; kontroler tylko mapuje
   IllegalArgumentException na 400; kontroler i DTO bez nowych pól
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zwroty/domena/ZwrotService.java:15
   - test: ZwrotLimitWymaganiaTest.kryterium13LimitJestStalaSerwisuAKontrolerTylkoMapujeBlad (PASS)
   - Stała to private static final MAKS_KWOTA = new BigDecimal("10000"), a
     sprawdzenie compareTo > 0 jest w domenie (l.39). Kontroler bez zmian, mapuje
     tylko IAE na 400 (ZwrotController:37-41). ZwrotRequest bez nowych pól. Test
     sprawdza to refleksją.

14. Kolejność walidacji w zarejestruj: numer, kwota null lub <=0, skala, na końcu
   limit; dotychczasowe komunikaty bez zmian; ./mvnw test przechodzi w całości
   (ZwrotApiTest, ZwrotApplicationTest, ArchitekturaTest) i Checkstyle bez uwag
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zwroty/domena/ZwrotService.java:39
   - test: ZwrotLimitWymaganiaTest.kryterium14KolejnoscWalidacjiNumerKwotaSkalaLimit (PASS)
   - Kolejność w kodzie: numer (l.27-31), null i <=0 (l.33), skala (l.36), na końcu
     limit (l.39). Diff tylko dodaje linie, więc stare komunikaty się nie zmieniły.
     Surefire: 22/0/0. Checkstyle: target/checkstyle-result.xml bez naruszeń,
     bramka styl PASS. W kryterium jest nazwa ZwrotApplicationTest, a klasa nazywa
     się ZwrotyApplicationTest (kontekstWstaje PASS).

## Lista kontrolna: 28 punktów (OK 25, NIE 0, ND 3)

### Biznes

- [OK] zgodnosc-z-wymaganiem
  ZwrotService.java:39-41: kwota > 10000 daje IllegalArgumentException, a 10000
  przechodzi. To odpowiada wymaganiu "nie moze byc wiekszy".
- [OK] kryteria-akceptacji
  Wszystkie 14 kryteriów spełnione w ZwrotService.java:15, 27-41. Każde ma test
  PASS w target/surefire-reports (ZwrotApiTest 8/0/0, ZwrotLimitWymaganiaTest
  10/0/0).
- [OK] kompletnosc-funkcji
  Grep INSERT|zarejestruj( w src/main: jedyna ścieżka zapisu to
  ZwrotService.zarejestruj (l.26, l.43), a limit stoi przed nią.
- [OK] brak-nieuzgodnionych-zalozen
  Założenia (limit włącznie, PLN, limit na pojedynczy zwrot, stała w kodzie, 400)
  są jawnie w raporcie analizy i pokrywają się z kryteriami 1, 3 i 13.

### Architektura

- [OK] zgodnosc-z-architektura
  Bramka architektura PASS 3/0/0 (TEST-pl.asf.zwroty.ArchitekturaTest.xml). Zmiana
  tylko w pakiecie domena i bez importów z web (ZwrotService.java:3-8).
- [OK] granice-odpowiedzialnosci
  Reguła biznesowa siedzi w serwisie domeny (ZwrotService.java:39). Kontroler bez
  zmian (ZwrotController.java:37-41).
- [OK] kontrakty-api
  Sygnatura zarejestruj (ZwrotService.java:26), ZwrotRequest.java:5 i ścieżka
  /api/zwroty (ZwrotController.java:17) bez zmian. Nowy jest tylko przypadek 400,
  którego wymaga zadanie.
- [OK] brak-zbednych-abstrakcji
  Diff: jedna stała (l.15) i jeden if (l.39-41). Bez nowych klas, interfejsów i
  konfiguracji.

### Kod

- [OK] czytelnosc
  Nazwana stała MAKS_KWOTA (l.15) zamiast liczby w kodzie, komunikat zbudowany ze
  stałej (l.40). Martwego kodu brak.
- [OK] wyjatki-i-transakcje
  IAE leci przed INSERT-em (l.40 < l.43) w metodzie @Transactional (l.25).
  Spójność stanu potwierdza kryterium12 test: 0 wierszy i brak pliku zdarzenia.
- [OK] wspolbieznosc-i-brzegi
  Granicę włącznie przez compareTo (l.39) potwierdzają testy kryterium02 (10000,
  10000.0, 1E+4), kryterium04 (9999.99), przyjmujeZwrotRownyLimitowi (10000.00) i
  odrzucaZwrotPowyzejLimitu (10000.01). Limit nie wprowadza stanu współdzielonego.
- [OK] brak-zbednych-zmian
  Diff: 1 plik, 4 dodane linie, wszystkie dotyczą limitu.

### Security

- [ND] autoryzacja
  W projekcie nie ma uwierzytelniania (ZwrotController.java bez zabezpieczeń), a
  zmiana dodaje tylko walidację kwoty w domenie.
- [ND] izolacja-tenantow
  Model jest jednodzierżawny (V1__zwroty.sql bez kolumny klienta). Zmiana nie
  dotyka odczytu ani zapisu danych innych klientów.
- [OK] walidacja-wejscia
  ZwrotService.java:33-41: null, dodatniość, skala i limit są sprawdzane przed
  INSERT-em (l.43). Duże wartości kończą się 400, nie 500 (kryterium06 test).
- [OK] sekrety
  Bramka sekrety: PASS, 0 trafień. Diff zawiera tylko stałą liczbową.

### Testy

- [OK] testy-jednostkowe
  Każde kryterium ma test PASS w surefire-reports (22/0/0). Są to testy
  @SpringBootTest przez HTTP (ZwrotLimitWymaganiaTest.java:33), nie czyste testy
  jednostkowe serwisu (patrz uwaga).
- [OK] testy-integracyjne
  ZwrotLimitWymaganiaTest:111-119 przechodzi całą ścieżkę: HTTP, kontroler,
  serwis, H2 i plik zdarzenia. Sprawdza też brak wiersza i brak pliku.
- [OK] testy-regresyjne
  ZwrotApiTest 8/0/0 z dotychczasowymi testami (przyjmujeZwrotZPowodem,
  wysylaZdarzenieOZwrocie i inne). src/test bez zmian w tej zmianie (git status:
  tylko M ZwrotService.java). Testy wymagań dodał człowiek w commicie d27f807.
- [OK] wiarygodnosc-asercji
  Asercje biorą wartości z wymagania: statusy 201/400, isEqualByComparingTo(LIMIT)
  w kryterium11, COUNT(*)=0 i doesNotExist w kryterium12, kolejne komunikaty w
  kryterium14. Asercja contains("10000") jest słaba, ale zawsze idzie razem ze
  sprawdzeniem statusu.

### Integracja

- [OK] frontend-backend
  Format błędu bez zmian, tekst 400 jak przy innych walidacjach
  (ZwrotController.java:37-41), struktura żądania i odpowiedzi ta sama. Walidacja
  maksimum w zwroty-frontend leży poza repozytorium (uwaga).
- [OK] kompatybilnosc-api
  Dla kwot <= 10000 odpowiedź się nie zmienia. Nowe 400 dla kwot > 10000 to treść
  wymagania, a format błędu jest ten sam (ZwrotController.java:39-41).
- [ND] migracje
  Schemat bez zmian (V1__zwroty.sql, V2__dluzszy_powod.sql). Limit działa w
  domenie, a CHECK w bazie jest poza zakresem z analizy.
- [OK] pipeline-sha
  Bramki i niezależne review zrobiono na wersji 978672101b84d55b, tej samej co w
  teczce. Surefire na dysku (22 testy, 0 błędów) zgadza się z bramką testy.

### Dostarczenie

- [OK] dokumentacja
  Żaden dokument nie przeczy kodowi. docs/api.md nie istnieje (Glob), a według
  CLAUDE.md dodaje go człowiek. Wpis jest wymagany przy zmianie ścieżki lub pola,
  a tu się one nie zmieniają (uwaga).
- [OK] git-diff
  Zmieniony tylko ZwrotService.java. Zgadza się to z raportami developera i z
  bramką zakres (PASS, 1 plik w zakresie z analizy).
- [OK] definition-of-done
  Są: raporty analizy, implementacji, poprawki i testów z self-review, 6 bramek
  PASS i niezależne review OK. Rejestru dowodów brak, bo zadanie zaczęło się przed
  jego wprowadzeniem (uwaga).
- [OK] gotowosc-mr
  Diff ma 4 linie z jasnym celem, testy wymagań są zacommitowane (d27f807). Zmiana
  nie jest jeszcze zacommitowana, a opis MR powinien wspomnieć nowe 400 dla
  frontendu.

## Ustalenia blokujące

brak

## Uwagi, które nie blokują

1. src/main/java/pl/asf/zwroty/domena/ZwrotService.java:40 Dowód naprawy P1
   powołuje się na test WalidacjaU1Test (D-0003 FAIL, D-0005 PASS). Takiego testu
   nie ma ani w src/test, ani w target/surefire-reports (Grep: 0 trafień), a
   rejestru dowodów brak. Przypadku 1E+999999999 nie sprawdza żaden test w
   repozytorium, więc poprawkę potwierdza tylko kod: komunikat jest zbudowany ze
   stałej, a compareTo nie rozwija wykładnika.
2. src/test/java/pl/asf/zwroty/ZwrotApiTest.java:68 Kryterium 9: test sprawdza
   tylko brak pola kwota. Jawnego "kwota":null nie sprawdza żaden test. Ścieżka w
   kodzie jest ta sama (ZwrotService.java:33).
3. src/test/java/pl/asf/zwroty/ZwrotLimitWymaganiaTest.java:33 Wszystkie testy
   limitu to testy @SpringBootTest przez HTTP. Serwis ZwrotService nie ma czystego
   testu jednostkowego.
4. CLAUDE.md:30 Nowy błąd 400 (limit 10000 zl) w POST /api/zwroty nie jest nigdzie
   opisany, bo docs/api.md nie istnieje. Trzeba ustalić wpis w kontrakcie i zadanie
   w zwroty-frontend (np. max 10000 w formularzu). To decyzja człowieka.
5. src/main/resources/db/migration/V1__zwroty.sql:3 Limit dotyczy pojedynczego
   zwrotu, a numer_zamowienia nie jest unikalny, więc kwotę powyżej 10000 można
   rozbić na kilka zwrotów. Analiza zapisała to jako założenie. Czy potrzebny jest
   limit sumy na zamówienie, decyduje biznes.
6. src/main/java/pl/asf/zwroty/domena/ZwrotService.java:15 Zmiana nie jest
   zacommitowana (HEAD 6c1cfc9). Raport implementacji z rundy 1 opisuje stary
   komunikat z kwota.toPlainString(). Aktualny stan opisuje raport poprawki.

## Podsumowanie audytora

Limit 10000 zł działa włącznie i jest w domenie (ZwrotService.java:15, 39-41), przed
INSERT-em, po walidacji null, znaku i skali. Wszystkie 14 kryteriów ma test PASS
(22/0/0), bramki przeszły na ocenianej wersji kodu. Uwagi nie blokują: test P1
WalidacjaU1Test nie istnieje w repozytorium, jawny null w kryterium 9 nie ma testu,
brakuje docs/api.md i zadania dla zwroty-frontend.
