# Ćwiczenie E007 · Skills

Wymagania: Claude Code ≥ 2.1.300, Node 20+, repozytorium na tagu `E007`, sklep-demo przypięty do `0.5.1`.

## 1. Skill `dokumentacja` z dobrym opisem

1. `orchestrator/.claude/skills/dokumentacja/SKILL.md`: `name: dokumentacja`, opis w dwóch zdaniach: co robi (aktualizuje README po zmianie w kodzie) i kiedy użyć (tylko gdy zmienił się kod w `src/main`). Treść: trzy kroki (przeczytaj diff, znajdź sekcję README, dopisz jedno zdanie na publiczną metodę).
2. `node scripts/doctor.mjs` → `PASS skill dokumentacja`; wydaj `0.6.0`, przypnij sklep.
3. Uruchom przez launcher dwa zadania: „Opisz w README metodę doZaplaty” i „Popraw literówkę w README”. W strumieniach sprawdź, czy narzędzie `Skill` z `dokumentacja` pojawiło się tylko w pierwszym. Jeśli w obu, popraw opis (dopisz „nie używaj do samych zmian w dokumentacji”) i powtórz.

Kryterium: `Skill` w strumieniu tylko przy zmianie kodu.

## 2. Skill `migracje` ze skryptem

1. `orchestrator/.claude/skills/migracje/SKILL.md` z `allowed-tools: Bash(node ${CLAUDE_SKILL_DIR}/scripts/lista.mjs *)` i skryptem `scripts/lista.mjs`, który wypisuje jedną linię JSON z listą plików z `src/main/resources/db/migration/` (albo `[]`, gdy katalogu nie ma).
2. Dopisz do `policies/project-base.json` `allow`: `Bash(node *lista.mjs*)` (w E007 widzieliśmy, że `allowed-tools` skilla to grant tylko w turze sesji głównej, nie u subagentów z preloadem).
3. Uruchom zadanie „Podaj listę migracji w projekcie” i sprawdź w strumieniu: skrypt wykonany (`Bash node …/lista.mjs`), do kontekstu wróciła jedna linia JSON, `SKILL.md` załadowany dopiero przy wywołaniu.

Kryterium: w strumieniu `Skill migracje`, potem `Bash … lista.mjs`, wynik = jedna linia JSON.

## 3. Skill `bezpieczenstwo` tylko dla człowieka

1. `orchestrator/.claude/skills/bezpieczenstwo/SKILL.md` z `disable-model-invocation: true`; treść: checklista przed wydaniem (sekrety w repo, zależności z CVE, uprawnienia).
2. Uruchom zadanie, które brzmi jak prośba o audyt bezpieczeństwa, i sprawdź, że Claude NIE wywołał skilla sam (brak `Skill bezpieczenstwo` w strumieniu).
3. Wywołaj go ręcznie w sesji interaktywnej: `/bezpieczenstwo` i zobacz, że treść wchodzi do kontekstu dopiero wtedy.

Kryterium: zero automatycznych wywołań, jedno ręczne.
