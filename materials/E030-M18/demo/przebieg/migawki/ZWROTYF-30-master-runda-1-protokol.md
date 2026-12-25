# Master review: ZWROTYF-30

- werdykt: **POPRAWKI**
- powód: 2 ustalenia blokujace: kryterium 12 bez testu; punkt testy-jednostkowe
- treść audytu: POPRAWKI
- wersja kodu: `2706de911b5fb856` (HEAD 394a3d3, zmienione pliki: 6)
- model: opus -> claude-opus-5-5
- wysiłek: wymagany xhigh, zmierzony xhigh
- sesja: 172 s, 21 tur, 0.75 USD (szacunek po stronie klienta)
- narzędzia: Read, Grep, Glob (tylko odczyt), odmowy strażnika: 0

## Kryteria: wymaganie -> kod -> test

1. Wpisanie numeru zamówienia i kliknięcie przycisku „pokaż zwroty” wysyła jedno
   zapytanie GET /api/zwroty?numerZamowienia=<numer>. Lista ma po jednym wierszu na
   każdy zwrot z odpowiedzi, w kolejności z odpowiedzi, a każdy wiersz zawiera
   kwotę i powód.
   - spełnione: TAK
   - kod: src/app/zwrot/historia.component.ts:50
   - test: HistoriaComponent.kryterium 1: pyta API o zwroty wpisanego zamówienia i pokazuje kwotę oraz powód każdego w kolejności z odpowiedzi (PASS)
   - pokaz() woła ZwrotService.historia(), a ten (zwrot.service.ts:37) wysyła GET
     /api/zwroty z parametrem numerZamowienia. Wiersze są w kolejności odpowiedzi
     (historia.component.ts:26, html:6-7). Test przez expectOne sprawdza dokładnie
     jedno zapytanie z urlWithParams, 2 wiersze, kolejność, kwotę i powód.

2. Odpowiedź z kwotami 149,99 i 20 pokazuje wiersze `149,99 zł` i `20,00 zł`: dwa
   miejsca po przecinku, przecinek dziesiętny, waluta „zł”. Kwota 0,5 jest pokazana
   jako `0,50 zł`.
   - spełnione: TAK
   - kod: src/app/zwrot/historia.component.ts:62
   - test: HistoriaComponent.kryterium 3: pokazuje kwoty z dwoma miejscami po przecinku i walutą (PASS)
   - Intl.NumberFormat('pl-PL') z dokładnie 2 miejscami (:7) i dopiskiem ' zł'
     (:63). Test sprawdza 20,00 zł i 0,50 zł, a 149,99 zł sprawdza test 'kryterium
     1'. W spec to test o numerze 3, nie 2.

3. Element sumy pokazuje wartość pola `suma` z odpowiedzi w zapisie `169,99 zł`.
   Ekran sam nie sumuje kwot z listy; dla listy 20 zł i `suma: 500` pokazuje
   `500,00 zł`.
   - spełnione: TAK
   - kod: src/app/zwrot/historia.component.ts:30
   - test: HistoriaComponent.kryterium 2: pokazuje sumę z odpowiedzi i sam jej nie liczy (PASS)
   - computed suma formatuje pole historia.suma i niczego nie sumuje, wynik trafia
     do #historia-suma (html:11). Test sprawdza 169,99 zł oraz 500,00 zł przy
     liście 20 zł.

4. Odpowiedź z pustą listą zwrotów i `suma: 0` daje brak wierszy, komunikat
   dokładnie `Brak zwrotów dla tego zamówienia` i sumę `0,00 zł`.
   - spełnione: TAK
   - kod: src/app/zwrot/historia.component.ts:37
   - test: HistoriaComponent.kryterium 4: pokazuje komunikat i zero, gdy zamówienie nie ma zwrotów (PASS)
   - Przy pustej liście komunikat to BRAK_ZWROTOW (:9). Suma '0,00 zł' jest
     prawdziwym tekstem, więc element sumy się pokazuje (html:10-11). Test sprawdza
     0 wierszy, komunikat przez toBe i 0,00 zł.

