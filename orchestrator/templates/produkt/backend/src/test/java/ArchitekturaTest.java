package pl.asf.{{PAKIET}};

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;

import org.springframework.stereotype.Service;
import org.springframework.web.bind.annotation.RestController;

import com.tngtech.archunit.junit.AnalyzeClasses;
import com.tngtech.archunit.junit.ArchTest;
import com.tngtech.archunit.lang.ArchRule;

// Reguly architektury jako testy (bramka architektura, E019). Wymagania od czlowieka, jak kazdy test.
// allowEmptyShould(true): w pustym szkielecie regula bez pasujacych klas przechodzi (ArchUnit domyslnie uznaje to za blad: failOnEmptyShould).
// Uklad pakietow produktu: ..web.. (kontrolery REST) -> ..domena.. (serwisy, model); domena nie zna warstwy web.
@AnalyzeClasses(packages = "pl.asf.{{PAKIET}}")
class ArchitekturaTest {

	@ArchTest
	static final ArchRule domenaNieZalezyOdWarstwyWeb = noClasses().that().resideInAPackage("..domena..")
			.should().dependOnClassesThat().resideInAPackage("..web..").allowEmptyShould(true);

	@ArchTest
	static final ArchRule serwisyKonczaSieNaService = classes().that().areAnnotatedWith(Service.class)
			.should().haveSimpleNameEndingWith("Service").allowEmptyShould(true);

	@ArchTest
	static final ArchRule kontroleryTylkoWWeb = classes().that().areAnnotatedWith(RestController.class)
			.should().resideInAPackage("..web..").allowEmptyShould(true);
}
