// SubagentStop (E028, ADR 0028): "blokery z raportu". Kontrakt wyjscia roli wymaga linii BLOKADY:, ale do 0.27.x nikt nie czytal jej tresci:
// hook kontrakt-wyjscia sprawdza sama obecnosc, dziennik audytu ucina raport, a glowny agent moze raport roli strescic. Ten hook czyta pelna
// ostatnia wiadomosc roli (last_assistant_message; docs: hooks, SubagentStop) i gdy linia BLOKADY: mowi cos innego niz "brak", dopisuje sprawe
// R<n> do rejestru zadania (runtime/<projekt>/blokery/<zadanie>.jsonl). Sprawe zamyka potem czlowiek, z powodem.
// Niczego nie blokuje i niczego nie zawraca: exit zawsze 0. Uruchamia sie z dwoch miejsc (polityka i paczka), wiec ta sama tresc od tej samej
// roli nie tworzy drugiej sprawy (pilnuje tego otworz()).
import { readFileSync, appendFileSync } from 'node:fs';
import path from 'node:path';
import { plikBlokerow, otworz, blokadaZRaportu } from './blokery.mjs';

let wejscie = {}; try { wejscie = JSON.parse(readFileSync(0, 'utf8') || '{}'); } catch { process.exit(0); }
const runtime = process.env.ASF_RUNTIME; const zadanie = process.env.ASF_ZADANIE;
if (!runtime || !zadanie) process.exit(0); // sesja bez numeru zadania nie ma rejestru spraw
const rola = String(wejscie.agent_type ?? '').split(':').pop();
const tresc = blokadaZRaportu(wejscie.last_assistant_message);
if (!tresc) process.exit(0);
try {
  const r = otworz(plikBlokerow(runtime, zadanie), { rodzaj: 'rola', zrodlo: `rola:${rola}`, tresc, sesja: wejscie.session_id ?? null, agent: wejscie.agent_id ?? null });
  if (r.nowa) appendFileSync(path.join(runtime, 'audyt', `${wejscie.session_id ?? 'brak-sesji'}.jsonl`), JSON.stringify({ czas: new Date().toISOString(), zdarzenie: 'SubagentStop', hook: 'blokery-z-raportu', agent_type: rola, zadanie, sprawa: r.id, tresc: tresc.slice(0, 200) }) + '\n');
} catch { /* hook nie moze zatrzymac roli */ }
process.exit(0);
