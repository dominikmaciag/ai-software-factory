# ADR 0013: Kontekst projektu: trzy poziomy ładowania i sprawdzana izolacja (E014)

Data: 2026-11-29. Status: przyjęta.

## Kontekst

Agent pracuje dobrze tylko wtedy, gdy wie o projekcie to, co trzeba, i nic ponadto. Dwa typowe błędy: zasady dla konkretnego kawałka kodu nie trafiają do sesji (albo giną w długim pliku opisu), oraz zasady jednego projektu trafiają do sesji innego. Drugi błąd jest łatwy do popełnienia, bo Claude Code ładuje `CLAUDE.md` nie tylko z katalogu projektu, ale z każdego katalogu nad nim (dokumentacja: memory). Plik położony w folderze nad wszystkimi repozytoriami trafia do każdej sesji.

## Decyzja

1. **Trzy poziomy ładowania.**
   - *Zawsze*: krótki `CLAUDE.md` projektu (z szablonu profilu) i reguły bez pola `paths`.
   - *Przy pliku*: reguły w `.claude/rules/` z polem `paths`; wchodzą, gdy agent dotyka pasującego pliku.
   - *Na zadanie*: dokumenty wskazane w sekcji „Dokumentacja” pliku `CLAUDE.md` jako mapa „plik: kiedy czytać”. Treść nie jest importowana; agent czyta dokument, gdy zadanie go dotyczy.
2. **Dziennik załadowanych instrukcji.** Hook `zaladowane-instrukcje` na zdarzeniu `InstructionsLoaded` (paczka `asf-core`) zapisuje do dziennika audytu każdy załadowany plik instrukcji: ścieżkę, zakres, powód i to, czy plik należy do projektu sesji. Zdarzenie nie pozwala niczego zablokować, więc hook tylko obserwuje.
3. **Izolacja jest sprawdzana przed startem.** Wspólny moduł `.claude/hooks/izolacja.mjs` szuka plików instrukcji w katalogach nad projektem. Doctor zgłasza je jako błąd, a próba startowa bootstrapu nie przechodzi. Katalog domowy użytkownika (`~/.claude`) jest wyjątkiem: to zakres użytkownika, a nie wyciek między projektami.
4. **Jedno polecenie do oglądania kontekstu.** `scripts/kontekst.mjs <projekt>` pokazuje plan (co załaduje się na każdym poziomie), a z identyfikatorem sesji to, co naprawdę się załadowało, i które dokumenty z mapy zostały przeczytane. Kod wyjścia 2 oznacza plik instrukcji spoza projektu.

## Konsekwencje

- Izolację zapewnia kontrola, a nie blokada: jeśli ktoś położy plik nad projektami między kontrolą a startem sesji, plik się załaduje i zobaczymy to dopiero w dzienniku.
- Poziom „na zadanie” zależy od modelu: to agent decyduje, czy przeczyta wskazany dokument. Dziennik pokazuje, czy to zrobił; wymuszenie odczytu to sprawa kontraktu roli, nie tego ADR.
- Reguły i `CLAUDE.md` projektu należą do repozytorium projektu, nie do orkiestratora: bootstrap dodaje tylko szablon.
- Kto może zmienić ustawienia i w jakiej kolejności (globalne → profil → projekt → zadanie) to E015.