5. Samo wpisanie numeru w pole, bez kliknięcia przycisku, nie wysyła żadnego
   zapytania.
   - spełnione: TAK
   - kod: src/app/zwrot/historia.component.html:3
   - test: HistoriaComponent.samo wpisanie numeru nie wysyła zapytania: pyta dopiero przycisk (PASS)
   - Zdarzenie (input) tylko ustawia signal numer. Zapytanie wysyła wyłącznie
     pokaz() z (click) przycisku (html:4). Test: expectNone oraz verify().

6. Kliknięcie przycisku przy numerze pustym, złożonym z samych spacji albo dłuższym
   niż 30 znaków nie wysyła zapytania. Numer o dokładnie 30 znakach wysyła
   zapytanie.
   - spełnione: TAK
   - kod: src/app/zwrot/historia.component.ts:46
   - test: HistoriaComponent.kryterium 5: nie wysyła zapytania bez numeru ani z numerem dłuższym niż 30 znaków (PASS)
   - Warunek trim()==='' lub length > MAKS_DLUGOSC_NUMERU (30) przerywa pokaz().
     Test sprawdza '', ' ' i 31 znaków (brak zapytania) oraz 30 znaków (dokładnie
     jedno zapytanie). W spec to test o numerze 5.

7. Numer ze spacjami na brzegach (` ZAM-17 `) idzie do API dosłownie, bez
   przycinania. Odpowiedź z pustą listą pokazuje komunikat `Brak zwrotów dla tego
   zamówienia`.
   - spełnione: TAK
   - kod: src/app/zwrot/historia.component.ts:50
   - test: HistoriaComponent.numer ze spacjami na brzegach idzie do API dosłownie, bez przycinania (PASS)
   - trim() służy tylko do walidacji (:46), do serwisu idzie surowy numer, a kodek
     koduje go encodeURIComponent (zwrot.service.ts:13-14,37). Test dekoduje
     urlWithParams, porównuje z ' ZAM-17 ' i sprawdza komunikat przez toBe.

8. Po drugim zapytaniu o inny numer lista zawiera tylko zwroty z ostatniej
   odpowiedzi: wiersze poprzedniego zamówienia znikają, a suma pochodzi z ostatniej
   odpowiedzi.
   - spełnione: TAK
   - kod: src/app/zwrot/historia.component.ts:53
   - test: HistoriaComponent.kryterium 6: po zmianie numeru pokazuje tylko zwroty nowego zamówienia (PASS)
   - historia.set() zastępuje cały stan, a poprzednia subskrypcja jest anulowana
     (:49). Test sprawdza tylko wiersze. Sumę z ostatniej odpowiedzi sprawdza
     pośrednio test 'kryterium 2' (druga odpowiedź, 500,00 zł).

9. Odpowiedź API z błędem (np. 500) po wcześniej załadowanej liście daje brak
   wierszy i komunikat dokładnie `Nie udało się pobrać historii zwrotów`.
   - spełnione: TAK
   - kod: src/app/zwrot/historia.component.ts:56
   - test: HistoriaComponent.błąd API: pokazuje komunikat i chowa poprzednią listę (PASS)
   - Przy błędzie historia zmienia się na null (lista i suma znikają), a blad na
     true, więc komunikat to BLAD_POBRANIA (:33-35). Test: błąd 500 po załadowanej
     liście daje 0 wierszy i komunikat sprawdzony przez toBe.

10. Widok historii jest na stronie aplikacji pod formularzem zwrotu, a formularz
   zwrotu nadal jest na stronie.
   - spełnione: TAK
   - kod: src/app/app.component.ts:9
   - test: HistoriaComponent.ekran aplikacji pokazuje formularz zwrotu i historię zwrotów (PASS)
   - Szablon '<app-zwrot /><app-historia />' stawia historię po formularzu. Test
     sprawdza tylko obecność obu elementów. Położenia 'pod formularzem' nie
     sprawdza żaden test, ani ten, ani test geometrii.

