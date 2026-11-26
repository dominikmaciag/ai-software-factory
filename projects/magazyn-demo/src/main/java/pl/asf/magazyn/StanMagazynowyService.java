package pl.asf.magazyn;

import java.util.HashMap;
import java.util.Map;
import org.springframework.stereotype.Service;

@Service
public class StanMagazynowyService {

	private final Map<String, Integer> stany = new HashMap<>();

	public void przyjmij(String sku, int ilosc) {
		if (ilosc <= 0) {
			throw new IllegalArgumentException("Ilosc musi byc dodatnia: " + ilosc);
		}
		stany.merge(sku, ilosc, Integer::sum);
	}

	public void wydaj(String sku, int ilosc) {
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

	public int stan(String sku) {
		return stany.getOrDefault(sku, 0);
	}
}
