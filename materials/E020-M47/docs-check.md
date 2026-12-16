# Docs-check E020 — Self-Review każdego agenta

Data sprawdzenia: 4.12.2026. Źródła: [H] `code.claude.com/docs/en/hooks` (odczytana 4.12 przez agenta pomocniczego; sekcje Stop/SubagentStop częściowo ze streszczenia), [K] kod kursu: `.claude/hooks/kontrakt-wyjscia.mjs` (E006, działa od 0.4.0), `kontrakty/<rola>.json`, [SDK] typy `@anthropic-ai/claude-agent-sdk` 0.3.335 (hooki w `options.hooks`, E017).

## Twierdzenia do użycia w filmie

| # | Twierdzenie | Źródło |
|---|---|---|
| 1 | Hook `SubagentStop` dostaje m.in. `agent_id`, `agent_type`, `agent_transcript_path`, `last_assistant_message` (ostatnia wiadomość subagenta) i `stop_hook_active`. | [H] (streszczenie), [K] używane od E006 |
| 2 | Odpowiedź `{"decision":"block","reason":"…"}` zatrzymuje zakończenie subagenta: subagent dostaje `reason` jako kolejną instrukcję i pracuje dalej; `exit 2` z tekstem na stderr działa tak samo. | [H] (streszczenie + tabela decyzji), [K] |
| 3 | `stop_hook_active: true` oznacza, że subagent już kontynuuje po blokadzie; hook ma to sprawdzić, żeby nie blokować w nieskończoność. Dodatkowo Claude Code po ośmiu kolejnych blokadach z rzędu przerywa pętlę (`CLAUDE_CODE_STOP_HOOK_BLOCK_CAP`). | [H] |
| 4 | `SubagentStop` obsługuje `matcher` po typie agenta (jak `SubagentStart`); `Stop` nie ma matchera. Domyślny limit czasu hooka poleceniowego: 600 s. | [H] wprost |
| 5 | `PreToolUse` na `Agent` z `permissionDecision: deny` blokuje delegację (handoff) z powodem: tak działają `kontrakt-wejscia`, `bramka-czlowieka`, `bramki-przed-review`. | [K], [H] |
| 6 | W Agent SDK hooki rejestruje się w `options.hooks` dla tych samych zdarzeń (`PreToolUse` użyte w E017); hook SDK, który przekroczy limit czasu, blokuje wywołanie. | [SDK] typy, [H] |

## Czego dokumentacja nie potwierdza (sprawdzę przebiegiem)

- Czy `last_assistant_message` w `SubagentStop` zawiera cały raport roli, gdy raport jest długi (w E006–E019 tak, ale sprawdzę na raporcie z sekcją self-review).
- Czy blokada `SubagentStop` z powodem „uzupełnij SELF-REVIEW” skutkuje nową, pełną wiadomością końcową (nie tylko dopiskiem), bo kontrakt wyjścia czyta tylko ostatnią wiadomość.
- Czy `matcher` po typie agenta działa dla ról z pluginu (`asf-profil-java:developer`): dziś hooki bez matchera filtrują po `agent_type` same.

## Sprawdzone przebiegiem (4.12.2026)

| Pytanie | Wynik | Dowód |
|---|---|---|
| `last_assistant_message` zawiera cały raport roli | TAK: raporty 2–5 KB z sekcją `SELF-REVIEW:` czytane w całości (analityk, developer, tester, reviewer w PLAT-7) | `evidence/plat7-hooki-audyt.jsonl` |
| blokada `SubagentStop` daje nową pełną wiadomość końcową | TAK, gdy rola się stosuje (PLAT-7: wszystkie raporty po jednej wiadomości); gdy brief każe pominąć sekcję, druga wiadomość też jej nie ma: `stop_hook_active` → przepuszczone jako `wymuszony` | `evidence/negC-audyt.jsonl` |
| `matcher` po typie agenta dla ról z pluginu | nie użyty: hooki filtrują po `agent_type` same (`asf-profil-java:developer` → `developer`); działa dla obu profili | `evidence/plat7-hooki-audyt.jsonl` |
| hook `PreToolUse Agent` w sesji silnika (SDK) | działa jak w CLI: `handoff` czyta checkpoint przez `ASF_ZADANIE` i daje `allow` ze źródłem | `evidence/plat7-hooki-audyt.jsonl` |

## Co jest nasze, nie z dokumentacji

Lista samokontroli per rola w `kontrakty/<rola>.json` (`samokontrola`), hook `samokontrola` (`SubagentStop`), hook `handoff` (`PreToolUse Agent`: następna rola dopiero po self-review poprzedniej), pole `self_review` w schematach raportów silnika, ADR 0020. Numeracja: wydanie 0.19.0 zrobiła osobna sesja (profil Angular, szablon produktu); E020 wchodzi jako 0.20.0.
