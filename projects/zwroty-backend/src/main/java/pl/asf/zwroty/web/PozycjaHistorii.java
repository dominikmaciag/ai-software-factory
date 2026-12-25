package pl.asf.zwroty.web;

import java.math.BigDecimal;

public record PozycjaHistorii(long id, BigDecimal kwota, String powod) {
}
