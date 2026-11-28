# Docs-check E011 — Dystrybucja (pluginy, marketplace, wersje)

Data sprawdzenia: 27.11.2026. Źródła: oficjalna dokumentacja Claude Code. Skróty: [P] `code.claude.com/docs/en/plugins`, [R] `…/plugins-reference`, [K] `…/plugins/components`, [L] `…/plugins/loading`, [C] `…/plugins/cli-reference`, [M] `…/plugin-marketplaces`, [MR] `…/plugins/marketplace-reference`, [D] `…/discover-plugins`, [O] `…/plugins/org`, [H] `…/plugins/host-marketplace`.

## Plugin

| # | Twierdzenie | Źródło |
|---|---|---|
| 1 | Manifest to `.claude-plugin/plugin.json`; jest opcjonalny. Pozostałe elementy leżą w katalogu głównym pluginu, nie w `.claude-plugin/`. | [R] |
| 2 | Rozpoznawane miejsca: `skills/<nazwa>/SKILL.md`, `commands/`, `agents/`, `hooks/hooks.json`, `.mcp.json`, `bin/` (trafia na PATH narzędzia Bash), a także `.lsp.json`, `output-styles/`, `workflows/`, `themes/`, `monitors/`. | [R] |
| 3 | `CLAUDE.md` w katalogu pluginu nie jest wczytywany; walidator ostrzega. | [R] |
| 4 | W manifeście wymagane jest tylko `name` (kebab-case). Opcjonalne m.in. `version`, `description`, `author`, `engines` (zakres wersji `claude-code`), `dependencies`, `userConfig`. | [R] |
| 5 | `version` nie jest sprawdzane jako SemVer. Ustawiona wersja przypina użytkowników do chwili jej zmiany; bez wersji używany jest skrót commita (12 znaków). | [L], [R] |
| 6 | Aktualizacja jest wykrywana po zmianie wyliczonej wersji; ta sama wersja oznacza „już najnowsza” i brak podmiany. | [L] |
| 7 | Plugin jest kopiowany do pamięci podręcznej `cache/<marketplace>/<plugin>/<wersja>/`; pliki spoza katalogu pluginu nie są kopiowane, ścieżki wychodzące poza plugin są odrzucane. | [K], [R] |
| 8 | `${CLAUDE_PLUGIN_ROOT}` to katalog zainstalowanej wersji (zmienia się przy aktualizacji); `${CLAUDE_PLUGIN_DATA}` przetrwa aktualizacje; `${CLAUDE_PROJECT_DIR}` to katalog projektu. Zmienne są dostępne w hookach i serwerach MCP, nie w poleceniach narzędzia Bash. | [R], [K] |
| 9 | Skill z pluginu ma nazwę `/<plugin>:<katalog>`; subagent `<plugin>:<nazwa>`. | [K] |
| 10 | W subagentach z pluginu pola `permissionMode`, `hooks`, `mcpServers`, `initialPrompt` są ignorowane. | [K] |
| 11 | Hooki pluginu: `hooks/hooks.json` z kluczem `hooks` na górze (ten sam kształt co w ustawieniach). | [K] |
| 12 | Serwer MCP z pluginu: `.mcp.json`; narzędzia mają nazwy `mcp__plugin_<plugin>_<serwer>__<narzędzie>`. | [K] |
| 13 | Test lokalny: `claude --plugin-dir ./plugin` (można powtarzać); `claude plugin validate <ścieżka>` z `--strict` i `--json`; `/reload-plugins`, `claude plugin list --json`, `claude plugin details <nazwa>`. | [P], [C] |

## Marketplace i instalacja

| # | Twierdzenie | Źródło |
|---|---|---|
| 14 | Katalog pluginów to `.claude-plugin/marketplace.json`; wymagane `name`, `owner.name`, `plugins`; wpis pluginu ma `name` i `source`. | [M], [MR] |
| 15 | Źródła: ścieżka względna (bez `..`), `github` (`repo`, `ref`, `sha`), `url` (dowolny git), `git-subdir`, `npm`, `archive`, `command`. | [MR] |
| 16 | Przypięcie: `ref` to gałąź albo tag, `sha` to pełny commit; gdy są oba, wygrywa `sha`. Wersja z `plugin.json` ma pierwszeństwo przed wersją z wpisu. | [MR], [L] |
| 17 | Dodanie i instalacja: `claude plugin marketplace add <źródło>`, `claude plugin install <nazwa>@<marketplace> --scope project`; w sesji `/plugin marketplace add` i `/plugin install`. | [D] |
| 18 | Zakresy: user (`~/.claude/settings.json`, domyślny w CLI), project (`.claude/settings.json`, w repozytorium), local (`.claude/settings.local.json`), managed. | [D], [L] |
| 19 | Repozytorium może wskazać marketplace i pluginy w `.claude/settings.json`: `extraKnownMarketplaces` i `enabledPlugins`. Działa dopiero po zaakceptowaniu zaufania do katalogu; `enabledPlugins` niczego nie instaluje, każdy uruchamia instalację sam. | [O] |
| 20 | Automatyczne aktualizacje są domyślnie wyłączone dla marketplace'ów innych niż oficjalne (także lokalnych). Ręcznie: `claude plugin update <plugin>@<marketplace>`, `claude plugin marketplace update`. | [L], [D] |
| 21 | Marketplace może być katalogiem lokalnym albo prywatnym repozytorium git (dane logowania z systemowego git). | [H] |
| 22 | `CLAUDE_CODE_SYNC_PLUGIN_INSTALL=1` sprawia, że uruchomienia `-p` czekają na instalację pluginów; `CLAUDE_CODE_PLUGIN_SEED_DIR` podaje gotowy katalog pluginów (tylko do odczytu). | [O], [L] |
| 23 | Ograniczenia organizacji: `strictKnownMarketplaces`, `blockedMarketplaces`, wymuszone `enabledPlugins` w ustawieniach zarządzanych. | [O] |

## Czego dokumentacja nie mówi (sprawdzimy w demo)

- Czy plugin może dostarczyć reguły uprawnień albo własne `settings.json`: **brak w przeczytanych stronach**. Przyjmujemy, że nie; polityka uprawnień zostaje po stronie launchera.
- Czy `/plugin validate` działa w sesji: brak; używamy `claude plugin validate`.
- Jak hooki i role z pluginu zachowują się w torze `-p` z naszą polityką `dontAsk`: do sprawdzenia w przebiegu demo, wynik trafi do materiałów bez upiększania.
