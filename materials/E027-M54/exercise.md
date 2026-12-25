# Ćwiczenie E027: policz odcisk u siebie

Koszt: 0 USD, model nie pracuje. Potrzebujesz tylko Gita i PowerShell (w Bashu polecenia są w ramce na końcu). Fabryka nie jest potrzebna do części pierwszej; część druga używa kodu z tagu `E027` i samego Node. Całość zajmuje około dziesięciu minut.

Odcisk akceptacji z filmu to trzy wartości (`kod`, `wymagania`, `reguly`) i pełny skrót drzewa Gita. Wszystkie cztery biorą się z jednego źródła: Git potrafi policzyć jeden skrót z treści wszystkich plików w katalogu, także tych niezacommitowanych. Ten skrót policzysz sam.

## Część 1. Skrót drzewa w dowolnym repozytorium

Wejdź do dowolnego repozytorium Gita, w którym możesz zmienić jeden plik. Najlepiej do kopii albo do pustego repozytorium z dwoma plikami.

### 1. Policz skrót

```powershell
$env:GIT_INDEX_FILE = ".git/odcisk.idx"; git add -A; git write-tree
Remove-Item Env:GIT_INDEX_FILE
```

Wynik to 40 znaków. Zmienna `GIT_INDEX_FILE` każe Gitowi użyć osobnego pliku indeksu, więc Twój prawdziwy indeks (to, co masz przygotowane do commita) zostaje nietknięty. Sprawdź to: `git status` pokazuje to samo co przed poleceniem. Drugą linię wykonaj zawsze, inaczej następne polecenia Gita w tym oknie będą pracować na pliku `odcisk.idx`.

### 2. Zmień jeden znak i policz jeszcze raz

Dopisz jeden znak w dowolnym pliku, zapisz i powtórz oba polecenia z kroku 1. Wynik jest inny.

Cofnij zmianę (usuń ten znak, zapisz) i policz trzeci raz. Wynik jest taki sam jak w kroku 1. Na tym opiera się powrót akceptacji bez sesji: odcisk nie pamięta, że coś się po drodze zmieniało.

### 3. Porównaj z drzewem commita

Zrób commit wszystkich plików i zapytaj Gita o drzewo tego commita:

```powershell
git add -A; git commit -m "proba odcisku"
git rev-parse "HEAD^{tree}"
```

Wartość jest taka sama jak skrót policzony tuż przed commitem. Tak działa `asf zatwierdz` z filmu: porównuje drzewo, które zostało sprawdzone, z drzewem commita, który właśnie zrobił.

### Oczekiwany wynik

Przebieg z czystego repozytorium (Git 2.35.1, PowerShell 5.1) jest w `demo/cwiczenie-czysta-kopia.txt`:

```
krok 1  odcisk drzewa                 dbefde787f7324f37b3b7855c06539fee4893a6f
krok 2  po zmianie jednego znaku      26f27e413494030f4148530ba97ce5d600117158
krok 2  po cofnieciu zmiany           dbefde787f7324f37b3b7855c06539fee4893a6f
krok 3  odcisk przed commitem         b9f1897635ea319c284b61c2e9f77560374548e2
krok 3  git rev-parse HEAD^{tree}     b9f1897635ea319c284b61c2e9f77560374548e2
```

Twoje wartości będą inne, bo masz inne pliki. Ma się zgadzać układ: druga wartość inna niż pierwsza, trzecia równa pierwszej, czwarta równa piątej.

## Część 2. Reguły świeżości bez modelu

```powershell
git clone --branch E027 https://github.com/dominikmaciag/ai-software-factory.git asf-cwiczenie
cd asf-cwiczenie/orchestrator
node --test sdk/swiezosc.test.mjs
```

Dwadzieścia dwa testy, wszystkie zielone, bez `npm install`. Przeczytaj nazwy: każda to jedna reguła z filmu. Znajdź trzy:

1. test o tym, że inne drzewo przy tych samych trzech wartościach (zmiana w `README.md`) niczego nie unieważnia;
2. test o powrocie akceptacji, gdy wraca odcisk;
3. test „kto zapisał”, który powstał po błędzie znalezionym przy nagrywaniu odcinka.

Potem otwórz `swiezosc/reguly.json` i odpowiedz bez uruchamiania czegokolwiek: do której wartości trafi nowy plik `docs/wymagania.md`, do której `pom.xml`, a do której `.claude/settings.json`? Od którego kroku zadanie pójdzie ponownie po zmianie każdego z nich? Odpowiedzi są na końcu.

## Część 3. Odczytaj historię zadania z filmu

W `materials/E027-M54/demo/` leży końcowy zapis zadania MAG-8 (`checkpoint-MAG-8.koniec.json`). Znajdź w nim:

- `akceptacje[0].odcisk`: trzy wartości i drzewo;
- `uniewaznienia`: trzy wpisy. Który powstał po zmianie wersji fabryki, który przez błąd przypisania, a który już po poprawce? Rozpoznasz je po polu `zapisal` przy pliku;
- `zatwierdzenie`: commit i drzewo. Porównaj drzewo z `akceptacje[0].odcisk.drzewo`;
- `koszt_dodatkowy`: ile kosztowała runda, którą wywołał błąd.

## To samo w Bashu

```bash
GIT_INDEX_FILE=.git/odcisk.idx git add -A && GIT_INDEX_FILE=.git/odcisk.idx git write-tree
git rev-parse 'HEAD^{tree}'
```

## Odpowiedzi do części 2

- `docs/wymagania.md` → `wymagania` (wzorzec `docs/**`); zadanie wraca do analizy.
- `pom.xml` → `kod` (nie ma go na żadnej liście); zadanie wraca do bramek.
- `.claude/settings.json` → `reguly` (wzorzec `.claude/**`); zadanie wraca do bramek.
