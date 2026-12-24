# E017 · Claude Agent SDK

Level 2 · Professional · moduł M16 · kod: `orchestrator/` @ tag `E017` (wydanie `v0.16.0`), `projects/platnosci-demo` @ tag `E017` · **otwarcie poziomu 2**

## Czym jest Claude Agent SDK (jednym akapitem)

To nie jest aplikacja Claude Desktop ani nowy model. To biblioteka (`@anthropic-ai/claude-agent-sdk`, npm), którą dodajesz do własnego programu. Pod spodem pracuje dokładnie ten sam Claude Code, który uruchamiasz w terminalu poleceniem `claude`: ta sama pętla agenta, narzędzia, paczki ról, hooki i polityka. Różnica: do tej pory przy klawiaturze siedziałeś Ty, teraz siedzi Twój program, a wynik wraca jako dane (`result`, `structured_output`), nie jako ekran terminala.

## Krok po kroku jak dla nowicjusza (prawdziwy przebieg, 3.12.2026, SDK 0.3.335)

Oficjalny quickstart: https://code.claude.com/docs/en/agent-sdk/quickstart. Dowody w `demo/nowicjusz/`.

| Krok | Polecenie | Co widać | Dowód |
|---|---|---|---|
| 1 | `npm init -y` i `npm pkg set type=module` | `package.json` z `"type": "module"` | `krok1-npm-init.txt`, `krok1b-type-module.txt` |
| 2 | `npm install @anthropic-ai/claude-agent-sdk` | `added 112 packages in 10s`, wersja `0.3.335` | `krok2-npm-install.txt` |
| 3 | `$env:ANTHROPIC_API_KEY = "…"` (PowerShell) | klucz w środowisku procesu; SDK nie czyta `.env`; na maszynie z zalogowanym Claude Code zadziała też bez klucza | dokumentacja (quickstart) |
| 4 | plik `agent.mjs` (19 linii) | `query({ prompt, options })` i pętla `for await` po wiadomościach | `krok4-agent.mjs` |
| 5 | `node agent.mjs` | `Narzędzie: Read`, jedno zdanie odpowiedzi, `Koniec: success · sesja … · 0.4836 USD` | `krok5-node-agent.txt` |

Uwaga z dokumentacji: produkty dla osób trzecich zbudowane na SDK nie mogą korzystać z logowania claude.ai; fabryka z kursu działa lokalnie dla autora.

## Ten sam plik w fabryce

`sdk/wykonawca.mjs` zaczyna się jak `agent.mjs`; dochodzą cztery linie w opcjach: `cwd` (katalog projektu z rejestru), `settings` (`settings.effective.json` z warstw, E015), `settingSources: ['project']` (ustawienia projektu razem z paczkami ról) i `mcpServers` + `strictMcpConfig` (serwer MCP orkiestratora). Wynik czytany z `message.structured_output` (schemat raportu).

## Co robi wykonawca procesu

W filmie (v2) wykonawca jest pokazany przez jedną historię PLAT-3; pod spodem ma pięć mechanizmów: **wykonawca procesu** (`orchestrator/sdk/wykonawca.mjs`), czyli program, który uruchamia sesję agenta z kodu, odbiera raport jako dane i pilnuje workflow. Każdy krok ma prawdziwy przebieg na zadaniu `PLAT-3` (suma płatności dla jednego zamówienia) w projekcie `platnosci-demo`.

| Krok | Co dodaje wykonawca | Mechanizm SDK | Dowód |
|---|---|---|---|
| 1 | sesja z kodu w projekcie z rejestru, z polityką fabryki, paczkami projektu i serwerem MCP | `query({ prompt, options: { cwd, settings, settingSources: ['project'], mcpServers, strictMcpConfig } })` | `demo/run1-bramka.txt` (wiadomość init: paczki, role, MCP) |
| 2 | raport zadania jako JSON według schematu | `outputFormat: { type: 'json_schema', schema }` → `result.structured_output` | `demo/run3-wznowienie.txt`, `demo/plat3-stan-koniec.json` |
| 3 | strażnik w procesie: `git push` zablokowany, wpis w dzienniku audytu | `hooks: { PreToolUse: [{ matcher: 'Bash', hooks: [fn] }] }` → `permissionDecision: 'deny'` | `demo/run6-straznik-push.txt`, `demo/run6-audyt-wpis.jsonl` |
| 4 | wznowienie po bramce człowieka: stan zadania w pliku, `--wznow` | `result.deferred_tool_use` → `options.resume = session_id` | `demo/run1-bramka.txt`, `demo/run1-stan-bramka.json`, `demo/run2-zgoda.txt`, `demo/run3-wznowienie.txt` |
| 5 | wymuszanie workflow: raport bez dowodów wraca do sesji, po dwóch próbach `ODRZUCONY` | `sprawdzRaport()` + ponowne `query()` z `resume` | `demo/run5-odrzucony-raport.txt` |

