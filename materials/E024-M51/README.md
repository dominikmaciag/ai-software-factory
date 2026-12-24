# E024 · Master Review XHIGH

Level 2 · Professional · moduł M51 · kod: `orchestrator/` @ tag `E024` (wydania `v0.24.0`–`v0.24.4`), `projects/zamowienia-demo` @ tag `E024`

Odcinek w standardzie „Real Developer Experience”: część praktyczna to nagrania prawdziwego terminala (Windows Terminal, PowerShell), VS Code i Claude Code. Animacje tłumaczą tylko pojęcia: pole widzenia kontroli, karty czterech pytań i księgę uruchomień audytu.

## O czym jest odcinek

Do wydania 0.23 zadanie kończyło się na niezależnym review. Każda wcześniejsza kontrola patrzyła na swój wycinek: self-review na własną pracę roli, bramki na polecenia, reviewerzy na sam diff. Od 0.24 ostatnim stanem workflow jest master review: jedna sesja głównego agenta, która czyta wymaganie, zmianę i dowody naraz i odpowiada na cztery pytania przed podpisem.

| Pytanie | Gdzie jest odpowiedź |
|---|---|
| Co właściwie zatwierdzam? | `git status`, `git diff --stat`, `asf status` |
| Z jakim wysiłkiem pracuje audytor? | `review/master.json` (`effort: xhigh`, `effort_wymagany: true`) i pomiar po sesji |
| Czy zmiana robi to, o co prosiliśmy? | protokół: każde kryterium ma miejsce w kodzie, test i uzasadnienie |
| Czy dowody dotyczą tego kodu? | wersja kodu (hash drzewa roboczego) w protokole, w bramkach i w review |

## Jak to działa

1. Teczkę dla audytora składa kod: wymaganie, kryteria z analizy, zasady projektu, diff, wyniki bramek, raporty ról (oznaczone jako twierdzenia), werdykt niezależnego review i lista kontrolna (28 punktów w 7 grupach).
2. Audytor ma tylko `Read`, `Grep` i `Glob`. Niczego nie uruchamia i niczego nie zmienia.
3. Wymagany wysiłek jest sprawdzany przed startem (para `opus/xhigh` musi być sprawdzona prawdziwą sesją) i po sesji (poziom zmierzony hakiem). Poziom inny niż wymagany unieważnia audyt.
4. Kod sprawdza raport audytora: wskazany plik i linia muszą istnieć, wskazany test musi być w raporcie testów, a jego status kod bierze z pliku XML.
5. Werdykt liczy kod: `NIEWAZNY`, `POPRAWKI` albo `ZATWIERDZONE`. Kryterium bez testu to `POPRAWKI`, nawet gdy audytor uzna kod za poprawny.
6. Audyt dotyczy jednej wersji kodu. Gdy hash drzewa roboczego jest inny niż przy bramkach, gdy raportów testów nie ma na dysku albo gdy para nie przeszła sprawdzenia, silnik odmawia przed startem, bez kosztu.

## Polecenia

Wszystkie z katalogu `orchestrator/`.

| Polecenie | Co robi | Koszt |
|---|---|---|
| `node scripts/asf.mjs master --check` | kontrola konfiguracji audytu | 0 |
| `node --test sdk/master.test.mjs` | dziewięć testów reguł, bez modelu | 0 |
| `node scripts/asf.mjs master <zadanie> --pokaz` | ostatni protokół zadania | 0 |
| `node scripts/asf.mjs modele --sprawdz --para opus/xhigh` | prawdziwa krótka sesja: czy para naprawdę pracuje na `xhigh` | u nas około 0,01 USD |
| `node scripts/asf.mjs run --workflow <zadanie> "..." --stop-przed master` | zadanie kończy pięć stanów i czeka przed audytem | koszt zadania |
| `node scripts/asf.mjs master <zadanie>` | audyt (pierwszy albo ponowny) | u nas około 0,60 USD |

Dwa pierwsze polecenia działają w świeżej kopii bez instalowania czegokolwiek. Pozostałe wymagają zalogowanego Claude Code i `npm install` w `orchestrator/sdk`.

## Gdzie to jest w kodzie

| Plik | Co robi |
|---|---|
| `review/master.json` | model, wymagany wysiłek, narzędzia, lista kontrolna, prompt audytora |
| `sdk/master.mjs` | teczka, sesja, pomiar wysiłku, weryfikacja raportu, werdykt, protokół |
| `sdk/master.test.mjs` | dziewięć testów bez modelu |
| `workflows/zadanie.json` | stan `master` (`typ: master-review`) jako ostatni |
| `docs/decisions/0024-master-review.md` | decyzje, ograniczenia i wyniki prób |

