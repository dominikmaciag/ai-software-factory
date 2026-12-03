# Ćwiczenie E017 — pole `sha` w raporcie

Wykonawca przyjmuje raport, gdy ma dowody, zielone testy i zmienione pliki. Nie sprawdza jeszcze, czy raport opisuje **ten** stan repozytorium, który leży na dysku.

## 1. Rozszerz schemat

W `orchestrator/sdk/wykonawca.mjs` dopisz do `SCHEMAT_RAPORTU` pole `sha` (napis, wzorzec `^[0-9a-f]{7,40}$`) i dodaj je do `required`. Uzupełnij końcówkę promptu tak, aby sesja wiedziała, skąd wziąć wartość (`git rev-parse HEAD` po ewentualnym commicie, albo HEAD sprzed zmian, jeśli nic nie commitowała: zdecyduj i zapisz w ADR, którą wersję wybierasz).

## 2. Sprawdź `sha` w wykonawcy

W `sprawdzRaport()` porównaj `r.sha` z wynikiem `git rev-parse HEAD` w katalogu projektu (`spawnSync('git', ['rev-parse', 'HEAD'], { cwd: projektDir })`). Niezgodność to kolejny powód odrzucenia: „sha nie zgadza się z HEAD”.

## 3. Przebieg z dowodem

Uruchom `asf run --sdk <projekt> "<krótkie zadanie>"` i pokaż:

- raport przyjęty z `sha` równym HEAD (fragment `runtime/<projekt>/wykonawca/<zadanie>.json`),
- raport odrzucony, gdy `sha` jest wymyślony (możesz poprosić sesję o raport z `sha: "deadbeef"`), z powodem w wyjściu wykonawcy.

## 4. Pytanie na koniec (do notatki, nie do kodu)

Co jeszcze w raporcie da się sprawdzić maszynowo bez wiary w słowa sesji: liczba testów z pliku `target/surefire-reports`, lista plików z `git status`, czas z dziennika audytu? Wybierz jedno i oszacuj, ile linii kodu kosztuje.
