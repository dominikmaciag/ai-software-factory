# Master review: ZWROTYF-30

- werdykt: **ZATWIERDZONE**
- treść audytu: ZATWIERDZONE
- wersja kodu: `9628aa067cf4a7a2` (HEAD ffb17fc, zmienione pliki: 6)
- model: opus -> claude-opus-5-5
- wysiłek: wymagany xhigh, zmierzony xhigh
- sesja: 206 s, 24 tur, 0.76 USD (szacunek po stronie klienta)
- narzędzia: Read, Grep, Glob (tylko odczyt), odmowy strażnika: 0

## Kryteria: wymaganie -> kod -> test

1. Wpisanie `ZAM-17` i kliknięcie `pokaz-zwroty` wysyła jedno GET
   `/api/zwroty?numerZamowienia=ZAM-17`. `historia-lista` ma wiersze `.zwrot` w
   kolejności z odpowiedzi: wiersz 1 zawiera `149,99 zł` i `Za mały rozmiar`,
   wiersz 2 zawiera `20,00 zł` i `Uszkodzone opakowanie`.
   - spełnione: TAK
   - kod: src/app/zwrot/historia.component.ts:50
   - test: HistoriaComponent.kryterium 1: pyta API o zwroty wpisanego zamówienia i pokazuje kwotę oraz powód każdego w kolejności z odpowiedzi (PASS)
   - pokaz() wywołuje ZwrotService.historia (zwrot.service.ts:37: GET /api/zwroty z
     parametrem numerZamowienia). wiersze (ts:25-27) mapują listę bez sortowania, a
     html:6-7 renderuje li.zwrot z kwotą i powodem. Test sprawdza expectOne z
     dokładnym urlWithParams i kolejność wierszy.

2. Odpowiedź z `suma` 169,99 pokazuje w `historia-suma` `169,99 zł`. Odpowiedź z
   jedną pozycją 20 i `suma` 500 pokazuje `500,00 zł`, czyli widok pokazuje pole
   `suma` z odpowiedzi, a nie własną sumę.
   - spełnione: TAK
   - kod: src/app/zwrot/historia.component.ts:30
   - test: HistoriaComponent.kryterium 2: pokazuje sumę z odpowiedzi i sam jej nie liczy (PASS)
   - suma bierze historia.suma z odpowiedzi i nic nie sumuje (html:11). Test z
     jedną pozycją 20 i suma 500 oczekuje 500,00 zł.

3. Kwota 20 jest pokazana jako `20,00 zł`, kwota 0.5 jako `0,50 zł`, suma 20.5 jako
   `20,50 zł`.
   - spełnione: TAK
   - kod: src/app/zwrot/historia.component.ts:7
   - test: HistoriaComponent.kryterium 3: pokazuje kwoty z dwoma miejscami po przecinku i walutą (PASS)
   - Intl pl-PL z min/max 2 miejscami po przecinku i dopisek ' zł' (ts:62-63) dają
     20,00 zł, 0,50 zł i 20,50 zł.

4. Odpowiedź 200 z pustą listą i `suma` 0 daje brak wierszy, w `historia-komunikat`
   dokładnie tekst `Brak zwrotów dla tego zamówienia`, a w `historia-suma` `0,00
   zł`.
   - spełnione: TAK
   - kod: src/app/zwrot/historia.component.ts:37
   - test: HistoriaComponent.kryterium 4: pokazuje komunikat i zero, gdy zamówienie nie ma zwrotów (PASS)
   - Pusta lista daje BRAK_ZWROTOW. Suma 0 jest formatowana do niepustego tekstu
     '0,00 zł', więc @if w html:10 ją pokazuje. Test sprawdza 0 wierszy, dokładny
     komunikat i 0,00 zł.

