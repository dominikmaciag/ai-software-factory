# E030 · Projekt praktyczny I

Level 2 · Professional · moduł M18 · kod: `orchestrator/` @ tag `E030` (wydanie `v0.30.0` i cztery commity po tagu), `projects/zwroty-backend` @ `214e62d`, `projects/zwroty-frontend` @ `e6289f2`

Odcinek zamyka poziom 2. Jest w standardzie „Real Developer Experience”: część praktyczna to nagrania prawdziwego terminala (Windows Terminal, PowerShell), VS Code i przeglądarki z działającą aplikacją. Jedyna animacja tłumaczy pojęcie: suwak z dwiema taśmami. Lewa taśma to backend, prawa to frontend, ząbki to pola kontraktu, suwadło to kontrole fabryki.

## O czym jest odcinek

Jedno wymaganie biznesowe („pracownik obsługi wpisuje numer zamówienia i widzi wszystkie zwroty tego zamówienia oraz ich sumę”) przechodzi przez dwa repozytoria: API w Spring Boot i ekran w Angularze. Człowiek pisze wymaganie, kontrakt i testy, daje zgodę na plan i odbiera wynik. Kod pisze fabryka. Film pokazuje cały przebieg, razem z miejscami, w których fabryka się zatrzymała, i z błędem, który miała ona sama.

Pięć pojęć z filmu:

| Pojęcie | Co to jest | Gdzie to widać |
|---|---|---|
| pionowy przekrój | jedna funkcja zbudowana naraz we wszystkich warstwach, od ekranu do bazy | zadania `ZWROTYB-30` i `ZWROTYF-30` jednego wymagania `ZWROT-30` |
| kontrakt | dokument, który leży w każdym repozytorium wymagania i ma w nich tę samą treść | `docs/api.md` w obu projektach |
| odbiór wymagania | sześć warunków liczonych przez program z zapisów zadań, rejestru dowodów, wyniku spójności i Gita | `asf odbior <trasa>`, kod wyjścia 0 albo 6 |
| raport odbioru | jeden plik dla człowieka: warunki, zadania z kosztem i liczbą decyzji, kryteria z testami, przebieg przykładu | `demo/przebieg/zwroty/odbior/zwroty-historia/raport.md` |
| bramka poziomu 2 | pięć warunków z planu kursu liczonych z plików | `asf status`, `asf odbior --bramka` |

Nazwy są nasze (ADR 0030). Dokumentacja Claude Code nie zna „odbioru”, „trasy” ani „bramki poziomu”. Żaden mechanizm Claude Code nie łączy sesji z dwóch repozytoriów w jedno wymaganie. Z dokumentacji pochodzą: sesja uruchamiana przez program i jej kod wyjścia, raport według schematu JSON, subagenci z własnymi narzędziami, uprawnienia i poziom wysiłku modelu. Źródła są w `docs-check.md`.

## Przebieg w liczbach

Wszystkie kwoty to szacunki liczone po stronie klienta. Claude Code 2.1.332, Node 20.12.2, orkiestrator 0.30.0.

| | zwroty-backend · ZWROTYB-30 | zwroty-frontend · ZWROTYF-30 |
|---|---|---|
| Wynik | GOTOWE, 12 z 12 | GOTOWE, 12 z 12 |
| Koszt | 2,52 USD | 8,46 USD |
| Przebieg | jeden, bez rund poprawek | 2 rundy pętli, 2 eskalacje, wymaganie w rewizji 2, 1 unieważnienie |
| Testy | 31 / 0 / 0 (rekord D-0004) | 18 / 0 / 0 (rekord D-0022) |
| Master review | ZATWIERDZONE, wysiłek xhigh zmierzony | ZATWIERDZONE po trzecim audycie |
| Decyzje człowieka | zgoda 1, sprawy 11 | zgoda 1, sprawy 25, inne 7 |
| Commit | `214e62d`, 4 pliki, 46 linii dodanych | `e6289f2`, 6 plików zadania; testy człowieka w `ffb17fc` |

Razem 10,98 USD i 45 decyzji człowieka. Spójność: werdykt `OK`, 0,39 USD, odpowiedź API i odczyt z ekranu identyczne dla przykładu `ZAM-17` (dwa zwroty, suma 169,99). Odbiór: `ODEBRANE`, 6 z 6. Bramka poziomu 2: `PASS`, pięć warunków. Doctor na końcu: `PASS 111 · WARN 1 · FAIL 0`. Testy reguł fabryki: 159 z 159.

Co się działo we frontendzie, po kolei:

