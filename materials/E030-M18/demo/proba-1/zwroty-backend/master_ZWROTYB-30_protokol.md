# Master review: ZWROTYB-30

- werdykt: **ZATWIERDZONE**
- treść audytu: ZATWIERDZONE
- wersja kodu: `f06fe81c8f04fc4c` (HEAD eec182b, zmienione pliki: 4)
- model: opus -> claude-opus-5-5
- wysiłek: wymagany xhigh, zmierzony xhigh
- sesja: 302 s, 25 tur, 1.33 USD (szacunek po stronie klienta)
- narzędzia: Read, Grep, Glob (tylko odczyt), odmowy strażnika: 0

## Kryteria: wymaganie -> kod -> test

1. GET /api/zwroty?numerZamowienia=HIS-1 po zgłoszeniach 149.99 'Za maly rozmiar' i
   20.00 'Uszkodzone opakowanie' -> 200. JSON zawiera "numerZamowienia":"HIS-1",
   "kwota":149.99 i "kwota":20.00. Pozycje są w kolejności zgłoszenia (rosnące id),
   'Za maly rozmiar' przed 'Uszkodzone opakowanie'.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zwroty/domena/ZwrotService.java:55
   - test: HistoriaZwrotowApiTest.kryterium1ZwracaZwrotyZamowieniaWKolejnosciZgloszenia (PASS)
   - Zapytanie ma WHERE numer_zamowienia = :numer ORDER BY id. Kontroler
     (ZwrotController.java:36-41) zwraca numer z zapytania i pozycje w tej
     kolejności. Test sprawdza status 200, numer i kolejność powodów oraz kwot.
     Kwoty szuka jednak jako podciągów "149.99" i "20.00", bez przedrostka
     "kwota":.

2. Zwroty 149.99 i 20.00 -> "suma":169.99. Zwroty 0.10 i 0.20 -> "suma":0.30. Suma
   liczona na BigDecimal, nie double, zapisana z dwoma miejscami po przecinku.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zwroty/domena/ZwrotService.java:59
   - test: HistoriaZwrotowApiTest.kryterium2SumujeKwotyDziesietnie (PASS)
   - Suma liczona jest na BigDecimal.add w pętli i zapisywana przez
     setScale(GROSZE, HALF_UP) (linie 59-64). Test sprawdza wzorcem "suma":169.99
     oraz "suma":0.30 i przechodzi w surefire.

3. Kwoty pozycji i suma mają dokładnie dwa miejsca po przecinku (20.00, nie 20 ani
   20.0). Backend sprawdza to tekstowo w testach z kryteriów 1 i 2. Format '149,99
   zł' na ekranie należy do testu komponentu w zwroty-frontend (poza zakresem
   backendu).
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zwroty/domena/ZwrotService.java:64
   - test: HistoriaZwrotowApiTest.kryterium3KwotyISumaMajaDokladnieDwaMiejscaPoPrzecinku (PASS)
   - Suma ma skalę 2 dzięki setScale. Kwota pozycji przechodzi bez zmian z kolumny
     NUMERIC(12,2) (V1__zwroty.sql:4, ZwrotController.java:39). Osobny test
     sprawdza tekstowo "kwota":20.00, "kwota":0.50 i "suma":20.50. Format '149,99
     zł' należy do frontendu.

4. GET /api/zwroty?numerZamowienia=HIS-4 dla zamówienia bez zwrotów -> 200, treść
   zawiera "numerZamowienia":"HIS-4", "zwroty":[] i "suma":0.00. Nie ma 404.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zwroty/domena/ZwrotService.java:60
   - test: HistoriaZwrotowApiTest.kryterium4PustaHistoriaToDwiescieIZero (PASS)
   - list() zwraca pustą listę, a BigDecimal.ZERO.setScale(2) daje 0.00. Nie ma
     ścieżki 404. Test sprawdza 200, "numerZamowienia":"HIS-4", "zwroty":[] i
     "suma":0.00.

