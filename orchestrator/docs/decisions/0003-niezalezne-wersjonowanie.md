# ADR 0003: Niezależne wersjonowanie orkiestratora i projektów

Data: 2026-11-26 · Status: przyjęta · Odcinek: E004

## Kontekst

Orkiestrator i projekty to osobne repozytoria Git z własnym cyklem życia. Zmiana polityki orkiestratora (np. nowy `deny`) nie może z dnia na dzień zmienić zachowania sesji w projekcie, który tej zmiany nie przyjął. Potrzebna jest wersja orkiestratora jako pojęcie pierwszej klasy i jawne przypięcie projektu do wersji.

## Decyzja

1. Orkiestrator ma wersję SemVer w `VERSION`, wpisy w `CHANGELOG.md` i tag Git `vX.Y.Z` na commit wydania. MAJOR: zmiana łamiąca politykę lub kontrakt dla projektów; MINOR: nowa funkcja lub nowa reguła; PATCH: poprawka bez zmiany zachowania.
2. Wydanie to osobne zadanie: `ASF_RELEASE=1 node scripts/release.mjs <major|minor|patch> [-- opis]`. W zwykłej sesji hook `chron-wersje` (PreToolUse, exit 2) blokuje edycję `VERSION` i `CHANGELOG.md`.
3. Każdy projekt w `registry/projects.yaml` ma `orchestrator_version`: numer wersji (pinning) albo `latest` (bieżący checkout, bez pinningu; dozwolone tylko do eksperymentów, doctor ostrzega).
4. Launcher uruchamia sesję z polityką **przypiętej** wersji: wyciąga tag do `../runtime/orchestrator/<wersja>/` (`git worktree add --detach`) i stamtąd bierze `policies/project-base.json` oraz hooki. Dwie wersje mogą działać obok siebie w dwóch projektach.
5. Launcher przekazuje przez `--settings` **tylko** politykę orkiestratora. Ustawienia projektu (`.claude/settings.json`) Claude Code czyta sam z katalogu roboczego; ich kopiowanie (E003) dublowało hooki projektu.
6. Doctor sprawdza: każda przypięta wersja ma tag; wzorce ścieżek w polityce są zakotwiczone w katalogu roboczym (`./…`), nie w katalogu pliku ustawień (`/…`); zainstalowana wersja Claude Code nie jest niższa niż `claude_min_version` z `orchestrator.json`.

## Konsekwencje

- Aktualizacja orkiestratora nie zmienia projektu, dopóki ktoś świadomie nie przepnie `orchestrator_version`.
- Stempel sesji (`SessionStart`) mówi, która wersja prowadzi sesję; dowód w transkrypcie.
- Pliki w `runtime/orchestrator/<wersja>/` są kopiami tagów, poza Git; można je usunąć, launcher wyciągnie je ponownie.
- Migracje między wersjami, profile i dystrybucja jako plugin: E011, E055.
