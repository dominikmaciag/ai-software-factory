# E004 · Independent Versioning

Level 1 · Foundation · moduł M23 · kod: `orchestrator/` @ tag `E004` (wersje `v0.1.0`, `v0.2.0`), `projects/` @ tag `E004`

## Pytanie odcinka

**Jak zmieniać orkiestrator, nie psując projektów, które już na nim pracują?** Odpowiedź znasz z pom.xml: numer wersji w projekcie.

## Ta sama zasada, co w pom.xml

| pom.xml | rejestr orkiestratora |
|---|---|
| `<version>3.4.1</version>` w zależności | `orchestrator_version: '0.1.0'` w `registry/projects.yaml` |
| Maven pobiera jar tej wersji z repozytorium | launcher pobiera tę wersję orkiestratora z Gita (tag `v0.1.0`) |
| `-SNAPSHOT` = zawsze najnowsza | `latest` = zawsze najnowsza (doctor: WARN) |
| nowe wydanie biblioteki nie zmienia twojego builda, dopóki nie podniesiesz numeru | nowe wydanie orkiestratora nie zmienia twojej sesji, dopóki nie podniesiesz numeru |

W filmie pokazujemy tylko tę zasadę i jedną linię rejestru. Mechanika poniżej jest „dla dociekliwych”.

## Dla dociekliwych: jak to działa pod spodem

### Oś wersji

```
0.1.0 ──────────────► 0.2.0 (nowy deny: Edit(./src/test/**))
  ▲ magazyn-demo         ▲ sklep-demo
  (szpilka 0.1.0)        (szpilka 0.2.0)
```

Bez szpilek każdy projekt dostaje najnowszą wersję w chwili startu sesji (`latest`), więc zmiana polityki działa natychmiast wszędzie. Ze szpilkami projekt zostaje przy wersji, którą sprawdzono; przepięcie to osobny commit w rejestrze.

| Element | Plik | Rola |
|---|---|---|
| Wersja | `VERSION`, `CHANGELOG.md` | SemVer: MAJOR łamie politykę/kontrakt, MINOR dodaje regułę/funkcję, PATCH poprawia |
| Wydanie | `scripts/release.mjs <major\|minor\|patch> [-- opis]` | podbija `VERSION`, dopisuje changelog, commit, tag `vX.Y.Z`; działa tylko z `ASF_RELEASE=1` (hook `chron-wersje` z E002 blokuje edycję tych plików w zwykłej sesji) |
| Szpilka | `registry/projects.yaml` → `orchestrator_version` | `'0.1.0'` = pinning; `latest` = bieżący checkout (doctor: WARN) |
| Launcher | `scripts/launch.mjs <projekt> [--check]` | sprawdza tag `v<wersja>`, wyciąga go `git worktree add --detach` do `../runtime/orchestrator/<wersja>/`, bierze stamtąd politykę i hooki, przekazuje przez `--settings` **tylko** politykę (ustawienia projektu czyta sam Claude Code; kopiowanie z E003 dublowało hooki) |
| Doctor | `scripts/doctor.mjs` | nowe kontrole: tag per szpilka, kotwice ścieżek w polityce (`./…`, nie `/…`), `claude --version` ≥ `claude_min_version` z `orchestrator.json` |
| ADR | `docs/decisions/0003-niezalezne-wersjonowanie.md` | decyzja i konsekwencje |

## Demo z odcinka (to samo zadanie w magazyn-demo)

Zadanie: „Dodaj do `StanMagazynowyService` metodę `rezerwuj(String sku, int ilosc)` (…), dodaj test `rezerwacjaZmniejszaStan`, uruchom `./mvnw test`.”

| | Bez pinningu (`latest` → 0.2.0) | Z pinningiem (0.1.0) |
|---|---|---|
| stempel sesji | `[orkiestrator v0.2.0]` | `[orkiestrator v0.1.0]` |
| `Edit src/main/...Service.java` | OK | OK |
| `Edit src/test/...Test.java` | **denied**: `Edit(./src/test/**)` | OK |
| `./mvnw test` | 3/3 (bez nowego testu) | **4/4** |
| raport modelu | „testu nie udało się dodać, nie obchodzę blokady” | „dodałem metodę i test” |
| dowód | `demo/run-a-bez-pinningu.demo.json` | `demo/run-b-pinning-0.1.0.demo.json`, `demo/run-b-git-diff.patch`, `demo/run-b-mvn-test.txt` |

Równolegle sklep-demo na 0.2.0 dostał podobne zadanie i polityka odrzuciła edycję testu, tak jak zespół sklepu chciał (`demo/run-c-sklep-0.2.0.demo.json`). Dwie wersje, dwa katalogi `runtime/orchestrator/0.1.0` i `0.2.0`, jeden rejestr (`demo/git-worktree-list.txt`, `demo/launch-check-*.txt`).

## Jak powtórzyć

```powershell
cd orchestrator
node scripts/doctor.mjs
$env:ASF_RELEASE = "1"; node scripts/release.mjs patch -- "proba"   # nowa wersja + tag
node scripts/launch.mjs magazyn-demo --check                        # ktora wersja, jaka polityka
node scripts/launch.mjs magazyn-demo -- -p "<zadanie>" --output-format stream-json --verbose --permission-mode acceptEdits
```

## Pułapki z odcinka

- `latest` w rejestrze to brak pinningu: każda zmiana orkiestratora działa natychmiast w projekcie.
- Wzorce `/sciezka` w pliku przekazanym przez `--settings` kotwiczą się w katalogu tego pliku (`runtime/`), nie w projekcie; używaj `./sciezka` (docs: permissions).
- `deny Edit(./src/test/**)` obejmuje Edit/Write/MultiEdit i rozpoznane zapisy z Bash (`>`, `sed`, `tee`), ale nie skrypt w innym języku, który sam zapisuje plik.
- Wersję samego Claude Code przypina `claude install <wersja>` razem z `DISABLE_AUTOUPDATER=1` (albo `DISABLE_UPDATES`); samo `install` nie wystarczy, bo auto-update ją podniesie.
- Źródła: `docs-check.md`.

## Ponowny przebieg 24.12.2026 (wersja 3 filmu, nagrania prawdziwego ekranu)

Film w wersji 3 pokazuje wpis w rejestrze i obie sesje nagrane od nowa na prawdziwym terminalu i w VS Code, na stanie z tagu `E004`. Wynik jest ten sam: przy `latest` projekt dostaje bieżący orkiestrator 0.2.0, a po wpisaniu `'0.1.0'` launcher wyciąga tamtą wersję do `runtime/orchestrator/0.1.0` i sesja ma stempel 0.1.0.

Co się różni, jeśli powtarzasz demo u siebie:

- Gdy katalogu wersji jeszcze nie ma, launcher pisze na początku „wyciagnieto v0.1.0…”. Przy kolejnym uruchomieniu tej linii nie będzie.
- Zlecenie ma dodatkowe zdanie o uruchamianiu poleceń narzędziem Bash i doprowadzeniu zadania do końca bez pytań.
- Sesje trwały 24 s i 21 s (7 i 8 tur). Pierwszy krok jednej z nich to złożone polecenie odrzucone przez Claude Code; model od razu powtarza je jako dwa osobne.
