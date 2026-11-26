# Ćwiczenie E005 · Główny orkiestrator

Wymagania: Claude Code ≥ 2.1.300, Node 20+, repozytorium na tagu `E005`, sklep-demo przypięty do `0.3.0` (`orchestrator/registry/projects.yaml`).

## 1. Trzeci specjalista i routing po opisie

1. Dodaj `orchestrator/.claude/agents/writer.md` z `name: writer`, opisem w stylu „Aktualizuje dokumentację (README, docs) po zmianie w kodzie. Użyj do każdej karty, która zmienia tylko dokumentację.”, `tools: Read, Glob, Grep, Edit, Write`.
2. `node scripts/doctor.mjs` (nowy agent ma PASS), wydaj `0.4.0` (`ASF_RELEASE=1 node scripts/release.mjs minor -- "writer"`), podnieś sklep na `'0.4.0'`.
3. Uruchom przez launcher zadanie: „Opisz w README sklepu kody rabatowe i koszt dostawy. Kodu nie zmieniaj.” Sprawdź w strumieniu, czy główny agent wybrał `writer` (zdarzenie `Agent` z `subagent_type`), bez wymuszania w treści zadania.
4. Zmień opis na niejednoznaczny (np. „pomaga w projekcie”) i powtórz. Co się zmieniło? Zapisz wniosek w jednym zdaniu.

Kryterium: wpis `Agent → writer` w strumieniu przy dobrym opisie; przy złym opisie udokumentowana różnica.

## 2. Hook dowodu wyłączony

1. W `policies/project-base.json` wersji roboczej usuń wpis `SubagentStop` (zostaw resztę), wydaj wersję `patch`, przypnij sklep.
2. Uruchom to samo zadanie co w odcinku (ZIMA15 + kosztDostawy) i porównaj raport developera z `demo/run-b2-raporty-subagentow.txt`.
3. Przywróć hook (wróć numerem wersji w rejestrze, nie edycją tagu).

Kryterium: dwa raporty obok siebie i jedno zdanie, co gwarantuje hook, a czego nie.

## 3. Odpowiedz reviewerowi (jako człowiek)

1. W `projects/sklep-demo/src/test/java/pl/asf/sklep/KoszykServiceTest.java` dopisz test `kosztDostawyProg200`: 199,99 → 14,99; 200,00 → 0,00.
2. `./mvnw test` → `Tests run: 4, Failures: 0`.
3. Zastanów się: dlaczego test dopisuje człowiek, a nie developer? (Polityka 0.2.0+ i ADR 0003.)

Kryterium: 4/4 i commit w sklep-demo.
