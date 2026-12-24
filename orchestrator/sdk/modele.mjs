// Routing modeli (E023, ADR 0023). Jedna tabela: klasa ryzyka zadania + rola -> model, poziom wysilku, budzet.
// 1. Klase ryzyka liczy kod z jawnych regul (routing/modele.json). Model jej nie zgaduje. Lista plikow z analizy moze klase tylko podniesc.
// 2. Silnik przekazuje do sesji model, effort i maxBudgetUsd. Modelu zapasowego (fallbackModel) nie ustawia.
// 3. Po sesji kontrola: model i effort z wiadomosci init oraz modele z rachunku (modelUsage) musza zgadzac sie z zadanymi.
//    Rozbieznosc zatrzymuje zadanie. Claude Code obniza nieobslugiwany effort po cichu, dlatego czytamy init.effort.
// Uzycie:
//   node sdk/modele.mjs "<zadanie>" [--pliki a,b]      klasa ryzyka i tabela dla rol
//   node sdk/modele.mjs --sprawdz [--para model/effort]  prawdziwa, krotka sesja dla kazdej pary model i effort z tabeli (albo dla jednej pary spoza tabeli)
//   node sdk/modele.mjs --rachunek <projekt> <zadanie>  koszt zadania z podzialem na modele (z checkpointu silnika)
//   node sdk/modele.mjs --check                        sprawdzenie tabeli bez modelu (doctor)
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PLIK = process.env.ASF_ROUTING ? path.resolve(process.env.ASF_ROUTING) : path.join(root, 'routing', 'modele.json');
export const czytajTabele = (plik = PLIK) => JSON.parse(readFileSync(plik, 'utf8'));
export const KLASY = ['niskie', 'srednie', 'wysokie']; export const EFFORT = ['low', 'medium', 'high', 'xhigh', 'max']; const ALIASY = ['haiku', 'sonnet', 'opus', 'fable'];

/** czy faktyczny identyfikator modelu (np. claude-haiku-5-5) odpowiada zadanemu aliasowi albo pelnej nazwie */
export const zgodnyModel = (zadany, faktyczny) => { const f = String(faktyczny ?? '').toLowerCase(), z = String(zadany ?? '').toLowerCase(); if (!f || !z) return false; return ALIASY.includes(z) ? new RegExp(`(^|[^a-z])${z}([^a-z]|$)`).test(f) : f === z || f.startsWith(z); };

/** klasa ryzyka: pierwsza pasujaca regula wysokiego ryzyka wygrywa; niskie tylko wtedy, gdy nic nie wskazuje na wyzsze */
export function klasaRyzyka(def, tresc, pliki = []) {
  // numer zadania (np. ZWROTYB-3) nie jest trescia: bez tego kazde zadanie projektu zwrotow byloby wysokiego ryzyka
  const t = String(tresc ?? '').replace(/\b[A-Z][A-Z0-9]+-\d+\b/g, ' '), p = pliki.join('\n'); const traf = (r, pole, tekst) => (r[pole] && tekst ? new RegExp(r[pole], 'i').exec(tekst)?.[0] : null);
  for (const klasa of ['wysokie', 'srednie', 'niskie']) for (const r of def.reguly.filter((x) => x.klasa === klasa)) {
    const wT = traf(r, 'tresc', t), wP = traf(r, 'pliki', p); if (wT || wP) return { klasa, powod: `${r.powod}: ${wT ? `„${wT}” w tresci zadania` : `plik ${wP}`}` };
  }
  return { klasa: def.domyslna, powod: 'zadna regula nie pasuje, klasa domyslna' };
}
/** klasa po analizie: lista plikow moze ja tylko podniesc */
export function podniesKlase(def, obecna, tresc, pliki) { const n = klasaRyzyka(def, tresc, pliki); return KLASY.indexOf(n.klasa) > KLASY.indexOf(obecna.klasa) ? { ...n, podniesiona_z: obecna.klasa } : obecna; }
export function dobierz(def, rola, klasa) { const d = def.role?.[rola]?.[klasa]; if (!d) throw new Error(`routing: brak wiersza dla roli ${rola} i klasy ${klasa}`); return { rola, klasa, ...d }; }

