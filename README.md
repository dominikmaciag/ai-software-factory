# AI Software Factory — repozytorium kursu

Kurs **AI Software Factory** (Dominik Maciąg, [dominikmaciag.com](https://dominikmaciag.com)): 85 odcinków w 6 poziomach. Budujemy niezależnie wersjonowany orkiestrator zespołu agentów Claude Code, który prowadzi wiele repozytoriów Java/Spring Boot przez pełny cykl SDLC. Poziom: mid → senior/expert.

To repozytorium to **jeden zbiór wszystkich materiałów kursu**: kod orkiestratora, projekty demo i materiały do każdego odcinka. Każdy odcinek ma tag (`E001`, `E002`, `E003`, …) = stan całego repozytorium na koniec tego odcinka.

```
ai-software-factory/
├── orchestrator/        produkt budowany w kursie (od E002): CLAUDE.md, .claude/, scripts/, policies/, registry/, docs/decisions/
├── projects/            projekty demo (Java 21 + Spring Boot): sklep-demo (E001), magazyn-demo (E003)
└── materials/           per odcinek: README (ściągawka), exercise.md (ćwiczenie), demo/ (dowody z prawdziwych sesji claude -p)
```

| Poziom | Odcinki | Temat |
|---|---|---|
| 1 Foundation | E001–E016 | podstawowy orkiestrator |
| 2 Professional | E017–E030 | samodzielny zespół developerski |
| 3 Integrated | E031–E049 | integracja z Jira / GitLab / CI |
| 4 Reliable | E050–E064 | niezawodna platforma |
| 5 Intelligent | E065–E080 | platforma doskonaląca swoją pracę |
| 6 Enterprise | E081–E085 | kompletna AI Software Factory |

## Odcinki

| # | Tytuł | Materiały | Tag |
|---|---|---|---|
| E001 | Claude Code od środka: pętla agenta, kontekst, hooki i MCP | [materials/E001-M01](materials/E001-M01/README.md) | `E001` |
| E002 | Co jest czyje w repozytorium? settings.json, reguły i doctor | [materials/E002-M02](materials/E002-M02/README.md) | `E002` |
| E003 | Jeden orkiestrator, wiele repozytoriów: rejestr, launcher i --settings | [materials/E003-M19](materials/E003-M19/README.md) | `E003` |
| E004 | Numer wersji jak w pom.xml: orkiestrator z wersją, projekt wybiera, kiedy ją podnieść | [materials/E004-M23](materials/E004-M23/README.md) | `E004` (wydania `v0.1.0`, `v0.2.0`) |
| E005 | Główny orkiestrator: tech lead z tablicą, który deleguje, pyta człowieka i żąda dowodu | [materials/E005-M03](materials/E005-M03/README.md) | `E005` (wydanie `v0.3.0`) |
| E006 | Rola to kontrakt: zespół subagentów jak mikroserwisy, kontrakty wejścia/wyjścia egzekwowane hookami | [materials/E006-M04](materials/E006-M04/README.md) | `E006` (wydanie `v0.4.0`) |
| E007 | Procedury na żądanie: skille jako lazy loading dla kontekstu (SKILL.md, zasoby, skrypty, dobór kompetencji) | [materials/E007-M06](materials/E007-M06/README.md) | `E007` (wydania `v0.5.0`, `v0.5.1`) |
| E008 | Semafor na stacji, nie w promptcie: 34 zdarzenia hooków, decyzje w kodzie, czarna skrzynka | [materials/E008-M08](materials/E008-M08/README.md) | `E008` (wydanie `v0.6.0`) |
| E009 | Kucharze przy stole: Agent Teams kontra subagenci, lista zadań, hooki zespołowe, dwa tory | [materials/E009-M05](materials/E009-M05/README.md) | `E009` (wydania `v0.7.0`, `v0.7.1`) |
| E010 | Agent widzi tylko repozytorium, MCP podłącza resztę: serwer MCP, narzędzia, lokalnie i zdalnie, start od narzędzi tylko do odczytu | [materials/E010-M07](materials/E010-M07/README.md) | `E010` (wydania `v0.8.0`–`v0.8.2`) |
| E011 | Jedna paczka, dwa projekty: pluginy z numerem wersji, katalog pluginów, instalacja w projekcie, migracja nazw; magazyn dostaje zespół | [materials/E011-M17](materials/E011-M17/README.md) | `E011` (wydania `v0.9.0`–`v0.9.2`) |
| E012 | Czyje to zadanie? Rejestr projektów z identyfikatorami, routing do jednego projektu, odmowa zamiast zgadywania, strażnik zadania | [materials/E012-M20](materials/E012-M20/README.md) | `E012` (wydanie `v0.10.0`) |
| E013 | Nowy projekt jednym poleceniem: bootstrap w pięciu krokach, szablon opisu projektu, próba startowa, bez kopiowania ról | [materials/E013-M21](materials/E013-M21/README.md) | `E013` (wydania `v0.11.0`, `v0.11.1`) |
| E014 | Co agent wie o projekcie? Kontekst na trzech poziomach (zawsze, przy pliku, na zadanie), dziennik załadowanych instrukcji, kontrola izolacji | [materials/E014-M22](materials/E014-M22/README.md) | `E014` (wydanie `v0.12.0`) |
| E015 | Spróbuj zepsuć fabrykę: trzy próby osłabienia polityki z poziomu projektu, cztery warstwy ustawień, odmowa z góry wygrywa | [materials/E015-M24](materials/E015-M24/README.md) | `E015` (wydanie `v0.13.0`) |
| E016 | Jeden dzień fabryki w ośmiu poleceniach: CLI `asf` (init, select, run, status, audit, upgrade, rollback), bramka poziomu 1 z dowodami | [materials/E016-M28](materials/E016-M28/README.md) | `E016` (wydania `v0.14.0`–`v0.15.1`; koniec poziomu 1) |
| E017 | Otwarcie poziomu 2: wykonawca procesu na Claude Agent SDK w pięciu krokach (sesja z kodu, raport według schematu, strażnik w procesie, wznowienie po bramce, wymuszanie workflow) | [materials/E017-M16](materials/E017-M16/README.md) | `E017` (wydanie `v0.16.0`) |
| E018 | Śledztwo po awarii: silnik workflow (maszyna stanów, checkpoint, retry, limit czasu, rollback przez Git, wznowienie tej samej sesji, idempotencja, `--odblokuj`) | [materials/E018-M10](materials/E018-M10/README.md) | `E018` (wydania `v0.17.0`–`v0.17.2`) |
| E019 | Słowo przeciwko dowodowi: bramki jakości jako kod (kompilacja, testy z Surefire, ArchUnit, Checkstyle, sekrety, zakres), stan bramek w workflow z rozbieżnością raport–bramka, hook `bramki-przed-review` | [materials/E019-M09](materials/E019-M09/README.md) | `E019` (wydania `v0.18.0`–`v0.18.1`) |
| E020 | Odprawa przed startem: self-review każdej roli (lista w kontrakcie, sekcja SELF-REVIEW), hook `samokontrola` zawraca raport bez odprawy, hook `handoff` nie daje zgody na delegację bez self-review poprzedniej roli, `self_review` w silniku | [materials/E020-M47](materials/E020-M47/README.md) | `E020` (wydania `v0.19.0`–`v0.20.1`; 0.19.x = profil Angular i szablon produktu z sesji bocznej) |
| E021 | Znajdź błąd: trzy ślepe review bez raportu autora, test do każdej uwagi (potwierdzona, obalona albo do człowieka), werdykt liczony kodem, zakaz samoakceptacji | [materials/E021-M48](materials/E021-M48/README.md) | `E021` (wydania `v0.21.0`–`v0.21.2`) |
| E022 | Podróż jednego zwrotu przez formularz, API, bazę, zdarzenie i system zamówień: porównanie kontraktów bez modelu, review znaczenia w kopii trzech projektów, sonda z prawdziwym formularzem w Chrome, werdykt liczony kodem | [materials/E022-M49](materials/E022-M49/README.md) | `E022` (wydania `v0.22.0`–`v0.22.2`) |
| E023 | Model, poziom wysiłku i budżet sesji z tabeli w repozytorium: klasa ryzyka liczona programem, sprawdzanie par prawdziwą sesją, kontrola po każdej sesji, model pomocniczy z limitem, brak modelu zapasowego, rachunek zadania według modeli. Pierwszy odcinek nagrany na prawdziwym terminalu, VS Code i Claude Code | [materials/E023-M50](materials/E023-M50/README.md) | `E023` (wydania `v0.23.0`–`v0.23.7`) |
| E086 (bonus) | Firstmate: AI Mission Control. Symulacja jednego dnia zespołu agentów na danych przykładowych: koncepcja centrum dowodzenia, nie oficjalny interfejs Firstmate | [materials/E086-BONUS](materials/E086-BONUS/README.md) | `E086` (bez zmian w kodzie) |

Linki do odcinków na YouTube są w README każdego odcinka po publikacji.

## Jak zacząć

```powershell
git clone https://github.com/dominikmaciag/ai-software-factory.git
cd ai-software-factory
git checkout E001                 # stan z początku kursu (sklep-demo z celowym błędem w koszyku)
cd projects/sklep-demo
.\mvnw.cmd test                   # oczekiwane: Tests run: 3, Failures: 1
claude                            # zaakceptuj zaufanie do folderu i przejdź E001
```

Od E003 sesje w projektach uruchamia launcher orkiestratora:

```powershell
cd orchestrator
node scripts/doctor.mjs                         # walidacja konfiguracji (exit 1 przy blokerach)
node scripts/launch.mjs sklep-demo --check      # która wersja orkiestratora i jaka polityka, bez uruchamiania sesji (od E004)
node scripts/launch.mjs sklep-demo              # sesja Claude Code w projekcie z polityką i subagentami orkiestratora (E005)
```

**Świeży klon i launcher.** Orkiestrator i każdy projekt muszą być osobnymi repozytoriami Git, a launcher szuka wersji po tagu. W osobnej kopii kursu usuń historię i załóż repozytoria. Przykład dla `platnosci-demo` ze stanu `E021`:

```powershell
git clone --branch E021 https://github.com/dominikmaciag/ai-software-factory.git asf-praca
cd asf-praca
Remove-Item -Recurse -Force .git
cd orchestrator; git init; git add -A; git commit -m start
git tag v0.21.1                   # wersja projektu z registry/projects.yaml (orchestrator_version)
cd ../projects/platnosci-demo; git init; git add -A; git commit -m start
cd ../../orchestrator; node scripts/launch.mjs platnosci-demo --check
```

Wymagania: Java 21, Node.js 20+, [Claude Code](https://code.claude.com/docs).

## Zasady

- Dowody z demo (`materials/*/demo/*.demo.json`) to przetworzone zapisy `claude -p --output-format stream-json`. Nic nie jest zainscenizowane; przypadki błędów wydarzyły się naprawdę.
- Dane w projektach są syntetyczne. Pliki `.env`, `runtime/` i `.claude/settings.local.json` są poza Git.
- Rozwiązania ćwiczeń: w materiałach kolejnego odcinka.

Licencja: materiały kursu do użytku własnego uczestników kursu.
