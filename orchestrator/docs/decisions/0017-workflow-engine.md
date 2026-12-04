# ADR 0017: Workflow Engine: maszyna stanów, checkpoint, retry, rollback, wznowienie (E018)

Data: 2026-12-03. Status: przyjęta.

## Kontekst

Wykonawca z E017 (ADR 0016) prowadzi zadanie jedną sesją: zna jeden stan pośredni (bramka człowieka) i jedną pętlę (odrzucony raport). Gdy proces zginie w połowie zadania, nie wie, co zostało zrobione, co cofnąć i od czego zacząć; gdy sesja utknie, nie ma limitu czasu ani budżetu. Na poziomie 2 zadanie ma przeżyć awarię procesu i dać się wznowić z pliku, nie z pamięci.

## Decyzja

1. **Definicja workflow jako dane** (`workflows/<nazwa>.json`): lista stanów w kolejności, każdy z rolą, promptem, schematem raportu, `maks_prob`, `limit_s`, `budzet_usd`, `rollback`, opcjonalnie `bramka`; stan końcowy `koniec`. Doctor sprawdza definicje.
2. **Jeden stan = jedna sesja z kodu** (`sdk/sesja.mjs`, wspólna z wykonawcą): polityka launchera, paczki projektu, MCP, strażnik w procesie, raport według schematu stanu. Dane płyną między stanami przez checkpoint (kryteria z analizy do implementacji i testów, zmienione pliki do testów i review).
3. **Checkpoint po każdym stanie** w `runtime/<projekt>/workflow/<zadanie>.json`: status stanu (`nowy`, `w_toku`, `bramka`, `nieudany`, `zakonczony`), lista prób (numer, identyfikator sesji zapisany przy pierwszej wiadomości `init`, SHA przed i po, wynik, koszt, tury, rollback), przyjęty raport, koszt zadania, wynik (`GOTOWE`, `ZATRZYMANE`, `BRAMKA`). Plik jest jedyną pamięcią zadania; zapis atomowy (plik tymczasowy i zmiana nazwy).
4. **Retry, limit czasu, budżet**: każda próba ma limit sekund (`AbortController.abort()` z SDK) i budżet (`maxBudgetUsd`); próba nieudana (limit, budżet, błąd, raport odrzucony) liczy się do `maks_prob`; po wyczerpaniu prób zadanie staje jako `ZATRZYMANE` z powodem (kod 4), nigdy nie udaje sukcesu. Raport ze statusem `BLOKADA`, testy z kryterium FAIL i review z werdyktem `POPRAWKI` zatrzymują zadanie od razu: to decyzja człowieka (pętla poprawek to E026).
5. **Rollback przez Git**: stan z `rollback: true`, który nie oddał przyjętego raportu, cofa repozytorium do SHA sprzed próby (`git checkout` plików zmienionych, usunięcie plików nowych, `git reset --hard` tylko gdy HEAD się przesunął). Stany tylko czytające (`analiza`, `testy`, `review`) nie cofają niczego.
6. **Wznowienie** (`asf resume <zadanie>`): stany `zakonczony` są pomijane (idempotencja: wznowienie zakończonego zadania nie uruchamia żadnej sesji); stan `bramka` wznawia sesję po zgodzie; stan `w_toku` z identyfikatorem sesji (proces zginął) wznawia tę samą sesję przez `resume` z komunikatem o przerwaniu; stan `nieudany` dostaje kolejną próbę, jeśli limit prób pozwala, albo zadanie zostaje `ZATRZYMANE`. `--limit <stan>=<sek>` nadpisuje limit czasu na jedno uruchomienie.
7. **CLI**: `asf run --workflow <identyfikator> "<zadanie>"`, `asf resume <identyfikator>`; `asf status <projekt>` pokazuje ostatni checkpoint.

## Co zmieniły próby (3.12.2026, wydania 0.17.1 i następne)

8. **Dane między stanami idą przez MCP, nie przez prompt.** Pierwszy przebieg PLAT-4 zatrzymał się z zerem tur: prompt stanu `implementacja` zawierał kryteria z analizy z numerami zamówień `ZAM-1`, a hook `straznik-zadania` (E012) uznał je za zgłoszenia projektu `zamowienia-demo` i zablokował prompt. Serwer MCP dostał narzędzie `checkpoint_workflow` (tylko odczyt: treść zadania i przyjęte raporty stanów); prompt stanu podaje tylko adres checkpointu. Sesja zakończona bez tury zatrzymuje zadanie od razu (ponawianie tego samego promptu nie ma sensu).
9. **Zgoda człowieka dotyczy stanu zadania, nie jednej sesji.** Kolejne próby stanu z `bramka: true` dziedziczą zgodę udzieloną pierwszej (plik `zgody/<nowa sesja>.json` z polem `przeniesiona_z`); bez tego każda próba po limicie czasu wymagałaby nowej zgody.
10. **`ZATRZYMANE` nie wznawia się samo.** `asf resume --odblokuj` to decyzja człowieka: zeruje licznik prób zatrzymanego stanu, historia prób zostaje w `proby_poprzednie`.
11. **Rollback parsuje `git status --porcelain` bez `trim()`**: wersja z `trim()` gubiła pierwszy znak ścieżki pierwszego pliku (`rc/main/...`) i nie przywracała go; błąd wyszedł w próbie PLAT-5 (repozytorium brudne po `ZATRZYMANE`) i został naprawiony przed nagraniem.

## Konsekwencje

- Wykonawca z E017 zostaje jako prosty tryb jednej sesji (`asf run --sdk`); silnik go nie zastępuje, tylko dzieli z nim `sesja.mjs`.
- Koszt zadania to suma kosztów prób; `total_cost_usd` sesji wznowionej jest skumulowany, więc próba wznowiona nadpisuje swój koszt, nie dodaje.
- DAG z gałęziami równoległymi nie jest potrzebny na tym etapie: stany idą liniowo; definicja ma miejsce na gałęzie bez zmiany silnika (E030 projekt praktyczny).
- Maszyna stanów nie zna jeszcze bramek jakości (E019) ani pętli poprawek (E026): stan `review` z `POPRAWKI` zatrzymuje zadanie.
