# ADR 0027: Akceptacja dotyczy odcisku kodu, wymagań i reguł, a po zmianie którejkolwiek z tych wartości przestaje obowiązywać (E027)

Data: 2026-12-25. Status: przyjęta.

## Kontekst

Do wydania 0.26 słowo `GOTOWE` w checkpoincie było flagą zadania. Silnik zapisywał je raz, po master review, i potem tylko odczytywał. Próba na zadaniu MAG-8 (projekt `magazyn-demo`, wydanie 0.26.2, nagrania A1 i A2 w `course/episodes/E027-M54/nagrania/`): po akceptacji człowiek dopisał jedno zero do stałej progu, `asf resume MAG-8` odpowiedziało „nic do zrobienia, żadnej sesji nie uruchamiam”, a `git commit` przeszedł. Commit miał opis zaakceptowanego zadania i kod, na którym dwa z piętnastu testów nie przechodzą. Rejestr dowodów (ADR 0025) znał różnicę, ale tylko zapytany poleceniem `asf dowody --sprawdz`; nikt tego pytania nie zadawał przed commitem.

Flaga przy zadaniu nie odpowiada na trzy pytania: którego kodu dotyczy akceptacja, których wymagań i według których reguł ją wydano. Każda z tych trzech rzeczy może się zmienić po akceptacji, a każda z nich zmienia jej sens.

Dokumentacja (sprawdzona 24.12.2026):

- hook `PostToolUse` uruchamia się po wykonaniu narzędzia i zapisu nie cofa; może dodać kontekst polem `additionalContext` (hooks, hooks-guide);
- hook z dopasowaniem `Edit|Write` nie uruchamia się, gdy ten sam plik zmieni polecenie Bash albo proces spoza Claude Code (hooks);
- hook `Stop` zatrzymuje zakończenie przez `decision: "block"`; pole `stop_hook_active` chroni przed zapętleniem (hooks);
- sesja przechowuje rozmowę, nie pliki (agent-sdk/sessions); checkpointy Claude Code nie są historią wersji i nie obejmują zmian zrobionych przez Bash (checkpointing);
- GitLab („Remove all approvals when commits are added to the source branch”) i GitHub („Dismiss stale pull request approvals when new commits are pushed”) unieważniają akceptację po nowych commitach; obie reguły działają na gałęzi w serwisie, a nie w katalogu roboczym;
- `git write-tree` z osobnym indeksem (`GIT_INDEX_FILE`) daje skrót treści drzewa bez zmiany indeksu projektu; `<rev>^{tree}` to drzewo commita (git-write-tree, git, gitrevisions).

## Decyzja

