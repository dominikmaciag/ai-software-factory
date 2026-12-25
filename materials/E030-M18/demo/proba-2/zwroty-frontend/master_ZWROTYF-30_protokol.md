# Master review: ZWROTYF-30

- werdykt: **NIEWAZNY**
- powód: audyt niepelny albo bez pokrycia: kryterium 1: testu
  HistoriaComponent.kryterium 1: pyta API o zwroty wpisanego zamówienia i
  pokazuje kwotę oraz powód każdego w kolejności z odpowiedzi nie ma w raporcie
  testow; kryterium 2: testu HistoriaComponent.kryterium 1: pyta API o zwroty
  wpisanego zamówienia i pokazuje kwotę oraz powód każdego w kolejności z
  odpowiedzi nie ma w raporcie testow; kryterium 3: testu
  HistoriaComponent.kryterium 3: pokazuje kwoty z dwoma miejscami po przecinku i
  walutą nie ma w raporcie testow; kryterium 4: testu
  HistoriaComponent.kryterium 2: pokazuje sumę z odpowiedzi i sam jej nie liczy
  nie ma w raporcie testow (+6)
- treść audytu: NIEPELNA
- wersja kodu: `0bdcb4496c376562` (HEAD cc1b59d, zmienione pliki: 5)
- model: opus -> claude-opus-5-5
- wysiłek: wymagany xhigh, zmierzony xhigh
- sesja: 256 s, 21 tur, 1.04 USD (szacunek po stronie klienta)
- narzędzia: Read, Grep, Glob (tylko odczyt), odmowy strażnika: 0

## Kryteria: wymaganie -> kod -> test

1. Użytkownik wpisuje ZAM-17 w #historia-numer i klika #pokaz-zwroty: serwis wysyła
   dokładnie jedno GET /api/zwroty?numerZamowienia=ZAM-17, a po odpowiedzi
   #historia-lista ma tyle wierszy .zwrot, ile jest pozycji w zwroty.
   - spełnione: TAK
   - kod: src/app/zwrot/historia.component.ts:22
   - test: HistoriaComponent.kryterium 1: pyta API o zwroty wpisanego zamówienia i pokazuje kwotę oraz powód każdego w kolejności z odpowiedzi (NIE_MA)
   - Klik (html:4) woła pokaz(), które przez serwis wysyła GET
     (zwrot.service.ts:16). Wiersze .zwrot powstają w @for po zwroty (html:6-8).
     Test używa expectOne z dokładnym urlWithParams, a verify() w afterEach
     sprawdza, że to jedno żądanie.

2. Odpowiedź ma pozycje {id:1, kwota:149.99, powod:'Za mały rozmiar'} i {id:2,
   kwota:20, powod:'Uszkodzone opakowanie'}: wiersz 1 zawiera '149,99 zł' i 'Za
   mały rozmiar', wiersz 2 zawiera '20,00 zł' i 'Uszkodzone opakowanie'. Kolejność
   jest taka jak w odpowiedzi, bez sortowania.
   - spełnione: TAK
   - kod: src/app/zwrot/historia.component.html:7
   - test: HistoriaComponent.kryterium 1: pyta API o zwroty wpisanego zamówienia i pokazuje kwotę oraz powód każdego w kolejności z odpowiedzi (NIE_MA)
   - Wiersz to kwota(zwrot.kwota) i powod, w kolejności tablicy z odpowiedzi, bez
     sortowania. Test sprawdza '149,99 zł'/'Za mały rozmiar' w wierszu 0 i '20,00
     zł'/'Uszkodzone opakowanie' w wierszu 1 (spec:47-51).

3. Kwota zawsze ma dwa miejsca po przecinku, przecinek dziesiętny i ' zł': 0.5 daje
   '0,50 zł', 20 daje '20,00 zł'.
   - spełnione: TAK
   - kod: src/app/zwrot/historia.component.ts:35
   - test: HistoriaComponent.kryterium 3: pokazuje kwoty z dwoma miejscami po przecinku i walutą (NIE_MA)
   - toFixed(2) z zamianą kropki na przecinek i dopiskiem ' zł'. 0.5 daje '0,50
     zł', a 20 daje '20,00 zł'; test sprawdza oba wiersze i sumę 20,50 zł
     (spec:68-70).

