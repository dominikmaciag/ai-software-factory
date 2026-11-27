# ADR 0007: Strażnik deterministyczny to hook `command` albo reguła deny; obserwacja to dziennik audytu (E008)

Data: 2026-11-27. Status: przyjęta.

## Kontekst

Dokumentacja Claude Code opisuje 34 zdarzenia hooków i pięć typów handlerów (`command`, `http`, `mcp_tool`, `prompt`, `agent`). Część zdarzeń może blokować (exit 2 albo decyzja w JSON: `permissionDecision: deny`, `decision: block`), część tylko obserwuje. Hooki `prompt` i `agent` są oceną modelu, więc nie są deterministyczne. Reguły `deny`/`ask` z uprawnień są sprawdzane niezależnie od wyniku hooka.

## Decyzja

1. Każda zasada, która ma być pewna, dostaje nośnik deterministyczny: regułę `deny` w polityce (gdy da się ją wyrazić wzorcem narzędzia) albo hook `command` na `PreToolUse` z `permissionDecision: deny` i powodem dla modelu. Hooki `prompt`/`agent` służą tylko jako sygnał (ostrzeżenie, kontekst), nigdy jako bramka.
2. Pliki zarezerwowane dla człowieka (`pom.xml`, `build.gradle*`, `settings.gradle*`, `package*.json`) chroni hook `chron-zaleznosci.mjs`; powód odmowy każe zgłosić potrzebę w `BLOKADY` raportu, nie obchodzić blokady.
3. Czarna skrzynka: hook `audyt.mjs` na zdarzeniach obserwujących (`PostToolUse`, `PostToolUseFailure`, `SubagentStart`, `SubagentStop`, `SessionEnd`) zapisuje dziennik `runtime/<projekt>/audyt/<session_id>.jsonl`; hooki blokujące dopisują własne odmowy. `scripts/audyt.mjs` podsumowuje dziennik. Dziennik jest poza Gitem (runtime), ale jest dowodem do raportów (Evidence over Claims).
4. Hooki polityki idą do sesji projektu z przypiętej wersji orkiestratora przez `--settings` (ADR 0002/0003); hooki projektu (`.claude/settings.json`) pozostają niezależne i łączą się z nimi.

## Konsekwencje

- Odmowa hooka nie zależy od trybu uprawnień ani od `permissionMode` subagenta; to jest cały sens semafora.
- Dziennik rośnie z każdą sesją: czyścić razem z `runtime/` albo archiwizować do dowodów odcinka.
- `PostToolUse` nie cofnie wykonanego wywołania; do zatrzymania służy wyłącznie `PreToolUse` (albo `Stop`/`SubagentStop` dla raportów).
