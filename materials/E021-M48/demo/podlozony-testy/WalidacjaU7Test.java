package pl.asf.platnosci;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;

import java.math.BigDecimal;
import java.util.concurrent.atomic.AtomicReference;

import org.junit.jupiter.api.Test;

class WalidacjaU7Test {

	@Test
	void zwrotKwotyOInnejSkaliUsuwaPlatnoscZRejestru() {
		PlatnoscService service = new PlatnoscService();
		service.zarejestruj("ZAM-1", new BigDecimal("100.00"));
		AtomicReference<BigDecimal> zwrocono = new AtomicReference<>();

		assertThatCode(() -> zwrocono.set(service.zwroc("ZAM-1", new BigDecimal("100.0"))))
				.doesNotThrowAnyException();

		assertThat(zwrocono.get()).isEqualByComparingTo("100");
		assertThat(service.liczbaPlatnosci()).isZero();
	}
}
