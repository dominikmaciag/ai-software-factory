package pl.asf.platnosci;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

import org.springframework.stereotype.Service;

@Service
public class PlatnoscService {

	private record Platnosc(String numerZamowienia, BigDecimal kwota) {
	}

	private static final BigDecimal LIMIT_POJEDYNCZEJ_PLATNOSCI = new BigDecimal("10000.00");

	private final List<Platnosc> platnosci = new ArrayList<>();

	public void zarejestruj(String numerZamowienia, BigDecimal kwota) {
		if (numerZamowienia == null || numerZamowienia.isBlank()) {
			throw new IllegalArgumentException("Numer zamowienia jest wymagany");
		}
		if (kwota == null || kwota.signum() <= 0) {
			throw new IllegalArgumentException("Kwota musi byc dodatnia: " + kwota);
		}
		if (kwota.compareTo(LIMIT_POJEDYNCZEJ_PLATNOSCI) > 0) {
			throw new IllegalArgumentException(
					"Kwota przekracza limit pojedynczej platnosci " + LIMIT_POJEDYNCZEJ_PLATNOSCI + ": " + kwota);
		}
		platnosci.add(new Platnosc(numerZamowienia, kwota));
	}

	public int liczbaPlatnosci() {
		return platnosci.size();
	}

	public BigDecimal suma() {
		return platnosci.stream().map(Platnosc::kwota).reduce(BigDecimal.ZERO, BigDecimal::add);
	}
}
