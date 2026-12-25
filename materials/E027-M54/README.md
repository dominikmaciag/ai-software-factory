# E027 · Review Freshness

Level 2 · Professional · moduł M54 · kod: `orchestrator/` @ tag `E027` (wydania `v0.27.0`–`v0.27.2`), `projects/magazyn-demo` @ tag `E027` (commit `97cef2f` z filmu)

Odcinek w standardzie „Real Developer Experience”: część praktyczna to nagrania prawdziwego terminala (Windows Terminal, PowerShell) i VS Code. Jedyna animacja tłumaczy pojęcie: trójkąt o wierzchołkach kod, wymagania i reguły oraz jego obrys zapisany w chwili akceptacji.

## O czym jest odcinek

Do wydania 0.26 słowo `GOTOWE` było flagą przy zadaniu. Silnik zapisywał je raz, po master review, i potem tylko odczytywał. Film zaczyna się od próby: po akceptacji zadania MAG-8 dopisuję jedno zero do stałej progu, `asf resume MAG-8` odpowiada „nic do zrobienia”, a `git commit` przechodzi. Commit ma opis zaakceptowanego zadania i kod, na którym dwa z piętnastu testów nie przechodzą.

Od 0.27 akceptacja jest wpisem z odciskiem. Fabryka nie pamięta, że zadanie jest gotowe. Przy każdym pytaniu liczy odcisk z dysku i porównuje go z zapisanym.

Pięć pojęć z filmu:

| Pojęcie | Co to jest | Gdzie to widać |
|---|---|---|
| odcisk akceptacji | trzy wartości policzone z dysku (`kod`, `wymagania`, `reguly`) i pełny skrót drzewa Gita | `akceptacje[].odcisk` w zapisie zadania, `asf swiezosc <zadanie>` |
| świeża / nieaktualna | wynik porównania odcisku z dysku z zapisanymi akceptacjami; liczony przy każdym pytaniu, nigdzie nie zapisany jako flaga | `asf swiezosc`, linia `swiezosc` w `asf status` |
| unieważnienie | wpis o tym, co się zmieniło, które pliki, kto je zapisał i do którego kroku wraca zadanie | `uniewaznienia[]` w zapisie zadania |
| krok powrotu | zmiana wymagań cofa do analizy, zmiana kodu albo reguł do bramek | `swiezosc/reguly.json`, pole `powrot` |
| commit przez fabrykę | `asf zatwierdz` robi commit tylko dla zaakceptowanej wersji i sprawdza, że drzewo commita jest równe drzewu sprawdzonemu | `zatwierdzenie` w zapisie zadania |

Nazwy są nasze (ADR 0027). Z dokumentacji pochodzą: hook `PostToolUse` z polem `additionalContext`, hook `Stop` z `decision: "block"` i polem `stop_hook_active`, zdanie o tym, że hook z dopasowaniem `Edit|Write` nie widzi zmian z Bash, oraz `git write-tree` z osobnym indeksem. Źródła są w `docs-check.md`.

## Jak to działa

1. Po master review silnik liczy odcisk funkcją `odcisk` (`sdk/swiezosc.mjs`, 13 linii) i zapisuje go w `akceptacje[]` razem z kopią zapisu zadania.
2. Najpierw prosi Gita o skrót drzewa: `git add -A` i `git write-tree` z osobnym plikiem indeksu, więc indeks projektu zostaje nietknięty. Git liczy jeden skrót z treści wszystkich plików, także niezacommitowanych.
3. Potem dzieli pliki według `swiezosc/reguly.json`. W profilu `java-spring`: `src/test/**` i `docs/**` to wymagania, `.claude/**` i `CLAUDE.md` to reguły, `README.md` jest nieistotny, a wszystko, czego lista nie wymienia, to kod.
4. Do wartości `wymagania` dochodzi treść zadania i kryteria z analizy. Do wartości `reguly` dochodzi wersja fabryki przypięta w projekcie i skrót konfiguracji wydania.
5. `asf resume`, `asf status`, `asf swiezosc`, `asf zatwierdz` i narzędzie MCP `checkpoint_workflow` liczą odcisk od nowa. Zgodny z akceptacją: nic do zrobienia. Inna wartość `wymagania`: zadanie wraca do analizy i czeka na nową zgodę człowieka. Inna wartość `kod` albo `reguly`: wraca do bramek i powtarza tester, dowody, niezależne review i master review.
6. Gdy na dysku znów leży wersja z którejś akceptacji, `asf resume` przywraca stan zadania z kopii, bez żadnej sesji modelu. Koszt sprawdzeń zrobionych w międzyczasie zostaje w rachunku.
7. Gdy sprawdzenie nie przechodzi na zmianie zapisanej poza sesją fabryki, pętla poprawek z E026 nie rusza. Człowiek cofa zmianę albo świadomie oddaje ją pętli (`--odblokuj`).
8. Po pięciu unieważnieniach jednego zadania silnik nie zaczyna kolejnego sprawdzania i oddaje zadanie człowiekowi.

