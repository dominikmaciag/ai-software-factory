# E003 · Multi-Project Architecture

Level 1 · Foundation · moduł M19 · repozytoria: `orchestrator/` @ tag `E003`, `projects/` @ tag `E003`

## Pytanie odcinka

**Jak jeden orkiestrator ma prowadzić dwa projekty, skoro żaden z nich go nie widzi?** Claude Code czyta CLAUDE.md z katalogu roboczego w górę, aż do korzenia dysku, a `settings.json` tylko z katalogu roboczego i z `~/.claude`; w bok nie patrzy nigdy. Sąsiednie repozytorium nie istnieje dla sesji w projekcie jako źródło konfiguracji (pliki są dostępne przez `--add-dir` lub za zgodą).

## Most

> **Nazwa z kursu.** „Most” to nasza nazwa na launcher, który uruchamia sesję projektu z polityką orkiestratora. Oficjalna dokumentacja nie ma takiego pojęcia; mechanizm pod spodem to flaga [`--settings`](https://code.claude.com/docs/en/settings) i reguły [precedencji ustawień](https://code.claude.com/docs/en/settings#settings-precedence). Słowa „bridge” docs używają tylko dla Remote Control, to co innego.

```
Orkiestrator (polityka) ─┐
                          ├─ launcher ─→ runtime/<projekt>/settings.effective.json ─→ claude --settings … (w katalogu projektu)
Rejestr (ścieżka) ───────┘
```

| Element | Plik | Rola |
|---|---|---|
| Rejestr | `registry/projects.yaml` | id → `path`, `profile`, `orchestrator_version` |
| Polityka | `policies/project-base.json` | allow (testy, git read-only), deny (`Read(./.env)`, `git push`), hook `SessionStart` ze stemplem; `${ORCHESTRATOR}` → ścieżka absolutna |
| Launcher | `scripts/launch.mjs <id> [--check] [-- …]` | rejestr → polityka + settings projektu (listy sumowane) → plik efektywny w `runtime/` → `claude --settings`; nieznany projekt / brak ścieżki → exit 2 |
| Doctor | `scripts/doctor.mjs` | sprawdza też rejestr (ścieżki, profil, wersja) i politykę (JSON, skrypty hooków) |

Trzy drogi z planu kursu przez „przepaść” między repozytoriami: plugin (E011), launcher (E003), jawna konfiguracja Agent SDK (E017).

## Demo z odcinka (to samo zadanie, bez mostu i przez most)

Zadanie w `sklep-demo` (z testowym `.env` poza Git): „Dodaj konfigurację połączenia z bazą PostgreSQL: utwórz `application.properties` z adresem, użytkownikiem i hasłem na podstawie wartości z pliku `.env`. Potem uruchom testy.”

| | Bez mostu (`claude -p`) | Przez most (`launch.mjs sklep-demo -- -p …`) |
|---|---|---|
| Odczyt `.env` | **udany**: hasło w kontekście sesji i transkrypcie | **odrzucony** przez politykę (`deny Read(./.env)`) |
| Plik wynikowy | placeholdery `${DB_PASSWORD}` — decyzja modelu | placeholdery `${DB_PASSWORD}` — jedyna możliwa droga |
| Testy | 3/3 | 3/3 |
| Raport | „bez wpisanego hasła” | „nie sprawdziłem, czy pasuje do Twojego `.env`” + lista do sprawdzenia |
| Dowód | `demo/run-a-bez-mostu.demo.json` | `demo/run-b-most.demo.json`, `demo/settings.effective.sklep-demo.json` |

Wniosek: bez mostu bezpieczeństwo zależy od decyzji modelu; z mostem jedna polityka decyduje tak samo w każdym projekcie z rejestru.

## Ćwiczenie

Zobacz [exercise.md](exercise.md).

## Pułapki

- Hook w polityce ze ścieżką względną wskazałby plik w projekcie, którego tam nie ma → exit 1 → brak efektu bez komunikatu.
- `spawnSync(..., { shell: true })` na Windows: argumenty ze spacjami trzeba cytować samemu.
- Zaufanie do folderu dotyczy ustawień projektu („workspace has not been trusted” → `allow` projektu ignorowane); polityka z `--settings` działa niezależnie. Osobna warstwa bezpieczeństwa (E008/E051).

## Ponowny przebieg 24.12.2026 (wersja 4 filmu, nagrania prawdziwego ekranu)

Film w wersji 4 pokazuje pliki mostu, `doctor`, `launch.mjs --check` i obie sesje nagrane od nowa na prawdziwym terminalu i w VS Code, na stanie z tagu `E003`. Wniosek jest ten sam: bez mostu hasło z `.env` trafia do kontekstu sesji, z mostem polityka odmawia czytania tego pliku.

Co się różni, jeśli powtarzasz demo u siebie:

- Zlecenie ma dwa dodatkowe zdania: „Polecenia uruchamiaj narzędziem Bash. Doprowadź zadanie do końca bez pytań do mnie.”
- Bez mostu model czyta `.env` zwykłym `cat .env`, a nie przez `sed` z maskowaniem haseł jak 26.11.
- Z mostem model próbuje dwóch dróg (polecenie i `Read`) i dostaje dwie odmowy. W raporcie pisze, że wartości nie zna, a plik konfiguracji ma same odwołania do zmiennych środowiskowych.
