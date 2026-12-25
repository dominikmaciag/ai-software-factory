# Master review: MAG-9

- werdykt: **ZATWIERDZONE**
- treść audytu: ZATWIERDZONE
- wersja kodu: `5ee39f4454c0aa22` (HEAD 151d625, zmienione pliki: 1)
- model: opus -> claude-opus-5-5
- wysiłek: wymagany xhigh, zmierzony xhigh
- sesja: 138 s, 17 tur, 0.61 USD (szacunek po stronie klienta)
- narzędzia: Read, Grep, Glob (tylko odczyt), odmowy strażnika: 0

## Kryteria: wymaganie -> kod -> test

1. przyjmij("A1",4), ustawMinimum("A1",5), braki() -> ["A1"] (stan 4 < minimum 5).
   Test: towarPonizejSwojegoMinimumJestBrakiem
   - spełnione: TAK
   - kod: src/main/java/pl/asf/magazyn/StanMagazynowyService.java:65
   - test: StanMinimalnyTest.towarPonizejSwojegoMinimumJestBrakiem (PASS)
   - Filtr stan(sku) < minimum: dla A1 4 < 5 jest true, więc braki() zwraca [A1].
     Raport TEST-pl.asf.magazyn.StanMinimalnyTest.xml:65 pokazuje, że test
     przeszedł.

2. przyjmij("B2",5), ustawMinimum("B2",5), braki() -> pusta lista (stan równy
   minimum nie jest brakiem, porównanie ścisłe stan < minimum). Test:
   towarOStanieRownymMinimumNieJestBrakiem
   - spełnione: TAK
   - kod: src/main/java/pl/asf/magazyn/StanMagazynowyService.java:65
   - test: StanMinimalnyTest.towarOStanieRownymMinimumNieJestBrakiem (PASS)
   - Porównanie jest ścisłe (<), więc 5 < 5 daje false i lista jest pusta. Test
     odróżnia < od <=. Przeszedł (xml:62).

3. przyjmij C3=1, A1=2, B2=3, potem ustawMinimum 20 dla C3, A1, B2 (w tej
   kolejności), braki() -> ["A1","B2","C3"] (sortowanie alfabetyczne, niezależne od
   kolejności przyjęcia i ustawienia minimum). Test: brakiSaAlfabetyczne
   - spełnione: TAK
   - kod: src/main/java/pl/asf/magazyn/StanMagazynowyService.java:67
   - test: StanMinimalnyTest.brakiSaAlfabetyczne (PASS)
   - sorted() według porządku naturalnego String. Hashe A1, B2 i C3 (2064, 2096,
     2128) trafiają do tego samego kubełka HashMap w kolejności wstawienia C3, A1,
     B2, więc bez sorted() test by nie przeszedł. Przeszedł (xml:64).

4. ustawMinimum("D4",-1) -> IllegalArgumentException; potem przyjmij("D4",1),
   ustawMinimum("D4",0), braki() -> pusta lista (minimum 0 dozwolone, towar nigdy
   nie jest brakiem). Test: minimumUjemneJestOdrzucaneAZeroDozwolone
   - spełnione: TAK
   - kod: src/main/java/pl/asf/magazyn/StanMagazynowyService.java:57
   - test: StanMinimalnyTest.minimumUjemneJestOdrzucaneAZeroDozwolone (PASS)
   - minimum < 0 rzuca IllegalArgumentException przed minima.put (linie 57-60).
     Minimum 0 jest przyjmowane, a 1 < 0 daje false, więc lista jest pusta.
     Przeszedł (xml:61).

5. przyjmij("E5",2), ustawMinimum("E5",6), braki() -> ["E5"]; po przyjmij("E5",4)
   (stan 6) braki() -> pusta lista. Test: poPrzyjeciuTowaruDoMinimumBrakZnika
   - spełnione: TAK
   - kod: src/main/java/pl/asf/magazyn/StanMagazynowyService.java:65
   - test: StanMinimalnyTest.poPrzyjeciuTowaruDoMinimumBrakZnika (PASS)
   - braki() liczy stan na bieżąco przez stan() (linia 53), bez żadnego cache.
     Najpierw 2 < 6 daje [E5], po przyjęciu stan wynosi 6 i 6 < 6 daje false, więc
     lista jest pusta. Przeszedł (xml:63).

## Lista kontrolna: 28 punktów (OK 23, NIE 0, ND 5)

### Biznes

- [OK] zgodnosc-z-wymaganiem
  StanMagazynowyService.java:56-69: są ustawMinimum(String,int) i braki() w
  StanMagazynowyService. doZamowienia() (71-77) bez zmian, zgodnie z
  docs/stan-minimalny.md:3.
