#!/bin/bash
# E010 v2: jedno proste pytanie o poprzednia sesje, dwa razy: Z serwerem MCP (launcher, 0.8.2) i BEZ serwera (ta sama polityka, pusta lista serwerow).
# Kolejnosc: najpierw Z (poprzednia = sesja z3 135f58d6), potem BEZ (jej dziennik nie zmienia juz wyniku Z).
set -u
O=/c/D/KURS/workspace/orchestrator
S=/c/D/KURS/workspace/projects/sklep-demo
R=C:/D/KURS/workspace/runtime/sklep-demo
W=C:/D/KURS/workspace/runtime/orchestrator/0.8.2
E=/c/D/KURS/course/episodes/E010-M07/evidence
Q='Co działo się w poprzedniej sesji w sklepie? Podaj trzy rzeczy: ile było odmów, które pliki zapisano i ile razy uruchomiono testy. Nie deleguj, odpowiedz w trzech liniach.'
ARGS=(--output-format stream-json --verbose --permission-mode acceptEdits)
mkdir -p $O/../runtime/sklep-demo/audyt-archiwum
mv $O/../runtime/sklep-demo/audyt/8bded118-c646-47b8-bb54-eb1cc9032f18.jsonl $O/../runtime/sklep-demo/audyt/8d47f87b-0bf2-4e0d-8d6d-d0107107a6ee.jsonl $O/../runtime/sklep-demo/audyt-archiwum/ 2>/dev/null
(cd $O && node scripts/launch.mjs sklep-demo -- -p "$Q" "${ARGS[@]}" > $E/pytanie-z.stream.jsonl 2> $E/pytanie-z.log); echo "EXIT $?" >> $E/pytanie-z.log
(cd $S && ASF_PROJECT=sklep-demo ASF_PROFILE=java-spring ASF_ORCHESTRATOR=$W ASF_ORCHESTRATOR_VERSION=0.8.2 ASF_RUNTIME=$R claude --add-dir $W --settings $R/settings.effective.json --agents $R/agents.json --mcp-config '{"mcpServers":{}}' --strict-mcp-config -p "$Q" "${ARGS[@]}" > $E/pytanie-bez.stream.jsonl 2> $E/pytanie-bez.log); echo "EXIT $?" >> $E/pytanie-bez.log
for P in pytanie-z pytanie-bez; do node -e 'const fs=require("fs");const L=fs.readFileSync(process.argv[1],"utf8").trim().split("\n").map(l=>{try{return JSON.parse(l)}catch{return null}}).filter(Boolean);const T=Date.parse(L.find(e=>e.timestamp).timestamp);const txt=(c)=>typeof c.content==="string"?c.content:(c.content||[]).map(x=>x.text||"").join(" ");for(const e of L){const ts=e.timestamp?((Date.parse(e.timestamp)-T)/1000).toFixed(1):"?";for(const c of (e.message&&e.message.content)||[]){if(c.type==="tool_use")console.log(ts+"s USE",c.name,JSON.stringify(c.input).slice(0,160));if(c.type==="tool_result"&&c.is_error)console.log(ts+"s  ERR",txt(c).slice(0,200));if(c.type==="text"&&c.text.trim())console.log(ts+"s TEXT",c.text.trim().slice(0,500))}if(e.type==="result")console.log("RESULT",e.subtype,"dur",(e.duration_ms/1000).toFixed(1)+"s","koszt",e.total_cost_usd)}' $E/$P.stream.jsonl > $E/$P-podsumowanie.txt 2>&1; done
echo DONE > $E/pytanie-done.txt
