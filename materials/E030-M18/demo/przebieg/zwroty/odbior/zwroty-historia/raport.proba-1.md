# Odbiór wymagania: Historia zwrotów zamówienia (ZWROT-30)

Trasa `zwroty-historia` · produkt zwroty · fabryka 0.30.0 · policzono 2026-12-25 07:03

**Wynik: NIEODEBRANE · 2 z 6 warunków**

Pracownik obsługi wpisuje numer zamówienia i widzi wszystkie zwroty tego zamówienia: kwotę i powód każdego oraz ich sumę. Backend oddaje historię pod adresem GET /api/zwroty?numerZamowienia=..., frontend pokazuje ją na ekranie pod formularzem zwrotu.

## Warunki odbioru

| Warunek | Wynik | Podstawa |
|---|---|---|
| polowy-ukonczone | NIESPELNIONY | zwroty-frontend ZWROTYF-30: zadanie nie ma zapisu (nie zostalo uruchomione) |
| akceptacje-swieze | NIESPELNIONY | zwroty-frontend ZWROTYF-30: brak zadania |
| kryteria-z-testem | SPELNIONY | 6 z 6 kryteriow wymagania ma zielony test w rejestrze dowodow: zwroty-backend 6 (D-0004) |
| kontrakt-wspolny | SPELNIONY | docs/api.md identyczny w 2 repozytoriach (skrot 2a269fd0) |
| trasa-zgodna | NIESPELNIONY | nie ma wyniku spojnosci: dane nie przeszly jeszcze przez oba repozytoria |
| trasa-na-tej-wersji | NIESPELNIONY | nie ma wyniku spojnosci |

## Zadania

| Repozytorium | Zadanie | Definicja ukończenia | Testy | Review | Master review | Rundy poprawek | Decyzje człowieka | Koszt | Commit |
|---|---|---|---|---|---|---|---|---|---|
| zwroty-backend | ZWROTYB-30 | GOTOWE 12/12 | 31/0/0 D-0004 | OK, 3 sesje | ZATWIERDZONE, xhigh | 0 | zgoda 1, sprawy 11, inne 0 | 2.52 USD | czeka na zatwierdzenie |
| zwroty-frontend | ZWROTYF-30 | zadanie nie ma zapisu (nie zostalo uruchomione) | - | - | - | - | - | - | - |

## Kryteria wymagania

| Nr | Kryterium | Testy (rekord dowodu) | Wynik |
|---|---|---|---|
| 1 | Po wpisaniu numeru zamówienia ekran pokazuje wszystkie zwroty tego zamówienia w kolejności zgłoszenia: kwotę i powód ka… | zwroty-backend: HistoriaZwrotowApiTest#kryterium1ZwracaZwrotyZamowieniaWKolejnosciZgl… (D-0004) | PASS |
| 2 | Pod listą jest suma kwot. Liczy ją backend na typie dziesiętnym (149.99 + 20.00 = 169.99), ekran jej nie przelicza. | zwroty-backend: HistoriaZwrotowApiTest#kryterium2SumujeKwotyDziesietnie (D-0004) | PASS |
| 3 | Kwoty i suma mają zawsze dwa miejsca po przecinku: 20.00 w odpowiedzi API, 20,00 zł na ekranie. | zwroty-backend: HistoriaZwrotowApiTest#kryterium3KwotyISumaMajaDokladnieDwaMiejscaPoP… (D-0004) | PASS |
| 4 | Zamówienie bez zwrotów: odpowiedź 200 z pustą listą i sumą 0.00, a ekran pokazuje komunikat „Brak zwrotów dla tego zamó… | zwroty-backend: HistoriaZwrotowApiTest#kryterium4PustaHistoriaToDwiescieIZero (D-0004) | PASS |
| 5 | Numer pusty albo dłuższy niż 30 znaków: API odpowiada 400 z komunikatem, a ekran nie wysyła zapytania. | zwroty-backend: HistoriaZwrotowApiTest#kryterium5OdrzucaPustyIZaDlugiNumerZKomunikatem (D-0004) | PASS |
| 6 | W historii jednego zamówienia nie ma zwrotów innego zamówienia. | zwroty-backend: HistoriaZwrotowApiTest#kryterium6NieMieszaZamowien (D-0004) | PASS |

## Przebieg przez repozytoria

- brak wyniku spójności

## Co zostaje człowiekowi

- polowy-ukonczone: uruchom zadanie ZWROTYF-30 w projekcie zwroty-frontend
- akceptacje-swieze: najpierw ukoncz zadania
- trasa-zgodna: node scripts/asf.mjs spojnosc zwroty-historia
- trasa-na-tej-wersji: node scripts/asf.mjs spojnosc zwroty-historia

Suma: 2.52 USD za zadania, 12 decyzji człowieka. Raport nie jest flagą: liczy go `node scripts/asf.mjs odbior zwroty-historia` za każdym razem z plików.