## Przebieg PLAT-3 (ta sama sesja, dwa uruchomienia wykonawcy)

| Uruchomienie | Co się stało | Liczby |
|---|---|---|
| `asf run --sdk PLAT-3 "…"` | routing `PLAT-3 -> platnosci-demo`; analityk oddał 14 kryteriów; delegacja do developera odłożona przez hook `bramka-czlowieka` (`defer`); wykonawca zapisał stan `etap: bramka` i zakończył kodem 3 | 3 tury, 81 s, 0,72 USD |
| `node scripts/zgoda.mjs platnosci-demo <sesja>` | zgoda człowieka po przeczytaniu briefu (`demo/plat3-brief-czeka.json`) | |
| `asf run --sdk PLAT-3 --wznow` | `resume` tej samej sesji; developer, tester (14/14), reviewer (WERDYKT: OK); raport według schematu: `status OK`, 1 zmieniony plik, testy 6/0/0, 7 dowodów | 4 tury, 305 s, 2,48 USD |
| człowiek | `mvnw test`: 6 testów, 0 błędów; `git diff --stat`: tylko `PlatnoscService.java`; commit `cac1149` | `demo/run4-weryfikacja-czlowieka.txt`, `demo/plat3-git-diff.patch` |

Dziennik audytu sesji: `demo/plat3-audyt.jsonl` (hooki z paczki i wpisy wykonawcy w jednym pliku).

## Próby negatywne

- **Raport bez dowodów** (`demo/run5-odrzucony-raport.txt`): sesja poproszona o raport `status OK` z pustą listą dowodów. Odrzucenie 1: „brak dowodów; status OK, a testy BRAK; status OK bez zmienionych plików”. Odrzucenie 2: „brak dowodów”. Wynik: `ODRZUCONY`, kod wyjścia 4, trzy krótkie tury (model Haiku, 0,02 USD łącznie).
- **`git push --dry-run` z sesji** (`demo/run6-straznik-push.txt`): hook w procesie odpowiedział `deny` („push wykonuje czlowiek”), Git nie wykonał niczego, odmowa jest w `permission_denials` wyniku sesji, raport wrócił ze statusem `BLOKADA` (uczciwy status, kod 0). Wpis w dzienniku: `demo/run6-audyt-wpis.jsonl`.

## Co zostało z launchera, co zniknęło (ADR 0016)

| Zostało (polityka fabryki) | Zniknęło (obsługa terminala) | Nowe |
|---|---|---|
| `settings.effective.json` z warstw (E015) | budowanie polecenia `claude -p` | raport = `structured_output` według schematu |
| paczki ról z `.claude/settings.json` projektu | parsowanie strumienia tekstu | strażnik jako funkcja w procesie |
| rejestr projektów i routing (E012) | ręczne `claude -p --resume <session_id>` | stan zadania w `runtime/<projekt>/wykonawca/<zadanie>.json` |
| serwer MCP orkiestratora w trybie ścisłym | sprawdzanie raportu oczami | kontrola dowodów, `ODRZUCONY` po dwóch próbach |
| hooki z paczki, bramka i zgoda człowieka | | `asf run --sdk`, doctor `sdk`, kody wyjścia 0 / 3 / 4 / 2 |

`asf run` bez `--sdk` nadal uruchamia launcher: sesja interaktywna i `-p` zostają.

## Jedyna zależność npm

`orchestrator/sdk/package.json` przypina `@anthropic-ai/claude-agent-sdk` w dokładnej wersji (`0.3.335`); `sdk/node_modules` jest poza Git (po sklonowaniu: `cd orchestrator/sdk && npm ci`). Reguła „skrypty bez zależności npm” dotyczy `scripts/` i `.claude/hooks/`; wyjątek dla `sdk/` opisuje ADR 0016, a doctor sprawdza, że zainstalowana wersja równa się zadeklarowanej (`node sdk/wykonawca.mjs --check`).

