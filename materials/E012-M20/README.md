# E012 · Project Registry

Level 1 · Foundation · moduł M20 · kod: `orchestrator/` @ tag `E012` (wydanie `v0.10.0`), `projects/sklep-demo` i `projects/magazyn-demo` @ tag `E012`

## Pytanie odcinka

**Skąd orkiestrator wie, do którego repozytorium należy zadanie?** Rejestr projektów zna identyfikatory każdego projektu, routing zamienia numer zgłoszenia na dokładnie jeden projekt, a gdy pasują dwa albo żaden, orkiestrator odmawia zamiast zgadywać.

## Pojęcia z odcinka

| Pojęcie | Co to znaczy | Źródło |
|---|---|---|
| rejestr projektów | `registry/projects.yaml`: projekt, katalog, profil, przypięta wersja, klucz Jira, ścieżka GitLab | nazwa z kursu, ADR 0011 |
| identyfikator | to, z czym przychodzi zadanie: numer zgłoszenia, adres albo skrót merge requesta, ścieżka pliku, nazwa projektu | nazwa z kursu |
| routing | zamiana identyfikatora na jeden projekt, zawsze tym samym kodem (`.claude/hooks/routing.mjs`) | nazwa z kursu, ADR 0011 |
| odmowa | zero kandydatów albo więcej niż jeden: praca się nie zaczyna (kod wyjścia 2) | nazwa z kursu |
| strażnik zadania | hook `UserPromptSubmit`, który blokuje polecenie z numerem zgłoszenia innego projektu | zdarzenie: [hooks](https://code.claude.com/docs/en/hooks); skrypt: nasz |

## Co jest w orkiestratorze 0.10.0

- **Rejestr z identyfikatorami**: każdy projekt ma pola `jira` (klucz, np. `SKLEP`) i `gitlab` (ścieżka `grupa/repo`, np. `asf/sklep-demo`). To na razie napisy: orkiestrator nie łączy się z Jira ani GitLabem.
- **Wspólny moduł** `.claude/hooks/routing.mjs`: czytanie rejestru, routing, kontrola duplikatów. Leży w `.claude/hooks/`, bo ten katalog jest pakowany do pluginu `asf-core`; skrypty i serwer MCP importują go stamtąd.
- **`scripts/route.mjs <identyfikator> [--json] [--rejestr <plik>]`**: jeden projekt z uzasadnieniem (kod 0) albo odmowa z listą kandydatów (kod 2).
- **`scripts/launch.mjs --zadanie <identyfikator>`**: launcher sam wybiera projekt; przy odmowie sesja nie startuje.
- **Hook `straznik-zadania`** (`UserPromptSubmit`, plugin `asf-core`): blokuje prompt z numerem zgłoszenia, którego klucz rejestr przypisuje do innego projektu albo do kilku projektów. Numery o nieznanym kluczu pomija.
- **Narzędzie MCP `znajdz_projekt(identyfikator)`**: tylko odczyt; zwraca projekt, regułę i informację, czy to projekt bieżącej sesji.
- **Doctor**: unikalne klucze Jira, ścieżki GitLab i katalogi; katalog jednego projektu nie może leżeć w katalogu drugiego (43 testy). `--rejestr <plik>` sprawdza inny plik rejestru.
- **ADR 0011** „Rejestr i routing: odmowa zamiast zgadywania”.

## Reguły routingu (zawsze w tej kolejności)

| # | Identyfikator | Przykład | Jak dopasowuje |
|---|---|---|---|
| 1 | nazwa projektu | `sklep-demo` | dokładna nazwa z rejestru |
| 2 | numer zgłoszenia | `SKLEP-12` | klucz przed myślnikiem = pole `jira` |
| 3 | ścieżka GitLab, adres albo skrót merge requesta | `asf/magazyn-demo!3`, `https://…/asf/sklep-demo/-/merge_requests/5` | ścieżka `grupa/repo` = pole `gitlab` |
| 4 | ścieżka pliku lub katalogu | `../projects/magazyn-demo/src/…` | plik leży w katalogu projektu |

Jeden kandydat daje odpowiedź. Zero albo więcej niż jeden daje odmowę. Nie ma projektu domyślnego ani „najlepszego dopasowania”.

## Demo z odcinka (prawdziwe przebiegi)

| Krok | Co się stało | Dowody |
|---|---|---|
| pięć identyfikatorów | `SKLEP-12` → sklep, `asf/magazyn-demo!3` → magazyn, ścieżka pliku → magazyn, pełny adres merge requesta → sklep, `XYZ-1` → odmowa (brak projektu) | `demo/route-identyfikatory.txt` |
| niejednoznaczność | kopia rejestru z trzecim projektem `sklep-mobile` o kluczu `SKLEP`: routing odmawia (2 kandydatów), doctor zgłasza FAIL, launcher nie startuje sesji dla nieznanego klucza | `demo/rejestr-niejednoznaczny.yaml`, `demo/route-niejednoznaczny.txt` |
| strażnik zadania | w sesji sklepu polecenie z `MAG-7`: zablokowane przed pierwszą turą (0 tur, 0 USD), z informacją, gdzie zadanie uruchomić; działa także w trybie `-p` | `demo/straznik-sklep.log`, `demo/straznik-sklep.stream.jsonl` |
| zadanie po numerze | `launch.mjs --zadanie MAG-7` → magazyn; analityk → developer po zgodzie (3 linie w `wydaj`) → tester → reviewer; 8 testów zielonych, 0 odmów hooków, 2:49 pracy modelu (49 s + 120 s), 1,94 USD | `demo/mag7-*` |
| narzędzie `znajdz_projekt` | wywołane bezpośrednio na serwerze MCP: `MAG-7` → magazyn (projekt tej sesji), `SKLEP-12` → sklep (nie ten projekt) | `demo/mcp-znajdz-projekt.txt` |

W przebiegu `MAG-7` agenci nie wywołali `znajdz_projekt`: launcher już wybrał właściwy projekt, a zadanie nie odwoływało się do innych identyfikatorów.

## Jak powtórzyć

```powershell
cd orchestrator
node scripts/doctor.mjs
node scripts/route.mjs SKLEP-12
node scripts/route.mjs asf/magazyn-demo!3
node scripts/route.mjs XYZ-1                      # odmowa, kod wyjścia 2
node scripts/launch.mjs --zadanie MAG-7 --check   # routing + co zostanie uruchomione
```

Łańcuch przebiegu z odcinka: `demo/demo-run.sh <projekt> <prefiks> "<zadanie>" <identyfikator>`.

## Dla dociekliwych

- Wszystkie twierdzenia o hooku `UserPromptSubmit` (wejście, blokada, limit czasu, brak matcherów): `docs-check.md`.
- Dokumentacja nie rozstrzyga, czy `UserPromptSubmit` działa w trybie `-p`. Sprawdzone przebiegiem na Claude Code 2.1.332: działa, a zablokowany prompt kończy sesję z wynikiem „UserPromptSubmit operation blocked by hook”.
- Strażnik rozpoznaje tylko numery zgłoszeń w tekście polecenia. Adresy merge requestów i ścieżki w poleceniu nie są sprawdzane automatycznie: do tego służy narzędzie `znajdz_projekt` i punkt 11 procedury delegowania.
- Prawdziwe połączenie z Jira i GitLabem (treść zgłoszenia, statusy) wejdzie w osobnych odcinkach przez serwer MCP; routing zostanie taki sam.

## Pułapki z odcinka

- Dwa projekty z tym samym kluczem zgłoszeń to błąd rejestru, nie przypadek do rozstrzygnięcia przez model: łap go w kontroli konfiguracji, zanim przyjdzie zadanie.
- Numer o nieznanym kluczu w zwykłym tekście (na przykład `UTF-8` albo `ISO-9001`) nie może blokować polecenia: strażnik pomija klucze, których rejestr nie zna.
- Hook `UserPromptSubmit` nie obsługuje matcherów i uruchamia się przy każdym poleceniu: musi być szybki i bez sieci.
- Reguły routingu trzymaj w jednym module. U nas używają go cztery miejsca: skrypt, launcher, serwer MCP i hook.

## Ponowny przebieg 24.12.2026 (wersja 2 filmu, nagranie prawdziwego ekranu)

W wersji 2 scena „zadanie po numerze” to nagranie prawdziwego terminala: `launch.mjs --zadanie MAG-7`, sesja do bramki człowieka, zgoda, wznowienie, dziennik audytu i `git diff --stat`, na stanie z tagu `E012`. Wynik jest ten sam: launcher sam znajduje magazyn-demo, testy 8/8, zmiana to 1 plik i 3 dodane linie, odmów hooków 0.

Co się różni, jeśli powtarzasz demo u siebie:

- Model pracował 46 s do bramki i 149 s po zgodzie (w dniu odcinka razem 2:49). Z filmu wypadły więc słowa o czasie pracy.
- Reviewer próbował poleceń `git -C …`; zatrzymał je tryb uprawnień Claude Code, nie hook fabryki. Dlatego dziennik audytu pokazuje 0 odmów hooków, a w strumieniu sesji widać dwie linie ODMOWA.
- Koszt sesji: 0,38 USD do bramki i 1,43 USD po zgodzie.
