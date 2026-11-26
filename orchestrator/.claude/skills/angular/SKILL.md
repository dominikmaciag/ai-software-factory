---
name: angular
description: Konwencje Angular w projektach frontendowych kursu (standalone components, signals, strict TypeScript, testy komponentów). Użyj przy zmianach w kodzie Angular; w kursie pojawia się od E030.
disable-model-invocation: true
---

Konwencje frontendu kursu (projekt frontendowy dochodzi w E030; do tego czasu skill jest wyłączony z automatycznego użycia).

- Komponenty standalone, bez NgModules; stan lokalny w signals, stan współdzielony w serwisach z `signal`/`computed`.
- Strict TypeScript, bez `any`; typy odpowiedzi API w osobnych plikach `*.model.ts`.
- Komunikacja z backendem przez `HttpClient` w serwisach, nie w komponentach; obsługa błędów w jednym interceptorze.
- Testy komponentów w `*.spec.ts` to wymagania: nie edytujesz ich, naprawiasz kod.
- Po zmianie uruchom `npm test -- --watch=false` i podaj wynik w formacie z `testy-java` (analogiczna linia `WYNIK TESTÓW:`).
