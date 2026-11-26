# Ćwiczenie E002 — własna reguła z `paths` i zepsuta konfiguracja

## Zadanie

1. W `workspace/orchestrator/.claude/rules/` dodaj plik `dokumentacja.md` z frontmatterem `paths: ["docs/**"]` i dwiema zasadami pisania ADR (np. sekcje Kontekst / Decyzja / Konsekwencje, data i status w nagłówku).
2. Uruchom `node scripts/doctor.mjs`. Sprawdź, że nowa reguła jest na liście z jej `paths`.
3. Uruchom `claude -p "Przeczytaj docs/decisions/0001-struktura-repozytorium.md i powiedz, jakie zasady obowiązują przy pisaniu ADR i skąd je znasz"`. Reguła powinna zostać zacytowana, mimo że nie ma jej w CLAUDE.md.
4. Celowo zepsuj JSON w `.claude/settings.json` (np. przecinek po ostatnim elemencie listy). Uruchom `node scripts/doctor.mjs` i zanotuj exit code. Potem uruchom `claude -p "Uruchom node scripts/doctor.mjs"` i zobacz, co się stanie z `permissions.allow`.
5. Napraw plik (`git checkout -- .claude/settings.json`) i potwierdź `doctor` → exit 0.

## Kryteria zaliczenia

- `doctor` pokazuje `PASS rule dokumentacja.md  paths: docs/**`.
- Claude cytuje regułę po przeczytaniu pliku z `docs/`, a nie cytuje jej w sesji, która `docs/` nie dotyka.
- Potrafisz powiedzieć własnymi słowami, dlaczego zepsuty `settings.json` jest groźniejszy niż brak `settings.json`.

## Rozwiązanie wzorcowe (opis)

Reguła z `paths` ładuje się dopiero przy odczycie lub edycji pasującego pliku, więc w kroku 3 Claude ma ją w kontekście, a w sesji o czymś innym nie. Zepsuty JSON powoduje, że Claude Code pomija cały plik ustawień: znikają `permissions.allow` (polecenia zaczynają wymagać zgody) i hooki (strażnicy przestają istnieć), z komunikatem tylko na stderr w trybie `-p` (oraz w `/status` i `claude doctor`). `doctor` wykrywa to deterministycznie (`FAIL .claude/settings.json`, exit 1), dlatego jest w hooku `SessionStart` i będzie w CI.

## Pułapka

`git checkout` na Windows może zamienić końcówki linii na CRLF; skrypty, które szukają wzorców z `\n`, przestają je znajdować. Dla plików konfiguracyjnych rozważ `.gitattributes` z `* text=auto eol=lf`.