1. Analiza (12 kryteriów, 14 założeń), zgoda człowieka, kod, bramki, testy, dowody.
2. Review: jeden recenzent zgłosił, że numer zamówienia ze znakiem `+` nie dociera do API w niezmienionej postaci. W profilu `angular` fabryka nie sprawdza uwag testem, więc zatrzymała zadanie (kod wyjścia 4). Człowiek przyjął uwagę.
3. Developer poprawił kod. Master review odesłał zmianę: kryterium 12 (wygląd pola i przycisku) nie miało testu, poprawka też nie. Testy wymagań pisze człowiek, więc pętla eskalowała (kod 5).
4. Człowiek dopisał dwa testy. Druga eskalacja: bramka zakresu policzyła 7 zmienionych plików przy 6 dozwolonych, bo niezatwierdzony plik testów leżał w drzewie. Człowiek zatwierdził testy własnym commitem.
5. Master review zatwierdził zmianę, ale definicja ukończenia odmówiła (10 z 12): kryterium ocenione z czytania kodu to brak w wymaganiu. Człowiek podał nową treść wymagania, fabryka zapisała rewizję 2, unieważniła sprawdzenia i wróciła do analizy.
6. Tester dwa razy oddał poprawny raport i dwa razy został odrzucony. Usterka była w fabryce: walidator dowodów (`guardians/dowody.mjs`, funkcja `normTest`) gubił tytuły testów Karmy z nawiasem. Pierwsza poprawka (`c246a41`) była niepełna i kosztowała kolejne dwie odrzucone próby (0,39 USD). Druga (`504293b`) ma własny test reguły.
7. Po odblokowaniu: 13 kryteriów z 13 z wykonanym testem, master review zatwierdził, człowiek zamknął 9 założeń drugiej analizy, `GOTOWE`.

Rachunek według stanów jest w `demo/rachunek.json`. W obu zadaniach ponad połowa kosztu to dwa czytania kodu: review i master review.

## Polecenia

Wszystkie z katalogu `orchestrator/`.

| Polecenie | Co robi | Koszt |
|---|---|---|
| `node --test sdk/odbior.test.mjs` | 13 testów reguł odbioru i bramki poziomu 2, bez modelu | 0 |
| `node scripts/asf.mjs odbior --check` | trasy z odbiorem są kompletne | 0 |
| `node scripts/asf.mjs odbior <trasa>` | odbiór wymagania; kod wyjścia 0 `ODEBRANE`, 6 `NIEODEBRANE` | 0 |
| `node scripts/asf.mjs odbior --bramka` | bramka poziomu 2 | 0 |
| `node scripts/asf.mjs run --workflow <zadanie> "<treść>"` | zadanie przez wszystkie stany | u nas 2,52 i 8,46 USD |
| `node scripts/asf.mjs resume <zadanie> [--odblokuj --zalatwione P1 --powod "…"]` | wznowienie; zdjęcie pozycji załatwionej przez człowieka poza pętlą | zależy od stanu |
| `node scripts/asf.mjs resume <zadanie> --wymaganie "<treść>"` | nowa rewizja wymagania, powrót do analizy | sesje od analizy |
| `node scripts/asf.mjs blokery <zadanie> --zamknij <id> --powod "…"` | zamknięcie sprawy decyzją człowieka | 0 |
| `node scripts/asf.mjs spojnosc <trasa>` | kontrakty, review znaczenia, prawdziwy przebieg danych | u nas 0,39 USD |
| `node scripts/asf.mjs zatwierdz <zadanie>` | commit zaakceptowanej wersji | 0 |
| `node scripts/asf.mjs modele --rachunek <projekt> <zadanie>` | koszt według stanów i modeli | 0 |

Pierwsze cztery polecenia wymagają tylko Node. Reszta wymaga zalogowanego Claude Code, JDK, zależności frontendu (`npm install` w projekcie), Chrome dla testów Karmy i sondy oraz `npm install` w `orchestrator/sdk`.

## Gdzie to jest w kodzie

| Plik | Co robi |
|---|---|
| `sdk/odbior.mjs` | fakty z plików, czysta funkcja `ocenOdbior`, raport, bramka poziomu 2 |
| `sdk/odbior.test.mjs` | 13 testów reguł |
| `trasy/zwroty-historia/` | wymaganie (`zadania`, `kontrakt`, `testy`), przystanki trasy, sonda otwierająca prawdziwy ekran |
| `sdk/spojnosc.mjs` | wynik spójności zapisuje drzewa Gita obu projektów |
| `sdk/workflow.mjs`, `sdk/zalatwione.test.mjs` | decyzja `--zalatwione` |
| `guardians/dowody.mjs`, `guardians/dowody.test.mjs` | walidator dowodów z poprawką klucza testu (po tagu) |
| `scripts/doctor.mjs` | punkt 8u |
| `docs/decisions/0030-odbior-wymagania.md` | decyzje, konsekwencje i granice |
| `projects/zwroty-backend/docs/api.md`, `projects/zwroty-frontend/docs/api.md` | kontrakt |
| `projects/zwroty-backend/src/test/java/pl/asf/zwroty/HistoriaZwrotowApiTest.java` | testy wymagania w Javie |
| `projects/zwroty-frontend/src/app/zwrot/historia.component.spec.ts` | testy wymagania w Angularze, w tym dwa dopisane w trakcie |

