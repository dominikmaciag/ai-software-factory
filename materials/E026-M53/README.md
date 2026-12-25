# E026 · Review Remediation Loop

Level 2 · Professional · moduł M53 · kod: `orchestrator/` @ tag `E026` (wydania `v0.26.0`–`v0.26.2`), `projects/zwroty-backend` @ tag `E026` (commit `774555c` z filmu)

Odcinek w standardzie „Real Developer Experience”: część praktyczna to nagrania prawdziwego terminala (Windows Terminal, PowerShell) i VS Code. Jedyna animacja tłumaczy pojęcie: kartka z listą poprawek jedzie po spirali przez trzy punkty kontrolne, a każde okrążenie zostawia kreskę na liczniku rund.

## O czym jest odcinek

Do wydania 0.25 każdy werdykt „do poprawy” kończył pracę fabryki. Czerwona bramka, `POPRAWKI` z niezależnego review i `POPRAWKI` z master review zapisywały `ZATRZYMANE`, a dalej działał człowiek. Żadne zadanie nie doszło w ten sposób do `ZATWIERDZONE`. Od 0.26 silnik sam prowadzi poprawkę: otwiera rundę, zleca ją developerowi, sprawdza od nowa, a po limicie rund oddaje sprawę człowiekowi.

Pięć pojęć z filmu:

| Pojęcie | Co to jest | Gdzie to widać |
|---|---|---|
| runda | jedno okrążenie: migawka plików, poprawka, dowód naprawy, wszystkie sprawdzenia od bramek do master review | `petla.rundy[]` w checkpoincie, `asf petla <zadanie>` |
| lista poprawek | zamknięta lista pozycji `P1…`, którą składa program tylko z tego, co ma dowód: uwaga review potwierdzona testem, czerwona bramka, ustalenie master review | `petla.lista` w checkpoincie |
| dowód naprawy | test pozycji uruchomiony w czystej kopii przed poprawką i po niej; dwa rekordy dowodu ze źródłem `naprawa` | `rundy[].dowod_naprawy`, rekordy `D-0003` i `D-0005` |
| limit rund, limit tur, budżet pętli | trzy hamulce: `maks_tur` sesji poprawki, `maks_rund` pętli i `budzet_usd` całej pętli | blok `petla_poprawek` w `workflows/zadanie.json` |
| eskalacja | osobny wynik zadania (kod wyjścia 5) z raportem dla człowieka: powód, rundy, otwarte pozycje, stan plików, trzy ruchy | `runtime/<projekt>/workflow/<zadanie>.eskalacja.md` |

Nazwy są nasze (ADR 0026). Z dokumentacji Claude Code pochodzą: limit tur (`maxTurns`) i wynik `error_max_turns`, budżet jednego wywołania (`maxBudgetUsd`), sesja jako zapis rozmowy, a nie plików, oraz rada, żeby po dwóch nieudanych korektach zacząć od nowa z lepszym poleceniem. Źródła są w `docs-check.md`.

## Jak to działa

1. Po wyniku „do poprawy” silnik buduje listę poprawek. Uwaga bez rozstrzygającego testu, sekret w repozytorium, kryterium bez testu i pozycja sporna idą od razu do człowieka, także gdy rundy są jeszcze wolne.
2. Przed poprawką silnik uruchamia test każdej pozycji w czystej kopii. Test, który już przechodzi, zdejmuje pozycję z listy.
3. Silnik robi migawkę zmienionych i nowych plików, a potem otwiera stan `poprawka`: nową sesję developera z listą pozycji, limitem tur i dwiema próbami. Zgoda człowieka z implementacji przechodzi na poprawkę. Nieudana próba wraca do migawki.
4. Stan `dowod-naprawy` nie uruchamia modelu. Ten sam test idzie jeszcze raz w czystej kopii. Czerwony wynik zamyka rundę jako nieudaną, zanim ruszą droższe sprawdzenia.
5. Zielony dowód naprawy niczego nie zatwierdza. Powtarzają się wszystkie stany od bramek: sześć bramek, tester, dowody, trzy sesje niezależnego review (ślepe: bez listy poprawek i bez raportu developera) i master review.
6. Numer rundy rośnie tylko w kodzie. Po limicie rund albo budżecie zadanie kończy się wynikiem `ESKALACJA`. Zwykłe wznowienie niczego wtedy nie uruchamia.
7. Kolejne rundy daje tylko człowiek (`--odblokuj`). Odblokowanie zostaje w checkpoincie razem z historią rund.

## Polecenia

Wszystkie z katalogu `orchestrator/`.

