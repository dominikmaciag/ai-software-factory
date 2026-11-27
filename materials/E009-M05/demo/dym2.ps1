# Test dymny 2 (E009): lista zadan. Docs (tools-reference, Task tool availability): narzedzia TaskCreate/TaskUpdate/TaskList/TaskGet
# sa domyslnie tylko na Opus 4.7 / Sonnet 4.6 / Haiku 4.5 i starszych; na innych modelach (nasz lead: Fable 5.2) trzeba je wlaczyc:
# CLAUDE_CODE_ENABLE_TODO_TOOLS=1. Teammate in-process ma je wtedy, gdy ma je sesja nadrzedna. Bez cudzyslowow w promptcie
# (PowerShell nie escapuje ich dla procesu natywnego i argument sie urywa).
$env:CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS = '1'
$env:CLAUDE_CODE_ENABLE_TODO_TOOLS = '1'
$env:CLAUDE_CODE_SUBAGENT_MODEL = 'claude-sonnet-5-5'
Set-Location C:\D\KURS\workspace\orchestrator
Remove-Item -Recurse -Force ..\runtime\sklep-demo\surowe -ErrorAction SilentlyContinue
$prompt = 'Test dymny 2 listy zadan. Najpierw sprawdz (ToolSearch), czy masz narzedzia TaskCreate, TaskUpdate, TaskList, TaskGet i wypisz, ktore sa dostepne. Jesli jest TaskCreate: utworz dwa zadania: [sklep-demo] katalog: wypisz klasy w src/main; oraz [sklep-demo] testy: wypisz nazwy metod testowych w src/test. Spawn two in-process teammates o nazwach katalog i testy (zwykle, bez subagent_type z kontraktem), kazdy ma wziac swoje zadanie, NICZEGO nie edytowac, oznaczyc zadanie jako completed (TaskUpdate) i wyslac Ci wiadomosc z wynikiem. Potem zakoncz teammates (shutdown) i napisz raport: dostepne narzedzia zadan, ile zadan utworzono i zamknieto, ile wiadomosci.'
node scripts/launch.mjs sklep-demo -- $prompt --permission-mode acceptEdits
