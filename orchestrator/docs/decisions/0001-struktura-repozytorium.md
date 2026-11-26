# ADR 0001: Struktura repozytorium orkiestratora

Data: 2026-11-25 · Status: przyjęta · Odcinek: E002

## Kontekst

Sylabus kursu wymienia ponad dwadzieścia katalogów docelowych (core, guardians, workflows, integrations, …). Tworzenie ich od razu daje puste foldery bez wartości i zaciemnia, co jest mechanizmem Claude Code, a co naszą konwencją.

## Decyzja

1. Katalog `.claude/` zawiera wyłącznie natywne elementy Claude Code (`settings.json`, `rules/`, `hooks/`, `agents/`, `skills/`).
2. Każdy inny katalog powstaje w odcinku, który go używa (YAGNI). Po E002 istnieją: `scripts/`, `registry/`, `docs/decisions/`.
3. Konfiguracja współdzielona trafia do Git (`.claude/settings.json`, `.mcp.json`); konfiguracja osobista nie (`.claude/settings.local.json`, ignorowana).
4. Poprawność konfiguracji sprawdza deterministyczny skrypt `scripts/doctor.mjs`, uruchamiany też przez hook `SessionStart`.

## Konsekwencje

- Repozytorium rośnie przyrostowo; `README.md` opisuje stan po każdym odcinku.
- Hook z błędem składni nie blokuje (exit 1), dlatego doctor sprawdza skrypty hooków przez `node --check`.
