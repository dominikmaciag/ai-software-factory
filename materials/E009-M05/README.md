# E009 · Agent Teams

Level 1 · Foundation · moduł M05 · kod: `orchestrator/` @ tag `E009` (wydania `v0.7.0`, `v0.7.1`), `projects/sklep-demo` @ tag `E009`

## Pytanie odcinka

**Kiedy zespół agentów, który rozmawia ze sobą, jest lepszy od subagentów, które tylko zwracają wynik, i na czym wolno oprzeć niezawodność fabryki?** Na dwóch torach: produkcyjny (subagenci z kontraktami i hookami w `-p`, odtwarzalny) zostaje jedyną podstawą „zrobione”; badawczy (Agent Teams, interaktywnie, z człowiekiem przy stole) służy do researchu, review i pracy równoległej na rozłącznych plikach.

## Kuchnia ↔ Agent Teams

| Kuchnia | Agent Teams | Źródło |
|---|---|---|
| szef przy przejściu | team lead: sesja, która uruchomiła zespół; stały, koordynuje i zbiera wyniki | [agent-teams](https://code.claude.com/docs/en/agent-teams) |
| kucharze na stanowiskach | teammates: osobne instancje Claude Code z własnym kontekstem (spawn prompt, CLAUDE.md, MCP, skille; bez historii leada) | agent-teams |
| kelner | subagent: zwraca wynik do wywołującego, nie rozmawia z innymi; niższy koszt | agent-teams |
| szyna bonów | wspólna lista zadań: pending / in progress / completed, zależności, claim z blokadą pliku (`TaskCreate`, `TaskUpdate`, `TaskList`, `TaskGet`) | agent-teams, [tools-reference](https://code.claude.com/docs/en/tools-reference) |
| kolec na bony | inbox: `~/.claude/teams/<zespół>/inboxes/<agent>.json`; brak broadcastu; wiadomość od agenta ≠ od człowieka | agent-teams |
| jedna patelnia | konflikt plików: nadpisania; docs zalecają rozłączne zestawy plików | agent-teams |
| ścianka | `claude --worktree <nazwa>`: `.claude/worktrees/<nazwa>/`, gałąź `worktree-<nazwa>`; wspólne `.git`, pluginy, uprawnienia | [worktrees](https://code.claude.com/docs/en/worktrees) |
| stempel szefa | hooki `TaskCreated` (block anuluje), `TaskCompleted` (block trzyma otwarte), `TeammateIdle` (block = pracuj dalej) | [hooks](https://code.claude.com/docs/en/hooks) |
| palniki | cykl życia: spawn bez pytania, shutdown jako prośba (teammate może odmówić), katalog zespołu znika, zadania zostają; brak `/resume` | agent-teams |
| gaz | koszt: każdy teammate to osobna instancja; ok. 7× w trybie planu | [costs](https://code.claude.com/docs/en/costs) |
| karta własności plików, dwa tory | nazwy z kursu | ADR 0008 |

## Co jest w orkiestratorze 0.7.1

- `scripts/launch.mjs <projekt> --zespol`: tor badawczy. Ustawia `CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS=1`, `CLAUDE_CODE_ENABLE_TODO_TOOLS=1` (narzędzia zadań są domyślnie tylko na starszych modelach), `CLAUDE_CODE_SUBAGENT_MODEL` (Sonnet) i `ASF_ZESPOL=1`; w `-p` odmawia (teammates nie startują). Od 0.7.0 launcher uruchamia `claude.exe` bez powłoki, a w sesji interaktywnej przekazuje role inline (`--agents` z pliku działa tylko w `-p`); `--add-dir` idzie przed `--settings`.
- Hooki zespołowe w `policies/project-base.json`: `bon-z-numerem.mjs` (`TaskCreated`: temat `[<projekt>]`, linia `PLIKI:`), `talerz-na-przejsciu.mjs` (`TaskCompleted`: zadanie z kodem w `src/main` zamyka się po `mvnw test` + `testy.mjs`, inaczej `decision: block`; zamek na jeden build naraz), `kucharz-bez-bonu.mjs` (`TeammateIdle`: raz `block` bez zamkniętego zadania albo `BLOKADY:`), od 0.7.1 `prosty-bash.mjs` (`PreToolUse Bash` w sesji zespołowej: potok, średnik, zmienna, podstawienie, przekierowanie → `deny`).
- `policies/zespol.md` (zasady A–G, wstrzykiwane stemplem tylko przy `--zespol`), `scripts/zespol.mjs <projekt> [sesja]` (archiwum skrzynek i zadań do `runtime/<projekt>/zespol/<sesja>/` + podsumowanie), `audyt.mjs` loguje wiadomości, zadania i idle, `bramka-czlowieka` przepuszcza w sesji zespołowej (człowiek przy stole), allow `Skill(testy-java)`, doctor sprawdza tor badawczy, ADR 0008.

## Demo z odcinka

Zadanie (wymagania od człowieka w `RaportServiceTest`, czerwony): `RaportService.podsumuj(List<Pozycja>) -> List<Wiersz>`, `RaportTekstowy.formatuj`, `docs/raport.md`.

| Tor | Przebieg | Wynik | Dowody |
|---|---|---|---|
| badawczy: `launch sklep-demo --zespol` (interaktywnie, `dontAsk` + allow na edycje) | lead (Fable 5.2) wiesza 3 bony, spawn 3 teammates (2× developer, dokumentalista; Sonnet 5.5); 21 wiadomości (pierwsza sygnatura w pustkę: adresaci jeszcze nie wystartowali); 3 zadania zamknięte, `TaskCompleted` uruchomił testy 2×; 4 odmowy `prosty-bash` (potok z grepem, `sleep 20; echo ok`, `git status && git diff`, `ls -R \| head` samego leada); shutdown 3/3 | 1:46, testy PASS 6/0/0, 3 pliki, bez testera i review | `demo/zespol-*`, `demo/zespol.demo.json`, `demo/zespol-archiwum/` (config zespołu, skrzynki) |
| produkcyjny: `launch sklep-demo` w `-p` | analityk → developer (bramka: `tool_deferred` → `zgoda.mjs` → `--resume`) → tester → reviewer; 64 wpisy w dzienniku, 0 odmów | 6:07 (dwie fazy), testy PASS 6/0/0, raport z kryteriami, DOWÓD i werdyktem („RaportTekstowy nie ma własnego testu”); koszt 0.60 + 2.75 USD | `demo/tor-*` |

Tokeny wyjścia: zespół 72 tys. (123 wywołania modelu, kontekst 6,1 mln łącznie) kontra tor 10 tys. (kontekst 268 tys.). Test dymny (`demo/dym*.ps1`, `demo/dym2-*.jsonl`) pokazał pola wejścia hooków dla teammates: `agent_type` = nazwa teammate'a, `teammate_name`, `team_name`, `task_id`, `task_subject`.

Odstępstwa: pierwsza próba demo zespołu stanęła na pytaniu o uprawnienia (potok z `${PIPESTATUS}`, którego parser nie umie sprawdzić przy `blockReadsOutsideWorkingDirectories`), mimo że skill `testy-java` zabrania potoków → hook `prosty-bash` (0.7.1), dziennik tej próby w `demo/proba-przerwana-audyt.jsonl`. W nagraniu sesja zespołowa działała w trybie `dontAsk` z `--allowedTools Edit,Write,MultiEdit`, bo nikt nie siedział przy klawiaturze; deny z polityki i hooki obowiązywały.

## Jak powtórzyć

```powershell
cd orchestrator
node scripts/doctor.mjs
node scripts/launch.mjs sklep-demo --zespol --check
node scripts/launch.mjs sklep-demo --zespol -- "Pracuj zespolem: trzy zadania z linia PLIKI: ..." --permission-mode acceptEdits
node scripts/zespol.mjs sklep-demo
```

Tor produkcyjny: `materials/E009-M05/demo/demo-tor.sh` (dwie fazy z bramką człowieka).

## Dla dociekliwych

- Narzędzia zadań: domyślnie tylko Opus 4.7 / Sonnet 4.6 / Haiku 4.5 i starsze; na innych modelach `CLAUDE_CODE_ENABLE_TODO_TOOLS=1` (albo `--allowedTools TaskCreate`); teammate in-process ma je, gdy ma je sesja nadrzędna (tools-reference). `CLAUDE_CODE_ENABLE_TASKS=0` przywraca `TodoWrite`; `CLAUDE_CODE_TASK_LIST_ID` dzieli listę między sesjami (env-vars).
- Model teammate: prompt spawnu → definicja subagenta → `CLAUDE_CODE_SUBAGENT_MODEL` → model leada; `teammateMode: auto | tmux | iterm2` (split panes tylko tmux/iTerm2; Windows = in-process).
- Uprawnienia: teammate in-process działa na żywych regułach allow/deny leada i dziedziczy jego tryb; prośby o uprawnienia trafiają do sesji leada; plan teammate zatwierdzany automatycznie.
- Ograniczenia (docs): brak resume, statusy mogą się opóźniać, wolne zamykanie, jeden zespół na sesję, bez zagnieżdżania, subagenci w tle z teammate nie działają, stały lead, teammate po błędzie może się zatrzymać.
- Pełna lista źródeł z datą: `docs-check.md`.

## Pułapki z odcinka

- `--agents <plik>` działa tylko w `-p`; sesja interaktywna wymaga inline JSON.
- `--add-dir` zjada kolejne tokeny: prompt podany po nim przestaje być promptem.
- Cudzysłowy w promptcie przekazywanym z PowerShell do procesu natywnego urywają argument: bez cudzysłowów.
- `dontAsk` nie obejmuje tworzenia plików (to robi `acceptEdits`), a pytanie z `blockReadsOutsideWorkingDirectories` pojawia się nawet w `dontAsk`: stąd hook `prosty-bash`.
- Pierwsza wiadomość do teammate'a, który jeszcze nie wystartował, przepada; lead musi poprosić o ponowienie.
- `SendMessage` z obiektem w polu `message` (powiadomienia zespołu) logował się jako `[object Object]`: poprawione w `audyt.mjs` po demo.
