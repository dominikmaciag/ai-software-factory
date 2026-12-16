# ADR 0020: Self-review jako warunek handoffu (E020)

Data: 2026-12-04. Status: przyjęta.

## Kontekst

Bramki jakości (ADR 0018) sprawdzają kod. Nie sprawdzają analizy, briefu, kryteriów ani raportu testera, bo to tekst. W PLAT-3 (E017) analityk wpisał w kryterium 11 sumę 350,50 zamiast 175,50, developer to przepisał, a pomyłkę zauważył dopiero tester: trzy sesje później. Plan kursu (rozdział 5): każdy agent wykonuje obowiązkowy self-review własnego rezultatu; niezależny reviewer to osobna warstwa (E021).

## Decyzja

1. **Lista samokontroli w kontrakcie roli** (`kontrakty/<rola>.json`, pole `samokontrola`: 3–4 punkty z `id` i `opis`), dopasowana do roli: analityk sprawdza kryteria i liczby, developer zakres diffu i uruchomienie testów, tester dowód per kryterium, reviewer miejsce każdej uwagi i własny odczyt diffu. Karta roli (`.claude/agents/<rola>.md`, oba profile) każe dopisać do raportu sekcję `SELF-REVIEW:` z linią `- <id>: OK|NIE · <dowód>` na punkt.
2. **Hook `samokontrola`** (`SubagentStop`, paczka `asf-core`): czyta ostatnią wiadomość subagenta; brak sekcji, brak punktu albo `OK` bez dowodu → `decision: block` z listą braków, subagent dopełnia raport; `stop_hook_active` → przepuszcza, ale zapisuje `wymuszony`. Wynik (`OK`, `NIE`, `NIEPELNY`, `BRAK`) trafia do dziennika audytu. Działa obok `kontrakt-wyjscia` (E006), który sprawdza inne linie.
3. **Hook `handoff`** (`PreToolUse Agent`): delegacja do `developer`, `tester`, `reviewer` tylko wtedy, gdy self-review poprzedniej roli (analityk → developer → tester → reviewer) jest `OK` w dzienniku bieżącej sesji albo w checkpoincie zadania silnika (`ASF_ZADANIE`); inaczej `deny` z rolą i brakami. Główny agent nie może „oddać dalej” pracy bez odprawy. Razem z `bramki-przed-review` (ADR 0018): review wymaga i bramek, i self-review testera.
4. **Silnik workflow**: schematy raportów stanów dostają wymagane pole `self_review: [{ punkt, wynik: OK|NIE, dowod }]`; `sprawdzRaport` odrzuca raport bez kompletu punktów z kontraktu roli, z `NIE` albo z pustym dowodem; w stanie `bramki` rozbieżność obejmuje też `self_review` developera (`testy-uruchomione: OK` kontra bramka `testy: FAIL`).
5. **Doctor** sprawdza, że każdy kontrakt ma `samokontrola` (≥3 punkty, unikalne id), oba hooki są w polityce, a schematy silnika wymagają `self_review`.

## Co zmieniły próby (4.12.2026)

6. **Rola, której brief kazał pominąć self-review** (próba na Haiku): hook zawrócił analityka z listą braków, analityk drugi raz oddał raport bez sekcji, hook przepuścił go jako `wymuszony` (`stop_hook_active`), a dalej zatrzymałby go `handoff`. Kod nie przegrywa z uporem roli: wynik `BRAK`/`wymuszony` jest w dzienniku.
7. **Developer w sesji `-p` bez silnika** nie da się pokazać bez zgody człowieka: delegacja do developera przechodzi przez `handoff` (po self-review analityka), ale zatrzymuje ją bramka człowieka (E005, `defer`); próby hooków robi się więc na analityku, a developer i tester idą przez silnik.
8. **Sesja bez tury** (reguła z 0.17.1) zatrzymywała zdrowy stan: po wewnętrznym ponowieniu structured output przez SDK wynik miewa `num_turns: 0` mimo pracy i kosztu. Reguła liczy teraz tylko wynik z zerowym kosztem i bez raportu.

## Konsekwencje

- Self-review nie zastępuje bramek ani niezależnego review: rola może odhaczyć punkt nieuczciwie. Kod sprawdza kompletność i dowód, nie prawdę; prawdę sprawdzają bramki (kod) i E021 (inna rola).
- Każda rola pisze dłuższy raport (cztery linie więcej) i zużywa kilka procent więcej tokenów; w zamian pomyłki wracają do źródła, nie dwie role dalej.
- Blokada `SubagentStop` działa raz na raport (`stop_hook_active`), więc rola, która uporczywie nie robi self-review, przechodzi jako `wymuszony` i handoff ją zatrzyma.