5. Walidacja parametru: pusty numerZamowienia -> 400. Same spacje (%20%20%20) ->
   400. 31 znaków -> 400. Brak parametru -> 400. 30 znaków -> 200. Każde 400 ma
   tekstowy komunikat, zgodnie z docs/api.md.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zwroty/domena/ZwrotService.java:67
   - test: HistoriaZwrotowApiTest.kryterium5OdrzucaPustyIZaDlugiNumerZKomunikatem (PASS)
   - sprawdzNumerZamowienia rzuca IllegalArgumentException dla null, pustego i
     samych spacji (isBlank) oraz dla długości powyżej 30. Parametr ma
     required=false (ZwrotController.java:36), więc brak parametru też daje 400 z
     tekstem z handlera (:49-53). Test sprawdza 400 z tekstem, który nie jest
     JSON-em, dla '', spacji, 31 znaków i braku parametru, oraz 200 dla 30 znaków.
     Spacje wysyła jako '+++', nie '%20%20%20'.

6. Filtrowanie po numer_zamowienia: HIS-6A (10.00, 'Zly kolor') i HIS-6B (99.00,
   'Zly rozmiar'). Historia HIS-6A ma "suma":10.00 i 'Zly kolor', a nie zawiera
   '99.00' ani 'Zly rozmiar'.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zwroty/domena/ZwrotService.java:55
   - test: HistoriaZwrotowApiTest.kryterium6NieMieszaZamowien (PASS)
   - Filtr WHERE numer_zamowienia = :numer z parametrem wiązanym. Test sprawdza
     "suma":10.00 i 'Zly kolor' oraz brak '99.00' i 'Zly rozmiar'.

7. Kontrakt typów: w pl.asf.zwroty.web są rekordy HistoriaZwrotow(numerZamowienia,
   zwroty, suma) i PozycjaHistorii(id, kwota, powod), pola dokładnie w tej
   kolejności (test kontraktNazywaRekordyIPolaJakDokument).
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zwroty/web/HistoriaZwrotow.java:6
   - test: HistoriaZwrotowApiTest.kontraktNazywaRekordyIPolaJakDokument (PASS)
   - Rekord HistoriaZwrotow(numerZamowienia, zwroty, suma) i rekord
     PozycjaHistorii(id, kwota, powod) (PozycjaHistorii.java:5) leżą w
     pl.asf.zwroty.web, pola są w kolejności z docs/api.md:23-35. Test sprawdza to
     przez refleksję i containsExactly.

8. Regresja: POST /api/zwroty nadal zwraca 201 i 400 jak dotąd. GET
   /api/zwroty/{id} działa jak dotąd. Nowe GET bez segmentu ścieżki nie koliduje z
   /{id}. ZwrotApiTest i ZwrotLimitWymaganiaTest pozostają zielone.
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zwroty/web/ZwrotController.java:35
   - test: HistoriaZwrotowApiTest.zgloszenieIOdczytPoIdentyfikatorzeDzialajaJakDotad (PASS)
   - Nowy @GetMapping nie ma ścieżki, a /{id} (:44-47) i POST (:29-33) są bez
     zmian. Test sprawdza POST 201 oraz GET /{id} 200 z danymi. ZwrotApiTest 8/0/0
     i ZwrotLimitWymaganiaTest 10/0/0 są zielone w surefire, w tym kryterium14 z
     niezmienionymi komunikatami POST po wydzieleniu walidacji.

9. Architektura (ArchitekturaTest): odczyt historii (zapytanie, sumowanie) jest w
   ZwrotService w domena i nie zależy od web. Rekordy HistoriaZwrotow i
   PozycjaHistorii są w web. Kontroler mapuje wynik serwisu na rekordy. Walidacja
   numeru rzuca IllegalArgumentException, obsługiwaną przez istniejący
   @ExceptionHandler (400 z tekstem).
   - spełnione: TAK
   - kod: src/main/java/pl/asf/zwroty/domena/ZwrotService.java:53
   - test: ArchitekturaTest.domenaNieZalezyOdWarstwyWeb (PASS)
   - Zapytanie i sumowanie są w ZwrotService (pakiet domena, :53-65) i nie mają
     importów z web. Rekordy są w web, kontroler mapuje wynik
     (ZwrotController.java:37-41), a IllegalArgumentException obsługuje istniejący
     @ExceptionHandler (:49). Reguła ArchUnit jest w raporcie
     TEST-pl.asf.zwroty.ArchitekturaTest.xml:72 jako zaliczona.

