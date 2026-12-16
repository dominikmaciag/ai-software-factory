# Szablon produktu: backend Java/Spring Boot + frontend Angular

Szablon dla nowego produktu złożonego z dwu repozytoriów pod jednym orkiestratorem (ADR 0019). Tworzy go jedno polecenie:

```powershell
node scripts/asf.mjs new-product <nazwa> [--katalog ../projects] [--jira-backend KLUCZ] [--jira-frontend KLUCZ] [--check]
```

## Układ po utworzeniu

```
../projects/
├── <nazwa>-backend/          profil java-spring, własne repozytorium Git
│   ├── CLAUDE.md             z backend/CLAUDE.md (pola {{NAZWA}}, {{PRODUKT}}, {{PARA}})
│   ├── .claude/settings.json warstwa projektu (tylko allow) + enabledPlugins dopisane przez install.mjs
│   ├── pom.xml               Spring Boot, ArchUnit (bramka architektura), Checkstyle (bramka styl)
│   ├── mvnw, mvnw.cmd, .mvn/ Maven Wrapper (kopia z szablonu; bramki wołają go pełną ścieżką)
│   └── src/main/java/pl/asf/<pakiet>/<Klasa>Application.java, src/test/java/.../ArchitekturaTest.java, ApplicationTest.java
└── <nazwa>-frontend/         profil angular, własne repozytorium Git (ng new)
    ├── CLAUDE.md             z frontend/CLAUDE.md
    ├── .claude/settings.json warstwa projektu + enabledPlugins
    ├── karma.conf.js         z frontend/karma.conf.js: ChromeHeadless, reporter JUnit -> reports/junit/testy.xml (skill testy-angular, bramka testy)
    ├── eslint.config.js      z ng add angular-eslint (bramka styl)
    └── src/app/              szkielet ng new (standalone, strict)
```

Rejestr (`registry/projects.yaml`) dostaje dwa wpisy: `<nazwa>-backend` (jira `<NAZWA>B`, gitlab `<nazwa>/<nazwa>-backend`) i `<nazwa>-frontend` (jira `<NAZWA>F`, gitlab `<nazwa>/<nazwa>-frontend`). Klucz Jira nie może mieć myślnika (format `KLUCZ-123` rozpoznaje routing), stąd litera doklejona do nazwy; przy nazwie dłuższej niż 9 znaków klucz jest obcinany, a `--jira-backend`/`--jira-frontend` pozwalają podać własny.

## Kolejność kroków w `new-product.mjs`

1. Walidacja bez zmian na dysku: nazwa (`[a-z][a-z0-9-]*`), oba katalogi nie istnieją, nazwy i klucze wolne w rejestrze, tag bieżącej wersji istnieje, `npx` i `java` w PATH.
2. Backend: katalog, pliki z `backend/` z podstawionymi polami, `git init` + pierwszy commit.
3. Frontend: `npx -p @angular/cli@<wersja> ng new <nazwa>-frontend --defaults --style=css --ssr=false` (własne repozytorium z pierwszym commitem), `ng generate config karma`, `npm i -D karma-junit-reporter`, `karma.conf.js` z szablonu, `ng add angular-eslint@<wersja>`, `CLAUDE.md`, commit „szkielet”.
4. `scripts/bootstrap.mjs` dwa razy (backend, frontend): szablon nie nadpisuje gotowego `CLAUDE.md`, rejestracja, instalacja przypiętej wersji, próba startowa z testami (Maven; Karma w ChromeHeadless). Logika podłączenia nie jest powielana.
5. Podsumowanie: oba projekty, klucze, polecenia `asf status` i `asf gates`.

Pliki `backend/CLAUDE.md` i `frontend/CLAUDE.md` rozszerzają szablony profili (`templates/<profil>/CLAUDE.md`) o kontekst produktu (drugie repozytorium, kontrakt API). Pole `{{PARA}}` to nazwa drugiego repozytorium pary.

## Wymagania maszyny

Java 21+ (JDK), Node 20.11+ z npm (Angular 19; Angular 20+ wymaga Node 20.19+/22.12+), Google Chrome (Karma ChromeHeadless), dostęp do rejestru npm i Maven Central przy pierwszym uruchomieniu. Wersja Angular CLI: `ANGULAR_CLI` w `new-product.mjs` (domyślnie 19, zgodna z Node 20.12).