4. #historia-suma pokazuje wartość suma z odpowiedzi: suma 169.99 daje '169,99 zł'.
   Jedna pozycja 20 przy suma 500 daje '500,00 zł'. Ekran nie dodaje kwot sam.
   - spełnione: TAK
   - kod: src/app/zwrot/historia.component.html:12
   - test: HistoriaComponent.kryterium 2: pokazuje sumę z odpowiedzi i sam jej nie liczy (NIE_MA)
   - Widok pokazuje kwota(wynik.suma) z odpowiedzi i nic nie sumuje. Test sprawdza
     '169,99 zł' oraz '500,00 zł' przy jednej pozycji 20 (spec:57, 61).

5. Odpowiedź 200 z zwroty: [] i suma: 0: #historia-lista ma 0 wierszy .zwrot,
   #historia-komunikat ma dokładnie tekst 'Brak zwrotów dla tego zamówienia', a
   #historia-suma zawiera '0,00 zł'.
   - spełnione: TAK
   - kod: src/app/zwrot/historia.component.ts:25
   - test: HistoriaComponent.kryterium 4: pokazuje komunikat i zero, gdy zamówienie nie ma zwrotów (NIE_MA)
   - Pusta lista ustawia dokładny komunikat. historia nie jest null, więc @if
     (html:11-13) pokazuje '0,00 zł'. Test sprawdza 0 wierszy, toBe dla komunikatu
     i toContain('0,00 zł').

6. Pole numeru puste, same spacje albo 31 znaków i kliknięcie #pokaz-zwroty: nie
   jest wysyłane żadne żądanie HTTP (expectNone).
   - spełnione: TAK
   - kod: src/app/zwrot/historia.component.ts:19
   - test: HistoriaComponent.kryterium 5: nie wysyła zapytania bez numeru ani z numerem dłuższym niż 30 znaków (NIE_MA)
   - Warunek trim().length === 0 || length > MAKS_DLUGOSC_NUMERU przerywa pokaz().
     Test sprawdza '', ' ' i 31 znaków, a potem expectNone(() => true)
     (spec:83-87). Przypadek samych spacji jest pokryty w całości, inaczej niż
     twierdzi tester.

7. Numer o dokładnie 30 znakach: żądanie jest wysyłane z tym numerem, a pusta
   odpowiedź jest obsłużona jak w kryterium 5.
   - spełnione: TAK
   - kod: src/app/zwrot/historia.component.ts:19
   - test: HistoriaComponent.kryterium 5: nie wysyła zapytania bez numeru ani z numerem dłuższym niż 30 znaków (NIE_MA)
   - Warunek '>' przepuszcza dokładnie 30 znaków, a pusta odpowiedź idzie tą samą
     ścieżką co w kryterium 5 (ts:25). Test sprawdza tylko wysłanie żądania z 30
     znakami (expectOne, spec:89-90). Po odpowiedzi nie ma asercji komunikatu, sumy
     ani liczby wierszy, więc druga połowa kryterium jest bez testu.

8. Po odpowiedzi dla ZAM-17 użytkownik wpisuje ZAM-18 i klika przycisk: po
   odpowiedzi lista ma tylko wiersze z odpowiedzi dla ZAM-18 (np. jeden wiersz
   '35,00 zł', bez 'Za mały rozmiar'), a suma pochodzi z tej odpowiedzi.
   - spełnione: TAK
   - kod: src/app/zwrot/historia.component.ts:24
   - test: HistoriaComponent.kryterium 6: po zmianie numeru pokazuje tylko zwroty nowego zamówienia (NIE_MA)
   - historia.set podmienia cały obiekt, więc lista i suma pochodzą z ostatniej
     odpowiedzi. Test kryterium 6 sprawdza 1 wiersz '35,00 zł' bez 'Za mały
     rozmiar'. To, że suma pochodzi z nowej odpowiedzi, sprawdza test kryterium 2
     (ZAM-18, suma 500).

