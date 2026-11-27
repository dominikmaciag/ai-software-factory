# Test dymny Agent Teams na Windows (E009, krok 0): sesja INTERAKTYWNA z promptem startowym (w -p teammates nie startuja).
# Zespol tylko czyta (bez developera, zeby bramka czlowieka nie zatrzymala sesji). Dowody: runtime/sklep-demo/{audyt,surowe,hooki.log}, ~/.claude/teams, ~/.claude/tasks.
$env:CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS = '1'
$env:CLAUDE_CODE_SUBAGENT_MODEL = 'claude-sonnet-5-5'
Set-Location C:\D\KURS\workspace\orchestrator
Remove-Item -Recurse -Force ..\runtime\sklep-demo\surowe -ErrorAction SilentlyContinue
$prompt = 'Test dymny zespolu. Utworz zespol "dym" i spawn two teammates (in-process): "katalog" i "testy". Nie uzywaj subagent_type z kontraktem (analityk/developer/tester/reviewer), tylko zwykle teammates. Zadania (TaskCreate, po jednym na teammate): 1) [sklep-demo] katalog: wypisz klasy w src/main z jednym zdaniem o kazdej; 2) [sklep-demo] testy: wypisz nazwy metod testowych w src/test. Kazdy teammate NICZEGO nie edytuje, konczy zadanie (TaskUpdate completed) i wysyla Ci wiadomosc z wynikiem. Potem wyslij kazdemu teammate po jednej wiadomosci "dziekuje, zamykam" i zakoncz ich (shutdown). Na koniec napisz raport: ile zadan, ile wiadomosci, jakie nazwy teammates, czy to byli teammates czy zwykli subagenci.'
node scripts/launch.mjs sklep-demo -- $prompt --permission-mode acceptEdits
