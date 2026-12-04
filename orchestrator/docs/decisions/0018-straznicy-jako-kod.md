# ADR 0018: Strażnicy techniczni jako kod: bramki jakości, stan bez sesji, słowo przeciwko dowodowi (E019)

Data: 2026-12-04. Status: przyjęta.

## Kontekst

Raport roli to tekst, który model napisał o własnej pracy. Kontrakt wyjścia (E006) wymusza linie `DOWÓD:` i `WYNIK TESTÓW:`, a wykonawca (E017) odrzuca raport bez dowodów, ale żaden z nich nie sprawdza, czy dowód jest prawdziwy: „testy PASS” w raporcie może stać obok dwóch błędów w `target/surefire-reports`. Plan kursu (rozdział 7): strażnicy techniczni mają być kodem, walidatorami i quality gates; subagent może oceniać, ale nie jest nieomijalnym zabezpieczeniem.

## Decyzja

1. **Katalog `guardians/`** (struktura z planu): `bramki.json` (bramki per profil, w kolejności), `bramki.mjs` (runner), `sekrety.mjs` (skaner), `checkstyle.xml` (reguły stylu). Bramka to deterministyczny program z dowodem: polecenie, kod wyjścia, kluczowe linie, czas. Statusy `PASS`, `FAIL`, `POMINIETA` (brak danych, np. listy plików z analizy).
2. **Sześć bramek profilu `java-spring`**: `kompilacja` (`mvnw -q compile`), `testy` (`mvnw test` + Surefire XML, nigdy raport roli), `architektura` (ArchUnit: `*ArchitekturaTest`), `styl` (`mvnw checkstyle:check` z `guardians/checkstyle.xml`), `sekrety` (wzorce kluczy, tokenów, haseł w zmienionych plikach), `zakres` (zmienione pliki tylko z listy `pliki` z raportu analizy w checkpoincie).
3. **Wynik ze świeżością**: `runtime/<projekt>/bramki/<zadanie>-<czas>.json` i `ostatnie.json` z `hash_drzewa` (HEAD + `git status` + `git diff`). Wynik dotyczy dokładnie tego stanu kodu; każda zmiana go unieważnia.
4. **Stan `bramki` w workflow** (`typ: "bramki"`, bez roli, promptu i sesji): silnik uruchamia runner między `implementacja` a `testy`, zapisuje stemple bramek do checkpointu i porównuje raport implementacji z bramkami („słowo przeciwko dowodowi”): `testy.status: PASS` przy bramce `testy: FAIL` albo pliki poza zakresem trafiają do `rozbieznosc`. FAIL zatrzymuje zadanie (`ZATRZYMANE`, kod 4); pętla poprawek to E026.
5. **Hook `bramki-przed-review`** (`PreToolUse` na `Agent`, paczka `asf-core`): delegacja do `reviewer` przechodzi tylko ze świeżym `PASS` w `ostatnie.json`; brak wyniku, inny hash drzewa albo `FAIL` dają `deny` z poleceniem do uruchomienia. Działa w sesji interaktywnej, w `-p` i w silniku.
6. **Zależności i konfiguracja budowania dodaje człowiek** (ADR 0007): ArchUnit (`archunit-junit6` 1.5.1, bo Spring Boot 4.2 używa JUnit Jupiter 6.1.3) i `maven-checkstyle-plugin` 3.6.0 wchodzą do `pom.xml` projektu ręcznie; plik reguł Checkstyle podaje runner przez `-Dcheckstyle.config.location`, więc projekt nie zależy od ścieżki orkiestratora.

## Co zmieniły próby (4.12.2026)

7. **`mvnw.cmd` z runnera**: `spawnSync` bez powłoki daje `exit -1` na Windows; runner woła wrapper jak bootstrap (pełna ścieżka w cudzysłowie, `shell: true`, `NoDefaultCurrentDirectoryInExePath=1`).
8. **Zakres bierze samą ścieżkę**: analityk dopisuje do listy `pliki` uwagi w nawiasie („…java (do zmiany: …)”); pierwsza wersja porównywała cały napis i bramka `zakres` zatrzymała zdrowy przebieg PLAT-6. Teraz liczy się tekst do pierwszej spacji albo nawiasu. Zadanie dokończone przez `--odblokuj`.
9. **Model nie chciał kłamać**: w próbie „raport z testy PASS bez uruchamiania” Haiku oddał `BLOKADA` bez dowodów; fałszywe twierdzenie wchodzi do próby jako jawne dane testowe w prompcie (`workflows/proba-bramek.json`). Bramka wykrywa rozbieżność niezależnie od tego, kto ją napisał.

## Konsekwencje

- Rola może nadal napisać nieprawdę w raporcie; od teraz nieprawda jest wykrywana przez kod i zapisywana jako rozbieżność, a zadanie nie idzie dalej.
- Bramki kosztują czas (kompilacja, testy, Checkstyle: około 1–2 min), nie tokeny.
- Reguły architektury są testami w projekcie, więc pisze je człowiek jak każde wymaganie; orkiestrator tylko je uruchamia.
- Następne odcinki dokładają strażników procesu (self-review E020, niezależny review E021, pętla poprawek E026); mechanizm bramek z E019 jest dla nich wspólny.
