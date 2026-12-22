WYMAGANIE:
Klient zglasza zwrot w formularzu: numer zamowienia, kwota i powod. Zwrot trafia do bazy zwrotow i do systemu zamowien.

KRYTERIA:
1. Formularz przyjmuje kwote w zlotych z groszami, na przyklad 149.99, i powod do 200 znakow.
2. W bazie zwrotow jest ta sama kwota i ten sam powod, ktore wpisal klient.
3. W systemie zamowien suma zwrotow zamowienia jest w zlotych i rowna sie kwocie wpisanej przez klienta.
4. Powod zwrotu dociera do systemu zamowien w calosci.
5. Zwrot bez numeru zamowienia albo z kwota nie wieksza od zera jest odrzucany.

TRASA (kolejne przystanki tych samych danych):
1. formularz: zwroty-frontend/src/app/zwrot/zwrot.model.ts (ZgloszenieZwrotu)
2. api: zwroty-backend/src/main/java/pl/asf/zwroty/web/ZwrotRequest.java (ZwrotRequest)
3. baza: zwroty-backend/src/main/resources/db/migration (zwroty)
4. zdarzenie: zwroty-backend/src/main/java/pl/asf/zwroty/domena/ZwrotZarejestrowany.java (ZwrotZarejestrowany)
5. zamowienia: zamowienia-demo/src/main/java/pl/asf/zamowienia/zwroty/ZdarzenieZwrotu.java (ZdarzenieZwrotu)

PRZYKLADOWE DANE: {"numerZamowienia":"ZAM-17","kwota":149.99,"powod":"Za mały rozmiar"}

NIEZGODNOSCI ZNALEZIONE JUZ PRZEZ PROGRAM (nie powtarzaj ich):
- formularz wysyla powod, a api czeka na powodZwrotu
- powod: formularz przyjmuje 200 znakow, a baza ma miejsce na 50
