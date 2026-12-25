# Docs-check E027 (M54) — Review Freshness

Sprawdzone 24.12.2026 w oficjalnej dokumentacji. Źródła Claude Code: [hooks](https://code.claude.com/docs/en/hooks), [hooks-guide](https://code.claude.com/docs/en/hooks-guide), [Agent SDK hooks](https://code.claude.com/docs/en/agent-sdk/hooks), [permissions](https://code.claude.com/docs/en/permissions), [checkpointing](https://code.claude.com/docs/en/checkpointing), [Agent SDK file checkpointing](https://code.claude.com/docs/en/agent-sdk/file-checkpointing), [Agent SDK sessions](https://code.claude.com/docs/en/agent-sdk/sessions), [how Claude Code works](https://code.claude.com/docs/en/how-claude-code-works), [tools reference](https://code.claude.com/docs/en/tools-reference), [code review](https://code.claude.com/docs/en/code-review), [worktrees](https://code.claude.com/docs/en/worktrees), [best practices](https://code.claude.com/docs/en/best-practices), [settings reference](https://code.claude.com/docs/en/settings-reference). Adres `platform.claude.com/docs/en/agent-sdk/file-checkpointing` przekierowuje na stronę w `code.claude.com`.

Jak czytać cytaty: strony Claude Code czytało narzędzie, które streszcza treść. Punkty 1–13 (hooki) przeszły dwa niezależne odczyty i oba dały to samo brzmienie. Punkty 14–29 mają jeden odczyt. Przed zacytowaniem czegokolwiek w materiałach dla kursantów trzeba porównać cytat ze stroną w przeglądarce. Strony GitHuba, GitLaba i Gita (sekcje na końcu) przyszły jako tekst strony, z jednym wyjątkiem opisanym przy punkcie G2.

## Co mówi dokumentacja

### Hook po zapisie pliku (`PostToolUse`)

1. **Kiedy działa.** Po wykonaniu narzędzia. „The tool has already run by the time the hook fires, so any files written, commands executed, or network requests sent have already taken effect.” Wejście: `tool_name`, `tool_input`, `tool_response`, `tool_use_id`, `duration_ms` i pola wspólne ([hooks](https://code.claude.com/docs/en/hooks), sekcja PostToolUse).
2. **Co może zwrócić.** `decision: "block"` z `reason`: „adds the `reason` next to the tool result. Claude still sees the original output; to replace it, use `updatedToolOutput`.” `additionalContext`: „String added to Claude's context alongside the tool result.” Kod wyjścia 2 niczego tu nie blokuje, tekst ze stderr trafia do Claude ([hooks](https://code.claude.com/docs/en/hooks)).
3. **Nie cofa zapisu.** „`PostToolUse` hooks can't undo actions since the tool has already executed.” ([hooks-guide](https://code.claude.com/docs/en/hooks-guide), sekcja Limitations).
4. **Widzi tylko zapisy narzędziami Claude Code.** „Claude Code doesn't run a `PostToolUse` hook matching `Edit|Write` when a `Bash` command or a process outside Claude Code rewrites the same file.” Zaraz potem: „To run a hook when a specific file changes on disk, whatever wrote it, use FileChanged.” ([hooks](https://code.claude.com/docs/en/hooks)).
5. **Dopasowanie.** Przykład z dokumentacji to `Edit|Write`. Wartości `Edit|Write` i `Edit, Write` pasują do każdego z tych narzędzi dokładnie ([hooks](https://code.claude.com/docs/en/hooks), [hooks-guide](https://code.claude.com/docs/en/hooks-guide)).
6. **Zmiany zrobione przez Bash.** Claude Code może zapisać listę plików zmienionych poleceniem Bash w repozytorium Git i podać ją w `tool_response.bashEditDiff`. „The list is best effort and in public beta. Claude Code can miss a change, include a file that another process changed at the same time, or stop at its size limits.” Wymaga Claude Code 2.1.269 lub nowszego ([hooks](https://code.claude.com/docs/en/hooks)). Drugi odczyt znalazł tę notkę w części o Bash, a nie w sekcji PostToolUse.

### Hook przed zakończeniem pracy (`Stop`, `SubagentStop`)

7. **Kiedy działa `Stop`.** Gdy główny agent kończy odpowiedź. „Does not run if the stoppage occurred due to a user interrupt. For that case, use Interrupt.” ([hooks](https://code.claude.com/docs/en/hooks), sekcja Stop). Poradnik dodaje: „`Stop` hooks fire whenever Claude finishes responding.”, czyli po każdej odpowiedzi, a nie tylko na końcu zadania ([hooks-guide](https://code.claude.com/docs/en/hooks-guide)).
8. **Jak zatrzymuje zakończenie.** `decision: "block"` z `reason` albo kod wyjścia 2 (wtedy powodem jest stderr). Bez `decision` sesja kończy normalnie. Wejście ma `last_assistant_message` ([hooks](https://code.claude.com/docs/en/hooks)).
9. **Ochrona przed zapętleniem.** Pole `stop_hook_active`: „`true` when Claude Code is already continuing as a result of a stop hook. Check this value or process the transcript to avoid blocking on a condition that will never resolve.” Limit: „after stop hooks have continued the turn eight times in a row, Claude Code overrides the next block and ends the turn.” Licznik zeruje wywołanie narzędzia. Zmienna `CLAUDE_CODE_STOP_HOOK_BLOCK_CAP` zmienia limit ([hooks](https://code.claude.com/docs/en/hooks)).
10. **`SubagentStop`.** To samo wejście co `Stop` plus `agent_id`, `agent_type` i `agent_transcript_path`. Blokada przez `decision: "block"` z `reason` ([hooks](https://code.claude.com/docs/en/hooks)).

### Inne fakty o hookach używane w planie

11. **Pole `if`.** „Permission rule syntax to filter when this hook runs, such as `"Bash(git *)"` or `"Edit(*.ts)"`.” Sprawdzane tylko dla `PreToolUse`, `PostToolUse`, `PostToolUseFailure`, `PermissionRequest`, `PermissionDenied` i `PreSkillShellCommand`. Mieści jedną regułę ([hooks](https://code.claude.com/docs/en/hooks)). Strona uprawnień podaje regułę `Bash(git commit *)` jako przykład i wyjaśnia: „The space before a trailing `*` is part of the rule.” ([permissions](https://code.claude.com/docs/en/permissions)).
12. **Hooki w trybie `-p` i w Agent SDK.** „`-p` or SDK session: Claude Code never shows the dialog and treats the folder as trusted, so hooks committed in a repository's `.claude/settings.json` run in a folder you've never trusted.” ([hooks](https://code.claude.com/docs/en/hooks)). Strona SDK: `PostToolUse` i `Stop` są dostępne w obu SDK, a hooki z plików ustawień działają, gdy włączone jest odpowiednie źródło w `settingSources` ([Agent SDK hooks](https://code.claude.com/docs/en/agent-sdk/hooks)).
13. **`FileChanged`.** „Claude Code detects changes with a filesystem watcher, not by inspecting tool calls, so it runs the hook no matter what changed the file.” Dopasowanie to lista dosłownych nazw plików w katalogu roboczym rozdzielonych znakiem `|`. Wejście: `file_path` i `event` (`change`, `add`, `unlink`). „FileChanged hooks have no decision control. They can't block the file change from occurring.” Z wyjścia Claude Code czyta tylko `watchPaths` (zastępuje dynamiczną listę obserwowanych ścieżek) i `systemMessage`, który w sesji interaktywnej widzi użytkownik ([hooks](https://code.claude.com/docs/en/hooks)).

### Checkpointy i cofanie zmian w Claude Code

14. **Co jest zapisywane.** „Every prompt you send that starts a turn creates a new checkpoint”. Sesja trzyma migawki plików dla 100 ostatnich checkpointów. Śledzone są zmiany zrobione narzędziami edycji plików ([checkpointing](https://code.claude.com/docs/en/checkpointing)).
15. **Jak cofnąć.** `/rewind` (alias `/undo`) albo dwa razy `Esc` przy pustym polu. Menu: „Restore code and conversation”, „Restore conversation”, „Restore code”, „Summarize from here”, „Summarize up to here”, „Never mind” ([checkpointing](https://code.claude.com/docs/en/checkpointing)).
16. **Czego cofanie nie obejmuje.** „A file that only Bash commands changed isn't tracked and stays as it is.” Przywrócenie kodu może też skasować cudzą pracę: „restoring code can discard changes you or another session made to that file after the selected checkpoint.” Zmiany większości subagentów nie są zapisywane ([checkpointing](https://code.claude.com/docs/en/checkpointing)).
17. **Trwałość.** Checkpointy są zapisane razem z rozmową i działają po wznowieniu sesji. Migawki znikają domyślnie około 30 dni po ostatnim zapisie; okres wydłuża `cleanupPeriodDays`. Ustawienie `fileCheckpointingEnabled` włącza i wyłącza migawki ([checkpointing](https://code.claude.com/docs/en/checkpointing), [settings reference](https://code.claude.com/docs/en/settings-reference)).
18. **Checkpoint to nie Git.** „For permanent version history and collaboration, continue using version control, such as Git” ([checkpointing](https://code.claude.com/docs/en/checkpointing)). „Checkpoints are separate from git and remain available when you resume a conversation.” oraz „Actions that affect remote systems (databases, APIs, deployments) can't be checkpointed.” ([how Claude Code works](https://code.claude.com/docs/en/how-claude-code-works)).
19. **Agent SDK.** Opcja `enableFileCheckpointing: true`, cofanie metodą `rewindFiles()`, punkt przywrócenia to UUID wiadomości użytkownika (do ich odbioru służy `extraArgs: { "replay-user-messages": null }`). Kopie powstają przed zmianą narzędziami `Write`, `Edit` i `NotebookEdit`. „`rewindFiles()` doesn't undo what `sed -i` or another Bash command did to a file”. „File rewinding restores files on disk to a previous state. It does not rewind the conversation itself.” ([file checkpointing](https://code.claude.com/docs/en/agent-sdk/file-checkpointing)).

### Stan sesji po zmianach plików

20. **Sesja pamięta rozmowę, a nie pliki.** „Sessions persist the conversation, not the filesystem.” ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions)).
21. **Wznowienie.** Wznowiona sesja ma pełny kontekst sprzed przerwy; w CLI wznowienie otwiera rozmowę pod tym samym identyfikatorem i dopisuje do niej nowe wiadomości ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions), [how Claude Code works](https://code.claude.com/docs/en/how-claude-code-works)).
22. **Fork.** „Forking branches the conversation history, not the filesystem.” ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions)).
23. **Co jest w zapisie sesji.** „Each message, tool use, and result is written to a plaintext JSONL file under `~/.claude/projects/`”. „Sessions are independent. Each new session starts with a fresh context window, without the conversation history from previous sessions.” ([how Claude Code works](https://code.claude.com/docs/en/how-claude-code-works)).
24. **Edycja wymaga wcześniejszego odczytu.** „Read-before-edit: Claude reads the file in the current conversation before editing it.” ([tools reference](https://code.claude.com/docs/en/tools-reference)).

### Review w dokumentacji Claude Code

25. **Kiedy działa zarządzane Code Review.** Ustawienie „Review runs” ma trzy wartości: „Once after PR creation”, „After every push”, „Manual (@claude review)”. „Each repository starts set to review after every push, which runs the most reviews.” ([code review](https://code.claude.com/docs/en/code-review)).
26. **Push bez zmian.** Gdy od ostatniego review nic się nie zmieniło, wynik to „Code review skipped — no new changes” ([code review](https://code.claude.com/docs/en/code-review)).
27. **Review nie zatwierdza.** „By itself, a review doesn't approve or block your pull request.” ([code review](https://code.claude.com/docs/en/code-review)).
28. **Świeży reviewer.** „/code-review reviews the diff in a fresh subagent that hasn't seen your conversation.” oraz o weryfikacji: „If it has nothing to run that tells it whether the work actually is done, 'looks done' is all it has to go on.” ([best practices](https://code.claude.com/docs/en/best-practices)).
29. **Worktree.** „New worktrees branch from the repository's default branch.” ([worktrees](https://code.claude.com/docs/en/worktrees)). To powód, dla którego kopię do review robi silnik (ADR 0021); w E027 bez zmian.

## Źródła spoza dokumentacji Claude (analogia i Git)

Te fakty nie dotyczą Claude Code. Służą do otwarcia odcinka na rzeczy, którą widz zna z pracy, oraz jako podstawa sposobu liczenia odcisku.

- **G1. GitLab.** Nagłówek „Remove all approvals when commits are added to the source branch”. „By default, an approval on a merge request is removed when you add more changes after the approval.” Opcje: „Keep approvals”, „Remove all approvals”, „Remove approvals by Code Owners if their files changed” ([GitLab Docs, merge request approval settings](https://docs.gitlab.com/user/project/merge_requests/approvals/settings/)). Strona podaje poziomy Premium i Ultimate.
- **G2. GitHub.** Opcja „Dismiss stale pull request approvals when new commits are pushed”: po zmianie diffu akceptacja jest odrzucana jako nieaktualna i „the pull request cannot be merged until someone approves the work again.” Druga opcja: „Require approval of the most recent reviewable push” ([GitHub Docs, about protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)).
- **G3. Git, drzewo.** `git write-tree`: „Creates a tree object using the current index. The name of the new tree object is printed to standard output.” ([git-write-tree](https://git-scm.com/docs/git-write-tree)). „Git is a content-addressable filesystem.” ([Pro Git, Git Objects](https://git-scm.com/book/en/v2/Git-Internals-Git-Objects)).
- **G4. Git, osobny indeks.** `GIT_INDEX_FILE`: „This environment variable specifies an alternate index file.” ([git](https://git-scm.com/docs/git)). Ten jeden cytat przyszedł ze streszczenia, bo odczyt strony urwał się przed sekcją zmiennych.
- **G5. Git, dodawanie.** `git add -A`: „This adds, modifies, and removes index entries to match the working tree.” „The `git add` command will not add ignored files by default.” ([git-add](https://git-scm.com/docs/git-add)).
- **G6. Git, rewizje i diff.** „if <rev> is a tree-ish, <rev>^{tree} describes the corresponding tree object.” ([gitrevisions](https://git-scm.com/docs/gitrevisions)). W `git diff` każdy `<commit>` „can be any <tree>”. Samo `git diff` pokazuje zmiany względem indeksu: „This form is to view the changes you made relative to the index (staging area for the next commit).” ([git-diff](https://git-scm.com/docs/git-diff)). W `git status --porcelain` znaki `??` oznaczają ścieżkę nieśledzoną ([git-status](https://git-scm.com/docs/git-status)).

## Czego w dokumentacji nie znaleziono

- Pojęć „review freshness”, „odcisk akceptacji” i „unieważnienie akceptacji”. To nazwy z kursu.
- Zdania, że wznowiona sesja nie wie o zmianach plików zrobionych poza nią. Jest tylko punkt 20 (sesja zapisuje rozmowę, nie pliki). Jeden odczyt strony „how Claude Code works” wspomniał o notce dodawanej do kontekstu, gdy plik edytowany wcześniej przez Claude zmienił się na dysku, ale bez pewnego brzmienia. Narracja z tego nie korzysta.
- Informacji, że `Edit` kończy się błędem, gdy plik zmienił się na dysku po odczycie. Udokumentowany jest tylko wymóg wcześniejszego odczytu (punkt 24).
- Listy nazw narzędzi zapisujących pliki do użycia w dopasowaniu hooka. Przykłady to `Edit|Write`; `MultiEdit` nie występuje na stronie hooków, a `NotebookEdit` tylko jako trafienie wyrażenia `Edit.*`. Polityka orkiestratora ma dziś dopasowanie `Edit|Write|MultiEdit`.
- Pełnej listy zdarzeń, które mogą zwrócić `watchPaths`.
- Tego, czy hook `FileChanged` może przekazać cokolwiek do kontekstu Claude. Dokumentacja wymienia tylko `watchPaths` i `systemMessage`.
- Daty ostatniej aktualizacji stron. Strona hooków wymienia wersje Claude Code do 2.1.349. Na maszynie kursu 24.12.2026 działał Claude Code 2.1.332.

## Do sprawdzenia przebiegiem (przed narracją)

1. Czy hook `PostToolUse` z dopasowaniem `Edit|Write`, podany w polityce przez `--settings`, działa w sesji silnika (Agent SDK, `settingSources: ['project']` plus plik polityki) także dla zapisu zrobionego przez subagenta. Hook `audyt.mjs` już to robi, więc powinno działać; trzeba to zobaczyć w dzienniku.
2. Czy `additionalContext` z hooka `PostToolUse` trafia do subagenta, który zapisał plik, czy do sesji głównej.
3. Czy blokada `Stop` w sesji z raportem według schematu (`outputFormat: json_schema`) daje jeszcze jedną turę i poprawny raport, czy psuje wynik.
4. Czy drzewo policzone przez osobny indeks (`GIT_INDEX_FILE`, `git add -A`, `git write-tree`) jest równe `HEAD^{tree}` po commicie tej samej treści na Windows z włączoną zamianą końców linii.
5. Czy trzy luki obecnego skrótu (`hashDrzewa`) są prawdziwe: treść nowego, nieśledzonego pliku, treść dodana do indeksu i inna wartość po commicie tej samej treści. Wynikają z punktów G6 i z definicji funkcji, ale nikt ich jeszcze nie uruchomił.
6. Czy `/rewind` z opcją „Restore code” po zmianie zrobionej przez subagenta przywraca plik. Dokumentacja mówi, że zmian większości subagentów nie zapisuje (punkt 16). Wynik idzie do materiałów, nie do filmu.

## Co z tego wynika dla odcinka

- Hook po zapisie jest szybkim sygnałem, a nie zabezpieczeniem. Nie widzi zmian z Bash, z edytora ani z innego procesu (punkt 4) i nie cofa zapisu (punkt 3). Dlatego miejscem, którego nie da się ominąć, jest porównanie odcisku w kodzie silnika przy zatwierdzaniu, a hook tylko skraca czas do wykrycia.
- Hook `Stop` działa po każdej odpowiedzi (punkt 7), więc jego warunek musi być wąski i deterministyczny: ta sesja zapisała plik po akceptacji i odcisk nadal się nie zgadza. Blokuje raz i sprawdza `stop_hook_active` (punkt 9).
- Cofnięcie zmian w Claude Code nie jest dowodem powrotu do zaakceptowanej wersji, bo nie obejmuje zmian z Bash i większości subagentów (punkty 16 i 19). O powrocie rozstrzyga odcisk, a nie to, że ktoś kliknął „Restore code”.
- Akceptacji nie można wiązać z sesją ani z jej pamięcią, bo sesja zapisuje rozmowę, a nie pliki (punkt 20). Wiążemy ją z treścią na dysku.
- Zarządzane Code Review z dokumentacji domyślnie powtarza review po każdym pushu (punkt 25) i pomija push bez zmian (punkt 26). GitLab domyślnie zdejmuje akceptację po dopisaniu zmian (G1). Nasza reguła jest lokalnym odpowiednikiem tej samej zasady.
- `FileChanged` (punkt 13) zostaje poza odcinkiem: obserwuje tylko pliki wymienione z nazwy, działa tylko przy otwartej sesji i nie przekazuje nic do Claude. Wzmianka trafia do materiałów „Dla dociekliwych”.

## Hasła na ekranie

| Hasło | Źródło |
|---|---|
| hook `PostToolUse`, hook `Stop`, `stop_hook_active` | z dokumentacji |
| checkpoint, `/rewind` | z dokumentacji (w kursie „checkpoint” oznacza też plik stanu zadania w silniku, od E018; narracja używa tu słowa „cofnięcie zmian”, żeby tych dwóch rzeczy nie mieszać) |
| odcisk akceptacji, świeżość, unieważnienie, istotny artefakt, zatwierdzenie | nazwy z kursu |
| drzewo (tree), commit | z dokumentacji Gita |
