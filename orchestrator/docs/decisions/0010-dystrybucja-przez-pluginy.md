# ADR 0010: Dystrybucja przez pluginy; polityka i serwer MCP zostają w launcherze (E011)

Data: 2026-11-27. Status: przyjęta.

## Kontekst

Do wersji 0.8 zespół agentów trafiał do sesji projektu przez flagi launchera: `--agents` (role), `--add-dir` (skille), `--settings` (polityka z hookami), `--mcp-config` (serwer MCP). Projekt bez launchera nie miał niczego, a „zainstalowanie” zespołu w drugim projekcie oznaczało wpis w rejestrze i wiarę, że flagi się zgadzają. Claude Code ma natywny mechanizm paczek: plugin (`.claude-plugin/plugin.json`, katalogi `agents/`, `skills/`, `hooks/hooks.json`) i katalog pluginów (`.claude-plugin/marketplace.json`), z instalacją w zakresie projektu (`enabledPlugins` w `.claude/settings.json` projektu).

## Decyzja

1. **Trzy pluginy składane ze źródeł** skryptem `scripts/pack.mjs`: `asf-core` (hooki, kontrakty ról, procedury), `asf-profil-java` (role analityk, developer, tester, reviewer; skille `java-spring`, `testy-java`, `review-java`; hook `talerz-na-przejsciu`), `asf-profil-angular` (skill `angular`). Źródła zostają w `.claude/`, `kontrakty/`, `policies/`; `plugins/` jest wynikiem pakowania trzymanym w Git, bo przypięta wersja (tag) musi go zawierać. Doctor sprawdza `pack --check`.
2. **Profil technologiczny to plugin.** Rdzeń jest wspólny; projekt bierze rdzeń i plugin swojego profilu z rejestru (`java-spring` → `asf-profil-java`).
3. **Katalog pluginów ma wersję w nazwie** (`asf-0-9-0`) i wskazuje przypiętą kopię wydania (`runtime/orchestrator/<wersja>/`, ten sam mechanizm co w ADR 0003). Wpis w projekcie `asf-core@asf-0-9-0` mówi wprost, które wydanie jest zainstalowane; dwie wersje mogą żyć obok siebie w różnych projektach. Automatyczne aktualizacje dla takich katalogów są domyślnie wyłączone (docs), więc wersja zmienia się tylko przez `install.mjs`.
4. **Instalator** `scripts/install.mjs <projekt> [--wersja]`: walidacja (`claude plugin validate --strict`), dodanie katalogu, instalacja `--scope project`, usunięcie pluginów poprzedniej wersji, przypięcie w rejestrze, notatka migracji.
5. **SemVer to nasza umowa.** Dokumentacja nie sprawdza formatu pola `version`, tylko jego zmianę; pilnują go `release.mjs` (podbija `VERSION` i pakuje pluginy w tym samym commicie) i doctor (wersje w manifestach = `VERSION`). Kompatybilność z Claude Code: pole `engines` w manifeście = `claude_min_version`.
6. **Poza pluginem zostają dwie rzeczy:**
   - polityka uprawnień (`--settings`): dokumentacja nie opisuje reguł uprawnień dostarczanych przez plugin;
   - serwer MCP (`--mcp-config` + `--strict-mcp-config`): sprawdzone 27.11.2026 na Claude Code 2.1.332, że tryb ścisły wyłącza także serwer zadeklarowany w pluginie (`mcp_servers: []`), a bez trybu ścisłego do sesji `-p` wchodzą serwery użytkownika (ADR 0009).
7. **Migracja 0.8 → 0.9.** Po spakowaniu Claude Code nadaje nazwy z przedrostkiem pluginu: rola `developer` → `asf-profil-java:developer`, skill `testy-java` → `asf-profil-java:testy-java`. Hooki kontraktów i bramki obcinają przedrostek, matcher `SubagentStop` przyjmuje obie postacie, polityka ma `allow` dla obu nazw skilla, karty ról wskazują skille pełną nazwą. Nazwy narzędzi MCP się nie zmieniają.

## Konsekwencje

- Projekt widzi w swoim repozytorium, czego używa: dwa wpisy `enabledPlugins`. Otwarty zwykłym `claude` też dostaje role, skille i hooki; bez launchera nie ma jednak polityki uprawnień, serwera MCP ani zmiennych `ASF_*` (dziennik audytu i bramka człowieka wymagają launchera).
- Launcher dla wersji ≥ 0.9.0 nie przekazuje już `--agents` ani `--add-dir` i odmawia startu, gdy projekt nie ma zainstalowanych pluginów przypiętej wersji. Wersje < 0.9.0 działają po staremu.
- Katalog lokalny jest czytany w miejscu (bez kopii do pamięci podręcznej), więc przypiętej kopii wydania nie wolno edytować. Dla zespołu na wielu komputerach źródłem katalogu powinno być repozytorium git z tagiem (`ref`), a projekt powinien mieć `extraKnownMarketplaces`; to wchodzi razem z rejestrem projektów (E012+).
- Role w pluginie ignorują pola `hooks`, `mcpServers`, `permissionMode` (docs): nasze karty ich nie używają.
