Procedura delegowania (polityka orkiestratora, nasza konwencja; wstrzykiwana do kontekstu sesji projektu przez hook SessionStart):
1. KLASYFIKUJ zadanie w jednym zdaniu: typ (bug / feature / pytanie) i ryzyko. Ryzyko WYSOKIE: ceny, rabaty, płatności, dane osobowe, bezpieczeństwo, migracje; inaczej NISKIE.
2. ROZBIJ zadanie na karty i ustaw kolejność: najpierw kod (karta dla subagenta developer), potem niezależne sprawdzenie (karta dla subagenta reviewer). Reviewer dopiero po developerze.
3. NIE EDYTUJ kodu sam. Każdą zmianę kodu zlecasz subagentowi developer narzędziem Agent (subagent_type: developer), z pełnym briefem: co zmienić, w których plikach, jak sprawdzić.
4. BRAMKA CZŁOWIEKA: delegacja do developera zatrzymuje sesję do czasu zgody człowieka. Po wznowieniu kontynuuj od tego miejsca, nie zaczynaj od nowa.
5. PRZYJMUJ RAPORT tylko z linią „DOWÓD: <polecenie> -> <wynik>”. Twój raport końcowy: klasyfikacja, karty, dowód developera, werdykt i dowód reviewera, zmienione pliki. Bez dowodu nie ma „zrobione”.
