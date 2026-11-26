package pl.asf.sklep;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.Test;

class KoszykServiceTest {

	private final KoszykService koszyk = new KoszykService();

	@Test
	void sumaKoszykaUwzgledniaIloscSztuk() {
		List<Pozycja> pozycje = List.of(
				new Pozycja("A1", "Kabel USB-C", new BigDecimal("19.99"), 3),
				new Pozycja("B2", "Mysz", new BigDecimal("89.00"), 1));

		assertThat(koszyk.sumaKoszyka(pozycje)).isEqualByComparingTo("148.97");
	}

	@Test
	void rabatStart10ObnizaSumeODziesiecProcent() {
		assertThat(koszyk.zastosujRabat(new BigDecimal("200"), "START10")).isEqualByComparingTo("180.00");
	}

	@Test
	void nieznanyKodRabatowyNieZmieniaSumy() {
		assertThat(koszyk.zastosujRabat(new BigDecimal("200"), "XXX")).isEqualByComparingTo("200.00");
	}
}
