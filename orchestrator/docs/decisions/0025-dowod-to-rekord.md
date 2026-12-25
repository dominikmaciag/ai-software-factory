# ADR 0025: Dowód to rekord zapisany przez program, który uruchomił polecenie (E025)

Data: 2026-12-25. Status: przyjęta.

## Kontekst

Do wydania 0.24 „dowód” w raporcie roli był tekstem. Schemat wymagał pola `dowody`, a silnik sprawdzał tylko, czy wpis wygląda jak „polecenie -> wynik”. Liczby testów rola przepisywała z jednej linii skryptu skilla, który czytał raporty leżące na dysku, także te sprzed zmiany. Bramki jakości (E019) uruchamiały polecenia same, ale ich wynik miał jeden plik na projekt i był przypięty tylko do hasha drzewa roboczego.

Zielony wynik da się uzyskać na kilka sposobów, z których żaden nie jest kłamstwem modelu: uruchomić zero testów, uruchomić tylko wybrane, uruchomić je na poluzowanych zasadach, uruchomić w katalogu, w którym leży plik spoza Git, albo zmienić kod po testach. W E024 trafił się jeszcze jeden przypadek: sprzątanie dysku usunęło `target/`, a checkpoint nadal mówił, że testy przeszły, choć raportów już nie było.

Dokumentacja Claude Code (sprawdzona 24.12.2026) i próba z 25.12.2026 (Claude Code 2.1.332):

- wynik narzędzia Bash w wejściu haka `PostToolUse` ma pola `stdout`, `stderr`, `interrupted`, `isImage`, `noOutputExpected`. Pola z kodem wyjścia nie ma;
- po poleceniu z kodem innym niż 0 przychodzi `PostToolUseFailure`, a jego pole `error` zaczyna się od tekstu `Exit code N`;
- w tej samej próbie model sam napisał, że dla polecenia zakończonego powodzeniem nie widzi kodu wyjścia i nie może go potwierdzić;
- `claude -p` kończy się kodem 0 także wtedy, gdy praca w środku się nie udała; w wyniku sesji `is_error` bywa prawdą przy `subtype: success`;
- raport według schematu (structured output) gwarantuje kształt danych, nie ich prawdziwość.

Wniosek: kod wyjścia musi odczytać program, który sam uruchomił polecenie. Sesja modelu ani hak nie są do tego właściwym miejscem.

## Decyzja

1. **Dowodem jest rekord**, czyli plik `runtime/<projekt>/dowody/<zadanie>/D-NNNN.json`. Zapisuje go runner bramek (`guardians/bramki.mjs`) w chwili, gdy polecenie się kończy. Model nie zapisuje rekordów i nie ma narzędzia, które by to robiło.
2. **Co jest w rekordzie**: polecenie, kod wyjścia, liczby z raportu JUnit XML z tego uruchomienia, zakres (filtr, liczba klas i testów, plik z listą wykonanych testów), wersja kodu, wersja i odcisk konfiguracji fabryki, środowisko (katalog roboczy albo czysta kopia, wersje Javy i Node), czas, skrót pełnego logu. Pole `ci` jest puste do poziomu 3. Schemat: `guardians/dowod.schema.json`. Nazwy użytkownika i komputera do rekordu nie trafiają.
3. **Wersja kodu to trzy wartości**: commit (`HEAD`), `hash_drzewa` z E019 i `drzewo`: skrót treści całego drzewa plików liczony Gitem na tymczasowym indeksie (pliki śledzone i nowe spoza `.gitignore`). `drzewo` jest takie samo przed commitem i po commicie tej samej treści, więc pozwala sprawdzić, czy commit zawiera dokładnie to, co przeszło testy.
4. **Odcisk konfiguracji** to skrót plików z listy w `guardians/dowody.json` (bramki, Checkstyle, workflow, polityki, routing, review, kontrakty), liczony z treści z końcami linii LF. Mapa plików leży obok rekordów (`konfiguracje/<odcisk>.json`), więc walidator wskazuje plik, który się różni. Wzorcem jest konfiguracja wydania przypiętego w projekcie, czytana z tagu Git.
5. **Łańcuch**: `lancuch.jsonl` ma dla każdego rekordu skrót treści rekordu, skrót logu i skrót poprzedniego wpisu. Skrót rekordu liczymy z treści (klucze posortowane), nie z bajtów pliku. Zmiana, usunięcie albo dopisanie rekordu ręką wychodzi przy sprawdzeniu.
6. **Role uruchamiają testy przez runner.** Skrypt skilla `testy-java` i `testy-angular` nie czyta już starych raportów: woła runner z przypiętego wydania (`--tylko testy --zrodlo rola`) i oddaje jedną linię JSON z numerem rekordu. W sesji otwartej poza fabryką skrypt odmawia (`BRAK_FABRYKI`). Stare raporty są usuwane przed uruchomieniem: pełny przebieg usuwa wszystkie, przebieg z filtrem tylko raporty klas objętych filtrem.
7. **Raport roli wskazuje rekord.** Schemat raportu developera i testera wymaga pola `testy.dowod`. Silnik porównuje raport z rekordem: numer musi istnieć, liczby i status muszą się zgadzać, rekord musi dotyczyć kodu, który leży w katalogu w chwili przyjęcia raportu, konfiguracji przypiętego wydania i pełnego przebiegu. Tester podaje dla każdego kryterium podstawę: `test` (nazwa testu z listy wykonanych), `polecenie` albo `ocena`. Hak `samokontrola` zawraca raport roli bez numeru rekordu (`dowod_wymagany` w kontrakcie).
8. **Punkt startowy.** Pierwszy rekord zadania powstaje przed pierwszą sesją: testy przed zmianą. Czerwony test z wymagania ma tam kod wyjścia 1.
9. **Stan `dowody` w workflow**, bez sesji, po bramkach i teście, przed pierwszym review. Powtarza bramki w czystej kopii projektu (klon `HEAD` i nakładka plików zmienionych oraz nowych spoza `.gitignore`) dla klas ryzyka z `guardians/dowody.json`, potem waliduje: łańcuch, twierdzenia ról z checkpointu, najnowszy pełny rekord każdej wymaganej bramki, rekordy z czystej kopii. Wynik `NIEWAZNE` zatrzymuje zadanie.
10. **Kody unieważnienia**: `BRAK_REKORDU`, `LANCUCH`, `EXIT`, `ZERO_TESTOW`, `LICZBY`, `ZAKRES`, `INNA_KONFIGURACJA`, `INNY_KOD`, `NIEPOWTARZALNE`. Statusy wierszy: `POTWIERDZONE`, `OCENA`, `NIEWAZNE`.
11. **Liczy się najnowszy pełny rekord bramki.** Przebieg z filtrem (`asf gates <zadanie> --tylko testy --filtr KlasaTest`) zostawia rekord oznaczony jako zawężony. Taki rekord nie potwierdza raportu, nie zastępuje pełnego przebiegu i nie nadpisuje `bramki/ostatnie.json`.
12. **Silnik nie startuje na innej konfiguracji** niż wydanie przypięte w projekcie i nie zaczyna nowego zadania w projekcie przypiętym do wydania sprzed rejestru dowodów. Obie odmowy są bez kosztu.
13. **Sesja z `is_error: true`** jest nieudaną próbą także przy `subtype: success`.
14. **Polecenie `asf dowody <zadanie>`**: lista rekordów, `--pokaz D-NNNN`, `--sprawdz` (kod wyjścia 0 albo 1; `--kopia` powtarza bramki w czystej kopii), `--commit` (drzewo commita musi być drzewem z dowodów, a commit musi przejść bramki w czystej kopii). `asf gates` przyjmuje numer zadania zamiast projektu.
15. **Teczka master review** dostaje tabelę z walidacji: co potwierdza rekord, a co jest oceną roli.
16. **Checkpoint sprzed 0.25.0** kończy się po staremu: stan `dowody` jest pomijany z adnotacją `SPRZED_DOWODOW`, a stare raporty bez numeru rekordu nie są unieważniane wstecz.