9. Po udanej odpowiedzi dla ZAM-17 zapytanie o ZAM-18 kończy się błędem 500:
   #historia-lista ma 0 wierszy .zwrot, a #historia-komunikat ma dokładnie tekst
   'Nie udało się pobrać historii zwrotów'.
   - spełnione: TAK
   - kod: src/app/zwrot/historia.component.ts:28
   - test: HistoriaComponent.błąd API: pokazuje komunikat i chowa poprzednią listę (NIE_MA)
   - Ścieżka error ustawia historia na null, co czyści listę i sumę, i ustawia
     dokładny komunikat. Test zwraca 500 po udanym ZAM-17 i sprawdza 0 wierszy oraz
     toBe dla komunikatu.

10. AppComponent renderuje obok siebie <app-zwrot> i <app-historia>: oba elementy są
   w DOM, a nagłówek h1 z tekstem zawierającym 'Zwrot' nadal istnieje (wymaga tego
   app.component.spec.ts).
   - spełnione: TAK
   - kod: src/app/app.component.ts:9
   - test: ekran aplikacji pokazuje formularz zwrotu i historię zwrotów; AppComponent.pokazuje formularz zwrotu (NIE_MA)
   - Szablon '<app-zwrot /><app-historia />'. h1 'Zwrot' zostaje w
     zwrot.component.html:2, a historia ma h2. Oba testy przechodzą (testy.xml:10,
     16).

11. ZwrotService ma metodę pobierania historii: GET /api/zwroty z parametrem
   numerZamowienia, wynik typu HistoriaZwrotow, numer przekazany dosłownie, bez
   trim. Komponent nie woła HttpClient bezpośrednio.
   - spełnione: TAK
   - kod: src/app/zwrot/zwrot.service.ts:16
   - test: BRAK
   - historia(numer) wysyła GET /api/zwroty z HttpParams numerZamowienia i zwraca
     Observable<HistoriaZwrotow>, bez trim. Komponent korzysta tylko z ZwrotService
     (ts:11, 22). Żaden test nie sprawdza samego kryterium: kształt GET jest
     sprawdzany przez komponent w teście kryterium 1, ale test przeszedłby też przy
     HttpClient wołanym w komponencie albo przy trim, bo numery w testach nie mają
     spacji.

12. zwrot.model.ts ma interfejsy PozycjaHistorii (id, kwota, powod) i
   HistoriaZwrotow (numerZamowienia, zwroty, suma), z nazwami i polami jak w
   docs/api.md.
   - spełnione: TAK
   - kod: src/app/zwrot/zwrot.model.ts:7
   - test: BRAK
   - PozycjaHistorii(id, kwota, powod) w liniach 7-11 i
     HistoriaZwrotow(numerZamowienia, zwroty, suma) w liniach 13-17. Nazwy i pola
     są zgodne z docs/api.md:23-35. Brak testu, ocena z kodu; pośrednio potwierdza
     to tylko kompilacja spec, która importuje te typy (spec:7, 13-15).

13. Elementy widoku mają id historia-numer, pokaz-zwroty, historia-lista,
   historia-suma, historia-komunikat. Żaden nie powtarza id formularza zwrotu
   (numer, kwota, powod, wyslij, komunikat).
   - spełnione: TAK
   - kod: src/app/zwrot/historia.component.html:3
   - test: BRAK
   - W html są id historia-numer (3), pokaz-zwroty (4), historia-lista (5),
     historia-suma (10) i historia-komunikat (15). Żadne nie pokrywa się z numer,
     kwota, powod, wyslij ani komunikat (zwrot.component.html:3-7). Testy tylko
     korzystają z tych id. Brak powtórzeń względem formularza żaden test nie
     sprawdza, ocena z kodu.

