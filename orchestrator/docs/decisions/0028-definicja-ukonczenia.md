# ADR 0028: Zadanie jest gotowe wtedy, gdy program odhaczył listę warunków, a nie wtedy, gdy skończyła się lista stanów (E028)

Data: 2026-12-25. Status: przyjęta.

## Kontekst

Do wydania 0.27 słowo „skończone” mówiły w fabryce trzy głosy i żaden nie miał definicji. Rola pisała je w raporcie. Proces sesji kończył się kodem 0, który według dokumentacji oznacza udany przebieg, a nie wykonane zadanie. Silnik workflow wpisywał `GOTOWE`, gdy przeszedł ostatni stan z listy: w `sdk/workflow.mjs` była to jedna linia `cp.wynik = 'GOTOWE'` po pętli stanów.

Każdy stan miał własną kontrolę, ale nikt nie sprawdzał całości. Pomiar na prawdziwych danych, wykonany nowym walidatorem przed wydaniem (`asf dod --historia`, 25.12.2026): siedem zadań z wynikiem `GOTOWE` w czterech projektach, dzisiejszej listy warunków nie spełnia żadne. W zadaniu `MAG-8` (wydanie 0.27.0, zatwierdzone commitem) analityk podał 6 kryteriów, tester rozliczył 5, a analityk zapisał 6 założeń, których nikt nie przeczytał.

Trzy luki, które z tego wynikają:

- założenia analityka były polem opcjonalnym raportu i nigdy nie stawały się niczyją sprawą;
- linia `BLOKADY:` w raporcie roli była wymagana przez kontrakt (E006), ale hak `kontrakt-wyjscia` sprawdzał tylko jej obecność, a treści nie czytał nikt;
- decyzje człowieka (`--odblokuj`, `--rozstrzygnij`) nie zostawiały powodu.

Dokumentacja Claude Code (sprawdzona 24.12.2026, pełny zapis w materiałach odcinka):

- kod wyjścia `claude -p` to 0 przy sukcesie i kod niezerowy, gdy przebieg się nie powiódł; nie ma kodu, który odróżnia „agent skończył i zrobił” od „agent skończył i napisał, że się nie dało” (headless);
- hak `Stop` uruchamia się po każdej odpowiedzi, nie uruchamia się po przerwaniu przez użytkownika ani po błędzie API, po ośmiu blokadach z rzędu Claude Code kończy turę, a tryb `--bare` haki pomija (hooks, hooks-guide, headless);
- hak `SubagentStop` dostaje pełną ostatnią wiadomość roli w polu `last_assistant_message`; do głównego agenta wraca tylko ta wiadomość i główny agent może ją streścić (hooks, Agent SDK: subagents);
- schemat raportu wymusza obecność pola (`required`), ale nie liczbę elementów ani prawdziwość treści (structured outputs);
- procesy uruchamiane przez Claude Code mają zmienną `CLAUDECODE=1` (env-vars);
- pojęcia „Definition of Done” ani „bloker” w dokumentacji nie ma. To nazwy kursu.

## Decyzja

