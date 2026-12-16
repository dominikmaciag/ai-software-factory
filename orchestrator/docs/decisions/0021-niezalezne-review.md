# ADR 0021: Niezależne review i walidacja uwag (E021)

Data: 2026-12-16. Status: przyjęta.

## Kontekst

Review w silniku (0.17–0.20) prowadził subagent z osobnym kontekstem, ale PLAT-7 pokazało trzy słabości:

1. Brief pisała sesja, która znała raport developera. Reviewer dostał opis rozwiązania przed diffem.
2. Reviewer sprawdzał dziennik własnej sesji (`zapisane_pliki: 0`), a nie sesji autora.
3. Nikt nie sprawdzał uwag. Błędna uwaga zatrzymywała zadanie tak samo jak trafna.

Dokumentacja: subagent nie widzi rozmowy, ale dostaje streszczenie ułożone przez Claude; reviewer poproszony o problemy zawsze coś znajdzie; Code Review ma osobny krok weryfikacji uwag.

## Decyzja

1. **Brief składa kod** z wymagania, kryteriów i diffa. Nie ma w nim raportu autora.
2. **Trzy soczewki to trzy równoległe sesje**: zgodność z wymaganiem, przypadki brzegowe, skutki uboczne. Nie wiedzą o sobie.
3. **Kopia projektu** w `runtime/<projekt>/review/<zadanie>/kopia`, bez `.git` i `.claude`. Worktree startuje od gałęzi domyślnej i nie miałby niezacommitowanej zmiany.
4. **Tylko odczyt**: `Read`, `Grep`, `Glob`, bez Bash i MCP. Strażnik w procesie odmawia odczytu poza kopią.
5. **Reviewer oddaje uwagi, nie werdykt.** Uwaga ma plik, linię, kryterium, wywołania, wynik oczekiwany i przewidywany.
6. **Walidacja testem**: walidator oddaje kod testu, silnik go zapisuje i uruchamia. Porażka na asercji to `POTWIERDZONA`, sukces to `OBALONA`, wszystko inne to `DO_CZLOWIEKA`.
7. **Werdykt liczy kod, bez głosowania.** Jedna potwierdzona uwaga wystarcza do `POPRAWKI`.
8. **Zakaz samoakceptacji**: definicja workflow z rolą autora w review jest odrzucana, a sesja autora nie może być sesją review. Zmiana drzewa w trakcie review daje `NIEWAZNE`.
9. **Człowiek rozstrzyga tylko to, czego nie rozstrzygnął test** (`--rozstrzygnij U5=odrzucona`), i tylko dla tego samego drzewa plików.
10. **Dziennik autora** czyta kod z sesji implementacji i porównuje z diffem.

## Co pokazały próby (16.12.2026)

- Diff z dwiema podłożonymi usterkami przeszedł 14 testów i 5 bramek (szósta, zakres, pominięta: brak analizy). Każda z trzech soczewek znalazła obie. Sześć uwag potwierdził test, jedna (kwota `null`) poszła do człowieka, bo kryteria o niej milczą. Koszt 1,00 USD, stare review PLAT-7 kosztowało 1,54 USD.
- Fałszywego alarmu reviewerzy nie zgłosili. Obalenie sprawdzono na uwadze podłożonej przez człowieka.
- Tryb `--uwagi` zwracał początkowo `OK`, choć sprawdzał tylko podane uwagi. Teraz zwraca `UWAGI_OBALONE`, co nie jest akceptacją zmiany.
- PLAT-8, próba 1 i 2: zatrzymane przed review. Developer wywołał `git -C <ścieżka> status`, polityka pozwala na `git status*`, a odmowa nie mówiła, co wolno. Uprawnienia bez zmian; odmowa podaje teraz listę dozwolonych poleceń (0.21.1).

## Konsekwencje i ograniczenia

- Trzy soczewki na tym samym modelu mogą mieć te same ślepe plamki. Dobór modeli: E023.
- Walidator może napisać zły test. Dlatego test wskazuje kryterium i trafia do człowieka jako propozycja; `src/test` zmienia człowiek.
- Jeden przebieg nie mówi nic o skuteczności w ogóle.
- Walidacja testem działa dla `java-spring`. W `angular` uwagi idą do człowieka.
- `POPRAWKI` zatrzymują zadanie. Pętla poprawek to E026, unieważnianie po zmianie kodu to E027.
- Odstępstwo od planu odcinka: nie ma osobnych kart roli i kontraktu walidatora w profilach; definicja jest jedna, w `review/review.json`.
