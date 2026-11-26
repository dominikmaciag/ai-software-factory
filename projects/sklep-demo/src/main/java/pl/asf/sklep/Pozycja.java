package pl.asf.sklep;

import java.math.BigDecimal;

public record Pozycja(String sku, String nazwa, BigDecimal cena, int ilosc) {
}