## Ograniczenia

- Rekord mówi, co się uruchomiło i jak się skończyło. Nie mówi, czy testy sprawdzają to, co trzeba. To ocena testera, review i audytora.
- Łańcuch wykrywa zmianę rekordu, ale nie chroni przed kimś, kto przepisze wszystkie wpisy i policzy skróty od nowa. Rekordy leżą poza repozytorium projektu, a polityka sesji nie daje rolom zapisu poza katalogiem projektu; podpisu ani zewnętrznego rejestru nie ma.
- Czysta kopia usuwa pliki, których Git nie widzi. Nie usuwa różnic środowiska: ta sama maszyna, ten sam katalog zależności Mavena. Inną maszynę daje dopiero potok CI (poziom 3); rekord ma na to puste pole `ci`.
- Liczenie `drzewo` zapisuje obiekty w bazie Git projektu (bez commita i bez zmiany indeksu). Git usuwa je przy zwykłym sprzątaniu.
- Dziennik audytu zapisuje numer rekordu i kod wyjścia polecenia Bash: kod inny niż 0 z tekstu błędu, 0 z samego rodzaju zdarzenia. Walidator z dziennika jeszcze nie korzysta, więc nie wykrywa rekordu wskazanego przez sesję, która go nie wytworzyła.
- Termin ważności dowodów i ponowna walidacja po zmianie wydania to E027. Pętla naprawy po `NIEWAZNE` to E026: dziś zadanie staje i decyduje człowiek.
- Profil `angular` ma tę samą ścieżkę (runner, skrypt skilla, rekordy), sprawdzoną testami reguł. Czystej kopii dla tego profilu nie ma: instalacja zależności w kopii trwa za długo, więc lista bramek jest pusta.

## Co pokazały próby (25.12.2026)

Próba haków: jedna sesja `claude -p` (Haiku, 0,005 USD) z dwoma poleceniami. Po `node zielono.mjs` (kod 0) hak dostał `PostToolUse` z polami `stdout`, `stderr`, `interrupted`, `isImage`, `noOutputExpected`. Po `node czerwono.mjs` (kod 3) dostał `PostToolUseFailure` z tekstem `Exit code 3`. Model w odpowiedzi napisał, że kodu wyjścia pierwszego polecenia narzędzie mu nie pokazało.

Próba rejestru bez modelu na `platnosci-demo` (14 testów): cztery bramki zostawiły rekordy D-0001 do D-0004; przebieg z filtrem dał rekord oznaczony jako zawężony (12 testów); walidacja bez czystej kopii skończyła się kodem 1, po `--kopia` kodem 0; ręczna zmiana pola `exit` w rekordzie dała `LANCUCH`, a po jej cofnięciu dowody znów były ważne.
