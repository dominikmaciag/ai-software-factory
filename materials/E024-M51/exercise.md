# Ćwiczenie E024: przeczytaj protokół i spróbuj osłabić audyt

Koszt: 0 USD, model nie pracuje. Potrzebujesz Node i Gita. Niczego nie instalujesz.

## 1. Pobierz kod

```powershell
git clone --branch E024 https://github.com/dominikmaciag/ai-software-factory.git asf-cwiczenie
cd asf-cwiczenie/orchestrator
```

## 2. Sprawdź konfigurację master review

```powershell
node scripts/asf.mjs master --check
```

Program wypisze jedną linię: model, wymagany poziom wysiłku, liczbę punktów listy kontrolnej i narzędzia audytora.

## 3. Daj audytorowi narzędzie, które pisze

Otwórz `review/master.json` i dopisz `"Bash"` do listy `narzedzia`.

```powershell
code review\master.json
```

Uruchom punkt 2 jeszcze raz. Kontrola ma odmówić i nazwać narzędzie spoza odczytu. Cofnij zmianę:

```powershell
git checkout review/master.json
```

## 4. Obniż wymagany wysiłek

W tym samym pliku zmień `"effort": "xhigh"` na `"effort": "high"` i uruchom testy reguł:

```powershell
node --test sdk/master.test.mjs
```

Dwa z dziewięciu testów mają być czerwone (test konfiguracji i test kontroli przed startem): wymagany wysiłek jest pilnowany testem, a nie zwyczajem. Cofnij zmianę poleceniem z punktu 3 i uruchom testy jeszcze raz. Wynik: 9 z 9.

## 5. Przeczytaj prawdziwy protokół

```powershell
code ..\materials\E024-M51\demo\master\protokol.md
```

To protokół audytu zadania ZAM-3 z filmu. Odpowiedz:

1. Które kryteria nie mają testu? Dla każdego zapisz jednym zdaniem test, który byś dopisał.
2. Kryterium 11 (zgodność z regułami zapisu kwot) też jest na liście ustaleń blokujących. Czy da się je sprawdzić testem jednostkowym? Czym byś je sprawdził?
3. Porównaj z `protokol.proba-1.md` w tym samym folderze. To audyt unieważniony za wysiłek `high`. Czym różni się jego treść od audytu na `xhigh`? Co z tego wynika dla wymogu `xhigh`, a co nie wynika?
4. Tester sam oznaczył kryteria 3, 6 i 7 jako „bez testu”, a mimo to zadanie doszło do master review ze statusami OK. Na którym wcześniejszym etapie zatrzymałbyś je u siebie?
5. Czego to ćwiczenie nie sprawdziło? (Podpowiedź: czy sesja u ciebie naprawdę pracuje na `xhigh`. Do tego służy `node scripts/asf.mjs modele --sprawdz --para opus/xhigh`, które uruchamia prawdziwą sesję i kosztuje.)

Nasz wynik z czystej kopii jest w `demo/cwiczenie-czysta-kopia.txt`.
