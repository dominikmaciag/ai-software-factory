# Orkiestrator AI Software Factory

Niezależny produkt (osobne repozytorium, SemVer w `VERSION`), który prowadzi zespół agentów Claude Code przez cykl wytwarzania oprogramowania w wielu projektach. Projekty aplikacji są osobnymi repozytoriami w `../projects/`; dane wykonawcze żyją w `../runtime/` poza Git.

## Zasady nadrzędne

- KISS, YAGNI, Evidence over Claims, Deterministic over Probabilistic.
- Status PASS bez dowodu (wynik polecenia, exit code, SHA) nie istnieje.
- Brak dostępu lub brak dowodu oznacza blokadę, nie domniemany sukces.

## Struktura (stan po E016)

- `.claude/` — natywne elementy Claude Code: `settings.json`, `rules/`, `hooks/`, `agents/` (E005: `developer`, `reviewer`; E006: `analityk`, `tester`; launcher przekazuje je do sesji projektu przez `--agents`), `skills/` (E007: `java-spring`, `testy-java` ze skryptem `scripts/testy.mjs`, `review-java` z `checklista.md`, `angular`; launcher ładuje je w sesji projektu przez `--add-dir`; karty ról mają pole `skills:` = preload).
- `scripts/doctor.mjs` — walidacja konfiguracji repozytorium (`node scripts/doctor.mjs`), exit 1 przy blokerach.
- `registry/projects.yaml` — rejestr projektów: identyfikator, ścieżka, profil, przypięta wersja orkiestratora (od E016 także `previous_version`).
- `policies/project-base.json` — polityka bazowa dla sesji w projektach (uprawnienia, hooki); `${ORCHESTRATOR}` = ścieżka orkiestratora. Od 0.3.0 hooki delegowania: `glowny-nie-edytuje` (główny agent deleguje, nie edytuje), `bramka-czlowieka` (delegacja do developera czeka na zgodę: `defer` w `-p`); od 0.4.0 `kontrakt-wejscia` i `kontrakt-wyjscia` (zastępuje `dowod-w-raporcie` z 0.3.0); od 0.6.0 `chron-zaleznosci` (semafor: `pom.xml`/`build.gradle`/`package.json` tylko człowiek) i `audyt` (czarna skrzynka: dziennik `runtime/<projekt>/audyt/<sesja>.jsonl`); od 0.7.0 (E009, ADR 0008) hooki toru badawczego: `bon-z-numerem` (`TaskCreated`), `talerz-na-przejsciu` (`TaskCompleted`: testy zielone albo zadanie otwarte), `kucharz-bez-bonu` (`TeammateIdle`).
- `kontrakty/<rola>.json` — kontrakt roli (E006, ADR 0005): model, narzędzia (zgodne z frontmatterem agenta, sprawdza doctor), `wejscie` (wymagane sekcje briefu, egzekwuje hook `kontrakt-wejscia` przy `PreToolUse` na `Agent`), `wyjscie` (wymagane linie raportu, egzekwuje hook `kontrakt-wyjscia` przy `SubagentStop`).
- `policies/delegowanie.md` — procedura delegowania (klasyfikuj, zespół analityk → developer → tester → reviewer, kontrakt wejścia, bramka, kontrakt wyjścia), wstrzykiwana do sesji projektu przez hook stempla (CLAUDE.md orkiestratora sesja projektu nie czyta).
- `policies/zespol.md` — zasady sesji zespołowej (tor badawczy: bon z numerem, karta własności plików, talerz na przejściu, kucharz bez bonu, zamykanie), wstrzykiwane stemplem tylko przy `launch --zespol`.
- `scripts/zespol.mjs <projekt> [session_id]` — archiwum skrzynek i zadań zespołu (`~/.claude/teams`, `~/.claude/tasks` → `runtime/<projekt>/zespol/<sesja>/`) i podsumowanie sesji zespołowej (E009).
- `scripts/audyt.mjs <projekt> [session_id]` — podsumowanie dziennika audytu sesji (czarna skrzynka z hooka `audyt.mjs`, E008, ADR 0007): wywołania, odmowy, zapisane pliki, subagenci.
- `scripts/zgoda.mjs <projekt> <session_id>` — zgoda człowieka na delegację w danej sesji; potem `launch.mjs <projekt> -- -p --resume <session_id>`.
- `scripts/launch.mjs <projekt> [--zespol]` — uruchamia Claude Code w projekcie z polityką **przypiętej** wersji orkiestratora (tag Git wyciągnięty do `../runtime/orchestrator/<wersja>/`), przekazaną przez `--settings`; ustawienia projektu czyta sam Claude Code. `--zespol` (E009) = tor badawczy: Agent Teams i lista zadań włączone, tylko sesja interaktywna (w `-p` odmowa); `claude.exe` bez powłoki, role inline.
- `scripts/release.mjs <major|minor|patch>` — wydanie: SemVer w `VERSION`, wpis w `CHANGELOG.md`, tag `vX.Y.Z`; tylko z `ASF_RELEASE=1`.
- `orchestrator.json` — metadane (m.in. minimalna wersja Claude Code sprawdzana przez doctora).
- `mcp/orkiestrator/server.mjs` — własny serwer MCP orkiestratora (E010, ADR 0009): TYLKO odczyt (stan projektu, dziennik audytu, zasób rejestru, prompt stan-fabryki), stdio, bez zależności; wpis w `.mcp.json` (`${ORCHESTRATOR}`, `${ASF_RUNTIME}`, `${ASF_PROJECT}` podstawia launcher), do sesji projektu przez `--mcp-config` + `--strict-mcp-config`; polityka `allow: mcp__orkiestrator__*`, hook `wlasny-projekt` ogranicza argument `projekt` do projektu sesji; role analityk i reviewer mają `mcp__orkiestrator__*` w `tools` i linie `STAN FABRYKI:` / `DZIENNIK:` w kontrakcie.
- `plugins/` + `.claude-plugin/marketplace.json` — pluginy Claude Code składane ze źródeł przez `scripts/pack.mjs` (E011, ADR 0010): `asf-core` (hooki, kontrakty, procedury), `asf-profil-java` (role i skille Java), `asf-profil-angular`. NIE edytuj `plugins/` ręcznie: zmieniasz źródła w `.claude/`, `kontrakty/`, `policies/` i uruchamiasz `node scripts/pack.mjs` (doctor sprawdza `pack --check`). Katalog pluginów ma wersję w nazwie (`asf-0-9-0`).
- `scripts/install.mjs <projekt> [--wersja]` — instaluje wersję w projekcie: katalog z przypiętej kopii wydania, `claude plugin install … --scope project`, przypięcie w rejestrze, notatka migracji. Od 0.9.0 launcher nie przekazuje `--agents` ani `--add-dir`; zostawia sobie politykę uprawnień (`--settings`) i serwer MCP (`--mcp-config` + `--strict-mcp-config`, bo tryb ścisły wyłącza serwery z pluginów).
- Routing (E012, ADR 0011): `registry/projects.yaml` ma pola `jira` (klucz) i `gitlab` (ścieżka); `.claude/hooks/routing.mjs` to wspólny moduł (rejestr, routing, kontrola duplikatów) dla `scripts/route.mjs <identyfikator>`, `launch.mjs --zadanie <identyfikator>`, narzędzia MCP `znajdz_projekt` i hooka `straznik-zadania` (`UserPromptSubmit`: blokuje prompt z numerem zgłoszenia innego projektu). Routing zwraca jeden projekt albo odmawia; identyfikatory to na razie napisy, bez połączenia z Jira i GitLabem.
- Bootstrap (E013, ADR 0012): `scripts/bootstrap.mjs <katalog> --profil … --jira … --gitlab …` podłącza nowe repozytorium jednym poleceniem w pięciu krokach (walidacja bez zmian na dysku, szablon, rejestracja, instalacja, próba startowa; raport `../runtime/<projekt>/bootstrap.json`). `templates/<profil>/CLAUDE.md` — szablony pliku opisu projektu per profil. Bootstrap nie kopiuje ról, skilli ani hooków; doctor ostrzega, gdy leżą w projekcie.
- Kontekst projektu (E014, ADR 0013): `scripts/kontekst.mjs <projekt> [sesja|ostatnia]` pokazuje plan kontekstu (zawsze · przy pliku · na zadanie) albo to, co naprawdę załadowało się w sesji; hook `zaladowane-instrukcje` (`InstructionsLoaded`, tylko obserwuje) zapisuje to do dziennika audytu; `.claude/hooks/izolacja.mjs` sprawdza, czy nad projektem nie leżą pliki instrukcji (doctor 8d, próba startowa bootstrapu). Szablony `CLAUDE.md` mają sekcję „Dokumentacja” (mapa: co czytać i kiedy).
- Dziedziczenie ustawień (E015, ADR 0014): cztery warstwy fabryka (`policies/project-base.json`) → profil (`policies/profil/<profil>.json`, tylko `allow`) → projekt (`.claude/settings.json`, czyta Claude Code) → zadanie (`launch.mjs --zezwol "<reguła>"`, tylko `allow`, jedna sesja, ślad w `runtime/<projekt>/audyt/zezwolenia-zadan.jsonl`). Składa `.claude/hooks/warstwy.mjs`; pochodzenie reguł w `runtime/<projekt>/settings.warstwy.json`; `scripts/polityka.mjs <projekt>` pokazuje warstwy i ostrzega przed próbą osłabienia fabryki. Odmowa z góry zawsze wygrywa z zezwoleniem z dołu (docs: permissions).
- Jedno polecenie fabryki (E016, ADR 0015): `scripts/asf.mjs <init|register|select|run|status|audit|upgrade|rollback>` jako warstwa nad istniejącymi skryptami; `status` bez projektu kończy się bramką poziomu 1 z dowodami; rejestr ma `previous_version` (zapisywane przez `install.mjs`) dla `rollback`.
- `docs/decisions/` — rejestr decyzji architektonicznych (ADR).

Katalogi spoza `.claude/` są naszą konwencją, nie mechanizmem Claude Code. Nowy katalog powstaje dopiero wtedy, gdy odcinek go używa.

## Praca w tym repozytorium

- Przed zmianą konfiguracji uruchom `node scripts/doctor.mjs`; po zmianie uruchom ponownie i podaj wynik.
- Odpowiadaj po polsku, terminy techniczne po angielsku tam, gdzie są naturalne.
- Nie modyfikuj `VERSION` i `CHANGELOG.md` bez osobnego polecenia; wydanie robi `scripts/release.mjs` w zadaniu wydania (ADR 0003).