## Co wyszło

Wszystkie kwoty to szacunki liczone po stronie klienta, z pojedynczych przebiegów. Zadanie: ZAM-3 w `zamowienia-demo` (koszt dostawy 14,99 zł, darmowa dostawa od 960 zł po rabacie), klasa ryzyka wysoka. Pięć stanów przed audytem kosztowało 1,45 USD.

| Uruchomienie (na nagraniach) | Wynik | Koszt | Dowód |
|---|---|---|---|
| audyt z aliasem `opus` przypiętym do `claude-opus-4-6` | sesja udana, hak zmierzył `high`; werdykt `NIEWAZNY`, treść audytu `POPRAWKI` | 0,59 USD | `demo/master/protokol.proba-1.md` |
| ponowne sprawdzenie pary `opus/xhigh` w tym terminalu | `ZLE` | 0,01 USD | `demo/sprawdzenie-par.po-n4.json` |
| kolejne `asf master` | odmowa przed startem | 0 | `demo/checkpoint-ZAM-3.po-n4.json` |
| audyt bez przypięcia (`claude-opus-5-5`, zmierzony `xhigh`) | `POPRAWKI`: 11 z 11 kryteriów spełnionych, kryteria 3, 6, 7 i 11 bez testu; lista: 22 OK, 1 NIE, 5 ND | 0,60 USD | `demo/master/protokol.md`, `demo/checkpoint-ZAM-3.po-n6.json` |
| testy reguł i doctor | 9 z 9, PASS 101 · WARN 0 · FAIL 0 | 0 | `demo/testy-regul.txt`, `demo/doctor-0.24.4.txt` |

Sekwencja audytu była uruchamiana trzy razy. Na nagraniach jest trzecie podejście.

- **Podejście 1** (`demo/podejscie-1/`): te same wyniki co wyżej (`NIEWAZNY` na `high`, odmowa, `POPRAWKI` na `xhigh`). Nagrania odrzucone, bo w kadrze znalazły się inne okna z pulpitu.
- **Podejście 2** (`demo/bez-raportow/`): sprzątanie dysku usunęło katalog `target` projektu razem z raportami testów. Audytor wskazywał testy, których silnik nie mógł potwierdzić, więc oba audyty wyszły niepełne (około 0,50 USD każdy). Po tym powstała odmowa przed startem z wydania 0.24.4.
- **Podejście 3**: po odtworzeniu raportów (`mvnw test`, 16 testów zielonych) i przywróceniu checkpointu sprzed audytu.

## Stan projektu `zamowienia-demo` w tagu E024

- Zmiana ZAM-3 nie jest zacommitowana, bo audyt zakończył się werdyktem `POPRAWKI`. Leży w `demo/zam-3-implementacja.diff` (jeden plik, 16 linii).
- Test `DostawaTest` jest w repozytorium i bez tej zmiany się nie kompiluje. Po nałożeniu diffu: 16 testów zielonych.
- Do dopisania przez człowieka: testy dla wartości 959,99, 1010,52 i 1010,53 oraz 959,994 i 959,995. Pętla poprawek prowadzona przez fabrykę to temat E026.

## Czego to nie załatwia

- Audyt unieważniony (`high`) i audyt ważny (`xhigh`) wskazały te same pięć ustaleń. Na tym jednym zadaniu wyższy wysiłek nie zmienił wyniku. Wymóg `xhigh` jest zasadą zespołu, a nie dowodem, że taki audyt jest lepszy.
- Audytor czyta kod i raporty, ale niczego nie uruchamia. Zielony test zna z pliku na dysku.
- Kod nie sprawdza, czy wskazany test naprawdę sprawdza dane kryterium. To ocena audytora.
- Kryterium 11 (zgodność z regułami zapisu kwot) nie da się sprawdzić testem jednostkowym, a reguła „kryterium bez testu” i tak je blokuje. Decyduje człowiek.
- Wysiłek sesji znamy tylko z haków. Suwak `/effort` w Claude Code pokazuje `xhigh` także dla modelu, który tego poziomu nie obsługuje.
- Dowody są przypięte do hasha drzewa roboczego, ale nie mają jeszcze rejestru ani terminu ważności (E025).

Źródła: [Model configuration](https://code.claude.com/docs/en/model-config), [Environment variables](https://code.claude.com/docs/en/env-vars), [Hooks](https://code.claude.com/docs/en/hooks), [Agent SDK: TypeScript](https://code.claude.com/docs/en/agent-sdk/typescript), [Effort](https://platform.claude.com/docs/en/build-with-claude/effort).
