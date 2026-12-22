package pl.asf.zamowienia;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;

import org.springframework.stereotype.Service;

import com.tngtech.archunit.junit.AnalyzeClasses;
import com.tngtech.archunit.junit.ArchTest;
import com.tngtech.archunit.lang.ArchRule;

// E019: reguly architektury jako testy (straznik Architecture). Wymagania od czlowieka, jak kazdy test.
@AnalyzeClasses(packages = "pl.asf.zamowienia")
class ArchitekturaTest {

	@ArchTest
	static final ArchRule serwisyNieZalezaOdWarstwyWeb = noClasses().that().resideInAPackage("..zamowienia..")
			.should().dependOnClassesThat().resideInAPackage("..web..");

	@ArchTest
	static final ArchRule klasySerwisowKonczaSieNaService = classes().that().areAnnotatedWith(Service.class)
			.should().haveSimpleNameEndingWith("Service");
}
