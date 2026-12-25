# Odbiór wymagania: Historia zwrotów zamówienia (ZWROT-30)

Trasa `zwroty-historia` · produkt zwroty · fabryka 0.30.0 · policzono 2026-12-25 08:17

**Wynik: ODEBRANE · 6 z 6 warunków**

Pracownik obsługi wpisuje numer zamówienia i widzi wszystkie zwroty tego zamówienia: kwotę i powód każdego oraz ich sumę. Backend oddaje historię pod adresem GET /api/zwroty?numerZamowienia=..., frontend pokazuje ją na ekranie pod formularzem zwrotu.

## Warunki odbioru

| Warunek | Wynik | Podstawa |
|---|---|---|
| polowy-ukonczone | SPELNIONY | zwroty-backend ZWROTYB-30 GOTOWE 12/12 · zwroty-frontend ZWROTYF-30 GOTOWE 12/12 |
| akceptacje-swieze | SPELNIONY | zwroty-backend ZWROTYB-30: akceptacja dotyczy drzewa 2080f9d5d8ea · zwroty-frontend ZWROTYF-30: akceptacja dotyczy drzewa 77ab41f8eb19 |
| kryteria-z-testem | SPELNIONY | 6 z 6 kryteriow wymagania ma zielony test w rejestrze dowodow: zwroty-backend 6 (D-0004) · zwroty-frontend 6 (D-0022) |
| kontrakt-wspolny | SPELNIONY | docs/api.md identyczny w 2 repozytoriach (skrot 2a269fd0) |
| trasa-zgodna | SPELNIONY | spojnosc OK · przyklad doszedl bez zmian: odpowiedz {"numerZamowienia":"ZAM-17","kwota":149.99,"powod":"Za mały rozmiar","pozycji":2,"suma":1… · ekran {"numerZamowienia":"ZAM-17","kwota":149.99,"powod":"Za mały rozmiar","pozycji":2,"suma":1… |
| trasa-na-tej-wersji | SPELNIONY | spojnosc policzona na tych samych wersjach: zwroty-backend 2080f9d5d8ea · zwroty-frontend 77ab41f8eb19 |

## Zadania

| Repozytorium | Zadanie | Definicja ukończenia | Testy | Review | Master review | Rundy poprawek | Decyzje człowieka | Koszt | Commit |
|---|---|---|---|---|---|---|---|---|---|
| zwroty-backend | ZWROTYB-30 | GOTOWE 12/12 | 31/0/0 D-0004 | OK, 3 sesje | ZATWIERDZONE, xhigh | 0 | zgoda 1, sprawy 11, inne 0 | 2.52 USD | czeka na zatwierdzenie |
| zwroty-frontend | ZWROTYF-30 | GOTOWE 12/12 | 18/0/0 D-0022 | OK, 3 sesje | ZATWIERDZONE, xhigh | 2 (eskalacje 2) | zgoda 1, sprawy 25, inne 7 | 8.46 USD | czeka na zatwierdzenie |

## Kryteria wymagania

| Nr | Kryterium | Testy (rekord dowodu) | Wynik |
|---|---|---|---|
| 1 | Po wpisaniu numeru zamówienia ekran pokazuje wszystkie zwroty tego zamówienia w kolejności zgłoszenia: kwotę i powód ka… | zwroty-backend: HistoriaZwrotowApiTest#kryterium1ZwracaZwrotyZamowieniaWKolejnosciZgl… (D-0004); zwroty-frontend: HistoriaComponent#kryterium 1: pyta API o zwroty wpisanego zamówienia… (D-0022) | PASS |
| 2 | Pod listą jest suma kwot. Liczy ją backend na typie dziesiętnym (149.99 + 20.00 = 169.99), ekran jej nie przelicza. | zwroty-backend: HistoriaZwrotowApiTest#kryterium2SumujeKwotyDziesietnie (D-0004); zwroty-frontend: HistoriaComponent#kryterium 2: pokazuje sumę z odpowiedzi i sam jej n… (D-0022) | PASS |
| 3 | Kwoty i suma mają zawsze dwa miejsca po przecinku: 20.00 w odpowiedzi API, 20,00 zł na ekranie. | zwroty-backend: HistoriaZwrotowApiTest#kryterium3KwotyISumaMajaDokladnieDwaMiejscaPoP… (D-0004); zwroty-frontend: HistoriaComponent#kryterium 3: pokazuje kwoty z dwoma miejscami po pr… (D-0022) | PASS |
| 4 | Zamówienie bez zwrotów: odpowiedź 200 z pustą listą i sumą 0.00, a ekran pokazuje komunikat „Brak zwrotów dla tego zamó… | zwroty-backend: HistoriaZwrotowApiTest#kryterium4PustaHistoriaToDwiescieIZero (D-0004); zwroty-frontend: HistoriaComponent#kryterium 4: pokazuje komunikat i zero, gdy zamówie… (D-0022) | PASS |
| 5 | Numer pusty albo dłuższy niż 30 znaków: API odpowiada 400 z komunikatem, a ekran nie wysyła zapytania. | zwroty-backend: HistoriaZwrotowApiTest#kryterium5OdrzucaPustyIZaDlugiNumerZKomunikatem (D-0004); zwroty-frontend: HistoriaComponent#kryterium 5: nie wysyła zapytania bez numeru ani z … (D-0022) | PASS |
| 6 | W historii jednego zamówienia nie ma zwrotów innego zamówienia. | zwroty-backend: HistoriaZwrotowApiTest#kryterium6NieMieszaZamowien (D-0004); zwroty-frontend: HistoriaComponent#kryterium 6: po zmianie numeru pokazuje tylko zwrot… (D-0022) | PASS |

## Przebieg przez repozytoria

- spójność: OK · 2026-12-25 08:16 · uwagi 0 · koszt 0.39 USD
- przykład: `{"numerZamowienia":"ZAM-17","kwota":149.99,"powod":"Za mały rozmiar","pozycji":2,"suma":169.99}`
- odpowiedz: `{"numerZamowienia":"ZAM-17","kwota":149.99,"powod":"Za mały rozmiar","pozycji":2,"suma":169.99}`
- ekran: `{"numerZamowienia":"ZAM-17","kwota":149.99,"powod":"Za mały rozmiar","pozycji":2,"suma":169.99}`
- zrzut ekranu: `../runtime/zwroty/spojnosc/ZWROT-30/sonda-1/historia.png`

## Co zostaje człowiekowi

- commit odebranej wersji: `node scripts/asf.mjs zatwierdz ZWROTYB-30`
- commit odebranej wersji: `node scripts/asf.mjs zatwierdz ZWROTYF-30`

Suma: 10.98 USD za zadania, 45 decyzji człowieka. Raport nie jest flagą: liczy go `node scripts/asf.mjs odbior zwroty-historia` za każdym razem z plików.
