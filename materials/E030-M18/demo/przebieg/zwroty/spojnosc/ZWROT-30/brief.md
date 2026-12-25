WYMAGANIE:
Pracownik obsługi wpisuje numer zamówienia i widzi wszystkie zwroty tego zamówienia: kwotę i powód każdego oraz ich sumę. Backend oddaje historię pod adresem GET /api/zwroty?numerZamowienia=..., frontend pokazuje ją na ekranie pod formularzem zwrotu.

KRYTERIA:
1. Po wpisaniu numeru zamówienia ekran pokazuje wszystkie zwroty tego zamówienia w kolejności zgłoszenia: kwotę i powód każdego.
2. Pod listą jest suma kwot. Liczy ją backend na typie dziesiętnym (149.99 + 20.00 = 169.99), ekran jej nie przelicza.
3. Kwoty i suma mają zawsze dwa miejsca po przecinku: 20.00 w odpowiedzi API, 20,00 zł na ekranie.
4. Zamówienie bez zwrotów: odpowiedź 200 z pustą listą i sumą 0.00, a ekran pokazuje komunikat „Brak zwrotów dla tego zamówienia”.
5. Numer pusty albo dłuższy niż 30 znaków: API odpowiada 400 z komunikatem, a ekran nie wysyła zapytania.
6. W historii jednego zamówienia nie ma zwrotów innego zamówienia.

TRASA (kolejne przystanki tych samych danych):
1. baza: zwroty-backend/src/main/resources/db/migration (zwroty)
2. pozycja: zwroty-backend/src/main/java/pl/asf/zwroty/web/PozycjaHistorii.java (PozycjaHistorii)
3. wiersz: zwroty-frontend/src/app/zwrot/zwrot.model.ts (PozycjaHistorii)
4. odpowiedz: zwroty-backend/src/main/java/pl/asf/zwroty/web/HistoriaZwrotow.java (HistoriaZwrotow)
5. ekran: zwroty-frontend/src/app/zwrot/zwrot.model.ts (HistoriaZwrotow)

PRZYKLADOWE DANE: {"numerZamowienia":"ZAM-17","kwota":149.99,"powod":"Za mały rozmiar","pozycji":2,"suma":169.99}

CO ROBI SONDA Z DANYMI: Sonda zglasza przez API zwrot z przykladu (numerZamowienia, kwota, powod), potem drugi zwrot tego samego zamowienia na 20.00 zl z powodem Uszkodzone opakowanie i jeden zwrot innego zamowienia. Otwiera ekran historii w Chrome, wpisuje numer i czyta z ekranu pierwszy wiersz (kwota, powod), liczbe wierszy (pozycji) i sume. Pola pozycji i suma w przykladzie to wartosci oczekiwane na ekranie: dla innych danych suma = kwota + 20.00, pozycji = 2.

NIEZGODNOSCI ZNALEZIONE JUZ PRZEZ PROGRAM (nie powtarzaj ich):
- brak