- [OK] kryteria-akceptacji
  Kryteria 1-5 realizują linie 57, 65 i 67.
  TEST-pl.asf.magazyn.StanMinimalnyTest.xml:2: tests=5, failures=0, errors=0.
- [OK] kompletnosc-funkcji
  Punkty ustalone w docs/stan-minimalny.md:7-11: pkt 1 nadpisanie -> put :60, pkt
  2 -> :65, pkt 3 -> :67, pkt 4 -> :57, pkt 5 -> :65. Punkt 'Do decyzji' (:17)
  jest świadomie poza zakresem.
- [OK] brak-nieuzgodnionych-zalozen
  braki() stosuje dosłownie regułę z docs:8 i dotychczasowy kontrakt stan()=0 dla
  nieznanego SKU (:53). Nie ma dodatkowego wyjątku. Skutek dla towaru nigdy
  nieprzyjętego opisano w uwagach, bo to faktyczne rozstrzygnięcie otwartego
  punktu.

### Architektura

- [OK] zgodnosc-z-architektura
  Bramka architektura PASS, ArchitekturaTest.txt: 2/0/0. Testy i pom.xml
  niezmienione (bramka zakres: 1 plik), zgodnie z CLAUDE.md.
- [OK] granice-odpowiedzialnosci
  Nowy kod jest w pl.asf.magazyn.StanMagazynowyService, czyli w klasie wskazanej
  przez wymaganie. src/main zawiera tylko tę klasę i MagazynApplication.
- [OK] kontrakty-api
  Diff tylko dodaje pole :15 i metody :56-69. Sygnatury przyjmij, wydaj, rezerwuj,
  zwolnij, stan i doZamowienia bez zmian.
- [OK] brak-zbednych-abstrakcji
  Jedna mapa i dwie metody. Bez nowych interfejsów, klas i konfiguracji (diff).

### Kod

- [OK] czytelnosc
  Nazwy minima, ustawMinimum i braki są spójne z domeną. Granica 0 w :57 to
  semantyka 'ujemne', a nie magiczna liczba. Brak martwego kodu.
- [OK] wyjatki-i-transakcje
  :57-60: walidacja jest przed put, więc po wyjątku mapa minima pozostaje bez
  zmian. IllegalArgumentException ma komunikat z wartością.
- [OK] wspolbieznosc-i-brzegi
  Stan równy minimum nie jest brakiem (:65, kryt. 2). Minimum 0 nigdy nie daje
  braku, bo stan >= 0 (kryt. 4). Bez minimów pusta lista. Brak synchronizacji
  HashMap opisano w uwagach; to wzorzec istniejący wcześniej (:14).
- [OK] brak-zbednych-zmian
  Diff: +1 pole, +2 metody w jednym pliku. Brak refaktoryzacji i zmian
  formatowania.

### Security

- [ND] autoryzacja
  Brak warstwy web i security: src/main ma tylko MagazynApplication i serwis.
  Zmiana nie dotyka uwierzytelniania.
- [ND] izolacja-tenantow
  Projekt nie ma pojęcia klienta ani tenanta. Dane są w pamięci jednego serwisu.
- [OK] walidacja-wejscia
  :57 odrzuca minimum < 0 przed zapisem. Brak walidacji sku (null) jest spójny z
  istniejącymi metodami i opisany w uwagach.
- [OK] sekrety
  Bramka sekrety PASS: 1 plik, 0 trafień. Diff zawiera tylko logikę domenową.

### Testy

- [OK] testy-jednostkowe
  Każde z 5 kryteriów ma test w StanMinimalnyTest, wszystkie PASS (xml:61-65).
- [ND] testy-integracyjne
  Zmiana jest wewnątrz jednej klasy serwisu. Nie ma połączeń między modułami,
  kontrolera ani persystencji.
- [OK] testy-regresyjne
  StanMagazynowyServiceTest.txt: 8/0/0, DoZamowieniaTest.txt: 5/0/0,
  ArchitekturaTest.txt: 2/0/0, łącznie 20 = bramka testy. Pliki testów są poza
  diffem.
- [OK] wiarygodnosc-asercji
  Testy napisał człowiek (StanMinimalnyTest.java:8). containsExactly sprawdza
  dokładną kolejność, a dane w kryt. 3 wymuszają sortowanie. Drobna luka w kryt. 4
  opisana w uwagach.

### Integracja

- [ND] frontend-backend
  Brak frontendu i innych serwisów. W src/main nie ma warstwy web.
- [OK] kompatybilnosc-api
  Zmiana tylko dodaje metody. doZamowienia() bez zmian, DoZamowieniaTest 5/0/0.
- [ND] migracje
  Dane w pamięci (HashMap :14-15). Brak bazy i schematu.