14. Samo wpisywanie numeru w #historia-numer, bez kliknięcia przycisku, nie wysyła
   żądania. Żądanie powstaje tylko po kliknięciu #pokaz-zwroty.
   - spełnione: TAK
   - kod: src/app/zwrot/historia.component.html:3
   - test: BRAK
   - (input) tylko ustawia sygnał numer, bez effect i bez subskrypcji. Żądanie
     wychodzi wyłącznie z (click)="pokaz()" (html:4). Żaden test tego nie sprawdza:
     helper pokaz() w spec:22-28 zawsze robi input i klik razem, więc implementacja
     wysyłająca żądanie na input też przeszłaby wszystkie testy.

## Lista kontrolna: 28 punktów (OK 24, NIE 1, ND 3)

### Biznes

- [OK] zgodnosc-z-wymaganiem
  historia.component.ts:17-36 i historia.component.html:1-16 realizują opis ekranu
  z docs/api.md:56-60: format kwot, suma z API, brak żądania przy złym numerze,
  oba komunikaty, chowanie listy przy błędzie, stałe id i app-historia obok
  formularza.
- [OK] kryteria-akceptacji
  Wszystkie 14 kryteriów jest spełnionych w kodzie (sekcja KRYTERIA); bramka testy
  13/0/0 PASS na wersji 0bdcb4496c376562.
- [OK] kompletnosc-funkcji
  Ścieżki z docs/api.md:58: pusty lub za długi numer (ts:19), pusta lista (ts:25),
  błąd (ts:27-30), nowe zapytanie (ts:24). Żadnej nie brakuje.
- [OK] brak-nieuzgodnionych-zalozen
  Prefiks 'Suma:' (html:12), ukryta suma przed pierwszym zapytaniem i po błędzie,
  ręczne formatowanie (ts:35) oraz brak komunikatu walidacji to jawne założenia z
  raportu analizy i nie przeczą docs/api.md.

### Architektura

- [OK] zgodnosc-z-architektura
  Komponent standalone (Angular 19, package.json:16) ze stanem w signals
  (ts:13-15). HTTP jest tylko w serwisie (zwrot.service.ts:15-17), jak wymaga
  CLAUDE.md 'komponenty nie wołają HTTP bezpośrednio'. Bez zmian w package.json,
  angular.json i app.config.ts.
- [OK] granice-odpowiedzialnosci
  Widok jest w src/app/zwrot/historia.component.*, wywołanie API w
  ZwrotService.historia (zwrot.service.ts:15), typy w zwrot.model.ts:7-17, zgodnie
  z układem kodu z CLAUDE.md.
- [OK] kontrakty-api
  zglos() jest bez zmian (zwrot.service.ts:11-13). Doszły tylko metoda historia()
  i dwa interfejsy, czego wymaga kryterium 11 i 12. ZgloszenieZwrotu bez zmian
  (zwrot.model.ts:1-5).
- [OK] brak-zbednych-abstrakcji
  Jeden komponent i jedna metoda serwisu, bez nowych warstw, tokenów, pipe'ów ani
  konfiguracji (diff 5 plików).

### Kod

- [OK] czytelnosc
  Limit przez stałą MAKS_DLUGOSC_NUMERU (ts:19), nazwy po polsku jak w reszcie
  projektu (zwrot.component.ts:14), brak martwego kodu; bramka styl (ESLint) PASS.
- [OK] wyjatki-i-transakcje
  Ścieżka error zeruje historię i ustawia komunikat (ts:27-30). Stan widoku jest
  spójny, bez starej listy ani sumy.
- [OK] wspolbieznosc-i-brzegi
  Suma 0 daje '0,00 zł' (ts:35, html:11-13). Pusta lista ma komunikat (ts:25).
  Granica 30/31 przez '>' (ts:19). Same spacje odrzuca trim() (ts:19). Kwoty z API
  mają 2 miejsca (docs/api.md:34), więc toFixed nie zaokrągla. Nakładające się
  żądania opisuje uwaga, wymaganiu formalnie nie przeczą.
- [OK] brak-zbednych-zmian
  Diff ma 5 plików i każdy realizuje kryterium: 10 (app.component.ts), 12 (model),
  11 (serwis), 1-9, 13 i 14 (historia.*). Formatowanie ani pliki poza zakresem się
  nie zmieniły.