## Lista kontrolna: 28 punktów (OK 26, NIE 0, ND 2)

### Biznes

- [OK] zgodnosc-z-wymaganiem
  ZwrotController.java:35-42 i ZwrotService.java:53-74 realizują GET /api/zwroty
  zgodnie z docs/api.md:17-52 (numer dosłowny, kolejność po id, suma z dwoma
  miejscami, 400 jako tekst, pusta lista zamiast 404).
- [OK] kryteria-akceptacji
  9/9 kryteriów ma kod i zaliczony test.
  TEST-pl.asf.zwroty.HistoriaZwrotowApiTest.xml: tests=9 failures=0 errors=0,
  ArchitekturaTest 3/0/0.
- [OK] kompletnosc-funkcji
  Pokryte są wszystkie ścieżki z docs/api.md:17-50: 200 z listą, 200 z pustą
  listą, 400 dla braku parametru, pustego numeru, samych spacji i ponad 30 znaków,
  powod null zamieniany na "" (ZwrotController.java:39, test
  zwrotBezPowoduMaWHistoriiPustyTekst). Ekran to osobne zadanie frontendu
  (docs/api.md:54).
- [OK] brak-nieuzgodnionych-zalozen
  Każde założenie kodu ma źródło w dokumencie: ORDER BY id (docs/api.md:26), brak
  trim (:19), powod "" (:35), numer dosłowny (:25), 0.00 dla pustej listy (:27).
  Założenie procesowe analityka o frontendzie przeczy docs/api.md:54, ale kod na
  nim nie polega (osobna uwaga).

### Architektura

- [OK] zgodnosc-z-architektura
  Bramka architektura PASS (3/0/0), styl PASS. Diff nie dotyka pom.xml ani
  src/test, zgodnie z CLAUDE.md.
- [OK] granice-odpowiedzialnosci
  Logika odczytu i sumy jest w domena/ZwrotService.java:53-65, rekordy DTO w web
  (HistoriaZwrotow.java, PozycjaHistorii.java), a kontroler tylko mapuje
  (ZwrotController.java:37-41).
- [OK] kontrakty-api
  ZwrotService ma dwie nowe metody publiczne (historia, suma), sygnatura
  zarejestruj bez zmian (:28). Komunikaty POST są identyczne, co potwierdza
  ZwrotLimitWymaganiaTest.kryterium14KolejnoscWalidacjiNumerKwotaSkalaLimit
  (zielony).
- [OK] brak-zbednych-abstrakcji
  Diff dodaje tylko dwa rekordy wymagane kontraktem (docs/api.md:3) i prywatną
  metodę sprawdzNumerZamowienia (ZwrotService.java:67). Nie ma interfejsów ani
  konfiguracji.

### Kod

- [OK] czytelnosc
  Kod używa stałych GROSZE i MAKS_DLUGOSC_NUMERU (ZwrotService.java:15-16) zamiast
  liczb, nie ma martwego kodu. Bramka styl (Checkstyle) PASS.
- [OK] wyjatki-i-transakcje
  Walidacja jest przed zapytaniem (ZwrotService.java:54), IllegalArgumentException
  przechodzi w 400 z tekstem (ZwrotController.java:49-53). Odczyt nie zmienia
  stanu, więc transakcja nie jest potrzebna.
- [OK] wspolbieznosc-i-brzegi
  Testy obejmują pustą listę (0.00, kryterium4), granicę 30/31 znaków, null i
  spacje (kryterium5) oraz 0.10+0.20=0.30 (kryterium2). HALF_UP w
  ZwrotService.java:64 nigdy nie zaokrągla, bo kwoty mają skalę 2 z NUMERIC(12,2).