1. **Definicja jest plikiem.** `dod/<workflow>.json` zawiera listę warunków w trzech grupach: `kryteria`, `raporty`, `blokery`. Każdy warunek ma identyfikator, typ, opis i tekst `napraw`. Typ pochodzi z zamkniętej listy obsługiwanej przez kod (`sdk/dod.mjs`); pliku nie da się rozszerzyć o warunek, którego kod nie umie policzyć. Workflow wskazuje definicję polem `definicja_ukonczenia`, a workflow bez tego pola nie przechodzi kontroli. Standardowe zadanie ma 12 warunków.
2. **Trzy wyniki warunku.** `SPELNIONY`, `NIESPELNIONY`, `BRAK_DANYCH`. Brak danych liczy się jak niespełnienie, a błąd w ocenie warunku daje `BRAK_DANYCH`, nie przepuszczenie.
3. **Ocena jest funkcją, nie flagą.** `ocen(definicja, fakty)` jest czystą funkcją; fakty zbiera z plików `zbierzFakty` (checkpoint, rejestr dowodów sprawdzony na nowo, protokół master review, pliki zgód, rejestr blokerów, drzewo kodu z dysku). W checkpoincie zostają liczby i lista braków, bez pola „gotowe”. Ocenę liczy od nowa każde miejsce, które o nią pyta: silnik, `asf dod`, `asf status`, `asf zatwierdz`, narzędzie MCP `checkpoint_workflow` i hak `dod-przed-koncem`.
4. **Jedno miejsce pisze `GOTOWE`.** Po ostatnim stanie silnik liczy ocenę i bierze wynik z jej werdyktu. Wszystkie stany przyjęte, a lista niespełniona to nowy wynik `NIEUKONCZONE` z kodem wyjścia 6. Akceptacja z odciskiem (E027) powstaje tylko przy `GOTOWE`. `asf resume` zadania `NIEUKONCZONE` nie uruchamia żadnej sesji: przechodzi po zakończonych stanach i liczy listę od nowa. `asf resume` zadania `GOTOWE` po kontroli świeżości też liczy listę; sprawa otwarta po akceptacji otwiera zadanie ponownie.
5. **Rejestr blokerów.** `runtime/<projekt>/blokery/<zadanie>.jsonl`, plik tylko dopisywany: zdarzenia `otwarty`, `zamkniety`, `odrzucony`. Stan sprawy wynika z historii zdarzeń. Cztery źródła: `Z` założenie analityka (silnik, po przyjęciu analizy), `R` treść linii `BLOKADY:` z raportu roli (hak `blokery-z-raportu` przy `SubagentStop`), `S` raport stanu ze statusem `BLOKADA` (silnik), `C` pytanie człowieka (`asf blokery <zadanie> --otworz`). Ta sama treść z tego samego źródła nie otwiera drugiej sprawy.
6. **Sprawę zamyka człowiek, z powodem.** `asf blokery <zadanie> --zamknij <id> --powod "<tekst>"` albo `--odrzuc`. Polecenie odmawia bez powodu (co najmniej 10 znaków) oraz wtedy, gdy działa w sesji agenta: widzi `CLAUDECODE=1` albo zmienne launchera `ASF_PROJECT` / `ASF_RUNTIME`. Polityka fabryki ma na te dwa wywołania regułę `deny`. Sprawa odrzucona blokuje dalej: człowiek nie zgadza się z założeniem, więc potrzebna jest zmiana wymagania (`asf resume <zadanie> --wymaganie`, E027).
7. **Założenia są polem wymaganym.** Schemat raportu analizy wymaga `zalozenia` (lista może być pusta). Założenie nie zatrzymuje pracy: zadanie idzie dalej, a decyzja człowieka jest potrzebna dopiero do zamknięcia.
8. **Decyzje człowieka mają powód.** `asf resume --odblokuj` i `--rozstrzygnij` wymagają `--powod`; decyzja trafia do `decyzje[]` w checkpoincie. Odblokowanie zamyka sprawę `S` tego stanu tym samym powodem.
9. **Liczba kryteriów jest porównywana dwa razy.** Przy przyjęciu raportu testera (raport z inną liczbą kryteriów niż w analizie jest odrzucany, więc tester ma drugą próbę) i w definicji (`kryteria-policzone`).
10. **Hak `Stop` nie jest miejscem egzekwowania.** `dod-przed-koncem` działa tylko w sesji prowadzonej ręcznie dla zadania (launcher ustawia `ASF_SESJA_RECZNA=1`; sesje silnika tej zmiennej nie mają). Gdy definicja jest niespełniona, a odpowiedź nie kończy się linią `DEFINICJA UKONCZENIA <zadanie>: NIESPELNIONA (n/m)`, hak raz zawraca odpowiedź. Sprawdza `stop_hook_active`, a „raz” liczy także w dzienniku sesji, bo haki uruchamiają się z polityki i z paczki.
11. **Definicja należy do konfiguracji.** `dod/<workflow>.json` jest na liście plików odcisku konfiguracji (`guardians/dowody.json`). Jej zmiana wymaga wydania i `asf upgrade` projektu, a po E027 zmienia wartość `reguly` w odcisku akceptacji, więc zadania zatwierdzone przed zmianą wracają do sprawdzenia.
12. **Profil tylko dopisuje.** `profile.<profil>.dodaj` może dodać warunek; próba zdjęcia albo podmiany warunku fabryki jest błędem definicji (ta sama zasada co w ADR 0014).
13. **Moduł oceny nie importuje Agent SDK.** Używają go hak i serwer MCP z przypiętej kopii wydania, która nie ma `node_modules`. Pilnuje tego doctor.

