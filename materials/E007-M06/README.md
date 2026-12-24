# E007 · Skills

Level 1 · Foundation · moduł M06 · kod: `orchestrator/` @ tag `E007` (wydania `v0.5.0`, `v0.5.1`), `projects/sklep-demo` @ tag `E007`

## Pytanie odcinka

**Jak dać zespołowi procedury, których nie trzeba nosić w każdym promptcie, a które wczytują się dokładnie wtedy, gdy są potrzebne?** Skille: w kontekście zawsze tylko spis treści (nazwa i opis), treść po wywołaniu, pliki pomocnicze na odesłanie, skrypty wykonywane poza kontekstem. Kto co dostaje, ustala karta roli z E006.

## Lazy loading ↔ skille

| Aplikacja z lazy loadingiem | Skille | Źródło |
|---|---|---|
| shell mały i zawsze załadowany | CLAUDE.md (< 200 linii) i opisy skilli (≤ 1 536 znaków) w kontekście od startu | [skills](https://code.claude.com/docs/en/skills), [costs](https://code.claude.com/docs/en/costs) |
| moduł trasy pobierany po wejściu | treść `SKILL.md` wchodzi po wywołaniu (Claude sam albo `/nazwa`) | [skills](https://code.claude.com/docs/en/skills) |
| zasoby modułu, workery | pliki pomocnicze ładowane na odesłanie; skrypty wykonywane (`${CLAUDE_SKILL_DIR}`, `allowed-tools`) | [skills](https://code.claude.com/docs/en/skills) |
| router dopasowuje adres | opis skilla (+ `when_to_use`, `paths`); `disable-model-invocation` wyłącza automat | [skills](https://code.claude.com/docs/en/skills) |
| preload | `skills:` w karcie roli: pełna treść od startu subagenta (do 32); reszta narzędziem `Skill` | [sub-agents](https://code.claude.com/docs/en/sub-agents) |

## Skille orkiestratora (0.5.x)

| Skill | Opis (skrót) | Pliki | Dla roli |
|---|---|---|---|
| `java-spring` | konwencje Java/Spring Boot: BigDecimal, stałe, testy jako wymagania | `konwencje.md` (pomocniczy) | developer (preload) |
| `testy-java` | testy Maven i raport w ustalonym formacie | `scripts/testy.mjs` → jedna linia JSON z `target/surefire-reports` | tester (preload), developer i reviewer na żądanie |
| `review-java` | checklista niezależnego review | `checklista.md` | reviewer (preload) |
| `angular` | konwencje Angular; `disable-model-invocation: true` do E030 | – | – |

Droga do sesji projektu: launcher dodaje `--add-dir <katalog przypiętej wersji>` (docs: z dodanego katalogu ładują się skille z `.claude/skills/`), obok `--settings` (polityka) i `--agents` (role). Doctor sprawdza frontmatter skilli, limit 500 linii, skrypty z `allowed-tools` i skille z kart ról. ADR 0006.

## Demo z odcinka (to samo zadanie)

Zadanie: „Dodaj do `KoszykService` metodę `doZaplaty(List<Pozycja>, String kod)`: suma po rabacie plus koszt dostawy. Uruchom testy i podaj wynik w formacie z procedury testów.”

| | Procedury w CLAUDE.md (sklep na 0.4.0, CLAUDE.md 122 linie) | Procedury jako skille (sklep na 0.5.1, CLAUDE.md 9 linii) |
|---|---|---|
| tury głównego agenta | 17 | 13 |
| kontekst na turę (wejście + cache) | 38k → 57k, średnio 46k | 35k → 53k, średnio 42k |
| skrypt testów | nie istnieje („skrypt testy.mjs niedostępny”) | wykonany 3× (developer, tester, reviewer) |
| wynik testów w raporcie | z logu Mavena | `WYNIK TESTÓW: {"tests":3,"failures":0,"errors":0,"skipped":0,"status":"PASS",…}` |
| kryteria analityka | 19 | 26 |
| dowody | `demo/run-a-claude-md-*`, `demo/run-a-raport-koncowy.txt`, `demo/run-a-claude-md-CLAUDE.md` | `demo/run-b-skille-*`, `demo/run-b-raport-koncowy.txt`, `demo/run-b-raporty-subagentow.txt` |

Różnica w tokenach jest umiarkowana (cztery procedury to ~100 linii; większość kontekstu to system prompt i rozmowa) i rośnie z liczbą procedur i tur. Pełna uczciwość: pierwszy przebieg na 0.5.0 (`demo/run-b0-skille-0.5.0-*`) zakończył się bez linii JSON, bo polecenie `node …/testy.mjs` zostało odrzucone u subagentów: `allowed-tools` skilla to grant na turę w sesji, która wywołała skill, nie uprawnienie dla subagentów z preloadem. Poprawka: `allow: Bash(node *testy.mjs*)` w polityce, wydanie 0.5.1.

## Jak powtórzyć

```powershell
cd orchestrator
node scripts/doctor.mjs                                  # m.in. skille i skills: w kartach rol
node scripts/launch.mjs sklep-demo --check               # 0.5.1: skille + --add-dir
node scripts/launch.mjs sklep-demo -- -p "<zadanie>" --output-format stream-json --verbose --permission-mode acceptEdits --forward-subagent-text
# tokeny na ture: pole usage w zdarzeniach assistant strumienia (input + cache_read + cache_creation)
node ../course/production/rendering/demo-to-scene.mjs <strumien.jsonl> <wynik.demo.json>   # zdarzenia "usage"
```

## Dla dociekliwych

- Pola frontmatteru skilla: `name`, `description`, `when_to_use`, `argument-hint`, `arguments`, `disable-model-invocation`, `user-invocable`, `allowed-tools`, `disallowed-tools`, `model`, `effort`, `context: fork` + `agent`, `background`, `hooks`, `paths`, `shell`. Nieznane pola ignorowane.
- `` !`cmd` `` w `SKILL.md`: wynik wstawiany przed przekazaniem treści; błąd przerywa wywołanie; `disableSkillShellExecution`; hook `PreSkillShellCommand`.
- Argumenty: `$ARGUMENTS`, `$ARGUMENTS[N]`, `$N`; `context: fork` tylko dla skilli z jawnym zadaniem.
- Miejsca i priorytet: enterprise > personal (`~/.claude/skills`) > project (`.claude/skills`); zagnieżdżone `<podkatalog>/.claude/skills`; plugin `/plugin:skill`; `--add-dir`.
- Dawne `.claude/commands/` scalono ze skillami; nowe rzeczy jako skille.
- Kompaktowanie: pierwsze 5 000 tokenów każdego skilla zostaje; ponownie dołączone dzielą 25 000.
- Testowanie skilli i pluginów: `claude plugin eval` (gradery, `--ablation`), `claude plugin validate` (E080/E081).
- Źródła z datą: `docs-check.md`.

## Pułapki z odcinka

- `allowed-tools` skilla nie obejmuje subagentów z preloadem: skrypty skilli potrzebują `allow` w polityce.
- Opisy wszystkich skilli (także z pluginów) są w kontekście każdej tury: krótkie, konkretne, liczba pod kontrolą.
- Preload (`skills:`) to pełna treść na starcie subagenta; wstępnie ładuj tylko skill główny roli.
- Skill projektowy z `allowed-tools` działa też w `-p` w obcym repozytorium: przeglądaj skille jak kod.

## Ponowny przebieg 24.12.2026 (wersja 2 filmu, nagranie prawdziwego ekranu)

W wersji 2 scena „anatomia skilla” to nagranie prawdziwego VS Code i terminala na stanie z dnia odcinka: pliki `java-spring/SKILL.md`, `konwencje.md`, `testy-java/SKILL.md` i `scripts/testy.mjs`, a potem skrypt uruchomiony naprawdę. Log Mavena ma 42 linie, skrypt zwraca jedną: `{"tests":3,"failures":0,"errors":0,"skipped":0,"status":"PASS",…}`. Reszta odcinka bez zmian.