- [OK] pipeline-sha
  Bramki i niezależne review oznaczone wersją 5ee39f4454c0aa22, czyli wersją z
  teczki. target/classes/StanMagazynowyService.class jest nowszy od źródła
  (kolejność mtime w Glob). Inny identyfikator w rejestrze opisany w uwagach.

### Dostarczenie

- [OK] dokumentacja
  docs/stan-minimalny.md:7-11 opisuje zachowanie zgodne z kodem i jest wpisany w
  CLAUDE.md:21. Fałszywe zdanie w :13 jest wcześniejsze niż zmiana i opisane w
  uwagach.
- [OK] git-diff
  Bramka zakres: zmieniony 1 plik, w zakresie analizy (3 dozwolone). Zgadza się z
  zmienione_pliki developera i z git status testera.
- [OK] definition-of-done
  Są raporty analizy, implementacji i testów z self_review, 6 bramek PASS, rejestr
  D-0002…D-0011 oraz niezależne review OK.
- [OK] gotowosc-mr
  Diff ma 16 linii i jest czytelny. Opis MR musi jednak wprost podać, jak kod
  zachowuje się w otwartym punkcie 'Do decyzji' (uwaga do :65).

## Ustalenia blokujące

brak

## Uwagi, które nie blokują

1. src/main/java/pl/asf/magazyn/StanMagazynowyService.java:65 Otwarty punkt z
   docs/stan-minimalny.md:17 został w praktyce rozstrzygnięty bez decyzji
   kierownika. Towar z minimum > 0, nigdy nieprzyjęty, trafia do braki(), bo stan()
   zwraca 0. Siostrzana doZamowienia() (:72) iteruje tylko po stany i takiego
   towaru nie pokazuje, więc obie listy traktują ten sam przypadek inaczej. Nie ma
   na to testu. Trzeba to wprost napisać w MR i potwierdzić z człowiekiem; po
   decyzji może się zmienić linia 64-65.
2. docs/stan-minimalny.md:13 Zdanie 'Każdy punkt ma test w StanMinimalnyTest' jest
   nieprawdziwe. Punkt 1 (:7, nadpisanie minimum) nie ma testu. Dokument napisał
   człowiek i zmiana go nie obejmuje, ale warto go poprawić.
3. src/main/java/pl/asf/magazyn/StanMagazynowyService.java:60 Nadpisywanie minimum
   (put) działa, ale żaden test go nie sprawdza. Regresja, np. putIfAbsent,
   przeszłaby wszystkie bramki. Nie należy do 5 kryteriów.
4. src/test/java/pl/asf/magazyn/StanMinimalnyTest.java:40 Test kryterium 4 nie
   sprawdza, że odrzucone -1 nie zostało zapisane, bo i tak nadpisuje je 0. Nie
   sprawdza też minimum 0 przy stanie 0 (np. po wydaniu wszystkiego). Kod jest
   poprawny (walidacja przed put, :57-60), ale test słabo to dowodzi.
5. src/main/java/pl/asf/magazyn/StanMagazynowyService.java:15 Nowa mapa minima to
   zwykła HashMap w singletonie @Service, bez synchronizacji. Ten sam wzorzec co
   istniejąca mapa stany (:14), a wymaganie nie mówi o współbieżności.
6. src/main/java/pl/asf/magazyn/StanMagazynowyService.java:56 sku nie jest
   walidowane. ustawMinimum(null, x) zapisze klucz null, a przy co najmniej 2
   brakach sorted() (:67) rzuci NPE. To spójne z istniejącymi przyjmij i wydaj,
   poza zakresem MAG-9.
7. target/surefire-reports/TEST-pl.asf.magazyn.StanMinimalnyTest.xml:18 Rejestr
   dowodów podaje 'drzewo kodu a4a370202039', a teczka, bramki i review
   5ee39f4454c0aa22. Z dostępnych plików nie da się potwierdzić, że chodzi o tę
   samą wersję. Bramki, które mają znaczenie, są oznaczone właściwą wersją, a
   raport surefire jest nowszy od źródła.

## Podsumowanie audytora

Kod spełnia wszystkie 5 kryteriów i każde sprawdza przechodzący test z
StanMinimalnyTest (20/0/0, bramki PASS na wersji 5ee39f4454c0aa22); zmiana jest
minimalna i mieści się w zakresie. Najważniejsza uwaga, której nie zgłosiło ślepe
review: braki() w praktyce rozstrzyga otwarty punkt (towar nigdy nieprzyjęty z
minimum > 0 jest brakiem, inaczej niż w doZamowienia()), a nadpisanie minimum nie ma
testu wbrew twierdzeniu z docs:13 — trzeba to opisać w MR, ale nie blokuje.
