# Ćwiczenie E021: czwarta soczewka

Koszt przebiegu u nas: 1,17 USD. Potrzebujesz Node, Javy 21 i zalogowanego Claude Code.

## 1. Przygotuj kopię

Orkiestrator i projekt muszą być osobnymi repozytoriami Git, a launcher szuka wersji po tagu. Pracuj na osobnej kopii, bo pierwszy krok usuwa z niej historię kursu.

```powershell
git clone --branch E021 https://github.com/dominikmaciag/ai-software-factory.git asf-cwiczenie
cd asf-cwiczenie
Remove-Item -Recurse -Force .git
cd orchestrator; git init; git add -A; git commit -m start; git tag v0.21.1
cd sdk; npm install
cd ../../projects/platnosci-demo; git init; git add -A; git commit -m start
```

Tag `v0.21.1` to wersja, do której projekt jest przypięty w `registry/projects.yaml`. Launcher może ostrzec o brakujących pluginach tej wersji. Tutaj to nie przeszkadza, bo sesje review nie używają pluginów.

## 2. Dopisz soczewkę

W `orchestrator/review/review.json` dodaj do `soczewki` czwarty wpis: `id` równe `bezpieczenstwo`, nazwę i jedno pytanie. Potem sprawdź definicję:

```powershell
cd ../../orchestrator
node sdk/review.mjs --check
```

## 3. Nałóż diff z błędami i uruchom review

```powershell
cd ../projects/platnosci-demo
git apply ../../materials/E021-M48/demo/podlozony-cwiczenie.diff
cd ../../orchestrator
node scripts/asf.mjs review platnosci-demo --wymaganie ../projects/platnosci-demo/wymagania/PLAT-8.json
```

Polecenie kończy się kodem 4, gdy werdykt jest inny niż `OK`. Przy tym diffie tak ma być.

## 4. Oceń wynik

1. Czy nowa soczewka znalazła coś, czego nie znalazły trzy pozostałe?
2. Które jej uwagi obronił test?
3. Czy pytanie o bezpieczeństwo jest warte osobnej sesji przy tej zmianie?

U nas czwarta soczewka powtórzyła te same dwa błędy, choć pytanie dotyczyło czegoś innego. Spróbuj zmienić pytanie tak, żeby nie powtarzała cudzej pracy. Nasz wynik jest w `demo/cwiczenie-czwarta-soczewka.txt`.
