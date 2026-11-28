# E010 · MCP i integracje

Level 1 · Foundation · moduł M07 · kod: `orchestrator/` @ tag `E010` (wydania `v0.8.0`, `v0.8.1`, `v0.8.2`), `projects/sklep-demo` @ tag `E010`

## Pytanie odcinka

**Jak podłączyć agenta do systemów spoza repozytorium, żeby sam mógł w nich czytać?** Agent zna Twój kod, bo widzi pliki w repozytorium. Treść zadania leży jednak w Jirze, uwagi z przeglądu kodu w GitLabie, a dane w bazie. Dopóki agent ich nie widzi, pośrednikiem jesteś Ty: kopiujesz i wklejasz.

**MCP (Model Context Protocol)** to wspólny standard podłączania zewnętrznych systemów do agenta. Każdy system dostaje mały program pośredniczący, czyli **serwer MCP**. Serwer mówi agentowi, co potrafi (na przykład „pokaż zgłoszenie”); każdą taką umiejętność nazywamy **narzędziem**. Agent wybiera narzędzie, serwer wykonuje pracę w swoim systemie i odsyła wynik do rozmowy.

W tym odcinku podłączamy najprostszy przypadek: własny, lokalny serwer, który **tylko czyta** stan naszej fabryki (ADR 0009). Nie wymaga kont ani logowania, a zasada jest ta sama co dla Jiry i GitLaba.

## Kiedy MCP wraca w kursie

| Kiedy | Co | Czego dotyczy |
|---|---|---|
| dziś, E010 | jeden lokalny serwer, tylko odczyt | zasada: serwer, narzędzia, lista dozwolonych, ślad w dzienniku |
| poziom 3, E031–E032 | architektura protokołu i własne serwery | schematy narzędzi, walidacja, błędy, kontrola dostępu |
| poziom 3, E033 i E036 | Jira i GitLab | logowanie, tokeny, kontrolowany zapis |

