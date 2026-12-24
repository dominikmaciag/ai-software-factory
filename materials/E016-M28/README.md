# E016 · Management CLI

Level 1 · Foundation · moduł M28 · kod: `orchestrator/` @ tag `E016` (wydania `v0.14.0`, `v0.15.0`, `v0.15.1`), `projects/platnosci-demo` @ tag `E016` · **bramka poziomu 1**

## Dziennik jednego dnia

Odcinek to protokół z jednego dnia pracy na nowym projekcie `platnosci-demo`, od pustego repozytorium do bramki poziomu. Każde polecenie to prawdziwy przebieg.

| Godzina | Polecenie | Co się stało | Dowód |
|---|---|---|---|
| 08:00 | `asf init ../projects/platnosci-demo --profil java-spring --jira PLAT --gitlab asf/platnosci-demo` | pięć kroków bootstrapu, próba startowa (2 testy), projekt w rejestrze na 0.14.0 | `demo/0800-*` |
| 09:00 | `asf select PLAT-1` | `PLAT-1 -> platnosci-demo (klucz Jira: PLAT)` | `demo/0900-select.txt` |
| 09:30 | `asf run PLAT-1` | analityk → developer (po zgodzie) → tester → reviewer; limit pojedynczej płatności; testy 4/4; 57 s + 124 s; 2,14 USD; 0 odmów hooków | `demo/plat1-*` |
| 11:00 | `asf status platnosci-demo` | wersja, warstwy, kontekst i izolacja, ostatnia sesja z rolami, wynik bootstrapu | `demo/1100-status.txt` |
| 11:15 | `asf audit platnosci-demo <sesja>` | 54 zdarzenia, 33 narzędzia ok, 2 błędy (pytania o poprzednią sesję, której nie było), 0 odmów, 2 zapisy, 1 załadowana instrukcja | `demo/1115-audit.txt` |
| 14:00 | `asf upgrade platnosci-demo` | przejście na 0.15.0; rejestr: `previous_version: '0.14.0'` | `demo/1400-*` |
| 14:30 | `asf run PLAT-2` | sesja na 0.15.0 nie może uruchomić testów: `./mvnw -q test` → „This command requires approval” | `demo/1430-run-awaria-*` |
| 15:00 | `asf rollback platnosci-demo` | powrót na 0.14.0; potem `asf run PLAT-2`: testy 5/5; 55 s + 118 s; 1,86 USD | `demo/1500-*`, `demo/plat2-*` |
| 17:00 | `asf status` | cała fabryka i bramka poziomu 1: 5 warunków PASS; doctor 61 PASS | `demo/1700-status.txt` |

## Co zepsuło upgrade (celowo)

Wydanie 0.15.0 zaostrzyło profil `java-spring`: testy miały iść wyłącznie przez skrypt skilla, więc zniknęło zezwolenie na `mvnw` (`demo/1400-profil-zaostrzenie.patch`). Zmiana wyglądała rozsądnie, ale skrypt skilla tylko czyta raporty Mavena, więc bez `mvnw` nikt nie mógł uruchomić testów. Po nagraniu wydanie 0.15.1 przywróciło zezwolenie, a wszystkie cztery projekty zostały podniesione do 0.15.1 (`demo/doctor-0.15.1.txt`). W tagu `E016` projekty są na 0.15.1.

## Osiem poleceń i co jest pod spodem (ADR 0015)

| Polecenie | Skrypt pod spodem | Uwagi |
|---|---|---|
| `asf init` | `bootstrap.mjs` | pięć kroków z próbą startową (E013) |
| `asf register` | `bootstrap.mjs --bez-testow` | dla projektu, który ma już opis i nie chce próby testów |
| `asf select` | `route.mjs` | routing identyfikatora (E012) |
| `asf run` | `launch.mjs` | numer zgłoszenia idzie jako `--zadanie`; nazwa projektu wprost; `--zezwol` i argumenty `claude` po `--` |
| `asf status [projekt]` | doctor + rejestr + `warstwy.mjs` + `izolacja.mjs` + dziennik | bez projektu: bramka poziomu 1; kod wyjścia 1 blokuje |
| `asf audit` | `audyt.mjs` + `kontekst.mjs` | dziennik sesji i załadowane instrukcje |
| `asf upgrade [--wersja]` | `install.mjs` | zapisuje `previous_version` w rejestrze |
| `asf rollback` | `install.mjs --wersja <previous_version>` | odmowa, gdy nie ma do czego wracać |