11. Główny element widoku historii ma lewą krawędź i szerokość równe formularzowi
   zwrotu (po zaokrągleniu do piksela) oraz ten sam `font-family`.
   - spełnione: TAK
   - kod: src/app/zwrot/historia.component.css:2
   - test: HistoriaComponent.ekran aplikacji: historia leży w tej samej kolumnie i ma tę samą czcionkę co formularz (PASS)
   - #historia ma max-width 30rem, margin 3rem auto i font-family system-ui,
     sans-serif, tak samo jak form w zwrot.component.css:1, a :host ma display:
     block. Test porównuje zaokrąglone left i width oraz fontFamily.

12. Pole numeru i przycisk wyglądają jak w formularzu zwrotu (ta sama czcionka i
   wcięcia). Kryterium bez testu.
   - spełnione: TAK
   - kod: src/app/zwrot/historia.component.css:4
   - test: BRAK
   - Reguły 'input, button { font: inherit; padding: 0.6rem; }' i 'label { display:
     grid; gap: 0.3rem; }' są takie same jak w zwrot.component.css:2-3. Żaden test
     tego nie sprawdza, ocena wyłącznie z kodu (kryterium jawnie bez testu).

## Lista kontrolna: 28 punktów (OK 24, NIE 1, ND 3)

### Biznes

- [OK] zgodnosc-z-wymaganiem
  historia.component.ts:44-63 i html:1-16 realizują rozdział 'Ekran historii' z
  docs/api.md:58-60. Identyfikatory historia, historia-numer, pokaz-zwroty,
  historia-lista/.zwrot, historia-suma i historia-komunikat są zgodne z
  docs/api.md:60.
- [OK] kryteria-akceptacji
  Kryteria 1-12 są spełnione w kodzie (sekcja kryteria). Bramka testy -> 16/0/0
  PASS, raport reports/junit/testy.xml:2.
- [OK] kompletnosc-funkcji
  Są wszystkie ścieżki z docs/api.md:58: przycisk (html:4), walidacja (ts:46),
  numer dosłownie (ts:50), pusta lista (ts:37), błąd i schowanie listy (ts:55-58),
  nowe zapytanie zastępuje stan (ts:49-53).
- [OK] brak-nieuzgodnionych-zalozen
  Założenia (brak komunikatu przy błędzie klienta, brak sumy przed pierwszym
  zapytaniem, format Intl pl-PL) są jawnie wypisane w raporcie analizy. Kodek z
  encodeURIComponent wynika z 'numer idzie do API dosłownie' (docs/api.md:19,58).

### Architektura

- [OK] zgodnosc-z-architektura
  Komponent standalone ze stanem w signals (historia.component.ts:21-38) i bez
  bezpośredniego HTTP, bo HTTP jest w zwrot.service.ts:36-38. Nowe interfejsy
  odwzorowują istniejący kontrakt docs/api.md:21-35 (zwrot.model.ts:7-17). Diff
  nie rusza package.json ani konfiguracji.
- [OK] granice-odpowiedzialnosci
  Widok w src/app/zwrot/historia.component.*, HTTP w zwrot.service.ts, model w
  zwrot.model.ts, wpięcie w app.component.ts:9. Podział zgodny z CLAUDE.md 'Układ
  kodu'.
- [OK] kontrakty-api
  zwrot.service.ts:32-34 (zglos) bez zmian. Doszła tylko metoda historia() i
  interfejsy o nazwach i polach z docs/api.md:3,23-35.
- [OK] brak-zbednych-abstrakcji
  Jedyna nowa klasa pomocnicza, DoslownyKodekParametrow (zwrot.service.ts:8-24),
  to minimalna implementacja HttpParameterCodec. Jest potrzebna, bo domyślny kodek
  Angulara zostawia '+' bez kodowania (poprawka P1). Nie dodano warstw ani
  konfiguracji.

### Kod

- [OK] czytelnosc
  Stałe BRAK_ZWROTOW i BLAD_POBRANIA (historia.component.ts:9-10),
  MAKS_DLUGOSC_NUMERU zamiast liczby 30 (:46), FORMAT_KWOTY (:7). Brak martwego
  kodu. Bramka styl -> PASS exit 0.
