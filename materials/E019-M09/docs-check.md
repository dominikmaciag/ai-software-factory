# Docs-check E019 — Guardians i Quality Gates

Data sprawdzenia: 4.12.2026. Źródła: [AU] `archunit.org/userguide/html/000_Index.html` (wersja przewodnika 1.5.1, odczytana 4.12 przez agenta pomocniczego; strona obcięta w ~40%), [MC] `central.sonatype.com` (archunit, maven-checkstyle-plugin), [DT] `mvnw dependency:tree` w `platnosci-demo` (4.12.2026), [H] dokumentacja hooków Claude Code (odczytana przy E008/E017: `PreToolUse` z `permissionDecision`, `SubagentStop` z `decision: block`).

## Twierdzenia do użycia w filmie

| # | Twierdzenie | Źródło |
|---|---|---|
| 1 | ArchUnit opisuje reguły architektury jako testy: `@AnalyzeClasses(packages = "…")`, `@ArchTest`, reguły przez `ArchRuleDefinition.classes()` / `noClasses()`, np. `noClasses().that().resideInAPackage("..service..").should().accessClassesThat().resideInAPackage("..controller..")`. | [AU] wprost |
| 2 | Dla JUnit 5 artefakt `archunit-junit5`; przewodnik 1.5.1 pokazuje jako aktywny przykład `archunit-junit6`. Najnowsza wersja widoczna w Central: **1.5.1** (ok. 2 miesiące temu; etykiety „latest” strona nie podaje). | [AU], [MC] |
| 3 | `platnosci-demo` (Spring Boot 4.2.0) używa **JUnit Jupiter 6.1.3**, więc właściwy artefakt to `archunit-junit6` (do potwierdzenia przy instalacji: czy 1.5.1 ma ten artefakt w Central). | [DT] wprost |
| 4 | `maven-checkstyle-plugin`: wersja widoczna w Central **3.6.0** (ok. 2 lata); konfiguracja przez plik reguł (`checkstyle.xml`) i `failsOnError` / `violationSeverity`. | [MC]; konfiguracja: wiedza ogólna, do potwierdzenia przebiegiem |
| 5 | Hook `PreToolUse` może odmówić narzędzia `Agent` (`permissionDecision: deny` z powodem): tak działają już `kontrakt-wejscia` i `bramka-czlowieka`; nowy hook „bramki przed review” użyje tego samego mechanizmu. | [H] wprost (E006, E017) |
| 6 | Wynik testów Maven czytamy z `target/surefire-reports/TEST-*.xml` (tak robi skill `testy-java` od E007), nie z tekstu raportu agenta. | kod kursu |

## Czego dokumentacja nie potwierdza (sprawdzę przebiegiem)

- Czy `com.tngtech.archunit:archunit-junit6:1.5.1` istnieje i działa z Jupiter 6.1.3 (jeśli nie: `archunit-junit5` z JUnit 6 albo wersja wyższa).
- Czy Checkstyle 3.6.0 działa z Javą 21 i Spring Boot 4.2 bez dodatkowej konfiguracji `checkstyle` (wersja silnika).
- Czy `mvnw -q compile` z `-Werror` jest sensowną bramką kompilacji dla tego projektu (ostrzeżenia z Lomboka / adnotacji).

## Co jest nasze, nie z dokumentacji

Katalog `guardians/` (struktura z planu kursu, rozdział 7: strażnicy techniczni jako kod), definicja bramek per profil, runner bramek z dowodami, stan `bramki` w workflow (deterministyczny, bez sesji), porównanie „słowo przeciwko dowodowi” (raport roli vs wynik bramki), hook blokujący delegację do reviewera bez świeżego wyniku bramek, skaner sekretów. Opisuje ADR 0018.
