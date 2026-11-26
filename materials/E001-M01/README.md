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
| Tryby uprawnień | `default` (pyta), `acceptEdits` (edycje bez pytania, polecenia nadal pytają), `plan` (tylko czyta), `bypassPermissions` (nic nie pyta, tylko w izolacji) |
| Kontekst | `/context` co zajmuje miejsce · `/compact <na czym się skupić>` streszczenie · `/clear` od zera. Streszczenie zachowuje prośby i kluczowy kod, może zgubić szczegółowe instrukcje z początku. CLAUDE.md wraca z dysku. |
| CLAUDE.md | kolejność: zarządzany → `~/.claude/CLAUDE.md` → `./CLAUDE.md` → `./CLAUDE.local.md` (+ `.claude/rules/*.md`). Sklejane, nie nadpisywane. **To kontekst, nie wymuszona konfiguracja.** |
| settings.json | pierwszeństwo: managed > `--settings` > `.claude/settings.local.json` > `.claude/settings.json` > `~/.claude/settings.json`; `permissions.allow` się sumują |
| Hook | deterministyczny kod w zdarzeniu cyklu życia (np. `PreToolUse`). **exit 2 = blokada** (stderr trafia do modelu), exit 0 = przepuść, **exit 1 = błąd hooka, nie blokada**. PostToolUse nie blokuje. |
| Subagent | własne okno kontekstu, prompt i narzędzia; do rodzica wraca tylko podsumowanie |
| Skill | `SKILL.md` z procedurą; w kontekście zawsze tylko opis, treść ładuje się na żądanie (progressive disclosure) |
| MCP | standard podłączania zewnętrznych narzędzi i danych; transporty stdio / http; zakresy local / project / user |
| Dobór | decyzja wymaga rozumowania → agent lub skill · reguła ma być nieomijalna → hook · dane poza repo → MCP |

## Demo z odcinka (projekt `sklep-demo`, repozytorium `asf-projects`)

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
- `acceptEdits` nie zwalnia z pytań o polecenia; dozwolone polecenia wpisz do `permissions.allow`.
