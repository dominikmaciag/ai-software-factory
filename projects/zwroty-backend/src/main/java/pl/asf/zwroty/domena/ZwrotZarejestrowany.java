package pl.asf.zwroty.domena;

import java.math.BigDecimal;

/** Kwota w zlotych, tak jak w formularzu i w bazie. */
public record ZwrotZarejestrowany(String numerZamowienia, BigDecimal kwota, String powod) {

	public static ZwrotZarejestrowany z(Zwrot zwrot) {
		return new ZwrotZarejestrowany(zwrot.numerZamowienia(), zwrot.kwota(), zwrot.powod());
	}
}
