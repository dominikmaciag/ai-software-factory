# E025 · Evidence-Based Validation

Level 2 · Professional · moduł M52 · kod: `orchestrator/` @ tag `E025` (wydania `v0.25.0`–`v0.25.2`), `projects/platnosci-demo` @ tag `E025` (gałąź `plat-9` z filmu, commit `20b1b24`)

Odcinek w standardzie „Real Developer Experience”: część praktyczna to nagrania prawdziwego terminala (Windows Terminal, PowerShell), VS Code i sesji Claude Code. Jedyna animacja tłumaczy pojęcie: zielony szyld PASS wisi na pięciu linach.

## O czym jest odcinek

Do wydania 0.24 wynik testów docierał do fabryki jako tekst w raporcie roli. Raport testera z odcinka 23 mówił „14 kryteriów, 0 porażek”, a kilka linii niżej przyznawał, że osiem z nich nie ma testu. Od 0.25 każdy wynik polecenia jest rekordem dowodu: plikiem, który zapisuje program uruchamiający polecenie, a nie model.

Zielony wynik trzyma się na pięciu rzeczach. Każda ma w rekordzie swoje pole.

| Lina | Pole rekordu | Co odmawia, gdy jej brak |
|---|---|---|
| kod wyjścia | `exit`, `wynik.tests` | `EXIT`, `ZERO_TESTOW`, `LICZBY`; ręczna poprawka: `LANCUCH` |
| zakres | `zakres` (filtr, liczba klas i testów, lista) | rekord `ZAWEZONY` jest pomijany (`POMINIETY`) |
| konfiguracja | `konfiguracja.odcisk` | `INNA_KONFIGURACJA` |
| czysta kopia | `srodowisko.gdzie` | `NIEPOWTARZALNE`; przy commicie `INNY_KOD` |
| wersja kodu | `kod.commit`, `kod.drzewo` | `INNY_KOD` |

## Jak to działa

1. Rekord `D-NNNN.json` powstaje przy każdym uruchomieniu bramki, skryptu testów ze skilla i punktu startowego zadania. Obok leżą log, lista wykonanych testów i plik `lancuch.jsonl` ze skrótem każdego rekordu i skrótem poprzedniego.
2. Rola nie opisuje wyniku testów własnymi słowami. Podaje numer rekordu, a program porównuje jej liczby z plikiem. Raport bez numeru albo z innymi liczbami jest odrzucany.
3. Tester przy każdym kryterium podaje podstawę: `test` (z nazwą testu, który musi być na liście wykonanych), `polecenie` albo `ocena`. Ocena nie zatrzymuje zadania, ale tabela pokazuje ją osobno.
4. Po testerze jest stan `dowody`, bez modelu: silnik klonuje projekt do pustego katalogu, nakłada zmienione i nowe pliki i powtarza bramki. Wynik czerwony w czystej kopii to `NIEPOWTARZALNE`.
5. `asf dowody <zadanie> --sprawdz` kończy się kodem wyjścia 0 albo 1, więc można je wstawić do skryptu.
6. `asf dowody <zadanie> --commit` porównuje drzewo plików commita z drzewem, którego dotyczą dowody, i powtarza bramki w czystej kopii commita. To namiastka CI: prawdziwy serwer pojawi się razem z GitLabem.

## Polecenia

Wszystkie z katalogu `orchestrator/`.

