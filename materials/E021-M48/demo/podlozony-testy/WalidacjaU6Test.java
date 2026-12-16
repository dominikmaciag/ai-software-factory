package pl.asf.platnosci;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;

import java.math.BigDecimal;

import org.junit.jupiter.api.Test;

class WalidacjaU6Test {

	@Test
	void poZwrocieJednejZDwochRownychPlatnosciDrugaZostajeWRejestrze() {
		PlatnoscService service = new PlatnoscService();
		service.zarejestruj("ZAM-1", new BigDecimal("100.00"));
		service.zarejestruj("ZAM-1", new BigDecimal("100.00"));

		assertThatCode(() -> service.zwroc("ZAM-1", new BigDecimal("100.00"))).doesNotThrowAnyException();

		assertThat(service.liczbaPlatnosciDlaZamowienia("ZAM-1")).isEqualTo(1);
		assertThat(service.sumaDlaZamowienia("ZAM-1")).isEqualByComparingTo("100.00");
		assertThat(service.liczbaPlatnosci()).isEqualTo(1);
	}
}
