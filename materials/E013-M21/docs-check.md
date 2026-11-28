# Docs-check E013 — Project Bootstrapper (inicjalizacja projektu)

Data sprawdzenia: 28.11.2026. Bootstrap, szablon projektu i próba startowa to **nasza konwencja** (nazwy z kursu). Z dokumentacji Claude Code pochodzą mechanizmy, na których je opieramy. Źródła: [M] `code.claude.com/docs/en/memory`, [C] `code.claude.com/docs/en/commands`, [S] `code.claude.com/docs/en/settings-reference`, [P] `code.claude.com/docs/en/plugins/org`, oraz twierdzenia sprawdzone w E011 i E012.

## Plik opisu projektu (CLAUDE.md)

| # | Twierdzenie | Źródło |
|---|---|---|
| 1 | CLAUDE.md w repozytorium to instrukcje ładowane na starcie każdej sesji w tym projekcie; powinien zawierać to, co agent ma wiedzieć zawsze: polecenia budowania i testów, standardy, konwencje. | [M] |
| 2 | Zalecany rozmiar: do około 200 linii; dłuższe pliki zużywają kontekst i gorzej się ich słucha. | [M] |
| 3 | `/init` analizuje kod i tworzy startowy CLAUDE.md; jeśli plik już istnieje, proponuje zmiany zamiast go nadpisywać. | [M], [C] |
| 4 | Import `@ścieżka` w CLAUDE.md dołącza inny plik (ścieżka względem pliku importującego, do czterech poziomów); import nie zmniejsza kosztu kontekstu. | [M] |
| 5 | Reguły w `.claude/rules/` mogą mieć pole `paths` i ładować się tylko przy pasujących plikach; reguła bez `paths` ładuje się na starcie jak CLAUDE.md. | [M], E002 |

## Pluginy w nowym projekcie

| # | Twierdzenie | Źródło |
|---|---|---|
| 6 | `claude plugin install <plugin>@<katalog> --scope project` zapisuje `enabledPlugins` w `.claude/settings.json` projektu. | E011 #18 |
| 7 | Samo `enabledPlugins` w ustawieniach projektu nie instaluje pluginu u innych osób: każdy uruchamia instalację u siebie. | [P] |
| 8 | `extraKnownMarketplaces` w `.claude/settings.json` repozytorium działa dopiero po zaakceptowaniu okna zaufania do folderu; w niezaufanym folderze jest pomijane, także w `-p`. | [S] |

## Mechanizmy z poprzednich odcinków, na których stoi E013

| # | Twierdzenie | Źródło |
|---|---|---|
| 9 | Rejestr projektów, routing i kontrola unikalności kluczy to konwencja orkiestratora (ADR 0011). | E012 |
| 10 | Role, skille i hooki przychodzą do projektu w pluginach `asf-core` i pluginie profilu; w projekcie nie ma ich kopii. | E011, ADR 0010 |

## Czego dokumentacja nie mówi (rozstrzygnie demo)

- Czy sesja w świeżo utworzonym katalogu, uruchomiona w trybie `-p`, wymaga wcześniejszego zaakceptowania okna zaufania, żeby pluginy z zakresu projektu zadziałały. W E011 magazyn dostał pluginy bez dodatkowego kroku, ale nie był nowym katalogiem. **Do sprawdzenia przebiegiem.**
- Bootstrap, szablony profili i próba startowa nie są mechanizmem Claude Code.

## Różnica, którą trzeba powiedzieć uczciwie

`/init` pisze CLAUDE.md modelem, na podstawie kodu: za każdym razem może wyjść trochę inaczej. Nasz bootstrap wkleja szablon profilu: wynik jest zawsze taki sam i da się go sprawdzić. To dwa różne narzędzia do dwóch celów; w filmie pada o tym najwyżej jedno zdanie, reszta w materiałach.

## Wynik sprawdzenia w demo (28.11.2026, Claude Code 2.1.332)

- Sesja `-p` w świeżo utworzonym katalogu `zamowienia-demo` załadowała pluginy z zakresu projektu bez dodatkowego kroku: linia `init` strumienia pokazuje `asf-core@asf-0-11-1` i `asf-profil-java@asf-0-11-1`, role i skille z paczki (`evidence/zam1-podsumowanie.txt`). Katalog pluginów był już zarejestrowany u użytkownika przez `install.mjs`.
- Nie rozstrzygnięto: czy zadziałałoby to tak samo na komputerze, na którym katalog nadrzędny nigdy nie był używany z Claude Code (okno zaufania do folderu). Do sprawdzenia przy pracy na drugim komputerze.
