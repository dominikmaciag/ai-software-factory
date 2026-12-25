package pl.asf.magazyn;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;

import org.springframework.stereotype.Service;

import com.tngtech.archunit.junit.AnalyzeClasses;
import com.tngtech.archunit.junit.ArchTest;
import com.tngtech.archunit.lang.ArchRule;

// E027: reguly architektury jako testy (bramka architektury z E019). Wymagania od czlowieka, jak kazdy test.
@AnalyzeClasses(packages = "pl.asf.magazyn")
class ArchitekturaTest {

	@ArchTest
	static final ArchRule serwisyNieZalezaOdWarstwyWeb = noClasses().that().resideInAPackage("..magazyn..")
			.should().dependOnClassesThat().resideInAPackage("..web..");

	@ArchTest
	static final ArchRule klasySerwisowKonczaSieNaService = classes().that().areAnnotatedWith(Service.class)
			.should().haveSimpleNameEndingWith("Service");
}
