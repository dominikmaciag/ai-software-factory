---
name: angular
description: Konwencje Angular w projektach frontendowych fabryki (standalone components, signals, strict TypeScript, testy komponentów jako wymagania, Karma/Jest przez skill testy-angular). Użyj przy każdej zmianie kodu w src/app, zanim napiszesz pierwszą linię.
---

Konwencje frontendu fabryki (profil `angular`, od 0.19.0; szkielet produktu tworzy `asf new-product`).

- Komponenty standalone, bez NgModules; stan lokalny w signals, stan współdzielony w serwisach z `signal`/`computed`.
- Strict TypeScript, bez `any`; typy odpowiedzi API w osobnych plikach `*.model.ts`.
- Komunikacja z backendem przez `HttpClient` w serwisach, nie w komponentach; obsługa błędów w jednym interceptorze.
- Testy komponentów i serwisów w `*.spec.ts` to wymagania: nie edytujesz ich, naprawiasz kod. Zależności (`package.json`) i konfigurację (`angular.json`, `karma.conf.js`, `eslint.config.js`) zmienia tylko człowiek.
- Zmiana minimalna: nie refaktoryzuj przy okazji; publiczne API komponentów (inputs, outputs) bez zmian, chyba że zadanie tego wymaga.
- Po zmianie uruchom testy wg skilla `testy-angular` i podaj wynik w jego formacie (`WYNIK TESTÓW:` i `DOWÓD:`).
