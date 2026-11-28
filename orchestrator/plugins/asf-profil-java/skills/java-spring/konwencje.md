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
