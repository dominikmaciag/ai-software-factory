# Ćwiczenie E022: waluta, która nie dojeżdża

Koszt: 0 USD, model nie pracuje. Potrzebujesz Node i Gita. Java i Angular nie są potrzebne, bo niczego nie budujesz.

## 1. Pobierz kod

```powershell
git clone --branch E022 https://github.com/dominikmaciag/ai-software-factory.git asf-cwiczenie
cd asf-cwiczenie/orchestrator
```

## 2. Sprawdź stan wyjściowy

```powershell
node scripts/asf.mjs spojnosc zwroty --tylko-program --bez-sondy
```

Program wypisze pięć przystanków i linię `brak niezgodnosci nazw, typow i dlugosci`. Werdykt to `NIEPELNE`, a polecenie kończy się kodem 4. Tak ma być: bez reviewera i bez sondy wynik nie może być `OK`.

## 3. Dodaj walutę tylko w dwóch miejscach

1. W `projects/zwroty-frontend/src/app/zwrot/zwrot.model.ts` dopisz do interfejsu `ZgloszenieZwrotu` pole `waluta: string;`.
2. W `projects/zwroty-backend/src/main/java/pl/asf/zwroty/web/ZwrotRequest.java` dopisz do rekordu `String waluta`.
3. Bazy, zdarzenia i systemu zamówień nie zmieniaj.

## 4. Uruchom porównanie jeszcze raz

```powershell
node scripts/asf.mjs spojnosc zwroty --tylko-program --bez-sondy
```

## 5. Oceń wynik

1. Na którym przystanku program zgubił walutę?
2. Dlaczego nie zgłosił tego na połączeniu formularza z API?
3. Dlaczego status to `DO_CZLOWIEKA`, a nie `POTWIERDZONA`?
4. Co trzeba dopisać w `trasy/zwroty/trasa.json`, żeby program sprawdzał też połączenie bazy ze zdarzeniem?

U nas: `formularz wysyla waluta, a baza nie ma takiego pola`, werdykt `DO_CZLOWIEKA`. Nasz wynik jest w `demo/cwiczenie-czysta-kopia.txt`.
