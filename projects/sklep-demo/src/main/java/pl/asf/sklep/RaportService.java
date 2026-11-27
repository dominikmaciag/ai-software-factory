package pl.asf.sklep;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import org.springframework.stereotype.Service;

@Service
public class RaportService {

	public record Wiersz(String sku, String nazwa, int sztuki, BigDecimal suma) {
	}

	public List<Wiersz> podsumuj(List<Pozycja> pozycje) {
		sprawdzPozycje(pozycje);
		// TreeMap sortuje po String.compareTo (wielkosc liter ma znaczenie, bez locale)
		Map<String, Wiersz> wierszePoSku = new TreeMap<>();
		for (Pozycja p : pozycje) {
			BigDecimal wartosc = p.cena().multiply(BigDecimal.valueOf(p.ilosc()));
			Wiersz dotychczasowy = wierszePoSku.get(p.sku());
			if (dotychczasowy == null) {
				wierszePoSku.put(p.sku(), new Wiersz(p.sku(), p.nazwa(), p.ilosc(), wartosc));
			} else {
				// nazwa z pierwszej napotkanej pozycji; suma dokladna, zaokraglenie dopiero na koncu
				wierszePoSku.put(p.sku(), new Wiersz(
						dotychczasowy.sku(),
						dotychczasowy.nazwa(),
						Math.addExact(dotychczasowy.sztuki(), p.ilosc()),
						dotychczasowy.suma().add(wartosc)));
			}
		}
		List<Wiersz> wiersze = new ArrayList<>();
		for (Wiersz w : wierszePoSku.values()) {
			wiersze.add(new Wiersz(w.sku(), w.nazwa(), w.sztuki(), w.suma().setScale(2, RoundingMode.HALF_UP)));
		}
		return wiersze;
	}

	private void sprawdzPozycje(List<Pozycja> pozycje) {
		if (pozycje == null) {
			throw new IllegalArgumentException("lista pozycji nie moze byc null");
		}
		for (Pozycja p : pozycje) {
			if (p == null) {
				throw new IllegalArgumentException("pozycja nie moze byc null");
			}
			if (p.sku() == null) {
				throw new IllegalArgumentException("sku pozycji nie moze byc null");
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
