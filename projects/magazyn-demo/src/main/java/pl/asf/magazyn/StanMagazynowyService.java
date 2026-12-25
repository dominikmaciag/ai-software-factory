package pl.asf.magazyn;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;

@Service
public class StanMagazynowyService {

	private static final int PROG_ZAMOWIENIA = 10;

	private final Map<String, Integer> stany = new HashMap<>();
	private final Map<String, Integer> minima = new HashMap<>();

	public void przyjmij(String sku, int ilosc) {
		if (ilosc <= 0) {
			throw new IllegalArgumentException("Ilosc musi byc dodatnia: " + ilosc);
		}
		stany.merge(sku, ilosc, Integer::sum);
	}

	public void wydaj(String sku, int ilosc) {
		if (ilosc <= 0) {
			throw new IllegalArgumentException("Ilosc musi byc dodatnia: " + ilosc);
		}
		int dostepne = stany.getOrDefault(sku, 0);
		if (ilosc > dostepne) {
			throw new IllegalStateException("Brak towaru " + sku + ": dostepne " + dostepne + ", zadano " + ilosc);
		}
		stany.put(sku, dostepne - ilosc);
	}

	public void rezerwuj(String sku, int ilosc) {
		if (ilosc <= 0) {
			throw new IllegalArgumentException("Ilosc musi byc dodatnia: " + ilosc);
		}
		wydaj(sku, ilosc);
	}

	public void zwolnij(String sku, int ilosc) {
		if (ilosc <= 0) {
			throw new IllegalArgumentException("Ilosc musi byc dodatnia: " + ilosc);
		}
		if (!stany.containsKey(sku)) {
			throw new IllegalStateException("Brak towaru " + sku + ": nie mozna zwolnic " + ilosc);
		}
		stany.merge(sku, ilosc, Integer::sum);
	}

	public int stan(String sku) {
		return stany.getOrDefault(sku, 0);
	}

	public void ustawMinimum(String sku, int minimum) {
		if (minimum < 0) {
			throw new IllegalArgumentException("Minimum nie moze byc ujemne: " + minimum);
		}
		minima.put(sku, minimum);
	}

	public List<String> braki() {
		return minima.entrySet().stream()
				.filter(wpis -> stan(wpis.getKey()) < wpis.getValue())
				.map(Map.Entry::getKey)
				.sorted()
				.collect(Collectors.toList());
	}

	public List<String> doZamowienia() {
		return stany.entrySet().stream()
				.filter(wpis -> wpis.getValue() < PROG_ZAMOWIENIA)
				.map(Map.Entry::getKey)
				.sorted()
				.collect(Collectors.toList());
	}
}
