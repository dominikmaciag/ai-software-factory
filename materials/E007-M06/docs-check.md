# Docs-check E007 — Skills (M06)

Data: 26.11.2026. Źródła: wyłącznie oficjalna dokumentacja code.claude.com/docs (skills, sub-agents, plugins, slash-commands, hooks, costs, plugin-evals). Zainstalowana wersja: Claude Code 2.1.332. Cytaty ze streszczeń WebFetch; twierdzenia z narracji sprawdzić na stronie przed publikacją.

## Twierdzenia użyte w filmie

| # | Twierdzenie | Źródło | Cytat / uwaga |
|---|---|---|---|
| 1 | Skill to katalog z `SKILL.md`: frontmatter YAML (`name`, `description`, …) i instrukcja w Markdown; Claude używa skilli sam albo wywołujesz `/nazwa` | https://code.claude.com/docs/en/skills | „Every skill needs a SKILL.md file with two parts” |
| 2 | Progressive disclosure: na starcie sesji do kontekstu trafiają tylko opisy skilli; pełna treść ładuje się dopiero przy wywołaniu; inaczej niż CLAUDE.md, które jest w kontekście zawsze | https://code.claude.com/docs/en/skills | „full skill content only loads when invoked”; „Unlike CLAUDE.md content, a skill's body loads only when it's used” |
| 3 | Opis obcinany do 1 536 znaków w listingu; `SKILL.md` trzymać poniżej 500 linii; każda linia treści to koszt przy każdym użyciu; materiały pomocnicze w osobnych plikach, do których `SKILL.md` odsyła | https://code.claude.com/docs/en/skills | „Keep SKILL.md under 500 lines” |
| 4 | Skrypty w katalogu skilla są wykonywane, nie ładowane do kontekstu; `${CLAUDE_SKILL_DIR}` wskazuje katalog skilla; `allowed-tools: Bash(${CLAUDE_SKILL_DIR}/scripts/x.sh *)` pozwala uruchomić je bez pytania | https://code.claude.com/docs/en/skills | „executed, not loaded” |
| 5 | Polecenia `` !`cmd` `` w `SKILL.md`: wynik wstawiany przed przekazaniem treści modelowi; nieudane polecenie przerywa całe wywołanie; `disableSkillShellExecution` je wyłącza; hook `PreSkillShellCommand` może je zablokować | https://code.claude.com/docs/en/skills, https://code.claude.com/docs/en/hooks | |
| 6 | Pola frontmatteru m.in.: `when_to_use`, `argument-hint`, `arguments`, `disable-model-invocation` (tylko człowiek), `user-invocable: false` (tylko Claude), `allowed-tools` (grant na turę, nie ograniczenie), `disallowed-tools`, `model`, `effort`, `context: fork` + `agent`, `background`, `hooks`, `paths` (globy plików aktywujące skill), `shell`; nieznane pola ignorowane | https://code.claude.com/docs/en/skills | |
| 7 | Miejsca: `~/.claude/skills/` (wszystkie projekty), `.claude/skills/` (projekt, w gicie), plugin `skills/` (`/plugin:skill`), managed, zagnieżdżone `<podkatalog>/.claude/skills/`; przy kolizji nazw: enterprise > personal > project; `--add-dir <katalog>` ładuje też skille z `<katalog>/.claude/skills/` | https://code.claude.com/docs/en/skills, https://code.claude.com/docs/en/plugins | „Claude Code loads the skills in that directory's .claude/skills/” |
| 8 | Argumenty: `$ARGUMENTS`, `$ARGUMENTS[N]` / `$N` (od 0); bez placeholdera dopisane jako `ARGUMENTS: <wartość>` | https://code.claude.com/docs/en/skills | |
| 9 | `context: fork` uruchamia skill jako subagenta (nie widzi historii rozmowy); ma sens tylko dla skilli z jawnym zadaniem, nie dla samych wytycznych | https://code.claude.com/docs/en/skills | |
| 10 | Dawne `.claude/commands/` scalono ze skillami; stare pliki działają; nowe rzeczy pisać jako skille; przy kolizji wygrywa skill | https://code.claude.com/docs/en/slash-commands | „Custom commands have been merged into skills” |
| 11 | Subagent: pole `skills:` wstrzykuje PEŁNĄ treść skilla na starcie (do 32 nazw); bez pola subagent i tak może wywołać skille projektu/użytkownika/pluginu narzędziem `Skill`; nie da się wstępnie załadować skilla z `disable-model-invocation: true`; `--agents` JSON przyjmuje `skills`; dostęp blokuje brak `Skill` w `tools` lub `disallowedTools` | https://code.claude.com/docs/en/sub-agents | „The full skill content is injected, not only the description” |
| 12 | Reguły uprawnień `Skill(nazwa)` / `Skill(nazwa *)`; odmowa narzędzia `Skill` wyłącza wszystkie skille | https://code.claude.com/docs/en/skills | |
| 13 | Koszt: opisy wszystkich skilli (także z pluginów) są w kontekście w każdej turze; treść skilla po wywołaniu zostaje w rozmowie; kompaktowanie zachowuje pierwsze 5 000 tokenów każdego skilla, a ponownie dołączone dzielą 25 000 tokenów; CLAUDE.md trzymać poniżej 200 linii, wyspecjalizowane procedury przenosić do skilli | https://code.claude.com/docs/en/skills, https://code.claude.com/docs/en/costs | „Aim to keep CLAUDE.md under 200 lines” |
| 14 | Dobre praktyki: instrukcje jako działania, nie narracja; materiały referencyjne w osobnych plikach; `disable-model-invocation` dla akcji z efektami ubocznymi; przegląd `allowed-tools` skilli projektu w obcym repozytorium (działają nawet w `-p`) | https://code.claude.com/docs/en/skills | |
| 15 | Testowanie: `claude plugin eval` (przypadki w izolowanych sesjach, gradery), `claude plugin eval init`, `claude plugin validate` (składnia, nie zachowanie) | https://code.claude.com/docs/en/plugin-evals | (do E080/E081; w E007 jedno zdanie) |
| 16 | Skille w chmurze: sesje Cloud/Cowork nie czytają `~/.claude/skills/`; synchronizowane skille są lokalnie tylko do odczytu | https://code.claude.com/docs/en/skills | (materiały) |

## Czego dokumentacja NIE opisuje (nasza konwencja)

- „Dobór kompetencji per rola” jako mapowanie rola → skille wstępnie ładowane (`skills:` w agencie) vs. dostępne na żądanie: nasza decyzja; docs opisują tylko mechanizm.
- Przekazanie skilli orkiestratora do sesji projektu przez launcher: wybieramy `--add-dir <katalog przypiętej wersji>` (docs: ładuje skille z tego katalogu) zamiast kopiowania; to konwencja kursu, zgodna z ADR 0002.
- Skill Angular bez projektu Angular w kursie (projekt frontendowy pojawia się w E030): piszemy go jako kompetencję na zapas, w filmie jedno zdanie.

## Niezweryfikowane (dowód w evidence/)

- Czy `--add-dir` w `-p` ładuje skille i czy pojawiają się w kontekście subagentów (dowód: `Skill` tool w strumieniu, raport roli).
- Dokładne liczby tokenów: z pola `usage` w zdarzeniach `assistant` i `result` strumienia (`input_tokens`, `cache_read_input_tokens`); porównanie CLAUDE.md vs skille na tym samym zadaniu.
- Czy `skills:` w `--agents` JSON działa w zainstalowanej wersji (docs: tak).
- `/skill-doctor` i repozytorium anthropics/skills: nie na stronach docs; nie używamy.