/** model pomocniczy: Claude Code sam uzywa malego modelu do funkcji w tle (docs: env-vars, ANTHROPIC_DEFAULT_HAIKU_MODEL). Tabela nazywa go i daje mu limit kosztu na sesje. */
export const pomocniczy = (def, m) => (def.modele_pomocnicze ?? []).map((p) => (typeof p === 'string' ? { model: p, limit_usd: 0.005 } : p)).find((p) => zgodnyModel(p.model, m)) ?? null;
/** kontrola po sesji: zadany model i effort kontra to, co zapisala sesja */
export function kontrola(def, zadane, init, result, wysilki = []) {
  const powody = []; const uzyte = Object.fromEntries(Object.entries(result?.modelUsage ?? {}).map(([m, u]) => [m, Number((u.costUSD ?? 0).toFixed(4))]));
  if (!init?.model) powody.push('sesja nie podala modelu'); else if (!zgodnyModel(zadane.model, init.model)) powody.push(`zadany model ${zadane.model}, sesja ruszyla na ${init.model}`);
  const inne = wysilki.filter((w) => w !== zadane.effort); if (zadane.effort && inne.length) powody.push(`zadany wysilek ${zadane.effort}, sesja pracowala na ${inne.join(', ')}`);
  const w_tle = {}; for (const [m, koszt] of Object.entries(uzyte)) { if (!(koszt > 0) || zgodnyModel(zadane.model, m)) continue; const p = pomocniczy(def, m);
    if (!p) powody.push(`w rachunku jest model ${m} (${koszt} USD), ktorego nikt nie zadal`); else if (koszt > p.limit_usd) powody.push(`model pomocniczy ${m} kosztowal ${koszt} USD, limit na sesje to ${p.limit_usd} USD`); else w_tle[m] = koszt; }
  return { zadany: zadane.model, effort_zadany: zadane.effort ?? null, model: init?.model ?? null, effort: wysilki.join(', ') || null, effort_sprawdzony: wysilki.length > 0, uzyte, w_tle, zgodne: powody.length === 0, powody };
}

