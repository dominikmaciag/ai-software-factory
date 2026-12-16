package pl.asf.platnosci;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;

import java.math.BigDecimal;

import org.junit.jupiter.api.Test;

class WalidacjaU1Test {

	// Kryterium 5: platnosci innych zamowien pozostaja bez zmian
	@Test
	void zwrotNieRuszaPlatnosciInnegoZamowieniaOTejSamejKwocie() {
		PlatnoscService platnosci = new PlatnoscService();
		platnosci.zarejestruj("ZAM-1", new BigDecimal("100.00"));
		platnosci.zarejestruj("ZAM-2", new BigDecimal("100.00"));

		assertThatCode(() -> platnosci.zwroc("ZAM-1", new BigDecimal("100.00"))).doesNotThrowAnyException();

		assertThat(platnosci.sumaDlaZamowienia("ZAM-2")).isEqualByComparingTo("100.00");
		assertThat(platnosci.liczbaPlatnosciDlaZamowienia("ZAM-2")).isEqualTo(1);
		assertThat(platnosci.historia("ZAM-2")).hasSize(1);
	}
}
