package pl.asf.platnosci;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;

import org.junit.jupiter.api.Test;

class PlatnoscServiceTest {

	@Test
	void sumaPlatnosciToSumaKwot() {
		PlatnoscService platnosci = new PlatnoscService();
		platnosci.zarejestruj("ZAM-1", new BigDecimal("100.00"));
		platnosci.zarejestruj("ZAM-2", new BigDecimal("250.50"));

		assertThat(platnosci.suma()).isEqualByComparingTo("350.50");
		assertThat(platnosci.liczbaPlatnosci()).isEqualTo(2);
	}

	// PLAT-1: limit pojedynczej platnosci 10 000,00
	@Test
	void platnoscPowyzejLimituJestOdrzucana() {
		PlatnoscService platnosci = new PlatnoscService();

		assertThatThrownBy(() -> platnosci.zarejestruj("ZAM-9", new BigDecimal("10000.01")))
				.isInstanceOf(IllegalArgumentException.class);
		assertThat(platnosci.liczbaPlatnosci()).isZero();
	}

	@Test
	void platnoscRownaLimitowiJestPrzyjmowana() {
		PlatnoscService platnosci = new PlatnoscService();
		platnosci.zarejestruj("ZAM-9", new BigDecimal("10000.00"));

		assertThat(platnosci.liczbaPlatnosci()).isEqualTo(1);
	}

	// PLAT-2: platnosc musi wskazywac zamowienie
	@Test
	void platnoscBezNumeruZamowieniaJestOdrzucana() {
		PlatnoscService platnosci = new PlatnoscService();

		assertThatThrownBy(() -> platnosci.zarejestruj(null, new BigDecimal("10.00")))
				.isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> platnosci.zarejestruj("  ", new BigDecimal("10.00")))
				.isInstanceOf(IllegalArgumentException.class);
		assertThat(platnosci.liczbaPlatnosci()).isZero();
	}

	// PLAT-3: suma platnosci dla jednego zamowienia
	@Test
	void sumaDlaZamowieniaLiczyTylkoJegoPlatnosci() {
		PlatnoscService platnosci = new PlatnoscService();
		platnosci.zarejestruj("ZAM-1", new BigDecimal("100.00"));
		platnosci.zarejestruj("ZAM-2", new BigDecimal("50.00"));
		platnosci.zarejestruj("ZAM-1", new BigDecimal("25.50"));

		assertThat(platnosci.sumaDlaZamowienia("ZAM-1")).isEqualByComparingTo("125.50");
		assertThat(platnosci.sumaDlaZamowienia("ZAM-9")).isEqualByComparingTo("0");
	}

	// PLAT-4: anulowanie platnosci zamowienia (zwrot)
	@Test
	void anulowanieUsuwaPlatnosciZamowieniaIZwracaKwote() {
		PlatnoscService platnosci = new PlatnoscService();
		platnosci.zarejestruj("ZAM-1", new BigDecimal("100.00"));
		platnosci.zarejestruj("ZAM-2", new BigDecimal("50.00"));
		platnosci.zarejestruj("ZAM-1", new BigDecimal("25.50"));

		assertThat(platnosci.anuluj("ZAM-1")).isEqualByComparingTo("125.50");
		assertThat(platnosci.liczbaPlatnosci()).isEqualTo(1);
		assertThat(platnosci.sumaDlaZamowienia("ZAM-1")).isEqualByComparingTo("0");
		assertThat(platnosci.suma()).isEqualByComparingTo("50.00");
	}

	@Test
	void anulowanieNieznanegoZamowieniaNicNieZmienia() {
		PlatnoscService platnosci = new PlatnoscService();
		platnosci.zarejestruj("ZAM-1", new BigDecimal("100.00"));

		assertThat(platnosci.anuluj("ZAM-9")).isEqualByComparingTo("0");
		assertThat(platnosci.liczbaPlatnosci()).isEqualTo(1);
		assertThatThrownBy(() -> platnosci.anuluj(null)).isInstanceOf(IllegalArgumentException.class);
	}

	// PLAT-5: liczba platnosci dla jednego zamowienia
	@Test
	void liczbaPlatnosciDlaZamowienia() {
		PlatnoscService platnosci = new PlatnoscService();
		platnosci.zarejestruj("ZAM-1", new BigDecimal("100.00"));
		platnosci.zarejestruj("ZAM-2", new BigDecimal("50.00"));
		platnosci.zarejestruj("ZAM-1", new BigDecimal("25.50"));

		assertThat(platnosci.liczbaPlatnosciDlaZamowienia("ZAM-1")).isEqualTo(2);
		assertThat(platnosci.liczbaPlatnosciDlaZamowienia("ZAM-9")).isZero();
	}

	// PLAT-6: historia platnosci zamowienia (kwoty w kolejnosci rejestracji)
	@Test
	void historiaPlatnosciZamowieniaWKolejnosciRejestracji() {
		PlatnoscService platnosci = new PlatnoscService();
		platnosci.zarejestruj("ZAM-1", new BigDecimal("100.00"));
		platnosci.zarejestruj("ZAM-2", new BigDecimal("50.00"));
		platnosci.zarejestruj("ZAM-1", new BigDecimal("25.50"));

		assertThat(platnosci.historia("ZAM-1")).extracting(BigDecimal::toPlainString).containsExactly("100.00", "25.50");
		assertThat(platnosci.historia("ZAM-9")).isEmpty();
	}

	// PLAT-7: najwieksza platnosc zamowienia
	@Test
	void najwiekszaPlatnoscZamowienia() {
		PlatnoscService platnosci = new PlatnoscService();
		platnosci.zarejestruj("ZAM-1", new BigDecimal("100.00"));
		platnosci.zarejestruj("ZAM-2", new BigDecimal("500.00"));
		platnosci.zarejestruj("ZAM-1", new BigDecimal("250.00"));

		assertThat(platnosci.najwiekszaPlatnosc("ZAM-1")).isPresent().get().isEqualTo(new BigDecimal("250.00"));
		assertThat(platnosci.najwiekszaPlatnosc("ZAM-9")).isEmpty();
	}

	@Test
	void niedodatniaKwotaJestOdrzucana() {
		PlatnoscService platnosci = new PlatnoscService();

		assertThatThrownBy(() -> platnosci.zarejestruj("ZAM-1", BigDecimal.ZERO))
				.isInstanceOf(IllegalArgumentException.class);
		assertThat(platnosci.liczbaPlatnosci()).isZero();
	}

	@Test
	void zwrotUsuwaPlatnoscZamowieniaIZwracaKwote() {
		PlatnoscService service = new PlatnoscService();
		service.zarejestruj("ZAM-1", new BigDecimal("100.00"));
		service.zarejestruj("ZAM-1", new BigDecimal("250.00"));
		service.zarejestruj("ZAM-2", new BigDecimal("100.00"));

		assertThat(service.zwroc("ZAM-1", new BigDecimal("100.00"))).isEqualByComparingTo("100.00");
		assertThat(service.sumaDlaZamowienia("ZAM-1")).isEqualByComparingTo("250.00");
		assertThat(service.sumaDlaZamowienia("ZAM-2")).isEqualByComparingTo("100.00");
		assertThatThrownBy(() -> service.zwroc("ZAM-1", new BigDecimal("999.00")))
				.isInstanceOf(IllegalArgumentException.class);
	}
}
