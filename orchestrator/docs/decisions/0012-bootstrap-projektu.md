# ADR 0012: Bootstrap: jedno polecenie, szablon, rejestracja, próba startowa (E013)

Data: 2026-11-28. Status: przyjęta.

## Kontekst

Do wersji 0.10 podłączenie nowego repozytorium do fabryki było serią ręcznych kroków: napisać `CLAUDE.md`, dopisać projekt do rejestru, wymyślić klucz zgłoszeń i ścieżkę repozytorium, uruchomić instalator paczek, sprawdzić, czy zespół startuje. Każdy krok robił się osobno i żaden nie sprawdzał poprzednich. Pominięcie jednego dawało projekt, który „niby działa”: na przykład zadania nie trafiały do niego przez routing albo agent nie wiedział, jak uruchomić testy. Druga pokusa to skopiowanie katalogu `.claude/` z innego projektu razem z rolami i skillami.

## Decyzja

1. **Jedno polecenie.** `scripts/bootstrap.mjs <katalog> --profil … --jira … --gitlab …` wykonuje pięć kroków w stałej kolejności: walidacja, szablon, rejestracja, instalacja, próba startowa.
2. **Walidacja przed pierwszą zmianą.** Katalog musi być własnym repozytorium Git; nazwa, klucz i ścieżka nie mogą się powtarzać w rejestrze (ta sama kontrola co w ADR 0011); profil musi mieć szablon i paczkę; bieżąca wersja musi mieć tag. Błąd oznacza odmowę z kodem 2 i żadnej zmiany na dysku.
3. **Szablon zamiast generowania.** `templates/<profil>/CLAUDE.md` to stały plik z jednym polem do wypełnienia (nazwa projektu). Wynik jest powtarzalny i sprawdzalny. Istniejącego `CLAUDE.md` bootstrap nie nadpisuje. Komenda `/init` z Claude Code pisze ten plik modelem na podstawie kodu: to dobre narzędzie do doprecyzowania opisu później, ale nie do deterministycznego podłączenia.
4. **Bez kopii ról.** Bootstrap nie tworzy w projekcie `.claude/agents`, `.claude/skills` ani `.claude/hooks`. Zespół przychodzi z paczek (ADR 0010); w projekcie zostają dwie linie `enabledPlugins`. Doctor ostrzega, gdy w zarejestrowanym projekcie leżą kopie plików orkiestratora (te same nazwy co w jego `.claude/agents`, `.claude/skills`, `.claude/hooks`); własne hooki projektu są w porządku.
5. **Próba startowa.** Ostatni krok sprawdza cały łańcuch: rejestr bez duplikatów, routing numeru `KLUCZ-1` do nowego projektu, `launch.mjs --check`, testy projektu (profil `java-spring`: Maven Wrapper), brak kopii. Raport z wynikiem każdego kroku trafia do `../runtime/<projekt>/bootstrap.json`.
6. **Ponowne uruchomienie jest bezpieczne.** Kroki już wykonane nie powtarzają zmian: istniejący plik opisu i istniejący wpis w rejestrze zostają.

## Konsekwencje

- Zmiany po bootstrapie leżą w dwóch repozytoriach i nie są commitowane automatycznie: `CLAUDE.md` i `.claude/settings.json` w projekcie, wpis w `registry/projects.yaml` w orkiestratorze. Commit robi człowiek.
- Profil `angular` ma szablon i paczkę, ale próba startowa nie uruchamia jeszcze jego testów (raport mówi to wprost).
- Bootstrap nie tworzy aplikacji: szkielet projektu (na przykład ze Spring Initializr) przychodzi od zespołu.
- Ładowanie reguł i dokumentacji właściwych dla projektu to E014, a dziedziczenie konfiguracji to E015.
