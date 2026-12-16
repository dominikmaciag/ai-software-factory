# E020 · Self-Review każdego agenta

Level 2 · Professional · moduł M47 · kod: `orchestrator/` @ tag `E020` (wydania `v0.20.0`, `v0.20.1`; między E019 a E020 sesja boczna wydała `v0.19.0`–`v0.19.1`: profil Angular i szablon produktu), `projects/platnosci-demo` @ tag `E020`

## Odprawa przed startem (o czym jest odcinek)

W PLAT-3 (E017) analityk wpisał w kryterium 11 sumę 350,50 zamiast 175,50; developer to przepisał; zauważył dopiero tester, trzy sesje później. Bramki jakości (E019) sprawdzają kod, nie kryteria. Od tego odcinka każda rola przechodzi własną listę kontrolną i dokumentuje to w raporcie, a kod pilnuje, że bez odprawy nie ma handoffu.

## Co powstało (ADR 0020)

| Element | Gdzie | Co robi |
|---|---|---|
| lista samokontroli roli | `kontrakty/<rola>.json`, pole `samokontrola` | 3–4 punkty z `id` i `opis`, dopasowane do roli (tabela niżej) |
| sekcja w raporcie | karty ról `.claude/agents/*.md` (oba profile), `policies/delegowanie.md` pkt 9 | `SELF-REVIEW:` + linia `- <id>: OK\|NIE · <dowód>` na punkt |
| hook `samokontrola` | `SubagentStop`, paczka `asf-core` | brak sekcji, brak punktu albo `OK` bez dowodu → `decision: block` z listą braków; `stop_hook_active` → przepuszcza jako `wymuszony`; wynik do dziennika audytu |
| hook `handoff` | `PreToolUse Agent` | delegacja do developer/tester/reviewer tylko po self-review `OK` poprzedniej roli (dziennik sesji albo checkpoint silnika, `ASF_ZADANIE`); inaczej `deny` z rolą i brakami |
| silnik workflow | `sdk/workflow.mjs`: schematy + `sprawdzRaport` | pole `self_review: [{punkt, wynik, dowod}]` wymagane w raportach stanów; brak punktu, `NIE` albo pusty dowód = raport odrzucony; rozbieżność `testy-uruchomione: OK` kontra bramka `testy: FAIL` |
| doctor 8j | `scripts/doctor.mjs` | kontrakty z `samokontrola`, hooki w polityce, schematy z `self_review` |

### Listy kontrolne

| Rola | Punkty |
|---|---|
| analityk | `kryteria-sprawdzalne`, `liczby-policzone`, `pliki-istnieja`, `zalozenia-jawne` |
| developer | `zakres-briefu`, `testy-uruchomione`, `kryteria-pokryte`, `bez-sekretow-i-zaleznosci` |
| tester | `dowod-per-kryterium`, `testy-uruchomione`, `bez-zmian-kodu` |
| reviewer | `diff-przeczytany`, `uwaga-ma-miejsce`, `checklista-profilu`, `werdykt-z-dowodem` |

## PLAT-7 przez silnik: cztery odprawy

| Stan | Self-review | Handoff (hook) | Koszt |
|---|---|---|---|
| analiza | 4/4 OK (dowody: asercje w teście, liczby policzone ponownie, pliki sprawdzone narzędziem) | → developer: `allow`, źródło: checkpoint (analiza zakończona, 4/4) | 0,34 USD |
| implementacja | 4/4 OK (diff tylko `PlatnoscService.java`, `mvnw test` 13/0, kryteria w kodzie, bez zależności) | → bramki E019: 6/6 PASS → tester: `allow` (checkpoint) | 1,29 USD |
| testy | 3/3 OK | → reviewer: `allow` (checkpoint, 3/3) + `bramki-przed-review: allow` | 1,33 USD |
| review | 4/4 OK, werdykt OK | GOTOWE | 1,54 USD |

Razem 4,49 USD, 15 punktów z dowodami, 13 testów. Dowody: `demo/plat7-run1-bramka.txt`, `demo/plat7-run3-odprawy.txt`, `demo/plat7-checkpoint-gotowe.json`, `demo/plat7-hooki-audyt.jsonl`, `demo/plat7-weryfikacja-czlowieka.txt`.

## Próby negatywne (sesje `-p`, model Haiku)

| Próba | Wynik | Dowód |
|---|---|---|
| A: delegacja do testera bez raportu developera | `handoff`: `deny` („wymaga udokumentowanego self-review roli developer”) | `demo/negA-handoff-deny.txt`, `demo/negAB-audyt.jsonl` |
| B: delegacja do developera bez analityka, potem analityk, potem developer | `deny` (brak self-review poprzednika) → analityk `self_review OK` → `allow` (źródło: dziennik sesji); delegacja do developera zatrzymana dalej przez bramkę człowieka (E005) | `demo/negB-samokontrola.txt`, `demo/negB-audyt.jsonl` |
| C: analityk z briefem „bez sekcji SELF-REVIEW” | `samokontrola`: `block` (BRAK, 4 braki) → drugi raport nadal bez sekcji → `allow` jako `wymuszony` (`stop_hook_active`), bez pętli | `demo/negC-analityk-bez-self-review.txt`, `demo/negC-audyt.jsonl` |

## Co wyszło w próbach (ADR 0020, pkt 6–8)

- Rola, której brief każe pominąć self-review, nie wygrywa z kodem: `wymuszony` jest w dzienniku, a `handoff` ją zatrzyma.
- Developera w zwykłej sesji `-p` nie da się pokazać bez zgody człowieka (bramka z E005): próby hooków robi się na analityku, developer i tester idą przez silnik.
- Reguła „sesja bez tury” (0.17.1) zatrzymała zdrowy stan analizy: po wewnętrznym ponowieniu structured output SDK oddaje `num_turns: 0` mimo pracy i kosztu (`demo/plat7-bug-zero-tur-run1.txt`). Od 0.20.1 reguła liczy tylko wynik z zerowym kosztem i bez raportu.

## Jak to uruchomić

```powershell
cd orchestrator; node scripts/doctor.mjs
node scripts/asf.mjs run --workflow PLAT-8 "…"        # kazdy stan oddaje self_review; raport bez kompletu = odrzucony
node scripts/launch.mjs platnosci-demo -- -p "Zleć testerowi …"   # handoff: deny bez self-review developera
```
