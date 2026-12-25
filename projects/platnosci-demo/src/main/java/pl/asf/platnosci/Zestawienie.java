package pl.asf.platnosci;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

public final class Zestawienie {

	private static final String NAGLOWEK = "numer_zamowienia;kwota";
	private static final char SEPARATOR_POL = ';';
	private static final char KONIEC_LINII = '\n';
	private static final char CUDZYSLOW = '"';
	private static final int MIEJSCA_PO_PRZECINKU = 2;

	private final String numerZamowienia;
	private final List<BigDecimal> kwoty;

	Zestawienie(String numerZamowienia, List<BigDecimal> kwoty) {
		this.numerZamowienia = numerZamowienia;
		this.kwoty = List.copyOf(kwoty);
	}

	public String csv() {
		StringBuilder wynik = new StringBuilder(NAGLOWEK).append(KONIEC_LINII);
		String pole = poleNumeruZamowienia(numerZamowienia);
		for (BigDecimal kwota : kwoty) {
			wynik.append(pole).append(SEPARATOR_POL).append(formatujKwote(kwota)).append(KONIEC_LINII);
		}
		return wynik.toString();
	}

	private static String formatujKwote(BigDecimal kwota) {
		return kwota.setScale(MIEJSCA_PO_PRZECINKU, RoundingMode.HALF_UP).toPlainString().replace('.', ',');
	}

	private static String poleNumeruZamowienia(String wartosc) {
		boolean wymagaCudzyslowu = wartosc.indexOf(SEPARATOR_POL) >= 0
				|| wartosc.indexOf(CUDZYSLOW) >= 0
				|| wartosc.indexOf('\n') >= 0
				|| wartosc.indexOf('\r') >= 0;
		if (!wymagaCudzyslowu) {
			return wartosc;
		}
		String podwojone = wartosc.replace("\"", "\"\"");
		return CUDZYSLOW + podwojone + CUDZYSLOW;
	}
}
