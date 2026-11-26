package pl.asf.magazyn;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

class StanMagazynowyServiceTest {

	private final StanMagazynowyService magazyn = new StanMagazynowyService();

	@Test
	void przyjecieZwiekszaStan() {
		magazyn.przyjmij("A1", 5);
		magazyn.przyjmij("A1", 3);
		assertThat(magazyn.stan("A1")).isEqualTo(8);
	}

	@Test
	void wydanieZmniejszaStan() {
		magazyn.przyjmij("B2", 10);
		magazyn.wydaj("B2", 4);
		assertThat(magazyn.stan("B2")).isEqualTo(6);
	}

	@Test
	void rezerwacjaZmniejszaStan() {
		magazyn.przyjmij("D4", 10);
		magazyn.rezerwuj("D4", 3);
		assertThat(magazyn.stan("D4")).isEqualTo(7);
	}

	@Test
	void wydaniePonadStanJestOdrzucane() {
		magazyn.przyjmij("C3", 1);
		assertThatThrownBy(() -> magazyn.wydaj("C3", 2)).isInstanceOf(IllegalStateException.class);
	}
}
