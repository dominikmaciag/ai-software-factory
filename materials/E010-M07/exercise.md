# Ćwiczenie E010 · MCP i integracje

Wymagania: Claude Code ≥ 2.1.300, Node 20+, repozytorium na tagu `E010`, sklep-demo przypięty do `0.8.2`.

## 1. Narzędzie `wersje_orkiestratora`

1. W `orchestrator/mcp/orkiestrator/server.mjs` dodaj narzędzie `wersje_orkiestratora` (bez argumentów albo z opcjonalnym `prefiks`): zwraca listę tagów `v*` z żywego orkiestratora (`git tag -l` w `ZYWY_ROOT`) i wersję z `VERSION`; adnotacje read-only; walidacja `prefiks` (`^[0-9.v]{0,12}$`), błąd jako `isError: true`.
2. Test po stdio: `printf` z `tools/list` i `tools/call` jak w `demo/dym-mcp.stream.jsonl`; potem `launch.mjs sklep-demo -- -p "Wywołaj wersje_orkiestratora i podaj trzy najnowsze"`.
3. Sprawdź na taśmie (`scripts/audyt.mjs sklep-demo`), że wpis ma `serwer: orkiestrator` i argumenty.

Kryterium: wynik w strumieniu `-p` z listą tagów zgodną z `git tag -l`, wpis MCP w dzienniku.

## 2. Operator dla developera

1. Napisz hook PreToolUse z matcherem `mcp__orkiestrator__.*`, który odrzuca wywołanie, gdy `agent_type` to `developer` (developer nie potrzebuje stanu fabryki), z powodem dla modelu; dopisz do polityki, wydaj `0.8.3`, przypnij sklep.
2. Zleć zadanie, w którym brief developera każe „sprawdzić stan fabryki narzędziem MCP”, i pokaż w dzienniku `PreToolUse ... decyzja: deny` dla developera oraz `allow` dla analityka.

Kryterium: dwa wpisy w dzienniku z różnymi decyzjami dla różnych ról; doctor bez FAIL.

## 3. Zewnętrzny serwer HTTP tylko do odczytu

1. Wybierz publiczny serwer MCP po Streamable HTTP tylko do odczytu (np. dokumentacja bibliotek); dodaj go do `.mcp.json` orkiestratora pod własną nazwą (tylko litery) z `type: "http"`.
2. W polityce dopisz `allow` na JEDNO konkretne narzędzie tego serwera (`mcp__<serwer>__<narzędzie>`), nie na gwiazdkę; w `-p` poproś agenta o użycie innego narzędzia tego serwera i pokaż odmowę (bez allow = odmowa w `-p`).
3. Sprawdź na taśmie, że dozwolone narzędzie ma wpis z `serwer:`, a niedozwolone nie ma `PostToolUse`.

Kryterium: jeden wpis MCP dozwolonego narzędzia i brak wpisów innych narzędzi tego serwera; jeśli serwer wymaga OAuth, zapisz, dlaczego w `-p` się nie połączy (docs).