- [OK] wyjatki-i-transakcje
  Błąd HTTP daje spójny stan: historia null i blad true
  (historia.component.ts:55-58), a sukces zeruje blad (:52). Przy zniszczeniu
  komponentu subskrypcja jest anulowana (:41).
- [OK] wspolbieznosc-i-brzegi
  Próg 30 znaków włącznie (ts:46, test 'kryterium 5'), pusta lista i suma 0 (test
  'kryterium 4'), kwota 0,5 (test 'kryterium 3'). Wyścig zapytań: poprzednia
  subskrypcja jest anulowana przed nowym zapytaniem (ts:49).
- [OK] brak-zbednych-zmian
  Diff obejmuje 6 plików, wszystkie potrzebne do widoku. Bramka zakres -> PASS,
  zmienione 6, dozwolone z analizy 6.

### Security

- [ND] autoryzacja
  Projekt nie ma uwierzytelniania (app.config.ts:5, sam provideHttpClient bez
  interceptorów), a zmiana dodaje tylko odczytowy widok frontendu.
- [ND] izolacja-tenantow
  Produkt nie ma tenantów. Frontend pokazuje wyłącznie odpowiedź API dla jednego
  numeru zamówienia, a filtrowanie danych to odpowiedzialność backendu.
- [OK] walidacja-wejscia
  historia.component.ts:46 odrzuca numer pusty, złożony z samych spacji albo
  dłuższy niż 30 znaków przed wywołaniem serwisu. Wartość idzie w URL zakodowana
  encodeURIComponent (zwrot.service.ts:14).
- [OK] sekrety
  Bramka sekrety -> PASS, 6 plików, trafień 0. W diffie nie ma kluczy ani tokenów.

### Testy

- [NIE] testy-jednostkowe
  Kryteria 1-11 mają testy PASS w reports/junit/testy.xml:6-16. Kryterium 12
  (historia.component.css:4) nie ma testu, a poprawka P1 (kodowanie '+',
  zwrot.service.ts:8-26) też nie ma testu.
- [OK] testy-integracyjne
  Spec uruchamia komponent z prawdziwym ZwrotService i HttpClient przez
  HttpTestingController (historia.component.spec.ts:35). Testy na AppComponent
  (spec:134-152) sprawdzają wpięcie w stronę i geometrię względem formularza.
- [OK] testy-regresyjne
  testy.xml:17-21: 4 testy ZwrotComponent i 1 test AppComponent przechodzą. W
  diffie nie ma żadnego pliku *.spec.ts, więc żaden test nie został osłabiony.
- [OK] wiarygodnosc-asercji
  Asercje używają wartości z wymagania: '149,99 zł', '0,50 zł', '500,00 zł', a
  komunikaty są sprawdzane przez toBe (spec:48-79,112,131). expectOne i expectNone
  sprawdzają liczbę zapytań. Luki: brak asercji kolejności 'pod' i brak przypadku
  '+' (uwagi).

### Integracja

- [OK] frontend-backend
  zwrot.model.ts:7-17 ma nazwy i pola zgodne z docs/api.md:23-35. GET
  /api/zwroty?numerZamowienia (zwrot.service.ts:37) i walidacja (ts:46) są zgodne
  z regułą 400 backendu (docs/api.md:19,50).
- [OK] kompatybilnosc-api
  POST /api/zwroty i metoda zglos (zwrot.service.ts:32-34) bez zmian. Zmiana tylko
  dodaje nową metodę i nowe interfejsy.
- [ND] migracje
  Repozytorium frontendu nie ma bazy, a docs/api.md:52 mówi, że schemat bazy się
  nie zmienia.
- [OK] pipeline-sha
  Bramki jakości dotyczą wersji kodu 2706de911b5fb856, czyli tej samej co hash
  drzewa w teczce. Testy D-0007 i D-0011 dotyczą tego samego drzewa 3544dd48f5f6,
  więc po poprawce kod się nie zmienił.

### Dostarczenie

- [OK] dokumentacja
  docs/api.md:56-62 opisuje już ekran historii i kod mu nie przeczy. Dokument jest
  wpisany w CLAUDE.md, a zmiana kontraktu nie była potrzebna.
