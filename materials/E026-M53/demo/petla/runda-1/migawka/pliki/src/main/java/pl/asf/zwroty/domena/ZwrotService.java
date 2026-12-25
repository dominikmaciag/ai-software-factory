package pl.asf.zwroty.domena;

import java.math.BigDecimal;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ZwrotService {

	private static final int GROSZE = 2;
	private static final int MAKS_DLUGOSC_NUMERU = 30;
	private static final BigDecimal MAKS_KWOTA = new BigDecimal("10000");

	private final JdbcClient baza;
	private final NadawcaZdarzen nadawca;

	public ZwrotService(JdbcClient baza, NadawcaZdarzen nadawca) {
		this.baza = baza;
		this.nadawca = nadawca;
	}

	@Transactional
	public Zwrot zarejestruj(String numerZamowienia, BigDecimal kwota, String powod) {
		if (numerZamowienia == null || numerZamowienia.isBlank()) {
			throw new IllegalArgumentException("Brak numeru zamowienia");
		}
		if (numerZamowienia.length() > MAKS_DLUGOSC_NUMERU) {
			throw new IllegalArgumentException("Numer zamowienia ma wiecej niz " + MAKS_DLUGOSC_NUMERU + " znakow");
		}
		if (kwota == null || kwota.signum() <= 0) {
			throw new IllegalArgumentException("Kwota zwrotu musi byc dodatnia: " + kwota);
		}
		if (kwota.stripTrailingZeros().scale() > GROSZE) {
			throw new IllegalArgumentException("Kwota ma wiecej niz dwa miejsca po przecinku: " + kwota);
		}
		if (kwota.compareTo(MAKS_KWOTA) > 0) {
			throw new IllegalArgumentException("Kwota zwrotu przekracza limit " + MAKS_KWOTA.toPlainString() + " zl: "
					+ kwota.toPlainString());
		}
		GeneratedKeyHolder klucz = new GeneratedKeyHolder();
		baza.sql("INSERT INTO zwroty (numer_zamowienia, kwota, powod) VALUES (:numer, :kwota, :powod)")
				.param("numer", numerZamowienia).param("kwota", kwota).param("powod", powod)
				.update(klucz, "id");
		Zwrot zwrot = znajdz(klucz.getKeyAs(Long.class));
		nadawca.wyslij(ZwrotZarejestrowany.z(zwrot));
		return zwrot;
	}

	public Zwrot znajdz(long id) {
		return baza.sql("SELECT id, numer_zamowienia, kwota, powod FROM zwroty WHERE id = :id")
				.param("id", id).query(Zwrot.class).single();
	}
}