/** sprawdzenie tabeli bez modelu */
export function sprawdzTabele(def, { role = [], karty = {} } = {}) {
  const p = []; if (!KLASY.includes(def.domyslna)) p.push(`domyslna klasa ${def.domyslna} nie istnieje`);
  for (const r of def.reguly ?? []) { if (!KLASY.includes(r.klasa)) p.push(`regula z nieznana klasa ${r.klasa}`); for (const pole of ['tresc', 'pliki']) if (r[pole]) try { new RegExp(r[pole]); } catch { p.push(`regula ${r.klasa}: zle wyrazenie w polu ${pole}`); } if (!r.tresc && !r.pliki) p.push(`regula ${r.klasa} bez warunku`); }
  for (const rola of new Set([...role, ...Object.keys(def.role ?? {})])) for (const k of KLASY) {
    const d = def.role?.[rola]?.[k]; if (!d) { p.push(`${rola}/${k}: brak wiersza`); continue; }
    if (!d.model) p.push(`${rola}/${k}: brak modelu`); if (!EFFORT.includes(d.effort)) p.push(`${rola}/${k}: nieznany wysilek ${d.effort}`); if (!(d.budzet_usd > 0)) p.push(`${rola}/${k}: budzet musi byc > 0`);
    if (d.fallback || d.fallbackModel) p.push(`${rola}/${k}: model zapasowy jest zabroniony`);
  }
  for (const x of def.modele_pomocnicze ?? []) { const o = typeof x === 'string' ? { model: x, limit_usd: 0.005 } : x; if (!o.model || !(o.limit_usd > 0)) p.push('model pomocniczy musi miec nazwe i limit_usd > 0'); }
  // jedno miejsce prawdy: karta roli z wlasnym modelem wygrywa z modelem sesji i pracuje na wlasnym wysilku (proba 24.12.2026), wiec jest bledem
  for (const [rola, m] of Object.entries(karty)) p.push(`karta roli ${rola} ma wlasny model (${m}); model wybiera tabela, usun pole model z karty`);
  return p;
}
/** pole model z kart rol (takze w podkatalogach profili) */
export function modeleZKart(kat = path.join(root, '.claude', 'agents')) {
  const o = {}; if (!existsSync(kat)) return o;
  for (const f of readdirSync(kat, { recursive: true }).map(String).filter((x) => x.endsWith('.md'))) { const m = /^model:\s*(\S+)/m.exec(readFileSync(path.join(kat, f), 'utf8').split(/^---$/m)[1] ?? ''); if (m && m[1] !== 'inherit') o[f.replace(/\.md$/, '')] = m[1]; }
  return o;
}
/** obsluga bez kosztu: czy model jest na liscie sesji i czy ma zadany poziom wysilku (lista z supportedModels()) */
export function obsluga(lista, para) {
  const m = lista.find((x) => x.value === para.model) ?? lista.find((x) => x.resolvedModel === para.model); if (!m) return { ok: false, powod: `modelu ${para.model} nie ma na liscie tej sesji` };
  if (!m.supportsEffort) return { ok: false, model: m.resolvedModel ?? m.value, powod: `model ${m.resolvedModel ?? m.value} nie obsluguje poziomow wysilku` };
  if (!(m.supportedEffortLevels ?? []).includes(para.effort)) return { ok: false, model: m.resolvedModel ?? m.value, powod: `model ${m.resolvedModel ?? m.value} nie ma poziomu ${para.effort} (ma: ${(m.supportedEffortLevels ?? []).join(', ')})` };
  return { ok: true, model: m.resolvedModel ?? m.value };
}
/** silnik bierze tylko pary sprawdzone prawdziwa sesja; wynik sprawdzenia zyje per para, wiec zmiana budzetu albo regul nie wymaga powtorki */
export const PLIK_SPRAWDZENIA = path.resolve(root, '..', 'runtime', 'routing', 'sprawdzenie.json');
export function sprawdzone(para, plik = PLIK_SPRAWDZENIA) {
  if (!existsSync(plik)) return `para ${para.model}/${para.effort} nie byla sprawdzana`; let s; try { s = JSON.parse(readFileSync(plik, 'utf8')); } catch { return 'nieczytelny plik sprawdzenia'; }
  const w = (s.wyniki ?? []).find((x) => x.zadany === para.model && x.effort_zadany === para.effort);
  return !w ? `para ${para.model}/${para.effort} nie byla sprawdzana` : w.ok ? null : `para ${para.model}/${para.effort} nie przeszla sprawdzenia: ${(w.powody ?? []).join('; ') || w.blad || w.wynik}`;
}
/** kontrola przed startem zadania: wszystkie pary dla klasy ryzyka i rol workflow, bez kosztu */
export const przedStartem = (def, klasa, role, plik = PLIK_SPRAWDZENIA) => role.map((rola) => { const p = sprawdzone(dobierz(def, rola, klasa), plik); return p ? `${rola}: ${p}` : null; }).filter(Boolean);
export const pary = (def) => [...new Map(Object.values(def.role).flatMap((r) => Object.values(r)).map((d) => [`${d.model}/${d.effort}`, { model: d.model, effort: d.effort }])).values()];
export const tabelaTekst = (def, klasa) => Object.keys(def.role).map((rola) => { const d = dobierz(def, rola, klasa); return `  ${rola.padEnd(10)} model ${d.model.padEnd(7)} wysilek ${d.effort.padEnd(7)} budzet ${d.budzet_usd} USD`; }).join('\n');