## Polecenia

Wszystkie z katalogu `orchestrator/`.

| Polecenie | Co robi | Koszt |
|---|---|---|
| `node --test sdk/swiezosc.test.mjs` | dwadzieścia dwa testy reguł, bez modelu | 0 |
| `node scripts/asf.mjs swiezosc <zadanie>` | tabela: wartości z akceptacji i z dysku, zmienione pliki, kto je zapisał | 0 |
| `node scripts/asf.mjs resume <zadanie>` | liczy odcisk; przy zmianie wraca do właściwego kroku, przy zgodności nic nie uruchamia | u nas 0,77 USD za powtórkę od bramek |
| `node scripts/asf.mjs zatwierdz <zadanie>` | commit zaakceptowanej wersji; odmawia, gdy na dysku leży inna | 0 |
| `node scripts/asf.mjs resume <zadanie> --wymaganie "<treść>"` | nowa treść zadania jako nowa rewizja wymagań; powrót do analizy | zależy od przebiegu |
| `node scripts/asf.mjs resume <zadanie> --odblokuj` | oddaje pętli poprawek zmianę zapisaną poza fabryką | jak runda |
| `node scripts/asf.mjs status <projekt>` | linia `swiezosc` przy zadaniu | 0 |

Polecenia bez modelu wymagają tylko Node i Gita. Polecenie `resume` po zmianie wymaga zalogowanego Claude Code, JDK i `npm install` w `orchestrator/sdk`.

## Gdzie to jest w kodzie

| Plik | Co robi |
|---|---|
| `sdk/swiezosc.mjs` | funkcje `odcisk`, `ocen`, `krokPowrotu`, `ktoZapisal`; bez modelu |
| `swiezosc/reguly.json` | kategorie plików per profil, krok powrotu, limit unieważnień |
| `sdk/swiezosc.test.mjs` | dwadzieścia dwa testy reguł |
| `sdk/workflow.mjs` | zapis akceptacji, unieważnienie, powrót akceptacji, zatrzymanie na cudzej zmianie |
| `scripts/asf.mjs` | polecenia `swiezosc` i `zatwierdz`, linia w `status` |
| `.claude/hooks/swiezosc-po-zapisie.mjs`, `swiezosc-przed-koncem.mjs` | sygnał w sesji agenta |
| `.claude/hooks/audyt.mjs` | od 0.27.2 zapisuje skrót treści po zapisie pliku |
| `workflows/proba-swiezosci.json` | krótki workflow próby hooków (zadanie MAG-80) |
| `scripts/doctor.mjs` | punkt 8r „swiezosc akceptacji” |
| `docs/decisions/0027-swiezosc-akceptacji.md` | decyzje, odrzucone warianty, dwa uzupełnienia |

## Co wyszło

Wszystkie kwoty to szacunki liczone po stronie klienta, z jednego przebiegu. Zadanie: MAG-8 w `magazyn-demo` (lista towarów do zamówienia; wymaganie zapisane jako testy od człowieka, commit `77e9e8a`). Odcisk akceptacji: kod `07a26f8f403c97de`, wymagania `b665277d039e5d77`, reguły `83750da762aee009`, drzewo `46f5471e…`.

