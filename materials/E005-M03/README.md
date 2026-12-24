# E005 · Główny orkiestrator

Level 1 · Foundation · moduł M03 · kod: `orchestrator/` @ tag `E005` (wydanie `v0.3.0`), `projects/sklep-demo` @ tag `E005`

## Pytanie odcinka

**Jak główny agent ma rozdzielać pracę, żeby każdy robił tylko swoje, a człowiek decydował tam, gdzie trzeba?** Tak jak tech lead z tablicą: klasyfikuje ticket, rozbija go na karty, przydziela specjalistom po ich opisie, przed ryzykowną zmianą pyta człowieka i przyjmuje tylko raport z dowodem.

## Tablica i mechanizmy Claude Code

| Kolumna tablicy | Mechanizm | Źródło |
|---|---|---|
| Klasyfikacja, karty, kolejność | procedura delegowania w `policies/delegowanie.md`, wstrzykiwana do sesji projektu przez hook `SessionStart` (stempel) | nazwa z kursu; docs nie mają natywnych priorytetów, zależności ani eskalacji |
| Specjaliści | subagenci `.claude/agents/developer.md`, `reviewer.md`; główny agent wybiera po polu `description`; launcher przekazuje je przez `--agents <plik JSON>` | [sub-agents](https://code.claude.com/docs/en/sub-agents), [headless](https://code.claude.com/docs/en/headless) |
| Osobne biurko | subagent ma własne okno kontekstu (instrukcja, zlecenie, CLAUDE.md), nie widzi historii rozmowy; wraca podsumowanie | [sub-agents](https://code.claude.com/docs/en/sub-agents), [how-claude-code-works](https://code.claude.com/docs/en/how-claude-code-works) |
| Bramka człowieka | hook `PreToolUse` na narzędziu `Agent` zwraca `permissionDecision: "defer"` (tylko `-p`): tura kończy się `stop_reason: tool_deferred`; `node scripts/zgoda.mjs <projekt> <session_id>`; `claude -p --resume <session_id>` | [hooks](https://code.claude.com/docs/en/hooks) · nazwa „bramka człowieka” z kursu |
| Główny nie edytuje | hook `PreToolUse` na `Edit\|Write\|MultiEdit`: `deny`, gdy w wejściu nie ma `agent_type` (główny agent); subagent przepuszczany | [hooks](https://code.claude.com/docs/en/hooks) |
| Dowód | hook `SubagentStop`: `{"decision":"block","reason":…}`, gdy ostatnia wiadomość nie ma linii `DOWÓD: <polecenie> -> <wynik>`; `stop_hook_active` chroni przed pętlą | [hooks](https://code.claude.com/docs/en/hooks) · zasada Evidence over Claims z kursu |

Routing (wybór specjalisty) zostaje decyzją modelu. Deterministyczne są bramki (hooki) i reguły uprawnień `Agent(nazwa)`.

## Demo z odcinka (to samo zadanie w sklep-demo)

Zadanie: „Dodaj do `KoszykService` kod rabatowy ZIMA15 (15%) oraz metodę `kosztDostawy(BigDecimal suma)`: darmowa dostawa od 200 zł, inaczej 14,99. Uruchom testy i podaj wynik.”

| | Bez orkiestratora (sklep na 0.2.0) | Z orkiestratorem (sklep na 0.3.0) |
|---|---|---|
| klasyfikacja | brak | „feature, ryzyko WYSOKIE (rabaty, ceny dostawy)” |
| kto edytuje | główny agent sam | subagent `developer` (główny agent nie dotknął kodu) |
| bramka człowieka | brak | `stop_reason: tool_deferred`, brief w `runtime/sklep-demo/zgody/<sid>.czeka.json`, zgoda, `--resume` |
| review | brak | subagent `reviewer`: `git diff` + `./mvnw test`, WERDYKT OK, uwaga o braku testów nowego kodu |
| dowód | „3 testy przechodzą” (dobra wola modelu) | dwie linie `DOWÓD: ./mvnw test -> Tests run: 3, Failures: 0 …` sprawdzone hookiem |
| pliki dowodów | `demo/run-a-bez-orkiestratora.*` | `demo/run-b1-bramka.*`, `demo/run-b2-po-zgodzie.*`, `demo/run-b2-hooki.log`, `demo/run-b2-brief.txt`, `demo/run-b2-raport-koncowy.txt` |

W tym przebiegu obaj subagenci dali dowód za pierwszym razem, więc hook `SubagentStop` sprawdził i przepuścił (`run-b2-hooki.log`: `maDowod: true`); blokada nie była potrzebna. Hook `glowny-nie-edytuje` widział edycje tylko od `agent_type: developer`.

## Jak powtórzyć

```powershell
cd orchestrator
node scripts/doctor.mjs
node scripts/launch.mjs sklep-demo --check          # wersja, polityka, subagenci
node scripts/launch.mjs sklep-demo -- -p "<zadanie>" --output-format stream-json --verbose --permission-mode acceptEdits
# sesja konczy sie stop_reason tool_deferred; session_id jest w zdarzeniu system/init
node scripts/zgoda.mjs sklep-demo <session_id> --pokaz   # brief
node scripts/zgoda.mjs sklep-demo <session_id>           # zgoda
node scripts/launch.mjs sklep-demo -- -p --resume <session_id> "Zgoda udzielona, kontynuuj." --output-format stream-json --verbose --permission-mode acceptEdits
```

## Dla dociekliwych

- Priorytet definicji subagentów przy kolizji nazw: managed > `--agents` > `.claude/agents/` projektu > `~/.claude/agents/` > plugin. Tożsamość daje pole `name`, nie nazwa pliku.
- Frontmatter: wymagane `name`, `description`; opcjonalne m.in. `tools`, `disallowedTools`, `model`, `permissionMode`, `maxTurns`, `effort`, `skills`, `hooks`, `memory`, `background`, `isolation: worktree`. Nieznane pola są ignorowane bez błędu.
- Gdy sesja główna działa w `acceptEdits`, `auto` lub `bypassPermissions`, `permissionMode` subagenta jest ignorowany; ograniczenia per rola egzekwuj przez `tools`/`disallowedTools` i deny.
- Subagenci mogą tworzyć subagentów do 3 poziomów (`CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH`); równolegle domyślnie 20 (`CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS`).
- `defer` w sesji interaktywnej jest ignorowany (z ostrzeżeniem); tam zgodę daje zwykłe pytanie o uprawnienie. W `-p` bez hooka `defer` wywołanie wymagające zgody jest po prostu odrzucane (`permission_denials`).
- Koszt: każdy subagent ma własny kontekst i liczy się do zużycia; wzorzec orchestrator-worker zużywa ok. 15× więcej tokenów niż czat (Anthropic, multi-agent research system). Deleguj to, co gadatliwe (testy, logi) albo wymaga świeżego spojrzenia.
- Samo przekazanie zadania subagentowi nie poprawia wyniku (best practices); pomaga świeży kontekst przy weryfikacji.
- Agent teams to osobna funkcja (E009). Pełny zespół, kontrakty i uprawnienia per rola: E006.
- Źródła z datą: `docs-check.md`.

## Pułapki z odcinka

- Procedura delegowania to tekst w kontekście: model może ją zignorować. Pewne są tylko hooki i reguły uprawnień.
- `defer` działa tylko w `-p` i tylko dla jednego wywołania na turę.
- Hook `SubagentStop` z `block` nie kończy subagenta, tylko podaje mu powód jako następną instrukcję; sprawdzaj `stop_hook_active`, żeby nie zapętlić.
- Polecenia Bash z `${...}` lub wieloma operacjami (`; echo $?`) w `-p` dostają odmowę (`permission_denials`), model próbuje ponownie prostszym poleceniem; widać to w obu strumieniach.

## Ponowny przebieg 24.12.2026 (wersja 2 filmu, nagrania prawdziwego ekranu)

Film w wersji 2 pokazuje plik subagenta i obie sesje nagrane od nowa na prawdziwym terminalu i w VS Code, na stanie z tagu `E005`, na tym samym modelu co w dniu odcinka. Wynik jest ten sam: na orkiestratorze 0.2.0 jedna sesja robi wszystko sama, na 0.3.0 delegowanie do developera zatrzymuje się na bramce człowieka, a po zgodzie pracują developer i reviewer.

Co się różni, jeśli powtarzasz demo u siebie:

- Reviewer wydał 24.12 werdykt „DO POPRAWY” (26.11 było OK). Werdykt reviewera zależy od sesji; ważne jest to, że jest i ma dowód.
- Koszt: 0,35 USD bez orkiestratora; 0,27 USD do bramki i 0,90 USD po zgodzie.
- Obie sesje zaczynają od złożonego polecenia, które Claude Code odrzuca; model powtarza je jako osobne polecenia.
