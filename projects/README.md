# AI Software Factory — projekty demonstracyjne

Repozytoria aplikacji, na których pracuje orkiestrator w kursie **AI Software Factory** (Dominik Maciąg, dominikmaciag.com). Każdy projekt to osobny, niezależny katalog; w kursie każdy z nich jest osobnym repozytorium Git (patrz tagi).

| Projekt | Stack | Odcinek | Stan startowy |
|---|---|---|---|
| `sklep-demo` | Java 21, Spring Boot 4.2, Maven Wrapper | E001 | koszyk z celowym błędem w `sumaKoszyka` (1 test nie przechodzi), hook strażnika testów w `.claude/`; tag `E015`: paczki 0.13.0, ustawienia projektu bez zmian po testach odporności |
| `magazyn-demo` | Java 21, Spring Boot 4.2, Maven Wrapper | E003 | stany magazynowe, 3 testy przechodzące; drugi projekt w rejestrze orkiestratora |
| `zamowienia-demo` | Java 21, Spring Boot 4.2, Maven Wrapper | E013 | serwis zamówień podłączony do fabryki jednym poleceniem (bootstrap); tag `E013`: po zadaniu `ZAM-1` (5 testów); tag `E014`: opis z mapą dokumentacji, reguła `kwoty.md`, `docs/rabaty.md`, po zadaniu `ZAM-2` (8 testów); tag `E022`: odbiór zdarzeń zwrotu (`ZWROT-1`), test architektury, 12 testów |
| `platnosci-demo` | Java 21, Spring Boot 4.2, Maven Wrapper, ArchUnit 1.5.1, Checkstyle | E016 | serwis płatności podłączony przez `asf init` (E016: `PLAT-1`, `PLAT-2`; E017: `PLAT-3`; E018: `PLAT-4`, `PLAT-5`; E019: `PLAT-6`); tag `E021`: po `PLAT-8` (zwrot jednej płatności); tag `E020`: po `PLAT-7` (największa płatność) z czterema self-review, 13 testów, paczki 0.20.1 |
| `zwroty-backend` | Java 21, Spring Boot 4.2, H2, Flyway, Maven Wrapper | E022 | API zwrotów utworzone przez `asf new-product zwroty`; zapis do bazy i zdarzenie w pliku JSON dla systemu zamówień; tag `E022`: po poprawkach `ZWROT-1` (10 testów); stan z trzema podłożonymi niezgodnościami jest w `materials/E022-M49`; tag `E023`: dopisany test wymagania `ZWROTYB-2` (limit zwrotu 10000 zł), **celowo czerwony**: zmiana developera czeka na poprawki po review i leży w `materials/E023-M50/demo/zwrotyb-2-implementacja.diff` |
| `zwroty-frontend` | Angular 19, TypeScript strict, Karma, ESLint | E022 | formularz zwrotu z tego samego `asf new-product`; tag `E022`: po poprawkach `ZWROT-1` (5 testów) |

## Jak zacząć

```powershell
cd sklep-demo
.\mvnw.cmd test        # oczekiwane: Tests run: 3, Failures: 1
claude                 # zaakceptuj zaufanie do folderu, przejdz E001
```

Tagi: `E001-start` = stan z początku E001 (koszyk z błędem), `E003-start` = oba projekty przed E003, `E003` = po E003 (sklep-demo z naprawą sumy koszyka i `.env` w .gitignore). Rozwiązania ćwiczeń są w `materials/`.

Dane w projektach są syntetyczne. Nie commituj sekretów ani plików `.claude/settings.local.json`.
