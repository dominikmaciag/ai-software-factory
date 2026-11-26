# E003 · Multi-Project Architecture

Level 1 · Foundation · moduł M19 · repozytoria: `asf-orchestrator` @ `E003`, `asf-projects` @ `E003-start`

## Po tym odcinku

1. Masz dwa niezależne projekty (`sklep-demo`, `magazyn-demo`), każdy z własnym Gitem, testami i cyklem życia.
2. Masz rejestr projektów i launcher, który uruchamia Claude Code w wybranym projekcie z polityką orkiestratora, bez kopiowania plików.
3. Masz dowód z obu stron: sesja bez launchera nie wie nic o orkiestratorze, sesja z launchera dostaje jego stempel i uprawnienia.

## Ściągawka

| Temat | Do zapamiętania |
|---|---|
| Dziedziczenie | Claude Code czyta konfigurację z katalogu roboczego w górę. Sąsiednie repozytorium (orkiestrator) nie istnieje dla sesji w projekcie. |
| Drogi obejścia (plan, sekcja 3) | plugin (E011) · **launcher + `--settings`** (E003) · jawna konfiguracja Agent SDK (E017). Zawsze: zweryfikuj efektywne ustawienia. |
| Rejestr | `registry/projects.yaml`: `id → path, profile, orchestrator_version`. Format własny, parser bez bibliotek. |
| Polityka bazowa | `policies/project-base.json`: allow/deny dla każdego projektu + hook `SessionStart` ze stemplem; `${ORCHESTRATOR}` → ścieżka absolutna (hook uruchamia się w katalogu projektu). |
| Launcher | `node scripts/launch.mjs <id> [--check] [-- <argumenty claude>]`: rejestr → polityka + `.claude/settings.json` projektu (listy sumowane, hooki sumowane) → `../runtime/<id>/settings.effective.json` → `claude --settings <plik>` w katalogu projektu. Nieznany projekt / brak ścieżki → exit 2. |
| Efektywne ustawienia | plik w `runtime/` (poza Git), który można otworzyć i porównać między projektami |
| Stempel sesji | stdout hooka `SessionStart` trafia do kontekstu: `[orkiestrator v0.0.1] projekt: … (profil) · runtime: …` |
| Zaufanie do folderu | dotyczy `.claude/settings.json` projektu („workspace has not been trusted” → allow ignorowane); `--settings` z launchera działa niezależnie. Osobna warstwa bezpieczeństwa. |
| Cykle życia | projekt: własne branche, tagi, wydania; orkiestrator: SemVer, tagi (E004: pinning wersji w rejestrze) |

## Demo z odcinka

| Sesja / polecenie | Co się stało | Dowód |
|---|---|---|
| `claude -p` w sklep-demo, bez launchera | „O orkiestratorze nie wiem praktycznie nic”, w kontekście tylko CLAUDE.md sklepu | `demo/run-a-bez-launchera.demo.json` |
| `launch.mjs sklep-demo -- -p …` | stempel orkiestratora w kontekście; `./mvnw test` bez pytania (allow z polityki); exit 1 (znany błąd koszyka) | `demo/run-b-launcher-sklep.demo.json`, `demo/settings.effective.sklep-demo.json` |
| `launch.mjs magazyn-demo -- -p …` | stempel; `./mvnw test` → BUILD SUCCESS 3/3, exit 0 | `demo/run-c-launcher-magazyn.demo.json`, `demo/settings.effective.magazyn-demo.json` |
| `doctor`, `launch --check`, `launch sklep` | 18 PASS; efektywne 10 allow / 3 deny / 2 hooki; nieznany projekt → exit 2 | `demo/doctor-ok.txt`, `demo/launch-check.txt`, `demo/launch-nieznany.txt` |
| zła ścieżka w rejestrze | doctor FAIL exit 1; launcher exit 2 | `demo/doctor-fail-registry.txt`, `demo/launch-zla-sciezka.txt` |

## Ćwiczenie

Zobacz [exercise.md](exercise.md).

## Pułapki

- `spawnSync(..., { shell: true })` na Windows: argumenty ze spacjami trzeba cytować samemu, inaczej prompt ucina się na pierwszym słowie (to się nam przydarzyło).
- Hook w polityce ze ścieżką względną wskaże plik w projekcie, którego tam nie ma → exit 1 → brak efektu bez komunikatu.
- Polecenia złożone (`./mvnw test; echo $?`) wymagają osobnej zgody nawet przy allow dla `./mvnw*`.