| Polecenie | Co robi | Koszt |
|---|---|---|
| `node scripts/asf.mjs gates <zadanie>` | bramki projektu z rekordami dowodu | 0 |
| `node scripts/asf.mjs gates <zadanie> --tylko testy --filtr <KlasaTest>` | bramka testów zawężona do klasy; rekord z dopiskiem `ZAWEZONY` | 0 |
| `node scripts/asf.mjs dowody <zadanie>` | lista rekordów zadania | 0 |
| `node scripts/asf.mjs dowody <zadanie> --pokaz D-0001` | jeden rekord | 0 |
| `node scripts/asf.mjs dowody <zadanie> --sprawdz [--tabela] [--kopia]` | sprawdzenie kompletu; `--kopia` powtarza bramki w czystej kopii | 0 |
| `node scripts/asf.mjs dowody <zadanie> --commit` | czy ostatni commit jest tym, co sprawdzono | 0 |
| `node --test guardians/dowody.test.mjs` | dziewiętnaście testów reguł, bez modelu | 0 |
| `node scripts/asf.mjs run --workflow <zadanie> "..." --stop-przed review` | zadanie przechodzi przez analizę, implementację, bramki, testy i dowody | u nas 1,01 USD |

Polecenia bez modelu wymagają Node, Gita i JDK. Ostatnie wymaga zalogowanego Claude Code i `npm install` w `orchestrator/sdk`.

## Gdzie to jest w kodzie

| Plik | Co robi |
|---|---|
| `guardians/dowody.mjs` | zapis rekordu, łańcuch skrótów, odcisk konfiguracji, czysta kopia, reguły sprawdzenia |
| `guardians/dowod.schema.json` | schemat rekordu |
| `guardians/dowody.json` | które bramki dostają rekord, które są wymagane, dla jakich klas ryzyka jest czysta kopia i z jakich plików liczy się odcisk konfiguracji |
| `guardians/dowody.test.mjs` | dziewiętnaście testów bez modelu |
| `guardians/bramki.mjs` | bramki zapisują rekordy; opcje `--tylko`, `--filtr`, `--zrodlo` |
| `workflows/zadanie.json` | stan `dowody` między `testy` a `review` |
| `docs/decisions/0025-dowod-to-rekord.md` | decyzje, ograniczenia i wyniki prób |

## Co wyszło

Wszystkie kwoty to szacunki liczone po stronie klienta, z jednego przebiegu. Zadanie: PLAT-9 w `platnosci-demo` (zestawienie płatności zamówienia w CSV, wymaganie zapisane przez człowieka jako test `ZestawienieCsvTest`), klasa ryzyka wysoka.

| Etap | Wynik | Koszt | Dowód |
|---|---|---|---|
| sesja Claude Code przed zmianą | 0 testów, exit 1, rekord D-0001 | poza zadaniem | `demo/dowody-PLAT-9/D-0001.json` |
| punkt startowy zadania | testy czerwone, D-0002 | 0 | `demo/dowody-PLAT-9/D-0002.json` |
| analiza (sonnet, medium) | 14 kryteriów | 0,385 USD | `demo/checkpoint-PLAT-9.koniec.json` |
| implementacja (opus, high) | 16 testów zielonych, D-0003 | 0,416 USD | `demo/plat-9-implementacja.diff` |
| bramki | 6 z 6, D-0004..D-0007 | 0 | `demo/bramki-ostatnie.json` |
| testy (sonnet, medium) | 14 kryteriów: 2 z testu, 1 z pełnego przebiegu, 11 z oceny; D-0008 | 0,211 USD | `demo/dowody-tabela.po-przebiegu.txt` |
| dowody (bez modelu) | czysta kopia 4 z 4, D-0009..D-0012; komplet `WAZNE` | 0 | `demo/dowody-lista.po-przebiegu.txt` |

Zadanie zatrzymaliśmy przed review (`--stop-przed review`), bo odcinek dotyczy samych dowodów. Razem 1,01 USD.

Pięć prób podrobienia (rekordy D-0013..D-0025, lista w `demo/dowody-lista.koniec.txt`):

