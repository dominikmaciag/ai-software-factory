# Changelog








































## [0.22.2] - 2026-12-22
- spojnosc: --tylko-program bez pakietu SDK (E022)

## [0.22.1] - 2026-12-16
- spojnosc: brak limitu znakow u nadawcy, pole spoza przykladu (E022)

## [0.22.0] - 2026-12-16
- spojnosc miedzy projektami: asf spojnosc <trasa> (E022, ADR 0022)

## [0.21.2] - 2026-12-16
- review: sciezki zmiany wzgledem projektu w podkatalogu repozytorium (E021)

## [0.21.1] - 2026-12-16
- E021: odmowa Bash w sesji z kodu podaje liste dozwolonych polecen

## [0.21.0] - 2026-12-16
- E021: niezalezne review i walidacja uwag (ADR 0021)

## [0.20.1] - 2026-12-04
- wydanie patch

## [0.20.0] - 2026-12-04
- wydanie minor

## [0.19.1] - 2026-12-04
- szablon produktu: ArchitekturaTest z allowEmptyShould(true) dla pustego szkieletu (znalezione przy asf new-product firstmate)

## [0.19.0] - 2026-12-04
- szablon produktu i profil angular (sesja boczna, między E019 a E020): role, skille i bramki Angulara, templates/produkt, asf new-product (ADR 0019)

## [0.18.1] - 2026-12-04
- wydanie patch

## [0.18.0] - 2026-12-04
- wydanie minor

## [0.17.2] - 2026-12-03
- wydanie patch

## [0.17.1] - 2026-12-03
- wydanie patch

## [0.17.0] - 2026-12-03
- wydanie minor

## [0.16.0] - 2026-12-03
- wydanie minor

## [0.15.1] - 2026-12-03
- profil java-spring: mvnw przywrocone po demonstracji rollback (E016)

## [0.15.0] - 2026-12-03
- zaostrzenie profilu java-spring (testy tylko przez skrypt skilla); demonstracja asf upgrade/rollback (E016)

## [0.14.0] - 2026-12-03
- jedno polecenie fabryki asf i bramka poziomu 1 (E016, ADR 0015)

## [0.13.0] - 2026-12-03
- dziedziczenie ustawien: fabryka -> profil -> projekt -> zadanie, nizej tylko dopisujesz (E015, ADR 0014)

## [0.12.0] - 2026-11-29
- kontekst projektu: trzy poziomy ladowania, dziennik instrukcji, kontrola izolacji (E014, ADR 0013)

## [0.11.1] - 2026-11-28
- bootstrap: proba testow wola Maven Wrapper pelna sciezka (Windows)

## [0.11.0] - 2026-11-28
- bootstrap projektu: jedno polecenie, szablon, rejestracja, proba startowa (E013, ADR 0012)

## [0.10.0] - 2026-11-28
- E012: rejestr z identyfikatorami Jira i GitLab, routing z odmowa (route.mjs, launch --zadanie), hook straznik-zadania (UserPromptSubmit), narzedzie MCP znajdz_projekt, ADR 0011

## [0.9.2] - 2026-11-28
- E011: launcher dodaje --add-dir na katalog plugins/ przypietej wersji (role czytaja pliki skilli: skrypt testy-java, checklista review-java)

## [0.9.1] - 2026-11-28
- E011: opisy z dwukropkiem w cudzyslowie (reviewer, tester, review-java: Claude Code gubil pola karty), install.mjs czyta nazwe projektu, doctor uruchamia claude plugin validate --strict

## [0.9.0] - 2026-11-27
- E011: dystrybucja przez pluginy - asf-core, asf-profil-java, asf-profil-angular, katalog pluginow z wersja w nazwie, install.mjs, launcher bez --agents i --add-dir, ADR 0010

## [0.8.2] - 2026-11-27
- E010: dziennik_audytu rozroznia sesje poprzednia (zakonczona) i ostatnia (biezaca)

## [0.8.1] - 2026-11-27
- E010: serwer MCP bierze rejestr i runtime z zywego orkiestratora (ASF_REJESTR, ASF_RUNTIME), nie z kopii przypietej wersji

## [0.8.0] - 2026-11-27
- E010: wlasny serwer MCP tylko do odczytu (stan projektu, dziennik audytu) przez --mcp-config, hook wlasny-projekt, role analityk/reviewer ze stanem fabryki

## [0.7.1] - 2026-11-27
- E009: hook prosty-bash w sesji zespolowej (potoki/zmienne/przekierowania -> deny zamiast pytania do czlowieka)

## [0.7.0] - 2026-11-27
- E009: tor badawczy Agent Teams (launch --zespol, hooki TaskCreated/TaskCompleted/TeammateIdle, zespol.mjs, ADR 0008), allow Skill(testy-java), launcher bez powloki z rolami inline

## [0.6.0] - 2026-11-27
- E008: semafor chron-zaleznosci (pliki zaleznosci tylko czlowiek) i czarna skrzynka audyt.mjs (dziennik audytu sesji)

## [0.5.1] - 2026-11-26
- E007: allow na skrypt skilla testy-java w polityce (subagenci z preloadem)

## [0.5.0] - 2026-11-26
- E007: skille orkiestratora (java-spring, testy-java ze skryptem testy.mjs, review-java, angular) ladowane w sesji projektu przez --add-dir; skills: w kartach rol

## [0.4.0] - 2026-11-26
- E006: kontrakty rol (kontrakty/<rola>.json, hooki kontrakt-wejscia/kontrakt-wyjscia), zespol minimalny: analityk (haiku) -> developer -> tester -> reviewer

## [0.3.0] - 2026-11-26
- E005: delegowanie - subagenci developer i reviewer (--agents), hooki: glowny-nie-edytuje, bramka-czlowieka (defer), dowod-w-raporcie (SubagentStop), procedura delegowania przez stempel sesji

## [0.2.0] - 2026-11-26
- polityka: sesje projektowe nie edytuja src/test (deny Edit)

## [0.1.0] - 2026-11-26
- E002-E004: szkielet, doctor, rejestr projektow, launcher z pinningiem wersji, polityka bazowa

## [0.0.1] - 2026-11-25
- E002: szkielet repozytorium, doctor.mjs, hook chron-wersje, reguly dowody/skrypty.

## [0.0.1] - 2026-11-25 (E003)
- rejestr projektow (registry/projects.yaml), launcher (scripts/launch.mjs), polityka bazowa projektow, hook stempla sesji; doctor sprawdza rejestr i polityke.