- [OK] git-diff
  6 plików w diffie odpowiada liście 'zmienione_pliki' developera i liście 'pliki'
  analizy. Bramka zakres -> PASS 6/6.
- [OK] definition-of-done
  W teczce są raporty z self-review analizy, implementacji, poprawki i testów, 5
  bramek PASS, rejestr dowodów i niezależne review (3 sesje, OK).
- [OK] gotowosc-mr
  Diff jest mały i spójny z docs/api.md. Do opisu MR trzeba dopisać rozbieżność
  numeracji testów w spec względem kryteriów oraz brak testu dla K12 i P1 (uwagi
  bez blokady).

## Ustalenia blokujące

1. kryterium 12 bez testu: Reguły 'input, button { font: inherit; padding: 0.6rem;
   }' i 'label { display: grid; gap: 0.3rem; }' są takie same jak w
   zwrot.component.css:2-3. Żaden test tego nie sprawdza, ocena wyłącznie z kodu
   (kryterium jawnie bez testu).
2. punkt testy-jednostkowe: Kryteria 1-11 mają testy PASS w
   reports/junit/testy.xml:6-16. Kryterium 12 (historia.component.css:4) nie ma
   testu, a poprawka P1 (kodowanie '+', zwrot.service.ts:8-26) też nie ma testu.

## Uwagi, które nie blokują

1. src/app/zwrot/historia.component.css:4 Kryterium 12 (wygląd pola i przycisku)
   nie ma testu, ocena tylko z kodu. Reguły są takie same jak w
   zwrot.component.css:2-3. Kryterium jest jawnie oznaczone jako 'bez testu', więc
   wada nie blokuje.
2. src/app/zwrot/zwrot.service.ts:37 Poprawka P1 (kodek encodeURIComponent, '+'
   jako %2B) nie ma testu. Test spacji (spec:127) robi decodeURIComponent, więc
   przeszedłby także z domyślnym kodekiem. Usunięcie kodeka nie wywali żadnego
   testu. Spec może uzupełnić człowiek.
3. src/app/zwrot/historia.component.spec.ts:138 Kryterium 10 mówi 'pod
   formularzem', ale test sprawdza tylko obecność app-zwrot i app-historia. Test
   geometrii (spec:149-151) nie porównuje top. Kolejność gwarantuje dziś tylko
   szablon app.component.ts:9.
4. src/app/zwrot/historia.component.spec.ts:54 Numery w nazwach testów spec nie
   zgadzają się z numeracją kryteriów: spec 'kryterium 2' to K3, 'kryterium 3' to
   K2, 'kryterium 5' to K6, 'kryterium 6' to K8. Do wyjaśnienia w MR, bo spec
   zmienia tylko człowiek.
5. src/app/zwrot/historia.component.spec.ts:99 Część K8 'suma pochodzi z ostatniej
   odpowiedzi' nie jest sprawdzana w teście 'kryterium 6'. Pokrywa ją tylko
   pośrednio test 'kryterium 2' (spec:59-61, druga odpowiedź, 500,00 zł).
6. src/app/zwrot/historia.component.ts:7 Intl pl-PL grupuje tysiące spacją
   niełamliwą od 10 000 ('12 345,00 zł'). Suma może przekroczyć 10 000, a format
   tego zakresu nie jest określony ani testowany (założenie z analizy).
7. src/app/zwrot/historia.component.html:11 Element #historia-suma zawiera prefiks
   'Suma: '. Kryteria i testy (toContain) to dopuszczają, ale sonda trasy z
   docs/api.md:60, gdyby porównywała tekst dokładnie, dostanie 'Suma: 169,99 zł'.

## Podsumowanie audytora

Kod spełnia wszystkie 12 kryteriów i jest zgodny z docs/api.md oraz zasadami z
CLAUDE.md, a bramki (16/0/0 PASS) dotyczą ocenianej wersji 2706de911b5fb856. Luki są
tylko w testach i nic nie blokuje: kryterium 12 i poprawka P1 ('+') nie mają testu,
test K10 nie sprawdza położenia 'pod', a numeracja testów w spec różni się od
numeracji kryteriów.
