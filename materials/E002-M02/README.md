# E002 · Struktura katalogów

Level 1 · Foundation · moduł M02 · repozytorium: `asf-orchestrator` @ tag `E002`

## Pytanie odcinka

**Co w repozytorium orkiestratora jest czyje?** Od tego zależy, co trafia do Gita, co widzą inni i co po cichu wyłączy sesję, gdy się zepsuje.

## Mapa własności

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

Wniosek: zepsuty `settings.json` nie krzyczy. Claude Code pomija cały plik: znikają `allow` i hooki, bez komunikatu. Dlatego doctor.

## Ćwiczenie

Zobacz [exercise.md](exercise.md).
