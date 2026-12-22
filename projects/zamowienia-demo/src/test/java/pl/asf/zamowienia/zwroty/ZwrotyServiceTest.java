package pl.asf.zamowienia.zwroty;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

import tools.jackson.databind.json.JsonMapper;

class ZwrotyServiceTest {

	private final ZwrotyService zwroty = new ZwrotyService(JsonMapper.builder().build());

	@Test
	void odejmujeZwrotPodanyWZlotych() {
		zwroty.przyjmij("{\"numerZamowienia\":\"ZAM-1\",\"kwota\":20.00,\"powod\":\"Zly rozmiar\"}");
		assertThat(zwroty.sumaZwrotow("ZAM-1")).isEqualByComparingTo("20.00");
	}

	@Test
	void sumujeZwrotyJednegoZamowienia() {
		zwroty.przyjmij("{\"numerZamowienia\":\"ZAM-1\",\"kwota\":20.00,\"powod\":\"Zly rozmiar\"}");
		zwroty.przyjmij("{\"numerZamowienia\":\"ZAM-1\",\"kwota\":5.50,\"powod\":\"Uszkodzony\"}");
		zwroty.przyjmij("{\"numerZamowienia\":\"ZAM-2\",\"kwota\":7.00,\"powod\":\"Uszkodzony\"}");
		assertThat(zwroty.sumaZwrotow("ZAM-1")).isEqualByComparingTo("25.50");
	}
}
