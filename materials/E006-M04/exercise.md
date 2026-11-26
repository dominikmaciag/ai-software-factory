# Ćwiczenie E006 · Agenci i subagenci

Wymagania: Claude Code ≥ 2.1.300, Node 20+, repozytorium na tagu `E006`, sklep-demo przypięty do `0.4.0`.

## 1. Nowa karta roli: writer

1. `orchestrator/.claude/agents/writer.md`: `name: writer`, opis „Aktualizuje README i docs po zmianie w kodzie. Użyj do karty, która zmienia tylko dokumentację.”, `model: haiku`, `tools: Read, Glob, Grep, Edit, Write` (bez Bash).
2. `orchestrator/kontrakty/writer.json`: `model: "haiku"`, `narzedzia` jak w frontmatterze, `wejscie: ["CEL", "PLIKI"]`, `wyjscie: ["ZMIENIONE PLIKI:", "CO ZROBIONO:"]`.
3. Dopisz writera do `policies/delegowanie.md` (po reviewerze) i do matchera `SubagentStop` w `policies/project-base.json`.
4. `node scripts/doctor.mjs` → `PASS kontrakt writer`; wydaj `0.5.0`, przypnij sklep.

Kryterium: doctor PASS, w `launch --check` widać pięciu subagentów.

## 2. Odbicie briefu na żywo

1. Uruchom przez launcher zadanie: „Opisz w README sklepu próg 50 zł dla kodów rabatowych.”
2. W strumieniu znajdź pierwsze wywołanie `Agent` do writera. Jeśli główny agent napisał kompletny brief, zmień na chwilę kontrakt: dodaj do `wejscie` sekcję `TERMIN` (bez mówienia o tym w procedurze) i uruchom ponownie.
3. Zobacz `permission_denied` z powodem z hooka `kontrakt-wejscia` i to, jak główny agent uzupełnia brief i ponawia delegację.
4. Przywróć kontrakt (wersją, nie edycją tagu).

Kryterium: w `runtime/sklep-demo/hooki.log` wpis `kontrakt-wejscia` z `braki: ["TERMIN"]`, a potem z `braki: []`.

## 3. Doctor pilnuje spójności

1. Dodaj analitykowi `Edit` w `.claude/agents/analityk.md`, ale nie w `kontrakty/analityk.json`.
2. `node scripts/doctor.mjs` → `FAIL kontrakt analityk: narzedzia w kontrakcie (...) != tools w agencie (...)`, exit 1.
3. Wróć do stanu z tagu. Zastanów się: dlaczego kontrakt i frontmatter są dwoma plikami, a nie jednym? (Frontmatter czyta Claude Code, kontrakt czytają nasze hooki; doctor pilnuje, żeby się nie rozjechały.)

Kryterium: FAIL z doctora i jedno zdanie odpowiedzi.
