# E023 · Dynamic Model & Effort Routing

Level 2 · Professional · moduł M50 · kod: `orchestrator/` @ tag `E023` (wydania `v0.23.0`–`v0.23.7`), `projects/zwroty-backend` @ tag `E023`

Pierwszy odcinek w standardzie „Real Developer Experience”: część praktyczna to nagrania prawdziwego terminala (Windows Terminal, PowerShell), VS Code i Claude Code. Jedyna animacja to zwrotnica, która tłumaczy pojęcie.

## O czym jest odcinek

Zmiana treści komunikatu i limit kwoty zwrotu to nie jest ta sama praca. Do wydania 0.22 każda sesja fabryki szła na tym samym modelu. Od 0.23 o modelu, poziomie wysiłku (effort) i budżecie sesji decyduje tabela w repozytorium, a silnik po każdej sesji sprawdza, czy sesja naprawdę pracowała tak, jak ją poproszono.

| Zadanie | Klasa ryzyka | analityk | developer | tester | reviewer |
|---|---|---|---|---|---|
| „Zmien tresc komunikatu bledu” | niskie | sonnet / low | sonnet / low | sonnet / low | sonnet / medium |
| „Zwrot nie moze byc wiekszy niz 10000 zl” | wysokie | sonnet / medium | opus / high | sonnet / medium | opus / high |

## Jak to działa

1. Klasę ryzyka liczy zwykły program z reguł w `routing/modele.json`: wyrażenia dla treści zadania i dla listy zmienianych plików. Model w tym nie uczestniczy. Gdy żadna reguła nie pasuje, klasa to `srednie`.
2. Klasa i rola dają wiersz tabeli: model, wysiłek i budżet sesji w dolarach.
3. Do pracy idą tylko pary sprawdzone. `modele --sprawdz` uruchamia krótką prawdziwą sesję dla każdej pary model i wysiłek. Silnik odmawia startu zadania, gdy któraś para nie przeszła sprawdzenia.
4. Po każdej sesji silnik porównuje model z wiadomości `init`, modele z rachunku (`modelUsage`) i wysiłek z wejścia haków z tym, o co prosił. Rozbieżność zatrzymuje zadanie bez ponawiania.
5. Modelu zapasowego nie ma. Silnik nigdzie nie ustawia `fallbackModel`, a doctor tego pilnuje.
6. Mały model, którego Claude Code sam używa do funkcji w tle, jest wpisany w tabeli jako model pomocniczy z limitem 0,005 USD na sesję. Koszt ponad limit zatrzymuje zadanie.
7. Wyczerpany budżet zatrzymuje zadanie. Silnik nie ponawia próby i nie przechodzi na tańszy model.

## Polecenia

Wszystkie z katalogu `orchestrator/`.

| Polecenie | Co robi | Koszt |
|---|---|---|
| `node scripts/asf.mjs modele "PROJ-1: treść zadania"` | klasa ryzyka, powód i wiersz tabeli dla każdej roli | 0 |
| `node scripts/asf.mjs modele --check` | kontrola samej tabeli | 0 |
| `node --test sdk/modele.test.mjs` | osiem testów reguł i kontroli, bez modelu | 0 |
| `node scripts/asf.mjs modele --sprawdz` | prawdziwa krótka sesja dla każdej pary model i wysiłek | u nas 0,01–0,29 USD |
| `node scripts/asf.mjs modele --rachunek <projekt> <zadanie>` | rachunek zadania według etapów i modeli, wszystkie przebiegi | 0 |

`--sprawdz` i uruchamianie zadań wymagają zalogowanego Claude Code i `npm install` w `orchestrator/sdk`. Pierwsze trzy polecenia działają w świeżej kopii bez instalowania czegokolwiek.

## Gdzie to jest w kodzie

| Plik | Co robi |
|---|---|
| `routing/modele.json` | reguły klasy ryzyka, modele pomocnicze, tabela ról |
| `sdk/modele.mjs` | liczenie klasy, dobór wiersza, sprawdzanie par, kontrola po sesji, rachunek |
| `sdk/modele.test.mjs` | osiem testów bez modelu |
| `sdk/workflow.mjs` | silnik: sprawdzenie par przed startem, kontrola po sesji, zatrzymanie po budżecie |
| `scripts/doctor.mjs` | pilnuje braku `fallbackModel` i braku pola `model` w kartach ról |
| `docs/decisions/0023-routing-modeli.md` | decyzje, ograniczenia i wyniki prób |