| Próba | Co zmieniłem | Wynik | Koszt | Dowód |
|---|---|---|---|---|
| przed odcinkiem (0.26.2) | jedno zero w progu, po akceptacji | „nic do zrobienia”, commit przeszedł; testy 2 z 15 czerwone | 0 | `demo/checkpoint-MAG-8.przed-odcinkiem.json` (rachunek zadania 1,35 USD) |
| linia `reguly` | `asf upgrade` do 0.27.0 | akceptacja bez odcisku jest nieaktualna; powtórka od bramek, 4 minuty 29 sekund, nowa akceptacja z odciskiem | 0,77 USD | `demo/checkpoint-MAG-8.po-ponownym-sprawdzeniu.json` (2,12 USD) |
| plik nieistotny | zdanie w `README.md` | drzewo inne, trzy wartości te same: `SWIEZA` | 0 | film |
| linia `wymagania` | jedno oczekiwanie w teście | `NIEAKTUALNA`, powrót do analizy; po cofnięciu łatki `SWIEZA` | 0 | film |
| zapis agenta | developer w zadaniu próbnym MAG-80 edytuje plik MAG-8 | hook dopisuje wpis do dziennika i ostrzega sesję; `asf swiezosc` pokazuje „zapisala sesja fa49d2e6 (developer)” | 0,36 USD | `demo/checkpoint-MAG-80.proba-hookow.json`, `demo/audyt-swiezosc-po-zapisie.jsonl` |
| linia `kod`, nagranie z błędem (0.27.1) | to samo zero | zmiana wykryta, ale przypisana sesji z poprzedniej próby; runda poprawek, eskalacja; `asf zatwierdz` odmawia | 0,42 USD | `demo/eskalacja-po-bledzie.md`, `uniewaznienia[1]` |
| powrót akceptacji | cofnięcie zera | `GOTOWE` bez sesji; `asf zatwierdz` robi commit `97cef2f`, drzewo commita równe drzewu sprawdzonemu | 0 | `zatwierdzenie` w `demo/checkpoint-MAG-8.koniec.json` |
| linia `kod` po poprawce (0.27.2) | to samo zero | „zapis poza sesja fabryki”; odmowa commita; bramka testów czerwona, fabryka staje i nie otwiera rundy; po cofnięciu `GOTOWE` bez sesji | 0 | `uniewaznienia[2]` |

Całe zadanie: 2,54 USD (`koszt_suma` 2,5365), w tym 0,42 USD rundy wywołanej błędem (`koszt_dodatkowy`). Testy reguł 22 z 22 w 18 sekund, doctor PASS 105 · WARN 0 · FAIL 0 (`demo/doctor-po-wydaniu.txt`).

## Błąd znaleziony przy nagrywaniu

W 0.27.0 plik był „zapisany przez sesję fabryki”, jeśli po akceptacji istniał w dzienniku audytu jakikolwiek wpis o jego zapisie. W próbie hooków developer z zadania MAG-80 edytował `StanMagazynowyService.java`. Potem cofnąłem jego zmianę i dopisałem zero ręcznie. Silnik przypisał zero tamtej sesji, uznał zmianę za swoją, otworzył rundę poprawek i skończył eskalacją (0,42 USD).

Poprawka (0.27.2): hook `audyt` zapisuje przy wpisie „plik zapisany” skrót treści po zapisie, a `ktoZapisal` uznaje sesję za autora tylko wtedy, gdy ten skrót jest równy skrótowi pliku na dysku. Wpis bez skrótu, brak wpisu albo inna treść oznaczają zapis poza sesją fabryki. Film pokazuje oba przebiegi: z błędem (z etykietą „nagranie sprzed poprawki”) i po poprawce.

Odmowa `asf zatwierdz` była poprawna w obu przebiegach, bo zależy tylko od odcisku, a nie od tego, kto zapisał plik.

## Czego ten odcinek nie pokazuje

