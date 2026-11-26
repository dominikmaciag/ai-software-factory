# Ćwiczenie E001 — zobacz własny kontekst

## Zadanie

1. Uruchom Claude Code w dowolnym swoim projekcie (aplikacja Claude → Code, albo `claude` w terminalu).
2. Wpisz `/context`. Zapisz trzy największe pozycje (np. CLAUDE.md, treść plików, wyniki poleceń) i ich udział.
3. Wykonaj 3–5 kroków pracy (przeczytaj kilka plików, uruchom testy), potem `/compact skup się na tym, co zmieniłem`.
4. Ponownie `/context`. Zanotuj: co zostało, co zniknęło, czy CLAUDE.md jest nadal obecny.
5. Dopisz do `.claude/settings.json` regułę `"deny": ["Read(./.env)"]` (utwórz testowy `.env` z fikcyjną wartością) i poproś Claude o odczyt tego pliku w trybie `default`, `acceptEdits` i `plan` (`/permissions` lub `--permission-mode`). Zanotuj, że deny blokuje w każdym trybie, bez pytania.

## Kryteria zaliczenia

- Potrafisz wskazać, które składniki okna kontekstu pochodzą z dysku (CLAUDE.md, rules, pamięć) i wracają po kompaktowaniu, a które są historią rozmowy i podlegają streszczeniu.
- Umiesz jednym zdaniem uzasadnić, dlaczego stan zadania orkiestratora musi być zapisywany poza kontekstem.

## Rozwiązanie wzorcowe (opis)

Po `/compact` historia rozmowy zostaje zastąpiona streszczeniem: prośby i kluczowe fragmenty kodu są zachowane, szczegółowe instrukcje z początku mogą zniknąć. `CLAUDE.md` z korzenia projektu i reguły bez `paths` są wstrzykiwane na nowo, więc ich udział w `/context` wraca; zagnieżdżone CLAUDE.md i reguły z `paths` wracają dopiero po kolejnym dotknięciu pasującego pliku. Wniosek: instrukcje trwałe trzymamy w plikach, stan zadania w plikach/rejestrze, nie w rozmowie.

## Pułapka

`/clear` nie jest tym samym co `/compact`: zaczyna nową sesję (nowy kontekst, nowe `/usage`), a nie streszcza.
