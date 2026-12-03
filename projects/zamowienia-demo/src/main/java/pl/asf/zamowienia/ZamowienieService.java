package pl.asf.zamowienia;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;

import org.springframework.stereotype.Service;

@Service
public class ZamowienieService {

	private record Pozycja(String sku, int ilosc, BigDecimal cena) {
	}

	private static final BigDecimal PROG_RABATU = new BigDecimal("1000");
	private static final BigDecimal STAWKA_RABATU = new BigDecimal("0.05");

	private final List<Pozycja> pozycje = new ArrayList<>();

	public void dodajPozycje(String sku, int ilosc, BigDecimal cena) {
		if (ilosc <= 0) {
			throw new IllegalArgumentException("Ilosc musi byc dodatnia: " + ilosc);
		}
		if (cena == null || cena.signum() < 0) {
			throw new IllegalArgumentException("Cena nie moze byc ujemna: " + cena);
		}
		pozycje.add(new Pozycja(sku, ilosc, cena));
	}

	public int liczbaPozycji() {
		return pozycje.size();
	}

	public BigDecimal wartosc() {
		return pozycje.stream()
				.map(p -> p.cena().multiply(BigDecimal.valueOf(p.ilosc())))
				.reduce(BigDecimal.ZERO, BigDecimal::add);
	}

	public BigDecimal wartoscPoRabacie() {
		BigDecimal wartosc = wartosc().setScale(2, RoundingMode.HALF_UP);
		if (wartosc.compareTo(PROG_RABATU) < 0) {
			return wartosc;
		}
		BigDecimal rabat = wartosc.multiply(STAWKA_RABATU);
		return wartosc.subtract(rabat).setScale(2, RoundingMode.HALF_UP);
	}
}