CLI nie zawiera własnej logiki poza `status`: to warstwa nad skryptami, które zostają samodzielne.

## Bramka poziomu 1 (plan kursu) i jak jest sprawdzana

| Warunek z planu | Dowód sprawdzany przez `asf status` |
|---|---|
| dwa niezależne repozytoria projektów | ≥ 2 wpisy w rejestrze, każdy katalog jest własnym repozytorium Git (4: sklep, magazyn, zamowienia, platnosci) |
| launcher wybiera projekt i konfigurację | `launch --check` przechodzi dla każdego projektu; projekty z kluczem zgłoszeń |
| analityk, developer, reviewer i tester wykonują lokalne zadanie | cztery karty ról w paczce `asf-profil-java`; dziennik sesji z `SubagentStop` wszystkich czterech ról |
| podstawowe uprawnienia | fabryka ma zakazy i zezwolenia; odmowa z góry wygrywa (E015) |
| self-review od pierwszej demonstracji | `kontrakty/reviewer.json`, procedura delegowania kończy się reviewerem, hook `kontrakt-wyjscia` |

Warunki z planu są opisowe; powyższa tabela mówi wprost, który dowód uznaję za spełnienie którego.

## Pod spodem: polecenia pluginów z dokumentacji

`upgrade` i `rollback` to instalacja paczek z innego katalogu i odinstalowanie poprzednich (`claude plugin install … --scope project`, `claude plugin uninstall …`, [cli-reference](https://code.claude.com/docs/en/plugins/cli-reference)). `claude plugin update` nie zmieniłby wersji, bo nasz katalog ma wersję w nazwie i oferuje jedną.

## Jak powtórzyć

```powershell
cd orchestrator
node scripts/asf.mjs
node scripts/asf.mjs status
node scripts/asf.mjs select PLAT-1
node scripts/asf.mjs run PLAT-1 --check
node scripts/asf.mjs upgrade platnosci-demo --wersja 0.15.0   # zepsuje testy (celowo)
node scripts/asf.mjs rollback platnosci-demo
```

## Rozbieżności z planem kursu

- Plan proponował tag `v0.1.0` na koniec poziomu 1; orkiestrator wydaje wersję w każdym odcinku od E004 (ADR 0003), więc poziom zamyka 0.15.1. Tag `E016` w monorepo jest znacznikiem bramki.
- Nazwa `asf` zamiast `orchestrator`; brak `team list`, `guardian check` i `run <workflow>` (workflow engine to E018).
- `asf run PLAT-2` o 14:30 to krótka sesja bez zespołu (sprawdzenie, czy testy się uruchamiają), nie pełne zadanie; pełne PLAT-2 poszło po rollbacku.

## Ćwiczenie

Zapisz swój własny dzień pracy z agentami jako listę poleceń z godzinami. Jeśli któreś z nich to dziś „otwórz plik i popraw ręcznie”, to jest kandydat na następne podpolecenie Twojego CLI. Potem spróbuj `upgrade` na wersję, która coś psuje, i sprawdź, ile trwa powrót.

## Ponowny przebieg 24.12.2026 (wersja 2 filmu, nagrania prawdziwego ekranu)

Cały dzień został powtórzony od zera na tym samym stanie repozytoriów (orkiestrator 0.14.0 → 0.15.0 → 0.14.0). Film pokazuje ten przebieg. Wyniki są takie same jak 3.12, różnią się tylko liczby zależne od sesji:

| Krok | 3.12 | 24.12 |
|---|---|---|
| PLAT-1, zespół czterech ról | 4 testy, 57 s + 124 s | 4 testy, 48 s + 134 s |
| `asf audit platnosci-demo` | 33 ok, 2 błędy | 34 ok, 1 błąd |
| PLAT-2 po `rollback` | 5 testów, 55 s + 118 s | 5 testów, 59 s + 127 s |
| `asf status` | bramka poziomu 1 PASS | PASS, exit 0 |

Zlecenie w kroku awarii nazywa narzędzie Bash wprost („Uruchom testy projektu narzędziem Bash…”), bo obecny Claude Code na Windows potrafi sięgnąć po narzędzie PowerShell.
