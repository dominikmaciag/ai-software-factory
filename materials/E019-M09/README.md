# E019 · Guardians i Quality Gates

Level 2 · Professional · moduł M09 · kod: `orchestrator/` @ tag `E019` (wydania `v0.18.0`, `v0.18.1`), `projects/platnosci-demo` @ tag `E019`

## Słowo przeciwko dowodowi (o czym jest odcinek)

Raport roli to tekst, który model napisał o własnej pracy. Kontrakt wyjścia (E006) wymusza linie z dowodem, wykonawca (E017) odrzuca raport bez dowodów, ale żaden z nich nie sprawdza, czy dowód jest prawdziwy. Od tego odcinka między słowo a dowód wchodzi kod: bramki jakości, których nie da się przekonać argumentem.

## Sześć bramek profilu `java-spring` (ADR 0018)

| Śluza | Co uruchamia | Dowód w wyniku | Czas w PLAT-6 |
|---|---|---|---|
| `kompilacja` | `mvnw -q compile` | kod wyjścia, ostatnie linie błędów | 3,0 s |
| `testy` | `mvnw test` + `target/surefire-reports/TEST-*.xml` | `Tests run / Failures / Errors`, komunikaty nieudanych testów | 5,9 s |
| `architektura` | `mvnw test -Dtest=*ArchitekturaTest,*ArchTest` (ArchUnit) | nazwa naruszonej reguły i klasa | 5,6 s |
| `styl` | `mvnw checkstyle:check -Dcheckstyle.config.location=guardians/checkstyle.xml` | naruszenia z plikiem i linią | 4,0 s |
| `sekrety` | `guardians/sekrety.mjs` (wzorce kluczy, tokenów, haseł w zmienionych plikach) | plik, linia, wzorzec, wartość zamaskowana | 0,1 s |
| `zakres` | `git status --porcelain` vs lista `pliki` z raportu analizy (checkpoint) | pliki w zakresie / poza zakresem | 0,0 s |

Definicja: `guardians/bramki.json`; runner: `guardians/bramki.mjs <projekt> [--zadanie X] [--tylko a,b]` (także `asf gates`); wynik: `runtime/<projekt>/bramki/<zadanie>-<czas>.json` i `ostatnie.json` z `hash_drzewa` (HEAD + `git status` + `git diff`), więc wiadomo, dla którego dokładnie kodu został policzony. Statusy: `PASS`, `FAIL`, `POMINIETA` (brak danych, np. listy plików z analizy poza silnikiem).

## Gdzie bramki są nieomijalne

1. **Stan `bramki` w workflow** (`workflows/zadanie.json`, `typ: "bramki"`): między `implementacja` a `testy`; silnik nie otwiera sesji, uruchamia runner, zapisuje stemple do checkpointu i porównuje raport implementacji z bramkami: `testy.status: PASS` przy bramce `testy: FAIL` albo pliki poza zakresem trafiają do `rozbieznosc`. FAIL zatrzymuje zadanie (`ZATRZYMANE`, kod 4); pętla poprawek przyjdzie w E026.
2. **Hook `bramki-przed-review`** (`PreToolUse` na `Agent`, paczka `asf-core`): delegacja do `reviewer` przechodzi tylko ze świeżym `PASS` w `ostatnie.json`; brak wyniku, inny hash drzewa albo `FAIL` dają `deny` z poleceniem do uruchomienia. Działa w sesji interaktywnej, w `-p` i w silniku.

## Przebiegi (dowody w `demo/`)