## Czego ten odcinek nie pokazuje

- **To jeden przebieg jednego wymagania.** Koszt, liczba rund i liczba decyzji przy innym wymaganiu rozłożą się inaczej. Sesja modelu nie jest deterministyczna.
- **Przed nagraniem były dwie próby na wydaniu 0.29.1.** Pokazały cztery luki silnika, które naprawia wydanie 0.30.0 (ADR 0030, sekcja „Kontekst”). Logi prób są w `demo/`.
- **Orkiestrator w tagu `E030` to wydanie 0.30.0 i cztery commity bez nowego wydania**: przypięcie projektów w rejestrze, tekst wymagania trasy i dwie poprawki walidatora dowodów. Różnica względem tagu wydania to cztery pliki (`demo/orkiestrator-po-tagu.txt`).
- **Jedno ujęcie nie weszło do filmu**: wznowienie po pierwszej, niepełnej poprawce walidatora, zakończone tym samym odrzuceniem.
- **Walidator dowodów ma jeszcze jedną słabość.** Dla tytułów Karmy klucz testu to ostatnie słowo, więc dwa testy o tytułach kończących się tym samym słowem są dla niego jednym testem. Poprawka jest zaplanowana na 0.31.0.
- **Test plusa w numerze nigdy nie był czerwony.** Człowiek dopisał go po poprawce developera. Działanie poprawki potwierdza ekran z filmu (zamówienie `ZAM+17` ma swój jeden zwrot), a nie przejście testu z czerwonego na zielony.
- **Uwagi review w profilu `angular` nie są sprawdzane testem.** Idą do człowieka. Czystej kopii dla profilu `angular` też nie ma.
- **Raport odbioru w filmie pochodzi sprzed podpisu.** Tabela zadań ma w nim „czeka na zatwierdzenie”. Plik w `demo/` jest policzony po podpisie i wskazuje commity.
- **Nic nie wyszło poza dysk.** Nie ma zgłoszenia w Jirze, merge requestu ani CI. To poziom 3.
- **Okno przeglądarki jest w filmie przycięte.** Na prawej krawędzi okna widać było przycisk programu ochronnego; adres i treść strony są w kadrze.

## Dla dociekliwych

- **Dlaczego odbiór nie uruchamia niczego.** Program, który sam uruchamia brakujące kroki, przestaje być sędzią. Odbiór czyta to, co zostawiły kontrole, i mówi, czego brakuje.
- **Dlaczego warunek `trasa-na-tej-wersji`.** Spójność policzona przed ostatnią poprawką opisuje inny kod. Wynik spójności zapisuje drzewo Gita każdego projektu, a odbiór porównuje je z dyskiem.
- **Dlaczego siódmy plik zatrzymał zadanie.** Bramka zakresu liczy zmienione pliki względem `HEAD`. Niezatwierdzony plik testów człowieka wygląda dla niej jak zmiana spoza analizy. Po commicie człowieka przestaje być zmianą.
- **Dlaczego kryterium bez testu wraca do analizy, a nie do developera.** Test wymagania pisze człowiek. Nowy test zmienia wymaganie, więc wcześniejsze sprawdzenia dotyczą innej umowy.
- **Dlaczego poprawka fabryki nie dostała wydania.** Nowe wydanie wymaga `asf upgrade` obu projektów, a akceptacje sprzed wydania są nieaktualne do pierwszego `asf resume` (ADR 0030, konsekwencje). W środku przebiegu cofnęłoby to zaakceptowany już backend do ponownych sprawdzeń. Poprawki wejdą do wydania 0.31.0.
- **Ile kosztuje kontrola.** Review i master review to 54% kosztu backendu i 50% kosztu frontendu. Master review był najdroższą pojedynczą sesją w obu zadaniach (0,71–0,80 USD).

## Pliki w tym folderze

- `exercise.md`: ćwiczenie bez modelu.
- `docs-check.md`: źródła w dokumentacji Claude Code dla każdego zdania o narzędziu.
- `demo/`: dowody z filmu: `przebieg/` (zapisy obu zadań, rejestry dowodów, protokoły master review, raporty eskalacji, wynik spójności ze zrzutem ekranu sondy, raport odbioru, różnice commitów), `rachunek.json`, wyniki doctora i testów reguł, stan orkiestratora po tagu, logi dwóch prób, wynik ćwiczenia w czystej kopii. Audyt planu względem dokumentacji (bramka poziomu 2) jest w repozytorium kursu autora i nie należy do materiałów odcinka.
