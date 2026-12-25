# ADR 0026: Pętla poprawek po review ma limit rund, a po jego wyczerpaniu oddaje sprawę człowiekowi (E026)

Data: 2026-12-25. Status: przyjęta.

## Kontekst

Do wydania 0.25 każdy werdykt „do poprawy” kończył pracę fabryki. Czerwona bramka, `POPRAWKI` z niezależnego review (E021) i `POPRAWKI` z master review (E024) zapisywały w checkpoincie `ZATRZYMANE`, a dalej działał człowiek: sam zlecał poprawkę, sam pilnował, co developer zmienił, i sam uruchamiał sprawdzenia od nowa. Żadne zadanie w fabryce nie doszło w ten sposób do `ZATWIERDZONE`.

Naiwna automatyzacja („poprawiaj, aż będzie zielono”) ma trzy znane wady: nie kończy się, gdy uwaga jest błędna albo sprzeczna z wymaganiem; pozwala uznać naprawę na słowo autora; pozwala sprawdzić po poprawce tylko to, co zgłoszono, choć poprawka mogła zepsuć coś innego.

Dokumentacja Claude Code (sprawdzona 24.12.2026):

- sesja przechowuje rozmowę, nie pliki („Sessions persist the conversation, not the filesystem”, agent-sdk/sessions);
- po dwóch nieudanych korektach lepiej zacząć od nowa z lepszym poleceniem niż dokładać trzecią do tej samej rozmowy (best-practices, „Steer the session”);
- limit tur to opcja `maxTurns`, a wynik po jego przekroczeniu ma podtyp `error_max_turns`; `maxBudgetUsd` liczy tylko wydatki jednego wywołania (agent-sdk/agent-loop, agent-sdk/cost-tracking);
- wbudowane polecenie `/goal` sprawdza warunek końca małym modelem, który nie uruchamia narzędzi, a limit tur wpisuje się do warunku słowami (goal).

## Decyzja

1. **Runda poprawek jest jednostką pracy i liczy ją silnik.** Po wyniku „do poprawy” silnik otwiera rundę: migawka drzewa roboczego, stan `poprawka` (nowa sesja developera), stan `dowod-naprawy`, a potem wszystkie sprawdzenia od bramek do master review. Numer rundy rośnie tylko w kodzie (`sdk/petla.mjs`), nigdy w odpowiedzi modelu.
2. **Lista poprawek jest zamknięta i wchodzi na nią tylko to, co ma dowód:** uwaga review potwierdzona testem, czerwona bramka, ustalenie master review. Developer dostaje listę narzędziem MCP `checkpoint_workflow` (pole `petla.lista`), a brief bez sekcji `POPRAWKI:` z każdą pozycją odrzuca hook `kontrakt-wejscia`. Raport poprawki rozlicza każdą pozycję i żadnej spoza listy.
3. **Nie każda uwaga jest dla developera.** Uwaga bez rozstrzygającego testu, sekret w repozytorium, kryterium bez testu, pozycja oznaczona przez developera jako sporna i blokada idą do człowieka od razu, także wtedy, gdy rundy są jeszcze wolne.
4. **Dowód naprawy.** Test pozycji jest uruchamiany przez runner bramek w czystej kopii przed poprawką i po niej (rekordy E025 ze źródłem `naprawa`, zawsze z filtrem). Test, który przed poprawką przechodzi, zdejmuje pozycję z listy. Test, który po poprawce nadal nie przechodzi albo się nie wykonał, czyni rundę nieudaną.
5. **Zielony dowód naprawy niczego nie zatwierdza.** Po nim powtarzają się wszystkie stany od bramek (`doPowtorzenia` w `sdk/petla.mjs`), z nowym, ślepym review i nowym master review. Rekord z filtrem nie liczy się jako pełny przebieg (reguła z ADR 0025).
6. **Poprawka to nowa sesja, a nie wznowienie sesji autora.** Stan `poprawka` dziedziczy zgodę człowieka z implementacji (`zgoda_ze_stanu`), ma własny limit tur (`maks_tur`, przekazywany jako `maxTurns`) i dwie próby. Nieudana próba wraca do migawki rundy; runda idzie tylko do przodu.
7. **Trzy hamulce:** limit tur sesji poprawki, limit rund (`maks_rund: 2`, sufit 3 w kodzie) i budżet całej pętli (`budzet_usd`, liczony przez silnik z prób oznaczonych numerem rundy, bo budżet SDK dotyczy jednego wywołania).
8. **Eskalacja to osobny wynik zadania.** `ESKALACJA` ma kod wyjścia 5 i raport `runtime/<projekt>/workflow/<zadanie>.eskalacja.md`: powód, rundy, otwarte pozycje z wynikami testów, stan drzewa i trzy ruchy człowieka. Wznowienie zadania po eskalacji niczego nie uruchamia. Kolejne rundy daje tylko człowiek (`asf resume <zadanie> --odblokuj`); odblokowanie zostaje w checkpoincie razem z historią rund.
9. **Flagi tylko zaostrzają:** `--rundy N` i `--tury stan=N` mogą limit obniżyć, nie podnieść.