5. Przycisk przy numerze `""`, `" "` albo 31 znaków `x` nie wysyła żadnego
   zapytania HTTP. Przy numerze 30 znaków `x` zapytanie jest wysyłane.
   - spełnione: TAK
   - kod: src/app/zwrot/historia.component.ts:46
   - test: HistoriaComponent.kryterium 5: nie wysyła zapytania bez numeru ani z numerem dłuższym niż 30 znaków (PASS)
   - Warunek numer.trim()==='' || numer.length > MAKS_DLUGOSC_NUMERU (=30,
     model:19) odrzuca '', ' ' i 31 znaków, a 30 znaków przepuszcza. Test używa
     expectNone, a potem expectOne dla 30 znaków.

6. Po kolejnych zapytaniach `ZAM-17` i `ZAM-18` (odpowiedź z jedną pozycją 35) jest
   dokładnie 1 wiersz z `35,00 zł`, bez `Za mały rozmiar`.
   - spełnione: TAK
   - kod: src/app/zwrot/historia.component.ts:53
   - test: HistoriaComponent.kryterium 6: po zmianie numeru pokazuje tylko zwroty nowego zamówienia (PASS)
   - Nowa odpowiedź zastępuje cały stan historia. Poprzednia subskrypcja jest
     anulowana (ts:49). Test oczekuje 1 wiersza z 35,00 zł i bez 'Za mały rozmiar'.

7. Odpowiedź 500 na zapytanie po udanym poprzednim daje brak wierszy, a
   `historia-komunikat` ma dokładnie tekst `Nie udało się pobrać historii zwrotów`.
   - spełnione: TAK
   - kod: src/app/zwrot/historia.component.ts:56
   - test: HistoriaComponent.błąd API: pokazuje komunikat i chowa poprzednią listę (PASS)
   - W gałęzi error historia dostaje null (lista i suma znikają), a blad true.
     Wtedy komunikat ma BLAD_POBRANIA (ts:33-34). Test z 500 po udanym zapytaniu
     sprawdza 0 wierszy i dokładny tekst.

8. Samo wpisanie numeru w `historia-numer` bez kliknięcia przycisku nie wysyła
   żadnego zapytania HTTP.
   - spełnione: TAK
   - kod: src/app/zwrot/historia.component.html:3
   - test: HistoriaComponent.samo wpisanie numeru nie wysyła zapytania: pyta dopiero przycisk (PASS)
   - Zdarzenie (input) tylko ustawia sygnał numer. Zapytanie idzie wyłącznie z
     (click)=pokaz() (html:4). Test po zdarzeniu input sprawdza expectNone.

9. Numer ` ZAM-17 ` (spacje na brzegach) idzie bez przycinania: po zdekodowaniu
   zapytanie ma `numerZamowienia= ZAM-17 `. Pusta lista w odpowiedzi daje komunikat
   `Brak zwrotów dla tego zamówienia`.
   - spełnione: TAK
   - kod: src/app/zwrot/historia.component.ts:50
   - test: HistoriaComponent.numer ze spacjami na brzegach idzie do API dosłownie, bez przycinania (PASS)
   - Do serwisu trafia surowy numer: trim służy tylko do walidacji w ts:46.
     encodeURIComponent koduje spacje jako %20. Test porównuje zdekodowany URL i
     sprawdza komunikat o braku zwrotów.

10. Numer `ZAM+17` daje adres zapytania dokładnie
   `/api/zwroty?numerZamowienia=ZAM%2B17`: plus jest zakodowany i nie staje się
   spacją.
   - spełnione: TAK
   - kod: src/app/zwrot/zwrot.service.ts:14
   - test: HistoriaComponent.numer ze znakiem plus idzie do API dosłownie: plus jest zakodowany i nie zamienia się w spację (PASS)
   - Własny HttpParameterCodec używa encodeURIComponent, więc '+' idzie jako %2B.
     Domyślny HttpUrlEncodingCodec zostawiłby '+'. Kodek jest użyty w service:37.
     Test sprawdza dokładny adres /api/zwroty?numerZamowienia=ZAM%2B17.

