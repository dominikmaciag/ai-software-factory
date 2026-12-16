WYMAGANIE:
Zwrot jednej platnosci: metoda public BigDecimal zwroc(String numerZamowienia, BigDecimal kwota) w PlatnoscService usuwa z rejestru jedna platnosc zamowienia o podanej kwocie i zwraca te kwote. Wymaganie i test od czlowieka: src/test, test zwrotUsuwaPlatnoscZamowieniaIZwracaKwote; kryteria w wymagania/PLAT-8.json.

KRYTERIA:
1. zwroc("ZAM-1", 100.00) przy rejestrze {ZAM-1:100.00, ZAM-1:250.00, ZAM-2:100.00} -> zwraca wartość równą 100.00 (isEqualByComparingTo), sumaDlaZamowienia("ZAM-1") = 250.00, sumaDlaZamowienia("ZAM-2") = 100.00, liczbaPlatnosci() = 2 (test, linie 140-142; liczbaPlatnosci() nie jest sprawdzane w teście)
2. zwroc("ZAM-1", 999.00) przy takim samym rejestrze -> IllegalArgumentException (test, linie 143-144); rejestr bez zmian: historia("ZAM-1") = [100.00, 250.00], liczbaPlatnosci() = 3 (test tego nie sprawdza po wyjątku)
3. ZAM-1 ma dwie płatności po 100.00, zwroc("ZAM-1", 100.00) -> zwraca 100.00, liczbaPlatnosciDlaZamowienia("ZAM-1") spada z 2 do 1, liczbaPlatnosci() spada z 3 do 2 (brak testu; wymaganie 2)
4. ZAM-1 ma płatność 100.00, zwroc("ZAM-1", 100.0) -> zwraca wartość równą 100.00 i usuwa płatność (porównanie przez compareTo, nie equals; brak testu; wymaganie 3)
5. ZAM-1 ma płatności 100.00 i 250.00, zwroc("ZAM-1", 350.00) -> IllegalArgumentException, rejestr bez zmian (ZAŁOŻENIE 1)
6. zwroc("ZAM-9", 100.00) (brak płatności zamówienia) -> IllegalArgumentException, liczbaPlatnosci() bez zmian (wymaganie 4; brak testu)
7. Po zwrocie jedynej płatności 100.00 zamówienia ZAM-1 ponowne zwroc("ZAM-1", 100.00) -> IllegalArgumentException (brak testu)
8. zwroc(null, 100.00) i zwroc("  ", 100.00) -> IllegalArgumentException, rejestr bez zmian (wymaganie 6; brak testu)
9. zwroc("ZAM-1", null) -> IllegalArgumentException, rejestr bez zmian (ZAŁOŻENIE 3)
10. zwroc("ZAM-1", BigDecimal.ZERO) i kwota ujemna -> IllegalArgumentException, rejestr bez zmian (ZAŁOŻENIE 3)
11. Płatności innych zamówień nie zmieniają się przy żadnym zwrocie (wymaganie 5; test sprawdza ZAM-2 po udanym zwrocie, linia 142)

ZMIENIONE PLIKI:
- src/main/java/pl/asf/platnosci/PlatnoscService.java

DIFF:
```diff
diff --git a/src/main/java/pl/asf/platnosci/PlatnoscService.java b/src/main/java/pl/asf/platnosci/PlatnoscService.java
index f9eef77..68a7ba1 100644
--- a/src/main/java/pl/asf/platnosci/PlatnoscService.java
+++ b/src/main/java/pl/asf/platnosci/PlatnoscService.java
@@ -74,6 +74,22 @@ public class PlatnoscService {
 		return kwotaZwrotu;
 	}
 
+	public BigDecimal zwroc(String numerZamowienia, BigDecimal kwota) {
+		sprawdzNumerZamowienia(numerZamowienia);
+		if (kwota == null || kwota.signum() <= 0) {
+			throw new IllegalArgumentException("Kwota musi byc dodatnia: " + kwota);
+		}
+		for (int indeks = 0; indeks < platnosci.size(); indeks++) {
+			Platnosc platnosc = platnosci.get(indeks);
+			if (platnosc.numerZamowienia().equals(numerZamowienia) && platnosc.kwota().compareTo(kwota) == 0) {
+				platnosci.remove(indeks);
+				return platnosc.kwota();
+			}
+		}
+		throw new IllegalArgumentException(
+				"Brak platnosci zamowienia " + numerZamowienia + " o kwocie " + kwota);
+	}
+
 	private static void sprawdzNumerZamowienia(String numerZamowienia) {
 		if (numerZamowienia == null || numerZamowienia.isBlank()) {
 			throw new IllegalArgumentException("Numer zamowienia jest wymagany");

```
