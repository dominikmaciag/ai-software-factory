# magazyn-demo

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

Dokumenty czytaj tylko wtedy, gdy zadanie ich dotyczy. Dopisuj je tutaj po jednym w linii: ścieżka pliku w odwróconych apostrofach, dwukropek i zdanie, kiedy go czytać.

- `docs/stan-minimalny.md`: przy każdej zmianie listy braków i minimum towaru (zgłoszenie MAG-9); zawiera punkty ustalone i punkt czekający na decyzję.

## Skąd są role i skille

Zespół agentów przychodzi z pluginów orkiestratora (`asf-core`, `asf-profil-java`) wpisanych w `.claude/settings.json`. W tym repozytorium nie ma kopii ról, skilli ani hooków: nie dodawaj ich tutaj.
