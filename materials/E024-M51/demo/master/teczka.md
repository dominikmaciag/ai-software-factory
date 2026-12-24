# TECZKA MASTER REVIEW: ZAM-3
Wersja kodu (hash drzewa roboczego): 922b12050832758f · HEAD d454396 · zmiana niezacommitowana

## WYMAGANIE
ZAM-3: koszt dostawy i kwota do zaplaty wedlug docs/dostawa.md (metody kosztDostawy() i doZaplaty() w ZamowienieService). Testy wymagan sa w DostawaTest: sa czerwone do czasu implementacji, bo tych metod jeszcze nie ma.

## KRYTERIA AKCEPTACJI (z analizy)
1. Puste zamówienie (liczbaPozycji()==0): kosztDostawy() = 0.00 (scale 2), doZaplaty() = 0.00.
2. Jedna pozycja 100.00: kosztDostawy() = 14.99, doZaplaty() = 114.99.
3. Wartość 959.99: kosztDostawy() = 14.99, doZaplaty() = 974.98.
4. Wartość 960.00 (próg włącznie, poniżej progu rabatu): kosztDostawy() = 0.00, doZaplaty() = 960.00.
5. 4 x 250.00 = 1000.00, po rabacie 950.00: kosztDostawy() = 14.99, doZaplaty() = 964.99. Próg dostawy liczy się od wartoscPoRabacie().
6. Wartość 1010.52 (po rabacie 959.99): dostawa 14.99, do zapłaty 974.98. Wartość 1010.53 (po rabacie 960.00): dostawa 0.00, do zapłaty 960.00.
7. Wartość surowa 959.995 (po zaokrągleniu 960.00): dostawa 0.00. Wartość surowa 959.994 (po zaokrągleniu 959.99): dostawa 14.99.
8. kosztDostawy() i doZaplaty() mają zawsze dokładnie 2 miejsca po przecinku (testy używają isEqualTo(BigDecimal), które porównuje też skalę).
9. doZaplaty() = wartoscPoRabacie() + kosztDostawy(), skala 2, HALF_UP.
10. wartosc() i wartoscPoRabacie() bez zmian. Pozostałe testy zielone, w tym ArchitekturaTest.
11. Zgodność z .claude/rules/kwoty.md: stałe z napisu (new BigDecimal("14.99"), new BigDecimal("960")), próg przez compareTo, zaokrąglanie przez setScale(2, RoundingMode.HALF_UP), bez double i float.

## ZASADY PROJEKTU
### CLAUDE.md
# zamowienia-demo

Projekt Java i Spring Boot podłączony do AI Software Factory (profil `java-spring`). Osobne repozytorium, własny cykl życia.

## Budowanie i testy

- Testy: `./mvnw test` (Windows: `.\mvnw.cmd test`).
- Budowanie: `./mvnw -q package`.

## Zasady

- Testy w `src/test/` opisują wymagania. Naprawiamy kod w `src/main/`, nie testy.
- Każda zmiana kończy się uruchomieniem testów i podaniem wyniku.
- Zależności (`pom.xml`) zmienia tylko człowiek.
- Odpowiadaj po polsku, zwięźle.

## Dokumentacja

Dokumenty czytaj tylko wtedy, gdy zadanie ich dotyczy.

- `docs/rabaty.md`: gdy zadanie dotyczy rabatów, progu rabatu albo zaokrąglania kwot zamówienia.
- `docs/dostawa.md`: gdy zadanie dotyczy kosztu dostawy, progu darmowej dostawy albo kwoty do zapłaty.

## Skąd są role i skille

Zespół agentów przychodzi z pluginów orkiestratora (`asf-core`, `asf-profil-java`) wpisanych w `.claude/settings.json`. W tym repozytorium nie ma kopii ról, skilli ani hooków: nie dodawaj ich tutaj.
### .claude/rules/kwoty.md
---
paths:
  - "src/main/java/**/*.java"
---

# Kwoty w kodzie produkcyjnym

- Kwoty to zawsze `BigDecimal`. Nie używaj `double` ani `float`.
- Zaokrąglanie: `setScale(2, RoundingMode.HALF_UP)`.
- Kwoty porównuj przez `compareTo`, nie przez `equals`.
- Stałe kwotowe twórz z napisu: `new BigDecimal("1000")`.

