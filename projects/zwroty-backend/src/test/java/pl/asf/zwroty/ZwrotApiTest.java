package pl.asf.zwroty;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class ZwrotApiTest {

	@TempDir
	static Path zdarzenia;

	@LocalServerPort
	private int port;

	@DynamicPropertySource
	static void katalog(DynamicPropertyRegistry wlasciwosci) {
		wlasciwosci.add("zwroty.katalog-zdarzen", zdarzenia::toString);
	}

	@Test
	void przyjmujeZwrotZPowodem() throws Exception {
		HttpResponse<String> odpowiedz = wyslij("{\"numerZamowienia\":\"ZAM-1\",\"kwota\":20.00,\"powod\":\"Zly rozmiar\"}");

		assertThat(odpowiedz.statusCode()).isEqualTo(201);
		assertThat(odpowiedz.body()).contains("\"powod\":\"Zly rozmiar\"");
	}

	@Test
	void wysylaZdarzenieOZwrocie() throws Exception {
		wyslij("{\"numerZamowienia\":\"ZAM-2\",\"kwota\":20.00,\"powod\":\"Zly rozmiar\"}");

		assertThat(Files.readString(zdarzenia.resolve("zwrot-ZAM-2.json")))
				.contains("\"numerZamowienia\":\"ZAM-2\"", "\"kwota\":20.00", "\"powod\":\"Zly rozmiar\"");
	}

	@Test
	void przyjmujePowodNaDwiescieZnakow() throws Exception {
		String powod = "a".repeat(200);
		assertThat(wyslij("{\"numerZamowienia\":\"ZAM-4\",\"kwota\":20.00,\"powod\":\"" + powod + "\"}").statusCode()).isEqualTo(201);
	}

	@Test
	void odrzucaUlamekGrosza() throws Exception {
		assertThat(wyslij("{\"numerZamowienia\":\"ZAM-5\",\"kwota\":149.999}").statusCode()).isEqualTo(400);
	}

	@Test
	void odrzucaZaDlugiNumerZamowienia() throws Exception {
		String numer = "Z".repeat(31);
		assertThat(wyslij("{\"numerZamowienia\":\"" + numer + "\",\"kwota\":20.00}").statusCode()).isEqualTo(400);
	}

	@Test
	void odrzucaZwrotBezKwoty() throws Exception {
		assertThat(wyslij("{\"numerZamowienia\":\"ZAM-3\"}").statusCode()).isEqualTo(400);
	}

	@Test
	void przyjmujeZwrotRownyLimitowi() throws Exception {
		assertThat(wyslij("{\"numerZamowienia\":\"ZAM-6\",\"kwota\":10000.00}").statusCode()).isEqualTo(201);
	}

	@Test
	void odrzucaZwrotPowyzejLimitu() throws Exception {
		HttpResponse<String> odpowiedz = wyslij("{\"numerZamowienia\":\"ZAM-7\",\"kwota\":10000.01}");

		assertThat(odpowiedz.statusCode()).isEqualTo(400);
		assertThat(odpowiedz.body()).contains("10000");
	}

	private HttpResponse<String> wyslij(String tresc) throws IOException, InterruptedException {
		HttpRequest zadanie = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/zwroty"))
				.header("Content-Type", "application/json").POST(HttpRequest.BodyPublishers.ofString(tresc)).build();
		return HttpClient.newHttpClient().send(zadanie, HttpResponse.BodyHandlers.ofString());
	}
}
