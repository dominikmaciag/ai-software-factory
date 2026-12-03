# ADR 0016: Wykonawca procesu na Agent SDK: sesje z kodu, raport według schematu, wymuszanie workflow (E017)

Data: 2026-12-03. Status: przyjęta. Otwiera poziom 2 (samodzielny zespół developerski).

## Kontekst

Przez poziom 1 fabryka uruchamiała sesje tak jak człowiek: launcher budował polecenie `claude -p`, a wynik był tekstem i strumieniem JSON, które trzeba było parsować skryptami (`demo-run.sh`, `audyt.mjs`). Bramka człowieka działała przez `defer` i ręczne `--resume`. Na poziomie 2 fabryka ma prowadzić zadanie sama: uruchomić sesję z programu, dostać wynik jako dane, sprawdzić go maszynowo i zatrzymać się tylko tam, gdzie decyduje człowiek.

## Decyzja

1. **Wykonawca procesu** (`sdk/wykonawca.mjs`) uruchamia sesję funkcją `query()` z Agent SDK, w projekcie z rejestru, z tą samą polityką co launcher (`settings` = `settings.effective.json` złożony z warstw, ADR 0014), paczkami z `.claude/settings.json` projektu (`settingSources: ['project']`), serwerem MCP orkiestratora (`strictMcpConfig`) i zmiennymi `ASF_*`.
2. **Raport według schematu.** Sesja musi oddać raport zgodny z JSON Schema (`status`, `zmienione_pliki`, `testy`, `dowody`); wykonawca czyta `structured_output`, nie tekst.
3. **Strażnik w procesie.** Hook `PreToolUse` w kodzie wykonawcy blokuje `git push` i zapisuje decyzję do dziennika audytu w tym samym formacie co hooki z paczki. Hooki z paczki i polityka fabryki działają równolegle (odmowa z góry wygrywa).
4. **Wznowienie po bramce.** Gdy bramka człowieka zatrzyma sesję (`deferred_tool_use`), wykonawca zapisuje stan (`runtime/<projekt>/wykonawca/<zadanie>.json`, etap `bramka`, `session_id`) i kończy kodem 3; po zgodzie (`scripts/zgoda.mjs`) `--wznow` wznawia sesję przez `resume`.
5. **Wymuszanie workflow.** Raport bez dowodów w postaci „polecenie -> wynik”, ze statusem OK bez zielonych testów albo bez zmienionych plików nie jest przyjęty: wykonawca odsyła go do tej samej sesji z powodem, najwyżej `--maks-prob` razy, potem kończy stanem `ODRZUCONY` (kod 4).
6. **Jedyna zależność npm** w orkiestratorze żyje w `sdk/` (własny `package.json`, wersja przypięta dokładnie, `node_modules` poza Git). Reguła „skrypty bez zależności npm” dotyczy `scripts/` i `.claude/hooks/`; `sdk/` jest wyjątkiem opisanym tutaj. Doctor sprawdza, że zainstalowana wersja równa się zadeklarowanej.

## Konsekwencje

- `asf run --sdk <identyfikator> "<zadanie>"` uruchamia wykonawcę; `asf run` bez `--sdk` nadal uruchamia launcher (sesja interaktywna i `-p` zostają).
- Sesja automatyczna wykonawcy odmawia wszystkiego, na co polityka nie zezwala (`canUseTool` zwraca `deny`), tak jak `-p` w CLI.
- Workflow engine (stany, checkpointy, retry, timeout) to E018: wykonawca z E017 ma jeden stan pośredni (bramka) i jedną pętlę (odrzucony raport).
- Role nadal przychodzą z paczki profilu; opcja `agents` SDK nie jest używana, żeby nie dublować kart ról.
