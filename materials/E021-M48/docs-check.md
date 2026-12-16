# Docs-check E021 (M48) — Independent Multi-Agent Review

Data: 16.12.2026. Claude Code 2.1.332, Agent SDK 0.3.335. Źródła: code.claude.com/docs (pobrane w Markdownie tego dnia).

## Twierdzenia z dokumentacji

| # | Twierdzenie | Źródło | Co z tego w odcinku |
|---|---|---|---|
| 1 | Subagent startuje ze świeżym, izolowanym kontekstem i nie widzi historii rozmowy. Dostaje wiadomość, którą Claude układa, streszczając zadanie. | sub-agents, „What loads at startup” | Świeży kontekst nie wystarcza: treść briefu pisze ktoś, kto zna raport developera. U nas brief układa kod. |
| 2 | Fork dziedziczy rozmowę rodzica. | sub-agents | Fork nie nadaje się na niezależnego reviewera. |
| 3 | Lepszą odpowiedź daje świeży reviewer, bo nie widział rozumowania autora. Samo delegowanie jej nie poprawia. | best-practices | Uzasadnienie całego odcinka. |
| 4 | Domyślnie to ten sam model: zysk to świeże spojrzenie, nie mądrzejsza odpowiedź. | best-practices | Ograniczenie mówione wprost; dobór modeli to E023. |
| 5 | Reviewer poproszony o szukanie problemów zawsze coś znajdzie; poprawianie wszystkiego prowadzi do nadmiaru kodu. | best-practices, „Review against your spec” | Powód, dla którego uwagi trzeba walidować. |
| 6 | Code Review: kilku agentów równolegle, potem krok weryfikacji odsiewa fałszywe alarmy. | code-review, „How reviews work” | Ten sam układ budujemy lokalnie. |
| 7 | Code Review sam z siebie nie zatwierdza ani nie blokuje pull requesta; brak uwag nie oznacza braku błędów. | code-review | Zdanie na koniec odcinka. |
| 8 | Code Review czyta kod, ale go nie buduje ani nie uruchamia. | code-review, „What a review can access” | Różnica: nasza walidacja uruchamia test. |
| 9 | Jeden reviewer ciąży ku jednemu typowi problemów; osobne kryteria dają równą uwagę. | agent-teams | Trzy różne zadania dla trzech reviewerów. |
| 10 | `isolation: worktree` tworzy kopię od gałęzi domyślnej, a nie od `HEAD` sesji. | sub-agents, pole `isolation` | Niezacommitowana zmiana nie trafiłaby do kopii. Kopię z diffem robi silnik. |

## Co wyszło z własnych dowodów (PLAT-7, E020)

- **Reviewer dostał opis rozwiązania przed diffem.** Brief w sesji `66caccf7` mówi, jaką metodę dodał developer i jak ona działa (`filter equals`, `reduce przez compareTo`).
- **Kontrola dziennika była pusta.** Reviewer pytał o sesję „ostatnia”, czyli własną: `zapisane_pliki: 0`. Pliki zapisała inna sesja (`f7ea3a8c`), której nie obejrzał.
- **Nikt nie sprawdzał uwag reviewera.** `POPRAWKI` zatrzymują zadanie, nawet jeśli uwaga jest błędna.
- Werdykt PLAT-7 był poprawny. Problemem jest sposób, w jaki powstał.
- Koszt review w PLAT-7: 1,54 USD z 4,49 USD (jedna sesja główna i jeden subagent).

## Sprawdzone przebiegiem (16.12.2026)

1. **Karta roli z paczki:** nie użyta. Reviewer i walidator mają jeden plik `review/review.json`, a sesje startuje `sdk/review.mjs`. To odstępstwo od planu.
2. **Trzy sesje równolegle:** nie kolidują. Wszystkie czytają jedną zamrożoną kopię i mają tylko Read, Grep i Glob, więc nic nie zapisują.
3. **Raport developera:** `Read` poza kopią dostaje odmowę (`evidence/neg-odczyt-raportu.txt`). Bash i MCP nie są reviewerowi w ogóle podane.
4. **Podłożone usterki:** każdy z trzech reviewerów znalazł obie (`evidence/podlozony-wynik.json`). To jeden przebieg, nie statystyka.
5. Reviewerzy nie zgłosili fałszywego alarmu. Obalenie pokazujemy na uwadze podłożonej przez człowieka i film to mówi.
6. Walidacja testem działa tylko dla profilu Java.
7. Koszt PLAT-8: 5,34 USD razem z dwiema nieudanymi próbami, w tym review 0,61 USD (`evidence/plat8-koszt.txt`).
