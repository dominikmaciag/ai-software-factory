package pl.asf.magazyn;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

/** Wymagania (E028, zgloszenie MAG-9): stan minimalny ustawiany osobno dla towaru. Testy pisze czlowiek; zespol implementuje. */
class StanMinimalnyTest {

	private final StanMagazynowyService magazyn = new StanMagazynowyService();

	@Test
	void towarPonizejSwojegoMinimumJestBrakiem() {
		magazyn.przyjmij("A1", 4);
		magazyn.ustawMinimum("A1", 5);
		assertThat(magazyn.braki()).containsExactly("A1");
	}

	@Test
	void towarOStanieRownymMinimumNieJestBrakiem() {
		magazyn.przyjmij("B2", 5);
		magazyn.ustawMinimum("B2", 5);
		assertThat(magazyn.braki()).isEmpty();
	}

	@Test
	void brakiSaAlfabetyczne() {
		magazyn.przyjmij("C3", 1);
		magazyn.przyjmij("A1", 2);
		magazyn.przyjmij("B2", 3);
		magazyn.ustawMinimum("C3", 20);
		magazyn.ustawMinimum("A1", 20);
		magazyn.ustawMinimum("B2", 20);
		assertThat(magazyn.braki()).containsExactly("A1", "B2", "C3");
	}

	@Test
	void minimumUjemneJestOdrzucaneAZeroDozwolone() {
		assertThatThrownBy(() -> magazyn.ustawMinimum("D4", -1)).isInstanceOf(IllegalArgumentException.class);
		magazyn.przyjmij("D4", 1);
		magazyn.ustawMinimum("D4", 0);
		assertThat(magazyn.braki()).isEmpty();
	}

	@Test
	void poPrzyjeciuTowaruDoMinimumBrakZnika() {
		magazyn.przyjmij("E5", 2);
		magazyn.ustawMinimum("E5", 6);
		assertThat(magazyn.braki()).containsExactly("E5");
		magazyn.przyjmij("E5", 4);
		assertThat(magazyn.braki()).isEmpty();
	}
}
