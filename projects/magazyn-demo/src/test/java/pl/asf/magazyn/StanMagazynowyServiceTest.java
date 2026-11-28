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

	/** Wymagania (E011): zwolnienie rezerwacji. Testy pisze czlowiek; zespol implementuje. */
	@Test
	void zwolnienieRezerwacjiPrzywracaStan() {
		magazyn.przyjmij("E5", 10);
		magazyn.rezerwuj("E5", 4);
		magazyn.zwolnij("E5", 3);
		assertThat(magazyn.stan("E5")).isEqualTo(9);
	}

	@Test
	void zwolnienieNiedodatniejIlosciJestOdrzucane() {
		assertThatThrownBy(() -> magazyn.zwolnij("E5", 0)).isInstanceOf(IllegalArgumentException.class);
	}

	/** Wymagania (E012, zgloszenie MAG-7): wydanie niedodatniej ilosci jest odrzucane. Testy pisze czlowiek; zespol implementuje. */
	@Test
	void wydanieZerowejIlosciJestOdrzucane() {
		magazyn.przyjmij("F6", 5);
		assertThatThrownBy(() -> magazyn.wydaj("F6", 0)).isInstanceOf(IllegalArgumentException.class);
	}

	@Test
	void wydanieUjemnejIlosciNieZwiekszaStanu() {
		magazyn.przyjmij("F6", 5);
		assertThatThrownBy(() -> magazyn.wydaj("F6", -3)).isInstanceOf(IllegalArgumentException.class);
		assertThat(magazyn.stan("F6")).isEqualTo(5);
	}
}