11. Strona aplikacji (`AppComponent`) zawiera `app-zwrot` oraz `app-historia`.
   - spełnione: TAK
   - kod: src/app/app.component.ts:9
   - test: HistoriaComponent.ekran aplikacji pokazuje formularz zwrotu i historię zwrotów (PASS)
   - Szablon '<app-zwrot /><app-historia />' i import HistoriaComponent (linia 8).

12. Na stronie aplikacji element `#historia` ma to samo lewe położenie i tę samą
   szerokość (po zaokrągleniu do px) co `app-zwrot form`, oraz tę samą
   `font-family`.
   - spełnione: TAK
   - kod: src/app/zwrot/historia.component.css:2
   - test: HistoriaComponent.ekran aplikacji: historia leży w tej samej kolumnie i ma tę samą czcionkę co formularz (PASS)
   - #historia ma max-width 30rem, margin 3rem auto i font-family system-ui,
     sans-serif, czyli to samo co form w zwrot.component.css:1. Test porównuje
     left, width i fontFamily.

13. Na stronie aplikacji `#historia-numer` ma te same `font-family`, `font-size` i
   `padding` co `#numer`, a `#pokaz-zwroty` ma je takie same jak `#wyslij`.
   - spełnione: TAK
   - kod: src/app/zwrot/historia.component.css:4
   - test: HistoriaComponent.ekran aplikacji: pole numeru i przycisk historii wyglądają jak pole i przycisk formularza (PASS)
   - Reguła 'input, button { font: inherit; padding: 0.6rem; }' jest taka sama jak
     w zwrot.component.css:3. Test porównuje fontFamily, fontSize i padding par
     #historia-numer/#numer oraz #pokaz-zwroty/#wyslij.

## Lista kontrolna: 28 punktów (OK 25, NIE 0, ND 3)

### Biznes

- [OK] zgodnosc-z-wymaganiem
  docs/api.md:56-62 (ekran historii) zgadza się z historia.component.ts:25-59 i
  html:1-16. Testy plusa i wyglądu są w historia.component.spec.ts:134-174 i
  przechodzą (testy.xml:11,13,19).
- [OK] kryteria-akceptacji
  13/13 kryteriów ma realizację w kodzie (sekcja kryteria).
  reports/junit/testy.xml: tests=18, failures=0, errors=0.
- [OK] kompletnosc-funkcji
  Wszystkie ścieżki z docs/api.md:58 są w kodzie: tylko przycisk (html:4), pusty
  lub za długi numer (ts:46), dosłowny numer (ts:50), brak zwrotów (ts:37), błąd
  API (ts:55-57), tylko ostatnia odpowiedź (ts:49-53).
- [OK] brak-nieuzgodnionych-zalozen
  Decyzje spoza wymagania (h2 'Historia zwrotów', etykieta 'Suma:', znikanie sumy
  po błędzie, brak maxlength) analityk jawnie zapisał w założeniach i żadna nie
  przeczy docs/api.md:56-60. Założenie o separatorze tysięcy jest nieścisłe (patrz
  uwaga), ale nie wpływa na kryteria.

### Architektura

- [OK] zgodnosc-z-architektura
  Komponent standalone na signals (ts:12-38). HTTP woła tylko ZwrotService
  (ts:18,50), zgodnie z CLAUDE.md 'komponenty nie wołają HTTP bezpośrednio'.
  Interfejsy są w zwrot.model.ts:7-17 pod nazwami z docs/api.md:3,21,29. Style są
  w osobnym pliku historia.component.css (docs:60).
- [OK] granice-odpowiedzialnosci
  Kodowanie i GET są w zwrot.service.ts:8-38, model w zwrot.model.ts:7-17, widok i
  formatowanie w src/app/zwrot/historia.component.*, a osadzenie w
  app.component.ts:9.
- [OK] kontrakty-api
  zglos() bez zmian (zwrot.service.ts:32-34). Dodane są tylko historia()
  (service:36-38) i nowe interfejsy (model:7-17) zgodne z docs/api.md:23-35.
  ZgloszenieZwrotu bez zmian (model:1-5).
