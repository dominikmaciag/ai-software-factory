# ADR 0024: Master review z wymaganym poziomem wysiłku (E024)

Data: 2026-12-24. Status: przyjęta.

## Kontekst

Po wydaniu 0.23 zadanie kończyło się na niezależnym review. Każdy wcześniejszy stan patrzył na swój wycinek: analityk na wymaganie, bramki na polecenia, tester na kryteria, trzech reviewerów na sam diff, bez raportu autora. Nikt nie sprawdzał wszystkiego naraz: czy każde kryterium ma miejsce w kodzie i test, który naprawdę przeszedł, i czy dowody dotyczą tej samej wersji kodu, którą ktoś za chwilę zatwierdzi.

Plan kursu wymaga końcowego audytu głównego agenta na najwyższym dostępnym poziomie wysiłku (`xhigh`) i zakazuje jego obniżania. Dokumentacja Claude Code: poziomy to `low`, `medium`, `high`, `xhigh`, `max`; poziom, którego model nie obsługuje, jest zastępowany najwyższym obsługiwanym poniżej (Opus 4.6 i Sonnet 4.6 nie mają `xhigh`). Zmienna `CLAUDE_CODE_EFFORT_LEVEL` wygrywa z opcją `--effort` i z ustawieniami. Zmienna `ANTHROPIC_DEFAULT_OPUS_MODEL` zmienia model, na który wskazuje alias `opus`. Wejście haków ma pole `effort.level`: poziom, na którym sesja naprawdę pracowała.

Wniosek: wpis `xhigh` w konfiguracji niczego nie dowodzi. Sesja kończy się sukcesem także wtedy, gdy pracowała niżej.

## Decyzja

1. **Master review to ostatni stan workflow** (`typ: master-review` w `workflows/zadanie.json`). Zadanie dostaje wynik `GOTOWE` tylko po werdykcie `ZATWIERDZONE`.
2. **Jedna sesja głównego agenta, tylko do odczytu.** Narzędzia `Read`, `Grep`, `Glob`, bez delegowania, bez paczek projektu i bez serwera MCP. Strażnik w procesie odmawia odczytu poza katalogiem projektu i zapisuje każde wywołanie w dzienniku audytu.
3. **Teczkę składa kod**, nie agent: wymaganie, kryteria z analizy, zasady projektu (`CLAUDE.md`, `.claude/rules`), lista zmienionych plików, aktualny diff, wyniki bramek z poleceniami, raporty ról oznaczone jako twierdzenia, werdykt niezależnego review i lista kontrolna (28 punktów w 7 grupach z planu kursu). Kopia w `runtime/<projekt>/master/<zadanie>/teczka.md`.
4. **Konfiguracja w `review/master.json`**: `model: opus`, `effort: xhigh`, `effort_wymagany: true`. Modelu zapasowego nie ma.
5. **Wymagany wysiłek jest sprawdzany trzy razy.**
   - Na starcie zadania i przed samym audytem, bez kosztu: para model i wysiłek musi być sprawdzona prawdziwą sesją (`asf modele --sprawdz`, plik `runtime/routing/sprawdzenie.json`), a w środowisku nie może być zmiennej `CLAUDE_CODE_EFFORT_LEVEL` z innym poziomem.
   - W czasie sesji: haki `Stop` i `PreToolUse` zbierają poziom, na którym sesja pracowała.
   - Po sesji: poziom inny niż wymagany albo brak pomiaru unieważniają audyt.
6. **Raport według schematu.** Dla każdego kryterium: spełnione czy nie, plik i linia w kodzie produkcyjnym, test `Klasa.metoda` albo pusty tekst. Dla każdego punktu listy: `OK` albo `NIE` z dowodem, `ND` z uzasadnieniem. Uwagi z plikiem, linią i polem `blokuje`.
7. **Kod sprawdza raport audytora.** Wskazany plik i linia muszą istnieć, wskazany test musi być w raporcie testów (`target/surefire-reports`, `reports/junit`), a jego status kod bierze z pliku XML, nie z opisu. Raport niepełny albo powołujący się na coś, czego nie ma, nie liczy się.
8. **Werdykt liczy kod**, w tej kolejności:
   - `NIEWAZNY`: sesja nie oddała raportu, kod zmienił się w trakcie audytu, model albo wysiłek inny niż wymagany, raport niepełny albo bez pokrycia. Treść audytu jest zapisana w protokole, ale nie ma mocy.
   - `POPRAWKI`: kryterium niespełnione, kryterium bez testu, wskazany test czerwony, punkt listy z wynikiem `NIE`, uwaga blokująca.
   - `ZATWIERDZONE`: nic z powyższych.
9. **Audyt dotyczy jednej wersji kodu.** Hash drzewa roboczego musi być taki sam jak przy bramkach i przy niezależnym review; inaczej audyt nie rusza. Hash zatwierdzonej wersji trafia do checkpointu (`cp.master`).
10. **Protokół dla człowieka**: `runtime/<projekt>/master/<zadanie>/protokol.md` (i `.json`). Poprzednie protokoły zostają jako `protokol.proba-N`. Polecenia: `asf master <zadanie>` (pierwszy albo ponowny audyt, człowiek świadomie zeruje licznik prób) i `asf master <zadanie> --pokaz`.
11. **Człowiek może zatrzymać zadanie przed audytem** (0.24.1): `asf run --workflow <zadanie> "..." --stop-przed master`. Zadanie kończy pięć stanów, staje i czeka; audyt uruchamia `asf master <zadanie>`. Przydaje się, gdy przed najdroższą sesją chcemy obejrzeć zmianę albo środowisko.
12. **`effort_wymagany: false`** zostawia pomiar w protokole, ale obniżony wysiłek nie unieważnia audytu. To odpowiada zapisowi z planu: brak obsługi blokuje zatwierdzenie, jeśli poziom jest wymagany.

