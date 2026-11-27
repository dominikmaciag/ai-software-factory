# Docs-check E086 (BONUS) — Firstmate: AI Mission Control

Data: 27.11.2026. Źródła: wyłącznie treści repozytorium https://github.com/kunchenguid/firstmate (README, AGENTS.md, VISION.md, CONTRIBUTING.md, docs/architecture.md, docs/configuration.md, docs/scripts.md, docs/gitlab-merge-watch.md, docs/external-review-forge.md, docs/voice-relay.md, .agents/skills/bearings/SKILL.md, .tasks.toml) oraz API GitHuba dla metadanych. Cytaty do 15 słów ze streszczeń pobranych 27.11.2026; twierdzenia z narracji sprawdzić na stronie przed publikacją. Repozytorium jest publiczne, gałąź `main`, ostatni commit z 27.11.2026.

## Twierdzenia do użycia w filmie

| # | Twierdzenie | Źródło | Cytat / uwaga |
|---|---|---|---|
| 1 | Firstmate to „agent distro”: przenośny katalog instrukcji, skilli, narzędzi, polityk i konwencji stanu do prowadzenia załogi agentów; hasło projektu: rozmawiasz z jednym agentem, dowozisz załogą | README | „Talk to one agent. Ship with a crew.” / „firstmate is an agent distro for running a crew of agents.” |
| 2 | Firstmate nie jest modelem, harnessem, serwerem MCP ani aplikacją do zainstalowania: sklonowane repozytorium jest dystrybucją | README, VISION.md | „There is no app to install: the cloned repo is the distro.” |
| 3 | Problem, który adresuje: jeden agent jest łatwy; przy wielu człowiek żongluje kartami, pilnuje sesji i przekleja kontekst | README | „you become a tab-juggler: babysitting sessions” |
| 4 | Model pracy: rozmawiasz z first mate; on kieruje każde zlecenie do crewmate'a w osobnej sesji i git worktree i wraca z gotowym PR, zatwierdzonym lokalnym merge albo raportem | README (How It Works) | „It routes each request to a crewmate in its own session endpoint and git worktree” |
| 5 | Role występujące dosłownie: captain (użytkownik), first mate, crewmate / crew, secondmate, watcher, fleet; zadania w dwóch kształtach: ship (zmiana) i scout (raport z rozpoznania) | AGENTS.md, README | „The user is the captain.” / „You are the first mate.” |
| 6 | Captain rozmawia tylko z first mate; crewmaci nie zwracają się do captaina | VISION.md, AGENTS.md | „The captain talks to the first mate and to nobody else.” |
| 7 | Crewmaci to sesje istniejących harnessów: Claude Code, Grok, Pi, Oh My Pi, Codex, OpenCode, Cursor Agent CLI, Antigravity CLI; trzy pierwsze jako równorzędne rekomendacje | README | „Claude Code, Grok, and Pi are equal co-primary recommendations” |
| 8 | Izolacja: jednorazowe git worktrees; crewmaci celowo nie dotykają klonu projektu | README, docs/architecture.md | „Crewmates never intentionally touch your project clone” |
| 9 | Równoległość: kilku izolowanych workerów naraz; limit w `config/lane-capacity` | README, docs/configuration.md | „spawns two isolated workers in the active backend” |
| 10 | Stan: wszystko na dysku i w aktywnym backendzie sesji (`state/`, `data/`, `config/`, `projects/`); restart nie jest wydarzeniem | README, VISION.md | „all state lives on disk and in the active session backend” / „A restart is a non-event” |
| 11 | Komunikacja: first mate → crewmate przez `fm-send.sh` (trwała skrzynka sterująca) i `fm-control.sh` (interrupt, exit, relaunch); crewmate → first mate przez pliki statusu z liniami `working:`, `done:`, `blocked:`, `needs-decision:`, `paused:` | docs/architecture.md | „Crew status files are append-only wake-event logs, not current-state fields.” |
| 12 | Watcher: skrypt bash bez tokenów śpi na flocie i budzi first mate na zdarzenia (`signal:`, `stale:`, `check:`, `heartbeat:`) | README, docs/architecture.md | „A zero-token bash watcher sleeps on the fleet” |
| 13 | Nadzór człowieka: bez wyraźnego słowa captaina nie ma merge; dowód nie jest autoryzacją; `yolo` to jedyny opt-in do automerge i dotyczy tylko prawa do merge | AGENTS.md, VISION.md | „Never merge a PR without the captain's explicit word.” / „Evidence is never authorization” |
| 14 | UI: czat tekstowy w harnessie plus widoczne okna crewmatów (tmux jako backend referencyjny; Herdr, Zellij, cmux, Orca, T3 Code, Tern i inne jako eksperymentalne); `/bearings` daje digest floty w czacie, a `/bearings lavish` generuje na żądanie interaktywną stronę HTML z tablicą floty | README, .agents/skills/bearings/SKILL.md | „the interactive fleet board” |
| 15 | Review i walidacja: brak dedykowanego agenta recenzenta; pełny pipeline walidacji należy do zewnętrznego narzędzia no-mistakes, CI do forge'a; inne ścieżki nie dodają niezależnego reviewera | AGENTS.md, VISION.md, docs/external-review-forge.md | „no-mistakes alone owns review, fixes, tests, and CI when selected” / „Other paths add no independent reviewer.” |
| 16 | Integracje udokumentowane: GitHub (wymagany `gh auth login`), Gerrit, Forgejo, GitLab tylko jako obserwacja MR i niewyćwiczona ścieżka merge, opcjonalny relay na X i Discord, eksperymentalny voice relay | README, docs/gitlab-merge-watch.md | „The merge itself is not exercised against any live merge request” |
| 17 | Instalacja: `gh auth login`, `git clone`, `cd firstmate`, uruchomienie harnessa (np. `claude`); wymagania: Git, GitHub CLI, zależności backendu sesji, jeden harness; platformy macOS i Linux | README | przykład: „ahoy! look at my github project xyz, then fix the flaky login test and add dark mode” |
| 18 | Poświadczenia należą do harnessa: Firstmate nie kopiuje ani nie nadpisuje kluczy | docs/configuration.md | „Firstmate never copies, converts, installs, or overwrites credentials” |
| 19 | Zasada projektowa: skrypty odpowiadają za mechanikę, agenci za osąd | VISION.md | „Scripts own the mechanics, agents own the judgment” |
| 20 | Projekt jest dla jednej osoby, nie dla zespołu ludzi | VISION.md | „It empowers exactly one individual” |
| 21 | Metadane: licencja MIT; język główny Shell (bash); brak wydań, tagów i numeru wersji; utworzone 12.06.2026; ok. 9,2 tys. gwiazdek i 1,2 tys. commitów na `main` (stan 27.11.2026) | API GitHuba | liczby zmienne: w filmie tylko „stan na dzień nagrania” albo wcale |
| 22 | Znane ograniczenia według autora: wyścigi w ścieżce merge przyjęte jako ograniczenie, backendy poza tmux eksperymentalne, odczyt UI vendorów jako „dług” | docs/architecture.md, VISION.md | „These are accepted limitations, not oversights” |

