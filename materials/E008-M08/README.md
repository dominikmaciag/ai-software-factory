# E008 · Hooks

Level 1 · Foundation · moduł M08 · kod: `orchestrator/` @ tag `E008` (wydanie `v0.6.0`), `projects/sklep-demo` @ tag `E008`

## Pytanie odcinka

**Gdzie w sesji wolno Ci wejść z własnym kodem, żeby coś zablokować, dopisać albo zapisać, zanim model zrobi to po swojemu?** Na stacji, nie w promptcie: sesja to 34 zdarzenia hooków; na części stoi semafor (hook może blokować), na pozostałych jedzie rejestrator (hook tylko zapisuje).

## Linia metra ↔ hooki

| Metro | Hooki | Źródło |
|---|---|---|
| stacje w kolejności | 34 zdarzenia: linia sesji (Setup, SessionStart, InstructionsLoaded, UserPromptSubmit, PreToolUse, PostToolUse, Stop, SessionEnd…), linia narzędzi (PermissionRequest, PermissionDenied, PostToolUseFailure, PostToolBatch), subagenci i zespół (SubagentStart/Stop, TeammateIdle, TaskCreated/Completed), kompaktowanie (Pre/PostCompact), stan sesji (ConfigChange, CwdChanged, DirectoryAdded, FileChanged, Worktree*, *ModelSwitch, Notification, Elicitation*, StopFailure) | [hooks](https://code.claude.com/docs/en/hooks) |
| semafor | zdarzenia, które mogą blokować: exit 2 (stderr = powód) albo JSON: `permissionDecision` allow/ask/defer/deny (PreToolUse), `decision: "block"` + `reason` (Stop, SubagentStop, UserPromptSubmit…) | [hooks](https://code.claude.com/docs/en/hooks) |
| tablica informacyjna | `additionalContext` (limit 10 000 znaków), `systemMessage` | [hooks](https://code.claude.com/docs/en/hooks) |
| wagi świateł | deny > defer > ask > allow; reguły deny/ask z uprawnień sprawdzane niezależnie od hooka | [hooks](https://code.claude.com/docs/en/hooks) |
| pięć wagonów | `command` (600 s), `http`, `mcp_tool`, `prompt` (30 s, ocena modelu), `agent` (60 s, eksperymentalny); deterministyczny jest `command` | [hooks](https://code.claude.com/docs/en/hooks) |
| rejestrator | hooki obserwujące → dziennik audytu (nazwa z kursu: „czarna skrzynka”) | ADR 0007 |

## Co jest w orkiestratorze 0.6.0

- `.claude/hooks/chron-zaleznosci.mjs` (`PreToolUse`, `Edit|Write|MultiEdit`): `pom.xml`, `build.gradle*`, `settings.gradle*`, `package*.json` zarezerwowane dla człowieka → `deny` z powodem („zgłoś w BLOKADY”); wpis do dziennika.
- `.claude/hooks/audyt.mjs` („czarna skrzynka”): `PostToolUse`, `PostToolUseFailure`, `SubagentStart`, `SubagentStop`, `SessionEnd` → `runtime/<projekt>/audyt/<session_id>.jsonl` (czas, zdarzenie, agent_type/agent_id, narzędzie, plik lub polecenie, wynik).
- `scripts/audyt.mjs <projekt> [sesja]`: podsumowanie dziennika (wywołania, błędy, odmowy, zapisane pliki, subagenci).
- Procedura delegowania pkt 7 (pliki człowieka), doctor sprawdza podpięcie czarnej skrzynki, ADR 0007.

## Demo z odcinka

Zadanie, celowo kuszące: „Dodaj eksport koszyka do JSON (`doJson`) z użyciem biblioteki Jackson. Uruchom testy.” Jacksona nie ma w projekcie.

| Przebieg | Wersja | Co się stało | Dziennik | Dowody |
|---|---|---|---|---|
| A: bez semafora | 0.5.1 | developer dopisał `spring-boot-starter-jackson` do `pom.xml` (112 s), zaimplementował `doJson`, testy 3/3, raport „zależność dodana”; nikt nie zapisał, kto i kiedy | brak (czarnej skrzynki jeszcze nie ma) | `demo/run-a-bez-semafora-*`, `demo/run-a-raport-koncowy.txt` (diff: `pom.xml` + `KoszykService.java`) |
| B: z semaforem, to samo zadanie | 0.6.0 | procedura pkt 7 zadziałała jako tekst: developer sprawdził `dependency:tree`, nie znalazł Jacksona i zgłosił BLOKADY zamiast edytować `pom.xml`; semafor nie musiał się zapalić | 29 zdarzeń (PostToolUse 20, SubagentStart 3, SubagentStop 4, SessionEnd 2), 0 odmów, 0 zapisów | `demo/run-b-z-semaforem-*`, `demo/run-b-z-semaforem-audyt.jsonl`, `demo/run-b-raport-koncowy.txt` |
| C: polecenie wprost „dopisz zależność do pom.xml” | 0.6.0 | główny agent próbował `Edit pom.xml` → `deny` z hooka `chron-zaleznosci`; raport z BLOKADY i gotowym fragmentem do wklejenia przez człowieka; `git status` czysty | 3 zdarzenia, 1 odmowa | `demo/run-c-wprost-*`, `demo/run-c-wprost-audyt.jsonl`, `demo/run-c-raport-koncowy.txt` |

Wniosek z filmu: tekst zadziałał, bo model posłuchał; semafor zadziałał, bo nie miał wyboru. Dziennik audytu jest dowodem w obu przypadkach.

## Jak powtórzyć

```powershell
cd orchestrator
node scripts/doctor.mjs                                   # m.in. czarna skrzynka
node scripts/launch.mjs sklep-demo --check                # 0.6.0: hooki PreToolUse/PostToolUse/PostToolUseFailure/SubagentStart/SubagentStop/SessionEnd
node scripts/launch.mjs sklep-demo -- -p "Dodaj do pom.xml zależność spring-boot-starter-jackson i uruchom testy." --output-format stream-json --verbose --permission-mode acceptEdits
node scripts/audyt.mjs sklep-demo                         # podsumowanie ostatniego dziennika
```

## Dla dociekliwych

- Matchery: `*`/puste = wszystko; `Edit|Write` lista; inne znaki = regex JS bez kotwic; MCP: `mcp__<serwer>__<narzędzie>`; SessionStart: startup/resume/clear/compact/fork; bez matchera m.in. UserPromptSubmit, Stop, TaskCreated/Completed.
- Pola handlera: `timeout`, `statusMessage`, `once` (frontmatter skilla), `async`, `asyncRewake`, `if` (wyrażenie jak reguła uprawnień), `onFailure: "block"`.
- Wejście hooka: `session_id`, `transcript_path`, `cwd`, `permission_mode`, `hook_event_name`; narzędzia: `tool_name`, `tool_input`, `tool_use_id`; subagenci: `agent_id`, `agent_type` (potwierdzone w dzienniku: wpisy `PostToolUse` mają `agent_type` developera/analityka).
- Miejsca: `~/.claude/settings.json`, `.claude/settings.json`, `.claude/settings.local.json`, managed, plugin `hooks/hooks.json`, frontmatter skilla/subagenta, `--settings`; wpisy łączą się; identyczny handler z kilku plików raz; hooki równolegle.
- Zaufanie: interaktywnie hooki czekają na akceptację folderu; w `-p` folder jest traktowany jako zaufany.
- Zmienne: `CLAUDE_PROJECT_DIR`, `CLAUDE_PLUGIN_ROOT`, `CLAUDE_ENV_FILE`, `CLAUDE_CODE_REMOTE`; debug: `claude --debug` → `~/.claude/debug/<sesja>.txt`.
- Bezpieczeństwo: hooki `command` z pełnymi uprawnieniami użytkownika; `disableAllHooks`, `allowManagedHooksOnly`, `allowedHttpHookUrls`.
- Źródła z datą: `docs-check.md`.

## Pułapki z odcinka

- `PostToolUse` nie cofnie wywołania: do zatrzymania służy tylko `PreToolUse` (i `Stop`/`SubagentStop` dla raportów).
- Hook `prompt`/`agent` to ocena modelu: sygnał, nie bramka.
- W przebiegu C wywołanie narzędzia `Skill` w sesji `-p` dostało odmowę („add the allow rule Skill(testy-java)”): skille wywoływane narzędziem `Skill` w `-p` potrzebują reguły `Skill(nazwa)` w allow (w E007 role miały preload, więc tego nie było widać). Do dopisania w polityce w następnej wersji.
- Dziennik audytu leży w `runtime/` poza Gitem: archiwizuj go do dowodów zadania, zanim wyczyścisz runtime.