## Konsekwencje

- Zadanie z otwartą sprawą kończy się kodem 6 mimo dziewięciu przyjętych stanów. Skrypt, który woła `asf run` albo `asf resume`, musi znać nowy kod.
- `asf resume <zadanie> --odblokuj` i `--rozstrzygnij` bez `--powod` kończą się błędem użycia (kod 2). To zmiana niezgodna wstecz dla skryptów z E018–E027.
- Każdy projekt wymaga `asf upgrade` do 0.28.0 (nowy plik w odcisku konfiguracji, nowe haki, nowa polityka). Upgrade unieważnia akceptacje (E027): zatwierdzone zadanie wraca do sprawdzenia od bramek, a na końcu trafia na nową definicję.
- Zadania zakończone przed 0.28.0 nie mają rejestru blokerów. Ich założenia walidator pokazuje jako `BRAK_DANYCH`, a przy pierwszym `asf resume` silnik otwiera dla nich sprawy.
- Więcej pracy dla człowieka: każde założenie analityka wymaga jednej decyzji. `--zamknij Z1,Z2` zamyka kilka spraw jednym powodem, gdy powód naprawdę jest wspólny.

## Czego ta decyzja nie rozwiązuje

- **Rejestr nie jest podpisany.** „Człowiek” oznacza osobę przy terminalu poza sesją agenta. Kontrola `CLAUDECODE=1` i reguła `deny` są zabezpieczeniem przed pomyłką agenta, nie kryptografią: proces, który wyczyści zmienne środowiska albo dopisze linię do pliku `.jsonl`, obejdzie je.
- **Powód jest tekstem.** Kod sprawdza, że ma co najmniej 10 znaków. Nie sprawdza, czy jest prawdziwy.
- **Analityk może nie wpisać założenia.** Schemat wymusza pole, a nie uczciwość listy. Pusta lista przechodzi.
- **`NIEUKONCZONE` naprawia się decyzją albo powrotem do analizy.** Braki z grupy `blokery` zamyka człowiek. Braki z grup `kryteria` i `raporty` wymagają `asf resume <zadanie> --wymaganie` (powrót do analizy) albo `--od-nowa`; silnik nie ma powrotu do jednego wybranego stanu.
- **Zmiana kodu po wyniku `NIEUKONCZONE`.** Zadanie bez akceptacji nie ma odcisku z E027, więc silnik nie wykryje zmiany sam. Wykryje ją warunek `jedna-wersja` (drzewo sprawdzone różni się od drzewa na dysku) i zadanie zostanie `NIEUKONCZONE`.
- **Sprawy `R` powstają tylko w sesji z numerem zadania.** Hak potrzebuje `ASF_ZADANIE`; sesja uruchomiona bez numeru nie ma rejestru.
- **Hak `dod-przed-koncem` pilnuje jednego zdania w jednej odpowiedzi.** Nie działa po przerwaniu, po błędzie API ani w trybie `--bare`.
- **Walidator ufa plikom w `runtime/`.** Kto zmieni checkpoint ręcznie, zmieni ocenę; ochrona checkpointu to osobny temat.

## Dowody

- `node sdk/dod.mjs --check`: trzy definicje spójne z workflow, `zadanie` ma 12 warunków (kryteria 2, raporty 8, blokery 2).
- `node --test sdk/dod.test.mjs`: 21 testów reguł bez modelu (ocena, werdykt, rejestr blokerów, treść linii `BLOKADY:`).
- `node sdk/dod.mjs --historia` (25.12.2026, przed wydaniem): 7 zadań z wynikiem `GOTOWE`, definicję spełnia 0.
- `node scripts/doctor.mjs`: punkt 8s „definicja ukonczenia”.
- Przebieg zadania `MAG-9` w `magazyn-demo` po wydaniu: materiały odcinka E028 (`evidence/`).
