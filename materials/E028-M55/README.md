# E028 · Definition of Done Enforcement

Level 2 · Professional · moduł M55 · kod: `orchestrator/` @ tag `E028` (wydanie `v0.28.0`), `projects/magazyn-demo` @ tag `E028` (commit `d2baf3c` z filmu)

Odcinek w standardzie „Real Developer Experience”: część praktyczna to nagrania prawdziwego terminala (Windows Terminal, PowerShell) i VS Code. Jedyna animacja tłumaczy pojęcie: definicja ukończenia jako klucz z dwunastoma wycięciami, a zamek w przekroju pokazuje, dlaczego brak jednego wycięcia zatrzymuje całość.

## O czym jest odcinek

Do wydania 0.27 słowo „gotowe” znaczyło w fabryce tyle, że skończyła się lista kroków. Każdy krok miał własną kontrolę, ale nikt nie sprawdzał całości. Założenia analityka były polem raportu, którego nikt nie czytał, a ostatnia linia raportu roli (`BLOKADY:`) była wymagana, ale jej treści nie czytał żaden program. Od 0.28 zadanie dostaje wynik `GOTOWE` tylko wtedy, gdy program odhaczył wszystkie warunki z pliku definicji. Wszystkie kroki przyjęte, a lista niespełniona to nowy wynik `NIEUKONCZONE` z kodem wyjścia 6.

Pięć pojęć z filmu:

| Pojęcie | Co to jest | Gdzie to widać |
|---|---|---|
| definicja ukończenia | plik z listą warunków, które muszą być spełnione, zanim zadanie dostanie wynik `GOTOWE` | `dod/zadanie.json`, 12 warunków |
| warunek | jedna pozycja listy z typem, który umie policzyć kod; wynik `SPELNIONY`, `NIESPELNIONY` albo `BRAK_DANYCH` | `sdk/dod.mjs`, polecenie `asf dod <zadanie>` |
| bloker (sprawa) | otwarta sprawa zadania: założenie analityka (`Z`), treść linii `BLOKADY:` roli (`R`), stan zablokowany (`S`), pytanie człowieka (`C`) | `runtime/<projekt>/blokery/<zadanie>.jsonl`, polecenie `asf blokery <zadanie>` |
| ocena | policzenie całej listy od nowa z plików na dysku; nie jest flagą w checkpoincie | pole `dod` w checkpoincie ma tylko liczby i braki |
| decyzja | zamknięcie sprawy przez człowieka, zawsze z powodem | zdarzenie `zamkniety` z polem `powod` w rejestrze |

Nazwy są nasze (ADR 0028). Pojęć „Definition of Done” ani „bloker” nie ma w dokumentacji Claude Code. Z dokumentacji pochodzą: hook `Stop` i sposób, w jaki zawraca odpowiedź, pole `stop_hook_active` i limit blokad z rzędu, hook `SubagentStop` z pełną ostatnią wiadomością roli, reguły uprawnień `deny` oraz zmienna `CLAUDECODE=1` w procesach uruchamianych przez sesję. Źródła są w `docs-check.md`.

## Jak to działa

1. Po przyjęciu analizy silnik zapisuje każde założenie analityka jako sprawę `Z1…` w rejestrze zadania. Praca się nie zatrzymuje.
2. Gdy rola kończy pracę, hook `blokery-z-raportu` (`SubagentStop`) czyta linię `BLOKADY:` z jej ostatniej wiadomości. Treść inna niż „brak” otwiera sprawę `R1…`.
3. Człowiek może zapisać własne pytanie: `asf blokery <zadanie> --otworz "<treść>"` (sprawa `C1…`).
4. Po ostatnim kroku silnik liczy ocenę. To jedyne miejsce w silniku, które wpisuje `GOTOWE`. Lista niespełniona daje `NIEUKONCZONE`, kod wyjścia 6, i protokół `runtime/<projekt>/dod/<zadanie>/ocena.md` z podpowiedzią, co zrobić.
5. Sprawę zamyka człowiek, z powodem (co najmniej 10 znaków). Polecenie odmawia w sesji agenta, a polityka fabryki ma na nie regułę `deny`.
6. `asf resume <zadanie>` po decyzjach nie uruchamia żadnej sesji: przechodzi po zakończonych krokach i liczy listę od nowa. Dopiero przy `GOTOWE` powstaje akceptacja z odciskiem (E027) i można poprosić o commit (`asf zatwierdz`).
7. W sesji prowadzonej ręcznie hook `dod-przed-koncem` (`Stop`) raz zawraca odpowiedź, jeśli nie kończy się prawdziwym stanem definicji. To przypomnienie, a nie miejsce egzekwowania.

## Polecenia

Wszystkie z katalogu `orchestrator/`.

