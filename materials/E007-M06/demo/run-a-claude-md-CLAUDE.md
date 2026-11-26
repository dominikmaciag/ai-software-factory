
## Procedury zespołu (wklejone na stałe; w E007 zastąpione skillami)

### Procedura: java-spring
---

Konwencje projektów kursu. Szczegóły i przykłady: `konwencje.md` w tym katalogu (czytaj, gdy reguła budzi wątpliwość).

- Pieniądze i ilości: `BigDecimal` tworzony ze Stringa (`new BigDecimal("50.00")`), nigdy z double; wynik zawsze `setScale(2, RoundingMode.HALF_UP)`; porównania przez `compareTo`, nie `equals`.
- Progi i stawki jako `private static final BigDecimal` z nazwą po polsku (`PROG_DARMOWEJ_DOSTAWY`), obok innych stałych klasy; żadnych magicznych liczb w metodach.
- Walidacja wejścia: `IllegalArgumentException` z komunikatem po polsku; `null` traktuj tak, jak dotychczasowe metody klasy (nie zmieniaj zachowania bez polecenia).
- Testy w `src/test/` to wymagania: nie edytujesz ich; jeśli zadanie ich wymaga, wpisujesz to w BLOKADY raportu.
- Styl pliku: wcięcia tabulatorami, polskie nazwy metod i stałych, bez nowych zależności w `pom.xml`, bez nowych plików poza tym, czego wymaga zadanie.
- Zmiana minimalna: nie refaktoryzuj przy okazji; sygnatury istniejących metod bez zmian.
- Po zmianie uruchom testy wg skilla `testy-java` i podaj wynik w jego formacie.

### Procedura: testy-java
---

Procedura testów (nie improwizuj formatu, nie czytaj 40 linii logu do kontekstu):

1. Uruchom testy w katalogu projektu: `./mvnw test` (bash) albo `.\mvnw.cmd test` (PowerShell). Nie dopisuj `| tail`, `; echo $?` ani przekierowań: polityka je odrzuci.
2. Uruchom skrypt podsumowania: `node <katalog skilla>/scripts/testy.mjs <katalog projektu>`. Skrypt czyta `target/surefire-reports/*.xml` i wypisuje jedną linię JSON: `{"tests":N,"failures":F,"errors":E,"skipped":S,"status":"PASS|FAIL","klasy":[...]}`. Skrypt jest wykonywany, nie ładowany: do kontekstu wraca tylko ta linia.
3. W raporcie podaj dokładnie:
```
WYNIK TESTÓW: <linia JSON ze skryptu>
DOWÓD: ./mvnw test -> Tests run: N, Failures: F, Errors: E (status z JSON)
```
4. Jeśli skrypt zgłosi brak raportów (`"status":"BRAK_RAPORTOW"`), testy się nie uruchomiły: podaj to w BLOKADY i nie zgaduj wyniku.

### Procedura: review-java
---

Review robisz od zera, nie ufając raportowi developera. Pełna checklista z pytaniami pomocniczymi: `checklista.md` w tym katalogu.

1. Zakres: `git status --short` i `git diff`; zmienione tylko pliki ze zlecenia; `src/test/` nietknięte; brak nowych zależności.
2. Zgodność: każde kryterium ze zlecenia odnieś do konkretnej linii kodu (numer linii), bez „wygląda dobrze”.
3. Przypadki graniczne: wartości równe progom, zero, ujemne, `null`, skala i zaokrąglenie `BigDecimal`, wielkość liter w kodach; co nie ma testu, oceń czytając kod i zaznacz „z lektury”.
4. Testy: uruchom wg skilla `testy-java`; w raporcie linia `WYNIK TESTÓW:` i `DOWÓD:`.
5. Werdykt: `OK` tylko gdy zakres, zgodność i testy się zgadzają; inaczej `DO POPRAWY` z listą punktów dla developera. Nie edytujesz plików.

### Procedura: angular
---

Konwencje frontendu kursu (projekt frontendowy dochodzi w E030; do tego czasu skill jest wyłączony z automatycznego użycia).

