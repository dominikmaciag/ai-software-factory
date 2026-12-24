package pl.asf.zamowienia;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;

import org.junit.jupiter.api.Test;

// ZAM-3: decyzje z docs/dostawa.md (koszt dostawy, prog darmowej dostawy po rabacie, kwota do zaplaty)
class DostawaTest {

	@Test
	void zamowieniePonizejProguPlaciZaDostawe() {
		ZamowienieService zamowienie = new ZamowienieService();
		zamowienie.dodajPozycje("F6", 1, new BigDecimal("100.00"));

		assertThat(zamowienie.kosztDostawy()).isEqualTo(new BigDecimal("14.99"));
		assertThat(zamowienie.doZaplaty()).isEqualTo(new BigDecimal("114.99"));
	}

	@Test
	void zamowienieOdProguMaDostaweZaDarmo() {
		ZamowienieService zamowienie = new ZamowienieService();
		zamowienie.dodajPozycje("F6", 1, new BigDecimal("960.00"));

		assertThat(zamowienie.kosztDostawy()).isEqualTo(new BigDecimal("0.00"));
		assertThat(zamowienie.doZaplaty()).isEqualTo(new BigDecimal("960.00"));
	}

	@Test
	void progDostawyLiczonyOdWartosciPoRabacie() {
		ZamowienieService zamowienie = new ZamowienieService();
		zamowienie.dodajPozycje("F6", 4, new BigDecimal("250.00"));

		assertThat(zamowienie.wartoscPoRabacie()).isEqualTo(new BigDecimal("950.00"));
		assertThat(zamowienie.kosztDostawy()).isEqualTo(new BigDecimal("14.99"));
		assertThat(zamowienie.doZaplaty()).isEqualTo(new BigDecimal("964.99"));
	}

	@Test
	void pusteZamowienieNieMaDostawy() {
		ZamowienieService zamowienie = new ZamowienieService();

		assertThat(zamowienie.kosztDostawy()).isEqualTo(new BigDecimal("0.00"));
		assertThat(zamowienie.doZaplaty()).isEqualTo(new BigDecimal("0.00"));
	}
}
