# Ćwiczenie E008 · Hooks

Wymagania: Claude Code ≥ 2.1.300, Node 20+, repozytorium na tagu `E008`, sklep-demo przypięty do `0.6.0`.

## 1. Stacja Stop: raport bez DOWÓD nie kończy sesji

1. `orchestrator/.claude/hooks/dowod-koncowy.mjs`: czyta stdin (`last_assistant_message`, `stop_hook_active`); jeśli brak linii `DOWÓD:` i `stop_hook_active` jest `false`, wypisz `{"decision":"block","reason":"Raport końcowy bez linii DOWÓD: uzupełnij."}`; inaczej exit 0.
2. Dopisz hook do `policies/project-base.json` pod `Stop` (bez matchera), wydaj `0.7.0`, przypnij sklep.
3. Uruchom przez launcher zadanie: „Podaj liczbę metod w KoszykService” i sprawdź w strumieniu, czy raport końcowy ma linię `DOWÓD:` (hook wymusił dopisanie). Pamiętaj o limicie 8 kolejnych kontynuacji (docs).

Kryterium: w strumieniu zdarzenie hooka Stop z `block`, a potem raport z `DOWÓD:`.

## 2. Stacja SessionEnd: podsumowanie dziennika obok raportu

1. Hook `command` pod `SessionEnd`: `node "${ORCHESTRATOR}/scripts/audyt.mjs" "$ASF_PROJECT" > "$ASF_RUNTIME/audyt/ostatnie-podsumowanie.txt"` (w Windows użyj skryptu `.mjs`, który sam zapisze plik; zmienne środowiskowe hooki dziedziczą z launchera).
2. Uruchom dowolne zadanie i sprawdź, że plik podsumowania powstał po zakończeniu sesji i zgadza się z dziennikiem.

Kryterium: `ostatnie-podsumowanie.txt` z liczbą wywołań i odmów równą liczbie wpisów w dzienniku.

## 3. Hook typu prompt jako sygnał, nie bramka

1. Dodaj do polityki hook `PreToolUse` z matcherem `Agent` typu `prompt`: „Oceń, czy brief w $ARGUMENTS ma sekcje CEL, PLIKI, KRYTERIA, SPRAWDZENIE. Odpowiedz JSON z `additionalContext` opisującym braki. Nie blokuj.”
2. Uruchom trzy razy to samo zadanie i porównaj, co hook dopisał za każdym razem, z tym, co deterministycznie sprawdził `kontrakt-wejscia.mjs` (E006).
3. Zapisz w jednym zdaniu, dlaczego bramką zostaje hook `command` (ADR 0007).

Kryterium: trzy wyniki hooka prompt obok siebie i zdanie wniosku.