| Polecenie | Co robi | Koszt |
|---|---|---|
| `node --test sdk/petla.test.mjs` | siedemnaście testów reguł pętli, bez modelu | 0 |
| `node sdk/petla.mjs --check` | sprawdza definicję pętli w `workflows/zadanie.json` | 0 |
| `node sdk/petla.mjs --decyzja <kopia checkpointu> [--rundy N]` | co zrobiłaby pętla w tym miejscu; bez sesji | 0 |
| `node scripts/asf.mjs petla <zadanie>` | historia rund, list poprawek, dowodów naprawy i eskalacji zadania | 0 |
| `node scripts/asf.mjs resume <zadanie>` | wznawia zadanie; po werdykcie „do poprawy” otwiera rundę | u nas 1,87 USD za rundę |
| `node scripts/asf.mjs resume <zadanie> --rundy N --tury poprawka=N` | to samo z niższymi limitami (flagi tylko obniżają) | zależy od przebiegu |
| `node scripts/asf.mjs resume <zadanie> --odblokuj` | po eskalacji: człowiek daje pętli nowe rundy | jak runda |
| `node scripts/asf.mjs resume <zadanie> --rozstrzygnij U1=odrzucona` | człowiek odrzuca uwagę własną decyzją | zależy od przebiegu |

Polecenia bez modelu wymagają tylko Node. Polecenia `resume` wymagają zalogowanego Claude Code, JDK i `npm install` w `orchestrator/sdk`.

## Gdzie to jest w kodzie

| Plik | Co robi |
|---|---|
| `workflows/zadanie.json` | blok `petla_poprawek` i dwa stany rundy: `poprawka`, `dowod-naprawy` |
| `sdk/petla.mjs` | reguły bez modelu: co nadaje się dla developera, decyzja o rundzie, migawka, dowód naprawy, raport eskalacji |
| `sdk/petla.test.mjs` | siedemnaście testów reguł |
| `sdk/workflow.mjs` | silnik: otwarcie rundy, powtórzenie stanów, wynik `ESKALACJA`, odblokowanie |
| `kontrakty/developer.json`, hook `kontrakt-wejscia` | brief poprawki bez sekcji `POPRAWKI:` z każdą pozycją jest odrzucany |
| `scripts/doctor.mjs` | punkt 8q „petla poprawek” |
| `docs/decisions/0026-petla-poprawek.md` | decyzje, odrzucone warianty, konsekwencje |

## Co wyszło

Wszystkie kwoty to szacunki liczone po stronie klienta, z jednego przebiegu. Zadanie: ZWROTYB-2 w `zwroty-backend` (zwrot powyżej 10 000 zł ma zostać odrzucony; wymaganie zapisane jako test w odcinku 23), klasa ryzyka wysoka. Punkt wyjścia: zadanie `ZATRZYMANE` po review z odcinka 23, uwaga U1 potwierdzona testem `WalidacjaU1Test`.

| Etap | Wynik | Koszt | Dowód |
|---|---|---|---|
| okrążenie 1: `--rundy 1 --tury poprawka=1` | test uwagi czerwony (D-0002), runda 1 z 1, dwie próby przerwane limitem tur, pliki jak w migawce, runda `NIEUDANA` | 0,08 USD | `demo/po-eskalacji.json` |
| wynik okrążenia 1 | `ESKALACJA · limit rund: wykonano 1 z 1`, kod wyjścia 5 | | `demo/eskalacja.md` |
| zwykłe wznowienie po eskalacji | „petla czeka na czlowieka i niczego nie uruchamia”, kod wyjścia 5 | 0 | film |
| okrążenie 2: `--odblokuj` | limit rund 1 → 3, runda 2 z 3 | | `demo/koniec.json`, pole `petla.odblokowania` |
| poprawka (opus, high) | 6 tur, 90 s, pozycja P1 `NAPRAWIONA`, self-review 4 z 4 | 0,32 USD | `demo/koniec.json`, `stany.poprawka` |
| dowód naprawy (bez modelu) | `WalidacjaU1Test`: przed FAIL (D-0003), po PASS (D-0005) | 0 | `demo/dowody-ZWROTYB-2/` |
| bramki (bez modelu) | 6 z 6, 22 testy | 0 | `demo/dowody-ZWROTYB-2/` |
| tester (sonnet, medium) | kryteria potwierdzone | 0,33 USD | `demo/koniec.json` |
| niezależne review (3 sesje) | 0 uwag, werdykt `OK` | 0,37 USD | `demo/koniec.json` |
| master review (opus, xhigh) | 14 kryteriów, każde z testem; lista kontrolna 28: OK 25, NIE 0, ND 3; `ZATWIERDZONE` | 0,84 USD | `demo/protokol-master.md` |
| wynik okrążenia 2 | runda `NAPRAWIONE`, zadanie `GOTOWE`, kod wyjścia 0 | runda 1,87 USD | `demo/petla-historia.txt` |

