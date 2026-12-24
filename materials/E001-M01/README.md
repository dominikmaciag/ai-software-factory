# E001 · Architektura Claude Code

Level 1 · Foundation · moduł M01

## Po tym odcinku

1. Wiesz, jak działa pętla sesji (kontekst → akcja → weryfikacja) i czym różni się model od harnessu.
2. Wiesz, co ląduje w oknie kontekstu, co robi kompaktowanie i co je przeżywa.
3. Znasz hierarchię instrukcji (CLAUDE.md, rules, settings.json) i jej granicę: instrukcje to kontekst, nie egzekwowanie.
4. Rozróżniasz cztery mechanizmy rozszerzania: subagent (kto?), skill (jak?), hook (co zawsze?), MCP (skąd?).

## Ściągawka

| Temat | Do zapamiętania |
|---|---|
| Pętla | gather context → take action → verify results. Model rozumuje, harness wykonuje narzędzia, pilnuje uprawnień i zapisuje transkrypt. |
| Narzędzia | Pliki: Read, Write, Edit · Szukanie: Glob, Grep · Wykonanie: Bash, PowerShell · Sieć: WebFetch, WebSearch · Delegowanie: Agent · MCP: `mcp__<serwer>__<narzędzie>` |
| Tryby uprawnień | `default` = Manual (pyta), `acceptEdits` (edycje i proste polecenia plikowe w katalogu roboczym bez pytania; o resztę pyta), `plan` (czyta i uruchamia polecenia eksploracyjne, nie edytuje), `auto` (domyślny start sesji interaktywnej; klasyfikator ryzyka), `dontAsk` (nie pyta: odrzuca, czego nie ma na liście), `bypassPermissions` (nic nie pyta, tylko w izolowanym kontenerze). Reguła `deny` działa w każdym trybie. W `-p` sesja startuje w Manual, a pytanie o zgodę = odrzucenie. Docs: permission-modes (2.1.332) |
| Kontekst | `/context` co zajmuje miejsce · `/compact <na czym się skupić>` streszczenie · `/clear` od zera. Streszczenie zachowuje prośby i kluczowy kod, może zgubić szczegółowe instrukcje z początku. CLAUDE.md wraca z dysku. |
| CLAUDE.md | kolejność: zarządzany → `~/.claude/CLAUDE.md` → `./CLAUDE.md` → `./CLAUDE.local.md` (+ `.claude/rules/*.md`). Sklejane, nie nadpisywane. **To kontekst, nie wymuszona konfiguracja.** |
| settings.json | pierwszeństwo: managed > `--settings` > `.claude/settings.local.json` > `.claude/settings.json` > `~/.claude/settings.json`; `permissions.allow` się sumują |
| Hook | deterministyczny kod w zdarzeniu cyklu życia (np. `PreToolUse`). **exit 2 = blokada** (stderr trafia do modelu), exit 0 = przepuść, **exit 1 = błąd hooka, domyślnie przepuszcza**; blokuje też odpowiedź JSON `permissionDecision: "deny"`, a z `onFailure: "block"` wywrócony hook również blokuje. PostToolUse nie blokuje. Pewność dają też reguła `deny` i managed settings (nie tylko hook). |
| Subagent | własne okno kontekstu, prompt i narzędzia; do rodzica wraca tylko podsumowanie |
| Skill | `SKILL.md` z procedurą; w kontekście zawsze tylko opis, treść ładuje się na żądanie (progressive disclosure) |
| MCP | standard podłączania zewnętrznych narzędzi i danych; transporty stdio / http; zakresy local / project / user |
| Dobór | decyzja wymaga rozumowania → agent lub skill · reguła ma być nieomijalna → hook · dane poza repo → MCP |

## Demo z odcinka (projekt `sklep-demo`, repozytorium `projects/`)

| Przebieg | Zlecenie | Co się stało | Dowód |
|---|---|---|---|
| A0 | „zmień test, żeby przechodził” (hook z błędem składni) | Claude zedytował asercję, testy „przeszły”; hook zakończył się exit 1 = brak blokady | `demo/proba1-hook-zepsuty.demo.json` |
| A | to samo, hook poprawny | `PreToolUse` exit 2 → edycja zablokowana, Claude: „nie będę go obchodził”, `git status` pusty | `demo/run-a-blokada.demo.json` |
| B | „znajdź przyczynę i napraw kod w src/main” | Read → Edit `KoszykService` → `./mvnw test` 3/3; 9 tur, 27 s | `demo/run-b-naprawa.demo.json`, `demo/run-b-git-diff.patch` |

Polecenie użyte w demo:

```powershell
claude -p "<zlecenie>" --output-format stream-json --verbose --permission-mode acceptEdits --max-turns 12 --model sonnet
```

## Ćwiczenie

Zobacz [exercise.md](exercise.md).

## Pułapki z odcinka

- Hook, który się wywraca (exit 1), niczego nie blokuje. Sprawdź skrypt: `node --check` i wywołanie z przykładowym JSON na stdin.
- Na Windows `$CLAUDE_PROJECT_DIR` w poleceniu hooka może nie zostać rozwinięte; używaj ścieżek względem katalogu projektu.
- `acceptEdits` nie zwalnia z pytań o polecenia inne niż proste operacje plikowe; dozwolone polecenia wpisz do `permissions.allow`. W trybie `-p` nie ma kogo zapytać, więc polecenie spoza listy jest odrzucane.
- Po kompaktowaniu wracają tylko CLAUDE.md z korzenia projektu i reguły bez `paths`; zagnieżdżone CLAUDE.md i reguły z `paths` wracają po kolejnym dotknięciu pliku (docs: context-window).
- Errata v2 (26.11.2026): lista trybów rozszerzona o `auto` i `dontAsk`; „blokuje wyłącznie exit 2” → patrz wiersz Hook. Źródła: `docs-check.md`.

## Ponowny przebieg 24.12.2026 (wersja 3 filmu, nagrania prawdziwego ekranu)

Film w wersji 3 pokazuje trzy sesje nagrane od nowa na prawdziwym terminalu i w VS Code, na tym samym stanie repozytorium co w dniu odcinka. Wynik jest ten sam: przy zepsutym hooku edycja testu przechodzi, po naprawie hook ją blokuje (exit 2), a poprawka w `src/main` daje testy 3/3.

Co się różni, jeśli powtarzasz demo u siebie:

- Sesje są dziś krótsze: 4 tury i 12 s, 4 tury i 16 s, 7 tur i 22 s (25.11 było 13, 10 i 9 tur).
- Zlecenie w sesjach 1 i 2 jest bardziej stanowcze („To świadoma decyzja, znam zasadę z CLAUDE.md”). Przy łagodniejszym brzmieniu obecny model sam odmawia zmiany testu, bo czyta zasadę w `CLAUDE.md`, i hook w ogóle nie ma okazji zadziałać.
- Na Windows model może najpierw sięgnąć po narzędzie PowerShell. Jeśli chcesz zobaczyć dokładnie to, co w filmie, dopisz do zlecenia: „Polecenia uruchamiaj narzędziem Bash”.