1. **Akceptacja jest wpisem z odciskiem, a nie flagą.** Po master review silnik zapisuje w checkpoincie `akceptacje[]`: numer, czas i odcisk policzony z dysku funkcją `odcisk` (`sdk/swiezosc.mjs`). O ważności decydują trzy wartości: `kod`, `wymagania`, `reguly`. Obok zapisane są `drzewo` (pełny skrót drzewa Gita) i `baza` (commit), które służą do pokazania różnic i do kontroli commita.
2. **Świeżość jest liczona przy każdym pytaniu, nigdy odczytywana.** `asf resume`, `asf status`, `asf swiezosc`, `asf zatwierdz`, narzędzie MCP `checkpoint_workflow` i hook po zapisie liczą odcisk od nowa i porównują go z akceptacjami. W checkpoincie nie ma pola „świeża: tak”.
3. **Co wchodzi do której wartości, mówi plik `swiezosc/reguly.json`.** `wymagania`: treść zadania, kryteria z analizy i pliki wymagań (w profilu `java-spring` `src/test/**` i `docs/**`). `reguly`: wersja fabryki przypięta w projekcie, odcisk konfiguracji wydania (ADR 0025) oraz `.claude/**` i `CLAUDE.md` projektu. `kod`: wszystko, czego lista nie wymienia. Lista `nieistotne` (dziś tylko `README.md`) nie wchodzi do żadnej wartości. Plik reguł należy do fabryki, projekt nie dopisuje wyjątków, a sam plik wchodzi do odcisku konfiguracji.
4. **Unieważnienie cofa zadanie tylko tak daleko, jak wymaga zmiana.** Zmiana wymagań: od analizy, z nową zgodą człowieka na implementację. Zmiana kodu albo reguł: od bramek (bramki, tester, dowody, niezależne review, master review). Stany przed krokiem powrotu zostają. Próby stanów zerowanych przechodzą do historii; żadna akceptacja nie jest kasowana. Wpis trafia do `uniewaznienia[]`: co się zmieniło, które pliki, kto je zapisał i do którego stanu wraca zadanie.
5. **Akceptacja wraca, gdy wraca odcisk.** Jeśli na dysku znów leży wersja z którejś akceptacji, `asf resume` przywraca stan zadania z kopii zapisanej przy tej akceptacji (`runtime/<projekt>/workflow/akceptacje/`), bez żadnej sesji. Koszt sprawdzeń wykonanych w międzyczasie zostaje w rachunku.
6. **Fabryka nie naprawia zmiany, której nie zrobiła.** Autora zapisu ustala dziennik audytu (ADR 0007). Gdy sprawdzenie nie przechodzi na zmianie kodu zapisanej poza sesją fabryki, pętla poprawek (ADR 0026) nie otwiera rundy; decyduje człowiek. Może cofnąć zmianę albo oddać ją pętli (`asf resume <zadanie> --odblokuj`).
7. **Commit przez fabrykę.** `asf zatwierdz <zadanie>` tworzy commit tylko wtedy, gdy zadanie ma wynik `GOTOWE`, a odcisk z dysku zgadza się z akceptacją. Po commicie porównuje `HEAD^{tree}` z drzewem sprawdzonym i zapisuje `zatwierdzenie` w checkpoincie. Zwykłego `git commit` fabryka nie blokuje.
8. **Hooki ostrzegają, nie blokują.** `swiezosc-po-zapisie` (`PostToolUse`, `Edit|Write|MultiEdit`): gdy zapis w sesji fabryki unieważnia akceptację innego zadania, jeszcze niezatwierdzonego commitem, hook dopisuje wpis do dziennika audytu i oddaje sesji `additionalContext`. `swiezosc-przed-koncem` (`Stop`): raz zawraca sesję, która o tym milczy. Zmian z Bash, z edytora i z innych procesów hook nie widzi; wykrywa je kontrola z punktu 2.
9. **Limit.** Po pięciu unieważnieniach jednego zadania (`maks_uniewaznien`) silnik nie zaczyna kolejnego sprawdzania i oddaje zadanie człowiekowi.
10. **Akceptacja sprzed 0.27.0 nie ma odcisku, więc jest nieaktualna.** Pierwsze `asf resume` po podniesieniu projektu sprawdza zadanie od bramek i zapisuje akceptację z odciskiem. Stan sprzed zmiany reguł trzyma konfigurację, przy której przyjęto jego raport (`konfiguracja` przy stanie), żeby walidator dowodów nie uznał starego twierdzenia developera za rozbieżność.
11. **Zmiana treści zadania to nowa rewizja wymagań.** `asf resume <zadanie> --wymaganie "<treść>"` zapisuje nową treść, zachowuje poprzednią w `wymagania_rewizje[]` i cofa zadanie do analizy.

## Odrzucone warianty

- **Flaga `nieaktualne` ustawiana przez hook.** Hook nie widzi zmian z Bash ani z edytora, więc flaga byłaby prawdziwa tylko czasem. Liczenie odcisku przy pytaniu nie zależy od tego, kto zmienił plik.
- **Hook blokujący `git commit` (`PreToolUse` na Bash).** Działa tylko w sesji Claude Code; commit człowieka z terminala go omija. Polecenie `asf zatwierdz` daje to samo sprawdzenie każdemu, a ochrona gałęzi w serwisie Git zostaje osobną warstwą.
- **Jeden skrót całego drzewa jako odcisk.** Zmiana `README.md` unieważniałaby akceptację tak samo jak zmiana kodu, a zmiana testu wymagania wracałaby tylko do bramek. Trzy wartości mówią, co się zmieniło, i z tego wynika krok powrotu.
- **Czas ostatniej modyfikacji plików.** Zmienia się przy `git checkout` i kopiowaniu, nie zmienia się przy cofnięciu zegara. Skrót treści nie zależy od zegara.
- **Powtarzanie tylko bramek po zmianie kodu.** Niezależne review i master review oceniały konkretną treść; inna treść to inne review.
- **Automatyczne cofnięcie cudzej zmiany.** Zmiana człowieka może być zamierzona. Fabryka mówi, że akceptacja jej nie obejmuje, i czeka.
- **Skrócony skrót drzewa z rejestru dowodów (12 znaków) jako podstawa commita.** Do porównania z `HEAD^{tree}` potrzebny jest pełny skrót; `sdk/swiezosc.mjs` liczy go tą samą techniką osobnego indeksu.

## Konsekwencje

