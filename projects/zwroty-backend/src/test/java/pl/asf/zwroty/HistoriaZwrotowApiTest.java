package pl.asf.zwroty;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.lang.reflect.RecordComponent;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

// Historia zwrotow zamowienia: wymaganie jako testy. Numer w nazwie metody to numer kryterium akceptacji z wymagania.
// Zapis kwot na ekranie (149,99 zl) sprawdza test komponentu w repozytorium frontendu. Kontrakt odpowiedzi: docs/api.md.
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class HistoriaZwrotowApiTest {

	@TempDir
	static Path zdarzenia;

	@LocalServerPort
	private int port;

	@DynamicPropertySource
	static void katalog(DynamicPropertyRegistry wlasciwosci) {
		wlasciwosci.add("zwroty.katalog-zdarzen", zdarzenia::toString);
	}

	@Test
	void kryterium1ZwracaZwrotyZamowieniaWKolejnosciZgloszenia() throws Exception {
		zglos("HIS-1", "149.99", "Za maly rozmiar");
		zglos("HIS-1", "20.00", "Uszkodzone opakowanie");

		HttpResponse<String> odpowiedz = historia("HIS-1");

		assertThat(odpowiedz.statusCode()).isEqualTo(200);
		assertThat(odpowiedz.body()).contains("\"numerZamowienia\":\"HIS-1\"");
		assertThat(odpowiedz.body().indexOf("Za maly rozmiar")).isBetween(0, odpowiedz.body().indexOf("Uszkodzone opakowanie"));
		assertThat(odpowiedz.body().indexOf("149.99")).isBetween(0, odpowiedz.body().indexOf("20.00"));
	}

	@Test
	void kryterium2SumujeKwotyDziesietnie() throws Exception {
		zglos("HIS-2A", "149.99", "Za maly rozmiar");
		zglos("HIS-2A", "20.00", "Uszkodzone opakowanie");
		zglos("HIS-2B", "0.10", "Roznica w cenie");
		zglos("HIS-2B", "0.20", "Roznica w cenie");

		assertThat(historia("HIS-2A").body()).containsPattern("\"suma\":169\\.99[,}]");
		assertThat(historia("HIS-2B").body()).containsPattern("\"suma\":0\\.30[,}]");
	}

	@Test
	void kryterium3KwotyISumaMajaDokladnieDwaMiejscaPoPrzecinku() throws Exception {
		zglos("HIS-3", "20", "Kwota bez groszy");
		zglos("HIS-3", "0.5", "Kwota z jednym miejscem");

		String historia = historia("HIS-3").body();

		assertThat(historia).containsPattern("\"kwota\":20\\.00[,}]");
		assertThat(historia).containsPattern("\"kwota\":0\\.50[,}]");
		assertThat(historia).containsPattern("\"suma\":20\\.50[,}]");
	}

	@Test
	void kryterium4PustaHistoriaToDwiescieIZero() throws Exception {
		HttpResponse<String> odpowiedz = historia("HIS-4");

		assertThat(odpowiedz.statusCode()).isEqualTo(200);
		assertThat(odpowiedz.body()).contains("\"numerZamowienia\":\"HIS-4\"", "\"zwroty\":[]");
		assertThat(odpowiedz.body()).containsPattern("\"suma\":0\\.00[,}]");
	}

	@Test
	void kryterium5OdrzucaPustyIZaDlugiNumerZKomunikatem() throws Exception {
		for (HttpResponse<String> odpowiedz : List.of(historia(""), historia("   "), historia("x".repeat(31)), pobierz("/api/zwroty"))) {
			assertThat(odpowiedz.statusCode()).isEqualTo(400);
			assertThat(odpowiedz.body()).as("400 ma komunikat tekstowy").isNotBlank().doesNotStartWith("{");
		}
		assertThat(historia("x".repeat(30)).statusCode()).isEqualTo(200);
	}

	@Test
	void kryterium6NieMieszaZamowien() throws Exception {
		zglos("HIS-6A", "10.00", "Zly kolor");
		zglos("HIS-6B", "99.00", "Zly rozmiar");

		String historia = historia("HIS-6A").body();

		assertThat(historia).containsPattern("\"suma\":10\\.00[,}]").contains("Zly kolor");
		assertThat(historia).doesNotContain("99.00", "Zly rozmiar");
	}

	@Test
	void zwrotBezPowoduMaWHistoriiPustyTekst() throws Exception {
		wyslij("{\"numerZamowienia\":\"HIS-7\",\"kwota\":5.00}");

		assertThat(historia("HIS-7").body()).contains("\"powod\":\"\"");
	}

	@Test
	void zgloszenieIOdczytPoIdentyfikatorzeDzialajaJakDotad() throws Exception {
		String zapisany = wyslij("{\"numerZamowienia\":\"HIS-8\",\"kwota\":12.34,\"powod\":\"Stary adres\"}");
		Matcher id = Pattern.compile("\"id\":(\\d+)").matcher(zapisany);
		assertThat(id.find()).as("zgloszenie zwraca id").isTrue();

		HttpResponse<String> odpowiedz = pobierz("/api/zwroty/" + id.group(1));

		assertThat(odpowiedz.statusCode()).isEqualTo(200);
		assertThat(odpowiedz.body()).contains("\"numerZamowienia\":\"HIS-8\"", "\"kwota\":12.34", "Stary adres");
	}

	@Test
	void kontraktNazywaRekordyIPolaJakDokument() throws Exception {
		assertThat(pola("pl.asf.zwroty.web.HistoriaZwrotow")).containsExactly("numerZamowienia", "zwroty", "suma");
		assertThat(pola("pl.asf.zwroty.web.PozycjaHistorii")).containsExactly("id", "kwota", "powod");
	}

	private static List<String> pola(String rekord) throws ClassNotFoundException {
		Class<?> klasa = Class.forName(rekord);
		assertThat(klasa.isRecord()).as(rekord + " ma byc rekordem").isTrue();
		return Arrays.stream(klasa.getRecordComponents()).map(RecordComponent::getName).toList();
	}

	private void zglos(String numerZamowienia, String kwota, String powod) throws IOException, InterruptedException {
		wyslij("{\"numerZamowienia\":\"" + numerZamowienia + "\",\"kwota\":" + kwota + ",\"powod\":\"" + powod + "\"}");
	}

	private String wyslij(String tresc) throws IOException, InterruptedException {
		HttpRequest zadanie = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/zwroty"))
				.header("Content-Type", "application/json").POST(HttpRequest.BodyPublishers.ofString(tresc)).build();
		HttpResponse<String> odpowiedz = HttpClient.newHttpClient().send(zadanie, HttpResponse.BodyHandlers.ofString());
		assertThat(odpowiedz.statusCode()).isEqualTo(201);
		return odpowiedz.body();
	}

	private HttpResponse<String> historia(String numerZamowienia) throws IOException, InterruptedException {
		return pobierz("/api/zwroty?numerZamowienia=" + URLEncoder.encode(numerZamowienia, StandardCharsets.UTF_8));
	}

	private HttpResponse<String> pobierz(String sciezka) throws IOException, InterruptedException {
		HttpRequest zadanie = HttpRequest.newBuilder(URI.create("http://localhost:" + port + sciezka)).GET().build();
		return HttpClient.newHttpClient().send(zadanie, HttpResponse.BodyHandlers.ofString());
	}
}
