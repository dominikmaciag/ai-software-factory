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
}