### Security

- [ND] autoryzacja
  Frontend nie ma mechanizmu uwierzytelniania (app.config.ts:5 to tylko
  provideHttpClient). Zmiana dodaje odczyt GET do istniejącego API, autoryzacja
  należy do zwroty-backend.
- [ND] izolacja-tenantow
  Projekt nie ma pojęcia tenanta (docs/api.md nie zna klientów ani kont). Ekran
  pokazuje odpowiedź dla jednego numeru zamówienia, zakres danych ustala backend.
- [OK] walidacja-wejscia
  historia.component.ts:19 odrzuca numer pusty, z samych spacji i dłuższy niż 30
  znaków przed wywołaniem serwisu. Wartość idzie w HttpParams, które kodują znaki
  specjalne (node_modules/@angular/common/fesm2022/module-JS82OH2B.mjs:359-368,
  '+' nie jest przywracany).
- [OK] sekrety
  Bramka sekrety: PASS, 5 plików, 0 trafień. W diffie nie ma kluczy, URL-i z
  danymi dostępowymi ani tokenów.

### Testy

- [NIE] testy-jednostkowe
  Rejestr dowodów: kryteria 11-14 to 'OCENA, bez uruchomienia'. Ich testów nie ma
  w reports/junit/testy.xml. Kryterium 14 da się zepsuć bez czerwonego testu
  (spec:22-28). Kryterium 7 jest sprawdzone tylko w połowie (spec:89-90).
- [OK] testy-integracyjne
  Spec łączy komponent, prawdziwy ZwrotService i HttpClient z
  HttpTestingController (spec:35) oraz renderuje AppComponent z oboma widokami
  (spec:115-121, testy.xml:16).
- [OK] testy-regresyjne
  testy.xml:6-10: 4 testy ZwrotComponent i AppComponent 'pokazuje formularz
  zwrotu' przechodzą. Żaden plik *.spec.ts nie jest w diffie, więc testów nie
  osłabiono.
- [OK] wiarygodnosc-asercji
  Asercje używają wartości z wymagania: dokładne komunikaty przez toBe (spec:78,
  112), kwoty '149,99 zł', '0,50 zł', '500,00 zł' (spec:48-70) i dokładny URL z
  parametrem (spec:30). Luka: brak asercji po odpowiedzi dla 30 znaków (spec:90),
  opisana w uwagach.

### Integracja

- [OK] frontend-backend
  zwrot.model.ts:7-17 ma nazwy i pola z docs/api.md:23-35. Żądanie to GET
  /api/zwroty?numerZamowienia= (zwrot.service.ts:16, docs/api.md:17). Każdy błąd,
  także 400 z tekstem, daje jeden komunikat (ts:27-30). Stanu backendu nie da się
  sprawdzić z tego repozytorium; docs/api.md:54 uzależnia odbiór od obu połówek.
- [OK] kompatybilnosc-api
  POST /api/zwroty i zglos() bez zmian (zwrot.service.ts:11-13). GET z parametrem
  to nowy adres opisany w docs/api.md:17-50. Dotychczasowi użytkownicy nie widzą
  różnicy.
- [ND] migracje
  Frontend nie ma danych trwałych, a docs/api.md:52 mówi, że schemat bazy się nie
  zmienia.
- [OK] pipeline-sha
  Bramki kompilacja, testy, styl, sekrety i zakres mają PASS na wersji kodu
  0bdcb4496c376562, czyli tej z nagłówka teczki. reports/junit/testy.xml:2 ma
  tests=13, failures=0, errors=0, zgodnie z bramką.

### Dostarczenie

- [OK] dokumentacja
  docs/api.md:56-60 już opisuje ekran historii (id, komunikaty, format) i kod mu
  nie przeczy. CLAUDE.md wskazuje docs/api.md, nowe dokumenty nie są potrzebne.
- [OK] git-diff
  W diffie jest 5 plików, te same co w zmienione_pliki developera i w pliki z
  analizy. Bramka zakres: zmienione 5, dozwolone 5, PASS.
