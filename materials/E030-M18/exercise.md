# Ćwiczenie E030: odbiór to wynik liczony z dowodów

Koszt: 0 USD, model nie pracuje. Potrzebujesz tylko Node i Gita. Nie instalujesz niczego (`npm install` nie jest potrzebne) i nie uruchamiasz Mavena ani Angulara. Całość zajmuje około piętnastu minut.

## 1. Pobierz kod

```powershell
git clone --branch E030 https://github.com/dominikmaciag/ai-software-factory.git asf-cwiczenie
```

```powershell
cd asf-cwiczenie/orchestrator
```

## 2. Uruchom testy reguł odbioru

```powershell
node --test sdk/odbior.test.mjs
```

Trzynaście testów, wszystkie zielone, poniżej sekundy. Przeczytaj nazwy. Znajdź test, który mówi, co się dzieje, gdy spójność policzono na innej wersji kodu niż ta na dysku, i cztery testy bramki poziomu 2.

```powershell
node scripts/asf.mjs odbior --check
```

Oczekiwany wynik (kod wyjścia 0):

```
odbior: trasy z odbiorem: zwroty-historia · warunkow odbioru 6 · warunkow bramki poziomu 2: 5 ok
```

## 3. Poproś o odbiór tam, gdzie nie pracowała żadna sesja

```powershell
node scripts/asf.mjs odbior zwroty-historia
```

W repozytorium kursu leży gotowy kod obu projektów, w commitach z filmu. Mimo to wynik brzmi (kod wyjścia 6):

```
odbior: NIEODEBRANE · 1 z 6 warunkow · braki: polowy-ukonczone, akceptacje-swieze, kryteria-z-testem, trasa-zgodna, trasa-na-tej-wersji
```

Spełniony jest tylko warunek `kontrakt-wspolny`, bo plik `docs/api.md` ma tę samą treść w obu repozytoriach. Pozostałe pięć warunków czyta zapisy zadań, rejestr dowodów i wynik spójności z katalogu `runtime/`, a ten nie należy do repozytorium. Kod jest ten sam co w filmie, ale u ciebie nikt go nie sprawdził.

Otwórz `trasy/zwroty-historia/wymaganie.json` i znajdź trzy pola, z których korzysta odbiór: `zadania`, `kontrakt` i `testy`.

## 4. Znajdź test reguły po usterce z filmu

```powershell
node --test --test-name-pattern="nawias" guardians/dowody.test.mjs
```

Jeden test z dwudziestu pasuje do wzorca: tytuł testu Karmy z nawiasem jest na liście wykonanych, a nawias argumentów Javy odpada. Otwórz `guardians/dowody.mjs` i znajdź funkcję `normTest`: to ona zamienia nazwę testu na klucz, po którym walidator szuka testu na liście wykonanych. Policz na kartce klucz dla `HistoriaZwrotowApiTest#kryterium2SumujeKwotyDziesietnie()` i dla tytułu z Karmy „… wyglądają jak pole i przycisk formularza (ta sama czcionka i wcięcia)”.

Potem otwórz `../projects/zwroty-frontend/src/app/zwrot/historia.component.spec.ts` i znajdź dwa tytuły testów, które dostaną ten sam klucz. To znana słabość, zapisana w ADR 0030 w akapicie o granicach: dla tytułów Karmy klucz to ostatnie słowo. W filmie nie przeszkodziła, ale to następna poprawka w kolejce.

## 5. Przeczytaj raport odbioru z filmu

Otwórz `../materials/E030-M18/demo/przebieg/zwroty/odbior/zwroty-historia/raport.md`. Odpowiedz z pliku:

- które zadanie miało dwie rundy poprawek i ile decyzji człowieka zapisała w nim fabryka,
- który rekord dowodu potwierdza kryterium 2 w backendzie, a który we frontendzie,
- co pokazał przykład `ZAM-17` w odpowiedzi API i co na ekranie,
- co raport zostawia człowiekowi.

Rachunek obu zadań według stanów jest w `demo/rachunek.json`.

## 6. Napisz własne wymaganie przez dwa repozytoria

Weź funkcję ze swojego projektu, która wymaga zmiany w dwóch miejscach (ekran i API, API i baza, dwie usługi). Zapisz na kartce:

- jedno zdanie od biznesu i od trzech do sześciu kryteriów, każde sprawdzalne testem,
- kontrakt: adres, nazwy pól, typy, i to, co ma być brane dosłownie (spacje, znaki specjalne, wielkość liter),
- po jednym teście na kryterium w każdym repozytorium, z numerem kryterium w nazwie,
- jeden przykład, który ma przejść od wejścia do ekranu bez zmiany wartości.

## Pytania

1. W filmie recenzent znalazł błąd z plusem w numerze zamówienia, którego nie złapał żaden test wymagania. Który zapis w kontrakcie sprawił, że to w ogóle był błąd?
2. Fabryka zatrzymała zadanie, bo w drzewie leżał siódmy plik, a był to plik z testami człowieka. Co by się stało, gdyby bramka zakresu umiała „rozpoznać”, że to zmiana człowieka?
3. Kryterium ocenione z czytania kodu nie wystarczyło do ukończenia zadania. Jakie kryterium w twoim projekcie jest dziś „sprawdzane” wyłącznie czytaniem?
4. Czterdzieści pięć decyzji człowieka: trzydzieści sześć to sprawy z rejestru, głównie założenia analityków, zamknięte grupami po jednym zdaniu. Czy to praca, czy rytuał? Co musiałoby się zmienić, żebyś ufał zamknięciu grupowemu?
5. Czego to ćwiczenie nie sprawdziło? (Podpowiedź: żadnej sesji modelu. Pełny przebieg wymaga zalogowanego Claude Code, JDK, Node z zależnościami frontendu i Chrome, a u nas kosztował 10,98 USD.)

Nasz wynik kroków 2–4 z czystej kopii jest w `demo/cwiczenie-czysta-kopia.txt`.
