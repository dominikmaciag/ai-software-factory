package pl.asf.{{PAKIET}};

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationContext;

// Test dymny szkieletu: kontekst Spring wstaje. Kolejne testy to wymagania od czlowieka (ADR 0004).
@SpringBootTest
class {{KLASA}}ApplicationTest {

	@Autowired
	private ApplicationContext kontekst;

	@Test
	void kontekstWstaje() {
		assertThat(kontekst).isNotNull();
		assertThat(kontekst.getBeansWithAnnotation(org.springframework.boot.autoconfigure.SpringBootApplication.class)).hasSize(1);
	}
}
