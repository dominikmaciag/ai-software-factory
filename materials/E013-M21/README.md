# E013 · Project Bootstrapper

Level 1 · Foundation · moduł M21 · kod: `orchestrator/` @ tag `E013` (wydania `v0.11.0`, `v0.11.1`), `projects/zamowienia-demo` @ tag `E013`

## Pytanie odcinka

**Jak podłączyć nowe repozytorium do fabryki, niczego nie kopiując z innych projektów?** Zespół dostaje nowe repozytorium i chce, żeby agenci zaczęli w nim pracować. Ręcznie to pięć kroków: sprawdzić, czy nazwa i klucz zgłoszeń są wolne, opisać projekt dla agenta, wpisać go do rejestru, zainstalować zespół i sprawdzić, czy wszystko działa. Wystarczy pominąć jeden, a projekt „niby działa”.

**Bootstrap** to jedno polecenie, które podłącza nowe repozytorium do fabryki i od razu sprawdza, czy podłączenie działa. Tak jak Spring Initializr tworzy szkielet aplikacji, bootstrap tworzy podłączenie projektu do fabryki.

## Pojęcia z odcinka

| Pojęcie | Co to znaczy | Źródło |
|---|---|---|
| bootstrap | jedno polecenie, pięć kroków w stałej kolejności | nazwa z kursu, ADR 0012 |
| szablon projektu | gotowy plik `CLAUDE.md` dla profilu: jak budować, jak testować, jakie są zasady | nazwa z kursu; sam `CLAUDE.md` z [dokumentacji](https://code.claude.com/docs/en/memory) |
| rejestracja | wpis w `registry/projects.yaml`: katalog, profil, klucz zgłoszeń, ścieżka repozytorium, wersja | nazwa z kursu (E012) |
| próba startowa | ostatni krok: rejestr, routing, start zespołu, testy projektu, brak kopii ról | nazwa z kursu |

## Pięć kroków

```powershell
node scripts/bootstrap.mjs ../projects/zamowienia-demo --profil java-spring --jira ZAM --gitlab asf/zamowienia-demo
```

| # | Krok | Co robi | Co zmienia |
|---|---|---|---|
| 1 | walidacja | katalog jest własnym repozytorium Git; nazwa, klucz i ścieżka nie powtarzają się w rejestrze; profil ma szablon i paczkę; bieżąca wersja ma tag | nic; błąd = odmowa z kodem 2 |
| 2 | szablon | dodaje `CLAUDE.md` z `templates/<profil>/` | jeden plik w projekcie (istniejącego nie nadpisuje) |
| 3 | rejestracja | dopisuje projekt do rejestru | sześć linii w `registry/projects.yaml` |
| 4 | instalacja | paczki `asf-core` i paczka profilu w bieżącej wersji (`install.mjs` z E011) | `enabledPlugins` w `.claude/settings.json` projektu |
| 5 | próba startowa | rejestr bez duplikatów, routing `KLUCZ-1`, `launch.mjs --check`, testy projektu, brak kopii ról | raport `../runtime/<projekt>/bootstrap.json` |

`--check` pokazuje plan bez żadnej zmiany. `--bez-testow` pomija uruchomienie testów w próbie startowej. Ponowne uruchomienie tego samego polecenia jest bezpieczne: wykonane kroki nie powtarzają zmian.

## Czego bootstrap nie robi

- Nie kopiuje do projektu ról, skilli ani hooków: przychodzą z paczek (E011). Doctor ostrzega, gdy w zarejestrowanym projekcie leżą pliki o tych samych nazwach co w orkiestratorze; własne hooki projektu są w porządku.
- Nie tworzy aplikacji: szkielet projektu (na przykład ze Spring Initializr) przychodzi od zespołu.
- Nie commituje: zmiany w projekcie i w rejestrze zatwierdza człowiek.

## Demo z odcinka (prawdziwe przebiegi)

| Krok | Co się stało | Dowody |
|---|---|---|
| odmowa: zajęty klucz | `--jira MAG`: „jira "MAG" mają 2 projekty: magazyn-demo, zamowienia-demo”; kod 2; `git status` w orkiestratorze i w projekcie: 0 zmian | `demo/bootstrap-odmowa.txt` |
| odmowa: katalog w innym projekcie | `../projects/sklep-demo/src`: dwa powody odmowy, 0 zmian | `demo/bootstrap-odmowa.txt` |
| plan bez zmian | `--check` wypisuje pięć kroków | `demo/bootstrap-check.txt` |
| pierwsze uruchomienie (0.11.0) | kroki 1–4 PASS, próba startowa FAIL: testy projektu nie wystartowały. Przyczyna w naszym skrypcie: `mvnw.cmd` wołany bez ścieżki, a Windows z ustawieniem `NoDefaultCurrentDirectoryInExePath` nie szuka poleceń w bieżącym katalogu | `demo/bootstrap-zamowienia-0.11.0-nieudany.txt` |
| drugie uruchomienie (0.11.1) | to samo polecenie: szablon i rejestracja bez powtórki, instalacja podniosła paczki do 0.11.1, próba startowa PASS (3 testy, routing `ZAM-1` → `zamowienia-demo`, 0 kopii) | `demo/bootstrap-zamowienia.txt`, `demo/bootstrap-raport.json`, `demo/bootstrap-zmiany.txt` |
| pierwsze zadanie `ZAM-1` | `launch.mjs --zadanie ZAM-1`: analityk → developer po zgodzie → tester → reviewer; rabat 5% od 1000 w `ZamowienieService`; testy 5/5; 0 odmów hooków; 51 s + 153 s; 2,12 USD | `demo/zam1-*` |

Uwagi z przebiegu `ZAM-1`: narzędzie `dziennik_audytu` zwróciło „brak poprzedniej sesji” (to była pierwsza sesja w projekcie), a jedno złożone polecenie `git` dostało odmowę zgody. Reviewer zostawił trzy pytania do decyzji człowieka (skala wyniku poniżej progu, próg przy 999.995, brakujące testy): są w `demo/zam1-podsumowanie.txt`.

## Jak powtórzyć

```powershell
cd orchestrator
node scripts/doctor.mjs
node scripts/bootstrap.mjs <katalog> --profil java-spring --jira <KLUCZ> --gitlab <grupa/repo> --check
node scripts/bootstrap.mjs <katalog> --profil java-spring --jira <KLUCZ> --gitlab <grupa/repo>
node scripts/launch.mjs --zadanie <KLUCZ>-1 --check
```

## Mapa kursu

| Odcinek | Co |
|---|---|
| E013 (ten) | projekt podłączony: opis, wpis w rejestrze, zespół z paczki |
| E014 | co agent wie o projekcie, gdy zaczyna zadanie: reguły, kod, dokumentacja |
| E015 | dziedziczenie ustawień: co wspólne, a co projekt ustawia sam |

## Dla dociekliwych

- **Szablon a `/init`:** komenda `/init` z Claude Code analizuje kod i pisze `CLAUDE.md` modelem, więc wynik za każdym razem może być trochę inny. Szablon profilu jest stały i sprawdzalny. Dobrym połączeniem jest szablon na start i `/init` do późniejszego doprecyzowania opisu.
- **Okno zaufania do folderu:** w świeżym katalogu sesja `-p` załadowała paczki bez dodatkowego kroku (Claude Code 2.1.332). Nie sprawdzono tego na komputerze, na którym folder nadrzędny nigdy nie był używany z Claude Code. Dokumentacja mówi, że `extraKnownMarketplaces` z ustawień repozytorium działa dopiero po zaakceptowaniu zaufania.
- **Paczki u innych osób:** wpis `enabledPlugins` w repozytorium nie instaluje paczek na cudzym komputerze; każda osoba uruchamia instalację u siebie (`install.mjs`).
- **Wersje:** nowy projekt jest przypięty do 0.11.1, a sklep i magazyn zostają na 0.10.0. Każdy projekt przechodzi na nową wersję wtedy, gdy ktoś świadomie ją zainstaluje (E004, E011).
- Wszystkie twierdzenia o `CLAUDE.md` i pluginach: `docs-check.md`.

## Pułapki z odcinka

- Polecenie, które „robi wszystko”, bez kroku sprawdzającego na końcu daje projekt, który tylko wygląda na podłączony. U nas próba startowa zatrzymała pierwsze uruchomienie.
- Walidacja musi być przed pierwszą zmianą. Jeśli odmowa przychodzi w połowie, zostaje pół projektu do posprzątania.
- Na Windows nie zakładaj, że polecenie z bieżącego katalogu zostanie znalezione: wołaj `mvnw.cmd` pełną ścieżką.
- Kontrola „kopii ról” nie może uznawać każdego katalogu `.claude/hooks` za kopię: projekt może mieć własne hooki. Porównujemy nazwy plików z orkiestratorem.

## Ponowny przebieg 24.12.2026 (wersja 2 filmu, nagranie prawdziwego ekranu)

W wersji 2 scena „pierwsze zadanie” to nagranie prawdziwego terminala: `launch.mjs --zadanie ZAM-1`, sesja do bramki człowieka, zgoda, wznowienie, dziennik audytu i `git diff --stat`, na stanie z tagu `E013` z czerwonymi testami ZAM-1. Wynik jest ten sam: launcher sam znajduje zamowienia-demo, testy 5/5, zmieniony jeden plik, odmów hooków 0.

Co się różni, jeśli powtarzasz demo u siebie:

- Model pracował 77 s do bramki i 174 s po zgodzie (w dniu odcinka razem 3:24). Z filmu wypadły więc słowa o czasie pracy.
- Dziennik audytu pisze „zapisane pliki: 3”: to trzy zapisy tego samego pliku `ZamowienieService.java` (13 dodanych linii).
- Główny agent zostawił człowiekowi pytania o regułę zaokrąglenia i brakujące testy. To dobry materiał na następne zgłoszenie.
- Koszt sesji: 0,47 USD do bramki i 1,67 USD po zgodzie.
