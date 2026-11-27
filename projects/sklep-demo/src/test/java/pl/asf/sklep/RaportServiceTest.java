package pl.asf.sklep;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.Test;

/** Wymagania (E009): raport sprzedazy per SKU. Testy pisze czlowiek; zespol implementuje RaportService. */
class RaportServiceTest {

	private final RaportService raport = new RaportService();

	@Test
	void pustaListaDajePustyRaport() {
		assertThat(raport.podsumuj(List.of())).isEmpty();
	}

	@Test
	void jedenProduktDajeJedenWiersz() {
		List<Pozycja> pozycje = List.of(new Pozycja("A1", "Kabel USB-C", new BigDecimal("19.99"), 3));

		List<RaportService.Wiersz> wiersze = raport.podsumuj(pozycje);

		assertThat(wiersze).hasSize(1);
		assertThat(wiersze.get(0).sku()).isEqualTo("A1");
		assertThat(wiersze.get(0).nazwa()).isEqualTo("Kabel USB-C");
		assertThat(wiersze.get(0).sztuki()).isEqualTo(3);
		assertThat(wiersze.get(0).suma()).isEqualByComparingTo("59.97");
	}

	@Test
	void powtorzonySkuJestSumowanyAWierszePosortowanePoSku() {
		List<Pozycja> pozycje = List.of(
				new Pozycja("B2", "Mysz", new BigDecimal("89.00"), 1),
				new Pozycja("A1", "Kabel USB-C", new BigDecimal("19.99"), 3),
				new Pozycja("A1", "Kabel USB-C", new BigDecimal("19.99"), 2));

		List<RaportService.Wiersz> wiersze = raport.podsumuj(pozycje);

		assertThat(wiersze).extracting(RaportService.Wiersz::sku).containsExactly("A1", "B2");
		assertThat(wiersze.get(0).sztuki()).isEqualTo(5);
		assertThat(wiersze.get(0).suma()).isEqualByComparingTo("99.95");
		assertThat(wiersze.get(1).suma()).isEqualByComparingTo("89.00");
	}
}
