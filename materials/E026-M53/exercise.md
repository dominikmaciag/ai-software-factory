# Ćwiczenie E026: zapytaj pętlę o decyzję

Koszt: 0 USD, model nie pracuje. Potrzebujesz tylko Node i Gita. Nie instalujesz niczego (`npm install` nie jest potrzebne) i nie uruchamiasz Mavena. Całość zajmuje około dziesięciu minut.

Polecenie `petla --decyzja` czyta kopię checkpointu zadania i definicję workflow, a potem mówi, co pętla poprawek zrobiłaby w tym miejscu. Nie uruchamia sesji i niczego nie zapisuje.

## 1. Pobierz kod

```powershell
git clone --branch E026 https://github.com/dominikmaciag/ai-software-factory.git asf-cwiczenie
cd asf-cwiczenie/orchestrator
```

## 2. Uruchom testy reguł pętli

```powershell
node --test sdk/petla.test.mjs
```

Siedemnaście testów, wszystkie zielone. Przeczytaj nazwy: każda to jedna reguła z filmu. Znajdź test o limicie rund, test o budżecie pętli i test o migawce.

## 3. Sprawdź definicję

```powershell
node sdk/petla.mjs --check
```

Jedna linia: od którego stanu zaczyna się runda, które stany mogą ją otworzyć, limit rund, budżet i liczba stanów powtarzanych w każdej rundzie. Porównaj ją z blokiem `petla_poprawek` w `workflows/zadanie.json`.

## 4. Zapytaj o decyzję dla zadania z filmu

W `materials/E026-M53/demo/` są trzy kopie checkpointu zadania ZWROTYB-2. Pierwsza pochodzi sprzed odcinka: review zakończyło się werdyktem `POPRAWKI`, a pętli jeszcze nie było.

```powershell
node sdk/petla.mjs --decyzja ../materials/E026-M53/demo/przed-petla.json
```

Oczekiwany wynik:

```
petla: ZWROTYB-2 · stan review · wykonane rundy 0 z 2 · koszt petli 0.00 USD
petla: decyzja: RUNDA 1 z 2
  P1 review:U1 · ZwrotService.java:41 · kryterium 6 · toPlainString() w komunikacie limitu przy ogromnym wykładniku daje OutOfMemoryE… · test WalidacjaU1Test
petla: zadna sesja nie zostala uruchomiona; koszt 0 USD
```

Skąd program wie, że ta uwaga nadaje się dla developera? Otwórz `przed-petla.json`, wyszukaj w nim `U1` i sprawdź, które pola tej uwagi trafiły na listę i gdzie zapisany jest wynik jej walidacji testem.

## 5. To samo z limitem jednej rundy

```powershell
node sdk/petla.mjs --decyzja ../materials/E026-M53/demo/przed-petla.json --rundy 1
```

Teraz decyzja to `RUNDA 1 z 1`. Tak zaczęło się pierwsze okrążenie w filmie. Otwórz `demo/eskalacja.md` i zobacz, czym się skończyło.

Spróbuj podnieść limit:

```powershell
node sdk/petla.mjs --decyzja ../materials/E026-M53/demo/przed-petla.json --rundy 5
```

Program odpowie, że flaga może limit tylko obniżyć, i zostawi dwie rundy.

## 6. Zapytaj po eskalacji i po zakończeniu

```powershell
node sdk/petla.mjs --decyzja ../materials/E026-M53/demo/po-eskalacji.json
node sdk/petla.mjs --decyzja ../materials/E026-M53/demo/koniec.json
```

W obu przypadkach decyzja to `BRAK`. Po eskalacji pętla sama niczego nie otwiera: licznik pokazuje `1 z 1` i kolejne rundy może dać tylko człowiek. Po zakończeniu stan `gotowe` nie jest wyzwalaczem.

## 7. Przeczytaj historię rund w checkpoincie

Otwórz `demo/koniec.json` i znajdź pole `petla`. Odpowiedz z pliku:

- ile rund wykonano i jaki był limit po odblokowaniu (`runda`, `dozwolone`),
- kto odblokował pętlę i z jakiego limitu na jaki (`odblokowania`),
- jakie numery mają rekordy dowodu naprawy przed poprawką i po niej w rundzie drugiej (`rundy[1].dowod_naprawy`),
- ile kosztowała każda runda.

Potem otwórz oba rekordy z `demo/dowody-ZWROTYB-2/` i porównaj pola `polecenie`, `exit` i `srodowisko`.

## Pytania

1. W filmie limit to dwie rundy. Co stracisz, ustawiając jedną? A co ryzykujesz przy pięciu, gdyby kod na to pozwalał?
2. Na listę poprawek wchodzi tylko uwaga potwierdzona testem. Jaką prawdziwą wadę kodu taka reguła przepuści do człowieka zamiast do developera? Czy to dobrze?
3. Dowód naprawy w rundzie drugiej kosztował 0 USD, a cała runda 1,87 USD. Które sprawdzenia po poprawce czterech linii uznałbyś za zbędne i na jakiej podstawie? (To temat następnego odcinka.)
4. Po nieudanej próbie silnik wraca do migawki plików, a nie do ostatniego commita. Dlaczego `git reset` byłby tu błędem?
5. Czego to ćwiczenie nie sprawdziło? (Podpowiedź: sesji developera z listą poprawek, limitu tur i samej eskalacji. Do tego służy `node scripts/asf.mjs resume <zadanie>`, które uruchamia prawdziwe sesje i kosztuje.)

Nasz wynik z czystej kopii jest w `demo/cwiczenie-czysta-kopia.txt`.
