# E018 · Workflow Engine

Level 2 · Professional · moduł M10 · kod: `orchestrator/` @ tag `E018` (wydania `v0.17.0`, `v0.17.1`, `v0.17.2`), `projects/platnosci-demo` @ tag `E018`

## Śledztwo po awarii (o czym jest odcinek)

W połowie zadania PLAT-4 proces silnika został zabity (`taskkill /T /F`). Po zadaniu został jeden plik: checkpoint. Śledztwo ma trzy pytania: co zostało zrobione, co trzeba cofnąć, od czego zacząć. Silnik workflow odpowiada na nie z pliku, nie z pamięci.

## Co powstało (ADR 0017)

| Element | Plik | Co robi |
|---|---|---|
| definicja workflow | `workflows/zadanie.json` | stany `analiza → implementacja → testy → review → gotowe`; każdy stan: rola, prompt, schemat raportu, `maks_prob`, `limit_s`, `budzet_usd`, `rollback`, `bramka` |
| wspólna sesja | `sdk/sesja.mjs` | jedno `query()` z polityką launchera, paczkami projektu, MCP, strażnikiem w procesie, `AbortController` (limit czasu), `maxBudgetUsd`, `resume` |
| silnik | `sdk/workflow.mjs` | pętla po stanach, checkpoint po każdym, retry, rollback przez Git, wznowienie, `--odblokuj`, kody wyjścia 0 / 3 / 4 |
| checkpoint | `runtime/<projekt>/workflow/<zadanie>.json` | jedyna pamięć zadania: status stanów, próby (sesja, SHA przed/po, wynik, koszt, rollback), przyjęte raporty, wynik |
| narzędzie MCP | `checkpoint_workflow` | przyjęte raporty poprzednich stanów dla sesji (kryteria, zmienione pliki); tylko odczyt |
| CLI | `asf run --workflow`, `asf resume [--odblokuj] [--limit stan=sek]`, `asf status` | start, wznowienie, ostatni checkpoint w raporcie projektu |
| doctor 8h | `sdk/workflow.mjs --check` | definicje spójne (role, limity, schematy, stan końcowy) |

## Incydent 1: zabity proces i wznowienie (PLAT-4)

| Krok | Co się stało | Dowód |
|---|---|---|
| `asf run --workflow PLAT-4 "…"` | analiza przyjęta (checkpoint 1, 0,44 USD); implementacja: bramka człowieka → `BRAMKA`, exit 3 | `demo/inc1-run1-bramka.txt` |
| `zgoda.mjs` + `asf resume PLAT-4` (proces zabity po 36 s) | developer zapisał plik; `taskkill /PID … /T /F`; checkpoint: `implementacja: w_toku`, sesja `878c2a8f…`; `git diff --stat`: 6 linii | `demo/inc1-run2-kill.txt`, `demo/inc1-run2-checkpoint-po-zabiciu.json`, `demo/inc1-run2-git-po-zabiciu.txt` |
| `asf resume PLAT-4` | analiza pominięta; implementacja wznowiona **tą samą sesją** (`resume`, wznowienie 2); testy 8/0; review OK; `GOTOWE`, 4,32 USD | `demo/inc1-run3-wznowienie.txt`, `demo/inc1-checkpoint-gotowe.json` |
| `asf resume PLAT-4` (drugi raz) | „zadanie zakończone, nic do zrobienia”, zero sesji, zero kosztu (idempotencja) | `demo/inc1-run4-idempotencja.txt` |
| człowiek | `mvnw test`: 8 testów, 0 błędów; commit `d40a63c` | `demo/inc1-weryfikacja-czlowieka.txt` |

## Incydent 2: limit czasu, rollback, ZATRZYMANE (PLAT-5)

| Krok | Co się stało | Dowód |
|---|---|---|
| `asf run --workflow PLAT-5 "…"` | analiza przyjęta; bramka; exit 3 | `demo/inc2-run1-bramka.txt` |
| `asf resume PLAT-5 --limit implementacja=60` | próba 1 (wznowiona po zgodzie): limit 60 s → `abort()` → rollback (`przywrocono PlatnoscService.java`); próba 2 i 3: nowa sesja, **zgoda przeniesiona** z próby 1, limit, rollback; `ZATRZYMANE: implementacja: wyczerpane proby (3)`, exit 4; `git status --short` pusty | `demo/inc2-run3-limit-rollback.txt`, `demo/inc2-run3-git-status.txt`, `demo/inc2-run3-checkpoint-zatrzymane.json`, `demo/inc2-zgoda-przeniesiona.json` |
| `asf resume PLAT-5 --odblokuj` | licznik prób wyzerowany (historia 3 prób w `proby_poprzednie`); implementacja bez limitu, testy 9/0, review OK; `GOTOWE`, 2,99 USD | `demo/inc2-run4-odblokuj-gotowe.txt`, `demo/inc2-checkpoint-gotowe.json` |
| człowiek | `mvnw test`: 9 testów; commit `c5c1ab9` | `demo/inc2-weryfikacja-czlowieka.txt` |

## Dwa ustalenia z prób (nie było ich w planie)

1. **Strażnik zadania zablokował prompt.** Pierwszy przebieg PLAT-4 skończył stan implementacja z zerem tur: kryteria z analizy wklejone do promptu zawierały numery zamówień `ZAM-1`, a hook `straznik-zadania` (E012) uznał je za zgłoszenia projektu `zamowienia-demo`. Od 0.17.1 dane między stanami idą przez narzędzie MCP `checkpoint_workflow`; sesja bez tury zatrzymuje zadanie od razu. Dowód: `demo/inc0-prompt-zablokowany.txt`, `demo/inc0-straznik-zadania-audyt.jsonl`.
2. **Rollback gubił pierwszy znak ścieżki.** `git status --porcelain` po `trim()` tracił spację pierwszej linii (`rc/main/...`), więc `git checkout` nie przywracał pliku; po `ZATRZYMANE` repozytorium było brudne. Naprawione w 0.17.2 (parsowanie bez `trim()`). Dowód: `demo/inc2-bug-rollback-run3.txt`, `demo/inc2-bug-rollback-git-status.txt`.

Także: próba `abort()` na Windows (`demo/proba-abort.txt`): po `abort()` SDK oddaje jeszcze wiadomość `result` (`subtype: success`), więc silnik rozpoznaje przerwanie po własnej fladze, nie po wyniku.

## Jak to uruchomić

```powershell
cd orchestrator; node scripts/doctor.mjs
node scripts/asf.mjs run --workflow PLAT-6 "…"          # do bramki (exit 3)
node scripts/zgoda.mjs platnosci-demo <session_id>
node scripts/asf.mjs resume PLAT-6                        # po bramce, po awarii, po ZATRZYMANE (--odblokuj)
node scripts/asf.mjs resume PLAT-6 --limit implementacja=60
node scripts/asf.mjs status platnosci-demo                # ostatni checkpoint
```

## Wersja 2 filmu (24.12.2026, nagranie prawdziwego ekranu)

W wersji 2 scena otwierająca pokazuje prawdziwe pliki incydentu z 3.12.2026, otwarte w terminalu i w VS Code: ostatnie linie silnika, zapis zabicia procesu (`taskkill /T /F`, po 36 s) i checkpoint zadania PLAT-4. Incydent nie był odgrywany drugi raz.

Jedna rzecz, którą widać dopiero w prawdziwym pliku: próba implementacji ma pole `koniec` z godziną zatrzymania na bramce człowieka (sesja była potem wznawiana), a to, że zadanie się nie skończyło, mówi pole `wynik: null` na górze checkpointu razem ze statusem `w_toku`.
