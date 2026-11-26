# Ćwiczenie E004 — wydanie, szpilka, decyzja

## Zadanie

1. W `orchestrator/` wydaj wersję poprawkową: `ASF_RELEASE=1 node scripts/release.mjs patch -- "proba"`. Sprawdź `git tag` i `node scripts/doctor.mjs` (tag bieżącej wersji: PASS).
2. Przepnij `magazyn-demo` w `registry/projects.yaml` na `0.2.0`, uruchom `node scripts/launch.mjs magazyn-demo --check` i daj Claude zadanie z dodaniem testu (jak w odcinku). Zobacz, że pada na `deny Edit(./src/test/**)`.
3. Zdecyduj: (a) magazyn zmienia proces (testy pisze człowiek lub osobne zadanie z inną polityką), albo (b) polityka dostaje wyjątek. Zapisz decyzję jako ADR 0004 w `docs/decisions/` (jedna strona: kontekst, decyzja, konsekwencje).
4. Ustaw `orchestrator_version: latest` dla jednego projektu i przeczytaj ostrzeżenie doctora. Przywróć pinning.

## Kryteria zaliczenia

- Każda wersja z rejestru ma tag (`doctor`: PASS), a launcher dla każdego projektu pokazuje właściwą wersję w `--check`.
- Potrafisz wskazać w transkrypcie sesji stempel `[orkiestrator vX.Y.Z]` jako dowód, która wersja prowadziła sesję.
- ADR 0004 nazywa koszt obu opcji (proces vs wyjątek w polityce).

## Rozwiązanie wzorcowe (opis)

Patch podnosi tylko trzecią liczbę i nie zmienia polityki, więc projekty można przepiąć bez ryzyka. Przepięcie magazynu na 0.2.0 ujawnia konflikt procesu z polityką: test musi powstać poza sesją projektową albo polityka musi mieć wyjątek per profil (E012/E013 rozwiną profile). `latest` pokazuje, czym jest brak pinningu: doctor ostrzega, bo każda zmiana orkiestratora trafia do projektu od razu.

## Pułapka

Tag bez wpisu w changelogu albo wpis bez tagu to dwie różne historie; `release.mjs` robi oba kroki w jednym commicie właśnie po to, by nie dało się ich rozjechać.
