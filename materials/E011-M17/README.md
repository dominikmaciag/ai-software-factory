# E011 · Dystrybucja

Level 1 · Foundation · moduł M17 · kod: `orchestrator/` @ tag `E011` (wydania `v0.9.0`, `v0.9.1`, `v0.9.2`), `projects/sklep-demo` i `projects/magazyn-demo` @ tag `E011`

## Pytanie odcinka

**Jak dać ten sam zespół agentów drugiemu projektowi, żeby za miesiąc oba miały tę samą, znaną wersję?** Pakujemy orkiestrator w plugin z numerem wersji, wystawiamy go w katalogu pluginów (marketplace) i instalujemy w projekcie jednym poleceniem.

## Pojęcia z odcinka

| Pojęcie | Co to znaczy | Źródło |
|---|---|---|
| plugin | katalog z rolami (`agents/`), skillami (`skills/`), hookami (`hooks/hooks.json`) i manifestem `.claude-plugin/plugin.json` (nazwa, wersja) | [plugins](https://code.claude.com/docs/en/plugins), [plugins-reference](https://code.claude.com/docs/en/plugins-reference) |
| marketplace (katalog pluginów) | `.claude-plugin/marketplace.json`: lista pluginów i miejsc, skąd je wziąć | [plugin-marketplaces](https://code.claude.com/docs/en/plugin-marketplaces) |
| instalacja w projekcie | `claude plugin install <plugin>@<katalog> --scope project`: wpis `enabledPlugins` w `.claude/settings.json` projektu | [discover-plugins](https://code.claude.com/docs/en/discover-plugins) |
| migracja | lista rzeczy, które po spakowaniu nazywają się inaczej (nazwa z kursu) | ADR 0010 |
| profil technologiczny | rdzeń `asf-core` plus plugin profilu (`asf-profil-java`, `asf-profil-angular`); nazwa z kursu | ADR 0010 |

## Co jest w orkiestratorze 0.9.2

- `scripts/pack.mjs`: składa `plugins/asf-core` (hooki, kontrakty ról, procedury), `plugins/asf-profil-java` (role analityk, developer, tester, reviewer; skille `java-spring`, `testy-java`, `review-java`; hook `talerz-na-przejsciu`) i `plugins/asf-profil-angular` (skill `angular`) oraz `.claude-plugin/marketplace.json`. Źródła zostają w `.claude/`, `kontrakty/`, `policies/`; `plugins/` jest wynikiem pakowania trzymanym w Git. `pack.mjs --check` sprawdza, czy paczki odpowiadają źródłom.
- Katalog pluginów ma wersję w nazwie (`asf-0-9-2`) i wskazuje przypiętą kopię wydania (`runtime/orchestrator/0.9.2/`, mechanizm z E004).
- `scripts/install.mjs <projekt> [--wersja X.Y.Z] [--check]`: walidacja (`claude plugin validate --strict`), dodanie katalogu, instalacja rdzenia i profilu w zakresie projektu, usunięcie paczek poprzedniej wersji, przypięcie w rejestrze, notatka migracji.
- `scripts/launch.mjs`: dla wersji od 0.9.0 nie przekazuje `--agents` ani `--add-dir` na całą wersję; zostawia sobie politykę uprawnień (`--settings`), serwer MCP (`--mcp-config` + `--strict-mcp-config`) i daje rolom odczyt katalogu paczek (`--add-dir …/plugins`). Odmawia startu, gdy projekt nie ma zainstalowanych paczek przypiętej wersji. Wersje starsze działają po staremu.
- `scripts/release.mjs`: po podbiciu `VERSION` pakuje pluginy i dokłada je do commita wydania.
- `scripts/doctor.mjs`: `pack --check`, wersje w manifestach = `VERSION`, `allow` dla skilla z paczki, `claude plugin validate --strict` na każdej paczce (41 testów).
- ADR 0010 „Dystrybucja przez pluginy; polityka i serwer MCP zostają w launcherze”.

## Migracja 0.8 → 0.9

| Co | Przed | Po |
|---|---|---|
| rola | `developer` | `asf-profil-java:developer` (tak samo analityk, tester, reviewer) |
| skill | `/testy-java` | `/asf-profil-java:testy-java` (tak samo `java-spring`, `review-java`) |
| narzędzia serwera MCP | `mcp__orkiestrator__*` | bez zmian (serwer uruchamia launcher) |

Poprawione miejsca: procedura delegowania (pełne nazwy ról), hooki kontraktów i bramki (obcinają przedrostek), matcher `SubagentStop`, polityka (`allow` dla `Skill(asf-profil-java:testy-java)`), karty ról (skille pod pełną nazwą).

## Demo z odcinka (prawdziwe przebiegi)

| Krok | Wersja | Co się stało | Dowody |
|---|---|---|---|
| instalacja w sklepie | 0.9.0 | walidator odrzucił karty `reviewer`, `tester` i skill `review-java`: dwukropek w nieujętym w cudzysłów opisie psuł nagłówek YAML, a Claude Code w takiej sytuacji po cichu pomija pola karty | `demo/sklep-install-0.9.0-walidacja.txt` |
| instalacja i zadanie w sklepie | 0.9.1 | opisy w cudzysłowach, instalacja przeszła; zadanie `liczbaSztuk`: role z paczki, bramka człowieka, 12 testów zielonych, 0 odmów hooków, 3:09; role nie mogły czytać plików skilli (paczka poza katalogiem projektu), tester podał wynik z samego Mavena | `demo/sklep-*` |
| poprawka launchera | 0.9.2 | `--add-dir` na katalog `plugins/` przypiętej wersji; sklep przeinstalowany (bez ponownego przebiegu) | `demo/sklep-install-0.9.2.txt` |
| instalacja i pierwsze zadanie w magazynie | 0.9.2 | z 0.1.0 na 0.9.2 jednym poleceniem; zadanie `zwolnij(sku, ilosc)`: analityk → developer po zgodzie → tester (skrypt `testy.mjs` z katalogu paczki, linia `WYNIK TESTÓW:`) → reviewer; 6 testów zielonych, 0 odmów, 3:30; jedyny błąd narzędzia: „brak poprzedniej sesji” (to była pierwsza sesja w magazynie) | `demo/magazyn-*` |

## Jak powtórzyć

```powershell
cd orchestrator
node scripts/doctor.mjs
node scripts/pack.mjs --check
node scripts/install.mjs magazyn-demo --check     # co zostanie zrobione
node scripts/install.mjs magazyn-demo             # walidacja, katalog, instalacja, rejestr
node scripts/launch.mjs magazyn-demo --check      # pluginy: asf-core@asf-0-9-2, asf-profil-java@asf-0-9-2
```

Łańcuch przebiegu z odcinka: `demo/demo-run.sh <projekt> <prefiks> "<zadanie>"`.

## Dla dociekliwych

- Wszystkie pola manifestu, źródła katalogu (`github`, `url`, `git-subdir`, `npm`), zakresy instalacji, aktualizacje i ograniczenia organizacji: `docs-check.md` (23 twierdzenia z datą).
- Katalog lokalny jest czytany w miejscu (bez kopii do pamięci podręcznej), dlatego przypiętej kopii wydania nie wolno edytować.
- Dla zespołu na wielu komputerach źródłem katalogu powinno być repozytorium git z tagiem (`ref`), a projekt powinien mieć `extraKnownMarketplaces`; to wejdzie razem z rejestrem projektów.
- Pole `version` w manifeście nie jest sprawdzane jako SemVer; SemVer to nasza umowa pilnowana przez `release.mjs` i doctora.

## Pułapki z odcinka

- Dwukropek ze spacją w opisie karty roli albo skilla (bez cudzysłowu) psuje nagłówek YAML. Zwykłe `claude plugin validate` tego nie zatrzymało; dopiero `--strict`.
- `--strict-mcp-config` wyłącza także serwer MCP zadeklarowany w pluginie; bez trybu ścisłego do sesji `-p` wchodzą serwery użytkownika. Dlatego serwer zostaje w launcherze.
- Pliki paczki leżą poza katalogiem projektu: bez dodatkowego katalogu roboczego role nie przeczytają skryptu ani checklisty ze skilla.
- Dokumentacja nie opisuje reguł uprawnień dostarczanych przez plugin: polityka zostaje w launcherze.
- Projekt otwarty zwykłym `claude` też dostanie role, skille i hooki z paczek, ale bez launchera nie ma polityki uprawnień, serwera MCP ani zmiennych `ASF_*` (dziennik audytu i bramka człowieka ich wymagają).

## Ponowny przebieg 24.12.2026 (wersja 2 filmu, nagranie prawdziwego ekranu)

W wersji 2 scena instalacji to nagranie prawdziwego terminala: `node scripts/install.mjs magazyn-demo` wykonane naprawdę na stanie sprzed instalacji (orkiestrator v0.9.2). Wynik jest ten sam: walidacja paczek, dwie instalacje w zakresie projektu, rejestr 0.1.0 → 0.9.2 i dwie nowe linie `enabledPlugins` w ustawieniach magazynu.

Jeśli powtarzasz instalację u siebie: przy pierwszym uruchomieniu instalator dodaje katalog paczek do Claude Code. Gdy katalog jest już znany (tak było na nagraniu), pisze „katalog asf-0-9-2 juz znany” i idzie dalej.
