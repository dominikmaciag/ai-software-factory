// SubagentStop (E020, ADR 0020): SELF-REVIEW kazdej roli. Ostatnia wiadomosc subagenta musi miec sekcje "SELF-REVIEW:" z linia
// "- <id>: OK|NIE · <dowod>" dla kazdego punktu z kontrakty/<rola>.json ("samokontrola"). Brak punktu, punkt bez dowodu albo bez OK/NIE
// (od 0.25.0 takze brak numeru rekordu dowodu D-NNNN, gdy kontrakt roli ma "dowod_wymagany")
// -> {"decision":"block","reason":...}: subagent dostaje liste brakow i dopelnia raport. stop_hook_active = true -> przepuszczamy (bez petli),
// ale wynik zapisujemy jako "wymuszony". Wynik (OK / NIE / BRAK) trafia do dziennika audytu: czyta go hook handoff (PreToolUse Agent). Exit zawsze 0.
import { readFileSync, existsSync, appendFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const wejscie = JSON.parse(readFileSync(0, 'utf8') || '{}');
const runtime = process.env.ASF_RUNTIME;
const rola = String(wejscie.agent_type ?? '').split(':').pop();
const orch = process.env.CLAUDE_PLUGIN_ROOT ?? process.env.ASF_ORCHESTRATOR;
const plik = orch ? path.join(orch, 'kontrakty', `${rola}.json`) : null;
if (!plik || !existsSync(plik)) process.exit(0);
const kontrakt = JSON.parse(readFileSync(plik, 'utf8'));
const punkty = kontrakt.samokontrola ?? [];
if (!punkty.length) process.exit(0);

const raport = String(wejscie.last_assistant_message ?? '').normalize('NFC');
const sekcja = (/SELF-REVIEW:\s*\n([\s\S]*?)(?:\n\s*\n|\n[A-ZŁŚŻŹĆŃÓĘĄ][A-ZŁŚŻŹĆŃÓĘĄ _-]{2,}:|$)/.exec(raport) ?? [])[1] ?? '';
const linie = sekcja.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.startsWith('-'));
const wyniki = {};
for (const l of linie) { const m = /^-\s*([a-z0-9-]+)\s*:\s*(OK|NIE)\b\s*(?:[·:\-–]\s*)?(.*)$/i.exec(l); if (m) wyniki[m[1].toLowerCase()] = { wynik: m[2].toUpperCase(), dowod: m[3].trim() }; }
const braki = [];
for (const p of punkty) { const w = wyniki[p.id]; if (!w) braki.push(`${p.id} (brak linii)`); else if (w.wynik === 'OK' && w.dowod.length < 4) braki.push(`${p.id} (OK bez dowodu)`); }
// E025 (ADR 0025): rola z "dowod_wymagany" w kontrakcie (uruchamia testy) podaje numer rekordu dowodu ze skryptu skilla testow
const bezRekordu = Boolean(kontrakt.dowod_wymagany) && !/\bD-\d{4}\b/.test(raport) && !raport.includes('BRAK_FABRYKI');
if (bezRekordu) braki.push('numer rekordu dowodu D-NNNN w linii DOWÓD: (pole "dowod" z linii JSON skryptu skilla testow)');
const nie = punkty.filter((p) => wyniki[p.id]?.wynik === 'NIE').map((p) => p.id);
const status = !raport.includes('SELF-REVIEW:') ? 'BRAK' : braki.length ? 'NIEPELNY' : nie.length ? 'NIE' : 'OK';
const wymuszony = Boolean(wejscie.stop_hook_active);
const zapis = (dane) => { if (!runtime) return; try { mkdirSync(path.join(runtime, 'audyt'), { recursive: true }); appendFileSync(path.join(runtime, 'audyt', `${wejscie.session_id ?? 'brak-sesji'}.jsonl`), JSON.stringify({ czas: new Date().toISOString(), zdarzenie: 'SubagentStop', hook: 'samokontrola', agent_type: wejscie.agent_type ?? rola, agent_id: wejscie.agent_id ?? null, rola, self_review: status, braki, nie, wymuszony, ...dane }) + '\n'); } catch {} };

if (status === 'OK' || status === 'NIE' || wymuszony) { zapis({ decyzja: 'allow' }); process.exit(0); }
zapis({ decyzja: 'block' });
const lista = punkty.map((p) => `- ${p.id}: OK|NIE · <dowód: polecenie -> wynik albo plik:linia>   (${p.opis})`).join('\n');
console.log(JSON.stringify({ decision: 'block', reason: `Self-review roli "${rola}" ${status === 'BRAK' ? 'nie zostal zrobiony' : 'jest niepelny: ' + braki.join(', ')}. Zanim oddasz prace, przejdz liste kontrolna swojej roli i dopisz do raportu koncowego (ostatnia wiadomosc, razem z dotychczasowymi liniami) sekcje:\nSELF-REVIEW:\n${lista}\nPunkt NIE oznacza, ze cos naprawiasz albo opisujesz w BLOKADY. Kazde OK ma dowod.` }));
process.exit(0);
