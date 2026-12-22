package pl.asf.zamowienia.zwroty;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;

import org.springframework.stereotype.Service;

import tools.jackson.databind.json.JsonMapper;

@Service
public class ZwrotyService {

	private final JsonMapper json;
	private final List<ZdarzenieZwrotu> zwroty = new ArrayList<>();

	public ZwrotyService(JsonMapper json) {
		this.json = json;
	}

	public ZdarzenieZwrotu przyjmij(String zdarzenie) {
		ZdarzenieZwrotu zwrot = json.readValue(zdarzenie, ZdarzenieZwrotu.class);
		zwroty.add(zwrot);
		return zwrot;
	}

	/** Suma zwrotow zamowienia w zlotych. */
	public BigDecimal sumaZwrotow(String numerZamowienia) {
		return zwroty.stream().filter(zwrot -> zwrot.numerZamowienia().equals(numerZamowienia))
				.map(ZdarzenieZwrotu::kwota).reduce(BigDecimal.ZERO, BigDecimal::add)
				.setScale(2, RoundingMode.HALF_UP);
	}
}