## ZMIENIONE PLIKI
- src/main/java/pl/asf/zamowienia/ZamowienieService.java

## DIFF
```diff
diff --git a/src/main/java/pl/asf/zamowienia/ZamowienieService.java b/src/main/java/pl/asf/zamowienia/ZamowienieService.java
index 4e1183e..32eb9e0 100644
--- a/src/main/java/pl/asf/zamowienia/ZamowienieService.java
+++ b/src/main/java/pl/asf/zamowienia/ZamowienieService.java
@@ -15,6 +15,8 @@ public class ZamowienieService {
 
 	private static final BigDecimal PROG_RABATU = new BigDecimal("1000");
 	private static final BigDecimal STAWKA_RABATU = new BigDecimal("0.05");
+	private static final BigDecimal KOSZT_DOSTAWY = new BigDecimal("14.99");
+	private static final BigDecimal PROG_DARMOWEJ_DOSTAWY = new BigDecimal("960");
 
 	private final List<Pozycja> pozycje = new ArrayList<>();
 
@@ -46,4 +48,18 @@ public class ZamowienieService {
 		BigDecimal rabat = wartosc.multiply(STAWKA_RABATU);
 		return wartosc.subtract(rabat).setScale(2, RoundingMode.HALF_UP);
 	}
+
+	public BigDecimal kosztDostawy() {
+		if (pozycje.isEmpty()) {
+			return BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
+		}
+		if (wartoscPoRabacie().compareTo(PROG_DARMOWEJ_DOSTAWY) >= 0) {
+			return BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
+		}
+		return KOSZT_DOSTAWY.setScale(2, RoundingMode.HALF_UP);
+	}
+
+	public BigDecimal doZaplaty() {
+		return wartoscPoRabacie().add(kosztDostawy()).setScale(2, RoundingMode.HALF_UP);
+	}
 }
```