- Hook po zapisie jest sygnałem, nie zabezpieczeniem. Widzi tylko zapisy narzędziami `Edit`, `Write` i `MultiEdit` w sesji Claude Code. Zmian z Bash, z edytora i z innych procesów nie widzi. Wykrywa je dopiero liczenie odcisku przy pytaniu.
- `asf zatwierdz` nie blokuje zwykłego `git commit`. Kto zrobi commit z ręki, obejdzie sprawdzenie. Ochrona gałęzi na serwerze (reguła GitLaba o usuwaniu akceptacji po nowych commitach) to osobna warstwa i przyjdzie razem z GitLabem.
- Powtórka od bramek powtarza wszystko: tester, dowody, trzy sesje review i master review. Zmiana jednej linii po akceptacji kosztuje więc tyle, co pół zadania (u nas 0,77 USD). Taniej jest cofnąć zmianę albo zrobić ją jako nowe zadanie po `asf zatwierdz`.
- Nie pokazujemy powrotu do analizy z modelem (po zmianie testu cofnąłem łatkę), limitu pięciu unieważnień ani polecenia `--wymaganie`. Te ścieżki mają testy reguł, ale nie mają przebiegu z modelem.
- Lista plików nieistotnych ma jeden wpis (`README.md`). Projekt nie może dopisać własnych wyjątków.
- To jeden przebieg jednego zadania. Nie mówi, jak często akceptacje tracą ważność w zwykłej pracy.

## Dla dociekliwych

- **Dlaczego trzy wartości, a nie jeden skrót drzewa.** Przy jednym skrócie zmiana `README.md` unieważniałaby akceptację tak samo jak zmiana kodu, a zmiana testu wymagania wracałaby tylko do bramek. Trzy wartości mówią, co się zmieniło, i z tego wynika krok powrotu.
- **Dlaczego nie flaga ustawiana przez hook.** Hook nie widzi zmian z Bash ani z edytora, więc flaga byłaby prawdziwa tylko czasem.
- **Dlaczego nie czas modyfikacji plików.** Zmienia się przy `git checkout` i kopiowaniu. Skrót treści nie zależy od zegara.
- **Podniesienie wersji fabryki unieważnia akceptacje.** Wersja wchodzi do wartości `reguly`. Dlatego `magazyn-demo` zostaje w tym odcinku przypięte do 0.27.0, choć orkiestrator jest na 0.27.2: podniesienie projektu unieważniłoby akceptację, którą film właśnie zatwierdził commitem.
- **Hook `Stop` zawracał dwa razy.** W próbie MAG-80 między zatrzymaniami zaczęła się nowa tura (powiadomienie o subagencie w tle), więc pole `stop_hook_active` wróciło do `false`. Od 0.27.1 hook sam pamięta w dzienniku sesji, że już raz zawrócił dla tych samych zadań.
- **Znaki końca linii.** `git apply` i `git apply -R` mogą zostawić plik o tej samej treści z innymi znakami końca linii. Odcisk tego nie widzi (liczy drzewo Gita), ale bramka `zakres` policzyła takie pliki jako zmienione. To ograniczenie bramki, nienaprawione w tym odcinku; po takich łatkach pomaga `git checkout -- <plik>`.
- **Trzy wydania.** 0.27.0 wprowadza świeżość akceptacji. 0.27.1 poprawia próbę hooków i hook `Stop`. 0.27.2 naprawia przypisanie autora zapisu.
- **Skąd zdanie o GitLabie.** Ustawienie „Remove all approvals when commits are added to the source branch” (GitLab Docs, merge request approval settings). GitHub ma odpowiednik: „Dismiss stale pull request approvals when new commits are pushed”. Obie reguły działają na gałęzi w serwisie, a nie w katalogu roboczym.

## Pliki w tym folderze

- `exercise.md`: ćwiczenie bez modelu (odcisk w dowolnym repozytorium, testy reguł, odczyt historii zadania).
- `docs-check.md`: źródła w dokumentacji dla każdego zdania o narzędziu.
- `demo/`: dowody z filmu (cztery kopie zapisu zadania MAG-8 i MAG-80, raport eskalacji z przebiegu z błędem, wpis hooka w dzienniku audytu, doctor, wynik ćwiczenia w czystym repozytorium).
