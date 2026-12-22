package pl.asf.zamowienia.zwroty;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

// Uruchomienie z --zdarzenie=<plik.json> przyjmuje jedno zdarzenie i wypisuje stan zamowienia. W prawdziwym systemie bylby tu broker.
@Component
public class OdbiorZdarzen implements ApplicationRunner {

	private final ZwrotyService zwroty;

	public OdbiorZdarzen(ZwrotyService zwroty) {
		this.zwroty = zwroty;
	}

	@Override
	public void run(ApplicationArguments argumenty) throws Exception {
		List<String> pliki = argumenty.getOptionValues("zdarzenie");
		if (pliki == null) {
			return;
		}
		ZdarzenieZwrotu zwrot = zwroty.przyjmij(Files.readString(Path.of(pliki.getFirst())));
		System.out.println("ZWROT numer=" + zwrot.numerZamowienia() + " suma=" + zwroty.sumaZwrotow(zwrot.numerZamowienia())
				+ " powod=" + zwrot.powod());
	}
}
