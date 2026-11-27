# ADR 0009: MCP tylko do odczytu; zapis przechodzi przez hooki i człowieka (E010)

Data: 2026-11-27. Status: przyjęta.

## Kontekst

MCP to standard (JSON-RPC 2.0) łączenia hosta (sesji Claude Code) z serwerami, które wystawiają Tools (sterowane przez model), Resources (przez aplikację) i Prompts (przez użytkownika), po transporcie stdio (lokalny podproces) albo Streamable HTTP (zdalnie, OAuth). W Claude Code każde narzędzie serwera ma nazwę `mcp__<serwer>__<narzędzie>`; reguły uprawnień obejmują serwer albo narzędzie (`mcp__orkiestrator__*`), ale nie argumenty (reguły `mcp__` z nawiasami są pomijane); hooki dostają dla narzędzi MCP obiekt `mcp_server`. Adnotacje narzędzi (`readOnlyHint`) to wskazówki, nie gwarancje; spec każe serwerowi walidować wejścia. Zakres project to `.mcp.json` katalogu, w którym działa sesja (czyli projektu, nie orkiestratora); w `-p` serwery project i user ładują się bez pytania; `--mcp-config` + `--strict-mcp-config` dają dokładnie ten zestaw, który wskaże launcher. Plan kursu (sekcja 9): własny MCP = stan, rejestr, bezpieczne operacje; każda integracja ma nazwę, autoryzację, wersję i limity; sekrety nie trafiają do repozytoriów, promptów ani logów.

## Decyzja

1. **Własny serwer MCP orkiestratora jest tylko do odczytu.** `mcp/orkiestrator/server.mjs` (Node ESM, stdio, zero zależności) wystawia stan fabryki: `stan_projektu` (rejestr, przypięta wersja, tag, runtime, ostatni dziennik) i `dziennik_audytu` (podsumowanie czarnej skrzynki z E008), zasób `orkiestrator://rejestr` i prompt `stan-fabryki`. Nie zapisuje plików i nie uruchamia poleceń. Każda operacja zmieniająca stan zostaje w hookach (ADR 0007) i bramce człowieka (ADR 0004).
2. **Centrala, nie dziedziczenie.** Launcher czyta `.mcp.json` przypiętej wersji, podstawia `${ORCHESTRATOR}`, `${ASF_RUNTIME}`, `${ASF_PROJECT}` i ścieżkę Node, zapisuje `runtime/<projekt>/mcp.json` i przekazuje go przez `--mcp-config` z `--strict-mcp-config` (ADR 0002: konfiguracja orkiestratora nie jest dziedziczona, więc trafia do sesji jawnie, jak polityka przez `--settings`).
3. **Trzy warstwy ograniczenia, każda policzona.** Nazwa: polityka `allow: mcp__orkiestrator__*` (w `-p` bez allow byłaby odmowa; bez `deny: mcp__*`, bo deny wygrywa z allow). Argument: hook `wlasny-projekt` (PreToolUse, matcher `mcp__orkiestrator__.*`) odrzuca wywołanie dla projektu innego niż projekt sesji, bez cichej korekty przez `updatedInput`. Kod: serwer waliduje `projekt`, `sesja`, `limit`, odrzuca `..`, błędy zwraca jako `isError: true`. Taśma: `audyt.mjs` zapisuje przy `mcp__*` pola `serwer`, `argumenty`, `blad`.
4. **Role.** `analityk` i `reviewer` dostają `mcp__orkiestrator__*` w `tools` i nowe linie kontraktu wyjścia (`STAN FABRYKI:` i `DZIENNIK:`); `developer` i `tester` nie dostają stanu fabryki. Procedura delegowania: przed delegacją stan fabryki sprawdza się narzędziem, nie plikami.
5. **Integracje zewnętrzne (Jira, GitLab, bazy) wchodzą w E011+ przez tę samą centralę**: nazwany serwer w `.mcp.json` wersji, allow na konkretne narzędzia, walidacja argumentów w hooku, wpis w dzienniku; serwery HTTP z OAuth tylko tam, gdzie siedzi człowiek (w `-p` OAuth nie ruszy).

6. (0.8.1) **Serwer działa z kopii przypiętej wersji, więc stan bierze z żywego orkiestratora.** Pierwsze wywołanie w `-p` zwróciło `isError` „brak dziennika audytu”: serwer uruchomiony z `runtime/orchestrator/0.8.0/` szukał `../runtime` względem własnego pliku i czytał zamrożony rejestr z tagu (sprzed pinu). Launcher podaje mu przez `env` ścieżki żywego rejestru (`ASF_REJESTR`) i katalogu runtime (`ASF_RUNTIME`); kod zostaje przypięty, dane są żywe. Walidacja po obu stronach zadziałała: błąd wrócił jako wynik narzędzia, nie jako zgadywanie.

## Konsekwencje

- Odtwarzalność: sesja `-p` dostaje tylko serwery z `--mcp-config`; serwery użytkownika i projektu nie przeciekają do fabryki.
- `readOnlyHint` nie jest bramką; read-only gwarantuje kod serwera i polityka. Gdy serwer dostanie operację zapisu, wraca do ADR i do hooków.
- Dziennik audytu rośnie o wpisy MCP (`serwer`, `argumenty`); `scripts/audyt.mjs` i narzędzie `dziennik_audytu` liczą wywołania MCP i odmowy hooka `wlasny-projekt`.
- Zasoby i prompty działają w sesji interaktywnej (`@orkiestrator:…`, `/orkiestrator:stan-fabryki`); tor produkcyjny opiera się na Tools.