## Odrzucone warianty

- **Hook `Stop` z `decision: "block"` jako pętla.** Pętla żyłaby w jednej rozmowie autora, licznik siedziałby w sesji, a Claude Code i tak przerywa po ośmiu blokadach z rzędu. Zostaje do zawracania pojedynczego raportu (E020).
- **`/goal`.** Warunek ocenia model, który nie uruchamia poleceń; fabryka wymaga wyniku uruchomionego testu. Limit trzeba by wpisywać słowami do warunku.
- **Wznowienie sesji developera z uwagami.** Dokłada nieudane próby do kontekstu i nie cofa plików.
- **Cofanie przez `git reset` do HEAD.** Zmiana z implementacji nie jest commitowana, więc cofnięcie do HEAD skasowałoby ją razem z nieudaną poprawką. Migawka kopiuje zmienione i nowe pliki bajt w bajt.
- **Powtarzanie tylko zgłoszonych sprawdzeń.** Poprawka może zepsuć coś, czego uwaga nie dotyczyła. Zawężanie zakresu powtórek na podstawie odcisków to temat E027.
- **Developer dopisuje brakujące testy wymagań.** Testy są wymaganiem i zmienia je człowiek (E005); kryterium bez testu eskaluje.

## Konsekwencje

- `workflows/zadanie.json` ma blok `petla_poprawek` i dwa stany rundy (`tylko_w_rundzie`). Plik jest w odcisku konfiguracji (ADR 0025), więc wydanie 0.26.0 wymaga `asf upgrade` w każdym projekcie; silnik odmawia startu bez kosztu, dopóki projekt jest przypięty do starszego wydania.
- Zadanie rozpoczęte przed rejestrem dowodów (checkpoint bez odcisku konfiguracji) przechodzi rundę, ale jego stan `dowody` nadal kończy się wynikiem `SPRZED_DOWODOW`.
- Master review zapisuje ustalenia także z typem (`ustalenia_typ`); werdykt `POPRAWKI` z audytu sprzed 0.26.0 idzie do człowieka z prośbą o powtórzenie audytu.
- Review niezależne w rundzie jest nowe i ślepe: recenzenci nie dostają listy poprawek ani raportu developera. Może więc zgłosić coś nowego; wtedy runda kończy się wynikiem `NOWE_UWAGI` i pętla liczy dalej.
- Koszt rundy to pełny koszt sprawdzeń (tester, trzy review, audyt). Tańsze powtórki wymagają wiedzy, co się zmieniło: E027.
- Walidacja uwag testem działa dla profilu `java-spring`. W profilu `angular` uwagi review idą do człowieka, więc pętla otwiera rundę tylko po czerwonej bramce albo ustaleniu master review, a dowodu naprawy nie ma.

## Dowody

- `node --test sdk/petla.test.mjs`: reguły pętli bez modelu (definicja, lista, decyzja, limit, budżet, odblokowanie, migawka, dowód naprawy, raport eskalacji).
- `node scripts/doctor.mjs`: punkt 8q „petla poprawek”.
- Przebiegi ZWROTYB-2 (projekt `zwroty-backend`) w `course/episodes/E026-M53/evidence/`.
