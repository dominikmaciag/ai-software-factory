# ADR 0008: Dwa tory: produkcyjny (subagenci, `-p`) i badawczy (Agent Teams, interaktywnie); funkcja eksperymentalna nie jest podstawą niezawodności (E009)

Data: 2026-11-27. Status: przyjęta.

## Kontekst

Dokumentacja Claude Code opisuje Agent Teams: sesja-lead uruchamia teammates (osobne instancje z własnym kontekstem), które mają wspólną listę zadań i wymieniają wiadomości przez skrzynki. Funkcja jest eksperymentalna (`CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS=1`), nie działa w `-p` (teammates nie startują), nie wznawia się po `/resume`, statusy zadań mogą się opóźniać, teammate może zatrzymać się po błędzie. Narzędzia listy zadań (`TaskCreate`, `TaskUpdate`, `TaskList`, `TaskGet`) są domyślnie tylko na starszych modelach; na innych włącza je `CLAUDE_CODE_ENABLE_TODO_TOOLS=1` (docs: tools-reference). Teammates in-process działają na żywych regułach allow/deny leada, a hooki polityki (z `--settings`) dostają dla nich `agent_type` = nazwa teammate'a (sprawdzone w teście dymnym na Windows, Claude Code 2.1.332). Plan kursu: funkcje eksperymentalne nie mogą być jedyną podstawą niezawodności.

## Decyzja

1. **Tor produkcyjny** zostaje jedyną podstawą „zrobione”: główny agent w `-p` deleguje do subagentów z kontraktami (ADR 0005), bramka człowieka (`defer`), semafory i czarna skrzynka (ADR 0007). Jest odtwarzalny i bramkowany deterministycznie.
2. **Tor badawczy** = `launch.mjs <projekt> --zespol`: sesja interaktywna z włączonymi Agent Teams i listą zadań, człowiek przy stole, teammates na tańszym modelu. Do researchu, review i pracy równoległej na rozłącznych plikach. W `-p` launcher odmawia.
3. Zasady toru badawczego (`policies/zespol.md`, wstrzykiwane stemplem sesji) egzekwują trzy hooki `command`: `bon-z-numerem` (`TaskCreated`: temat `[<projekt>]`, linia `PLIKI:` jako karta własności plików), `talerz-na-przejsciu` (`TaskCompleted`: zadanie z kodem zamyka się tylko po zielonych testach), `kucharz-bez-bonu` (`TeammateIdle`: teammate nie kończy bez zamkniętego zadania albo `BLOKADY:`; jeden raz, żeby nie zapętlić).
4. Bramka człowieka w sesji zespołowej przepuszcza delegację do developera z zapisem powodu: `defer` działa tylko w `-p`, a człowiek siedzi przy sesji i widzi każdą delegację (prośby o uprawnienia teammates trafiają do leada).
5. Czarna skrzynka loguje ruch zespołu (wiadomości, zadania, idle); `scripts/zespol.mjs` archiwizuje skrzynki i zadania z `~/.claude/teams` i `~/.claude/tasks` do `runtime/<projekt>/zespol/<sesja>/` i podsumowuje sesję. Wynik zespołu, który ma trafić do produktu, przechodzi tor produkcyjny albo co najmniej testy skillem `testy-java` z dowodem.
7. (0.7.1) W sesji zespołowej hook `prosty-bash` odrzuca polecenia Bash z potokiem, zmienną, podstawieniem, średnikiem albo przekierowaniem: takie polecenie parser uprawnień musi pokazać człowiekowi (ustawienie `blockReadsOutsideWorkingDirectories`), a pytanie teammate'a trafia do sesji leada i zatrzymuje cały zespół, dopóki człowiek nie wróci do klawiatury. Pierwszy przebieg demo E009 stanął dokładnie tak, mimo że skill `testy-java` zabrania potoków: tekst procedury nie wystarczył, semafor tak (ADR 0007).
6. Launcher uruchamia `claude.exe` bez powłoki i w sesji interaktywnej przekazuje definicje ról inline (`--agents` z pliku działa tylko w `-p`); `--add-dir` idzie przed `--settings`, bo jest wieloargumentowy.

## Konsekwencje

- Dwa tory to dwa zestawy dowodów: tor produkcyjny ma strumień `-p` i dziennik; tor badawczy ma dziennik, archiwum zespołu i transkrypt sesji. Oba porównujemy na tym samym zadaniu (E009).
- Zespół jest droższy (każdy teammate to osobna instancja) i nie do wznowienia: krótkie sesje, 2–3 teammates, zamykanie po pracy.
- Pliki człowieka (`pom.xml`, `src/test/**`) obowiązują w obu torach; karta własności plików to nasza konwencja wyprowadzona z zalecenia docs (osobne zestawy plików per teammate).
- Gdy Agent Teams zmienią się albo znikną, tor produkcyjny nie traci nic; usuwamy tylko `--zespol` i trzy hooki.
