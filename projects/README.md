# AI Software Factory — projekty demonstracyjne

Repozytoria aplikacji, na których pracuje orkiestrator w kursie **AI Software Factory** (Dominik Maciąg, dominikmaciag.com). Każdy projekt to osobny, niezależny katalog; w kursie każdy z nich jest osobnym repozytorium Git (patrz tagi).

| Projekt | Stack | Odcinek | Stan startowy |
|---|---|---|---|
| `sklep-demo` | Java 21, Spring Boot 4.2, Maven Wrapper | E001 | koszyk z celowym błędem w `sumaKoszyka` (1 test nie przechodzi), hook strażnika testów w `.claude/` |
| `magazyn-demo` | Java 21, Spring Boot 4.2, Maven Wrapper | E003 | stany magazynowe, 3 testy przechodzące; drugi projekt w rejestrze orkiestratora |

## Jak zacząć

```powershell
cd sklep-demo
.\mvnw.cmd test        # oczekiwane: Tests run: 3, Failures: 1
claude                 # zaakceptuj zaufanie do folderu, przejdz E001
```

Tagi: `E001-start` = stan z początku E001 (koszyk z błędem), `E003-start` = oba projekty przed E003, `E003` = po E003 (sklep-demo z naprawą sumy koszyka i `.env` w .gitignore). Rozwiązania ćwiczeń są w `asf-course-materials`.

Dane w projektach są syntetyczne. Nie commituj sekretów ani plików `.claude/settings.local.json`.
