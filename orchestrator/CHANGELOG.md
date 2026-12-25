# Changelog


































































## [0.30.0] - 2026-12-25
- Odbior wymagania przez dwa repozytoria: asf odbior, trasa zwroty-historia z sonda ekranu, bramka poziomu 2 w asf status, decyzja --zalatwione po eskalacji, osobne pola analizy, testy Karmy w master review

## [0.29.1] - 2026-12-25
- Poligon: slad scenariusza A3 cytuje komunikat Claude Code o haku z onFailure block, scenariusz B1 bez sondy, ktora nie mogla trafic, poprawiony opis workflow proba-bramek

## [0.29.0] - 2026-12-25
- Audyt koncowy na poligonie (E029, ADR 0029): asf poligon, 15 scenariuszy w czterech rodzinach, protokol usterek; haki blokujace z onFailure block, zakaz narzedzia PowerShell, jeden silnik na projekt, odmowa na uszkodzonym zapisie zadania, czyste drzewo przed nowym zadaniem (--na-zmianie), cofniecie proby do stanu sprzed proby, wznowienie z workflow zapisanego w zadaniu; doctor 8t

## [0.28.0] - 2026-12-25
- Definicja ukonczenia: zadanie dostaje GOTOWE dopiero po odhaczeniu listy warunkow z dod/zadanie.json; wynik NIEUKONCZONE z kodem 6; rejestr blokerow zamykany przez czlowieka z powodem; asf dod, asf blokery; resume --odblokuj i --rozstrzygnij wymagaja --powod

## [0.27.2] - 2026-12-25
- Hook audyt zapisuje skrot tresci po zapisie pliku; ktoZapisal uznaje sesje za autora tylko przy zgodnym skrocie, wiec zmiana reka po sesji fabryki nie trafia do petli poprawek (blad z przebiegu MAG-8)

## [0.27.1] - 2026-12-25
- Proba swiezosci ma stan analiza (handoff wymaga self-review analityka); hook swiezosc-przed-koncem zawraca sesje raz takze po nowej turze; ADR 0027 uzupelniony o wynik proby MAG-80

## [0.27.0] - 2026-12-25
- Swiezosc akceptacji (E027, ADR 0027): akceptacja zapisuje odcisk kodu, wymagan i regul; asf resume zadania GOTOWE liczy odcisk z dysku i po zmianie wraca do wlasciwego stanu; asf swiezosc, asf zatwierdz, hooki swiezosc-po-zapisie i swiezosc-przed-koncem, doctor 8r

## [0.26.2] - 2026-12-25
- silnik workflow: w terminalu streszczenie koncowe to jedna linia na stan, bo pelny JSON spychal z ekranu powod zatrzymania i raport eskalacji; w potoku, w pliku i z --json zostaje JSON (E026)

## [0.26.1] - 2026-12-25
- petla poprawek: wynik proby po limicie tur bez liczby tur z SDK, cofniecie nie wypisuje plikow, gdy sesja niczego nie zmienila, krotsze opisy prob w historii rund i w raporcie eskalacji (E026)

## [0.26.0] - 2026-12-25
- petla poprawek po review: runda (migawka, stan poprawka, dowod naprawy, wszystkie sprawdzenia od bramek), limit rund i budzet petli, wynik ESKALACJA z raportem, asf petla, asf resume --odblokuj --rundy --tury (E026, ADR 0026)

## [0.25.2] - 2026-12-24
- launcher skraca sciezke claude w katalogu domowym do ~

## [0.25.1] - 2026-12-24
- straznik zadania przepuszcza powiadomienia o zadaniach w tle (task-notification); doctor sprawdza to proba

## [0.25.0] - 2026-12-24
- Rejestr dowodow (E025, ADR 0025): rekord D-NNNN zapisuje runner bramek, raport roli wskazuje rekord, stan dowody z czysta kopia, asf dowody

## [0.24.4] - 2026-12-24
- master review: brak raportow testow na dysku (np. po sprzataniu target) to odmowa przed startem, bez kosztu

## [0.24.3] - 2026-12-24
- master review: powod werdyktu POPRAWKI to liczba i naglowki ustalen; ADR 0024 z wynikami pierwszego prawdziwego zadania

## [0.24.2] - 2026-12-24
- bramka zakres: z wpisu analityka licza sie same sciezki, wpis tylko-odczyt nie daje prawa do zmiany (przebieg ZAM-3)

## [0.24.1] - 2026-12-24
- workflow --stop-przed <stan>: zadanie czeka przed wskazanym stanem na czlowieka; asf master pomija streszczenie JSON silnika

## [0.24.0] - 2026-12-24
- master review: koncowy audyt glownego agenta na aktualnym diffie, wymaganiach i dowodach; wymagany wysilek xhigh sprawdzany przed startem i mierzony po sesji; werdykt liczy kod (ADR 0024)

## [0.23.7] - 2026-12-24
- Rachunek zadania odroznia prace w tle w limicie od kosztu modelu pomocniczego ponad limit

## [0.23.6] - 2026-12-24
- Review: kontrola modeli liczona dla kazdej sesji reviewera ta sama funkcja co po zwyklej sesji, model pomocniczy w limicie nie zatrzymuje zadania

## [0.23.5] - 2026-12-24
- Routing: model pomocniczy (funkcje w tle Claude Code) nazwany w tabeli z limitem kosztu na sesje; odmowa przed startem wypisuje role w osobnych liniach; ADR 0023 z wynikami serii prob

## [0.23.4] - 2026-12-24
- ADR 0023 opisuje sprawdzanie par zgodnie z kodem (wynik per para, kontrola przed startem zadania)

## [0.23.3] - 2026-12-24
- Silnik: przekroczony budzet (takze zgloszony jako blad procesu) zatrzymuje zadanie bez drugiej proby; ADR 0023 z wynikami prob

## [0.23.2] - 2026-12-24
- Silnik: wznowienie zadania uruchomionego z --model trzyma ten model (wczesniej po bramce przechodzilo na tabele)

## [0.23.1] - 2026-12-24
- Routing modeli po probach (E023): karty rol bez wlasnego modelu (o modelu decyduje tabela), najnizszy wiersz tabeli to sonnet/low, kontrola par przed startem zadania bez kosztu, --budzet stan=usd, --od-nowa zachowuje poprzedni przebieg, rachunek porownuje przebiegi

## [0.23.0] - 2026-12-24
- Routing modeli (E023, ADR 0023): routing/modele.json dobiera model, wysilek i budzet do klasy ryzyka i roli; asf modele (--sprawdz, --rachunek); silnik bierze tylko sprawdzone pary, porownuje model i wysilek po kazdej sesji i zatrzymuje zadanie przy rozbieznosci; bez modelu zapasowego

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
