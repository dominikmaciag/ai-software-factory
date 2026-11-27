#!/bin/bash
# Demo 2 (E009): tor produkcyjny - to samo zadanie (raport sprzedazy) przez glowny orkiestrator w -p na sklep@0.7.0:
# analityk -> developer (bramka czlowieka: defer -> zgoda -> resume) -> tester -> reviewer, kontrakty, semafory, czarna skrzynka.
# Uruchamiac PO demo 1 i po cofnieciu sklepu do stanu startowego (git checkout -- . && git clean -fd docs).
set -u
O=/c/D/KURS/workspace/orchestrator
S=/c/D/KURS/workspace/projects/sklep-demo
E=/c/D/KURS/course/episodes/E009-M05/evidence
Z='Zadanie: raport sprzedaży. Człowiek dodał wymagania w src/test/java/pl/asf/sklep/RaportServiceTest.java (test jest czerwony, bo klasy jeszcze nie ma). Zaimplementuj: (1) RaportService w src/main/java/pl/asf/sklep/RaportService.java: metoda podsumuj(List<Pozycja>) zwraca List<Wiersz>, gdzie Wiersz to zagnieżdżony public record Wiersz(String sku, String nazwa, int sztuki, BigDecimal suma); sumowanie sztuk i kwot per SKU, kolejność po SKU rosnąco, suma = cena * sztuki w skali 2, dokładnie jak wymaga test; (2) RaportTekstowy w src/main/java/pl/asf/sklep/RaportTekstowy.java: metoda formatuj(List<Pozycja>) zwraca String: po jednej linii SKU;nazwa;sztuki;suma na każdy wiersz z RaportService.podsumuj i na końcu linia RAZEM;;sztuki;suma; (3) docs/raport.md z opisem obu klas i przykładem użycia. Uruchom testy i podaj wynik.'
ARGS=(--output-format stream-json --verbose --permission-mode acceptEdits --forward-subagent-text)
sid() { node -e 'const fs=require("fs");for(const l of fs.readFileSync(process.argv[1],"utf8").split("\n")){if(!l)continue;const j=JSON.parse(l);if(j.type==="system"&&j.subtype==="init"){console.log(j.session_id);break}}' "$1"; }
P=tor
rm -f $O/../runtime/sklep-demo/hooki.log; rm -rf $O/../runtime/sklep-demo/zgody $O/../runtime/sklep-demo/audyt $O/../runtime/sklep-demo/surowe
(cd $O && node scripts/launch.mjs sklep-demo --check > $E/$P-launch-check.txt 2>&1)
cp $O/../runtime/sklep-demo/settings.effective.json $E/$P-settings.effective.json
date -Iseconds > $E/$P-start.txt
(cd $O && node scripts/launch.mjs sklep-demo -- -p "$Z" "${ARGS[@]}" > $E/$P-faza1.stream.jsonl 2> $E/$P-faza1.log); echo "EXIT $?" >> $E/$P-faza1.log
SID=$(sid $E/$P-faza1.stream.jsonl); echo "$SID" > $E/$P-session-id.txt
if grep -q '"stop_reason":"tool_deferred"' $E/$P-faza1.stream.jsonl; then
  (cd $O && node scripts/zgoda.mjs sklep-demo "$SID" --pokaz > $E/$P-brief.txt 2>&1; node scripts/zgoda.mjs sklep-demo "$SID" > $E/$P-zgoda.txt 2>&1)
  (cd $O && node scripts/launch.mjs sklep-demo -- -p --resume "$SID" "Zgoda udzielona przez człowieka. Kontynuuj od miejsca, w którym sesja się zatrzymała." "${ARGS[@]}" > $E/$P-faza2.stream.jsonl 2> $E/$P-faza2.log); echo "EXIT $?" >> $E/$P-faza2.log
else echo "brak tool_deferred" > $E/$P-faza2.log; fi
date -Iseconds > $E/$P-koniec.txt
cp $O/../runtime/sklep-demo/hooki.log $E/$P-hooki.log 2>/dev/null
cat $O/../runtime/sklep-demo/audyt/*.jsonl > $E/$P-audyt.jsonl 2>/dev/null
(cd $O && node scripts/audyt.mjs sklep-demo > $E/$P-audyt-podsumowanie.txt 2>&1)
(cd $S && git status --short > $E/$P-git-status.txt && git diff > $E/$P-git-diff.patch && git status --short | grep '^??' | awk '{print $2}' | while read f; do echo "=== $f"; cat "$f"; done > $E/$P-nowe-pliki.txt)
echo DONE > $E/$P-done.txt