| Polecenie | Co robi | Koszt |
|---|---|---|
| `node --test sdk/dod.test.mjs` | 21 testów reguł, bez modelu | 0 |
| `node sdk/dod.mjs --check` | spójność plików definicji z listami kroków | 0 |
| `node scripts/asf.mjs dod --historia` | przykłada dzisiejszą listę do każdego zadania z wynikiem `GOTOWE` | 0 |
| `node scripts/asf.mjs dod <zadanie>` | ocena jednego zadania, warunek po warunku | 0 |
| `node scripts/asf.mjs blokery <zadanie>` | rejestr spraw zadania | 0 |
| `node scripts/asf.mjs blokery <zadanie> --otworz "<treść>"` | pytanie człowieka jako otwarta sprawa | 0 |
| `node scripts/asf.mjs blokery <zadanie> --zamknij <id>[,<id>] --powod "<tekst>"` | decyzja człowieka; w PowerShell listę kilku spraw weź w cudzysłów (`"C1,Z2,R1"`) | 0 |
| `node scripts/asf.mjs run --workflow <zadanie> "<treść>"` | przebieg zadania; na końcu ocena | u nas 1,45 USD |
| `node scripts/asf.mjs resume <zadanie>` | po decyzjach: ocena od nowa, bez sesji | 0 |
| `node scripts/asf.mjs zatwierdz <zadanie>` | commit zaakceptowanej wersji; sprawdza definicję i odcisk | 0 |

Polecenia bez modelu wymagają tylko Node. `run` wymaga zalogowanego Claude Code, JDK i `npm install` w `orchestrator/sdk`. Polecenia `asf dod`, `asf blokery`, `asf resume` i `asf zatwierdz` wymagają skonfigurowanego projektu (rejestr projektów i katalog `runtime/`).

## Gdzie to jest w kodzie

| Plik | Co robi |
|---|---|
| `dod/zadanie.json` | definicja standardowego zadania: 12 warunków (kryteria 2, raporty 8, blokery 2) |
| `sdk/dod.mjs` | zamknięta lista typów warunków, zbieranie faktów z plików, ocena, protokół odbioru |
| `sdk/dod.test.mjs` | 21 testów reguł |
| `.claude/hooks/blokery.mjs`, `scripts/blokery.mjs` | rejestr spraw (moduł wspólny dla silnika, hooków i polecenia) i polecenie `asf blokery` |
| `sdk/workflow.mjs` | po ostatnim kroku: `ocenDod()`, a wynik zadania bierze się z werdyktu oceny |
| `.claude/hooks/blokery-z-raportu.mjs` | `SubagentStop`: treść linii `BLOKADY:` staje się sprawą |
| `.claude/hooks/dod-przed-koncem.mjs` | `Stop`: w sesji ręcznej jedna blokada, gdy odpowiedź nie podaje stanu definicji |
| `policies/project-base.json` | reguły `deny` na zamykanie i odrzucanie spraw z sesji agenta |
| `scripts/doctor.mjs` | punkt 8s „definicja ukonczenia” |
| `docs/decisions/0028-definicja-ukonczenia.md` | decyzje, konsekwencje i lista rzeczy, których to nie rozwiązuje |

## Co wyszło

Wszystkie kwoty to szacunki liczone po stronie klienta, z jednego przebiegu. Zadanie: MAG-9 w `magazyn-demo` (stan minimalny osobno dla towaru i lista braków; wymagania zapisane jako test `StanMinimalnyTest` i dokument `docs/stan-minimalny.md` przed odcinkiem).

| Etap | Wynik | Koszt | Dowód |
|---|---|---|---|
| spis przed zadaniem (`asf dod --historia`) | 7 zadań z wynikiem `GOTOWE` w trzech projektach, dzisiejszą definicję spełnia 0 | 0 | film |
| pytanie człowieka | sprawa `C1`: czy towar z minimum, którego nigdy nie przyjęto, jest brakiem | 0 | `demo/blokery.jsonl` |
| analiza (sonnet, medium) | 5 kryteriów, 6 założeń → sprawy `Z1`–`Z6` | 0,26 USD | `demo/checkpoint-nieukonczone.json` |
| implementacja po zgodzie człowieka | 16 linii w `StanMagazynowyService.java`; linia `BLOKADY:` → sprawa `R1` | 0,30 USD | `demo/mag9-implementacja.diff` |
| bramki, tester, dowody, niezależne review, master review | każdy krok przyjęty za pierwszym razem; master review `ZATWIERDZONE` | reszta rachunku | `demo/checkpoint-nieukonczone.json` |
| wynik przebiegu | `NIEUKONCZONE`, 11 z 12 warunków, brak `blokery-zamkniete`, kod wyjścia 6; 6 minut 50 sekund | razem 1,45 USD | `demo/ocena-nieukonczone.md` |
| sesja ręczna (`asf run MAG-9 -- -p …`) | hook `Stop` zablokował zakończenie raz; odpowiedź kończy się linią `DEFINICJA UKONCZENIA MAG-9: NIESPELNIONA (11/12)`; agent nie zamknął sprawy | poza rachunkiem zadania | `demo/audyt/` |
| decyzje człowieka | odmowa bez powodu; 8 spraw zamkniętych z powodem (3 zgody, 1 sprawdzenie, 1 „analityk ma rację”, 3 razy odpowiedź kierownika) | 0 | `demo/blokery.jsonl` |
| `asf resume MAG-9` | żadnej sesji, 7 sekund, 12 z 12, `GOTOWE`, kod wyjścia 0 | 0 | `demo/ocena-gotowe.md`, `demo/checkpoint-gotowe.json` |
| `asf zatwierdz MAG-9` | commit `d2baf3c`, drzewo commita równe drzewu sprawdzonemu | 0 | `demo/mag9-commit.txt` |
| spis po zadaniu | 8 zadań z wynikiem `GOTOWE`, definicję spełnia 1 | 0 | film |

