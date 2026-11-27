#!/bin/bash
# E010, po pierwszym demo 2: serwer z kopii wersji czytal zamrozony rejestr i zly katalog runtime (isError "brak dziennika").
# Poprawka 0.8.1 (ASF_REJESTR z launchera), pin, doctor, cofniecie sklepu i powtorka demo 2 jako "z2".
set -u
O=/c/D/KURS/workspace/orchestrator
S=/c/D/KURS/workspace/projects/sklep-demo
E=/c/D/KURS/course/episodes/E010-M07/evidence
source <(sed -n '/^Z=/,/^sid()/p' $E/demo-chain.sh | sed '$d')
ARGS=(--output-format stream-json --verbose --permission-mode acceptEdits --forward-subagent-text)
sid() { node -e 'const fs=require("fs");for(const l of fs.readFileSync(process.argv[1],"utf8").split("\n")){if(!l)continue;const j=JSON.parse(l);if(j.type==="system"&&j.subtype==="init"){console.log(j.session_id);break}}' "$1"; }
(cd $S && git checkout -- . && git clean -fdq && rm -rf target/surefire-reports && git status --short > $E/sklep-status-po-cofnieciu-2.txt)
(cd $O && git add -A && git -c core.safecrlf=false commit -q -m "E010: serwer MCP czyta zywy rejestr i runtime z env launchera (ASF_REJESTR); ADR 0009 pkt 6" && git rev-parse --short HEAD > $E/orchestrator-sha-kod-2.txt)
(cd $O && ASF_RELEASE=1 node scripts/release.mjs patch -- "E010: serwer MCP bierze rejestr i runtime z zywego orkiestratora (ASF_REJESTR, ASF_RUNTIME), nie z kopii przypietej wersji" > $E/release-0.8.1.txt 2>&1)
(cd $O && sed -i "s/    orchestrator_version: '0.8.0'/    orchestrator_version: '0.8.1'/" registry/projects.yaml && git add registry/projects.yaml && git -c core.safecrlf=false commit -q -m "Rejestr: sklep-demo przypiety do 0.8.1 (E010)" && git rev-parse --short HEAD > $E/orchestrator-sha.txt && git tag -l 'v*' > $E/git-tag.txt && node scripts/doctor.mjs > $E/doctor-0.8.1.txt 2>&1)
rm -rf $O/../runtime/sklep-demo/zgody
(cd $O && node scripts/launch.mjs sklep-demo -- -p "Wywołaj narzędzie MCP stan_projektu dla projektu sklep-demo, a potem dziennik_audytu (sesja: ostatnia, limit 5) i podaj w trzech liniach: wersja przypięta, liczba odmów ostatniej sesji, wynik testów. Nie deleguj." --output-format stream-json --verbose --permission-mode acceptEdits > $E/dym2-mcp.stream.jsonl 2> $E/dym2-mcp.log); echo "EXIT $?" >> $E/dym2-mcp.log
node -e 'const fs=require("fs");let n=0,deny=0;for(const l of fs.readFileSync(process.argv[1],"utf8").split("\n")){if(!l)continue;const j=JSON.parse(l);for(const c of (j.message&&j.message.content)||[]){if(c.type==="tool_use"&&/^mcp__/.test(c.name)){n++;console.log("MCP tool_use:",c.name,JSON.stringify(c.input))}if(c.type==="tool_result"&&c.is_error)deny++}if(j.type==="result")console.log("RESULT:",j.subtype,(j.result||"").slice(0,500))}console.log("wywolan mcp:",n,"bledow:",deny)' $E/dym2-mcp.stream.jsonl > $E/dym2-mcp-podsumowanie.txt 2>&1
P=z2
rm -f $O/../runtime/sklep-demo/hooki.log; rm -rf $O/../runtime/sklep-demo/zgody
(cd $O && node scripts/launch.mjs sklep-demo --check > $E/$P-launch-check.txt 2>&1)
cp $O/../runtime/sklep-demo/settings.effective.json $E/$P-settings.effective.json; cp $O/../runtime/sklep-demo/mcp.json $E/$P-mcp.json
date -Iseconds > $E/$P-start.txt
(cd $O && node scripts/launch.mjs sklep-demo -- -p "$Z" "${ARGS[@]}" > $E/$P-faza1.stream.jsonl 2> $E/$P-faza1.log); echo "EXIT $?" >> $E/$P-faza1.log
SID=$(sid $E/$P-faza1.stream.jsonl); echo "$SID" > $E/$P-session-id.txt
if grep -q '"stop_reason":"tool_deferred"' $E/$P-faza1.stream.jsonl; then
  (cd $O && node scripts/zgoda.mjs sklep-demo "$SID" --pokaz > $E/$P-brief.txt 2>&1; node scripts/zgoda.mjs sklep-demo "$SID" > $E/$P-zgoda.txt 2>&1)
  (cd $O && node scripts/launch.mjs sklep-demo -- -p --resume "$SID" "Zgoda udzielona przez człowieka. Kontynuuj od miejsca, w którym sesja się zatrzymała." "${ARGS[@]}" > $E/$P-faza2.stream.jsonl 2> $E/$P-faza2.log); echo "EXIT $?" >> $E/$P-faza2.log
else echo "brak tool_deferred" > $E/$P-faza2.log; fi
date -Iseconds > $E/$P-koniec.txt
cp $O/../runtime/sklep-demo/hooki.log $E/$P-hooki.log 2>/dev/null
cp $O/../runtime/sklep-demo/audyt/$SID.jsonl $E/$P-audyt.jsonl 2>/dev/null
(cd $O && node scripts/audyt.mjs sklep-demo "$SID" > $E/$P-audyt-podsumowanie.txt 2>&1)
(cd $S && git status --short > $E/$P-git-status.txt && git diff > $E/$P-git-diff.patch && node $O/.claude/skills/testy-java/scripts/testy.mjs . > $E/$P-testy.json 2>&1)
(cd $O && git worktree list > $E/git-worktree-list.txt)
echo DONE > $E/z2-done.txt
