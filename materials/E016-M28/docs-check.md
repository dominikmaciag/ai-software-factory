# Docs-check E016 — Management CLI (polecenia fabryki)

Data sprawdzenia: 3.12.2026. Własne CLI orkiestratora (`asf init | register | select | run | status | audit | upgrade | rollback`) to **nasza konwencja**; z dokumentacji Claude Code pochodzą polecenia, które CLI wywołuje pod spodem (pluginy, `--settings`, `--resume`). Źródła: [PC] `code.claude.com/docs/en/plugins/cli-reference`, [PI] `code.claude.com/docs/en/plugins/install`, oraz twierdzenia z E004, E011, E012, E013, E015.

## Polecenia pluginów używane przez `upgrade` i `rollback`

| # | Twierdzenie | Źródło |
|---|---|---|
| 1 | `claude plugin install <plugin>@<katalog> --scope project` instaluje plugin w zakresie projektu (wpis `enabledPlugins` w `.claude/settings.json`). | [PI], E011 |
| 2 | `claude plugin uninstall <plugin>@<katalog> --scope project` usuwa plugin z jednego zakresu (aliasy `remove`, `rm`); `--prune` usuwa osierocone zależności. | [PC] |
| 3 | `claude plugin update <plugin>@<katalog>` przenosi plugin na najnowszą wersję, jaką oferuje jego katalog; nowa wersja ładuje się w następnej sesji (albo po `/reload-plugins`). | [PC] |
| 4 | `claude plugin marketplace update [nazwa]` odświeża katalog (bez nazwy: wszystkie), nie zmieniając zainstalowanych pluginów; `marketplace remove` ostatniego zakresu odinstalowuje pluginy z tego katalogu. | [PC] |
| 5 | `claude plugin list` wypisuje zainstalowane pluginy z wersją, zakresem i stanem; `--json` dla skryptów. | [PC] |
| 6 | `claude plugin disable` / `enable` wyłącza albo włącza plugin bez odinstalowania. | [PC] |

**Konsekwencja:** nasz katalog ma wersję w nazwie (`asf-0-13-0`), więc `plugin update` nie zmieni wersji (katalog oferuje jedną). Dlatego `upgrade` i `rollback` to u nas: instalacja paczek z innego katalogu (inne wydanie) i odinstalowanie poprzednich, czyli dokładnie to, co robi `install.mjs --wersja` (E011). `rollback` = `install.mjs --wersja <poprzednia>` plus wpis w rejestrze; żadnego nowego mechanizmu Claude Code.

## Mechanizmy z poprzednich odcinków

| # | Twierdzenie | Źródło |
|---|---|---|
| 7 | Przypięcie projektu do wersji orkiestratora przez tag Git i katalog `runtime/orchestrator/<wersja>` (pinning). | E004, ADR 0003 |
| 8 | `--settings` przekazuje politykę; `--resume <sesja>` wznawia sesję zatrzymaną na bramce człowieka. | E003, E005 |
| 9 | Routing identyfikatora do projektu (`select` = `route.mjs`). | E012, ADR 0011 |
| 10 | Bootstrap projektu w pięciu krokach (`init` = `bootstrap.mjs`). | E013, ADR 0012 |
| 11 | Cztery warstwy ustawień i `--zezwol` (`run` przekazuje je do launchera). | E015, ADR 0014 |

## Czego dokumentacja nie opisuje

- Jak zbudować własne CLI nad Claude Code: to zwykły program (u nas Node, bez zależności), który uruchamia `claude` z argumentami. Nic do sprawdzenia.
- Czy `plugin uninstall` wersji X i `plugin install` wersji Y w jednym przebiegu zostawiają spójny `enabledPlugins`: sprawdzone w E011 (`install.mjs`), potwierdzę ponownie przy `rollback`.

## Rozbieżność z planem kursu (do powiedzenia wprost)

Plan kursu proponuje na koniec poziomu 1 tag `v0.1.0`. Nasz orkiestrator ma już `v0.13.0`, bo od E004 każdy odcinek wydaje wersję SemVer (ADR 0003). Poziom 1 zamyka więc wydanie `0.14.0`, a nie `0.1.0`; tag `E016` w monorepo zostaje znacznikiem bramki.