## Czego dokumentacja NIE deklaruje (w filmie: koncepcja własna)

- Wyspecjalizowane role Backend / Frontend / Reviewer / QA: brak; crewmaci są generyczni (ship / scout). Nasz zespół z `APP-124` to przykład własnej konfiguracji.
- Dedykowany agent review, który wykrywa błąd i odsyła zadanie: brak; review należy do zewnętrznego no-mistakes albo forge'a. Nasz wątek „Reviewer wykrywa niespójność eksportu” to symulowany workflow.
- Etap QA i dowody testów jako funkcja Firstmate: brak słowa „QA”.
- Stały dashboard „Mission Control”, graf zadań, inspektor agenta, oś czasu z przewijaniem: brak; istnieje tylko czatowy digest `/bearings` i generowana na żądanie strona `/bearings lavish`. Nasz Mission Control to autorska koncepcja warstwy wizualizacji.
- Telemetria i metryki (czas, tokeny, koszt per agent): brak jako całość; są wycinkowe skrypty (ostrzeżenie o limicie użycia, ledger floty). Metryki w filmie to dane przykładowe.
- Quality gates własne: brak („Validation belongs to no-mistakes, CI to the forge”).
- Jira, Slack: brak. GitLab: tylko obserwacja MR.
- Kontrakt API uzgadniany między agentami, zależności zadań jako graf: brak w dokumentacji; w filmie element symulowanego workflow.
- Windows: brak (macOS i Linux).
- Słowa „mission”, „Mission Control”, „orchestrator” jako nazwa produktu: brak; VISION.md wręcz mówi, że to nie jest „kolejny harness ani aplikacja-orkiestrator”.

## Konsekwencje dla odcinka

1. Język narracji: Firstmate nazywamy tak, jak autor: „agent distro” i „first mate, który kieruje zlecenia do załogi”. Słowo „orkiestracja” jest naszym opisem zjawiska, nie etykietą produktu; mówimy to raz, wprost.
2. Plan odcinka zakłada zdanie „Firstmate nie jest modelem AI, lecz warstwą koordynacji”: zgodne z README (nie model, nie harness, nie aplikacja), ale doprecyzowujemy: to katalog instrukcji i skryptów, który z istniejącego harnessa robi first mate'a.
3. Trzy rzeczy z dokumentacji warto pokazać jako fakty (z etykietą „z dokumentacji Firstmate”): captain rozmawia tylko z first mate; crewmate = osobna sesja + osobny worktree; bez słowa captaina nie ma merge.
4. Wszystko, co dotyczy ról specjalistów, review z błędem, QA, grafu zależności, inspektora, osi czasu i metryk, dostaje etykietę „koncepcja własna” i stałe oznaczenia `DEMO SIMULATION • MOCK DATA` oraz `CUSTOM UI CONCEPT — NOT OFFICIAL FIRSTMATE UI`.
5. Uczciwość wobec `/bearings lavish`: Firstmate ma własną, generowaną na żądanie tablicę floty. Mówimy jednym zdaniem, że istnieje, i że nasz Mission Control nie jest jej kopią ani rozszerzeniem, tylko osobną koncepcją.
6. Liczby (gwiazdki, commity) zmieniają się codziennie: w filmie bez liczb albo z datą.
7. Human approval w filmie: „Approve draft PR” to przygotowanie wyniku, nie merge, co jest zgodne z zasadą Firstmate (merge tylko na słowo captaina).
