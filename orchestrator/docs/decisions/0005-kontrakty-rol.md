# ADR 0005: Rola subagenta ma kontrakt egzekwowany hookami (E006)

Data: 2026-11-26. Status: przyjęta.

## Kontekst

Moduł M04 wymaga ról z modelem, narzędziami, uprawnieniami, kontraktami wejścia/wyjścia i izolacją kontekstu. Dokumentacja Claude Code daje natywnie: `model`, `effort`, `tools`/`disallowedTools`, `mcpServers`, osobne okno kontekstu subagenta (CLAUDE.md, git status, skille na starcie; bez historii rozmowy) i hooki `PreToolUse`/`SubagentStop`. Nie daje schematu wejścia/wyjścia dla zwykłego subagenta (schemat JSON istnieje tylko dla `agent()` w Workflow i dla `-p --json-schema`).

## Decyzja

1. Każda rola ma plik `kontrakty/<rola>.json`: `model`, `narzedzia` (muszą zgadzać się z frontmatterem `.claude/agents/<rola>.md`; doctor to sprawdza), `wejscie` (wymagane sekcje briefu, linie `NAZWA:`), `wyjscie` (wymagane linie raportu).
2. Kontrakt wejścia egzekwuje hook `kontrakt-wejscia.mjs` (`PreToolUse` na `Agent`, `deny` z listą braków); kontrakt wyjścia egzekwuje `kontrakt-wyjscia.mjs` (`SubagentStop`, `block` z listą braków), który zastępuje `dowod-w-raporcie.mjs` z E005. Bramka człowieka (ADR 0004) zostaje; `deny` ma pierwszeństwo przed `defer`, więc człowiek dostaje do zatwierdzenia tylko kompletny brief.
3. Zespół minimalny: analityk (haiku, tylko odczyt) → developer → tester (odczyt + Bash) → reviewer. Kolejność i role to konwencja kursu (plan §5), zapisana w `policies/delegowanie.md`.
4. Kontrakty żyją w orkiestratorze i podlegają wersjonowaniu razem z nim (ADR 0003); projekt nie ma własnych kopii.

## Konsekwencje

- Kontrakt jest sprawdzany składniowo (obecność sekcji/linii), nie semantycznie; jakość kryteriów to nadal praca modelu. Semantykę sprawdzają kolejne role (tester, reviewer) i człowiek.
- Rola bez pliku kontraktu (np. wbudowane Explore/Plan) nie jest kontrolowana.
- Natywna droga do schematów wyjścia (Workflow `schema`, `--json-schema`) wraca w E018.
