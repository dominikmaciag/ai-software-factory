package pl.asf.platnosci;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import org.springframework.stereotype.Service;

@Service
public class PlatnoscService {

	private record Platnosc(String numerZamowienia, BigDecimal kwota) {
	}

	private static final BigDecimal LIMIT_POJEDYNCZEJ_PLATNOSCI = new BigDecimal("10000.00");

	private final List<Platnosc> platnosci = new ArrayList<>();

	public void zarejestruj(String numerZamowienia, BigDecimal kwota) {
		sprawdzNumerZamowienia(numerZamowienia);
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

	public BigDecimal sumaDlaZamowienia(String numerZamowienia) {
		sprawdzNumerZamowienia(numerZamowienia);
		return platnosci.stream()
				.filter(platnosc -> platnosc.numerZamowienia().equals(numerZamowienia))
				.map(Platnosc::kwota)
				.reduce(BigDecimal.ZERO, BigDecimal::add);
	}

	public int liczbaPlatnosciDlaZamowienia(String numerZamowienia) {
		sprawdzNumerZamowienia(numerZamowienia);
		return (int) platnosci.stream()
				.filter(platnosc -> platnosc.numerZamowienia().equals(numerZamowienia))
				.count();
	}

	public List<BigDecimal> historia(String numerZamowienia) {
		sprawdzNumerZamowienia(numerZamowienia);
		return platnosci.stream()
				.filter(platnosc -> platnosc.numerZamowienia().equals(numerZamowienia))
				.map(Platnosc::kwota)
				.toList();
	}

	public Optional<BigDecimal> najwiekszaPlatnosc(String numerZamowienia) {
		sprawdzNumerZamowienia(numerZamowienia);
		return platnosci.stream()
				.filter(platnosc -> platnosc.numerZamowienia().equals(numerZamowienia))
				.map(Platnosc::kwota)
				.reduce((pierwsza, kolejna) -> kolejna.compareTo(pierwsza) > 0 ? kolejna : pierwsza);
	}

	public Zestawienie zestawienie(String numerZamowienia) {
		return new Zestawienie(numerZamowienia, historia(numerZamowienia));
	}

	public BigDecimal anuluj(String numerZamowienia) {
		BigDecimal kwotaZwrotu = sumaDlaZamowienia(numerZamowienia);
		platnosci.removeIf(platnosc -> platnosc.numerZamowienia().equals(numerZamowienia));
		return kwotaZwrotu;
	}

	public BigDecimal zwroc(String numerZamowienia, BigDecimal kwota) {
		sprawdzNumerZamowienia(numerZamowienia);
		if (kwota == null || kwota.signum() <= 0) {
			throw new IllegalArgumentException("Kwota musi byc dodatnia: " + kwota);
		}
		for (int indeks = 0; indeks < platnosci.size(); indeks++) {
			Platnosc platnosc = platnosci.get(indeks);
			if (platnosc.numerZamowienia().equals(numerZamowienia) && platnosc.kwota().compareTo(kwota) == 0) {
				platnosci.remove(indeks);
				return platnosc.kwota();
			}
		}
		throw new IllegalArgumentException(
				"Brak platnosci zamowienia " + numerZamowienia + " o kwocie " + kwota);
	}

	private static void sprawdzNumerZamowienia(String numerZamowienia) {
		if (numerZamowienia == null || numerZamowienia.isBlank()) {
			throw new IllegalArgumentException("Numer zamowienia jest wymagany");
		}
	}
}
