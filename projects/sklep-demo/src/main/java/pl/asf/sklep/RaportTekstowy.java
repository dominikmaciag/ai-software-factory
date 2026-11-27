package pl.asf.sklep;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import org.springframework.stereotype.Service;

@Service
public class RaportTekstowy {

	private static final String SEPARATOR_POL = ";";
	private static final String SEPARATOR_LINII = "\n";
	private static final String ETYKIETA_RAZEM = "RAZEM";

	private final RaportService raportService;

	public RaportTekstowy(RaportService raportService) {
		this.raportService = raportService;
	}

	public String formatuj(List<Pozycja> pozycje) {
		StringBuilder tekst = new StringBuilder();
		int sztukiRazem = 0;
		BigDecimal sumaRazem = BigDecimal.ZERO;
		for (RaportService.Wiersz w : raportService.podsumuj(pozycje)) {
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
