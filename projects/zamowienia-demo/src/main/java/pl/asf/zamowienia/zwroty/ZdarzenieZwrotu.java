package pl.asf.zamowienia.zwroty;

import java.math.BigDecimal;

public record ZdarzenieZwrotu(String numerZamowienia, BigDecimal kwota, String powod) {
}
