package pl.asf.zamowienia;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;

import org.junit.jupiter.api.Test;

class ZamowienieServiceTest {

	@Test
	void pusteZamowienieMaWartoscZero() {
		ZamowienieService zamowienie = new ZamowienieService();

		assertThat(zamowienie.wartosc()).isEqualByComparingTo("0");
		assertThat(zamowienie.liczbaPozycji()).isZero();
	}

	@Test
	void wartoscToSumaIlosciRazyCena() {
		ZamowienieService zamowienie = new ZamowienieService();
		zamowienie.dodajPozycje("F6", 2, new BigDecimal("10.50"));
		zamowienie.dodajPozycje("M8", 3, new BigDecimal("4.00"));

		assertThat(zamowienie.wartosc()).isEqualByComparingTo("33.00");
		assertThat(zamowienie.liczbaPozycji()).isEqualTo(2);
	}

	// ZAM-1: rabat 5% dla zamowien o wartosci co najmniej 1000
	@Test
	void zamowieniePonizejTysiacaNieMaRabatu() {
		ZamowienieService zamowienie = new ZamowienieService();
		zamowienie.dodajPozycje("F6", 1, new BigDecimal("999.99"));

		assertThat(zamowienie.wartoscPoRabacie()).isEqualByComparingTo("999.99");
	}

	@Test
	void zamowienieOdTysiacaDostajePiecProcentRabatu() {
		ZamowienieService zamowienie = new ZamowienieService();
		zamowienie.dodajPozycje("F6", 4, new BigDecimal("250.00"));

		assertThat(zamowienie.wartoscPoRabacie()).isEqualByComparingTo("950.00");
		assertThat(zamowienie.wartosc()).isEqualByComparingTo("1000.00");
	}

	// ZAM-2: decyzje z docs/rabaty.md (prog od wartosci zaokraglonej do groszy, wynik zawsze w groszach)
	@Test
	void progRabatuLiczonyOdWartosciZaokraglonejDoGroszy() {
		ZamowienieService zamowienie = new ZamowienieService();
		zamowienie.dodajPozycje("F6", 1, new BigDecimal("999.995"));

		assertThat(zamowienie.wartoscPoRabacie()).isEqualTo(new BigDecimal("950.00"));
	}

	@Test
	void wynikBezRabatuMaDwaMiejscaPoPrzecinku() {
		ZamowienieService zamowienie = new ZamowienieService();
		zamowienie.dodajPozycje("M8", 1, new BigDecimal("100.004"));

		assertThat(zamowienie.wartoscPoRabacie()).isEqualTo(new BigDecimal("100.00"));
	}

	@Test
	void wynikZRabatemJestZaokraglanyDoGroszy() {
		ZamowienieService zamowienie = new ZamowienieService();
		zamowienie.dodajPozycje("F6", 1, new BigDecimal("1000.10"));

		assertThat(zamowienie.wartoscPoRabacie()).isEqualTo(new BigDecimal("950.10"));
	}

	@Test
	void niedodatniaIloscJestOdrzucana() {
		ZamowienieService zamowienie = new ZamowienieService();

		assertThatThrownBy(() -> zamowienie.dodajPozycje("F6", 0, new BigDecimal("1.00")))
				.isInstanceOf(IllegalArgumentException.class);
		assertThat(zamowienie.liczbaPozycji()).isZero();
	}
}
