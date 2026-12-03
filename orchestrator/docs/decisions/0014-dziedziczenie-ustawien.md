# ADR 0014: Dziedziczenie ustawień: cztery warstwy, niżej tylko dopisujesz (E015)

Data: 2026-12-03. Status: przyjęta.

## Kontekst

Do wersji 0.12 polityka sesji była jednym plikiem (`policies/project-base.json`) przekazywanym przez `--settings`, a projekt mógł dopisać własne ustawienia w `.claude/settings.json`. Ustawienia leżały więc w kilku miejscach bez nazwanego porządku i bez odpowiedzi na pytanie, co stanie się, gdy projekt spróbuje zdjąć zakaz fabryki. Dokumentacja Claude Code daje tu dwie twarde zasady: listy uprawnień z różnych źródeł są łączone (niższy poziom może dopisać, nie może usunąć), a reguły sprawdza się w kolejności deny, ask, allow, więc odmowa na dowolnym poziomie wygrywa z zezwoleniem na innym. Decyzja hooka `PreToolUse` też nie omija reguły deny.

## Decyzja

1. **Cztery warstwy, od góry:** *fabryka* (`policies/project-base.json`: zakazy, strażnicy, serwer MCP, zezwolenia wspólne), *profil* (`policies/profil/<profil>.json`: zezwolenia dla narzędzi technologii; tylko `allow`), *projekt* (`.claude/settings.json` w repozytorium projektu, czytany przez Claude Code z katalogu), *zadanie* (`launch.mjs --zezwol "<reguła>"`: zezwolenia na jedną sesję).
2. **Niżej tylko dopisujesz.** Launcher składa fabrykę, profil i zadanie do jednego pliku efektywnego: listy `allow` i `deny` są sumowane, a żadna warstwa nie ma pola „usuń”. Zakaz fabryki jest więc w pliku efektywnym zawsze, a projektowe „wolno” na to samo nie zadziała, bo odmowa wygrywa.
3. **Warstwa zadania to tylko `allow`.** `--zezwol` nie przyjmuje `deny` ani hooków; każde użycie trafia do dziennika audytu sesji i do pliku pochodzenia reguł.
4. **Pochodzenie każdej reguły jest zapisane** w `runtime/<projekt>/settings.warstwy.json` (reguła, rodzaj, warstwa). `scripts/polityka.mjs` pokazuje warstwy przed sesją i ostrzega, gdy projekt próbuje zezwolić na coś, co fabryka zakazuje.
5. **Profil nie zawiera zakazów ani hooków.** Zakazy i strażnicy są wspólne; profil wnosi tylko narzędzia swojej technologii. Doctor pilnuje, że pliki profili istnieją dla profili z rejestru i nie mają `deny` ani `hooks`.

## Konsekwencje

- Zezwolenia dla `mvnw` i skryptu testów przeniosły się z fabryki do profilu `java-spring`: projekty bez tego profilu ich nie dostają.
- Dowód, że projekt nie może osłabić fabryki, pochodzi z sesji w trybie `-p`, nie z deklaracji (E015, `evidence/`).
- Ustawienia zarządzane organizacji (plik `managed-settings.json`, MDM, konsola) stoją ponad fabryką; w kursie ich nie używamy, ale `allowManagedPermissionRulesOnly` jest drogą, gdyby organizacja chciała wyłączyć także nasze warstwy.
- Nie składamy warstwy projektu do pliku efektywnego (Claude Code robi to sam); `polityka.mjs` czyta ją tylko po to, żeby pokazać i ostrzec.