Ciekawsze od liczb jest założenie `Z1`. Analityk zauważył, że dokument wymagań napisany przez człowieka obiecuje test do każdego punktu, a punkt o nadpisywaniu minimum testu nie ma. W poprzednim wydaniu to zdanie zostałoby w raporcie, którego nikt nie czyta. Teraz wymagało decyzji z powodem.

## Czego ten odcinek nie pokazuje

- **Rejestr nie jest podpisany.** „Człowiek” oznacza osobę przy terminalu poza sesją agenta. Kontrola zmiennej `CLAUDECODE` i reguła `deny` chronią przed pomyłką agenta, a nie przed procesem, który dopisze linię do pliku.
- **Decyzja kierownika nie ma testu.** Kod zachowuje się zgodnie z nią (towar nigdy nieprzyjęty ma stan 0, więc przy minimum większym od zera jest brakiem), ale wynika to z użytej metody, a nie z wymagania. Test trzeba dopisać jako osobne wymaganie. To samo dotyczy nadpisywania minimum (sprawa `Z1`).
- **Powód jest tekstem.** Program sprawdza długość, nie prawdziwość.
- **Analityk może oddać pustą listę założeń.** Schemat wymusza pole, a nie uczciwość listy.
- **Braki z grup `kryteria` i `raporty`** nie mają w filmie przebiegu. Naprawia się je powrotem do analizy (`asf resume <zadanie> --wymaganie`) albo uruchomieniem od nowa; reguły mają testy.
- **Odrzucenia sprawy (`--odrzuc`)** nie ma w filmie. Sprawa odrzucona blokuje dalej i wymaga zmiany wymagania.
- **Sesja ręczna to tryb `-p`**, czyli jedno pytanie i jedna odpowiedź. W nagraniu widać też ostrzeżenie Claude Code o terminie logowania; nie ma związku z tematem.
- To jeden przebieg jednego zadania. Nie mówi, jak często analityk wpisuje założenia ani jak często role wypełniają linię `BLOKADY:`.

## Dla dociekliwych

- **Dlaczego hook `Stop` nie wystarczy.** Uruchamia się po każdej odpowiedzi, nie uruchamia się po przerwaniu ani po błędzie API, a po ośmiu blokadach z rzędu Claude Code kończy turę. Dlatego kontrola jest w silniku, a hook blokuje tylko raz i sprawdza `stop_hook_active`.
- **Dlaczego ocena nie jest polem w checkpoincie.** Pole można ustawić. Ocenę liczy od nowa każde miejsce, które o nią pyta: silnik, `asf dod`, `asf status`, `asf zatwierdz`, narzędzie MCP i hook.
- **Dlaczego sprawa nie zatrzymuje pracy.** Zatrzymanie po każdym założeniu zamieniłoby fabrykę w kolejkę pytań. Założenie blokuje zamknięcie zadania, nie pracę nad nim. Ceną jest ryzyko, że praca poszła w złą stronę; tu odpowiedź kierownika zgodziła się z kodem.
- **Dlaczego `"C1,Z2,R1"` w cudzysłowie.** PowerShell rozbija listę z przecinkami bez cudzysłowu na osobne argumenty.
- **Definicja należy do konfiguracji.** Zmiana `dod/zadanie.json` wymaga wydania i `asf upgrade`, a po E027 zmienia wartość reguł w odcisku akceptacji, więc zatwierdzone zadania wracają do sprawdzenia.
- **Siedem starych zadań** nie zostało naprawionych. Spis pokazuje, czego im brakuje wobec dzisiejszej listy; w dniu ich zamknięcia tej listy nie było.

## Pliki w tym folderze

- `exercise.md`: ćwiczenie bez modelu.
- `docs-check.md`: źródła w dokumentacji Claude Code dla każdego zdania o narzędziu.
- `demo/`: dowody z filmu (dwie kopie checkpointu, dwa protokoły odbioru, rejestr spraw, dzienniki audytu trzech sesji ręcznych, protokół master review, rekordy dowodów, zmiana w kodzie, commit, wymaganie, checkpoint poprzedniego zadania MAG-8, doctor, wynik ćwiczenia w czystej kopii). ADR 0028 jest w `orchestrator/docs/decisions/`.
