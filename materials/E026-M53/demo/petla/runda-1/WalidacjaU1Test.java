package pl.asf.zwroty;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;

import org.junit.jupiter.api.Test;

import pl.asf.zwroty.domena.ZwrotService;

class WalidacjaU1Test {

	@Test
	void kwotaZOgromnymWykladnikiemJestOdrzucanaPrzezLimitBezBleduPamieci() {
		// baza i nadawca to null: limit ma odrzucic kwote przed INSERT-em, wiec nie moga byc uzyte
		ZwrotService serwis = new ZwrotService(null, null);

		for (String literal : new String[] {"1E+2147483647", "1E+999999999"}) {
			BigDecimal kwota = new BigDecimal(literal);

			// assertThatThrownBy lapie kazdy Throwable (takze OutOfMemoryError, NegativeArraySizeException),
			// wiec inny wyjatek niz IllegalArgumentException konczy test na asercji
			assertThatThrownBy(() -> serwis.zarejestruj("Z-1", kwota, "x"))
					.as("kwota %s: kryterium 6 wymaga 400 z powodu limitu (IllegalArgumentException), nie 500", literal)
					.isInstanceOf(IllegalArgumentException.class)
					.hasMessageContaining("10000");
		}
	}
}
