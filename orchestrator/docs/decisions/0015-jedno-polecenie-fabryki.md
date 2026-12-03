# ADR 0015: Jedno polecenie fabryki: CLI jako warstwa nad skryptami, nie zamiast nich (E016)

Data: 2026-12-03. Status: przyjęta.

## Kontekst

Po piętnastu odcinkach fabryką steruje dwanaście skryptów o różnych nazwach i konwencjach argumentów (`bootstrap`, `route`, `launch`, `doctor`, `audyt`, `kontekst`, `polityka`, `install`, `release`, `pack`, `zespol`, `zgoda`). Każdy z nich ma sens, ale nowa osoba nie wie, od czego zacząć ani w jakiej kolejności. Plan kursu przewiduje na zamknięcie poziomu 1 własne CLI z poleceniami `init`, `register`, `select`, `run`, `status`, `audit`, `upgrade`, `rollback`.

## Decyzja

1. **Jedno wejście, zero nowej logiki.** `scripts/asf.mjs <polecenie>` tłumaczy polecenia dnia pracy na istniejące skrypty i przekazuje im argumenty. Skrypty zostają samodzielne i testowalne; CLI nie powiela ich kodu.
2. **Mapowanie:** `init` → `bootstrap.mjs`; `register` → `bootstrap.mjs --bez-testow`; `select` → `route.mjs`; `run` → `launch.mjs` (numer zgłoszenia idzie jako `--zadanie`); `audit` → `audyt.mjs` + `kontekst.mjs`; `upgrade` → `install.mjs` na wydanie (domyślnie bieżące); `rollback` → `install.mjs --wersja <previous_version>`.
3. **Rejestr pamięta poprzednią wersję.** `install.mjs` przy zmianie przypięcia zapisuje `previous_version`; `rollback` bez tego pola odmawia.
4. **`status` to jedyne polecenie z własną logiką:** zbiera doctor, rejestr, warstwy, kontekst i ostatnią sesję każdego projektu, a bez argumentu kończy się **bramką poziomu 1** z planu kursu: każdy warunek ma dowód (plik, polecenie, identyfikator sesji) albo FAIL. Kod wyjścia 1 blokuje przejście.
5. **Upgrade może zepsuć projekt i to jest w porządku,** bo rollback jest jednym poleceniem. Wydanie z celowo zaostrzonym profilem (E016) jest demonstracją tej drogi.

## Konsekwencje

- Nazwa `asf` zamiast `orchestrator` z planu kursu: krótsza, zgodna z nazwami paczek (`asf-core`).
- `upgrade` i `rollback` nie używają `claude plugin update`, bo nasz katalog ma wersję w nazwie i oferuje jedną wersję; przejście między wydaniami to instalacja z innego katalogu (E011).
- Plan kursu proponował tag `v0.1.0` na koniec poziomu 1; orkiestrator wydaje wersję w każdym odcinku od E004 (ADR 0003), więc poziom zamyka wydanie z serii 0.14–0.15.
- Workflow engine, kolejki i `run <workflow>` z planu kursu (E018) nie są częścią tego CLI; `run` uruchamia dziś sesję w projekcie.
