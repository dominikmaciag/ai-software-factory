#!/bin/bash
# E016: zadanie uruchomione przez `asf run <numer>` (jedno polecenie fabryki). Uzycie: bash demo-run.sh <projekt> <prefiks> "<zadanie>" <identyfikator>
# Faza 1 (do bramki czlowieka) -> zgoda -> faza 2 (dokonczenie) -> dowody: strumienie, dziennik audytu, diff, testy.
set -u
PRJ=$1; P=$2; Z=$3; ID=$4
O=/c/D/KURS/workspace/orchestrator
S=/c/D/KURS/workspace/projects/$PRJ
E=/c/D/KURS/course/episodes/E016-M28/evidence
R=$O/../runtime/$PRJ
ARGS=(--output-format stream-json --verbose --permission-mode acceptEdits --forward-subagent-text)
sid() { node -e 'const fs=require("fs");for(const l of fs.readFileSync(process.argv[1],"utf8").split("\n")){if(!l)continue;let j;try{j=JSON.parse(l)}catch{continue}if(j.type==="system"&&j.subtype==="init"){console.log(j.session_id);break}}' "$1"; }
rm -f $R/hooki.log; rm -rf $R/zgody
(cd $O && node scripts/asf.mjs run $ID --check > $E/$P-run-check.txt 2>&1)
(cd $S && git log --oneline | head -1 > $E/$P-commit-przed.txt)
date -Iseconds > $E/$P-start.txt
(cd $O && node scripts/asf.mjs run $ID -- -p "$Z" "${ARGS[@]}" > $E/$P-faza1.stream.jsonl 2> $E/$P-faza1.log); echo "EXIT $?" >> $E/$P-faza1.log
SID=$(sid $E/$P-faza1.stream.jsonl); echo "$SID" > $E/$P-session-id.txt
if grep -q '"stop_reason":"tool_deferred"' $E/$P-faza1.stream.jsonl; then
  (cd $O && node scripts/zgoda.mjs $PRJ "$SID" --pokaz > $E/$P-brief.txt 2>&1; node scripts/zgoda.mjs $PRJ "$SID" > $E/$P-zgoda.txt 2>&1)
  (cd $O && node scripts/asf.mjs run $PRJ -- -p --resume "$SID" "Zgoda udzielona przez człowieka. Kontynuuj od miejsca, w którym sesja się zatrzymała." "${ARGS[@]}" > $E/$P-faza2.stream.jsonl 2> $E/$P-faza2.log); echo "EXIT $?" >> $E/$P-faza2.log
else echo "brak tool_deferred" > $E/$P-faza2.log; fi
date -Iseconds > $E/$P-koniec.txt
cp $R/audyt/$SID.jsonl $E/$P-audyt.jsonl 2>/dev/null
(cd $O && node scripts/asf.mjs audit $PRJ "$SID" > $E/$P-audit.txt 2>&1)
(cd $S && git status --short > $E/$P-git-status.txt && git diff > $E/$P-git-diff.patch && node $O/.claude/skills/testy-java/scripts/testy.mjs . > $E/$P-testy.json 2>&1)
node -e '
const fs=require("fs");const E=process.argv[1],P=process.argv[2];const out=[];
for(const f of ["faza1","faza2"]){const p=`${E}/${P}-${f}.stream.jsonl`;if(!fs.existsSync(p))continue;const L=fs.readFileSync(p,"utf8").split("\n").filter(Boolean).map(l=>{try{return JSON.parse(l)}catch{return null}}).filter(Boolean);
for(const e of L){if(e.type==="system"&&e.subtype==="init")out.push(`${f} init: pluginy=${(e.plugins||[]).map(x=>x.name+" "+x.version).join(", ")} | role=${(e.agents||[]).join(", ")}`);
const c=e.message?.content;if(Array.isArray(c))for(const b of c){if(b.type==="tool_use"&&b.name==="Agent")out.push(`${f} delegacja: ${b.input.subagent_type} · ${b.input.description||""}`);if(b.type==="tool_result"&&b.is_error){const t=typeof b.content==="string"?b.content:JSON.stringify(b.content);out.push(`${f} BLAD narzedzia: ${t.slice(0,160)}`)}}
if(e.type==="result")out.push(`${f} wynik: ${e.subtype} · tury ${e.num_turns} · ${Math.round(e.duration_ms/1000)} s · ${e.total_cost_usd?.toFixed(2)} USD`)}}
const r2=`${E}/${P}-faza2.stream.jsonl`;if(fs.existsSync(r2)){const L=fs.readFileSync(r2,"utf8").split("\n").filter(Boolean).map(l=>{try{return JSON.parse(l)}catch{return null}}).filter(Boolean);const r=L.find(e=>e.type==="result");if(r)out.push("RAPORT KONCOWY:\n"+(r.result||""))}
fs.writeFileSync(`${E}/${P}-podsumowanie.txt`,out.join("\n")+"\n");' "$E" "$P"
echo done > $E/$P-done.txt
