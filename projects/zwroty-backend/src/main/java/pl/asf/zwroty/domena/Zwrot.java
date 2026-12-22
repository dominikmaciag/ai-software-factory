package pl.asf.zwroty.domena;

import java.math.BigDecimal;

public record Zwrot(long id, String numerZamowienia, BigDecimal kwota, String powod) {
}