- [OK] brak-zbednych-zmian
  Diff ma 4 pliki. Jedyna zmiana poza nowym kodem to wydzielenie istniejącej
  walidacji do sprawdzNumerZamowienia (ZwrotService.java:29, :67-74), potrzebne do
  wspólnej reguły GET i POST. Zachowanie POST jest bez zmian.

### Security

- [ND] autoryzacja
  Projekt nie ma uwierzytelniania (pom.xml:22-45 bez spring-security), a
  istniejące GET /{id} i POST są publiczne. Zmiana nie omija żadnego mechanizmu.
- [OK] izolacja-tenantow
  Projekt nie ma modelu tenantów. Dane rozdziela filtr po zamówieniu z parametrem
  wiązanym (ZwrotService.java:55-56), co sprawdza
  HistoriaZwrotowApiTest.kryterium6NieMieszaZamowien.
- [OK] walidacja-wejscia
  Numer jest sprawdzany przed SQL (ZwrotService.java:54, :67-73), a zapytanie
  wiąże parametr :numer (:55-56), więc nie ma SQL injection.
- [OK] sekrety
  Bramka sekrety: 4 pliki, 0 trafień. Diff nie zawiera kluczy, haseł ani tokenów.

### Testy

- [OK] testy-jednostkowe
  Każde kryterium ma zaliczony test w target/surefire-reports
  (HistoriaZwrotowApiTest 9/0/0, ArchitekturaTest 3/0/0). Są to testy
  @SpringBootTest przez HTTP, nie izolowane testy jednostkowe ZwrotService.suma.
- [OK] testy-integracyjne
  HistoriaZwrotowApiTest.java:28 to @SpringBootTest RANDOM_PORT: pełna ścieżka
  HTTP, kontroler, serwis i H2.
- [OK] testy-regresyjne
  Surefire: ZwrotApiTest 8/0/0, ZwrotLimitWymaganiaTest 10/0/0,
  ZwrotyApplicationTest 1/0/0. Diff nie zmienia src/test, więc żaden test nie
  został osłabiony.
- [OK] wiarygodnosc-asercji
  Asercje sprawdzają wartości z wymagania (169.99, 0.30, 0.00, "kwota":20.00, 400
  z tekstem). Testy dodał człowiek w commitach 335adac i eec182b
  (.git/logs/HEAD:27-28). Drobne słabości opisuje uwaga.

### Integracja

- [OK] frontend-backend
  Nazwy i kolejność pól rekordów (HistoriaZwrotow.java:6, PozycjaHistorii.java:5)
  zgadzają się ze wspólnym docs/api.md:3, :23-35, a powod nigdy nie jest null
  (ZwrotController.java:39). Brak zadania frontendu opisuje osobna uwaga.
- [OK] kompatybilnosc-api
  POST (ZwrotController.java:29-33) i GET /{id} (:44-47) są bez zmian, co
  potwierdza test zgloszenieIOdczytPoIdentyfikatorzeDzialajaJakDotad. Nowy adres
  jest opisany w docs/api.md:17.
- [ND] migracje
  Schemat się nie zmienia: diff nie dotyka db/migration, a docs/api.md:52 mówi, że
  historia czyta istniejącą tabelę zwroty.
- [OK] pipeline-sha
  Bramki i niezależne review dotyczą wersji f06fe81c8f04fc4c, czyli wersji z
  teczki. Surefire (31 testów, 06:04 25.12) powstał po commicie eec182b (05:57).
  Rejestr dowodów podaje inny hash, 68cf6343cda0 (osobna uwaga).

### Dostarczenie

- [OK] dokumentacja
  docs/api.md:17-54 opisuje GET /api/zwroty zgodnie z kodem. Kontrakt dopisał
  człowiek (eec182b), zmiana dokumentacji nie jest potrzebna.
- [OK] git-diff
  Diff ma 4 pliki, raport developera 4, lista plików z analizy 4, bramka zakres
  4/4. Teczka nie pokazuje zmian w pom.xml ani src/test.
