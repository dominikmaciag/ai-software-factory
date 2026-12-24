# Ćwiczenie E023: trzy zadania z twojego projektu

Koszt: 0 USD, model nie pracuje. Potrzebujesz Node i Gita. Niczego nie instalujesz.

## 1. Pobierz kod

```powershell
git clone --branch E023 https://github.com/dominikmaciag/ai-software-factory.git asf-cwiczenie
cd asf-cwiczenie/orchestrator
```

## 2. Sprawdź klasę ryzyka trzech własnych zadań

Wpisz treść trzech prawdziwych zadań ze swojego projektu, tak jak są zapisane w Jirze albo na tablicy.

```powershell
node scripts/asf.mjs modele "PROJ-1: treść pierwszego zadania"
```

Program wypisze klasę ryzyka, powód (które słowo zadecydowało) i wiersz tabeli dla każdej roli. Zadanie, do którego nie pasuje żadna reguła, dostaje klasę `SREDNIE`.

Zapisz dla każdego zadania: jaką klasę dał program i jaką dałbyś sam.

## 3. Dopisz własną regułę

Otwórz `routing/modele.json` i dopisz słowo ze swojej domeny do reguły, która do niego pasuje. Przykład: w sklepie z rezerwacjami słowo `rezerwacj` w regule klasy `wysokie`.

```powershell
code routing\modele.json
```

Uruchom punkt 2 jeszcze raz dla zadania, które zawiera to słowo.

## 4. Uruchom testy reguł i sprawdź tabelę

```powershell
node --test sdk/modele.test.mjs
```

```powershell
node scripts/asf.mjs modele --check
```

Osiem testów ma przejść, a kontrola tabeli ma wypisać `tabela ok`.

## 5. Oceń wynik

1. Które z twoich zadań dostało klasę inną, niż dałbyś sam? Dlaczego?
2. Jakie słowo w treści zadania o niskim ryzyku mogłoby przypadkiem podnieść klasę do wysokiej? Spróbuj: `"PROJ-9: Popraw literowke w etykiecie Kwota"`.
3. Dlaczego klasa domyślna to `srednie`, a nie `niskie`?
4. Czego to ćwiczenie nie sprawdziło? (Podpowiedź: czy sesja naprawdę pracuje na modelu z tabeli. Do tego służy `modele --sprawdz`, które uruchamia prawdziwe sesje i kosztuje.)

Nasz wynik z czystej kopii jest w `demo/cwiczenie-czysta-kopia.txt`.