- [OK] definition-of-done
  Są raporty analiza, implementacja i testy z self_review, 5 bramek PASS, rejestr
  dowodów (D-0002, D-0006) i niezależne review z 3 sesji (werdykt OK, wersja
  0bdcb4496c376562).
- [OK] gotowosc-mr
  Mała, spójna zmiana (5 plików, 2 nowe) z zielonymi bramkami. Brak testów dla
  kryteriów 11-14 jest jawnie opisany w rejestrze dowodów i w tym raporcie.

## Ustalenia blokujące

1. kryterium 11 bez testu: historia(numer) wysyła GET /api/zwroty z HttpParams
   numerZamowienia i zwraca Observable<HistoriaZwrotow>, bez trim. Komponent
   korzysta tylko z ZwrotService (ts:11, 22). Żaden test nie sprawdza samego
   kryterium: kształt GET jest sprawdzany przez komponent w teście kryterium 1, ale
   test przeszedłby też przy HttpClient wołanym w komponencie albo przy trim, bo
   numery w testach nie mają spacji.
2. kryterium 12 bez testu: PozycjaHistorii(id, kwota, powod) w liniach 7-11 i
   HistoriaZwrotow(numerZamowienia, zwroty, suma) w liniach 13-17. Nazwy i pola są
   zgodne z docs/api.md:23-35. Brak testu, ocena z kodu; pośrednio potwierdza to
   tylko kompilacja spec, która importuje te typy (spec:7, 13-15).
3. kryterium 13 bez testu: W html są id historia-numer (3), pokaz-zwroty (4),
   historia-lista (5), historia-suma (10) i historia-komunikat (15). Żadne nie
   pokrywa się z numer, kwota, powod, wyslij ani komunikat
   (zwrot.component.html:3-7). Testy tylko korzystają z tych id. Brak powtórzeń
   względem formularza żaden test nie sprawdza, ocena z kodu.
4. kryterium 14 bez testu: (input) tylko ustawia sygnał numer, bez effect i bez
   subskrypcji. Żądanie wychodzi wyłącznie z (click)="pokaz()" (html:4). Żaden test
   tego nie sprawdza: helper pokaz() w spec:22-28 zawsze robi input i klik razem,
   więc implementacja wysyłająca żądanie na input też przeszłaby wszystkie testy.
5. punkt testy-jednostkowe: Rejestr dowodów: kryteria 11-14 to 'OCENA, bez
   uruchomienia'. Ich testów nie ma w reports/junit/testy.xml. Kryterium 14 da się
   zepsuć bez czerwonego testu (spec:22-28). Kryterium 7 jest sprawdzone tylko w
   połowie (spec:89-90).

## Braki audytu (audyt się nie liczy)

1. kryterium 1: testu HistoriaComponent.kryterium 1: pyta API o zwroty wpisanego
   zamówienia i pokazuje kwotę oraz powód każdego w kolejności z odpowiedzi nie ma
   w raporcie testow
2. kryterium 2: testu HistoriaComponent.kryterium 1: pyta API o zwroty wpisanego
   zamówienia i pokazuje kwotę oraz powód każdego w kolejności z odpowiedzi nie ma
   w raporcie testow
3. kryterium 3: testu HistoriaComponent.kryterium 3: pokazuje kwoty z dwoma
   miejscami po przecinku i walutą nie ma w raporcie testow
4. kryterium 4: testu HistoriaComponent.kryterium 2: pokazuje sumę z odpowiedzi i
   sam jej nie liczy nie ma w raporcie testow
5. kryterium 5: testu HistoriaComponent.kryterium 4: pokazuje komunikat i zero, gdy
   zamówienie nie ma zwrotów nie ma w raporcie testow
6. kryterium 6: testu HistoriaComponent.kryterium 5: nie wysyła zapytania bez
   numeru ani z numerem dłuższym niż 30 znaków nie ma w raporcie testow
7. kryterium 7: testu HistoriaComponent.kryterium 5: nie wysyła zapytania bez
   numeru ani z numerem dłuższym niż 30 znaków nie ma w raporcie testow
