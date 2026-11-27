package pl.asf.sklep;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import org.springframework.stereotype.Service;

@Service
public class RaportTekstowy {

	private static final String SEPARATOR_POL = ";";
	private static final String SEPARATOR_LINII = "\n";
	private static final String ETYKIETA_RAZEM = "RAZEM";
	private static final String NAGLOWEK_TOP = "TOP 3";
	private static final int LIMIT_TOP = 3;

	private final RaportService raportService;

	public RaportTekstowy(RaportService raportService) {
		this.raportService = raportService;
	}

	public String formatuj(List<Pozycja> pozycje) {
		List<RaportService.Wiersz> wiersze = raportService.podsumuj(pozycje);
		StringBuilder tekst = new StringBuilder();
		tekst.append(NAGLOWEK_TOP).append(SEPARATOR_LINII);
		// wiersze sa juz posortowane po SKU; sortowanie stabilne zachowuje te kolejnosc przy remisie sumy
		List<RaportService.Wiersz> ranking = new ArrayList<>(wiersze);
		ranking.sort(Comparator.comparing(RaportService.Wiersz::suma, Comparator.reverseOrder())
				.thenComparing(RaportService.Wiersz::sku));
		for (int i = 0; i < ranking.size() && i < LIMIT_TOP; i++) {
			RaportService.Wiersz w = ranking.get(i);
			tekst.append(i + 1).append(". ").append(w.sku()).append(SEPARATOR_POL)
					.append(w.nazwa() == null ? "" : w.nazwa()).append(SEPARATOR_POL)
					.append(w.suma().setScale(2, RoundingMode.HALF_UP).toPlainString())
					.append(SEPARATOR_LINII);
		}
		int sztukiRazem = 0;
		BigDecimal sumaRazem = BigDecimal.ZERO;
		for (RaportService.Wiersz w : wiersze) {
			tekst.append(linia(w.sku(), w.nazwa() == null ? "" : w.nazwa(), w.sztuki(), w.suma()))
					.append(SEPARATOR_LINII);
			sztukiRazem = Math.addExact(sztukiRazem, w.sztuki());
			sumaRazem = sumaRazem.add(w.suma());
		}
		tekst.append(linia(ETYKIETA_RAZEM, "", sztukiRazem, sumaRazem.setScale(2, RoundingMode.HALF_UP)));
		return tekst.toString();
	}

	private String linia(String sku, String nazwa, int sztuki, BigDecimal suma) {
		return sku + SEPARATOR_POL + nazwa + SEPARATOR_POL + Integer.toString(sztuki) + SEPARATOR_POL
				+ suma.toPlainString();
	}
}
