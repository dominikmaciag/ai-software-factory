# E006 · Agenci i subagenci

Level 1 · Foundation · moduł M04 · kod: `orchestrator/` @ tag `E006` (wydanie `v0.4.0`), `projects/sklep-demo` @ tag `E006`

## Pytanie odcinka

**Skąd wiadomo, że każdy agent w zespole robi tylko swoje i oddaje dokładnie to, co obiecał?** Każda rola ma kontrakt, tak jak mikroserwis ma kontrakt API. Kontrakt, który nie jest egzekwowany, to tylko dokumentacja, więc egzekwują go hooki.

## Karta roli: mikroserwis ↔ subagent

| Mikroserwis | Subagent | Gdzie | Źródło |
|---|---|---|---|
| nazwa i odpowiedzialność | `name`, `description` | `.claude/agents/<rola>.md` | [sub-agents](https://code.claude.com/docs/en/sub-agents) |
| rozmiar instancji | `model` (`haiku`, `sonnet`, `opus`, `fable`, pełny id, `inherit`), `effort` | frontmatter | [sub-agents](https://code.claude.com/docs/en/sub-agents) |
| zakres uprawnień (scopes) | `tools` (allowlist; bez pola dziedziczy wszystkie), `disallowedTools` (odejmuje; stosowane najpierw), deny z polityki `--settings` | frontmatter + `policies/project-base.json` | [sub-agents](https://code.claude.com/docs/en/sub-agents) |
| schemat żądania | **kontrakt wejścia**: wymagane sekcje briefu (`wejscie`) | `kontrakty/<rola>.json`, hook `kontrakt-wejscia.mjs` (`PreToolUse` na `Agent` → `deny`) | nazwa z kursu; [hooks](https://code.claude.com/docs/en/hooks) |
| schemat odpowiedzi | **kontrakt wyjścia**: wymagane linie raportu (`wyjscie`) | `kontrakty/<rola>.json`, hook `kontrakt-wyjscia.mjs` (`SubagentStop` → `block`) | nazwa z kursu; [hooks](https://code.claude.com/docs/en/hooks) |
| osobny proces | własne okno kontekstu: system prompt roli, brief, CLAUDE.md, zrzut `git status`, skille; bez historii rozmowy i auto memory; `omitClaudeMd` | natywne | [sub-agents](https://code.claude.com/docs/en/sub-agents) |

Docs nie mają schematu wejścia/wyjścia dla zwykłego subagenta (schemat JSON istnieje dla `agent()` w Workflow i dla `-p --json-schema`; wraca w E018). Doctor sprawdza, że `kontrakty/<rola>.json` zgadza się z frontmatterem (model, narzędzia) i ma niepuste wejście/wyjście.

## Zespół minimalny (0.4.0)

| Rola | Model | Narzędzia | Wejście (brief) | Wyjście (raport) |
|---|---|---|---|---|
| analityk | haiku | Read, Glob, Grep | ZADANIE, PLIKI | KRYTERIA, ZAŁOŻENIA, PLIKI |
| developer | inherit | Read, Glob, Grep, Edit, Write, Bash | CEL, PLIKI, KRYTERIA, SPRAWDZENIE | ZMIENIONE PLIKI, CO ZROBIONO, DOWÓD, BLOKADY |
| tester | inherit | Read, Glob, Grep, Bash | KRYTERIA, PLIKI | KRYTERIA (PASS/FAIL/BEZ TESTU), DOWÓD, WERDYKT |
| reviewer | inherit | Read, Glob, Grep, Bash | CEL, PLIKI | WERDYKT, UWAGI, DOWÓD |

Kolejność i role to konwencja kursu (`policies/delegowanie.md`, wstrzykiwana przez stempel sesji). Bramka człowieka z E005 zostaje; `deny` z kontraktu wejścia ma pierwszeństwo przed `defer`, więc człowiek zatwierdza tylko kompletny brief.

## Demo z odcinka (to samo niedopowiedziane zadanie)

Zadanie: „Kody rabatowe nie mogą działać dla koszyka poniżej 50 zł. Zrób to porządnie.”

| | Bez kontraktów (sklep na 0.3.0) | Z kontraktami (sklep na 0.4.0) |
|---|---|---|
| kto rozstrzyga próg | developer w kodzie; główny agent opisuje „przyjętą semantykę (moja interpretacja)” po fakcie | analityk (haiku) przed kodem: 16 KRYTERIÓW + 4 ZAŁOŻENIA do potwierdzenia |
| brief developera | po swojemu | sekcje CEL/PLIKI/KRYTERIA/SPRAWDZENIE, sprawdzone hookiem (`braki: []`) |
| sprawdzenie | reviewer: graniczne „oceniłem wyłącznie z lektury” | tester: 16 kryteriów, każde PASS / BEZ TESTU (ocena kodu); reviewer OK z uwagami |
| hook, który zadziałał naprawdę | bramka człowieka | bramka człowieka, kontrakty (wszystkie przepuszczone), **`glowny-nie-edytuje`: główny agent chciał zapisać `target/probe.jsh` → deny** |
| dowody | `demo/run-a-bez-kontraktow-*`, `demo/run-a-raport-koncowy.txt` | `demo/run-b-z-kontraktami-*`, `demo/run-b-hooki.log`, `demo/run-b-raporty-subagentow.txt`, `demo/run-b-raport-koncowy.txt` |

Uczciwie: w demo 2 żaden brief ani raport nie został odbity, bo główny agent dostał procedurę z kontraktami i od razu pisał kompletne pakiety; w logu hooków widać każdą kontrolę (`kontrakt-wejscia`, `kontrakt-wyjscia`, `braki: []`). Odbicie na żywo pokazuje ćwiczenie 2. W obu zespołach `jshell` i polecenia z `${…}` / `; echo` dostały odmowy uprawnień, co widać w strumieniach.

## Jak powtórzyć

```powershell
cd orchestrator
node scripts/doctor.mjs                                  # m.in. kontrakty rol
node scripts/launch.mjs sklep-demo --check               # 0.4.0: 4 subagentów, hooki PreToolUse/SubagentStop
node scripts/launch.mjs sklep-demo -- -p "<zadanie>" --output-format stream-json --verbose --permission-mode acceptEdits --forward-subagent-text
node scripts/zgoda.mjs sklep-demo <session_id>           # po tool_deferred
node scripts/launch.mjs sklep-demo -- -p --resume <session_id> "Zgoda udzielona, kontynuuj." --output-format stream-json --verbose --permission-mode acceptEdits --forward-subagent-text
```

## Dla dociekliwych

- Kolejność wyboru modelu subagenta: parametr wywołania → frontmatter `model` → `CLAUDE_CODE_SUBAGENT_MODEL` → model głównej rozmowy; `CLAUDE_CODE_SUBAGENT_MODEL_FORCE=1` wymusza jeden model.
- Subagenci w tle mają mniejszy zestaw narzędzi; `mcpServers` i `mcp__serwer__*` w `tools`; `Agent(worker, researcher)` w `tools` ogranicza, kogo rola może uruchomić (tylko jako agent główny).
- Pozostałe pola: `memory` (user/project/local), `isolation: worktree`, `maxTurns`, `background`, `color`, `autoCompactWindow`, `skills` (wstępne załadowanie), `hooks` (żyją tylko podczas pracy subagenta; `Stop` → `SubagentStop`).
- Hooki projektowych subagentów działają dopiero po zaakceptowaniu zaufania do folderu.
- `--forward-subagent-text` w `-p` dodaje teksty subagentów do strumienia (domyślnie tylko tool_use/tool_result); dzięki temu w dowodach widać raporty ról.
- Limit 20 równoległych subagentów (`CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS`); koszt: każdy subagent liczy się do zużycia, proste role na haiku.
- Źródła z datą: `docs-check.md`.

## Pułapki z odcinka

- Kontrakt jest sprawdzany składniowo (obecność sekcji i linii), nie semantycznie. Jakość kryteriów to praca modelu; semantykę sprawdzają kolejne role i człowiek.
- `tools` bez pola = wszystkie narzędzia, także `Agent` (zagnieżdżanie do 3 poziomów). Wąskie role dostają jawną listę.
- `deny` z polityki działa też u subagentów, ale `permissionMode` subagenta jest ignorowany, gdy sesja główna działa w `acceptEdits`/`auto`/`bypassPermissions`.
- Rola bez pliku kontraktu (np. wbudowane Explore/Plan) nie podlega kontroli.
