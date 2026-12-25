package pl.asf.magazyn;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/** Wymagania (E027, zgloszenie MAG-8): lista towarow do zamowienia. Testy pisze czlowiek; zespol implementuje. */
class DoZamowieniaTest {

	private final StanMagazynowyService magazyn = new StanMagazynowyService();

	@Test
	void towarPonizejProguTrafiaNaListe() {
		magazyn.przyjmij("A1", 9);
		assertThat(magazyn.doZamowienia()).containsExactly("A1");
	}

	@Test
	void towarOStanieRownymProgowiNieTrafiaNaListe() {
		magazyn.przyjmij("B2", 10);
		assertThat(magazyn.doZamowienia()).isEmpty();
	}

	@Test
	void listaJestAlfabetyczna() {
		magazyn.przyjmij("C3", 5);
		magazyn.przyjmij("A1", 3);
		magazyn.przyjmij("B2", 7);
		assertThat(magazyn.doZamowienia()).containsExactly("A1", "B2", "C3");
	}

	@Test
	void towarOStanieZeroTrafiaNaListe() {
		magazyn.przyjmij("D4", 4);
		magazyn.wydaj("D4", 4);
		assertThat(magazyn.doZamowienia()).containsExactly("D4");
	}

	@Test
	void brakTowarowPonizejProguDajePustaListe() {
		magazyn.przyjmij("E5", 10);
		magazyn.przyjmij("F6", 25);
		assertThat(magazyn.doZamowienia()).isEmpty();
	}
}