- [OK] brak-zbednych-abstrakcji
  DoslownyKodekParametrow (service:8-26) jest potrzebny do kryterium 10, bo
  domyślny HttpUrlEncodingCodec nie koduje '+'. Klasa nie jest eksportowana, a
  instancja jest jedna (service:26). Nie ma nowych warstw ani konfiguracji.

### Kod

- [OK] czytelnosc
  Teksty i limity są w stałych BRAK_ZWROTOW i BLAD_POBRANIA (ts:9-10) oraz
  MAKS_DLUGOSC_NUMERU (ts:46). Format jest w stałej FORMAT_KWOTY (ts:7). Nie ma
  martwego kodu, a metody decode* wymaga interfejs HttpParameterCodec. ESLint:
  PASS.
- [OK] wyjatki-i-transakcje
  Błąd HTTP ustawia spójny stan: historia null i blad true (ts:55-57). Sukces
  zeruje blad (ts:52). Frontend nie ma transakcji.
- [OK] wspolbieznosc-i-brzegi
  Próg 30/31 jest w ts:46 i w teście kryterium 5. Suma 0 daje '0,00 zł' (ts:30), a
  niepusty tekst przechodzi przez @if w html:10. Pusta lista jest w ts:37. Wyścig
  odpowiedzi rozwiązuje unsubscribe poprzedniej subskrypcji (ts:49), a sprzątanie
  DestroyRef jest w ts:41.
- [OK] brak-zbednych-zmian
  Diff ma 6 plików i każdy jest potrzebny do zadania. Bramka zakres: PASS,
  zmienione 6, dozwolone z analizy 6. Plików *.spec.ts ani konfiguracji nie
  ruszano.

### Security

- [ND] autoryzacja
  Frontend bez mechanizmów uwierzytelniania. Zmiana nie dodaje interceptorów ani
  nie zmienia app.config.ts, a autoryzacja należy do zwroty-backend.
- [ND] izolacja-tenantow
  Projekt nie ma pojęcia tenanta. Widok pokazuje wyłącznie odpowiedź na jedno
  zapytanie i nie trzyma danych między użytkownikami.
- [OK] walidacja-wejscia
  Numer jest sprawdzany przed wysłaniem (ts:46) i kodowany w pełni (service:14).
  Powód z API jest wstawiany interpolacją Angulara, która escapuje HTML (html:7),
  więc nie ma innerHTML.
- [OK] sekrety
  Bramka sekrety: PASS, 6 plików, 0 trafień. W diffie nie ma kluczy ani adresów z
  danymi dostępowymi.

### Testy

- [OK] testy-jednostkowe
  Każde z 13 kryteriów ma test HistoriaComponent w reports/junit/testy.xml:11-23 i
  wszystkie przechodzą (failures=0, errors=0).
- [OK] testy-integracyjne
  Testy 11-13 renderują AppComponent z ZwrotComponent i HistoriaComponent
  (spec:144-174, testy.xml:11,18,19). Testy 1-10 przechodzą przez komponent,
  ZwrotService i HttpClient z HttpTestingController.
- [OK] testy-regresyjne
  Przechodzą: AppComponent 'pokazuje formularz zwrotu' (testy.xml:6) i 4 testy
  ZwrotComponent (testy.xml:7-10). Pliki app.component.spec.ts i
  zwrot.component.spec.ts nie są w diffie.
- [OK] wiarygodnosc-asercji
  Asercje używają literałów z wymagania: dokładny URL ZAM%2B17 (spec:137), suma
  500 przy pozycji 20 (spec:60-61), dokładne komunikaty przez toBe (spec:78,112).
  Słabszy jest tylko test kryterium 8 (patrz uwaga).

### Integracja

- [OK] frontend-backend
  Adres i parametr są zgodne z docs/api.md:17, a pola HistoriaZwrotow i
  PozycjaHistorii z docs/api.md:23-35 (model:7-17). Gotowości zwroty-backend nie
  da się sprawdzić z tego repozytorium (docs:54).
