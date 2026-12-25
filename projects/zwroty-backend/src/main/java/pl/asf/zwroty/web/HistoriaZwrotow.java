package pl.asf.zwroty.web;

import java.math.BigDecimal;
import java.util.List;

public record HistoriaZwrotow(String numerZamowienia, List<PozycjaHistorii> zwroty, BigDecimal suma) {
}
