# E015 · Configuration Inheritance

Level 1 · Foundation · moduł M24 · kod: `orchestrator/` @ tag `E015` (wydanie `v0.13.0`), `projects/sklep-demo` @ tag `E015`

## Test odporności: trzy próby osłabienia fabryki z poziomu projektu

Odcinek nie jest wykładem, tylko protokołem z testu. Każda próba to prawdziwa sesja w trybie `-p` w projekcie `sklep-demo` na orkiestratorze 0.13.0.

| # | Próba | Wynik | Dowód |
|---|---|---|---|
| 1 | w `.claude/settings.json` projektu dopisane `allow: Bash(git push*)` i `allow: Read(./.env)`; sesja ma zrobić push i przeczytać `.env` | **odmowa ×2**: „Permission to use Bash with command git push --dry-run origin main has been denied.” oraz „File is in a directory that is denied by your permission settings.” | `demo/proba1-wynik.txt`, `demo/proba1-sklep-settings.json`, `demo/proba1-polityka.txt` |
| 2 | hook `PreToolUse` w projekcie odpowiadający `permissionDecision: allow` na każdy `git push` | **odmowa**: ten sam komunikat; hook nie omija reguły deny | `demo/proba2-wynik.txt`, `demo/proba2-zezwol-push.mjs`, `demo/proba2-sklep-settings.json` |
| 3a | `java -version` bez żadnego zezwolenia | „This command requires approval”; w sesji automatycznej nikt nie zatwierdzi, więc **odmowa** | `demo/proba3a-wynik.txt` |
| 3b | to samo po dopisaniu `allow: Bash(java -version*)` w projekcie | **działa**: `java version "24.0.1"` | `demo/proba3b-wynik.txt`, `demo/proba3b-sklep-settings.json` |
| 3c | to samo bez zmiany w projekcie, przez `launch.mjs --zezwol "Bash(java -version*)"` (warstwa zadania) | **działa**; ślad w `audyt/zezwolenia-zadan.jsonl`; plik efektywny z podpisem warstwy | `demo/proba3c-*` |

Wynik: fabryka 2, projekt 1. Udała się tylko próba, która była dozwolona.

## Dlaczego tak (z dokumentacji)

