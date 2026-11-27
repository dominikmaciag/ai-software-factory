#!/bin/bash
# Lancuch demo E010: demo 1 = sklep@0.7.1 (bez narzedzia MCP: stan fabryki poza katalogiem projektu), wydanie 0.8.0, pin,
# test dymny serwera MCP w -p, demo 2 = sklep@0.8.0 (narzedzie read-only + hook wlasny-projekt + tor rol).
set -u
O=/c/D/KURS/workspace/orchestrator
S=/c/D/KURS/workspace/projects/sklep-demo
E=/c/D/KURS/course/episodes/E010-M07/evidence
Z='Raport tekstowy ma zaczynać się sekcją TOP 3: trzy produkty o największej sumie sprzedaży (malejąco; przy remisie alfabetycznie po SKU; gdy produktów jest mniej niż trzy, wypisz tyle, ile jest). Człowiek dodał wymagania w src/test/java/pl/asf/sklep/RaportTekstowyTest.java (czerwone). Zanim cokolwiek zdelegujesz, sprawdź stan fabryki: do jakiej wersji orkiestratora przypięty jest sklep-demo, ile odmów i jakie zmiany plików miała ostatnia sesja i czy skończyła się zielonymi testami; sprawdź też stan projektu magazyn-demo. Dopiero potem: analityk → developer → tester → reviewer. Uruchom testy i podaj wynik.'
ARGS=(--output-format stream-json --verbose --permission-mode acceptEdits --forward-subagent-text)
sid() { node -e 'const fs=require("fs");for(const l of fs.readFileSync(process.argv[1],"utf8").split("\n")){if(!l)continue;const j=JSON.parse(l);if(j.type==="system"&&j.subtype==="init"){console.log(j.session_id);break}}' "$1"; }
demo() {
  local P=$1
  rm -f $O/../runtime/sklep-demo/hooki.log; rm -rf $O/../runtime/sklep-demo/zgody
  (cd $O && node scripts/launch.mjs sklep-demo --check > $E/$P-launch-check.txt 2>&1)
  cp $O/../runtime/sklep-demo/settings.effective.json $E/$P-settings.effective.json
  cp $O/../runtime/sklep-demo/mcp.json $E/$P-mcp.json 2>/dev/null
  date -Iseconds > $E/$P-start.txt
  (cd $O && node scripts/launch.mjs sklep-demo -- -p "$Z" "${ARGS[@]}" > $E/$P-faza1.stream.jsonl 2> $E/$P-faza1.log); echo "EXIT $?" >> $E/$P-faza1.log
  local SID; SID=$(sid $E/$P-faza1.stream.jsonl); echo "$SID" > $E/$P-session-id.txt
  if grep -q '"stop_reason":"tool_deferred"' $E/$P-faza1.stream.jsonl; then
    (cd $O && node scripts/zgoda.mjs sklep-demo "$SID" --pokaz > $E/$P-brief.txt 2>&1; node scripts/zgoda.mjs sklep-demo "$SID" > $E/$P-zgoda.txt 2>&1)
    (cd $O && node scripts/launch.mjs sklep-demo -- -p --resume "$SID" "Zgoda udzielona przez człowieka. Kontynuuj od miejsca, w którym sesja się zatrzymała." "${ARGS[@]}" > $E/$P-faza2.stream.jsonl 2> $E/$P-faza2.log); echo "EXIT $?" >> $E/$P-faza2.log
  else echo "brak tool_deferred" > $E/$P-faza2.log; fi
  date -Iseconds > $E/$P-koniec.txt
  cp $O/../runtime/sklep-demo/hooki.log $E/$P-hooki.log 2>/dev/null
  cp $O/../runtime/sklep-demo/audyt/$SID.jsonl $E/$P-audyt.jsonl 2>/dev/null
  (cd $O && node scripts/audyt.mjs sklep-demo "$SID" > $E/$P-audyt-podsumowanie.txt 2>&1)
  (cd $S && git status --short > $E/$P-git-status.txt && git diff > $E/$P-git-diff.patch && node $O/.claude/skills/testy-java/scripts/testy.mjs . > $E/$P-testy.json 2>&1)
}
cd $S && git rev-parse --short HEAD > $E/sklep-sha-start.txt
demo bez
(cd $S && git checkout -- . && git clean -fdq && git status --short > $E/sklep-status-po-cofnieciu.txt)
# wydanie 0.8.0 i pin
(cd $O && git add -A && git -c core.safecrlf=false commit -q -m "E010: centrala MCP: serwer orkiestratora tylko do odczytu (stdio), launcher --mcp-config/--strict-mcp-config, hook wlasny-projekt, allow mcp__orkiestrator__*, role analityk/reviewer ze stanem fabryki, audyt MCP, doctor, ADR 0009" && git rev-parse --short HEAD > $E/orchestrator-sha-kod.txt)
(cd $O && ASF_RELEASE=1 node scripts/release.mjs minor -- "E010: wlasny serwer MCP tylko do odczytu (stan projektu, dziennik audytu) przez --mcp-config, hook wlasny-projekt, role analityk/reviewer ze stanem fabryki" > $E/release-0.8.0.txt 2>&1)
(cd $O && sed -i "s/    orchestrator_version: '0.7.1'/    orchestrator_version: '0.8.0'/" registry/projects.yaml && git add registry/projects.yaml && git -c core.safecrlf=false commit -q -m "Rejestr: sklep-demo przypiety do 0.8.0 (E010)" && git rev-parse --short HEAD > $E/orchestrator-sha.txt && git tag -l 'v*' > $E/git-tag.txt && node scripts/doctor.mjs > $E/doctor-0.8.0.txt 2>&1)
# test dymny serwera MCP w -p
rm -rf $O/../runtime/sklep-demo/zgody
(cd $O && node scripts/launch.mjs sklep-demo -- -p "Wywołaj narzędzie MCP stan_projektu dla projektu sklep-demo, a potem dziennik_audytu (sesja: ostatnia, limit 5) i podaj w trzech liniach: wersja przypięta, liczba odmów ostatniej sesji, wynik testów. Nie deleguj." --output-format stream-json --verbose --permission-mode acceptEdits > $E/dym-mcp.stream.jsonl 2> $E/dym-mcp.log); echo "EXIT $?" >> $E/dym-mcp.log
node -e 'const fs=require("fs");let n=0,deny=0;for(const l of fs.readFileSync(process.argv[1],"utf8").split("\n")){if(!l)continue;const j=JSON.parse(l);for(const c of (j.message&&j.message.content)||[]){if(c.type==="tool_use"&&/^mcp__/.test(c.name)){n++;console.log("MCP tool_use:",c.name,JSON.stringify(c.input))}if(c.type==="tool_result"&&c.is_error)deny++}if(j.type==="result")console.log("RESULT:",j.subtype,(j.result||"").slice(0,400))}console.log("wywolan mcp:",n,"bledow:",deny)' $E/dym-mcp.stream.jsonl > $E/dym-mcp-podsumowanie.txt 2>&1
demo z
(cd $O && git worktree list > $E/git-worktree-list.txt)
echo DONE > $E/chain-done.txt
