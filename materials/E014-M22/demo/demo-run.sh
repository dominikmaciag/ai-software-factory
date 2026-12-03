#!/bin/bash
# E014: zadanie ZAM-2 z czystym kontekstem; po przebiegu: node scripts/kontekst.mjs zamowienia-demo <sesja>. Uzycie: bash demo-run.sh <projekt> <prefiks> "<zadanie>" <identyfikator>
# Faza 1 (do bramki czlowieka) -> zgoda -> faza 2 (dokonczenie) -> dowody: strumienie, dziennik audytu, hooki, diff, testy.
set -u
PRJ=$1; P=$2; Z=$3; ID=$4
O=/c/D/KURS/workspace/orchestrator
S=/c/D/KURS/workspace/projects/$PRJ
E=/c/D/KURS/course/episodes/E014-M22/evidence
R=$O/../runtime/$PRJ
ARGS=(--output-format stream-json --verbose --permission-mode acceptEdits --forward-subagent-text)
sid() { node -e 'const fs=require("fs");for(const l of fs.readFileSync(process.argv[1],"utf8").split("\n")){if(!l)continue;let j;try{j=JSON.parse(l)}catch{continue}if(j.type==="system"&&j.subtype==="init"){console.log(j.session_id);break}}' "$1"; }
rm -f $R/hooki.log; rm -rf $R/zgody
(cd $O && node scripts/launch.mjs --zadanie $ID --check > $E/$P-launch-check.txt 2>&1)
cp $R/settings.effective.json $E/$P-settings.effective.json 2>/dev/null
(cd $S && git log --oneline | head -1 > $E/$P-commit-przed.txt; cp .claude/settings.json $E/$P-project-settings.json)
date -Iseconds > $E/$P-start.txt
(cd $O && node scripts/launch.mjs --zadanie $ID -- -p "$Z" "${ARGS[@]}" > $E/$P-faza1.stream.jsonl 2> $E/$P-faza1.log); echo "EXIT $?" >> $E/$P-faza1.log
SID=$(sid $E/$P-faza1.stream.jsonl); echo "$SID" > $E/$P-session-id.txt
if grep -q '"stop_reason":"tool_deferred"' $E/$P-faza1.stream.jsonl; then
  (cd $O && node scripts/zgoda.mjs $PRJ "$SID" --pokaz > $E/$P-brief.txt 2>&1; node scripts/zgoda.mjs $PRJ "$SID" > $E/$P-zgoda.txt 2>&1)
  (cd $O && node scripts/launch.mjs $PRJ -- -p --resume "$SID" "Zgoda udzielona przez człowieka. Kontynuuj od miejsca, w którym sesja się zatrzymała." "${ARGS[@]}" > $E/$P-faza2.stream.jsonl 2> $E/$P-faza2.log); echo "EXIT $?" >> $E/$P-faza2.log
else echo "brak tool_deferred" > $E/$P-faza2.log; fi
date -Iseconds > $E/$P-koniec.txt
cp $R/hooki.log $E/$P-hooki.log 2>/dev/null
cp $R/audyt/$SID.jsonl $E/$P-audyt.jsonl 2>/dev/null
(cd $O && node scripts/audyt.mjs $PRJ "$SID" > $E/$P-audyt-podsumowanie.txt 2>&1)
(cd $S && git status --short > $E/$P-git-status.txt && git diff > $E/$P-git-diff.patch && node $O/.claude/skills/testy-java/scripts/testy.mjs . > $E/$P-testy.json 2>&1)
# podsumowanie: nazwy z pluginow widziane w sesji, delegacje, skille, MCP, wynik
node -e '
const fs=require("fs");const E=process.argv[1],P=process.argv[2];const out=[];
for(const faza of ["faza1","faza2"]){const f=`${E}/${P}-${faza}.stream.jsonl`;if(!fs.existsSync(f))continue;
  const L=fs.readFileSync(f,"utf8").split("\n").filter(Boolean).map(l=>{try{return JSON.parse(l)}catch{return null}}).filter(Boolean);
  const i=L.find(x=>x.type==="system"&&x.subtype==="init");
  if(i)out.push(`${faza} init: pluginy=${(i.plugins||[]).filter(p=>p.name.startsWith("asf")).map(p=>p.source+" "+p.version).join(", ")} | role=${(i.agents||[]).filter(a=>a.includes("asf")).join(", ")} | skille=${(i.skills||[]).filter(a=>a.includes("asf")).join(", ")} | mcp=${(i.mcp_servers||[]).map(m=>m.name+":"+m.status).join(", ")}`);
  for(const j of L)for(const c of (j.message&&j.message.content)||[]){
    if(c.type==="tool_use"&&c.name==="Agent")out.push(`${faza} delegacja: ${c.input.subagent_type} · ${(c.input.description||"").slice(0,70)}`);
    if(c.type==="tool_use"&&c.name==="Skill")out.push(`${faza} skill: ${c.input.skill||JSON.stringify(c.input).slice(0,80)}`);
    if(c.type==="tool_use"&&/^mcp__/.test(c.name))out.push(`${faza} mcp: ${c.name} ${JSON.stringify(c.input)}`);
    if(c.type==="tool_use"&&c.name==="Bash"&&/testy\.mjs/.test(c.input.command||""))out.push(`${faza} skrypt skilla: ${(c.input.command||"").slice(0,160)}`);
    if(c.type==="tool_result"&&c.is_error)out.push(`${faza} BLAD narzedzia: ${JSON.stringify(c.content).slice(0,220)}`);}
  const r=L.find(x=>x.type==="result");if(r)out.push(`${faza} wynik: ${r.subtype} · tury ${r.num_turns} · ${Math.round((r.duration_ms||0)/1000)} s · ${(r.total_cost_usd||0).toFixed(2)} USD · stop ${JSON.stringify(L.filter(x=>x.type==="assistant").map(x=>x.message&&x.message.stop_reason).filter(Boolean).slice(-1))}`);
  if(r&&faza==="faza2")out.push("RAPORT KONCOWY:\n"+(r.result||"").slice(0,2500));}
fs.writeFileSync(`${E}/${P}-podsumowanie.txt`,out.join("\n")+"\n");' "$E" "$P"
echo DONE > $E/$P-done.txt
