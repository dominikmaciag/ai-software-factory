# ADR 0023: Routing modeli i wysiłku (E023)

Data: 2026-12-24. Status: przyjęta.

## Kontekst

Do wydania 0.22 każda sesja silnika szła na tym samym modelu: tym z ustawień albo z opcji `--model`. Literówka w komunikacie kosztowała tyle samo co zmiana reguły o pieniądzach, a przy zadaniu ryzykownym nikt nie sprawdzał, czy pracował model, o który prosiliśmy.

Dokumentacja: model wybiera się aliasem albo pełną nazwą (`model`), poziom wysiłku opcją `effort` (`low`, `medium`, `high`, `xhigh`, `max`). Poziom nieobsługiwany przez model jest obniżany bez komunikatu. Opcja `fallbackModel` przełącza sesję na inny model, gdy główny jest przeciążony albo niedostępny. Wynik sesji podaje koszt z podziałem na modele (`modelUsage`); to szacunek liczony po stronie klienta.

## Decyzja

1. **Jedna tabela**: `routing/modele.json`. Klasa ryzyka (`niskie`, `srednie`, `wysokie`) i rola dają model, wysiłek i budżet sesji.
2. **Klasę ryzyka liczy kod** z jawnych reguł: wyrażenia dla treści zadania i dla listy plików. Numer zadania nie jest treścią. Po analizie lista plików może klasę tylko podnieść. Człowiek może ją wymusić opcją `--klasa`.
3. **Do pracy idą tylko pary sprawdzone.** `asf modele --sprawdz` uruchamia krótką prawdziwą sesję dla każdej pary model i wysiłek z tabeli i zapisuje wynik każdej pary. Silnik sprawdza pary przed startem zadania, bez kosztu, i odmawia, gdy któraś nie była sprawdzana albo nie przeszła sprawdzenia.
4. **Kontrola po każdej sesji.** Model z wiadomości `init`, modele z rachunku i wysiłek z wejścia haków muszą zgadzać się z żądanymi. Rozbieżność zatrzymuje zadanie bez ponawiania; decyduje człowiek.
5. **Bez modelu zapasowego.** Silnik nigdzie nie ustawia `fallbackModel`, a doctor tego pilnuje. Gdy model nie odpowiada, zadanie staje i mówi dlaczego.
6. **Budżet z tabeli.** Wyczerpany budżet zatrzymuje zadanie. Silnik nie ponawia próby i nie zmienia modelu na tańszy.
7. **Jawny `--model` wyłącza tabelę.** To świadomy wybór człowieka na jedno uruchomienie; silnik wypisuje to na starcie i trzyma ten model także po wznowieniu.
8. **O modelu decyduje tylko tabela.** Karta roli nie ma pola `model`; doctor zgłasza błąd, gdy je znajdzie.
9. **Historia przebiegów zostaje.** `--od-nowa` odkłada poprzedni checkpoint jako `<zadanie>.przebieg-N.json`, a `asf modele --rachunek` pokazuje wszystkie przebiegi obok siebie.
10. **Model pomocniczy ma nazwę i limit.** Claude Code sam używa małego modelu do funkcji w tle (dokumentacja zmiennych środowiskowych: model aliasu `haiku` jest „also used for background functionality”). Tabela wymienia go w `modele_pomocnicze` z limitem kosztu na sesję (0,005 USD). Każdy inny model w rachunku i każdy koszt ponad limit zatrzymują zadanie.

## Ograniczenia

- Reguły klasy ryzyka to wyrażenia regularne. Zadanie opisane innymi słowami dostanie klasę domyślną, dlatego domyślna to `srednie`, a nie `niskie`.
- Wysiłek sesji znamy tylko z haków (`Stop`, `PreToolUse`). Wiadomość `init` go nie podaje.
- Koszty są szacunkiem po stronie klienta, a budżet sesji zatrzymuje ją dopiero po przekroczeniu (budżet 0,01 USD, rachunek 0,045 USD).
- Tabela jest hipotezą. Każdą zmianę wiersza trzeba potwierdzić przebiegiem zadania, a nie tylko sprawdzeniem pary.

## Co pokazały próby (24.12.2026)

- Wiadomość `init` z opcją `effort` nie zawierała pola `effort` dla żadnego z czterech modeli. Wejście haka `Stop` podało poziom w każdej sesji.
- `claude-opus-4-6` z żądaniem `xhigh` pracował na `high`. Sesja zakończyła się sukcesem, bez żadnego komunikatu. Sprawdzenie to wykryło.
- `claude-haiku-4-5-20251001` nie obsługuje poziomów wysiłku: hak nie podał żadnego poziomu.
- Cztery pary z pierwszej tabeli przeszły sprawdzenie za 0,08 USD.
- Pierwsza tabela dawała zadaniom niskiego ryzyka model haiku. To samo zadanie (zmiana treści komunikatu) zatrzymało się trzy razy: developer na `haiku/low` oddał blokadę, tester na `haiku/low` dwa razy oddał raport bez wymaganych punktów, analityk na `haiku/medium` oddał blokadę. Razem 0,09 USD i zero wyniku. Na `sonnet/low` zadanie doszło do końca za 0,85 USD. Próba jest mała (jedno zadanie), więc to wskazówka, nie reguła.
- Karta analityka miała `model: haiku`. Przy sesji na `sonnet/low` wykonawca z karty pracował na haiku i na wysiłku `medium`: pole z karty wygrało z ustawieniem sesji i ze zmienną `CLAUDE_CODE_SUBAGENT_MODEL`, a wysiłek sesji nie przeszedł na wykonawcę. Kontrola to wykryła i zatrzymała zadanie.
- Sprawdzenie par uruchomione w zwykłym terminalu zgłosiło 0 z 3 par: w rachunku każdej sesji był `claude-haiku-5-5` za 0,0001 USD, którego nikt nie żądał. To nie model zapasowy, tylko funkcje w tle Claude Code. W kolejnych sesjach raz był, raz go nie było. Po dopisaniu go do tabeli jako modelu pomocniczego z limitem sprawdzenie dało 3 z 3. Limit 0,005 USD jest hipotezą: w próbach tło kosztowało od 0,0001 do 0,0003 USD na sesję, a wykonawca z karty na haiku 0,0052 USD.
- To samo zadanie na jednym modelu (`--model opus`) zatrzymało się na implementacji po 0,97 USD: analityk zapisał kryterium wymagające nowego testu, a developer nie edytuje testów, więc uczciwie oddał blokadę. Tę samą blokadę oddał wcześniej developer na `haiku/low`. Wniosek z pięciu przebiegów jednego zadania: o wyniku decydował brakujący test (wymaganie człowieka), a nie cena modelu. Routing nie naprawia procesu.
- Przekroczony budżet SDK zgłasza jako `error_max_budget_usd` i jednocześnie jako błąd procesu. Silnik rozpoznaje oba i nie ponawia próby.
