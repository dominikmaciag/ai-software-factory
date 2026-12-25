package pl.asf.zwroty;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.lang.reflect.Field;
import java.lang.reflect.Modifier;
import java.math.BigDecimal;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import pl.asf.zwroty.domena.ZwrotService;
import pl.asf.zwroty.web.ZwrotController;

// ZWROTYB-2: wymagania limitu zwrotu jako testy. Kazdy test odpowiada jednemu kryterium akceptacji z analizy
// (numer w nazwie metody). Kryteria 1, 3, 9 i 10 sprawdza ZwrotApiTest.
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class ZwrotLimitWymaganiaTest {

	private static final BigDecimal LIMIT = new BigDecimal("10000");
	private static final Pattern KWOTA = Pattern.compile("\"kwota\":([0-9.eE+-]+)");

	@TempDir
	static Path zdarzenia;

	@LocalServerPort
	private int port;

	@Autowired
	private JdbcClient baza;

	@DynamicPropertySource
	static void katalog(DynamicPropertyRegistry wlasciwosci) {
		wlasciwosci.add("zwroty.katalog-zdarzen", zdarzenia::toString);
	}

	@Test
	void kryterium02PrzyjmujeLimitZapisanyNaTrzySposoby() throws Exception {
		assertThat(zglos("LIM-2A", "10000").statusCode()).isEqualTo(201);
		assertThat(zglos("LIM-2B", "10000.0").statusCode()).isEqualTo(201);
		assertThat(zglos("LIM-2C", "1E+4").statusCode()).isEqualTo(201);
	}

	@Test
	void kryterium04PrzyjmujeKwoteTuzPonizejLimitu() throws Exception {
		assertThat(zglos("LIM-4", "9999.99").statusCode()).isEqualTo(201);
	}

	@Test
	void kryterium05OdrzucaUlamekGroszaPowyzejLimitu() throws Exception {
		assertThat(zglos("LIM-5A", "10000.001").statusCode()).isEqualTo(400);
		assertThat(zglos("LIM-5B", "10000.011").statusCode()).isEqualTo(400);
	}

	@Test
	void kryterium06OdrzucaKwoteDuzoWiekszaOdLimituZPowoduLimitu() throws Exception {
		for (String kwota : new String[] { "1E+10", "99999999999" }) {
			HttpResponse<String> odpowiedz = zglos("LIM-6-" + kwota.length(), kwota);

			assertThat(odpowiedz.statusCode()).as("kwota %s: 400 z limitu, nie 500 z bazy", kwota).isEqualTo(400);
			assertThat(odpowiedz.body()).contains("10000");
		}
	}

	@Test
	void kryterium07OdrzucaZeroZDotychczasowymKomunikatem() throws Exception {
		for (String kwota : new String[] { "0", "0.00", "0.0" }) {
			HttpResponse<String> odpowiedz = zglos("LIM-7", kwota);

			assertThat(odpowiedz.statusCode()).isEqualTo(400);
			assertThat(odpowiedz.body()).contains("musi byc dodatnia");
		}
	}

	@Test
	void kryterium08OdrzucaKwoteUjemnaPrzedSprawdzeniemLimitu() throws Exception {
		for (String kwota : new String[] { "-0.01", "-10000.01" }) {
			HttpResponse<String> odpowiedz = zglos("LIM-8", kwota);

			assertThat(odpowiedz.statusCode()).isEqualTo(400);
			assertThat(odpowiedz.body()).contains("musi byc dodatnia");
		}
	}

	@Test
	void kryterium11KwotaRownaLimitowiNieJestZaokraglanaAniPrzycinana() throws Exception {
		HttpResponse<String> odpowiedz = zglos("LIM-11", "10000.00");

		assertThat(odpowiedz.statusCode()).isEqualTo(201);
		assertThat(kwotaZ(odpowiedz.body())).isEqualByComparingTo(LIMIT);
		assertThat(kwotaZ(Files.readString(zdarzenia.resolve("zwrot-LIM-11.json")))).isEqualByComparingTo(LIMIT);
	}

	@Test
	void kryterium12ZwrotOdrzuconyPrzezLimitNieZostawiaWierszaAniZdarzenia() throws Exception {
		String[][] przypadki = { { "LIM-12A", "10000.01" }, { "LIM-12B", "10000.001" }, { "LIM-12C", "1E+10" } };
		for (String[] przypadek : przypadki) {
			assertThat(zglos(przypadek[0], przypadek[1]).statusCode()).isEqualTo(400);

			assertThat(wiersze(przypadek[0])).as("wiersze w zwroty dla %s", przypadek[0]).isZero();
			assertThat(zdarzenia.resolve("zwrot-" + przypadek[0] + ".json")).doesNotExist();
		}
	}

	@Test
	void kryterium13LimitJestStalaSerwisuAKontrolerTylkoMapujeBlad() throws Exception {
		Field limit = ZwrotService.class.getDeclaredField("MAKS_KWOTA");
		limit.setAccessible(true);

		assertThat(Modifier.isStatic(limit.getModifiers()) && Modifier.isFinal(limit.getModifiers())).isTrue();
		assertThat((BigDecimal) limit.get(null)).isEqualByComparingTo(LIMIT);
		assertThat(Arrays.stream(ZwrotController.class.getDeclaredFields()).map(Field::getName)).containsExactly("zwroty");
		assertThat(Arrays.stream(Class.forName("pl.asf.zwroty.web.ZwrotRequest").getRecordComponents())
				.map(skladnik -> skladnik.getName())).containsExactly("numerZamowienia", "kwota", "powod");
	}

	@Test
	void kryterium14KolejnoscWalidacjiNumerKwotaSkalaLimit() throws Exception {
		assertThat(zglos("", "10000.01").body()).contains("Brak numeru zamowienia");
		assertThat(zglos("Z".repeat(31), "10000.01").body()).contains("Numer zamowienia ma wiecej niz 30 znakow");
		assertThat(zglos("LIM-14A", "-0.001").body()).contains("musi byc dodatnia");
		assertThat(zglos("LIM-14B", "10000.001").body()).contains("wiecej niz dwa miejsca po przecinku");
		assertThat(zglos("LIM-14C", "149.999").body()).contains("wiecej niz dwa miejsca po przecinku");
	}

	private int wiersze(String numer) {
		return baza.sql("SELECT COUNT(*) FROM zwroty WHERE numer_zamowienia = :numer").param("numer", numer)
				.query(Integer.class).single();
	}

	private static BigDecimal kwotaZ(String json) {
		Matcher dopasowanie = KWOTA.matcher(json);
		assertThat(dopasowanie.find()).as("pole kwota w: %s", json).isTrue();
		return new BigDecimal(dopasowanie.group(1));
	}

	private HttpResponse<String> zglos(String numer, String kwota) throws IOException, InterruptedException {
		String tresc = "{\"numerZamowienia\":\"" + numer + "\",\"kwota\":" + kwota + "}";
		HttpRequest zadanie = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/zwroty"))
				.header("Content-Type", "application/json").POST(HttpRequest.BodyPublishers.ofString(tresc)).build();
		return HttpClient.newHttpClient().send(zadanie, HttpResponse.BodyHandlers.ofString());
	}
}
