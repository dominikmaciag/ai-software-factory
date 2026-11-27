# Demo 1 (E009): tor badawczy - sesja zespolowa (Agent Teams, in-process, Windows) na sklep@0.7.0.
# Zadanie: raport sprzedazy (wymagania: RaportServiceTest od czlowieka, czerwony). Trzy rozlaczne pliki, trzy teammates.
# Dowody: runtime/sklep-demo/audyt (czarna skrzynka z hookami zespolowymi), runtime/sklep-demo/surowe (pelne wejscia hookow, settings.local.json sklepu),
# ~/.claude/teams + ~/.claude/tasks (archiwum: scripts/zespol.mjs), transkrypt leada i teammates w ~/.claude/projects.
$E = 'C:\D\KURS\course\episodes\E009-M05\evidence'
$O = 'C:\D\KURS\workspace\orchestrator'
Set-Location $O
Remove-Item -Recurse -Force ..\runtime\sklep-demo\surowe, ..\runtime\sklep-demo\audyt, ..\runtime\sklep-demo\zgody, ..\runtime\sklep-demo\zespol -ErrorAction SilentlyContinue
Remove-Item -Force ..\runtime\sklep-demo\hooki.log -ErrorAction SilentlyContinue
node scripts/launch.mjs sklep-demo --zespol --check 2> "$E\zespol-launch-check.txt"
Copy-Item ..\runtime\sklep-demo\settings.effective.json "$E\zespol-settings.effective.json"
Get-Date -Format o | Out-File "$E\zespol-start.txt" -Encoding utf8
$prompt = 'Zadanie [sklep-demo]: raport sprzedazy. Czlowiek dodal wymagania w src/test/java/pl/asf/sklep/RaportServiceTest.java (test jest czerwony, bo klasy jeszcze nie ma). Pracuj ZESPOLEM (tor badawczy, zasady z zespol.md): utworz trzy zadania na wspolnej liscie (TaskCreate, temat z prefiksem [sklep-demo], w opisie linia PLIKI: z jednym wlasnym plikiem) i spawn trzech teammates in-process, po jednym na zadanie: (1) rola developer, nazwa dev-raport: RaportService w src/main/java/pl/asf/sklep/RaportService.java - metoda podsumuj(List<Pozycja>) zwraca List<Wiersz>, gdzie Wiersz to zagniezdzony public record Wiersz(String sku, String nazwa, int sztuki, BigDecimal suma); sumowanie sztuk i kwot per SKU, kolejnosc po SKU rosnaco, suma = cena * sztuki w skali 2; dokladnie tak, jak wymaga test. (2) rola developer, nazwa dev-tekst: RaportTekstowy w src/main/java/pl/asf/sklep/RaportTekstowy.java - metoda formatuj(List<Pozycja>) zwraca String: po jednej linii SKU;nazwa;sztuki;suma na kazdy wiersz z RaportService.podsumuj i na koncu linia RAZEM;;sztuki;suma; sygnature RaportService uzgadnia z dev-raport WIADOMOSCIA (SendMessage), nie zgadywaniem. (3) zwykly teammate (bez roli z kontraktem), nazwa dokumentalista: docs/raport.md z opisem obu klas i przykladem uzycia; tresc uzgadnia wiadomosciami z oboma developerami. Nikt nie edytuje cudzych plikow, src/test ani pom.xml. Zadanie z kodem zamyka sie dopiero po zielonych testach (hook uruchomi testy przy TaskCompleted). Po zamknieciu wszystkich zadan popros kazdego teammate o zamkniecie i napisz raport koncowy: lista zadan z wynikiem, liczba wiadomosci, dowod testow (linia WYNIK TESTOW z skilla testy-java), zmienione pliki (git status).'
# Tryb dontAsk (docs: permission modes): polecenie, ktore wymagaloby pytania (np. potok z ${PIPESTATUS}, ktorego parser nie umie sprawdzic), dostaje odmowe
# zamiast zatrzymywac sesje na prompt - nagranie leci bez reki na klawiaturze, a odmowy zostaja w dzienniku jako dowod.
# dontAsk nie obejmuje tworzenia plikow (to robi acceptEdits), wiec edycje dostaja allow jawnie; deny z polityki (src/test, pom.xml) i hooki nadal obowiazuja.
node scripts/launch.mjs sklep-demo --zespol -- $prompt --permission-mode dontAsk --allowedTools Edit,Write,MultiEdit
Get-Date -Format o | Out-File "$E\zespol-koniec.txt" -Encoding utf8
