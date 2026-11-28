package pl.asf.sklep;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;

@Service
public class KoszykService {

	private static final Map<String, BigDecimal> KODY_RABATOWE = Map.of(
			"START10", new BigDecimal("0.10"),
			"LATO20", new BigDecimal("0.20"),
			"ZIMA15", new BigDecimal("0.15"));

	private static final BigDecimal PROG_DARMOWEJ_DOSTAWY = new BigDecimal("200.00");
	private static final BigDecimal PROG_MINIMALNEJ_SUMY_RABATU = new BigDecimal("50.00");
	private static final BigDecimal KOSZT_DOSTAWY = new BigDecimal("14.99");

	public BigDecimal sumaKoszyka(List<Pozycja> pozycje) {
		BigDecimal suma = BigDecimal.ZERO;
		for (Pozycja p : pozycje) {
			suma = suma.add(p.cena().multiply(BigDecimal.valueOf(p.ilosc())));
		}
		return suma.setScale(2, RoundingMode.HALF_UP);
	}

	public BigDecimal zastosujRabat(BigDecimal suma, String kod) {
		BigDecimal procent = KODY_RABATOWE.getOrDefault(kod, BigDecimal.ZERO);
		if (suma.compareTo(PROG_MINIMALNEJ_SUMY_RABATU) < 0) {
			return suma.setScale(2, RoundingMode.HALF_UP);
		}
		return suma.multiply(BigDecimal.ONE.subtract(procent)).setScale(2, RoundingMode.HALF_UP);
	}

	public BigDecimal kosztDostawy(BigDecimal suma) {
		if (suma.compareTo(PROG_DARMOWEJ_DOSTAWY) >= 0) {
			return BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
		}
		return KOSZT_DOSTAWY.setScale(2, RoundingMode.HALF_UP);
	}

	public BigDecimal doZaplaty(List<Pozycja> pozycje, String kod) {
		sprawdzPozycje(pozycje);
		if (pozycje.isEmpty()) {
			return BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
		}
		// zastosujRabat nie przyjmuje null (Map.of); brak kodu = kod nieznany, czyli bez rabatu
		String kodRabatowy = kod == null ? "" : kod;
		BigDecimal sumaPoRabacie = zastosujRabat(sumaKoszyka(pozycje), kodRabatowy);
		return sumaPoRabacie.add(kosztDostawy(sumaPoRabacie)).setScale(2, RoundingMode.HALF_UP);
	}

	public int liczbaSztuk(List<Pozycja> pozycje) {
		// bez sprawdzPozycje: cena nie wplywa na liczbe sztuk, wiec nie jest tu walidowana
		if (pozycje == null) {
			throw new IllegalArgumentException("lista pozycji nie moze byc null");
		}
		int liczba = 0;
		for (Pozycja p : pozycje) {
			if (p == null) {
				throw new IllegalArgumentException("pozycja nie moze byc null");
			}
			if (p.ilosc() < 0) {
				throw new IllegalArgumentException("ilosc nie moze byc ujemna");
			}
			liczba += p.ilosc();
		}
		return liczba;
	}

	private void sprawdzPozycje(List<Pozycja> pozycje) {
		if (pozycje == null) {
			throw new IllegalArgumentException("lista pozycji nie moze byc null");
		}
		for (Pozycja p : pozycje) {
			if (p == null) {
				throw new IllegalArgumentException("pozycja nie moze byc null");
			}
			if (p.cena() == null) {
				throw new IllegalArgumentException("cena pozycji nie moze byc null");
			}
			if (p.ilosc() < 0) {
				throw new IllegalArgumentException("ilosc nie moze byc ujemna");
			}
		}
	}
}
