# E002 · Struktura katalogów

Level 1 · Foundation · moduł M02 · repozytorium: `orchestrator/` @ tag `E002`

## Pytanie odcinka

**Co w repozytorium orkiestratora jest czyje?** Od tego zależy, co trafia do Gita, co widzą inni i co przestanie działać, gdy konfiguracja się zepsuje.

## Mapa

Poza `.claude/` Claude Code czyta natywnie także pliki w korzeniu: `CLAUDE.md`, `CLAUDE.local.md`, `AGENTS.md`, `.mcp.json`. Własne `claude doctor` i `/status` diagnozują konfigurację Claude Code; „doctor” z kursu sprawdza nasze konwencje.
 własności

| Plik / katalog | Właściciel | Git |
|---|---|---|
| `.claude/` (settings, rules, hooks, agents, skills) | Claude Code: jedyne miejsce, które rozumie sam z siebie | — |
| `.claude/settings.json` | zespół: wspólne uprawnienia i hooki | tak |
| `.claude/settings.local.json` | ty: eksperymenty w tym projekcie | nie (`.gitignore`) |
| `.claude/rules/*.md` bez nagłówka | zespół; ładowane zawsze | tak |
| `.claude/rules/*.md` z `paths:` | zespół; ładowane po dotknięciu pasującego pliku | tak |
| `CLAUDE.md` | zespół: instrukcje projektu | tak |
| `scripts/`, `registry/`, `docs/` | nasza konwencja, opisana w `CLAUDE.md` | tak |

Zasada: katalog powstaje wtedy, gdy odcinek go używa. Po E002 są trzy.

## Doctor

`node scripts/doctor.mjs`: VERSION (SemVer), CLAUDE.md (≤ 200 linii, importy), settings.json (JSON + skrypty hooków przez `node --check`), rules (`paths` niepuste), `.mcp.json`, `.gitignore` (settings.local.json), katalogi. PASS / WARN / FAIL; FAIL → exit 1. `--kontekst` → jedna linia dla hooka `SessionStart` (stdout trafia do kontekstu sesji).

## Demo z odcinka (to samo zadanie, dwie konfiguracje)

Zadanie: „Dodaj do scripts/doctor.mjs kontrolę nr 8: plik README.md musi istnieć. Zastosuj zasady obowiązujące dla skryptów i podaj, co sprawdziłeś.”

| Konfiguracja | Co się stało | Dowód |
|---|---|---|
| zepsuty JSON (przecinek) | `node scripts/doctor.mjs` wymaga zgody mimo allow; edycja przechodzi; raport: „nie jest zweryfikowana przez uruchomienie” | `demo/run-n-zepsute.demo.json`, `demo/doctor-fail.txt` |
| poprawna | reguła `skrypty.md` (paths) weszła po Read `scripts/doctor.mjs`; doctor przed i po (15 PASS); raport z tym, czego nie sprawdzono | `demo/run-p-poprawne.demo.json`, `demo/run-p-doctor.patch`, `demo/doctor-po-zadaniu.txt` |

Wniosek: zepsuty `settings.json` wyłącza cały plik: znikają `allow`, `deny` i hooki. Claude Code mówi o tym, ale cicho: dialog „Settings Error” w sesji interaktywnej, komunikat na stderr w trybie `-p` (dowód: `demo/v4/zepsuty-json-stderr.txt`), lista w `/status` i `claude doctor` („Invalid settings”, dowód: `demo/v4/zepsuty-json-claude-doctor.txt`). W skrypcie i w pipeline nikt tego stderr nie czyta. Dlatego doctor sprawdza plik pierwszy. Folder orkiestratora był zaufany (`demo/v4/trust-orchestrator.txt`), więc brak trustu nie jest drugą przyczyną. Errata v4 (26.11.2026), źródła: `docs-check.md`.

## Ćwiczenie

Zobacz [exercise.md](exercise.md).

## Ponowny przebieg 24.12.2026 (wersja 5 filmu, nagrania prawdziwego ekranu)

Film w wersji 5 pokazuje szkielet, `doctor` i obie sesje nagrane od nowa na prawdziwym terminalu i w VS Code, na stanie repozytorium z tagu `E002`. Wynik jest ten sam: przy zepsutym `settings.json` sesja startuje bez ustawień, a `doctor` pokazuje FAIL; na poprawnym pliku działa hook SessionStart i polityka.

Co się różni, jeśli powtarzasz demo u siebie:

- Zlecenie ma dopisek „Polecenia uruchamiaj narzędziem Bash, każde osobno.” Bez niego obecny model na Windows sięga po narzędzie PowerShell albo łączy polecenia w jedno.
- Poza `node --check` zgody wymaga też złożone polecenie `node scripts/doctor.mjs; echo "exit=$?"`. Odrzuca je sam Claude Code jako polecenie wieloczłonowe.
- Przy zepsutym `settings.json` przebieg `claude -p` nie wypisał 24.12 niczego na stderr. W filmie nie ma już zdania o komunikacie na stderr w demo; w części pojęciowej to zdanie zostało i nie udało się go dziś potwierdzić. Najpewniejszym sposobem wykrycia zepsutego pliku jest `node scripts/doctor.mjs`.
