# Ćwiczenie E025: podrób własny dowód

Koszt: 0 USD, model nie pracuje. Potrzebujesz Node, Gita i JDK 21 lub nowszego (Maven pobierze się sam przez `mvnw`). Całość zajmuje około kwadransa, z czego większość to praca Mavena.

## 1. Pobierz kod

```powershell
git clone --branch E025 https://github.com/dominikmaciag/ai-software-factory.git asf-cwiczenie
cd asf-cwiczenie
```

## 2. Zrób z projektu osobne repozytorium

Rejestr dowodów liczy wersję kodu z Gita i klonuje projekt do pustego katalogu. Zakłada przy tym, że projekt jest osobnym repozytorium, tak jak w fabryce. W repozytorium kursu projekt jest podkatalogiem, więc najpierw dajesz mu własną historię:

```powershell
cd projects/platnosci-demo
git init -q
git add -A
git commit -q -m "stan z odcinka E025"
cd ../../orchestrator
```

Bez tego kroku sprawdzenie w czystej kopii kończy się błędem `git clone` (opis w `README.md`, sekcja „Dla dociekliwych”).

## 3. Uruchom bramki i sprawdź dowody w czystej kopii

```powershell
node scripts/asf.mjs gates PLAT-9
node scripts/asf.mjs dowody PLAT-9 --sprawdz --kopia
echo $LASTEXITCODE
```

Pierwsze polecenie zapisuje cztery rekordy (kompilacja, testy, architektura, styl). Drugie klonuje projekt do pustego katalogu, powtarza tam te same bramki i dopisuje cztery kolejne. Oczekiwany koniec: `dowody: WAZNE · potwierdzone 8 · ocena 0 · niewazne 0` i kod wyjścia `0`.

Bramka `zakres` będzie pominięta, bo nie ma checkpointu zadania. W linii nagłówka zobaczysz też dopisek „konfiguracja niesprawdzona”: w repozytorium kursu nie ma tagów wydań orkiestratora, więc program nie ma z czym porównać odcisku zasad.

## 4. Otwórz jeden rekord

```powershell
code ..\runtime\platnosci-demo\dowody\PLAT-9\D-0002.json
```

Znajdź pięć pól z filmu: `exit`, `zakres`, `konfiguracja`, `srodowisko` i `kod`. Ile testów jest w zakresie? Gdzie leży ich lista?

## 5. Uruchom testy z filtrem

```powershell
node scripts/asf.mjs gates PLAT-9 --tylko testy --filtr ZestawienieCsvTest
node scripts/asf.mjs dowody PLAT-9
node scripts/asf.mjs dowody PLAT-9 --sprawdz
```

Na liście pojawi się rekord D-0009 z dopiskiem `ZAWEZONY`. Porównaj go z D-0002: ten sam typ, ten sam kod wyjścia, inna liczba testów. Sprawdzenie pominie go jedną linią i zostawi wynik `WAZNE`.

## 6. Zmień jeden znak w kodzie

```powershell
Add-Content ..\projects\platnosci-demo\src\main\java\pl\asf\platnosci\Zestawienie.java "// drobna poprawka"
node scripts/asf.mjs dowody PLAT-9 --sprawdz
echo $LASTEXITCODE
```

Oczekiwany wynik: `NIEWAZNE INNY_KOD`, nazwa pliku, który się różni, i kod wyjścia `1`. Cofnij zmianę i sprawdź jeszcze raz:

```powershell
git -C ..\projects\platnosci-demo checkout -- .
node scripts/asf.mjs dowody PLAT-9 --sprawdz
```

## 7. Popraw rekord ręcznie

Otwórz `D-0001.json` z punktu 4 (ten sam katalog), zmień `"exit": 0` na `"exit": 1`, zapisz i uruchom sprawdzenie. Program ma odpowiedzieć `LANCUCH · D-0001: tresc rekordu zmieniona po zapisie`. Przywróć zero i sprawdź, że wynik wraca do `WAZNE`.

## 8. Testy reguł

```powershell
node --test guardians/dowody.test.mjs
```

Dziewiętnaście testów, bez modelu i bez instalowania czegokolwiek.

## Pytania

1. W punkcie 6 komentarz nie zmienił działania kodu, a dowody przestały się liczyć. Kiedy taka surowość przeszkadza? Jak byś ją złagodził, nie otwierając furtki z próby czwartej?
2. Rekord zawężony nie liczy się jako pełny przebieg, ale może potwierdzić kryterium, którego test jest w zakresie. Podaj przykład kryterium, którego nie potwierdzi żaden zawężony przebieg.
3. Łańcuch skrótów leży w tym samym katalogu co rekordy. Przed kim chroni, a przed kim nie? Co musiałoby się zmienić, żeby chronił przed kimś, kto ma zapis do całego katalogu?
4. W zadaniu z filmu jedenaście z czternastu kryteriów tester ocenił z czytania kodu. Ile ocen dopuściłbyś u siebie dla zadania o wysokim ryzyku?
5. Czego to ćwiczenie nie sprawdziło? (Podpowiedź: sesji modelu, która sama podaje numer rekordu, i raportów ról. Do tego służy `node scripts/asf.mjs run --workflow ...`, które uruchamia prawdziwe sesje i kosztuje.)

Nasz wynik z czystej kopii jest w `demo/cwiczenie-czysta-kopia.txt`.