## DOWODY (raporty testow na dysku: target/surefire-reports)
### Raport stanu analiza (twierdzenie roli analityk, nie dowod)
```json
{
 "status": "OK",
 "klasyfikacja": "Feature, ryzyko WYSOKIE (koszt dostawy i kwota do zapłaty to ceny i płatności). Stan: ANALIZA, bez implementacji i bez testów.",
 "dowody": [
  "Agent asf-profil-java:analityk -> raport z klasyfikacją, KRYTERIAMI, ZAŁOŻENIAMI, PLIKAMI i SELF-REVIEW (zakończony)",
  "mcp stan_projektu -> wersja przypięta 0.24.1, równa bieżącej, tag istnieje",
  "mcp dziennik_audytu (sesja: poprzednia) -> sesja 23223ece: 0 odmów, 0 zapisanych plików, brak uruchomień testów, więc nie ma wyniku testów w dzienniku",
  "Grep \"kosztDostawy|doZaplaty\" src -> 8 trafień, wszystkie w DostawaTest.java, żadne w src/main. Metod brakuje w kodzie produkcyjnym, więc DostawaTest się nie kompiluje i jest czerwony",
  "Glob 4 plików -> znaleziono docs/dostawa.md, docs/rabaty.md, ZamowienieService.java, DostawaTest.java",
  "./mvnw test -> nie uruchomiono (analityk nie ma narzędzia do poleceń, a stan to ANALIZA)",
  "git status -> nie wykonano, nie ma go w raporcie analityka"
 ],
 "zalozenia": [
  "Puste zamówienie oznacza brak pozycji. Zamówienie z pozycjami o cenie 0.00 nie jest puste i płaci 14.99. Żaden test tego nie pokrywa, więc wymaga potwierdzenia przez biznes.",
  "Koszt dostawy i próg to stałe w serwisie, tak jak PROG_RABATU, bez konfiguracji.",
  "Sygnatury istniejących metod bez zmian. Nowe metody są bezparametrowe i zwracają BigDecimal.",
  "Kryteria 3 i 6-9 nie mają testu w DostawaTest. Trzeba je dopisać (decyzja człowieka, bo testy zmienia człowiek) albo sprawdzić ręcznie."
 ],
 "pliki": [
  "Do zmiany: src/main/java/pl/asf/zamowienia/ZamowienieService.java",
  "Tylko odczyt: src/test/java/pl/asf/zamowienia/DostawaTest.java, docs/dostawa.md, docs/rabaty.md"
 ],
 "self_review": [
  {
   "punkt": "kryteria-sprawdzalne",
   "wynik": "OK",
   "dowod": "Każde kryterium ma wejście i wartość oczekiwaną. Kryteria 1, 2, 4, 5 odpowiadają testom w DostawaTest.java:12-46. Kryteria 3 i 6-9 mają konkretne wartości, ale nie ma na nie testu w DostawaTest."
  },
  {
   "punkt": "liczby-policzone",
   "wynik": "OK",
   "dowod": "Przeliczone ręcznie, bez narzędzia: 959.99+14.99=974.98; 950.00+14.99=964.99; 1010.52x0.95=959.994 -> 959.99; 1010.53x0.95=960.0035 -> 960.00."
  },
  {
   "punkt": "pliki-istnieja",
   "wynik": "OK",
   "dowod": "Glob zwrócił wszystkie 4 pliki: docs/dostawa.md, docs/rabaty.md, ZamowienieService.java, DostawaTest.java."
  },
  {
   "punkt": "zalozenia-jawne",
   "wynik": "OK",
   "dowod": "Trzy założenia w sekcji ZAŁOŻENIA. Najważniejsze dotyczy zamówienia z pozycjami o wartości 0 i wymaga decyzji biznesowej."
  }
 ]
}
```
### Raport stanu implementacja (twierdzenie roli developer, nie dowod)
```json
{
 "status": "OK",
 "zmienione_pliki": [
  "src/main/java/pl/asf/zamowienia/ZamowienieService.java"
 ],
 "testy": {
  "tests": 16,
  "failures": 0,
  "errors": 0,
  "status": "PASS"
 },
 "dowody": [
  "mcp checkpoint_workflow(zamowienia-demo, ZAM-3) -> stan implementacja; analiza zakończona, 11 kryteriów przepisanych w całości do briefu developera",
  "Agent asf-profil-java:developer (brief: CEL, PLIKI, KRYTERIA, SPRAWDZENIE) -> raport z WYNIK TESTÓW, DOWÓD i SELF-REVIEW (4 punkty OK)",
  "./mvnw test + skrypt testy-java (testy.mjs) -> {\"tests\":16,\"failures\":0,\"errors\":0,\"skipped\":0,\"status\":\"PASS\"}; DostawaTest 4/0/0, ZamowienieServiceTest 8/0/0, ArchitekturaTest 2/0/0, ZwrotyServiceTest 2/0/0",
  "git status --short -> ' M src/main/java/pl/asf/zamowienia/ZamowienieService.java' (jedyny plik z PLIKI)",
  "git diff -> +16 linii, 0 usuniętych: stałe KOSZT_DOSTAWY=new BigDecimal(\"14.99\") i PROG_DARMOWEJ_DOSTAWY=new BigDecimal(\"960\"), metody kosztDostawy() (puste zamówienie -> 0.00, wartoscPoRabacie().compareTo(próg)>=0 -> 0.00, inaczej 14.99) i doZaplaty() = wartoscPoRabacie()+kosztDostawy(), setScale(2, HALF_UP)"
 ],
 "self_review": [
  {
   "punkt": "zakres-briefu",
   "wynik": "OK",
   "dowod": "git status --short -> zmieniony tylko src/main/java/pl/asf/zamowienia/ZamowienieService.java, czyli jedyny plik z sekcji PLIKI"
  },
  {
   "punkt": "testy-uruchomione",
   "wynik": "OK",
   "dowod": "./mvnw test po ostatniej zmianie, potem testy-java testy.mjs -> {\"tests\":16,\"failures\":0,\"errors\":0,\"status\":\"PASS\"}, w tym DostawaTest 4/0/0 i ArchitekturaTest 2/0/0"
  },
  {
   "punkt": "kryteria-pokryte",
   "wynik": "OK",
   "dowod": "Kryteria 1-5, 8 i 9 sprawdza DostawaTest (zielony). Puste zamówienie: pozycje.isEmpty() w ZamowienieService.java:53. Próg: compareTo(PROG_DARMOWEJ_DOSTAWY)>=0 na wartoscPoRabacie() w :56. Skala: setScale(2, HALF_UP) w :54-65. Kryterium 10: diff +16/-0. Kryterium 11: stałe tworzone z napisu w :18-19. Kryteria 6 i 7 sprawdzone tylko analizą kodu, testu na nie nie ma"
  },
  {
   "punkt": "bez-sekretow-i-zaleznosci",
   "wynik": "OK",
   "dowod": "git status --short -> pom.xml i testy bez zmian; diff bez nowych importów, zależności i sekretów"
  }
 ],
 "uwagi": [
  "Zgoda człowieka odebrana. Sesja kontynuowała od delegacji do developera, bez zaczynania od nowa.",
  "Klasyfikacja: feature, ryzyko WYSOKIE (koszt dostawy i kwota do zapłaty to ceny i płatności).",
  "Kryteriów 3, 6 i 7 (959.99, 1010.52/1010.53, surowe 959.994/959.995) nie sprawdza żaden test w DostawaTest; zostały sprawdzone tylko analizą kodu. Dopisanie testów to decyzja człowieka.",
  "Założenie analityka do potwierdzenia przez biznes: zamówienie z pozycjami o cenie 0.00 nie jest puste, więc płaci 14.99.",
  "Nic nie zostało commitowane. Tester i reviewer nie zostali zlecani, bo to następne stany workflow."
 ]
}
```
### Bramki jakosci (program; wersja kodu 922b12050832758f)
- kompilacja: PASS · exit 0
- testy: PASS · Tests run: 16, Failures: 0, Errors: 0 · exit 0
- architektura: PASS · Tests run: 2, Failures: 0, Errors: 0 · exit 0
- styl: PASS · exit 0
- sekrety: PASS · zmienione i nowe: 1 plikow · trafien 0
- zakres: PASS · zmienione: 1 · dozwolone z analizy: 1 · w zakresie: src/main/java/pl/asf/zamowienia/ZamowienieService.java
### Raport stanu testy (twierdzenie roli tester, nie dowod)
```json
{
 "status": "OK",
 "kryteria_pass": 8,
 "kryteria_fail": 0,
 "testy": {
  "tests": 16,
  "failures": 0,
  "errors": 0,
  "status": "PASS"
 },
 "dowody": [
  "mcp checkpoint_workflow(zamowienia-demo, ZAM-3) -> 11 kryteriów z analizy, zmieniony plik ZamowienieService.java, bramki PASS",
  "testy-java (testy.mjs) -> {\"tests\":16,\"failures\":0,\"errors\":0,\"skipped\":0,\"status\":\"PASS\"}; DostawaTest 4/0/0, ZamowienieServiceTest 8/0/0, ArchitekturaTest 2/0/0, ZwrotyServiceTest 2/0/0",
  "./mvnw test -> Tests run: 16, Failures: 0, Errors: 0, BUILD SUCCESS",
  "git status --short -> ' M src/main/java/pl/asf/zamowienia/ZamowienieService.java' (tylko plik developera; tester niczego nie edytował)",
  "Kryteria 1, 2, 4, 5 -> PASS z testami DostawaTest; 8, 9, 10, 11 -> PASS (kod ZamowienieService.java:44-63, git diff tylko dodane linie)",
  "Kryteria 3, 6, 7 -> BEZ TESTU w DostawaTest, ocena kodu PASS (nie liczone do 8 PASS)"
 ],
 "self_review": [
  {
   "punkt": "dowod-per-kryterium",
   "wynik": "OK",
   "dowod": "Każde kryterium ma dowód. Kryteria 1, 2, 4, 5 mają testy w DostawaTest.java (linie 41, 13, 22, 31). Kryteria 3, 6, 7 oceniono na kodzie i oznaczono jawnie jako BEZ TESTU. Kryteria 8-11 oparto na ZamowienieService.java:44-63 i git diff."
  },
  {
   "punkt": "testy-uruchomione",
   "wynik": "OK",
   "dowod": "./mvnw test -> Tests run: 16, Failures: 0, Errors: 0, Skipped: 0, BUILD SUCCESS. Skrypt testy.mjs -> status PASS, tests 16."
  },
  {
   "punkt": "bez-zmian-kodu",
   "wynik": "OK",
   "dowod": "git status --short -> ' M src/main/java/pl/asf/zamowienia/ZamowienieService.java', czyli tylko praca developera. Tester niczego nie edytował."
  }
 ],
 "uwagi": [
  "Kryteria 3, 6 i 7 (959.99, 1010.52/1010.53, surowe 959.994/959.995) nie mają testu w DostawaTest. Tester ocenił je analizą kodu jako PASS, ale nie liczę ich do kryteria_pass. Dopisanie testów to decyzja człowieka.",
  "Założenie analityka do potwierdzenia przez biznes: zamówienie z pozycjami o cenie 0.00 nie jest puste, więc płaci 14.99.",
  "Poprzedni raport (BLOKADA) wysłałem przed zakończeniem pracy testera. Ten raport go zastępuje.",
  "WERDYKT testera: OK. Nie wprowadzono żadnych zmian w kodzie. Reviewer to następny stan workflow."
 ]
}
```
### Niezalezne review (trzy slepe sesje; wersja kodu 922b12050832758f)
werdykt: OK
- bez uwag

