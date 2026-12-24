#!/usr/bin/env node
// kroki.mjs: czyta ze standardowego wejścia strumień `claude -p --output-format stream-json --verbose`
// i wypisuje każdy krok pętli agenta w jednej linii: wywołanie narzędzia, jego wynik, rozmiar kontekstu, na końcu raport sesji.
// Użycie:  kroki claude -p "zlecenie" --output-format stream-json --verbose     (uruchamia podane polecenie i czyta jego wyjście na żywo;
//                                                                                Windows PowerShell 5.1 w potoku oddaje wyjście dopiero na końcu)
//          claude -p "zlecenie" --output-format stream-json --verbose | kroki   (potok: bash, PowerShell 7)
//          kroki --plik zapis.stream.jsonl      (to samo z zapisanego strumienia, bez czasu rzeczywistego)
// Niczego nie dopisuje od siebie: każda linia to jedno zdarzenie ze strumienia, skrócone do najważniejszych pól.
import { createInterface } from 'node:readline';
import { createReadStream, appendFileSync, existsSync, readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
const ZAPIS = process.env.KROKI_ZAPIS; // opcjonalna kopia surowego strumienia do pliku (dowód przebiegu)

const argi = process.argv.slice(2); const plik = argi[0] === '--plik' ? argi[1] : null; const polecenie = !plik && argi.length ? argi : null;
const t0 = Date.now(); const czas = () => (plik ? '' : `${((Date.now() - t0) / 1000).toFixed(1).padStart(5)} s  `);
const SZER = Math.min(process.stdout.columns || 130, 134);
const skroc = (s, n) => { s = String(s ?? '').replace(/\s+/g, ' ').trim(); return s.length > n ? `${s.slice(0, n - 1)}…` : s; };
const tys = (n) => `${(n / 1000).toFixed(1).replace('.', ',')} tys.`;
const katalog = process.cwd().replace(/\\/g, '/').toLowerCase();
const wzgl = (p) => { const q = String(p).replace(/\\/g, '/'); return q.toLowerCase().startsWith(katalog + '/') ? q.slice(katalog.length + 1) : q; };
const cel = (n, i = {}) => (n === 'Bash' || n === 'PowerShell' ? i.command : i.file_path ? wzgl(i.file_path) : i.pattern ?? i.path ?? (i.subagent_type ? `${i.subagent_type} · ${i.description ?? ''}` : null) ?? i.skill ?? i.description ?? JSON.stringify(i));
const tekstWyniku = (c) => (typeof c === 'string' ? c : Array.isArray(c) ? c.map((x) => x.text ?? '').join('\n') : '');
const narzedzia = new Map(); let kontekst = 0;
const agenci = new Map(); // id wywołania narzędzia Agent → nazwa subagenta
// sesja wznowiona (--resume) kończy pracę subagenta zleconą wcześniej: jego nazwę biorę z zapisanego strumienia poprzedniego przebiegu
if (ZAPIS && !plik && existsSync(ZAPIS)) for (const l of readFileSync(ZAPIS, 'utf8').split(/\r?\n/)) { if (!l.includes('"subagent_type"')) continue; try { for (const b of JSON.parse(l).message?.content ?? []) if (b.type === 'tool_use' && b.input?.subagent_type) agenci.set(b.id, b.input.subagent_type); } catch { /* urwana linia */ } }
const czyj = (z) => (z.parent_tool_use_id ? `  ${String(agenci.get(z.parent_tool_use_id) ?? 'subagent').padEnd(9)} ` : '');

function wynik(nazwa, tresc, blad) {
  const linie = tresc.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  // is_error w strumieniu oznacza i odmowę (uprawnienia, hook), i zwykły błąd polecenia: rozróżniam po treści, żeby nie nazywać błędu odmową
  const odmowa = blad && /requires? approval|has been denied|Permission to use|hook error|can't be checked|under the read block|was blocked|blocked by|not allowed|denied by/i.test(tresc);
  if (odmowa) return `ODMOWA  ${skroc(linie.join(' '), SZER - 24)}`;
  if (blad && !linie.some((l) => /Tests run: \d+, Failures: \d+|BUILD (SUCCESS|FAILURE)/.test(l))) {
    const kod = /^Exit code (\d+)$/.exec(linie[0] ?? ''); // polecenie się wykonało, ale skończyło kodem różnym od zera: pokazuję kod i wyjście
    return kod ? `exit ${kod[1]}  ${skroc(linie.slice(1).join(' ') || '(bez wyjścia)', SZER - 24)}` : `BŁĄD    ${skroc(linie.join(' '), SZER - 24)}`;
  }
  if (nazwa === 'Bash' || nazwa === 'PowerShell') {
    const testy = linie.filter((l) => /Tests run: \d+, Failures: \d+/.test(l)).at(-1); const build = linie.find((l) => /BUILD (SUCCESS|FAILURE)/.test(l));
    const wazne = [testy, build].filter(Boolean).map((l) => l.replace(/^\[\w+\]\s*/, ''));
    return wazne.length ? wazne.join(' · ') : skroc(linie[0] ?? '(bez wyjścia)', SZER - 24);
  }
  if (nazwa === 'Agent' || nazwa === 'Task') { // raport subagenta: z całego tekstu pokazuję werdykt i linię dowodu, jeśli są
    const werdykt = linie.find((l) => /WERDYKT/i.test(l)); const dowod = linie.find((l) => /DOW[OÓ]D:/i.test(l));
    return skroc(['raport subagenta', werdykt, dowod].filter(Boolean).join(' · ').replace(/[*`]/g, ''), SZER - 24);
  }
  if (nazwa === 'Read') return `${linie.length} linii`;
  if (nazwa === 'Edit' || nazwa === 'Write' || nazwa === 'MultiEdit') return 'zapisano';
  if (nazwa === 'Glob' || nazwa === 'Grep') return `${linie.length} trafień`;
  return skroc(linie[0] ?? 'ok', SZER - 24);
}

function zdarzenie(z) {
  if (z.type === 'system' && z.subtype === 'init') console.log(`${czas()}sesja   model ${z.model} · tryb ${z.permissionMode} · narzędzi ${z.tools?.length ?? '?'}`);
  else if (z.type === 'system' && z.subtype === 'hook_response' && String(z.output ?? z.stdout ?? '').trim()) console.log(`${czas()}hook    ${String(z.hook_event ?? z.hook_name)}  ${skroc(z.output ?? z.stdout, SZER - 34)}`);
  else if (z.type === 'assistant') {
    // zdarzenia subagenta mają parent_tool_use_id: wypisuję je z wcięciem i nazwą subagenta, z jego własnym rozmiarem kontekstu
    const u = z.message?.usage; const rozmiar = u ? (u.input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) : 0;
    if (rozmiar && !z.parent_tool_use_id) kontekst = rozmiar; const pokaz = z.parent_tool_use_id ? rozmiar : kontekst; const kto = czyj(z);
    for (const b of z.message?.content ?? []) {
      if (b.type === 'text' && b.text.trim()) console.log(`${czas()}${kto}Claude  ${skroc(b.text, SZER - 20 - kto.length)}`);
      if (b.type === 'tool_use') {
        narzedzia.set(b.id, b.name); if (b.name === 'Agent' || b.name === 'Task') agenci.set(b.id, b.input?.subagent_type ?? 'subagent');
        const k = pokaz ? `  [kontekst ${tys(pokaz)}]` : ''; console.log(`${czas()}${kto}->  ${b.name.padEnd(10)} ${skroc(cel(b.name, b.input), SZER - 28 - k.length - kto.length)}${k}`);
      }
    }
  } else if (z.type === 'user') {
    const kto = czyj(z);
    for (const b of Array.isArray(z.message?.content) ? z.message.content : []) if (b.type === 'tool_result') console.log(`${czas()}${kto}<-  ${wynik(narzedzia.get(b.tool_use_id), tekstWyniku(b.content), b.is_error).slice(0, SZER - 12 - kto.length)}`);
  } else if (z.type === 'result') {
    // stop_reason pokazuję tylko wtedy, gdy sesja nie skończyła tury zwyczajnie (np. tool_deferred: hook odłożył wywołanie narzędzia do decyzji człowieka)
    const powod = z.stop_reason && z.stop_reason !== 'end_turn' ? ` · stop_reason ${z.stop_reason}` : '';
    console.log(`${czas()}koniec  ${z.subtype}${powod} · tur ${z.num_turns} · ${(z.duration_ms / 1000).toFixed(0)} s · ${Number(z.total_cost_usd ?? 0).toFixed(2).replace('.', ',')} USD`);
    if (powod && z.session_id) console.log(`${czas()}sesja   ${z.session_id}`);
    if (z.result) console.log(`\n${z.result.trim()}`);
  }
}

let wejscie = process.stdin;
if (plik) wejscie = createReadStream(plik, 'utf8');
else if (polecenie) {
  const p = spawn(polecenie[0], polecenie.slice(1), { stdio: ['ignore', 'pipe', 'inherit'], windowsHide: true });
  p.on('error', (e) => { console.error(`kroki: nie uruchomiono „${polecenie[0]}”: ${e.message}`); process.exit(127); });
  p.on('close', (kod) => { process.exitCode = kod ?? 1; }); p.stdout.setEncoding('utf8'); wejscie = p.stdout;
}
const rl = createInterface({ input: wejscie, crlfDelay: Infinity });
rl.on('line', (l) => { l = l.replace(/^﻿/, '').trim(); if (ZAPIS && !plik && l) appendFileSync(ZAPIS, `${l}\n`); if (!l.startsWith('{')) { if (l) console.log(l); return; } try { zdarzenie(JSON.parse(l)); } catch { /* linia urwana w połowie: pomijam */ } });
