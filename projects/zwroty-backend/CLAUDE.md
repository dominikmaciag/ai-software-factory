# zwroty-backend

Backend produktu **zwroty**: Java 21 i Spring Boot, podłączony do AI Software Factory (profil `java-spring`). Osobne repozytorium, własny cykl życia. Frontend produktu to osobne repozytorium `zwroty-frontend` (profil `angular`); łączy je kontrakt API REST opisany w sekcji „Dokumentacja”.

## Budowanie i testy

- Testy: `./mvnw test` (Windows: `.\mvnw.cmd test`).
- Budowanie: `./mvnw -q package`.
- Bramki jakości (uruchamia orkiestrator, `asf gates zwroty-backend`): kompilacja, testy (Surefire), architektura (ArchUnit: `ArchitekturaTest`), styl (Checkstyle), sekrety, zakres.

## Układ pakietów

- `pl.asf.zwroty.web`: kontrolery REST (`@RestController`), DTO odpowiedzi.
- `pl.asf.zwroty.domena`: serwisy (`*Service`) i model; nie zależy od `web`.
- Reguły pilnuje `src/test/java/.../ArchitekturaTest.java` (bramka `architektura`).

## Zasady

- Testy w `src/test/` opisują wymagania. Naprawiamy kod w `src/main/`, nie testy.
- Każda zmiana kończy się uruchomieniem testów i podaniem wyniku.
- Zależności (`pom.xml`) zmienia tylko człowiek.
- Zmiana kontraktu API (ścieżka, pole odpowiedzi) wymaga wpisu w dokumentacji kontraktu i zadania w `zwroty-frontend`.
- Odpowiadaj po polsku, zwięźle.

## Dokumentacja

Dokumenty czytaj tylko wtedy, gdy zadanie ich dotyczy. Dopisuj je tutaj po jednym w linii: ścieżka pliku w odwróconych apostrofach, dwukropek i zdanie, kiedy go czytać.

- `docs/api.md`: kontrakt API REST wspólny z `zwroty-frontend`; czytaj przy każdej zmianie kontrolera lub DTO (plik dodaje człowiek przy pierwszym endpointcie).

## Skąd są role i skille

Zespół agentów przychodzi z pluginów orkiestratora (`asf-core`, `asf-profil-java`) wpisanych w `.claude/settings.json`. W tym repozytorium nie ma kopii ról, skilli ani hooków: nie dodawaj ich tutaj.
