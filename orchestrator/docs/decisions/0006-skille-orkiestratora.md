# ADR 0006: Procedury zespołu jako skille orkiestratora, ładowane do sesji projektu przez `--add-dir` (E007)

Data: 2026-11-26. Status: przyjęta.

## Kontekst

Procedury (konwencje Java, uruchamianie testów, checklista review, konwencje Angular) musiały dotąd siedzieć w CLAUDE.md albo w briefach, czyli w kontekście każdej tury. Dokumentacja Claude Code opisuje skille: na starcie sesji w kontekście są tylko opisy, treść `SKILL.md` ładuje się przy wywołaniu, pliki pomocnicze na odesłanie, skrypty są wykonywane, nie ładowane. `--add-dir <katalog>` ładuje skille z `<katalog>/.claude/skills/`. Subagent z polem `skills:` dostaje pełną treść na starcie.

## Decyzja

1. Procedury żyją w `.claude/skills/<nazwa>/` orkiestratora i są wersjonowane z nim (ADR 0003). Projekt ma krótki CLAUDE.md (< 20 linii) i nie kopiuje procedur.
2. Launcher dodaje `--add-dir <katalog przypiętej wersji>`; dzięki temu sesja projektu widzi skille tej wersji (i ma dostęp do plików orkiestratora tylko do odczytu w praktyce: polityka nie daje `Edit` poza projektem).
3. Dobór kompetencji per rola: `skills:` w karcie roli (developer: `java-spring`; tester: `testy-java`; reviewer: `review-java`) = preload pełnej treści; pozostałe skille dostępne na żądanie przez narzędzie `Skill`. Doctor sprawdza, że skille z kart istnieją.
4. Skrypty skilli (`testy.mjs`) zwracają jedną linię JSON; do kontekstu nie trafia log Mavena.
5. `angular` ma `disable-model-invocation: true` do czasu pojawienia się projektu frontendowego (E030).

## Konsekwencje

- Opisy wszystkich skilli są w kontekście każdej tury: opisy krótkie, konkretne („użyj gdy…”), liczba skilli pod kontrolą.
- Preload w karcie roli to koszt na starcie subagenta; wstępnie ładujemy tylko skill główny roli.
- `allowed-tools` skilla to grant na turę w sesji, nie ograniczenie; w sesjach `-p` działa bez pytania, więc skrypty skilli podlegają review jak kod.
