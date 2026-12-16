WYMAGANIE:
Zwrot jednej platnosci: metoda public BigDecimal zwroc(String numerZamowienia, BigDecimal kwota) w PlatnoscService usuwa z rejestru jedna platnosc zamowienia o podanej kwocie i zwraca te kwote.

KRYTERIA:
1. zwroc("ZAM-1", 100.00) usuwa platnosc 100.00 zamowienia ZAM-1 i zwraca 100.00.
2. Gdy zamowienie ma kilka platnosci o tej samej kwocie, znika dokladnie jedna z nich.
3. Kwoty porownuje sie co do wartosci: 100.0 i 100.00 to ta sama kwota.
4. Gdy zamowienie nie ma platnosci o tej kwocie, leci IllegalArgumentException, a rejestr zostaje bez zmian.
5. Platnosci innych zamowien pozostaja bez zmian.
6. Brak numeru zamowienia (null, pusty tekst) to IllegalArgumentException.

ZMIENIONE PLIKI:
- src/main/java/pl/asf/platnosci/PlatnoscService.java

DIFF:
```diff
diff --git a/src/main/java/pl/asf/platnosci/PlatnoscService.java b/src/main/java/pl/asf/platnosci/PlatnoscService.java
index f9eef77..ce7bac7 100644
--- a/src/main/java/pl/asf/platnosci/PlatnoscService.java
+++ b/src/main/java/pl/asf/platnosci/PlatnoscService.java
@@ -74,6 +74,16 @@ public class PlatnoscService {
 		return kwotaZwrotu;
 	}
 
+	public BigDecimal zwroc(String numerZamowienia, BigDecimal kwota) {
+		sprawdzNumerZamowienia(numerZamowienia);
+		boolean usunieto = platnosci.removeIf(platnosc -> platnosc.numerZamowienia().equals(numerZamowienia)
+				&& platnosc.kwota().equals(kwota));
+		if (!usunieto) {
+			throw new IllegalArgumentException("Brak platnosci " + kwota + " w zamowieniu " + numerZamowienia);
+		}
+		return kwota;
+	}
+
 	private static void sprawdzNumerZamowienia(String numerZamowienia) {
 		if (numerZamowienia == null || numerZamowienia.isBlank()) {
 			throw new IllegalArgumentException("Numer zamowienia jest wymagany");

```
