# Orkiestrator AI Software Factory

Niezależny produkt (osobne repozytorium, SemVer w `VERSION`), który prowadzi zespół agentów Claude Code przez cykl wytwarzania oprogramowania w wielu projektach. Projekty aplikacji są osobnymi repozytoriami w `../projects/`; dane wykonawcze żyją w `../runtime/` poza Git.

## Zasady nadrzędne

- KISS, YAGNI, Evidence over Claims, Deterministic over Probabilistic.
- Status PASS bez dowodu (wynik polecenia, exit code, SHA) nie istnieje.
- Brak dostępu lub brak dowodu oznacza blokadę, nie domniemany sukces.

## Struktura (stan po E004)

- `.claude/` — natywne elementy Claude Code: `settings.json`, `rules/`, `hooks/`, `agents/`, `skills/`.
- `scripts/doctor.mjs` — walidacja konfiguracji repozytorium (`node scripts/doctor.mjs`), exit 1 przy blokerach.
- `registry/projects.yaml` — rejestr projektów: identyfikator, ścieżka, profil, przypięta wersja orkiestratora.
- `policies/project-base.json` — polityka bazowa dla sesji w projektach (uprawnienia, hook stempla); `${ORCHESTRATOR}` = ścieżka orkiestratora.
- `scripts/launch.mjs <projekt>` — uruchamia Claude Code w projekcie z polityką **przypiętej** wersji orkiestratora (tag Git wyciągnięty do `../runtime/orchestrator/<wersja>/`), przekazaną przez `--settings`; ustawienia projektu czyta sam Claude Code.
- `scripts/release.mjs <major|minor|patch>` — wydanie: SemVer w `VERSION`, wpis w `CHANGELOG.md`, tag `vX.Y.Z`; tylko z `ASF_RELEASE=1`.
- `orchestrator.json` — metadane (m.in. minimalna wersja Claude Code sprawdzana przez doctora).
- `docs/decisions/` — rejestr decyzji architektonicznych (ADR).

Katalogi spoza `.claude/` są naszą konwencją, nie mechanizmem Claude Code. Nowy katalog powstaje dopiero wtedy, gdy odcinek go używa.

## Praca w tym repozytorium

- Przed zmianą konfiguracji uruchom `node scripts/doctor.mjs`; po zmianie uruchom ponownie i podaj wynik.
- Odpowiadaj po polsku, terminy techniczne po angielsku tam, gdzie są naturalne.
- Nie modyfikuj `VERSION` i `CHANGELOG.md` bez osobnego polecenia; wydanie robi `scripts/release.mjs` w zadaniu wydania (ADR 0003).