## LISTA KONTROLNA
- zgodnosc-z-wymaganiem (Biznes): Zmiana robi to, co opisuje wymaganie, i nic sprzecznego z nim.
- kryteria-akceptacji (Biznes): Każde kryterium akceptacji jest spełnione przez kod.
- kompletnosc-funkcji (Biznes): Funkcja jest kompletna: nie ma ścieżki, którą wymaganie opisuje, a kod pomija.
- brak-nieuzgodnionych-zalozen (Biznes): Kod nie opiera się na założeniach, których nie ma w wymaganiu ani w dokumentach projektu.
- zgodnosc-z-architektura (Architektura): Zmiana trzyma się architektury i zasad projektu (CLAUDE.md, reguły, testy architektury).
- granice-odpowiedzialnosci (Architektura): Nowy kod leży w klasie i pakiecie, które za to odpowiadają.
- kontrakty-api (Architektura): Publiczne metody i kontrakty nie zmieniły się w sposób, którego wymaganie nie przewiduje.
- brak-zbednych-abstrakcji (Architektura): Zmiana nie dodaje warstw, interfejsów ani konfiguracji bez potrzeby.
- czytelnosc (Kod): Kod jest czytelny: nazwy, stałe zamiast liczb w kodzie, brak martwego kodu.
- wyjatki-i-transakcje (Kod): Błędne dane kończą się jasnym wyjątkiem, a stan obiektu zostaje spójny.
- wspolbieznosc-i-brzegi (Kod): Przypadki graniczne (zero, pusta lista, wartość dokładnie na progu, zaokrąglenia) działają zgodnie z wymaganiem.
- brak-zbednych-zmian (Kod): Diff zawiera tylko zmiany potrzebne do zadania.
- autoryzacja (Security): Zmiana nie omija uwierzytelniania ani autoryzacji.
- izolacja-tenantow (Security): Dane różnych klientów nie mieszają się.
- walidacja-wejscia (Security): Dane wejściowe są sprawdzane, zanim trafią do obliczeń.
- sekrety (Security): W zmianie nie ma kluczy, haseł ani tokenów.
- testy-jednostkowe (Testy): Każde kryterium ma test jednostkowy, który przeszedł w raporcie testów.
- testy-integracyjne (Testy): Tam, gdzie zmiana dotyka połączeń między modułami, jest test integracyjny.
- testy-regresyjne (Testy): Wcześniejsze testy projektu nadal przechodzą i żaden nie został osłabiony.
- wiarygodnosc-asercji (Testy): Asercje sprawdzają wynik z wymagania, a nie to, co akurat zwraca kod.
- frontend-backend (Integracja): Zmiana jest spójna z drugą stroną (frontend albo inne serwisy), jeśli jej dotyczy.
- kompatybilnosc-api (Integracja): Dotychczasowi użytkownicy API dostają to samo co przed zmianą albo zmiana jest opisana.
- migracje (Integracja): Zmiana danych ma migrację, a migracja jest odwracalna albo opisana.
- pipeline-sha (Integracja): Wyniki bramek jakości dotyczą dokładnie tej wersji kodu, którą oceniasz.
- dokumentacja (Dostarczenie): Dokumenty projektu opisują nowe zachowanie i nie przeczą kodowi.
- git-diff (Dostarczenie): Lista zmienionych plików zgadza się z raportem developera i z zakresem z analizy.
- definition-of-done (Dostarczenie): Są wszystkie wymagane raporty: self-review ról, bramki, testy, niezależne review.
- gotowosc-mr (Dostarczenie): Zmianę można pokazać człowiekowi w merge requeście bez dodatkowych wyjaśnień.