// ---------- CLI ----------
const ja = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (ja) {
  const args = process.argv.slice(2); const info = (m) => console.log(`modele: ${m}`); let def; try { def = czytajTabele(); } catch (e) { info(`nie da sie wczytac ${PLIK}: ${e.message}`); process.exit(2); }
  const role = [...new Set(JSON.parse(readFileSync(path.join(root, 'workflows', 'zadanie.json'), 'utf8')).stany.map((s) => s.rola).filter(Boolean))];
  if (args.includes('--check')) { const p = sprawdzTabele(def, { role, karty: modeleZKart() }); if (p.length) { for (const x of p) info(x); process.exit(1); } info(`tabela ok · role ${Object.keys(def.role).length} · klasy ${KLASY.length} · pary model/wysilek ${pary(def).length} · modele pomocnicze ${(def.modele_pomocnicze ?? []).length} · bez modelu zapasowego`); process.exit(0); }
  if (args.includes('--sprawdz')) {
    const { query } = await import('@anthropic-ai/claude-agent-sdk'); const wyniki = []; let zle = 0, lista = null;
    const ip = args.indexOf('--para'); const doSprawdzenia = ip >= 0 ? [Object.fromEntries(String(args[ip + 1] ?? '').split('/').map((v, n) => [['model', 'effort'][n], v]))] : pary(def);
    // E024 (ADR 0024): para master review (review/master.json) nie jest wierszem tabeli, ale tez musi byc sprawdzona prawdziwa sesja
    if (ip < 0) try { const m = JSON.parse(readFileSync(path.join(root, 'review', 'master.json'), 'utf8')); if (m.model && m.effort && !doSprawdzenia.some((x) => x.model === m.model && x.effort === m.effort)) doSprawdzenia.push({ model: m.model, effort: m.effort }); } catch {}
    for (const p of doSprawdzenia) {
      let init = null, result = null, blad = null; const wysilki = new Set(); const start = Date.now();
      const q = query({ prompt: 'Odpowiedz jednym slowem: gotowe', options: { cwd: root, model: p.model, effort: p.effort, maxTurns: 1, allowedTools: [], settingSources: [], maxBudgetUsd: 0.5, hooks: { Stop: [{ hooks: [async (inp) => { if (inp?.effort?.level) wysilki.add(inp.effort.level); return {}; }] }] } } });
      try { lista ??= await q.supportedModels(); for await (const m of q) { if (m.type === 'system' && m.subtype === 'init') init = m; if (m.type === 'result') result = m; } } catch (e) { blad = e?.message ?? String(e); }
      const o = lista ? obsluga(lista, p) : { ok: false, powod: 'sesja nie podala listy modeli' }; const k = kontrola(def, p, init, result, [...wysilki]); if (!o.ok) k.powody.unshift(o.powod);
      const ok = !blad && result?.subtype === 'success' && k.powody.length === 0 && k.effort_sprawdzony; if (!blad && result?.subtype === 'success' && !k.effort_sprawdzony) k.powody.push('sesja nie podala poziomu wysilku'); if (!ok) zle++;
      wyniki.push({ ...k, ok, blad, wynik: result?.subtype ?? null, koszt: result?.total_cost_usd ?? 0, czas_s: Number(((Date.now() - start) / 1000).toFixed(1)), wersja_claude_code: init?.claude_code_version ?? null });
      info(`${ok ? 'OK ' : 'ZLE'} zadane ${p.model}/${p.effort} -> pracowal ${k.model ?? '-'} / ${k.effort ?? 'brak'} · rachunek: ${Object.entries(k.uzyte).map(([m, c]) => `${m} ${c} USD${k.w_tle[m] != null ? ' (w tle)' : ''}`).join(', ') || '-'}${blad ? ' · ' + blad.slice(0, 160) : ''}${k.powody.length ? ' · ' + k.powody.join('; ') : ''}`);
    }
    let stare = []; try { stare = JSON.parse(readFileSync(PLIK_SPRAWDZENIA, 'utf8')).wyniki ?? []; } catch {}
    const razem = [...stare.filter((s) => !wyniki.some((w) => w.zadany === s.zadany && w.effort_zadany === s.effort_zadany)), ...wyniki];
    mkdirSync(path.dirname(PLIK_SPRAWDZENIA), { recursive: true }); writeFileSync(PLIK_SPRAWDZENIA, JSON.stringify({ kiedy: new Date().toISOString(), wyniki: razem }, null, 1) + '\n');
    info(`${wyniki.length - zle}/${wyniki.length} par dziala · koszt ${wyniki.reduce((s, w) => s + w.koszt, 0).toFixed(4)} USD · zapis ${path.relative(root, PLIK_SPRAWDZENIA).replace(/\\/g, '/')}`); process.exit(zle ? 1 : 0);
  }
  if (args.includes('--rachunek')) { // koszt zadania z podzialem na modele, z checkpointow silnika (takze wczesniejszych przebiegow tego samego zadania)
    const [projekt, zadanie] = args.filter((a) => !a.startsWith('--')); const kat = path.resolve(root, '..', 'runtime', projekt ?? '', 'workflow'); if (!projekt || !zadanie || !existsSync(path.join(kat, `${zadanie}.json`))) { console.error(`modele: brak checkpointu ${zadanie} w ${kat}`); process.exit(2); }
    const wczesniejsze = readdirSync(kat).filter((f) => f.startsWith(`${zadanie}.przebieg-`) && f.endsWith('.json')).sort((x, y) => Number(/przebieg-(\d+)/.exec(x)[1]) - Number(/przebieg-(\d+)/.exec(y)[1])); const razem = [];
    for (const [n, f] of [...wczesniejsze, `${zadanie}.json`].entries()) {
      const cp = JSON.parse(readFileSync(path.join(kat, f), 'utf8')); const suma = {}; const tryb = cp.model_jawny ? `jeden model dla wszystkich rol: ${cp.model_jawny}` : `routing, klasa ryzyka ${(cp.routing?.klasa ?? '-').toUpperCase()}`;
      info(`${zadanie} · przebieg ${n + 1} · ${tryb} · wynik ${cp.wynik}`);
      for (const [stan, s] of Object.entries(cp.stany)) for (const p of [...(s.proby_poprzednie ?? []), ...s.proby]) for (const [model, c] of Object.entries(p.model?.uzyte ?? {})) { suma[model] = (suma[model] ?? 0) + c; console.log(`  ${stan.padEnd(14)} proba ${p.nr}  ${model.padEnd(20)} ${zgodnyModel(p.model.zadany, model) || !pomocniczy(def, model) ? `wysilek ${p.model.effort ?? '-'}` : c <= pomocniczy(def, model).limit_usd ? 'w tle (pomocniczy)' : 'PONAD LIMIT TLA'}`.padEnd(66) + `${c.toFixed(4).padStart(8)} USD`); }
      const r = Object.values(suma).reduce((x, c) => x + c, 0); razem.push(r); console.log('  ' + '-'.repeat(76)); for (const [model, c] of Object.entries(suma).sort((x, y) => y[1] - x[1])) console.log(`  ${model.padEnd(20)}`.padEnd(66) + `${c.toFixed(4).padStart(8)} USD`);
      console.log(`  RAZEM`.padEnd(66) + `${r.toFixed(4).padStart(8)} USD\n`);
    }
    if (razem.length > 1) info(`przebiegi: ${razem.map((r, n) => `${n + 1}: ${r.toFixed(2)} USD`).join(' · ')}`); info('koszty sa szacunkiem liczonym po stronie klienta'); process.exit(0);
  }
  const i = args.indexOf('--pliki'); const pliki = i >= 0 ? String(args[i + 1] ?? '').split(',').filter(Boolean) : []; const tresc = args.filter((a, n) => !a.startsWith('--') && args[n - 1] !== '--pliki').join(' ').trim();
  if (!tresc) { console.error('uzycie: node sdk/modele.mjs "<zadanie>" [--pliki a,b] | --sprawdz | --check'); process.exit(2); }
  const k = klasaRyzyka(def, tresc, pliki); info(`zadanie: ${tresc}`); info(`klasa ryzyka: ${k.klasa.toUpperCase()} · ${k.powod}`); console.log(tabelaTekst(def, k.klasa)); for (const x of def.modele_pomocnicze ?? []) info(`model pomocniczy: ${x.model ?? x} · funkcje w tle Claude Code · limit ${x.limit_usd ?? 0.005} USD na sesje`); info('model zapasowy: brak (zadanie staje, gdy model nie odpowiada)');
}