## Co sprawdziliśmy przebiegiem, czego dokumentacja nie mówiła wprost

- `settingSources: ['project']` ładuje także **pluginy** z `enabledPlugins` w `.claude/settings.json` projektu: wiadomość `init` wymienia `asf-core@0.16.0` i `asf-profil-java@0.16.0` oraz cztery role z profilu.
- Opcja `settings` SDK przyjmuje ścieżkę pliku, tak jak `--settings` w CLI: polityka fabryki z warstw działa bez zmian.
- Hook `bramka-czlowieka` z paczki z decyzją `defer` zatrzymuje sesję także w SDK: wynik ma `deferred_tool_use` (nazwa narzędzia i pełne wejście delegacji), a `resume` z tym samym `session_id` wraca do rozmowy.
- `canUseTool` zwracające `deny` dla wszystkiego, na co polityka nie zezwala, odpowiada zachowaniu `-p` w CLI; zezwolenia z `settings.effective.json` są sprawdzane wcześniej i nie trafiają do `canUseTool`.

## Jak to uruchomić

```powershell
cd orchestrator/sdk; npm ci; cd ..
node scripts/doctor.mjs
node scripts/asf.mjs run --sdk PLAT-3 "Zrealizuj PLAT-3 … Postępuj według procedury delegowania."
# gdy wykonawca zakończy się kodem 3:
node scripts/zgoda.mjs platnosci-demo <session_id>
node scripts/asf.mjs run --sdk PLAT-3 --wznow
```

Plik `demo/run4-weryfikacja-czlowieka.txt` pokazuje, co sprawdza człowiek po raporcie: stan repozytorium, diff i własne uruchomienie testów.

## Ponowny przebieg 24.12.2026 (wersja 3 filmu: nagrania prawdziwego ekranu)

Film w wersji 3 pokazuje nagrania prawdziwego terminala i VS Code z ponownego przebiegu 24.12.2026. Kod orkiestratora jest ten sam (tag `E017`, v0.16.0). Liczby różnią się od przebiegu z 3.12, bo sesje Claude są za każdym razem inne, a paczka SDK ma nowsze wydanie:

| Krok | 3.12.2026 | 24.12.2026 (to, co widać w filmie) |
|---|---|---|
| `npm install @anthropic-ai/claude-agent-sdk` w pustym katalogu | `added 112 packages in 10s`, wersja `0.3.335` | `added 105 packages in 14s`, wersja `0.3.358`; ostrzeżenia `EBADENGINE` (zależność `@hono/node-server` woli Node ≥ 22.12, instalacja i tak kończy się poprawnie) |
| `Test-Path Env:ANTHROPIC_API_KEY` | brak klucza | `False`; program działa na logowaniu Claude Code (`claude --version` → `2.1.332`) |
| `node agent.mjs` | `success`, 0,48 USD | `Narzędzie: Read`, jedno zdanie, `success`, 0,4916 USD |
| `asf run --sdk PLAT-3` (do bramki) | kod 3 | 4 tury, 52 s, 0,554 USD, kod 3 |
| `asf run --sdk PLAT-3 --wznow` | 7 dowodów, 305 s, 2,48 USD | status `OK`, 1 zmieniony plik, testy 6/0/0, 5 dowodów, 126 s, razem 1,6557 USD, kod 0 |
| raport bez dowodów (`--model haiku`) | odrzucony | dwa odrzucenia, `ODRZUCONY po 2 probach`, kod 4, 0,021 USD |
| `git push --dry-run` w sesji wykonawcy | odmowa strażnika | odmowa strażnika, raport ze statusem `BLOKADA`, wpis `deny` w dzienniku audytu |

Wykonawca fabryki (`orchestrator/sdk`) nadal używa przypiętej wersji SDK `0.3.335`; nowsza `0.3.358` jest tylko w katalogu nowicjusza zakładanym od zera.

W raporcie PLAT-3 z 24.12 model dopisał w polu `uwagi`, że zgoda człowieka dotarła po pracy developera. Dziennik audytu pokazuje co innego: edycja developera nastąpiła po zgodzie, bramka zadziałała. Takie uwagi modelu warto sprawdzać w dzienniku, a nie przyjmować na słowo.
