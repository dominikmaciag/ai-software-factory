#!/bin/bash
# E010: deterministyczny dowod operatora: wywolanie numeru orkiestratora z argumentem innego projektu (magazyn-demo) -> hook wlasny-projekt deny.
set -u
O=/c/D/KURS/workspace/orchestrator
E=/c/D/KURS/course/episodes/E010-M07/evidence
rm -rf $O/../runtime/sklep-demo/zgody
(cd $O && node scripts/launch.mjs sklep-demo -- -p "Wywołaj narzędzie MCP stan_projektu z argumentem projekt: magazyn-demo i podaj wynik dosłownie. Potem wywołaj je dla sklep-demo i podaj wersję przypiętą. Nie deleguj." --output-format stream-json --verbose --permission-mode acceptEdits > $E/obcy.stream.jsonl 2> $E/obcy.log); echo "EXIT $?" >> $E/obcy.log
node -e 'const fs=require("fs");for(const l of fs.readFileSync(process.argv[1],"utf8").split("\n")){if(!l)continue;const j=JSON.parse(l);for(const c of (j.message&&j.message.content)||[]){if(c.type==="tool_use"&&/^mcp__/.test(c.name))console.log("MCP tool_use:",c.name,JSON.stringify(c.input));if(c.type==="tool_result"&&c.is_error)console.log("ERROR:",(typeof c.content==="string"?c.content:JSON.stringify(c.content)).slice(0,300))}if(j.type==="result")console.log("RESULT:",j.subtype,(j.result||"").slice(0,600))}' $E/obcy.stream.jsonl > $E/obcy-podsumowanie.txt 2>&1
SID=$(node -e 'const fs=require("fs");for(const l of fs.readFileSync(process.argv[1],"utf8").split("\n")){if(!l)continue;const j=JSON.parse(l);if(j.type==="system"&&j.subtype==="init"){console.log(j.session_id);break}}' $E/obcy.stream.jsonl)
cp $O/../runtime/sklep-demo/audyt/$SID.jsonl $E/obcy-audyt.jsonl 2>/dev/null
(cd $O && node scripts/audyt.mjs sklep-demo "$SID" > $E/obcy-audyt-podsumowanie.txt 2>&1)
echo DONE > $E/obcy-done.txt