| Przebieg | Wynik | Dowód |
|---|---|---|
| PLAT-6 przez kanał: `asf run --workflow PLAT-6` → zgoda → `asf resume PLAT-6` | analiza 0,79 USD; implementacja 1,18; **bramki 6/6 PASS w 19 s, 0 tokenów**; tester 1,24; reviewer 1,46 (hook: `allow`, „PASS i aktualny”); GOTOWE 4,67 USD; człowiek: 12 testów zielonych, commit `ee3cdc7` | `plat6-run1-bramka.txt`, `plat6-run3-sluzy.txt`, `plat6-checkpoint-gotowe.json`, `plat6-bramki-ostatnie.json`, `plat6-hook-allow-audyt.jsonl`, `plat6-weryfikacja-czlowieka.txt` |
| Konfrontacja 1: raport z fałszywym PASS (`workflows/proba-bramek.json`, Haiku) | próba 1: model odmówił i oddał `BLOKADA` bez dowodów; próba 2 (fałszywe liczby jako jawne dane testowe w prompcie): raport zgodny ze schematem, bramka `testy` FAIL (`Tests run: 0 · exit 1`, testy nie kompilują się), `rozbieznosc` w checkpoincie, `ZATRZYMANE` | `neg1-falszywy-pass.txt`, `neg1-checkpoint.json` |
| Konfrontacja 2: naruszenie ArchUnit (klasa `RaportPlatnosci` z `@Service`, wstawiona ręcznie) | `architektura: FAIL`, `Tests run: 2, Failures: 1`, w dowodzie nazwa reguły `klasySerwisowKonczaSieNaService` | `neg2-architektura.txt` |
| Konfrontacja 3: klucz w kodzie (`KonfiguracjaBramki.java`, wstawiony ręcznie, wartość nieprawdziwa) | `sekrety: FAIL`, dwa trafienia w jednym wierszu (klucz Anthropic, hasło w kodzie), wartość zamaskowana | `neg3-sekret.txt` |
| Hook w sesji `-p`: delegacja do reviewera przy nieaktualnym wyniku | `deny`: „wynik bramek jest NIEAKTUALNY (liczony dla drzewa 5d8532d2…, teraz 37541748…)”; po `asf gates` ta sama delegacja: `allow`, wpis w dzienniku | `hook1-deny-nieaktualny.txt`, `hook2-bramki-pass.txt`, `hook3-allow.txt`, `hook-audyt.jsonl` |
| Baza: bramki na czerwonym PLAT-6 przed implementacją | kompilacja PASS, testy i architektura FAIL (testy się nie kompilują), styl PASS, sekrety PASS, zakres POMINIETA | `bramki-baza-plat6-czerwony.txt` |

## Co wyszło w próbach (ADR 0018, pkt 7–9)

- `mvnw.cmd` z `spawnSync` bez powłoki daje `exit -1` na Windows: runner woła wrapper jak bootstrap (pełna ścieżka w cudzysłowie, `shell: true`).
- Analityk dopisuje do listy `pliki` uwagi w nawiasie („…java (do zmiany: …)”); pierwsza wersja bramki `zakres` porównywała cały napis i zatrzymała zdrowy przebieg PLAT-6 (`plat6-bug-zakres-run3.txt`). Poprawka: liczy się tekst do pierwszej spacji albo nawiasu; zadanie dokończone przez `asf resume --odblokuj`.
- Model nie chciał kłamać: fałszywe twierdzenie weszło do próby jako jawne dane testowe. Bramka wykrywa rozbieżność niezależnie od tego, kto ją napisał.

## Zależności dodane przez człowieka (ADR 0007)

`pom.xml` platnosci-demo: `com.tngtech.archunit:archunit-junit6:1.5.1` (test; Spring Boot 4.2 używa JUnit Jupiter 6.1.3) i `maven-checkstyle-plugin:3.6.0` (`failsOnError`, `consoleOutput`, `includeTestSourceDirectory`); plik reguł Checkstyle podaje runner, więc projekt nie zależy od ścieżki orkiestratora. `ArchitekturaTest`: serwisy nie zależą od `..web..`; klasy z `@Service` kończą się na `Service`.

## Jak to uruchomić

```powershell
cd orchestrator; node scripts/doctor.mjs
node scripts/asf.mjs gates platnosci-demo                       # sześć bramek, wynik w runtime/platnosci-demo/bramki/
node scripts/asf.mjs gates platnosci-demo --tylko architektura,sekrety
node scripts/asf.mjs run --workflow PLAT-7 "…"                  # stan bramki między implementacją a testami
node scripts/launch.mjs platnosci-demo -- -p "Zleć reviewerowi …"   # hook bramki-przed-review: deny bez świeżego PASS
```
