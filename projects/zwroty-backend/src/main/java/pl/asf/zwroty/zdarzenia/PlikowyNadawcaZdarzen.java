package pl.asf.zwroty.zdarzenia;

import java.nio.file.Path;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import pl.asf.zwroty.domena.NadawcaZdarzen;
import pl.asf.zwroty.domena.ZwrotZarejestrowany;
import tools.jackson.databind.json.JsonMapper;

// Zdarzenie wychodzi jako plik JSON. W prawdziwym systemie bylby tu broker.
@Component
public class PlikowyNadawcaZdarzen implements NadawcaZdarzen {

	private final JsonMapper json;
	private final Path katalog;

	public PlikowyNadawcaZdarzen(JsonMapper json, @Value("${zwroty.katalog-zdarzen:target/zdarzenia}") Path katalog) {
		this.json = json;
		this.katalog = katalog;
	}

	@Override
	public void wyslij(ZwrotZarejestrowany zdarzenie) {
		katalog.toFile().mkdirs();
		json.writeValue(katalog.resolve("zwrot-" + zdarzenie.numerZamowienia() + ".json"), zdarzenie);
	}
}
