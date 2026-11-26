# ADR 0002: Launcher zamiast dziedziczenia konfiguracji

Data: 2026-11-25 · Status: przyjęta · Odcinek: E003

## Kontekst

Claude Code czyta konfigurację z katalogu, w którym działa (i jego nadrzędnych), nie z sąsiedniego repozytorium. Projekty w `../projects/` są niezależnymi repozytoriami, więc polityka orkiestratora nie obowiązuje w ich sesjach sama z siebie. Plan kursu wskazuje trzy drogi: plugin, launcher albo jawna konfiguracja przez Agent SDK.

## Decyzja

1. Projekty są rejestrowane w `registry/projects.yaml` (identyfikator, ścieżka, profil, przypięta wersja orkiestratora).
2. `scripts/launch.mjs <projekt>` składa **efektywne ustawienia**: `policies/project-base.json` (polityka orkiestratora, ścieżki hooków absolutne) + `.claude/settings.json` projektu (listy sumowane, hooki sumowane), zapisuje je w `../runtime/<projekt>/settings.effective.json` (poza Git) i uruchamia `claude --settings <plik>` w katalogu projektu.
3. `--check` pokazuje efektywne ustawienia bez uruchamiania sesji; nieznany projekt lub brak ścieżki kończy się exit 2.
4. Sesja projektu dostaje stempel orkiestratora przez hook `SessionStart` (wersja, projekt, profil, runtime).

## Konsekwencje

- Jeden orkiestrator, wiele projektów, zero kopiowania konfiguracji do repozytoriów aplikacji.
- Efektywne ustawienia są plikiem, który można obejrzeć i zweryfikować (doctor sprawdza rejestr i politykę).
- Pinning wersji i plugin jako kanał dystrybucji: E004, E011.
