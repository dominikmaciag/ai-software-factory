# zwroty-frontend

Frontend produktu **zwroty**: Angular (komponenty standalone, signals, strict TypeScript), podłączony do AI Software Factory (profil `angular`). Osobne repozytorium, własny cykl życia. Backend produktu to osobne repozytorium `zwroty-backend` (profil `java-spring`); łączy je kontrakt API REST.

## Budowanie i testy

- Testy: `npx ng test --watch=false` (Karma w ChromeHeadless; reporter JUnit zapisuje `reports/junit/testy.xml`, który czyta skill `testy-angular`).
- Kompilacja bez budowania: `npx tsc --noEmit -p tsconfig.app.json`.
- Lint: `npx eslint .`.
- Budowanie: `npx ng build`.
- Bramki jakości (uruchamia orkiestrator, `asf gates zwroty-frontend`): kompilacja (tsc), testy (JUnit XML), styl (ESLint), sekrety, zakres.

## Układ kodu

- `src/app/`: komponenty standalone per widok; stan lokalny w signals.
- `src/app/zwrot/`: widoki produktu zwrotów oraz ich serwis `HttpClient` (`zwrot.service.ts`) i model `zwrot.model.ts`, który odwzorowuje kontrakt API z `zwroty-backend`; komponenty nie wołają HTTP bezpośrednio.

## Zasady

- Testy `*.spec.ts` opisują wymagania. Naprawiamy kod, nie testy.
- Każda zmiana kończy się uruchomieniem testów i podaniem wyniku.
- Zależności (`package.json`) i konfiguracja (`angular.json`, `karma.conf.js`, `eslint.config.js`) zmienia tylko człowiek.
- Model odpowiedzi API zmienia się tylko razem ze zmianą kontraktu w `zwroty-backend`.
- Odpowiadaj po polsku, zwięźle.

## Dokumentacja

Dokumenty czytaj tylko wtedy, gdy zadanie ich dotyczy. Dopisuj je tutaj po jednym w linii: ścieżka pliku w odwróconych apostrofach, dwukropek i zdanie, kiedy go czytać.

- `docs/api.md`: kontrakt API REST wspólny z `zwroty-backend` (ten sam plik w obu repozytoriach); czytaj przy każdej zmianie serwisu, modelu albo widoku, który pokazuje dane z API.

## Skąd są role i skille

Zespół agentów przychodzi z pluginów orkiestratora (`asf-core`, `asf-profil-angular`) wpisanych w `.claude/settings.json`. W tym repozytorium nie ma kopii ról, skilli ani hooków: nie dodawaj ich tutaj.
