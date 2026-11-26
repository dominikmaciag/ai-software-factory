# Orkiestrator AI Software Factory

Niezależny produkt (osobne repozytorium, SemVer w `VERSION`), który prowadzi zespół agentów Claude Code przez cykl wytwarzania oprogramowania w wielu projektach. Projekty aplikacji są osobnymi repozytoriami w `../projects/`; dane wykonawcze żyją w `../runtime/` poza Git.

## Zasady nadrzędne

- KISS, YAGNI, Evidence over Claims, Deterministic over Probabilistic.
- Status PASS bez dowodu (wynik polecenia, exit code, SHA) nie istnieje.
- Brak dostępu lub brak dowodu oznacza blokadę, nie domniemany sukces.

## Struktura (stan po E002)

- `.claude/` — natywne elementy Claude Code: `settings.json`, `rules/`, `hooks/`, `agents/`, `skills/`.
- `scripts/doctor.mjs` — walidacja konfiguracji repozytorium (`node scripts/doctor.mjs`), exit 1 przy blokerach.
- `registry/` — rejestr projektów (wypełniany od E003).
- `docs/decisions/` — rejestr decyzji architektonicznych (ADR).

Katalogi spoza `.claude/` są naszą konwencją, nie mechanizmem Claude Code. Nowy katalog powstaje dopiero wtedy, gdy odcinek go używa.

## Praca w tym repozytorium

- Przed zmianą konfiguracji uruchom `node scripts/doctor.mjs`; po zmianie uruchom ponownie i podaj wynik.
- Odpowiadaj po polsku, terminy techniczne po angielsku tam, gdzie są naturalne.
- Nie modyfikuj `VERSION` i `CHANGELOG.md` bez osobnego polecenia.