- Komponenty standalone, bez NgModules; stan lokalny w signals, stan współdzielony w serwisach z `signal`/`computed`.
- Strict TypeScript, bez `any`; typy odpowiedzi API w osobnych plikach `*.model.ts`.
- Komunikacja z backendem przez `HttpClient` w serwisach, nie w komponentach; obsługa błędów w jednym interceptorze.
- Testy komponentów w `*.spec.ts` to wymagania: nie edytujesz ich, naprawiasz kod.
- Po zmianie uruchom `npm test -- --watch=false` i podaj wynik w formacie z `testy-java` (analogiczna linia `WYNIK TESTÓW:`).

### Konwencje Java (załącznik)
# Konwencje Java / Spring Boot w projektach kursu (materiał pomocniczy skilla java-spring)

Ten plik nie jest ładowany do kontekstu, dopóki skill do niego nie odeśle. Trzymaj tu przykłady, nie reguły.

## BigDecimal

```java
private static final BigDecimal PROG_DARMOWEJ_DOSTAWY = new BigDecimal("200.00");
private static final BigDecimal KOSZT_DOSTAWY = new BigDecimal("14.99");

public BigDecimal kosztDostawy(BigDecimal suma) {
	if (suma.compareTo(PROG_DARMOWEJ_DOSTAWY) >= 0) {
		return BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
	}
	return KOSZT_DOSTAWY.setScale(2, RoundingMode.HALF_UP);
}
```

Źle: `new BigDecimal(0.1)`, `a.equals(b)` dla porównania kwot, `double` w domenie pieniędzy.

## Walidacja

```java
if (ilosc <= 0) {
	throw new IllegalArgumentException("ilosc musi byc dodatnia");
}
```

## Testy jako wymagania

Testy w `src/test/` opisują oczekiwane zachowanie. Agent naprawia kod w `src/main/`, nie testy. Polityka orkiestratora od 0.2.0 blokuje `Edit(./src/test/**)` w sesjach projektu; nowy test dopisuje człowiek.

## Maven Wrapper

- Windows PowerShell: `.\mvnw.cmd test`; bash: `./mvnw test`.
- Nie używaj `mvn` z PATH; nie dodawaj zależności do `pom.xml` bez osobnego polecenia.

## Styl

- Tabulatory, polskie nazwy (`sumaKoszyka`, `zastosujRabat`), stałe UPPER_SNAKE po polsku.
- Komentarze tylko tam, gdzie kod nie mówi sam za siebie.

### Checklista review (załącznik)
# Checklista review (materiał pomocniczy skilla review-java)

Ładowana tylko, gdy skill do niej odeśle. Pytania pomocnicze do każdego punktu.

## 1. Zakres
- Czy diff dotyka wyłącznie plików wymienionych w zleceniu?
- Czy pojawiły się nowe pliki, zależności w `pom.xml`, zmiany w `src/test/`?
- Czy sygnatury publicznych metod są bez zmian (chyba że zlecenie każe inaczej)?

## 2. Zgodność ze zleceniem
- Dla każdego kryterium: która linia kodu je realizuje? Zapisz numer.
- Czy coś zostało zrobione „przy okazji”? To do usunięcia albo do osobnego zlecenia.

## 3. Przypadki graniczne
- Wartość równa progowi (włącznie czy wyłącznie?), 0, wartości ujemne, `null`.
- `BigDecimal`: skala wyniku, `compareTo` zamiast `equals`, zaokrąglenie HALF_UP, tworzenie ze Stringa.
- Kody tekstowe: wielkość liter, spacje, nieznany kod.
- Kolejność operacji (rabat przed dostawą? próg na sumie przed czy po rabacie?).

## 4. Testy
- Czy wynik pochodzi z uruchomienia (skrypt `testy-java`), a nie z deklaracji?
- Które kryteria nie mają testu? Wypisz je jako „bez testu, z lektury”.

## 5. Werdykt
- `OK`: zakres, zgodność, testy zgodne; uwagi tylko informacyjne.
- `DO POPRAWY`: lista punktów, każdy z linią kodu i oczekiwanym zachowaniem.