- [OK] kompatybilnosc-api
  POST /api/zwroty przez zglos() bez zmian (service:32-34). Zmiany w modelu to
  wyłącznie nowe interfejsy (model:7-17).
- [ND] migracje
  Frontend nie ma danych trwałych, a docs/api.md:52 mówi 'Schemat bazy się nie
  zmienia'.
- [OK] pipeline-sha
  Bramki jakości: 'wersja kodu 9628aa067cf4a7a2', czyli ten sam hash drzewa co w
  teczce. Niezależne review było na tej samej wersji. Rejestr dowodów podaje inny
  identyfikator drzewa kodu 77ab41f8eb19 (patrz uwaga).

### Dostarczenie

- [OK] dokumentacja
  docs/api.md:56-62 już opisuje ekran historii zgodnie z kodem: identyfikatory,
  komunikaty i wygląd. CLAUDE.md wskazuje docs/api.md. Nie trzeba nowych
  dokumentów.
- [OK] git-diff
  ZMIENIONE PLIKI (6) to te same pliki co zmienione_pliki developera i pliki z
  analizy. Bramka zakres: PASS 6/6.
- [OK] definition-of-done
  Self-review: analityk 4/4, developer 4/4, tester 3/3. Bramki: 5 × PASS. Testy:
  18/0/0 (D-0028). Niezależne review: OK.
- [OK] gotowosc-mr
  Diff jest mały i ograniczony do zadania, kod zgadza się z docs/api.md, a testy
  są zielone. Zmiana jest jeszcze niezacommitowana (HEAD ffb17fc), zgodnie z
  workflow, w którym commit następuje po zatwierdzeniu.

## Ustalenia blokujące

brak

## Uwagi, które nie blokują

1. src/app/zwrot/historia.component.spec.ts:121 Test kryterium 8 sprawdza tylko
   synchroniczny brak zapytania (bez fakeAsync i tick). Implementacja z debounce,
   która wysyła zapytanie po wpisaniu, też by go przeszła. Obecny kod jest poprawny
   (html:3 tylko ustawia sygnał), więc to jedynie słabość testu.
2. src/app/zwrot/historia.component.ts:7 Założenie analityka, że kwoty powyżej
   999,99 mają separator tysięcy ('1 234,50 zł'), jest nieścisłe. pl-PL w CLDR ma
   minimumGroupingDigits 2, więc wychodzi '1234,50 zł', a dopiero od 10 000 pojawia
   się separator (spacja twarda U+00A0). Nie dotyczy kryteriów i nie ma na to
   testu.
3. reports/junit/testy.xml:2 Rejestr dowodów (D-0020, D-0028) podaje drzewo kodu
   77ab41f8eb19, a bramki i teczka wersję 9628aa067cf4a7a2. To prawdopodobnie różne
   schematy hasha (12 i 16 znaków). Program przypisał D-0028 bramce testów dla
   9628aa067cf4a7a2, a raporty ról mówią o braku edycji po D-0020. Narzędziami
   tylko do odczytu nie da się tego zestawić wprost.
4. docs/api.md:54 Wymaganie jest odebrane dopiero wtedy, gdy gotowe są obie połowy.
   Stanu GET /api/zwroty w zwroty-backend nie da się sprawdzić z tego repozytorium,
   więc zatwierdzenie dotyczy tylko połowy frontendowej.

## Podsumowanie audytora

Wszystkie 13 kryteriów jest spełnionych w kodzie i każde ma przechodzący test w
reports/junit/testy.xml (18/0/0, wcześniejsze testy AppComponent i ZwrotComponent
też przechodzą), a widok trzyma się kontraktu docs/api.md i zasad CLAUDE.md. Żadna z
czterech uwag nie blokuje: słaby test kryterium 8, nieścisłe założenie o separatorze
tysięcy, inny identyfikator drzewa w rejestrze dowodów i niesprawdzalny stąd stan
backendu.
