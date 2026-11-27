# Raport sprzedazy per SKU (E009)

Dwie klasy w pakiecie `pl.asf.sklep`: `RaportService` liczy podsumowanie, `RaportTekstowy` zamienia je na tekst.

## RaportService

`List<Wiersz> podsumuj(List<Pozycja> pozycje)` grupuje pozycje po SKU i zwraca po jednym wierszu na SKU.

`Wiersz` to zagniezdzony rekord `RaportService.Wiersz(String sku, String nazwa, int sztuki, BigDecimal suma)`.

Reguly:

- Wiersze sa posortowane po SKU wedlug `String.compareTo` (wielkosc liter ma znaczenie: `"B2"` jest przed `"a1"`).
- `sztuki` to suma ilosci pozycji o danym SKU. Przepelnienie zakresu `int` konczy sie `ArithmeticException`.
- `suma` to suma `cena * ilosc` liczona dokladnie i zaokraglana raz, na koncu, do 2 miejsc (`HALF_UP`).
- `nazwa` pochodzi z pierwszej pozycji o danym SKU na liscie; moze byc `null`.
- Pozycja z iloscia 0 lub cena 0 daje wiersz z zerami.
- Pusta lista daje pusta liste wierszy.
- Cena ujemna nie jest walidowana.

Walidacja (`IllegalArgumentException`): lista `null`, pozycja `null`, `sku` `null`, `cena` `null`, `ilosc` ujemna.

## RaportTekstowy

`String formatuj(List<Pozycja> pozycje)` zwraca raport tekstowy zbudowany z wyniku `RaportService.podsumuj`.
`RaportService` jest wstrzykiwany przez konstruktor.

Format:

- Jedna linia na wiersz: `SKU;nazwa;sztuki;suma`.
- Ostatnia linia to podsumowanie: `RAZEM;;sztuki;suma`.
- Separator linii to zawsze `\n`; po linii `RAZEM` nie ma znaku nowej linii.
- Separator pol to `;`, bez escapowania (srednik w nazwie trafia do linii bez zmian).
- Nazwa `null` daje pusta kolumne.
- Kwoty maja zawsze 2 miejsca po przecinku, z kropka i bez notacji wykladniczej.
- Pusta lista daje sama linie `RAZEM;;0;0.00`.
- Bledne wejscie konczy sie tym samym wyjatkiem co w `RaportService.podsumuj`.

## Przyklad uzycia

```java
RaportTekstowy raportTekstowy = new RaportTekstowy(new RaportService());

List<Pozycja> pozycje = List.of(
		new Pozycja("A1", "Kabel USB-C", new BigDecimal("19.99"), 3),
		new Pozycja("A1", "Kabel USB-C", new BigDecimal("19.99"), 2),
		new Pozycja("B2", "Mysz", new BigDecimal("89.00"), 1));

String tekst = raportTekstowy.formatuj(pozycje);
```

Wyjscie:

```
A1;Kabel USB-C;5;99.95
B2;Mysz;1;89.00
RAZEM;;6;188.95
```

W aplikacji Spring obie klasy sa beanami (`@Service`), wiec wystarczy wstrzyknac `RaportTekstowy` przez konstruktor.
