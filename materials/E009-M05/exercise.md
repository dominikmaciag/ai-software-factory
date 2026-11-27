# Ćwiczenie E009 · Agent Teams

Wymagania: Claude Code ≥ 2.1.300, Node 20+, repozytorium na tagu `E009`, sklep-demo przypięty do `0.7.1`, sesja interaktywna (zespół nie działa w `-p`).

## 1. Review PR zespołem z trzema perspektywami

1. `node scripts/launch.mjs sklep-demo --zespol` i poproś o zespół review: trzy zadania `[sklep-demo] review: bezpieczeństwo / wydajność / czytelność` z linią `PLIKI:` (tylko odczyt: `src/main/**`), trzech teammates z roli `reviewer`, każdy raportuje do leada wiadomością; nikt nie edytuje.
2. Po sesji: `node scripts/zespol.mjs sklep-demo` i sprawdź w podsumowaniu: 3 bony, 3 zamknięte, 0 zapisanych plików, liczba wiadomości.

Kryterium: podsumowanie `zespol.mjs` z `zapisane pliki: 0` i trzema raportami w transkrypcie leada.

## 2. Hook TaskCreated z numerem zgłoszenia

1. Rozszerz `bon-z-numerem.mjs` (albo napisz własny hook) tak, żeby temat zadania musiał zawierać numer zgłoszenia w formacie `SKLEP-123`; brak → `{"decision":"block","reason":...}`.
2. Dopisz hook do polityki pod `TaskCreated`, wydaj `0.7.2`, przypnij sklep.
3. W sesji zespołowej poproś o zadanie bez numeru i zapisz, co dostał lead (powód z hooka), a potem z numerem.

Kryterium: w dzienniku audytu jeden wpis `TaskCreated` z `decyzja: block` i jeden z `allow`.

## 3. Archiwum skrzynek zanim znikną

1. Po dowolnej sesji zespołowej, przed zamknięciem leada, uruchom `node scripts/zespol.mjs sklep-demo <session_id>` i sprawdź `runtime/sklep-demo/zespol/<session_id>/team/inboxes/*.json`.
2. Zamknij sesję i sprawdź, że `~/.claude/teams/<zespół>/` zniknął, a archiwum zostało.
3. Dopisz w `policies/zespol.md` punkt o archiwizacji przed zamknięciem (jeśli go brak) i jedno zdanie w ADR 0008 o tym, dlaczego dowody zespołu żyją w `runtime/`.

Kryterium: archiwum z `config.json` i skrzynkami oraz brak katalogu zespołu po zamknięciu.