- [OK] definition-of-done
  Teczka ma raporty analizy, implementacji i testów z self-review, 6/6 bramek PASS
  oraz niezależne review OK (trzy sesje).
- [OK] gotowosc-mr
  Diff jest mały i spójny (4 pliki). Opis MR nie może powtarzać tezy raportów, że
  zadanie we frontendzie jest niepotrzebne (uwaga do docs/api.md:54).

## Ustalenia blokujące

brak

## Uwagi, które nie blokują

1. docs/api.md:54 Analityk i developer twierdzą, że zadanie w zwroty-frontend nie
   jest potrzebne, bo kontrakt jest uzgodniony. To przeczy docs/api.md:54 (ekran
   powstaje osobnym zadaniem, a wymaganie jest odebrane dopiero po obu połowach) i
   zasadzie z CLAUDE.md o zadaniu we frontendzie przy zmianie kontraktu. Kod
   backendu jest poprawny, ale ZWROTYB-30 nie może zamknąć całego wymagania, a
   zadanie frontendu musi istnieć.
2. src/test/java/pl/asf/zwroty/HistoriaZwrotowApiTest.java:52 Test kryterium 1
   sprawdza podciągi "149.99" i "20.00" bez przedrostka "kwota":, choć kryterium
   wymaga "kwota":149.99 i "kwota":20.00. Format pola kwota sprawdza w praktyce
   dopiero test kryterium3 (:73-74).
3. src/test/java/pl/asf/zwroty/HistoriaZwrotowApiTest.java:151 URLEncoder koduje
   same spacje jako '+++', a nie jako '%20%20%20' z kryterium 5. Serwer dekoduje
   oba zapisy tak samo, więc zachowanie jest pokryte, ale nie dosłownie tak, jak w
   kryterium.
4. src/main/java/pl/asf/zwroty/web/ZwrotController.java:39 Skala 2 kwoty pozycji
   wynika z typu kolumny NUMERIC(12,2) (V1__zwroty.sql:4), a nie z kodu, inaczej
   niż przy sumie (setScale). Zmiana typu kolumny albo bazy złamie kontrakt bez
   błędu kompilacji. Dziś pilnuje tego test kryterium3.
5. src/main/java/pl/asf/zwroty/domena/ZwrotService.java:53 Rejestr dowodów podaje
   drzewo kodu 68cf6343cda0, a bramki, review i teczka wersję f06fe81c8f04fc4c.
   Bramki dotyczą właściwej wersji, więc to nie blokuje, ale rozbieżność
   identyfikatorów warto wyjaśnić w orkiestratorze.
6. src/test/java/pl/asf/zwroty/HistoriaZwrotowApiTest.java:107 Raporty ról są
   częściowo nieaktualne. D-0002 developera (28 testów, w tym
   HistoriaZwrotowApiTest 6/0/0) powstał przed commitem eec182b, który dodał 3
   testy. Analityk pisze, że test nie pokrywa powodu null, a pokrywa go
   zwrotBezPowoduMaWHistoriiPustyTekst. Aktualny dowód to D-0018 i bramka: 31/0/0.
7. src/main/java/pl/asf/zwroty/domena/ZwrotService.java:1 Wynik bramki zakres
   wymienia w polu 'w zakresie' tylko ZwrotService.java, choć podaje 4/4 dozwolone.
   Wygląda na ucięty wynik. Ręczne porównanie potwierdza, że wszystkie 4 pliki są w
   zakresie analizy.

## Podsumowanie audytora

Wszystkie 9 kryteriów jest spełnionych i ma zaliczony test w surefire (31/0/0 na
wersji f06fe81c8f04fc4c). Architektura, kontrakt z docs/api.md i regresja POST oraz
GET /{id} są zachowane, a nie ma żadnej uwagi blokującej. Do wyjaśnienia jest
fałszywa teza raportów, że zadanie we frontendzie jest niepotrzebne
(docs/api.md:54), drobne słabości dwóch asercji i rozbieżny hash w rejestrze
dowodów.
