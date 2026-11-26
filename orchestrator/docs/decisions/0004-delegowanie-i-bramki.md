# ADR 0004: Główny agent deleguje, bramki są hookami (E005)

Data: 2026-11-26. Status: przyjęta.

## Kontekst

Moduł M03 wymaga od głównego orkiestratora klasyfikacji, dekompozycji, routingu, zależności, eskalacji i human-in-the-loop. Dokumentacja Claude Code daje: subagentów (`.claude/agents/*.md`, `--agents`), wybór subagenta po polu `description`, osobne okno kontekstu subagenta i podsumowanie wracające do głównej rozmowy, hooki `PreToolUse` (decyzje `allow`/`deny`/`ask`/`defer`) i `SubagentStop` (`block` z powodem). Nie daje natywnych priorytetów, zależności ani eskalacji.

## Decyzja

1. Subagenci orkiestratora żyją w `.claude/agents/` przypiętej wersji; launcher zamienia je na JSON i przekazuje przez `--agents` (nic nie jest kopiowane do projektu, tak jak polityka przez `--settings`, ADR 0002).
2. Procedura delegowania (`policies/delegowanie.md`) trafia do kontekstu sesji projektu przez hook `SessionStart` (stempel), bo CLAUDE.md orkiestratora nie jest czytany w sesji projektu. Klasyfikacja ryzyka, kolejność kart i wymóg dowodu to nasza konwencja, nazwana tak w filmie.
3. To, co ma być pewne, jest hookiem, nie prośbą: `glowny-nie-edytuje` (główny agent nie edytuje kodu), `bramka-czlowieka` (pierwsza delegacja do developera w sesji czeka na zgodę: `defer` w `-p`, `zgoda.mjs`, `--resume`), `dowod-w-raporcie` (`SubagentStop` odsyła raport bez linii `DOWÓD:`).
4. Routing pozostaje decyzją modelu (opis subagenta); deterministyczne są tylko bramki i reguły `Agent(nazwa)`.

## Konsekwencje

- Sesja z bramką działa w pełni tylko w trybie `-p` (`defer` w sesji interaktywnej jest ignorowany; tam zgodę daje zwykłe pytanie o uprawnienie).
- Każdy subagent to osobny kontekst i osobny koszt; delegujemy to, co gadatliwe (testy) lub wymaga świeżego spojrzenia (review).
- Pełny zespół, kontrakty wejścia/wyjścia i uprawnienia per rola: E006.