Pętla kosztowała razem 1,95 USD, całe zadanie od analizy do zatwierdzenia 3,61 USD (`demo/rachunek.txt`). Commit `774555c` zrobił człowiek: cztery linie w `ZwrotService.java` (`demo/zwrotyb-2-commit.diff`).

Sama poprawka: pierwsza wersja budowała komunikat błędu z kwoty klienta w pełnym zapisie (`kwota.toPlainString()`), więc kwota z ogromnym wykładnikiem zużywała pamięć i serwis zwracał 500 zamiast 400. Po poprawce komunikat podaje tylko limit.

## Czego ten odcinek nie pokazuje

- Master review wymaga testu dla każdego kryterium, a w zadaniu ZWROTYB-2 dziesięć z czternastu kryteriów testu nie miało. Testy wymagań dla nich (`demo/ZwrotLimitWymaganiaTest.java`) dopisała produkcja kursu przed odcinkiem, poza fabryką. Bez nich zadanie skończyłoby się eskalacją z powodu „kryterium bez testu”, bo testy są wymaganiem i developer ich nie dopisuje.
- Runda powtarza wszystkie sprawdzenia, także po zmianie czterech linii. To jest drogie (1,87 USD, z czego poprawka to 0,32). Zawężanie powtórek do tego, co naprawdę straciło ważność, to temat E027.
- Nie pokazujemy rundy, w której review zgłasza nową uwagę (`NOWE_UWAGI`), wyczerpania budżetu pętli ani pozycji spornej. Te ścieżki mają testy reguł, ale nie mają przebiegu z modelem.
- Walidacja uwag testem działa dla profilu `java-spring`. W profilu `angular` uwagi review idą do człowieka, więc pętla otwiera tam rundę tylko po czerwonej bramce albo ustaleniu master review.
- To jeden przebieg jednego zadania. Nie mówi, jak często pętla naprawia za pierwszym razem.

## Dla dociekliwych

- **Dlaczego nie `/goal`.** Wbudowane polecenie Claude Code `/goal` utrzymuje pracę do spełnienia warunku, ale warunek ocenia mały model, który nie uruchamia narzędzi, a limit tur wpisuje się do warunku słowami. Fabryka wymaga wyniku uruchomionego testu i licznika w kodzie, więc ma własną pętlę (ADR 0026, „Odrzucone warianty”).
- **Dlaczego nie hook `Stop`.** Pętla żyłaby w jednej rozmowie autora, a licznik w sesji. Hook zostaje do zawracania pojedynczego raportu (E020).
- **Dlaczego migawka, a nie `git reset`.** Zmiana z implementacji nie jest commitowana. Cofnięcie do HEAD skasowałoby ją razem z nieudaną poprawką.
- **Limit tur równy 1.** Sesja z jedną turą kończy się wynikiem `error_max_turns`, zanim developer cokolwiek zmieni. To ustawienie służyło w filmie tylko do pokazania hamulca.
- **Budżet pętli po odblokowaniu.** Po odblokowaniu budżet pętli wynosił 6,0794 USD, czyli 6 USD z definicji plus 0,0794 USD wydane w rundzie pierwszej.
- **Trzy wydania.** 0.26.0 wprowadza pętlę. 0.26.1 poprawia komunikaty po próbie generalnej (limit tur, cofnięcie bez zmian, raport eskalacji). 0.26.2 skraca streszczenie końcowe w terminalu do jednej linii na stan, bo pełny JSON spychał z ekranu powód zatrzymania.
- **Stare zadanie.** ZWROTYB-2 zaczęło się przed rejestrem dowodów, więc jego stan `dowody` kończy się wynikiem `SPRZED_DOWODOW` także w rundzie.

## Pliki w tym folderze

- `exercise.md`: ćwiczenie bez modelu.
- `docs-check.md`: źródła w dokumentacji Claude Code dla każdego zdania o narzędziu.
- `demo/`: dowody z filmu (trzy kopie checkpointu, raport eskalacji, protokół master review, rekordy dowodu, migawki rund, historia pętli, rachunek, testy reguł, doctor, wynik ćwiczenia w czystej kopii).
