package pl.asf.sklep;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.Test;

/** Wymagania (E010): raport tekstowy zaczyna sie sekcja TOP 3. Testy pisze czlowiek; zespol implementuje. */
class RaportTekstowyTest {

	private final RaportTekstowy raport = new RaportTekstowy(new RaportService());

	@Test
	void raportZaczynaSieOdTop3PosortowanegoPoSumieMalejaco() {
		List<Pozycja> pozycje = List.of(
				new Pozycja("A1", "Kabel USB-C", new BigDecimal("19.99"), 5),   // 99.95
				new Pozycja("B2", "Mysz", new BigDecimal("89.00"), 1),          // 89.00
				new Pozycja("C3", "Klawiatura", new BigDecimal("150.00"), 2),   // 300.00
				new Pozycja("D4", "Podkladka", new BigDecimal("10.00"), 1));    // 10.00

		String[] linie = raport.formatuj(pozycje).split("\n");

		assertThat(linie[0]).isEqualTo("TOP 3");
		assertThat(linie[1]).isEqualTo("1. C3;Klawiatura;300.00");
		assertThat(linie[2]).isEqualTo("2. A1;Kabel USB-C;99.95");
		assertThat(linie[3]).isEqualTo("3. B2;Mysz;89.00");
	}

	@Test
	void remisWSumieRozstrzygaKolejnoscAlfabetycznaSku() {
		List<Pozycja> pozycje = List.of(
				new Pozycja("Z9", "Zasilacz", new BigDecimal("50.00"), 1),
				new Pozycja("A1", "Adapter", new BigDecimal("50.00"), 1),
				new Pozycja("M5", "Monitor", new BigDecimal("50.00"), 1));

		String[] linie = raport.formatuj(pozycje).split("\n");

		assertThat(linie[1]).startsWith("1. A1;");
		assertThat(linie[2]).startsWith("2. M5;");
		assertThat(linie[3]).startsWith("3. Z9;");
	}

	@Test
	void mniejNizTrzyProduktyDajeKrotszaSekcje() {
		List<Pozycja> pozycje = List.of(new Pozycja("B2", "Mysz", new BigDecimal("89.00"), 1));

		String[] linie = raport.formatuj(pozycje).split("\n");

		assertThat(linie[0]).isEqualTo("TOP 3");
		assertThat(linie[1]).isEqualTo("1. B2;Mysz;89.00");
		assertThat(linie[2]).isEqualTo("B2;Mysz;1;89.00");
	}
}
