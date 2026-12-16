# E021 · Independent Multi-Agent Review

Level 2 · Professional · moduł M48 · kod: `orchestrator/` @ tag `E021` (wydania `v0.21.0`–`v0.21.2`), `projects/platnosci-demo` @ tag `E021`

## O czym jest odcinek

Metoda `zwroc` przechodzi 14 testów i bramki jakości, a ma dwa błędy. Trzech reviewerów ocenia ją niezależnie, a każda ich uwaga musi się obronić testem. Oba błędy są podłożone ręcznie.

| Linia | Błąd | Kryterium |
|---|---|---|
| 79 | `removeIf` usuwa wszystkie płatności o tej kwocie zamiast jednej | 2 |
| 80 | `BigDecimal.equals` porównuje też skalę, więc `100.0` nie pasuje do `100.00` | 3 |

## Jak to działa

1. Silnik robi zamrożoną kopię projektu, bez `.git` i `.claude`.
2. Kod składa zlecenie: wymaganie, kryteria, lista zmienionych plików i diff. Raportu autora tam nie ma.
3. Trzy sesje ruszają równolegle, każda z jednym pytaniem (soczewką). Mają tylko `Read`, `Grep` i `Glob`, i tylko w kopii.
4. Walidator pisze test do każdej uwagi, a silnik go uruchamia.
5. Werdykt liczy kod. Nikt nie głosuje.

| Wynik testu | Status uwagi | Co dalej |
|---|---|---|
| czerwony na asercji | `POTWIERDZONA` | jedna wystarczy, żeby zatrzymać zadanie |
| zielony | `OBALONA` | uwaga odpada |
| testu nie ma albo się nie kompiluje | `DO_CZLOWIEKA` | `--rozstrzygnij U5=odrzucona` |

## Gdzie to jest w kodzie

| Plik | Co robi |
|---|---|
| `review/review.json` | soczewki, prompty reviewera i walidatora, limity |
| `sdk/review.mjs` | kopia, zlecenie, sesje, testy, werdykt |
| `sdk/workflow.mjs`, `workflows/zadanie.json` | stan `review-niezalezne` i odmowa `SAMOAKCEPTACJA` |
| `docs/decisions/0021-niezalezne-review.md` | dlaczego tak |

## Co wyszło

| Przebieg | Wynik | Koszt | Dowód |
|---|---|---|---|
| podłożony diff, trzy soczewki | 7 uwag: 6 potwierdzonych w 2 miejscach, 1 do człowieka (kwota `null`) | 1,00 USD | `demo/podlozony-review.txt` |
| fałszywa uwaga podłożona przez człowieka | obalona | 0,14 USD | `demo/falszywa-uwaga.txt` |
| reviewer czyta raport developera | odmowa: odczyt poza kopią zmiany | poniżej 0,01 USD | `demo/neg-odczyt-raportu.txt` |
| developer w roli reviewera | `SAMOAKCEPTACJA`, żadna sesja nie ruszyła | 0 | `demo/neg-samoakceptacja.txt` |
| zmiana pliku w trakcie review | `NIEWAZNE` | poniżej 0,01 USD | `demo/neg-zmiana-w-trakcie.txt` |
| zadanie PLAT-8 od analizy do review | gotowe, 3 review bez uwag | 5,34 USD z dwiema nieudanymi próbami | `demo/plat8-koszt.txt` |
| ćwiczenie z czwartą soczewką | 8 uwag, wszystkie potwierdzone, te same 2 miejsca | 1,17 USD | `demo/cwiczenie-czwarta-soczewka.txt` |

## Czego to nie załatwia

- Wszyscy reviewerzy to ten sam model. Zgodność ich głosów nie jest dowodem.
- Pokazujemy pojedyncze przebiegi, więc nie wynika z nich, jak często reviewerzy mają rację.
- Walidacja testem działa na razie tylko dla Javy.
- Brak uwag nie oznacza kodu bez błędów.

Źródła: [Code Review](https://code.claude.com/docs/en/code-review), [Best practices](https://code.claude.com/docs/en/best-practices), [Subagents](https://code.claude.com/docs/en/sub-agents).