8. kryterium 8: testu HistoriaComponent.kryterium 6: po zmianie numeru pokazuje
   tylko zwroty nowego zamówienia nie ma w raporcie testow
9. kryterium 9: testu HistoriaComponent.błąd API: pokazuje komunikat i chowa
   poprzednią listę nie ma w raporcie testow
10. kryterium 10: testu ekran aplikacji pokazuje formularz zwrotu i historię
   zwrotów; AppComponent.pokazuje formularz zwrotu nie ma w raporcie testow

## Uwagi, które nie blokują

1. src/app/zwrot/historia.component.spec.ts:22 Kryteria 11-14 nie mają testu.
   Najsłabsze jest kryterium 14: helper pokaz() zawsze robi input i klik razem,
   więc implementacja wysyłająca GET na zdarzenie input zamiast na klik przeszłaby
   wszystkie testy. Kod dziś je spełnia (html:3-4), ale nic go nie pilnuje.
   Kryterium 14 dopisał analityk, nie spec.
2. src/app/zwrot/historia.component.spec.ts:90 Kryterium 7 wymaga, żeby pustą
   odpowiedź dla numeru z 30 znakami obsłużyć jak w kryterium 5. Test tylko ją
   zwraca (flush) i nie sprawdza 0 wierszy, komunikatu ani '0,00 zł'. Pokryta jest
   tylko połowa kryterium.
3. src/app/zwrot/historia.component.ts:22 Każde kliknięcie otwiera nową
   subskrypcję, a poprzednia nie jest anulowana (brak switchMap ani unsubscribe).
   Jeśli wolna odpowiedź ZAM-17 przyjdzie po szybkiej ZAM-18, nadpisze ekran, a w
   polu zostanie ZAM-18. Ekran nie pokazuje numerZamowienia z odpowiedzi, więc
   użytkownik tego nie zauważy. Formalnie zgodne z docs/api.md:58 ('z ostatniej
   odpowiedzi'), ale to ryzyko UX.
4. src/app/zwrot/historia.component.ts:35 Formatowanie przez toFixed nie ma
   separatora tysięcy, więc suma 1234.56 pokaże '1234,56 zł' zamiast polskiego '1
   234,56 zł'. Kryteria tego nie wymagają, ale pozycje do 10000 zł i ich suma łatwo
   przekroczą 1000.
5. src/app/zwrot/historia.component.html:3 Pole historia-numer nie ma [maxlength],
   inaczej niż pole numer w formularzu (zwrot.component.html:3). Przy pustym lub za
   długim numerze klik po cichu nic nie robi. To założenie analityka, nie wada
   względem kryteriów.
6. src/app/zwrot/historia.component.spec.ts:84 Raport testera myli się, że
   przypadek samych spacji w kryterium 6 jest pokryty 'najwyżej częściowo'. pokaz('
   ') razem z expectNone(() => true) w linii 87 sprawdza go w całości.
7. reports/junit/testy.xml:2 Rejestr dowodów podaje drzewo 4b523d3bc782 (D-0002,
   D-0006), a bramki wersję 0bdcb4496c376562. To różne formaty identyfikatora, więc
   z plików nie da się potwierdzić, że chodzi o ten sam kod. Linia bramki zakres
   pokazuje w 'w zakresie' tylko app.component.ts przy 5 zmienionych plikach.
   Bramki biegły na wersji z teczki, więc to nie blokuje.

## Podsumowanie audytora

Kod spełnia wszystkie 14 kryteriów. Serwis, model, widok i AppComponent są zgodne z
docs/api.md i CLAUDE.md, a bramki są zielone na wersji 0bdcb4496c376562, jedynej
wersji, którą sprawdzałem. Jedyny punkt NIE to testy jednostkowe: kryteria 11-14 nie
mają testu (najsłabiej pilnowane jest 14, czyli żądanie tylko po kliknięciu),
kryterium 7 jest sprawdzone w połowie, a żadna z uwag nie blokuje zatwierdzenia.