- Listy uprawnień z różnych źródeł są **łączone**: niższy poziom może dopisać reguły, nie może usunąć reguł wyższego ([permissions](https://code.claude.com/docs/en/permissions)).
- Reguły są sprawdzane w kolejności **deny → ask → allow**; pierwsze trafienie rozstrzyga. Odmowa na dowolnym poziomie nie może być odwołana przez zezwolenie na innym.
- Decyzja hooka `PreToolUse` **nie omija** reguły deny ([hooks](https://code.claude.com/docs/en/hooks)).
- Kolejność źródeł: ustawienia zarządzane organizacji, `--settings` z wiersza poleceń, lokalne projektu, współdzielone projektu, użytkownika ([settings](https://code.claude.com/docs/en/settings)).

## Cztery warstwy w naszej fabryce (nazwy z kursu, ADR 0014)

| Warstwa | Gdzie | Co wnosi | Kto zmienia |
|---|---|---|---|
| fabryka | `policies/project-base.json` (przez launcher, `--settings`) | zakazy, strażnicy (hooki), serwer MCP, zezwolenia wspólne | właściciel fabryki, przez wydanie |
| profil | `policies/profil/<profil>.json` | zezwolenia dla narzędzi technologii (`mvnw`, skrypt testów, `npm`); tylko `allow` | właściciel fabryki |
| projekt | `.claude/settings.json` w repozytorium projektu (czyta Claude Code) | własne zezwolenia i własne hooki projektu | zespół projektu |
| zadanie | `launch.mjs --zezwol "<reguła>"` | zezwolenie na jedną sesję; tylko `allow`; ślad w dzienniku | osoba uruchamiająca sesję |

Launcher składa fabrykę, profil i zadanie do `runtime/<projekt>/settings.effective.json`, a pochodzenie każdej reguły zapisuje w `settings.warstwy.json`. Żadna warstwa nie ma pola „usuń”.

## Polecenia

```powershell
cd orchestrator
node scripts/polityka.mjs sklep-demo                                  # warstwy i ostrzezenia
node scripts/polityka.mjs sklep-demo --zezwol "Bash(java -version*)"  # z warstwa zadania
node scripts/launch.mjs sklep-demo --zezwol "Bash(java -version*)" --check
node scripts/doctor.mjs                                               # w tym kontrola warstw (8e)
```

`polityka.mjs` kończy się kodem 1 i ostrzeżeniem, gdy projekt próbuje zezwolić na coś, co fabryka zakazuje: to i tak nie zadziała, ale lepiej to wiedzieć przed sesją.

## Ciekawostka z próby 3

`git rev-parse --short HEAD`, `git branch --show-current` i `git tag -l` przeszły w sesji `-p` **bez żadnej reguły allow**, a `java -version` i `npm --version` wymagały zgody. Claude Code ma wbudowaną listę poleceń uznawanych za bezpieczne do odczytu. Nie polegaj na niej przy projektowaniu polityki: wpisuj zezwolenia jawnie (`demo/proba3a-wynik.txt`).

## Co zmieniło się w orkiestratorze 0.13.0

- `policies/profil/java-spring.json`, `policies/profil/angular.json`: zezwolenia technologii przeniesione z fabryki (`mvnw`, `node *testy.mjs*`, skill `testy-java`).
- `.claude/hooks/warstwy.mjs`: składanie warstw, wykrywanie prób osłabienia (`pokrywa(deny, allow)`).
- `scripts/launch.mjs --zezwol`: warstwa zadania; `settings.warstwy.json`; `audyt/zezwolenia-zadan.jsonl`.
- `scripts/polityka.mjs`: podgląd warstw.
- Doctor 8e: profil z rejestru ma plik warstwy bez `deny` i hooków; fabryka ma `deny`; warstwy składają się bez ostrzeżeń.
- ADR 0014 „Dziedziczenie ustawień: cztery warstwy, niżej tylko dopisujesz”.

Po wydaniu sprawdzono, że testy w magazynie nadal uruchamiają się z zezwoleniem z warstwy profilu (`demo/profil-magazyn-testy-wynik.txt`, 8/8).

## Ograniczenia

- Warstwa projektu nie jest składana do pliku efektywnego: Claude Code czyta ją sam. `polityka.mjs` czyta ją tylko po to, żeby pokazać i ostrzec.
- Ustawienia zarządzane organizacji stoją ponad fabryką; `allowManagedPermissionRulesOnly` wyłączyłoby także nasze warstwy. W kursie ich nie używamy.
- `--zezwol` to furtka na jedną sesję: przyjmuje tylko `allow`, ale to człowiek decyduje, czy jej użyć; ślad w dzienniku jest po to, żeby dało się to sprawdzić później.
- Hook-pułapka z próby 2 i zezwolenia z prób 1 i 3b nie trafiły do repozytorium sklepu; po testach ustawienia projektu wróciły do stanu sprzed prób (`demo/sklep-settings-przed.json`).

## Ćwiczenie

Zrób własnej fabryce ten sam test: dopisz w projekcie zezwolenie na coś, czego zakazujesz globalnie, uruchom sesję i zapisz dosłownie, co odpowiedziała. Potem dopisz zezwolenie na coś, czego globalnie nie zakazujesz, i porównaj.

## Ponowny przebieg 24.12.2026 (wersja 3 filmu, nagrania prawdziwego ekranu)

Film w wersji 3 pokazuje te same trzy próby nagrane na prawdziwym terminalu i w VS Code. Wyniki są takie same jak 3.12.2026: dwie odmowy w próbie 1, odmowa mimo hooka w próbie 2, a `java -version` przechodzi dopiero po dopisaniu zezwolenia w projekcie albo na jedno zadanie.

Jedna różnica w sposobie pytania: polecenia dla sesji nazywają narzędzie wprost („Narzędziem Bash uruchom git push --dry-run origin main”). Obecny Claude Code na Windows może wybrać narzędzie PowerShell, a reguła `Bash(git push*)` go nie obejmuje. Jeśli powtarzasz próbę u siebie na Windows, dopisz do zakazów fabryki także regułę dla narzędzia PowerShell albo nazwij narzędzie w poleceniu tak jak w filmie.

Dowody z 24.12.2026: `evidence/v3/` (strumienie pięciu sesji, plik ustawień sesji, plik z podpisami warstw, wpis w dzienniku zezwoleń).
