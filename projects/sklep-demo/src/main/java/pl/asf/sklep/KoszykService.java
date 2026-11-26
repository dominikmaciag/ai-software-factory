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
			"LATO20", new BigDecimal("0.20"));

	public BigDecimal sumaKoszyka(List<Pozycja> pozycje) {
		BigDecimal suma = BigDecimal.ZERO;
		for (Pozycja p : pozycje) {
			suma = suma.add(p.cena().multiply(BigDecimal.valueOf(p.ilosc())));
		}
		return suma.setScale(2, RoundingMode.HALF_UP);
	}

	public BigDecimal zastosujRabat(BigDecimal suma, String kod) {
		BigDecimal procent = KODY_RABATOWE.getOrDefault(kod, BigDecimal.ZERO);
		return suma.multiply(BigDecimal.ONE.subtract(procent)).setScale(2, RoundingMode.HALF_UP);
	}
}
