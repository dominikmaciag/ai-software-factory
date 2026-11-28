# ADR 0011: Rejestr i routing: odmowa zamiast zgadywania (E012)

Data: 2026-11-28. Status: przyjęta.

## Kontekst

Do wersji 0.9 projekt wybierał człowiek, wpisując jego nazwę w poleceniu launchera. Zadania przychodzą jednak z identyfikatorem z innego systemu: numerem zgłoszenia (`SKLEP-12`), adresem merge requesta albo ścieżką pliku. Jeśli wybór repozytorium zostawimy modelowi, prędzej czy później zadanie jednego projektu zostanie wykonane w drugim. Rejestr (`registry/projects.yaml`) znał dotąd tylko ścieżkę, profil i przypiętą wersję.

## Decyzja

1. **Rejestr zna identyfikatory.** Każdy projekt dostaje pola `jira` (klucz projektu) i `gitlab` (ścieżka `grupa/repo`). To na razie napisy: orkiestrator nie łączy się jeszcze z Jira ani GitLabem.
2. **Routing jest kodem, nie promptem.** Wspólny moduł `.claude/hooks/routing.mjs` zamienia identyfikator na projekt regułami w stałej kolejności: nazwa projektu → klucz Jira → ścieżka GitLab → ścieżka pliku. Ten sam moduł obsługuje `scripts/route.mjs`, `launch.mjs --zadanie`, narzędzie MCP `znajdz_projekt` i hook strażnika.
3. **Jeden kandydat albo odmowa.** Zero kandydatów i więcej niż jeden kandydat kończą się odmową z powodem i listą kandydatów (kod wyjścia 2). Nie ma domyślnego projektu, „najlepszego dopasowania” ani pytania do modelu.
4. **Niejednoznaczność łapiemy wcześniej.** Doctor (`sprawdzRejestr`) wymaga unikalnych kluczy Jira, ścieżek GitLab i katalogów oraz zabrania katalogu projektu w katalogu innego projektu.
5. **Strażnik zadania.** Hook `straznik-zadania` (`UserPromptSubmit`, w pluginie `asf-core`) blokuje prompt, w którym pada numer zgłoszenia przypisany w rejestrze do innego projektu niż projekt sesji albo do kilku projektów. Numery o kluczu nieznanym rejestrowi są pomijane, żeby strażnik nie blokował zwykłego tekstu.
6. **Agent pyta, nie zgaduje.** Narzędzie `znajdz_projekt` jest tylko do odczytu (ADR 0009) i mówi także, czy wynik to projekt bieżącej sesji.

## Konsekwencje

- `launch.mjs --zadanie MAG-7` uruchamia sesję we właściwym projekcie; gdy rejestr jest niejednoznaczny, sesja nie startuje.
- Moduł routingu leży w `.claude/hooks/`, bo ten katalog jest pakowany do pluginu; skrypty i serwer MCP importują go stamtąd. To jedyne miejsce z regułami.
- Strażnik rozpoznaje tylko numery zgłoszeń w tekście promptu. Adres merge requesta albo ścieżka w prompcie nie są sprawdzane automatycznie: do tego służy narzędzie `znajdz_projekt` i procedura delegowania (punkt 11).
- Prawdziwe połączenie z Jira i GitLabem (pobranie treści zgłoszenia, statusy) to osobne odcinki; wejdzie przez centralę MCP, a routing zostanie taki sam.
