# E086 (bonus) · Firstmate: AI Mission Control

Bonus poza programem kursu · tag `E086` · bez zmian w `orchestrator/` i `projects/`

Odcinek pokazowy poza programem 85 odcinków kursu. Jeden dzień sprintu fikcyjnego zespołu, w którym nad zadaniami pracują agenci AI: od pytania analityka, przez błąd złapany w CI i review, do scalonej zmiany. Punkt wyjścia: idea projektu [Firstmate](https://github.com/kunchenguid/firstmate).

**Wszystko, co widać w filmie, jest symulacją na danych przykładowych.** To autorska koncepcja wizualna. Nie jest to oficjalny interfejs Firstmate, test tego projektu ani dowód jego wydajności. Firma, zadania, kod, wyniki i liczby są fikcyjne. Na ekranie nie ma stałych napisów o symulacji (decyzja autora); mówi o niej lektor (otwarcie, Mission Control, finał) i opis filmu.

## Co pochodzi z dokumentacji Firstmate, a co jest naszą koncepcją

| Z dokumentacji Firstmate (`docs-check.md`, 27.11.2026) | Koncepcja własna |
|---|---|
| „agent distro”: instrukcje i skrypty, nie model i nie aplikacja | role specjalistów (analityk, tech lead, backend, frontend, reviewer, security, QA) |
| kapitan rozmawia tylko z pierwszym oficerem | Jira, Confluence, GitLab i CI jako planety jednej mapy |
| członek załogi = osobna sesja + własny worktree | Engineering Galaxy: planety, satelity, impulsy, poczekalnia, panel floty |
| stan zadań w plikach na dysku (`working:`, `done:`, `blocked:`, `needs-decision:`) | tryby: przegląd sprintu, jedno zadanie, radar ryzyka, powtórka |
| bez słowa kapitana nie ma scalenia | maszyny stanów zadania, MR, pipeline'u i agenta; telemetria (dane przykładowe) |
| własna tablica floty (`/bearings lavish`) | cała historia AI-124 i jej dane |

## Historia w liczbach (z danych symulacji)

- Sprint 12, dzień 6 z 10, godziny 09:00–15:40; epic AI-100: 8 zadań, na starcie 2 zakończone, na końcu 5 (AI-123, AI-126, AI-124), epic zostaje otwarty.
- Główna historia AI-124 „Filtrowanie i eksport historii wykonań agentów”: 4 podzadania (AI-129 backend, AI-130 frontend, AI-131 testy, AI-132 uprawnienia).
- MR !248: rewizja `a1b2c3d` → pipeline #8421 nieudany (eksport z filtrem zwrócił 12 wierszy zamiast 3) → review „do poprawki” → rewizja `e4f5a6b` → pipeline #8422 zaliczony → review zatwierdzone → QA-42 8/8.
- Cztery decyzje ludzi: zakres eksportu (PO), publikacja MR (kapitan), odbiór (PO), scalenie (kapitan). Bez wdrożenia na produkcję.

## Jedno źródło danych

Każdy status, licznik, impuls i dymek w filmie pochodzi z jednego strumienia 138 zdarzeń.

| Plik | Co zawiera |
|---|---|
| `mock-data/buduj-fixture.mjs` | generator wszystkich plików `mock-data/*.json` |
| `mock-data/events.json` | strumień zdarzeń dnia (zadania, agenci, MR, pipeline'y, testy, zgody) |
| `mock-data/reducer.mjs` | składanie stanu ze zdarzeń; cztery osobne maszyny stanów |
| `evidence/walidacja-fixture.mjs` | walidator (bramka przed renderem) i 20 testów mutacyjnych; zapisuje `evidence/mission.demo.json` |
| `evidence/walidacja-fixture.txt` | wynik: 0 błędów, 20/20 celowych usterek wykrytych |

Walidator pilnuje między innymi: dozwolonych przejść statusów, kolejności zgód, przypisania wyników do właściwej rewizji, zdjęcia blokady AI-123 przed odbiorem, tego, że AI-124 nie jest zakończone przed scaleniem, oraz spójności regresji 12 → 3 w teście, komentarzu i diffie.

```powershell
cd course\episodes\E086-BONUS
node mock-data\buduj-fixture.mjs
node evidence\walidacja-fixture.mjs
```

## Pliki w tym katalogu

- `script.md`: pełny tekst lektora (14 segmentów).
- `docs-check.md`: 22 twierdzenia o Firstmate ze źródłami i datą sprawdzenia.
- `mock-data/`: dane symulacji i ich generator.
- `evidence/`: walidator i jego wynik. Plik `mission.demo.json` (migawki stanu dla scen filmu) powstaje po uruchomieniu walidatora i nie jest w repozytorium.

## Ograniczenia

- To koncepcja i symulacja. Niczego nie instalowaliśmy ani nie uruchamialiśmy; żaden agent nie pracował naprawdę.
- Firstmate nie ma ról specjalistów, recenzenta ani integracji z Jira; w filmie to nasza przykładowa flota i nasza warstwa.
- Metryki czasu, tokenów i kosztu są przykładowe i nie mówią nic o wydajności Firstmate.
- Projekt Firstmate zmienia się często: przed publikacją trzeba ponownie sprawdzić jego README.
