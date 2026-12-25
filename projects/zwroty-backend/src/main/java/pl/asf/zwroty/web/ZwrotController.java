package pl.asf.zwroty.web;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import pl.asf.zwroty.domena.Zwrot;
import pl.asf.zwroty.domena.ZwrotService;

@RestController
@RequestMapping("/api/zwroty")
public class ZwrotController {

	private final ZwrotService zwroty;

	public ZwrotController(ZwrotService zwroty) {
		this.zwroty = zwroty;
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	public Zwrot zarejestruj(@RequestBody ZwrotRequest zgloszenie) {
		return zwroty.zarejestruj(zgloszenie.numerZamowienia(), zgloszenie.kwota(), zgloszenie.powod());
	}

	@GetMapping
	public HistoriaZwrotow historia(@RequestParam(required = false) String numerZamowienia) {
		List<Zwrot> zwrotyZamowienia = zwroty.historia(numerZamowienia);
		List<PozycjaHistorii> pozycje = zwrotyZamowienia.stream()
				.map(zwrot -> new PozycjaHistorii(zwrot.id(), zwrot.kwota(), zwrot.powod()))
				.toList();
		return new HistoriaZwrotow(numerZamowienia, pozycje, zwroty.suma(zwrotyZamowienia));
	}

	@GetMapping("/{id}")
	public Zwrot znajdz(@PathVariable long id) {
		return zwroty.znajdz(id);
	}

	@ExceptionHandler(IllegalArgumentException.class)
	@ResponseStatus(HttpStatus.BAD_REQUEST)
	public String bledneZgloszenie(IllegalArgumentException blad) {
		return blad.getMessage();
	}
}