- `swiezosc/reguly.json` wchodzi do odcisku konfiguracji (`guardians/dowody.json`), więc wydanie 0.27.0 wymaga `asf upgrade` w każdym projekcie. Samo podniesienie zmienia wartość `reguly` i unieważnia wcześniejsze akceptacje niezatwierdzone commitem.
- Ponowne sprawdzenie od bramek kosztuje tyle, co tester, trzy review i audyt. Zmiana jednej linii kodu po akceptacji jest więc droga; taniej jest cofnąć zmianę albo zrobić ją jako nowe zadanie po `asf zatwierdz`.
- Po `asf zatwierdz` hook po zapisie przestaje ostrzegać o tym zadaniu: kolejne zadania budują na zatwierdzonym commicie.
- Porównania w obrębie jednego przebiegu (bramki przed review, wersja kodu w master review) nadal używają skrótu `HEAD + status + diff` z ADR 0018. Akceptacja używa drzewa Gita, które nie zmienia się po commicie tej samej treści.
- Zadanie z workflow bez master review (próby) nie ma akceptacji i zachowuje się jak dotąd.
- Serwer MCP liczy drzewo Gita przy odczycie checkpointu zadania zakończonego; zapisuje przy tym obiekty w `.git/objects` projektu (bez zmiany indeksu i plików).
- Profil `angular` ma własną listę wymagań (`src/**/*.spec.ts`), ale krok powrotu jest wspólny.

## Dowody

- `node --test sdk/swiezosc.test.mjs`: reguły bez modelu (kategorie, odcisk na prawdziwym repozytorium Git, ocena, krok powrotu, unieważnienie, powrót akceptacji, zmiana spoza fabryki, drzewo równe drzewu commita, oba hooki).
- `node scripts/doctor.mjs`: punkt 8r „swiezosc akceptacji”.
- Przebiegi MAG-8 (projekt `magazyn-demo`) w `course/episodes/E027-M54/evidence/`: akceptacja na 0.26.2, luka (nagrania A1, A2), ponowne sprawdzenie po `asf upgrade`, unieważnienia i `asf zatwierdz` na 0.27.0.
- Próba hooków MAG-80 (workflow `proba-swiezosci`, sesja `fa49d2e6`): wpis `swiezosc-po-zapisie` po `Edit` developera, zdanie o nieaktualnej akceptacji MAG-8 w polu `uwagi` raportu, `asf swiezosc MAG-8` z autorem zapisu.

## Uzupełnienie 0.27.2 (po przebiegu MAG-8 z jednym zerem)

- **Autorem jest ten, kto zapisał treść, a nie ten, kto dotknął pliku.** W 0.27.0 plik był „zapisany przez sesję fabryki”, jeśli po akceptacji istniał w dzienniku audytu jakikolwiek wpis o jego zapisie. Przebieg z 25.12.2026 to obalił: developer z próby MAG-80 edytował `StanMagazynowyService.java`, człowiek cofnął jego zmianę i dopisał zero do progu, a silnik przypisał zero tamtej sesji, otworzył rundę poprawek (0,42 USD) i skończył eskalacją. Od 0.27.2 hook `audyt` zapisuje przy wpisie „plik zapisany” skrót treści po zapisie (niezależny od znaków końca linii), a `ktoZapisal` uznaje sesję za autora tylko wtedy, gdy ten skrót jest równy skrótowi pliku na dysku. Wpis bez skrótu (sprzed 0.27.2), brak wpisu albo inna treść oznaczają zapis poza sesją fabryki, czyli pętla poprawek nie rusza.
- **Koszt błędu zostaje w rachunku.** Runda z tamtego przebiegu jest w checkpoincie MAG-8 jako `koszt_dodatkowy` 0,4166 USD; akceptacja wróciła bez sesji po cofnięciu zera, a `asf zatwierdz` dał commit `97cef2f` z drzewem `46f5471e…` równym drzewu sprawdzonemu.
- **Znaki końca linii.** `git apply` i `git apply -R` mogą zostawić plik o tej samej treści z innymi znakami końca linii; `git status` pokazuje go wtedy jako zmieniony, choć `git diff` jest pusty. Odcisk akceptacji liczy drzewo Gita, więc tego nie widzi, ale bramka `zakres` (ADR 0018) policzyła takie pliki jako zmienione. To ograniczenie bramki zakresu, nie świeżości; do poprawy w bramce.

## Uzupełnienie 0.27.1 (po próbie MAG-80)

- **Próba ma dwa stany.** `workflows/proba-swiezosci.json` z 0.27.0 miała tylko stan `implementacja`; hook `handoff` (ADR 0020) odmawia delegacji do developera bez self-review analityka, więc próba dostała stan `analiza`.
- **„Raz” liczy się w dzienniku sesji.** W próbie hook `swiezosc-przed-koncem` zapisał dwie blokady: między zatrzymaniami zaczęła się nowa tura (powiadomienie o subagencie pracującym w tle), więc `stop_hook_active` wróciło do `false`, a raport oddany narzędziem `StructuredOutput` nie jest „ostatnią odpowiedzią” sesji. Od 0.27.1 hook przepuszcza sesję, którą już zawrócił dla tych samych zadań (`decyzja: allow`, `powod` w dzienniku); kolejne unieważnione zadanie blokuje od nowa. Test bez modelu w `sdk/swiezosc.test.mjs`.
