package pl.asf.zwroty.web;

import java.math.BigDecimal;

public record ZwrotRequest(String numerZamowienia, BigDecimal kwota, String powod) {
}
