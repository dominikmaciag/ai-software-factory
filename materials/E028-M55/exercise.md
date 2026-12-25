# Ćwiczenie E028: zepsuj definicję i zobacz, kto to zauważy

Koszt: 0 USD, model nie pracuje. Potrzebujesz tylko Node i Gita. Nie instalujesz niczego (`npm install` nie jest potrzebne) i nie uruchamiasz Mavena. Całość zajmuje około dziesięciu minut.

## 1. Pobierz kod

```powershell
git clone --branch E028 https://github.com/dominikmaciag/ai-software-factory.git asf-cwiczenie
cd asf-cwiczenie/orchestrator
```

## 2. Uruchom testy reguł definicji

```powershell
node --test sdk/dod.test.mjs
```

Dwadzieścia jeden testów, wszystkie zielone, poniżej sekundy. Przeczytaj nazwy: każda to jedna reguła z filmu. Znajdź test, który mówi, że jedna otwarta sprawa wystarcza do wyniku `NIEUKONCZONE`, test o sesji agenta, która nie może zamknąć sprawy, i test o słowie „brak” w linii `BLOKADY:`.

## 3. Sprawdź spójność definicji

```powershell
node sdk/dod.mjs --check
```

Jedna linia: trzy definicje, a przy `zadanie` dwanaście warunków (kryteria 2, raporty 8, blokery 2). Otwórz `dod/zadanie.json` i policz je sam. Każdy warunek ma pole `typ`. Lista dozwolonych typów jest w `sdk/dod.mjs`, nie w pliku definicji.

## 4. Zepsuj definicję

W `dod/zadanie.json` zmień w warunku `kryteria-policzone` wartość `"typ": "liczba-kryteriow"` na `"typ": "na-oko"` i sprawdź jeszcze raz:

```powershell
node sdk/dod.mjs --check
```

Oczekiwany wynik (kod wyjścia 1):

```
dod: dod/zadanie.json (java-spring): kryteria-policzone: nieznany typ na-oko
dod: dod/zadanie.json (angular): kryteria-policzone: nieznany typ na-oko
```

Definicji nie da się rozszerzyć o warunek, którego program nie umie policzyć. Cofnij zmianę:

```powershell
git checkout dod/zadanie.json
```

## 5. Przeczytaj rejestr spraw z filmu

Otwórz `../materials/E028-M55/demo/blokery.jsonl`. To plik tylko dopisywany: szesnaście linii, osiem zdarzeń `otwarty` i osiem `zamkniety`. Odpowiedz z pliku:

- które sprawy otworzył silnik po przyjęciu analizy, którą hook z raportu roli, a którą człowiek (pole `zrodlo`),
- co dokładnie napisał developer w sprawie `R1` i czy zgadza się to z późniejszą decyzją kierownika,
- ile różnych powodów ma osiem decyzji i które trzy sprawy dostały ten sam.

## 6. Porównaj dwa protokoły odbioru

`demo/ocena-nieukonczone.md` powstał po przebiegu, `demo/ocena-gotowe.md` po decyzjach. Znajdź jedyny warunek, który zmienił wynik, i sprawdź w obu plikach wartość przy warunku `jedna-wersja`: drzewo kodu jest to samo.

## Pytania

1. Analityk może oddać pustą listę założeń i schemat raportu to przepuści. Co w twoim zespole pełni dziś rolę takiej listy i kto ją czyta?
2. Powód decyzji musi mieć co najmniej dziesięć znaków. Program nie sprawdza, czy jest prawdziwy. Czy wymaganie powodu ma mimo to sens? Co zobaczysz w rejestrze po pół roku?
3. Trzy sprawy (`C1`, `Z2`, `R1`) dotyczyły tego samego pytania i dostały jedną odpowiedź. Kiedy wspólny powód dla kilku spraw jest uczciwy, a kiedy jest skrótem?
4. Decyzja kierownika jest w rejestrze, ale nie ma do niej testu. Jak zapisałbyś ją jako wymaganie, żeby następne zadanie nie mogło jej po cichu zmienić?
5. Czego to ćwiczenie nie sprawdziło? (Podpowiedź: przebiegu z modelem, hooka `Stop` w sesji ręcznej i samego zamykania spraw. Do tego służą `node scripts/asf.mjs run --workflow` i `node scripts/asf.mjs blokery`, które wymagają skonfigurowanego projektu, a pierwsze z nich kosztuje.)

Nasz wynik kroków 2–4 z czystej kopii wydania jest w `demo/cwiczenie-czysta-kopia.txt`.