## Ograniczenia

- Audytor czyta kod i dowody, ale niczego nie uruchamia. Zielony test zna z raportu na dysku; kod sprawdza tylko, czy wskazany test istnieje i jaki ma status.
- Kod nie sprawdza, czy wskazany test naprawdę sprawdza dane kryterium. To ocena audytora.
- Pętla poprawek po werdykcie `POPRAWKI` nie istnieje (E026). Zadanie staje, decyduje człowiek.
- Dowody są przypięte do hasha drzewa roboczego, ale nie mają jeszcze osobnego rejestru ani terminu ważności (E025, E027).
- Wysiłek znamy tylko z haków. Sesja bez żadnego wywołania narzędzia i tak przechodzi przez hak `Stop`, ale gdy hak nie poda poziomu, audyt jest nieważny.
- Koszty są szacunkiem po stronie klienta.

## Co pokazały próby (24.12.2026)

Sześć krótkich sesji `claude -p` z opcją `--effort xhigh` i hakiem `Stop` zapisującym `effort.level` (Claude Code 2.1.332). Wszystkie zakończyły się sukcesem, exit 0.

| Uruchomienie | Model sesji | Wysiłek zmierzony |
|---|---|---|
| `--model opus` | claude-opus-5-5 | xhigh |
| `--model claude-opus-4-6` | claude-opus-4-6 | high |
| `--model opus` i `CLAUDE_CODE_EFFORT_LEVEL=medium` | claude-opus-5-5 | medium |
| `--model opus` i `ANTHROPIC_DEFAULT_OPUS_MODEL=claude-opus-4-6` | claude-opus-4-6 | high |
| `--model fable` | claude-fable-5-2 | xhigh |
| `--model sonnet` | claude-sonnet-5-5 | xhigh |

W trzech z sześciu sesji żądanie `xhigh` zostało zapisane w poleceniu, a sesja pracowała niżej. Żadna nie wypisała ostrzeżenia. Stąd punkt 5 decyzji.

Pierwsze prawdziwe zadanie: ZAM-3 w `zamowienia-demo` (koszt dostawy, klasa ryzyka wysoka). Analiza, implementacja, sześć bramek, tester i trzy niezależne review przeszły bez zastrzeżeń za 1,45 USD.

- **Audyt z aliasem `opus` przypiętym do `claude-opus-4-6`:** sesja 182 s, 16 tur, 0,50 USD, sukces. Hak zmierzył `high`. Werdykt `NIEWAZNY`, treść audytu `POPRAWKI`.
- **Ponowne sprawdzenie pary `opus/xhigh` w tym samym terminalu:** wynik zły. Kolejne `asf master` dostało odmowę przed startem, 0 USD.
- **Audyt bez przypięcia:** `claude-opus-5-5`, zmierzony `xhigh`, 144 s, 16 tur, 0,65 USD. Werdykt `POPRAWKI`: kod spełnia wszystkie 11 kryteriów, ale kryteria 3, 6, 7 i 11 nie mają testu. Lista kontrolna: 20 OK, 1 NIE, 7 ND.
- Oba audyty doszły do tego samego wniosku. Na tym zadaniu poziom wysiłku nie zmienił werdyktu, zmienił liczbę uwag pobocznych (5 zamiast 2). Wymóg `xhigh` jest polityką, a nie dowodem lepszego wyniku: jedno zadanie niczego tu nie rozstrzyga.
- Braku testów dla tych kryteriów nie zatrzymał żaden wcześniejszy stan. Analityk, developer i tester zapisali go w swoich raportach jako uwagę, a tester oddał status OK.
- Kryterium 11 (zgodność z regułami zapisu kwot) nie da się sprawdzić testem jednostkowym, a reguła „kryterium bez testu” i tak je blokuje. To świadoma surowość: decyduje człowiek.
- Bramka `zakres` zatrzymała to zadanie przy pierwszym podejściu, bo analityk napisał „Do zmiany: ścieżka”, a bramka porównywała wpisy dosłownie. Poprawka w 0.24.2.
- W czasie produkcji odcinka katalog `target` projektu został usunięty przez sprzątanie dysku. Dwa kolejne audyty nie miały raportów testów: audytor wskazywał testy, których silnik nie mógł potwierdzić, więc treść audytu była `NIEPELNA`, a każda taka sesja kosztowała około 0,5 USD. Od 0.24.4 to odmowa przed startem bez kosztu: bramka testów przeszła, ale jej raportów nie ma na dysku. Pełna walidacja dowodów to temat E025.
- Pierwsza wersja komunikatu werdyktu cytowała pierwsze ustalenie w całości i miała błąd odmiany („5 ustalenia”). Od 0.24.3 powód to liczba i nagłówki ustaleń, a pełna treść jest w protokole.
