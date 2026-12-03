# E014 · Project Context Loader

Level 1 · Foundation · moduł M22 · kod: `orchestrator/` @ tag `E014` (wydanie `v0.12.0`), `projects/zamowienia-demo` @ tag `E014`

## Pytanie odcinka

**Skąd agent bierze zasady i dokumentację projektu i skąd wiem, że nie dostał cudzych?** Gdy agent robi coś wbrew ustaleniom zespołu, powody są zwykle dwa: nie dostał zasady, która dotyczy tego kawałka kodu, albo dostał zasadę z innego projektu.

**Kontekst projektu** to wszystko, co agent wie o projekcie, kiedy zaczyna zadanie. Ładuje się na trzech poziomach: zawsze, przy pliku i na zadanie. Czwarta sprawa to izolacja: sesja w jednym projekcie nie może dostać instrukcji z innego.

## Pojęcia z odcinka

| Pojęcie | Co to znaczy | Źródło |
|---|---|---|
| zawsze | `CLAUDE.md` projektu i reguły bez pola `paths`: wchodzą na starcie każdej sesji | [memory](https://code.claude.com/docs/en/memory) |
| przy pliku | reguła w `.claude/rules/` z polem `paths`: wchodzi, gdy agent dotyka pasującego pliku | [memory](https://code.claude.com/docs/en/memory) |
| na zadanie | dokument wskazany w sekcji „Dokumentacja” pliku `CLAUDE.md` (mapa dokumentacji): agent czyta go, gdy zadanie tego dotyczy | nazwa z kursu, ADR 0013 |
| izolacja kontekstu | do sesji wchodzą tylko instrukcje projektu (i zakresu użytkownika) | nazwa z kursu; zasada ładowania z [memory](https://code.claude.com/docs/en/memory) |
| dziennik załadowanych instrukcji | zapis hooka `InstructionsLoaded`: plik, zakres, powód | zdarzenie: [hooks](https://code.claude.com/docs/en/hooks); skrypt: nasz |

## Najważniejszy fakt

Claude Code czyta `CLAUDE.md` i `CLAUDE.local.md` z katalogu roboczego **i z każdego katalogu nad nim**. Plik położony w folderze nad wszystkimi repozytoriami trafia do każdej sesji w każdym projekcie pod nim. Hook nie może tego zablokować, więc sprawdzamy foldery przed startem.

## Co jest w orkiestratorze 0.12.0

- **Hook `zaladowane-instrukcje`** (`InstructionsLoaded`, paczka `asf-core`): każda załadowana instrukcja zostawia w dzienniku audytu linię z plikiem, zakresem, powodem i oceną `projekt` / `uzytkownik` / `OBCY`.
- **`scripts/kontekst.mjs <projekt>`**: plan kontekstu (co wejdzie zawsze, przy pliku, na zadanie) i ostrzeżenie, gdy plik instrukcji leży nad projektem. Kod wyjścia 2 = izolacja naruszona.
- **`scripts/kontekst.mjs <projekt> <sesja|ostatnia>`**: to samo z dziennika sesji oraz lista dokumentów z mapy z informacją, kto je przeczytał.
- **`.claude/hooks/izolacja.mjs`**: wspólna kontrola plików instrukcji w katalogach nadrzędnych (pomija `~/.claude`, czyli zakres użytkownika).
- **Doctor (8d)** i **próba startowa bootstrapu**: błąd, gdy nad projektem leży `CLAUDE.md`, `CLAUDE.local.md`, `.claude/CLAUDE.md` albo katalog reguł.
- **Szablony** `CLAUDE.md` mają sekcję „Dokumentacja”.
- **ADR 0013** „Kontekst projektu: trzy poziomy ładowania i sprawdzana izolacja”.

## Jak wygląda mapa dokumentacji

W `CLAUDE.md` projektu, zamiast wklejać treść dokumentu:

```markdown
## Dokumentacja

Dokumenty czytaj tylko wtedy, gdy zadanie ich dotyczy.

- `docs/rabaty.md`: gdy zadanie dotyczy rabatów, progu rabatu albo zaokrąglania kwot zamówienia.
```

## Jak wygląda reguła „przy pliku”

`.claude/rules/kwoty.md` w projekcie:

```markdown
---
paths:
  - "src/main/java/**/*.java"
---

# Kwoty w kodzie produkcyjnym

- Kwoty to zawsze `BigDecimal`. Nie używaj `double` ani `float`.
- Zaokrąglanie: `setScale(2, RoundingMode.HALF_UP)`.
```

## Demo z odcinka (prawdziwe przebiegi)

| Krok | Co się stało | Dowody |
|---|---|---|
| plan kontekstu | zawsze: `CLAUDE.md` (26 linii); przy pliku: `kwoty.md`; na zadanie: `docs/rabaty.md`; izolacja ok | `demo/kontekst-plan.txt` |
| przy pliku | główny agent otwiera `ZamowienieService.java`; 2 sekundy później dziennik notuje regułę z powodem „przy pliku” | `demo/przy-pliku-glowny.txt` |
| zadanie `ZAM-2` | decyzje z `docs/rabaty.md` (próg od wartości zaokrąglonej do groszy, wynik zawsze w groszach); dokument przeczytały 4 role; testy 8/8; 0 odmów hooków; 77 s + 133 s; 2,20 USD; 0 obcych instrukcji | `demo/zam2-*`, `demo/zam2-kontekst.txt` |
| wyciek: plan | plik `projects/CLAUDE.md` z zasadami sklepu: `kontekst.mjs` kończy się kodem 2, doctor zgłasza FAIL w trzech projektach | `demo/wyciek-plan.txt` |
| wyciek: sesja | sesja w `zamowienia-demo` ładuje cudzy plik (dziennik: `OBCY · start sesji`); agent zapytany o typ kwot odpowiada, że instrukcje są sprzeczne i nie chce zgadywać | `demo/wyciek-sesja.json`, `demo/wyciek-dziennik.txt` |
| naprawa | plik usunięty; plan i doctor znów zielone | `demo/wyciek-naprawa.txt` |
| próba hooka | surowe wejście `InstructionsLoaded` z małej sesji: pola `file_path`, `memory_type`, `load_reason`, `trigger_file_path`, `globs` | `demo/proba-instructionsloaded.jsonl`, `demo/proba-subagent.jsonl` |

## Jak powtórzyć

```powershell
cd orchestrator
node scripts/kontekst.mjs zamowienia-demo            # plan kontekstu
node scripts/launch.mjs --zadanie ZAM-2 --check
node scripts/kontekst.mjs zamowienia-demo ostatnia   # co naprawde sie zaladowalo
node scripts/doctor.mjs                              # w tym kontrola izolacji
```

W zwykłej sesji interaktywnej to samo pokazuje `/context all` (sekcja „Memory files”) i `/memory`.

## Znane ograniczenia (uczciwie)

- **Role z paczki a zdarzenie „przy pliku”:** w zadaniu `ZAM-2` role (subagenci z pluginu) otwierały plik serwisu, ale dziennik nie zanotował dla nich zdarzenia `path_glob_match`. Regułę przeczytały, bo wskazał ją brief. U głównego agenta (`demo/przy-pliku-glowny.txt`) i u zwykłego subagenta w próbie (`demo/proba-subagent.jsonl`) zdarzenie jest. Nie ustaliłem, czy u ról z paczki reguła wchodzi bez zdarzenia, czy nie wchodzi wcale; do czasu wyjaśnienia ważne reguły warto wskazywać w briefie.
- **Hook nie blokuje:** `InstructionsLoaded` służy do obserwacji. Jeśli ktoś położy plik nad projektami między kontrolą a startem sesji, plik się załaduje i zobaczymy to dopiero w dzienniku.
- **„Na zadanie” zależy od modelu:** to agent decyduje, czy przeczyta wskazany dokument. Dziennik pokazuje, czy to zrobił.
- **Katalog tymczasowy sesji:** Claude Code celowo nie ładuje `CLAUDE.md` z katalogu roboczego brudnopisu sesji. Próby ładowania instrukcji rób w zwykłym katalogu.

## Dla dociekliwych

- Kolejność zakresów (zarządzany, użytkownika, projektu, lokalny), importy `@ścieżka`, ponowne ładowanie po kompakcji i limit około 200 linii: `docs-check.md`.
- `CLAUDE.md` w podkatalogach projektu ładuje się dopiero, gdy agent czyta plik w tym podkatalogu (powód `nested_traversal`). W tym odcinku nie używamy takich plików; `kontekst.mjs` wypisuje je w sekcji „przy pliku”.
- Ustawień `claudeMdExcludes` i zmiennej dla dodatkowych katalogów nie potwierdziłem w dokumentacji, więc ich nie używamy.

## Pułapki z odcinka

- Folder nad repozytoriami wygląda na dobre miejsce na „wspólne zasady”. To najprostsza droga do wycieku: wspólne zasady należą do paczki albo do polityki (E015), nie do pliku nad projektami.
- Długi opis projektu nie jest bezpieczniejszy: im więcej zasad naraz, tym słabiej agent trzyma się każdej z nich.
- Reguła z polem `paths` nie istnieje dla sesji, która nie dotknęła pasującego pliku. Zasady obowiązujące zawsze muszą być w opisie albo w regule bez `paths`.
