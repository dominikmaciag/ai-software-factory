package pl.asf.platnosci;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;

import org.junit.jupiter.api.Test;

// PLAT-9: zestawienie platnosci zamowienia w CSV. Wymaganie od czlowieka: test opisuje, co ma powstac.
class ZestawienieCsvTest {

	@Test
	void naglowekILiniePlatnosci() {
		PlatnoscService serwis = new PlatnoscService();
		serwis.zarejestruj("ZAM-1", new BigDecimal("100.00"));
		serwis.zarejestruj("ZAM-2", new BigDecimal("9.99"));
		serwis.zarejestruj("ZAM-1", new BigDecimal("250.5"));

		Zestawienie zestawienie = serwis.zestawienie("ZAM-1");

		assertThat(zestawienie.csv()).isEqualTo("numer_zamowienia;kwota\nZAM-1;100,00\nZAM-1;250,50\n");
	}

	@Test
	void pusteZestawienieToSamNaglowek() {
		PlatnoscService serwis = new PlatnoscService();

		assertThat(serwis.zestawienie("ZAM-7").csv()).isEqualTo("numer_zamowienia;kwota\n");
	}
}