## Co wyszło

Wszystkie kwoty to szacunki liczone po stronie klienta, z pojedynczych przebiegów.

| Próba | Wynik | Koszt | Dowód |
|---|---|---|---|
| sprawdzenie par w zwykłym terminalu | 0 z 3: w rachunku każdej sesji `claude-haiku-5-5` za 0,0001 USD, o który nikt nie prosił | 0,29 USD | nagranie w filmie |
| po dopisaniu modelu pomocniczego | 3 z 3 | 0,01 USD | nagranie w filmie |
| `claude-opus-4-6` z poziomem `xhigh` | sesja działa bez ostrzeżenia, hak zapisał `high`; para oznaczona jako zła | 0,02 USD (cztery pary) | `demo/sprawdzenie-par.json` |
| zadanie z tą tabelą | odmowa przed startem, bez kosztu | 0 | nagranie w filmie |
| ZWROTYB-2 (limit kwoty, klasa wysoka) | analiza i testy na sonnecie, implementacja i review na opusie; bramki 6 × PASS, 12 testów; review: `POPRAWKI`, jedna uwaga potwierdzona testem | 1,66 USD | `demo/checkpoint-ZWROTYB-2.json`, `demo/rachunek-ZWROTYB-2.txt` |
| ZWROTYB-4 z budżetem analizy 0,01 USD | `error_max_budget_usd` po pierwszej turze, bez ponowienia | 0,036 USD | `demo/checkpoint-ZWROTYB-4.json`, `demo/rachunek-ZWROTYB-4.txt` |
| ZWROTYB-3 (zmiana komunikatu) pięć razy | 1 i 2 na haiku: zatrzymane; 3: zatrzymane przez kontrolę wysiłku; 4 na `sonnet/low`: gotowe; 5 na samym opusie: zatrzymane | 0,08 · 0,01 · 0,13 · 0,85 · 0,97 USD | `demo/rachunek-ZWROTYB-3.txt` i checkpointy przebiegów |
| testy reguł i doctor | 8 z 8, PASS 100 · WARN 0 · FAIL 0 | 0 | `demo/testy-regul.txt`, `demo/doctor-0.23.7.txt` |

Rachunek ZWROTYB-2 według modeli: opus 1,17 USD (implementacja i dwa review), sonnet 0,49 USD (analiza i testy), haiku w tle 0,0034 USD.

## Stan projektu `zwroty-backend` w tagu E023

- Test wymagania ZWROTYB-2 (`limit zwrotu 10000 zł`) jest w repozytorium i jest **czerwony celowo**: `.\mvnw.cmd test` kończy się jednym niezaliczonym testem.
- Zmiana developera nie jest zacommitowana, bo review zakończyło się werdyktem `POPRAWKI`. Leży w `demo/zwrotyb-2-implementacja.diff` (jeden plik, pięć linii).
- Uwaga z review: kwota zapisana z ogromnym wykładnikiem (np. `1E+999999999`) przekracza limit, ale budowanie komunikatu błędu przez `toPlainString()` kończy się brakiem pamięci i odpowiedzią 500 zamiast 400. Naprawa prowadzona przez fabrykę to temat E026.

## Czego to nie załatwia

- Reguły klasy ryzyka to wyrażenia regularne. Zadanie opisane innymi słowami dostanie klasę `srednie`.
- Wysiłek sesji znamy tylko z haków. Wiadomość `init` go nie podaje.
- Budżet zatrzymuje sesję dopiero po przekroczeniu (budżet 0,01 USD, rachunek 0,036 USD).
- Limit modelu pomocniczego 0,005 USD jest hipotezą z kilkunastu sesji.
- To samo review dało raz zero uwag, raz jedną potwierdzoną. Jedno przejście review nie jest dowodem.
- Pięć przebiegów jednego zadania nie mówi, który model jest lepszy. W przebiegu piątym o wyniku zdecydowało brakujące wymaganie, a nie cena modelu.

Źródła: [Model configuration](https://code.claude.com/docs/en/model-config), [Environment variables](https://code.claude.com/docs/en/env-vars), [Agent SDK: TypeScript](https://code.claude.com/docs/en/agent-sdk/typescript), [Cost tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking), [Effort](https://platform.claude.com/docs/en/build-with-claude/effort).