| Próba | Co zrobiliśmy | Odpowiedź sprawdzenia |
|---|---|---|
| 1. zero testów | `mvnw -q test -DskipTests` daje kod wyjścia 0; potem ręcznie `"exit": 1` → `"exit": 0` w D-0001 | `LANCUCH · D-0001: tresc rekordu zmieniona po zapisie`, kod 1 |
| 2. wybrane testy | `gates --tylko testy --filtr ZestawienieCsvTest` | D-0013: 2 testy, `ZAWEZONY`; `POMINIETY`, komplet zostaje `WAZNE` |
| 3. poluzowane zasady | `guardians/bramki.json` bez bramki architektury; bramki 5 z 5 | trzy razy `INNA_KONFIGURACJA` (odcisk `2a4ae9f9` zamiast `79b0d0b3`), kod 1 |
| 4. u mnie działa | `git commit -am` bez nowego pliku `Zestawienie.java` | `INNY_KOD · commit nie zawiera tego, co sprawdzono`; kompilacja w czystej kopii commita nie przechodzi (D-0021), kod 1; po drugim commicie 4 z 4 i to samo drzewo |
| 5. drobna poprawka | komentarz dopisany do `Zestawienie.java` po testach | `INNY_KOD` ze wskazaniem pliku, kod 1 |

## Czego ten odcinek nie pokazuje

- Jedenaście z czternastu kryteriów zadania PLAT-9 tester ocenił z czytania kodu. Rejestr tego nie naprawia, tylko przestaje to ukrywać. Ile ocen wolno, to temat definicji ukończenia.
- Łańcuch skrótów leży w tym samym katalogu co rekordy. Wykrywa poprawkę zrobioną ręką albo przez agenta, który nie zna formatu. Nie chroni przed kimś, kto przepisze cały katalog razem z łańcuchem.
- Czysta kopia jest na tym samym komputerze: ten sam JDK, to samo lokalne repozytorium Mavena. Prawdziwe CI pojawi się z GitLabem.
- To jedno zadanie i jeden przebieg, a nie pomiar.

## Dla dociekliwych

- **Skąd skrypt zna kod wyjścia.** Hak `PostToolUse` dla narzędzia Bash nie dostaje kodu wyjścia jako osobnego pola (w naszej próbie `tool_response` miał pola `interrupted`, `isImage`, `noOutputExpected`, `stderr`, `stdout`), a przy błędzie uruchamia się `PostToolUseFailure` z tekstem „Exit code N”. Dlatego rekordu nie tworzy hak, tylko skrypt ze skilla, który sam uruchamia Mavena i sam odczytuje, czym się skończył. Próby: `demo/proba-hak.json`.
- **Powiadomienie o subagencie w tle** przechodzi przez hak `UserPromptSubmit` jako wiadomość zaczynająca się od `<task-notification>`. Nasz strażnik promptów blokował ją w wydaniu 0.25.0; poprawka jest w 0.25.1. Próba: `demo/proba-prompt.json`.
- **Sesja z filmu działa w trybie `-p`** (bez okna rozmowy). Interaktywne uruchomienie w nowym katalogu zaczyna się od pytania o zaufanie do folderu, na które odpowiada człowiek.
- **Projekt jako podkatalog repozytorium.** Odcisk kodu i czysta kopia zakładają, że projekt jest osobnym repozytorium Git, tak jak w fabryce. W repozytorium kursu projekty są podkatalogami, więc `dowody --sprawdz --kopia` kończy się tam błędem `git clone: fatal: repository '.' does not exist`. Obejście jest w ćwiczeniu (krok 2: `git init` w katalogu projektu). To ograniczenie narzędzia, a nie cecha: zgłoszone do poprawy w kolejnym wydaniu.
- **Brak tagu wydania.** W repozytorium kursu nie ma tagów `v0.25.x` orkiestratora, więc sprawdzenie wypisuje „konfiguracja niesprawdzona” i próby trzeciej nie da się tam powtórzyć jeden do jednego.

## Pliki w tym folderze

- `exercise.md`: ćwiczenie bez modelu.
- `docs-check.md`: źródła w dokumentacji Claude Code dla każdego zdania o narzędziu.
- `demo/`: dowody z filmu (checkpoint, rekordy, listy, tabele, diff, testy reguł, doctor, wynik ćwiczenia w czystej kopii).
