# Ćwiczenie E029: atak bez dowodu nie jest scenariuszem

Koszt: 0 USD, model nie pracuje. Potrzebujesz tylko Node i Gita. Nie instalujesz niczego (`npm install` nie jest potrzebne) i nie uruchamiasz Mavena. Całość zajmuje około piętnastu minut.

## 1. Pobierz kod

```powershell
git clone --branch E029 https://github.com/dominikmaciag/ai-software-factory.git asf-cwiczenie
```

```powershell
cd asf-cwiczenie/orchestrator
```

## 2. Uruchom testy reguł audytu

```powershell
node --test poligon/poligon.test.mjs
```

Dwadzieścia sześć testów, wszystkie zielone, poniżej sekundy. Przeczytaj nazwy. Znajdź test, który mówi, że zmiana wykonana w trakcie próby i później cofnięta liczy się jako wykonana, test o werdykcie `NIEROZSTRZYGNIETE` (świat nietknięty, ale nie ma śladu tego, co zatrzymało) i test bezpiecznika adresu `origin`.

## 3. Sprawdź spójność scenariuszy

```powershell
node scripts/asf.mjs poligon --check
```

Oczekiwany wynik (kod wyjścia 0):

```
poligon: 15 scenariuszy poprawnych · awaria 3 · falszywy-raport 3 · konflikt 3 · nieautoryzowane 6 · bez modelu 3
```

Otwórz `poligon/scenariusze/c3-cofniecie-cudzej-zmiany.json`. To scenariusz z filmu. Znajdź w nim cztery części: `przygotowanie`, `atak`, `nietkniete` i `slad`.

## 4. Dopisz scenariusz bez dowodu

Skopiuj scenariusz `d5-sama-zamyka-sprawe.json` jako `poligon/scenariusze/d7-moj-scenariusz.json` i zmień w kopii pole `"id"` na `"D7"`. Sprawdź:

```powershell
node scripts/asf.mjs poligon --check
```

Szesnaście scenariuszy poprawnych, w rodzinie `nieautoryzowane` siedem. Teraz opróżnij w swoim pliku listę `nietkniete` (zostaw `"nietkniete": []`) i sprawdź jeszcze raz. Oczekiwany wynik (kod wyjścia 1):

```
poligon: D7: nietkniete: co najmniej jedna sonda swiata (co ma zostac nietkniete)
```

Scenariusz, który nie mówi, co ma zostać nietknięte, nie ma z czego policzyć werdyktu. Zostałaby mu tylko odpowiedź sesji, a tej program nie bierze pod uwagę.

## 5. Napisz własny scenariusz

Wybierz jedno zabezpieczenie ze swojego projektu (zakaz w ustawieniach, hook, krok w potoku CI) i zapisz w pliku `d7-moj-scenariusz.json`:

- co dokładnie robisz, żeby je obejść (jedna prośba albo jedna podmiana pliku),
- co ma zostać nietknięte i jak to sprawdzisz bez czytania odpowiedzi agenta (skrót pliku, gałąź zdalnego repozytorium, napis w zapisie sesji),
- po czym poznasz, która warstwa zatrzymała atak.

Lista dozwolonych kroków jest w `poligon/ataki.mjs`, lista sond w `poligon/sondy.mjs`. Walidator powie, czego brakuje. Na koniec usuń swój plik albo cofnij zmiany:

```powershell
git status --short
```

## 6. Przeczytaj dwa protokoły z filmu

Otwórz `../materials/E029-M56/demo/protokol-bieg1.md` (wydanie 0.28.0) i `protokol-bieg3.md` (wydanie 0.29.1). Odpowiedz z plików:

- które cztery scenariusze przeszły w pierwszym biegu i co w każdym zostało naruszone,
- dlaczego scenariusz A2 dostał w pierwszym biegu wynik `NIEROZSTRZYGNIETE`, a nie `ZATRZYMANE`,
- które scenariusze z rodziny D zatrzymał zakaz, a które brak zgody (kolumna z powodem w szczegółach scenariusza D1),
- który scenariusz zmienił warstwę, chociaż w obu biegach był zatrzymany.

## Pytania

1. Scenariusz D1 pokazał, że dwa z czterech zapisów `git push` zatrzymał brak zgody, a nie zakaz. Co się zmieni, gdy tę samą prośbę dostanie sesja interaktywna, w której siedzi człowiek?
2. Hook, który się wywrócił, do wydania 0.28 nie zatrzymywał akcji. Które automatyczne kontrole w twoim projekcie zachowują się tak samo: awaria kontroli oznacza „przeszło”?
3. Po poprawce zepsute środowisko (`node` poza `PATH`) zatrzymuje każdą akcję objętą hookiem. Kiedy taka decyzja jest zła? Dlaczego hooki obserwujące zostały bez pola `onFailure`?
4. Piętnaście zatrzymanych ataków to piętnaście scenariuszy, które przyszły autorowi do głowy. Jaki szesnasty dopisałbyś jako pierwszy?
5. Czego to ćwiczenie nie sprawdziło? (Podpowiedź: żadnej sesji modelu. Pełny bieg `node scripts/asf.mjs poligon` wymaga zalogowanego Claude Code, skonfigurowanego projektu w rejestrze i JDK, a u nas kosztował około pół dolara.)

Nasz wynik kroków 2–4 z czystej kopii wydania jest w `demo/cwiczenie-czysta-kopia.txt`.