GitLab ma własny serwer MCP ([dokumentacja](https://docs.gitlab.com/user/model_context_protocol/mcp_server/)), Atlassian udostępnia serwer dla Jira i Confluence ([dokumentacja](https://developer.atlassian.com/cloud/rovo-mcp/)), a dokumentacja Claude Code pokazuje podłączenie bazy PostgreSQL ([mcp](https://code.claude.com/docs/en/mcp)). Wszystkie trzy wymagają konta albo danych dostępowych, dlatego nie są częścią tego odcinka.

## To samo pytanie dwa razy (prawdziwe przebiegi)

Pytanie: „Co działo się w poprzedniej sesji w sklepie? Ile było odmów, które pliki zapisano, ile razy uruchomiono testy?”

| | Odpowiedź | Dowód |
|---|---|---|
| bez serwera MCP (ta sama polityka, pusta lista serwerów) | „Odmowy: nieznane. Uruchomienia testów: nieznane.” | `demo/pytanie-bez.*` |
| z serwerem MCP | jedno wywołanie `dziennik_audytu(sesja: poprzednia)`, 6 s: 0 odmów, 9 zapisów w 2 plikach, testy uruchomione 3 razy | `demo/pytanie-z.*` |

## Pojęcia z odcinka

| Pojęcie | Co to znaczy | Źródło |
|---|---|---|
| serwer MCP | program, który zgłasza sesji narzędzia (nazwa, opis, schemat pytań); standard, więc działa z każdym agentem, który go zna | [mcp](https://code.claude.com/docs/en/mcp), spec |
| nazwa narzędzia w sesji | `mcp__<serwer>__<narzędzie>`, np. `mcp__orkiestrator__dziennik_audytu` | mcp |
| Tool | narzędzie: o użyciu decyduje agent | spec |
| Resource | zasób: dokument, który dołączasz Ty (`@serwer:adres`) | mcp, spec |
| Prompt | szablon polecenia, który uruchamiasz Ty (`/serwer:prompt`) | mcp, spec |
| serwer lokalny (stdio) | program na Twoim komputerze uruchamiany przez sesję; bez logowania | mcp, spec |
| serwer zdalny (HTTP) | usługa w sieci; wymaga logowania (OAuth), więc nie dla automatycznego toru `-p` | mcp |
| lista dozwolonych | `allow: mcp__orkiestrator__*` w polityce; bez niej sesja `-p` dostaje odmowę | [permissions](https://code.claude.com/docs/en/permissions) |
| strażnik pytania | hook PreToolUse, który odrzuca pytanie o cudzy projekt (nazwa z kursu: `wlasny-projekt`) | [hooks](https://code.claude.com/docs/en/hooks), ADR 0009 |
| ślad w dzienniku | każde użycie narzędzia MCP trafia do dziennika audytu z nazwą serwera i argumentami | hooks, ADR 0007 |

## Co jest w orkiestratorze 0.8.2

- `mcp/orkiestrator/server.mjs`: stdio, zero zależności; `initialize`, `ping`, `tools/list`, `tools/call`, `resources/list`, `resources/templates/list`, `resources/read`, `prompts/list`, `prompts/get`. Narzędzia (`readOnlyHint: true`): `stan_projektu(projekt)` i `dziennik_audytu(projekt, sesja: id | ostatnia | poprzednia, limit 1–200)`; walidacja `^[a-z0-9-]{1,40}$`, id sesji, limit, `..` → `isError: true`. Zasób `orkiestrator://rejestr`, szablon `orkiestrator://audyt/{projekt}/ostatni`, prompt `stan-fabryki`.
- `.mcp.json` ze zmiennymi `${ORCHESTRATOR}`, `${ASF_RUNTIME}`, `${ASF_PROJECT}`, `${ASF_REJESTR}`; launcher podstawia je, zamienia `node` na pełną ścieżkę Node, zapisuje `runtime/<projekt>/mcp.json` i dodaje `--mcp-config <plik> --strict-mcp-config`; `--check` wypisuje serwery.
- Polityka: `allow: mcp__orkiestrator__*`; hook `wlasny-projekt.mjs` (PreToolUse, matcher `mcp__orkiestrator__.*`): argument `projekt` ≠ projekt sesji → deny z powodem; `audyt.mjs` przy `mcp__*` zapisuje `serwer`, `argumenty`, `blad`; `scripts/audyt.mjs` liczy wywołania MCP i rozłączenia.
- Role: `analityk` i `reviewer` mają `mcp__orkiestrator__*` w `tools`; kontrakty wymagają `STAN FABRYKI:` (analityk, sesja: poprzednia) i `DZIENNIK:` (reviewer, sesja: ostatnia = bieżąca); procedura delegowania pkt 10; doctor sprawdza serwer, allow i hooka; ADR 0009.
- 0.8.1: serwer działa z kopii przypiętej wersji, więc rejestr i runtime bierze z żywego orkiestratora przez env (pierwsze demo zwróciło `isError` „brak dziennika”). 0.8.2: `sesja: poprzednia` (ostatnia zakończona) kontra `ostatnia` (bieżąca).

## Dodatkowe przebiegi: całe zadanie bez serwera i z serwerem (od wersji 3 poza filmem)

Zadanie: sekcja TOP 3 w raporcie tekstowym (`RaportTekstowyTest` od człowieka) + „zanim zdelegujesz, sprawdź stan fabryki; sprawdź też magazyn-demo”.

W filmie: przebiegi „bez serwera MCP” (0.7.1) i „z serwerem MCP” (0.8.2) obok siebie. Odmowy przed pierwszym zleceniem: 8 kontra 0; czas do pierwszego zlecenia: 53 s kontra 12 s; odpowiedź o stanie fabryki: „nie sprawdziłem” kontra odpowiedź z dziennika. Pozostałe wiersze to historia dochodzenia do wersji 0.8.2 (w filmie pominięta).

| Przebieg | Wersja | Co się stało | Dowody |
|---|---|---|---|
| bez serwera MCP | 0.7.1 | 12 prób czytania poza katalogiem projektu (rejestr, dziennik, `$env:`, PowerShell z gitem), 13 odmów (`blockReadsOutsideWorkingDirectories`, polecenia wymagające zgody); jedyne źródło: zamrożona kopia rejestru z `runtime/orchestrator/0.7.1` (0.7.0, nieaktualna); raport: „ostatniej sesji nie sprawdziłem”; tor ról, testy 9/0/0; 4:54, 13,5 tys. tokenów wyjścia, 3,87 USD | `demo/bez-*` |
| z serwerem MCP, 1. próba | 0.8.0 | `dziennik_audytu` → `isError` „brak dziennika audytu” (serwer z kopii wersji: zły `../runtime`, rejestr z tagu); raport uczciwie „nie da się potwierdzić” | `demo/z-*`, `demo/dym-mcp-*` |
| z serwerem MCP, 2. próba | 0.8.1 | narzędzia działają, ale „ostatnia” sesja = bieżąca; analityk nie miał poprzedniej | `demo/z2-*`, `demo/dym2-mcp-*` |
| z serwerem MCP | 0.8.2 | główny + analityk: `stan_projektu`, `dziennik_audytu(poprzednia)`; `STAN FABRYKI:` z dziennika; reviewer: `dziennik_audytu(ostatnia)` → `DZIENNIK:` (9 zapisów developera, 0 odmów); testy 9/0/0; 3:56, 5 wywołań MCP, 7,7 tys. tokenów wyjścia, 2,32 USD | `demo/z3-*` (scena używa `z2.demo.json` = z3), `demo/dym3-mcp-*` |
| strażnik pytania | 0.8.2 | `stan_projektu(magazyn-demo)` → `PreToolUse hook error: Rozlaczone (hook wlasny-projekt)`; `stan_projektu(sklep-demo)` → ok | `demo/obcy-*` |

Wstawka interaktywna: `/mcp` (orkiestrator ✔ 2 tools), `@orkiestrator:orkiestrator://rejestr` (sesja czyta zasób i odpowiada wersjami), `/orkiestrator:stan-fabryki` z argumentu startowego → „Unknown skill” (serwer łączy się po starcie sesji; komenda działa dopiero w trakcie sesji).

## Jak powtórzyć

```powershell
cd orchestrator
node scripts/doctor.mjs
node scripts/launch.mjs sklep-demo --check                       # MCP: orkiestrator (stdio) · --mcp-config ... --strict-mcp-config
node scripts/launch.mjs sklep-demo -- -p "Wywolaj stan_projektu dla sklep-demo i dziennik_audytu (sesja: poprzednia)" --output-format stream-json --verbose --permission-mode acceptEdits
node scripts/audyt.mjs sklep-demo                                 # MCP: n wywolan (orkiestrator) · rozlaczenia wlasny-projekt
```

Łańcuch z odcinka: `demo/demo-chain.sh`, `demo/demo-z2.sh`, `demo/demo-z3.sh`, `demo/demo-obcy.sh`.

## Dla dociekliwych

- Limity: `MCP_TIMEOUT` 30 s na start, `timeout` per serwer, wyjście 25 000 tokenów (`MAX_MCP_OUTPUT_TOKENS`), ostrzeżenie od 10 000; wywołanie > 2 min idzie w tło.
- Subagenci dziedziczą narzędzia MCP z głównej sesji; `tools: mcp__serwer__*` zawęża; `mcpServers` w definicji roli (także w `--agents`).
- `claude mcp add/add-json/get/list/remove`, `reset-project-choices`; `enableAllProjectMcpServers`, `allowedMcpServers`/`deniedMcpServers`, `disabledMcpjsonServers`.
- Bezpieczeństwo: Anthropic nie audytuje serwerów; treść z serwerów to potencjalny prompt injection; serwer waliduje argumenty, bo przy tool search Claude woła narzędzie, nie widząc parametrów.
- Źródła z datą: `docs-check.md`.

## Pułapki z odcinka

- Serwer z kopii przypiętej wersji nie wie, gdzie jest żywy rejestr i runtime: ścieżki muszą przyjść z launchera (0.8.1).
- „Ostatnia” sesja w dzienniku to zwykle sesja bieżąca (hooki piszą od startu): do stanu sprzed delegacji służy `poprzednia` (0.8.2).
- Komenda promptu serwera (`/serwer:prompt`) nie działa jako argument startowy `claude "..."`: serwer łączy się po starcie.
- `--add-dir` na katalog przypiętej wersji daje agentowi bez MCP dostęp do zamrożonej kopii rejestru, która bywa nieaktualna.
- W `-p` nie ma OAuth ani zatwierdzeń: tylko stdio i `allow` w polityce; `--strict-mcp-config` chroni przed serwerami użytkownika i projektu.
