// master.mjs - master review (E024, ADR 0024): koncowy audyt glownego agenta na aktualnym diffie, wymaganiach i dowodach.
// 1. Teczka: sklada ja KOD z checkpointu i z drzewa roboczego (wymaganie, kryteria, zasady projektu, diff, wyniki bramek, raporty rol, niezalezne review).
// 2. Jedna sesja glownego agenta, tylko do odczytu, bez delegowania. Model i poziom wysilku z review/master.json (wymagany xhigh).
// 3. Wysilek jest sprawdzany trzy razy: przed startem bez kosztu (para sprawdzona, brak zmiennej, ktora go nadpisze), w czasie sesji (hak Stop/PreToolUse)
//    i po sesji (pomiar inny niz wymagany uniewaznia audyt). Claude Code obniza nieobslugiwany poziom po cichu, wiec sam wpis w konfiguracji niczego nie dowodzi.
// 4. Raport wedlug schematu: kryterium -> miejsce w kodzie -> test. Kod sprawdza, czy wskazany plik, linia i test istnieja i czy test przeszedl.
// 5. Werdykt liczy kod: NIEWAZNY (audyt sie nie liczy), POPRAWKI (jest ustalenie blokujace) albo ZATWIERDZONE. Tylko ZATWIERDZONE konczy zadanie.
// Uzycie:
//   node sdk/master.mjs <zadanie>            uruchom albo powtorz master review zadania, ktore przeszlo wczesniejsze stany (silnik workflow)
//   node sdk/master.mjs <zadanie> --pokaz    ostatni protokol
//   node sdk/master.mjs --check              sprawdzenie konfiguracji bez modelu (doctor)
// Kody wyjscia: 0 ZATWIERDZONE, 4 POPRAWKI / NIEWAZNY / odmowa przed startem, 2 blad.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, renameSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { EFFORT, kontrola, sprawdzone } from './modele.mjs';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PLIK = process.env.ASF_MASTER ? path.resolve(process.env.ASF_MASTER) : path.join(root, 'review', 'master.json');
export const czytajMaster = (plik = PLIK) => JSON.parse(readFileSync(plik, 'utf8'));
export const WERDYKTY = ['ZATWIERDZONE', 'POPRAWKI', 'NIEWAZNY'];
const TYLKO_ODCZYT = ['Read', 'Grep', 'Glob'];
const posix = (p) => String(p ?? '').split(path.sep).join('/').replace(/\\/g, '/');

/** sprawdzenie konfiguracji bez modelu */
export function sprawdzMaster(def) {
  const p = [];
  if (!def.model) p.push('brak modelu');
  if (!EFFORT.includes(def.effort)) p.push(`nieznany poziom wysilku ${def.effort}`);
  if (typeof def.effort_wymagany !== 'boolean') p.push('effort_wymagany musi byc true albo false');
  if (def.fallback || def.fallbackModel) p.push('model zapasowy jest zabroniony');
  if (!(def.budzet_usd > 0)) p.push('budzet_usd musi byc > 0');
  if (!(def.limit_s > 0)) p.push('limit_s musi byc > 0');
  const pisza = (def.narzedzia ?? []).filter((n) => !TYLKO_ODCZYT.includes(n));
  if (!(def.narzedzia ?? []).length) p.push('brak listy narzedzi'); else if (pisza.length) p.push(`audytor ma narzedzia spoza odczytu: ${pisza.join(', ')}`);
  const ids = (def.punkty ?? []).map((x) => x.id);
  if (ids.length < 7) p.push('lista kontrolna: min. 7 punktow');
  if (new Set(ids).size !== ids.length) p.push('lista kontrolna: powtorzony punkt');
  for (const x of def.punkty ?? []) if (!/^[a-z0-9-]+$/.test(x.id ?? '') || !x.grupa || !x.pytanie) p.push(`punkt ${x.id ?? '?'}: zly identyfikator albo brak grupy/pytania`);
  if (!def.prompt) p.push('brak promptu audytora');
  return p;
}

/** odmowy przed startem, bez kosztu: wczesniejsze stany, wersja kodu z dowodow, wymagany wysilek */
export function przedStartemMaster({ def, cp, stanyPrzed, hash, env = process.env, sprawdz = sprawdzone, raportTestow = null }) {
  const p = [];
  // raportTestow = { kat, ile }: bramka testow przeszla, ale jej raportow nie ma juz na dysku (np. po sprzataniu target/) -> audytor nie potwierdzi zadnego testu
  const bt = stanyPrzed.filter((x) => x.typ === 'bramki').flatMap((x) => cp.stany?.[x.id]?.bramki?.bramki ?? []).find((b) => b.id === 'testy' && b.status === 'PASS');
  if (raportTestow && raportTestow.ile === 0 && bt) p.push(`raportow testow nie ma na dysku (${raportTestow.kat}), choc bramka testy przeszla: uruchom bramki ponownie (asf gates)`);
  for (const st of stanyPrzed) { const s = cp.stany?.[st.id]; if (s?.status !== 'zakonczony') p.push(`stan ${st.id} nie jest zakonczony (${s?.status ?? 'brak'})`); }
  const hb = stanyPrzed.filter((x) => x.typ === 'bramki').map((x) => cp.stany?.[x.id]?.bramki?.hash_drzewa).find(Boolean);
  if (hb && hb !== hash) p.push(`kod zmienil sie po bramkach jakosci (${hb} -> ${hash}): dowody dotycza innej wersji`);
  const hr = stanyPrzed.filter((x) => x.typ === 'review-niezalezne').map((x) => cp.stany?.[x.id]?.review?.hash_drzewa).find(Boolean);
  if (hr && hr !== hash) p.push(`kod zmienil sie po niezaleznym review (${hr} -> ${hash})`);
  if (def.effort_wymagany) {
    const z = env.CLAUDE_CODE_EFFORT_LEVEL; // docs (env-vars): ta zmienna wygrywa z flaga --effort i z ustawieniami
    if (z && !['auto', 'unset', def.effort].includes(z)) p.push(`zmienna CLAUDE_CODE_EFFORT_LEVEL=${z} nadpisze wymagany wysilek ${def.effort}`);
    const s = sprawdz({ model: def.model, effort: def.effort }); if (s) p.push(`wymagany wysilek ${def.effort}: ${s}`);
  }
  return p;
}

/** testy z raportow JUnit XML (Surefire albo karma-junit-reporter): "Klasa.metoda" -> PASS | FAIL | POMINIETY */
export function testyZRaportu(kat) {
  const m = new Map(); if (!existsSync(kat)) return m;
  for (const f of readdirSync(kat).filter((x) => x.endsWith('.xml'))) {
    const xml = readFileSync(path.join(kat, f), 'utf8');
    for (const t of xml.matchAll(/<testcase\b([^>]*?)(\/>|>([\s\S]*?)<\/testcase>)/g)) {
      const a = (k) => new RegExp(`\\b${k}="([^"]*)"`).exec(t[1])?.[1] ?? ''; const cialo = t[3] ?? '';
      // 0.30.0 (E030): reporter JUnit Karmy powtarza w nazwie testu nazwe zestawu ("HistoriaComponent kryterium 1: ..."); klucz ma ja raz, jak w Surefire
      const klasa = a('classname').split('.').pop(); let nazwa = a('name').replace(/\(.*$/, '').trim(); if (klasa && nazwa.startsWith(`${klasa} `)) nazwa = nazwa.slice(klasa.length + 1);
      m.set(`${klasa}.${nazwa}`, /<(failure|error)\b/.test(cialo) ? 'FAIL' : /<skipped\b/.test(cialo) ? 'POMINIETY' : 'PASS');
    }
  }
  return m;
}
/**
 * Klucz testu w mapie z raportu (0.30.0, E030). Surefire: "Klasa.metoda", wystarcza normTest. Karma: tytul testu to zdanie ze spacjami, czasem z kropka,
 * a audytor podaje "Zestaw.tytul", "Zestaw tytul" albo sam tytul. Bez tego kazdy audyt w profilu angular konczyl sie werdyktem NIEWAZNY.
 */
export function kluczTestu(testy, t) {
  const n = normTest(t); if (!n || testy.has(n)) return n;
  const s = String(t ?? '').trim().replace(/\(.*$/, '').trim(); const s2 = s.replace('#', '.'); if (testy.has(s2)) return s2;
  for (const k of testy.keys()) { const i = k.indexOf('.'); const klasa = k.slice(0, i), tytul = k.slice(i + 1); if ([tytul, `${klasa} ${tytul}`, `${klasa}.${klasa} ${tytul}`, `${klasa}#${tytul}`].includes(s)) return k; }
  return /\s/.test(s2) ? s2 : n;
}
/** katalog raportow testow profilu i liczba testow, ktore w nim sa (do kontroli przed startem) */
export const raportTestowProjektu = (def, profil, projektDir) => { const kat = def.raporty_testow?.[profil ?? 'java-spring'] ?? 'target/surefire-reports'; return { kat, ile: testyZRaportu(path.join(projektDir, kat)).size }; };
export const normTest = (t) => { const x = String(t ?? '').trim().replace(/\(.*$/, '').replace('#', '.'); const cz = x.split('.').filter(Boolean); return cz.length >= 2 ? cz.slice(-2).join('.') : x; };

const STR = { type: 'string' };
export const schemat = (def) => ({ type: 'object', additionalProperties: false, required: ['kryteria', 'punkty', 'uwagi', 'podsumowanie'], properties: {
  kryteria: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['nr', 'spelnione', 'plik', 'linia', 'test', 'uzasadnienie'], properties: {
    nr: { type: 'integer' }, spelnione: { type: 'string', enum: ['TAK', 'NIE'] }, plik: { type: 'string', description: 'sciezka pliku produkcyjnego wzgledem katalogu projektu' }, linia: { type: 'integer' },
    test: { type: 'string', description: 'Klasa.metoda testu z raportu testow albo pusty tekst, gdy zaden test nie sprawdza tego kryterium' }, uzasadnienie: STR } } },
  punkty: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['id', 'wynik', 'dowod'], properties: { id: { type: 'string', enum: def.punkty.map((x) => x.id) }, wynik: { type: 'string', enum: ['OK', 'NIE', 'ND'] }, dowod: { type: 'string', description: 'OK i NIE: plik:linia albo polecenie -> wynik; ND: dlaczego punkt nie dotyczy zmiany' } } } },
  uwagi: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['punkt', 'plik', 'linia', 'opis', 'blokuje'], properties: { punkt: STR, plik: STR, linia: { type: 'integer' }, opis: STR, blokuje: { type: 'boolean' } } } },
  podsumowanie: STR } });

/**
 * Kod sprawdza raport audytora. `braki` = audyt sie nie liczy (niepelny albo powoluje sie na cos, czego nie ma).
 * `ustalenia` = rzeczy blokujace zatwierdzenie. `wiersze` = macierz kryterium -> kod -> test ze statusem testu z raportu.
 */
export function weryfikuj({ raport, def, kryteria, projektDir, testy }) {
  const braki = [], ustalenia = [], wiersze = []; const R = raport ?? {};
  // 0.26.0 (E026): kazde ustalenie ma tez postac z typem; petla poprawek rozroznia po nim, co moze naprawic developer, a co idzie do czlowieka (kryterium bez testu)
  const ustalenia_typ = []; const ust = (tekst, typ, pola = {}) => { ustalenia.push(tekst); ustalenia_typ.push({ typ, ...pola, tekst }); };
  const miejsce = (plik, linia) => {
    const f = path.join(projektDir, posix(plik).replace(/^\.\//, '')); if (!plik || !existsSync(f) || !statSync(f).isFile()) return `plik ${plik || '(pusty)'} nie istnieje`;
    const n = readFileSync(f, 'utf8').split(/\r?\n/).length; return linia >= 1 && linia <= n ? null : `linia ${linia} poza plikiem ${posix(plik)} (${n} linii)`;
  };
  for (let nr = 1; nr <= kryteria.length; nr++) {
    const k = (R.kryteria ?? []).filter((x) => x.nr === nr);
    if (k.length !== 1) { braki.push(`kryterium ${nr}: ${k.length ? 'powtorzone' : 'brak'} w raporcie`); continue; }
    const x = k[0], test = kluczTestu(testy, x.test), st = test ? testy.get(test) ?? null : null;
    wiersze.push({ nr, tresc: String(kryteria[nr - 1]).replace(/^\s*\d+[.)]\s*/, ''), spelnione: x.spelnione, plik: posix(x.plik), linia: x.linia, test: test || null, test_status: !test ? 'BRAK' : st ?? 'NIE_MA', uzasadnienie: x.uzasadnienie });
    if (x.spelnione === 'TAK') { const z = miejsce(x.plik, x.linia); if (z) braki.push(`kryterium ${nr}: ${z}`); }
    if (test && !st) braki.push(`kryterium ${nr}: testu ${test} nie ma w raporcie testow`);
    if (x.spelnione === 'NIE') ust(`kryterium ${nr} niespelnione: ${x.uzasadnienie}`, 'kryterium-niespelnione', { nr, plik: posix(x.plik) || null, linia: x.linia ?? null });
    if (!test) ust(`kryterium ${nr} bez testu: ${x.uzasadnienie}`, 'kryterium-bez-testu', { nr }); else if (st && st !== 'PASS') ust(`kryterium ${nr} z testem ${st}: test ${test} ma status ${st}`, 'test-nie-przechodzi', { nr, test });
  }
  for (const x of R.kryteria ?? []) if (!(x.nr >= 1 && x.nr <= kryteria.length)) braki.push(`raport ma kryterium ${x.nr}, ktorego nie ma w analizie`);
  for (const pk of def.punkty) {
    const x = (R.punkty ?? []).filter((y) => y.id === pk.id);
    if (x.length !== 1) { braki.push(`punkt ${pk.id}: ${x.length ? 'powtorzony' : 'brak'} w raporcie`); continue; }
    if (String(x[0].dowod ?? '').trim().length < 8) braki.push(`punkt ${pk.id}: ${x[0].wynik} bez ${x[0].wynik === 'ND' ? 'uzasadnienia' : 'dowodu'}`);
    if (x[0].wynik === 'NIE') ust(`punkt ${pk.id}: ${x[0].dowod}`, 'punkt', { punkt: pk.id });
  }
  for (const u of R.uwagi ?? []) {
    if (u.plik) { const z = miejsce(u.plik, u.linia); if (z) braki.push(`uwaga (${u.punkt}): ${z}`); }
    if (u.blokuje) ust(`uwaga (${u.punkt}) ${posix(u.plik)}:${u.linia}: ${u.opis}`, 'uwaga', { punkt: u.punkt, plik: posix(u.plik) || null, linia: u.linia ?? null });
  }
  return { braki, ustalenia, wiersze, ustalenia_typ };
}

/** werdykt liczy kod; kolejnosc: najpierw to, co uniewaznia audyt, potem tresc */
export function werdyktMaster({ def, k, hashPrzed, hashPo, sesjaOk, powodSesji, braki, ustalenia }) {
  const n = (powod) => ({ werdykt: 'NIEWAZNY', powod });
  if (!sesjaOk) return n(`sesja audytu nie oddala raportu (${powodSesji ?? 'brak wyniku'})`);
  if (hashPo !== hashPrzed) return n(`kod zmienil sie w trakcie audytu (${hashPrzed} -> ${hashPo})`);
  const powody = (k?.powody ?? []).filter((x) => def.effort_wymagany || !/^zadany wysilek/.test(x)); // bez wymogu obnizony wysilek jest tylko zapisany w protokole
  if (powody.length) return n(powody.join('; '));
  if (def.effort_wymagany && !k?.effort_sprawdzony) return n(`sesja nie podala poziomu wysilku, a wymagany jest ${def.effort}`);
  if (braki.length) return n(`audyt niepelny albo bez pokrycia: ${braki.slice(0, 4).join('; ')}${braki.length > 4 ? ` (+${braki.length - 4})` : ''}`);
  // powod = liczba i naglowki ustalen ("kryterium 3 bez testu"); pelna tresc jest w protokole
  if (ustalenia.length) { const n = ustalenia.length, d = n % 10, s = n % 100; const ile = n === 1 ? 'ustalenie blokujace' : d >= 2 && d <= 4 && !(s >= 12 && s <= 14) ? 'ustalenia blokujace' : 'ustalen blokujacych'; return { werdykt: 'POPRAWKI', powod: `${n} ${ile}: ${ustalenia.map((u) => u.split(':')[0].trim().slice(0, 60)).join('; ')}` }; }
  return { werdykt: 'ZATWIERDZONE', powod: null };
}

// ---------- teczka ----------
const kryteriaZ = (cp) => Object.values(cp.stany ?? {}).map((s) => s.raport?.kryteria).find((x) => Array.isArray(x) && x.length) ?? [];
export function zlozTeczke({ zadanieId, cp, def, stanyPrzed, hash, sha, diff, pliki, zasady, katTestow }) {
  const kryteria = kryteriaZ(cp); const cz = [];
  cz.push(`# TECZKA MASTER REVIEW: ${zadanieId}`, `Wersja kodu (hash drzewa roboczego): ${hash} · HEAD ${sha.slice(0, 7)} · zmiana niezacommitowana`, '', '## WYMAGANIE', cp.tresc, '', '## KRYTERIA AKCEPTACJI (z analizy)', ...kryteria.map((k, i) => `${i + 1}. ${String(k).replace(/^\s*\d+[.)]\s*/, '')}`), '');
  cz.push('## ZASADY PROJEKTU', ...zasady.map((z) => `### ${z.plik}\n${z.tresc.trim()}`), '', '## ZMIENIONE PLIKI', ...pliki.map((p) => `- ${p}`), '', '## DIFF', '```diff', diff.trimEnd(), '```', '', `## DOWODY (raporty testow na dysku: ${katTestow})`);
  for (const st of stanyPrzed) {
    const s = cp.stany?.[st.id]; if (!s) continue;
    if (st.typ === 'bramki') { cz.push(`### Bramki jakosci (program; wersja kodu ${s.bramki?.hash_drzewa ?? '?'})`, ...(s.bramki?.bramki ?? []).map((b) => `- ${b.id}: ${b.status} · ${(b.dowod ?? []).slice(0, 2).join(' · ')}`)); continue; }
    // E025 (ADR 0025): tabela z walidacji rekordow dowodow: co potwierdza rekord, a co jest tylko ocena roli
    if (st.typ === 'dowody') { const d = s.dowody; cz.push(`### Rejestr dowodow (program; drzewo kodu ${d?.drzewo ?? '?'} · konfiguracja wydania ${d?.konfiguracja?.wersja ?? '?'})`, ...(d?.wiersze ?? []).map((x) => `- ${x.status} · ${x.co} · rekord ${x.rekord}${x.uwaga ? ` · ${x.uwaga}` : ''}`)); if (!d) cz.push('- zadanie rozpoczete przed rejestrem dowodow: tabeli nie ma'); continue; }
    // E026 (ADR 0026): w rundzie poprawek audytor widzi, ktore pozycje mialy test i jaki byl jego wynik przed poprawka i po niej
    if (st.typ === 'dowod-naprawy') { const d = s.dowod_naprawy; cz.push(`### Dowod naprawy (program; runda poprawek ${d?.runda ?? '?'})`, ...((d?.pozycje ?? []).map((x) => `- ${x.id}: ${x.klasa ? `test ${x.klasa} przed poprawka ${x.przed} (rekord ${x.rekord_przed ?? '-'}), po poprawce ${x.po} (rekord ${x.rekord_po ?? '-'})` : 'bez testu: naprawe sprawdzaja bramki i review'}`))); continue; }
    if (st.typ === 'review-niezalezne') { const w = s.review; cz.push(`### Niezalezne review (trzy slepe sesje; wersja kodu ${w?.hash_drzewa ?? '?'})`, `werdykt: ${w?.werdykt ?? '?'}`, ...((w?.uwagi ?? []).map((u) => `- ${u.id} [${u.soczewka}] ${u.plik}:${u.linia} ${u.status}: ${u.tytul}`))); if (!(w?.uwagi ?? []).length) cz.push('- bez uwag'); continue; }
    const r = s.raport ?? {}; const pola = Object.fromEntries(Object.entries(r).filter(([k]) => k !== 'kryteria'));
    cz.push(`### Raport stanu ${st.id} (twierdzenie roli ${st.rola ?? '-'}, nie dowod)`, '```json', JSON.stringify(pola, null, 1), '```');
  }
  cz.push('', '## LISTA KONTROLNA', ...def.punkty.map((p) => `- ${p.id} (${p.grupa}): ${p.pytanie}`));
  return cz.join('\n');
}

// ---------- protokol ----------
const zawin = (t, szer = 84, wciecie = '') => { const w = []; let l = ''; for (const s of String(t ?? '').replace(/\s+/g, ' ').trim().split(' ')) { if (l && (l + ' ' + s).length > szer) { w.push(l); l = s; } else l = l ? `${l} ${s}` : s; } if (l) w.push(l); return w.join(`\n${wciecie}`); };
export function protokolMd(p) {
  const L = [`# Master review: ${p.zadanie}`, '', `- werdykt: **${p.werdykt}**`];
  if (p.powod) L.push(`- powód: ${zawin(p.powod, 78, '  ')}`);
  L.push(`- treść audytu: ${p.tresc ?? 'brak raportu'}`, `- wersja kodu: \`${p.hash_drzewa}\` (HEAD ${p.sha_head.slice(0, 7)}, zmienione pliki: ${p.pliki.length})`,
    `- model: ${p.model.zadany} -> ${p.model.model ?? 'brak'}`, `- wysiłek: wymagany ${p.model.effort_zadany}, zmierzony ${p.model.effort ?? 'brak pomiaru'}`,
    `- sesja: ${p.czas_s} s, ${p.tury ?? '-'} tur, ${p.koszt.toFixed(2)} USD (szacunek po stronie klienta)`, `- narzędzia: ${p.narzedzia.join(', ')} (tylko odczyt), odmowy strażnika: ${p.odmowy}`, '');
  L.push('## Kryteria: wymaganie -> kod -> test', '');
  for (const w of p.kryteria) L.push(`${w.nr}. ${zawin(w.tresc, 80, '   ')}`, `   - spełnione: ${w.spelnione}`, `   - kod: ${w.plik}:${w.linia}`, `   - test: ${w.test ? `${w.test} (${w.test_status})` : 'BRAK'}`, `   - ${zawin(w.uzasadnienie, 78, '     ')}`, '');
  const ile = (x) => p.punkty.filter((y) => y.wynik === x).length;
  L.push(`## Lista kontrolna: ${p.punkty.length} punktów (OK ${ile('OK')}, NIE ${ile('NIE')}, ND ${ile('ND')})`, '');
  for (const g of [...new Set(p.punkty.map((x) => x.grupa))]) { L.push(`### ${g}`, ''); for (const x of p.punkty.filter((y) => y.grupa === g)) L.push(`- [${x.wynik}] ${x.id}`, `  ${zawin(x.dowod, 80, '  ')}`); L.push(''); }
  L.push('## Ustalenia blokujące', '', ...(p.ustalenia.length ? p.ustalenia.map((u, i) => `${i + 1}. ${zawin(u, 80, '   ')}`) : ['brak']), '');
  if (p.braki.length) L.push('## Braki audytu (audyt się nie liczy)', '', ...p.braki.map((u, i) => `${i + 1}. ${zawin(u, 80, '   ')}`), '');
  const inne = (p.uwagi ?? []).filter((u) => !u.blokuje); if (inne.length) L.push('## Uwagi, które nie blokują', '', ...inne.map((u, i) => `${i + 1}. ${zawin(`${u.plik}:${u.linia} ${u.opis}`, 80, '   ')}`), '');
  L.push('## Podsumowanie audytora', '', zawin(p.podsumowanie ?? '-', 84), '');
  return L.join('\n');
}

/** Caly master review: teczka -> sesja glownego agenta -> pomiar wysilku -> weryfikacja raportu -> werdykt -> protokol. */
export async function master({ ctx, cp, def = czytajMaster(), stanyPrzed, zadanieId, tabela, log = (m) => console.error(`master: ${m}`), onInit }) {
  const zle = sprawdzMaster(def); if (zle.length) throw new Error(`review/master.json: ${zle.join('; ')}`);
  const { sesja, dziennik, podsumuj, git } = await import('./sesja.mjs'); const { hashDrzewa, diffZmiany } = await import('./review.mjs');
  const profil = ctx.rejestr?.profile ?? 'java-spring'; const kat = path.join(ctx.runtime, 'master', zadanieId); mkdirSync(kat, { recursive: true });
  const hashPrzed = hashDrzewa(ctx.projektDir); const sha = git(ctx.projektDir, 'rev-parse', 'HEAD').out; const { diff, pliki } = diffZmiany(ctx.projektDir);
  if (!pliki.length) throw new Error('brak zmiany do audytu (git diff pusty)');
  const kryteria = kryteriaZ(cp); if (!kryteria.length) throw new Error('brak kryteriow z analizy w checkpoincie');
  const katTestow = def.raporty_testow?.[profil] ?? 'target/surefire-reports';
  const zasady = ['CLAUDE.md', ...(existsSync(path.join(ctx.projektDir, '.claude', 'rules')) ? readdirSync(path.join(ctx.projektDir, '.claude', 'rules')).filter((f) => f.endsWith('.md')).map((f) => `.claude/rules/${f}`) : [])].filter((f) => existsSync(path.join(ctx.projektDir, f))).map((f) => ({ plik: f, tresc: readFileSync(path.join(ctx.projektDir, f), 'utf8') }));
  const tekst = zlozTeczke({ zadanieId, cp, def, stanyPrzed, hash: hashPrzed, sha, diff, pliki, zasady, katTestow }); writeFileSync(path.join(kat, 'teczka.md'), tekst + '\n');
  log(`teczka: ${tekst.length} znakow · kryteria ${kryteria.length} · zmienione pliki ${pliki.length} · wersja kodu ${hashPrzed}`);
  log(`sesja glownego agenta: model ${def.model} · wymagany wysilek ${def.effort}${def.effort_wymagany ? ' (bez obnizania)' : ''} · tylko odczyt · budzet ${def.budzet_usd} USD`);
  // straznik w procesie: tylko narzedzia odczytu i tylko w katalogu projektu; kazde wywolanie trafia do dziennika audytu
  let odmowy = 0; const baza = path.resolve(ctx.projektDir).toLowerCase();
  const straz = async (inp) => {
    let powod = null; const we = inp.tool_input ?? {};
    if (inp.tool_name !== 'StructuredOutput') {
      if (!def.narzedzia.includes(inp.tool_name)) powod = `narzedzie ${inp.tool_name} poza lista audytora (${def.narzedzia.join(', ')})`;
      else for (const x of [we.file_path, we.path, inp.tool_name === 'Glob' ? we.pattern : null].filter(Boolean)) { const pelna = path.resolve(ctx.projektDir, String(x).replace(/^\/([a-z])\//i, '$1:/').replace(/[*?{].*$/, '')).toLowerCase(); if (pelna !== baza && !pelna.startsWith(baza + path.sep)) powod = `odczyt poza projektem: ${posix(x)}`; }
    }
    dziennik(ctx.runtime, inp.session_id, { hook: 'master-review', zdarzenie: 'PreToolUse', agent_type: 'glowny', narzedzie: inp.tool_name, cel: posix(we.file_path ?? we.path ?? we.pattern ?? '').slice(0, 200), decyzja: powod ? 'deny' : 'allow' });
    if (!powod) return {}; odmowy++;
    return { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: `Master review: ${powod}. Audyt jest tylko do odczytu.` } };
  };
  // srodowisko bez zmiennych fabryki (audytor nie jest sesja projektu); zmienne modelu i wysilku zostaja, bo wlasnie je mierzymy
  const env = { ...process.env }; for (const z of Object.keys(env)) if (/^ASF_|^CLAUDECODE$|^CLAUDE_CODE_ENTRYPOINT$/.test(z)) delete env[z];
  const start = Date.now();
  const out = await sesja(ctx, { prompt: `${tekst}\n\nOddaj raport wedlug schematu: ${kryteria.length} kryteriow, ${def.punkty.length} punktow listy kontrolnej, uwagi i podsumowanie w dwoch zdaniach.`, schema: schemat(def), model: def.model, effort: def.effort, maxTurns: def.maks_tur, limitS: def.limit_s, budzetUsd: def.budzet_usd, onInit, log,
    opcje: { cwd: ctx.projektDir, env, settings: undefined, settingSources: [], mcpServers: {}, addDirs: [], tools: def.narzedzia, allowedTools: def.narzedzia, permissionMode: 'default', canUseTool: undefined, systemPrompt: def.prompt, hooks: { PreToolUse: [{ hooks: [straz] }] } } });
  const czas_s = Math.round((Date.now() - start) / 1000); log(`sesja: ${podsumuj(out.result)}`);
  const k = kontrola(tabela ?? {}, { model: def.model, effort: def.effort }, out.init, out.result, out.wysilki ?? []); const hashPo = hashDrzewa(ctx.projektDir);
  log(`pomiar: model ${k.model ?? 'brak'} · wysilek zmierzony ${k.effort ?? 'brak pomiaru'} (wymagany ${def.effort}) · rachunek ${Object.entries(k.uzyte).map(([m, c]) => `${m} ${c} USD`).join(', ') || '-'}`);
  const raport = out.result?.subtype === 'success' ? out.result.structured_output ?? null : null;
  const w = raport ? weryfikuj({ raport, def, kryteria, projektDir: ctx.projektDir, testy: testyZRaportu(path.join(ctx.projektDir, katTestow)) }) : { braki: [], ustalenia: [], wiersze: [], ustalenia_typ: [] };
  const tresc = !raport ? null : w.braki.length ? 'NIEPELNA' : w.ustalenia.length ? 'POPRAWKI' : 'ZATWIERDZONE';
  const v = werdyktMaster({ def, k, hashPrzed, hashPo, sesjaOk: Boolean(raport), powodSesji: out.blad ?? out.result?.subtype ?? out.przerwane, braki: w.braki, ustalenia: w.ustalenia });
  const punkty = def.punkty.map((pk) => { const x = (raport?.punkty ?? []).find((y) => y.id === pk.id); return { id: pk.id, grupa: pk.grupa, wynik: x?.wynik ?? 'BRAK', dowod: x?.dowod ?? '' }; });
  if (raport) {
    log(`kryteria ${w.wiersze.length}: spelnione ${w.wiersze.filter((x) => x.spelnione === 'TAK').length} · z testem ${w.wiersze.filter((x) => x.test_status === 'PASS').length} · bez testu ${w.wiersze.filter((x) => x.test_status === 'BRAK').length}`);
    log(`lista kontrolna ${punkty.length}: OK ${punkty.filter((x) => x.wynik === 'OK').length} · NIE ${punkty.filter((x) => x.wynik === 'NIE').length} · ND ${punkty.filter((x) => x.wynik === 'ND').length} · ustalenia blokujace ${w.ustalenia.length}`);
    for (const u of w.ustalenia.slice(0, 6)) log(`  ustalenie: ${u.replace(/\s+/g, ' ').slice(0, 96)}`);
    log(`tresc audytu: ${tresc}`);
  }
  const protokol = { zadanie: zadanieId, projekt: ctx.projekt, kiedy: new Date().toISOString(), werdykt: v.werdykt, powod: v.powod, tresc, hash_drzewa: hashPrzed, sha_head: sha, pliki, effort_wymagany: def.effort_wymagany, model: k, sesja: out.sesjaId, koszt: out.result?.total_cost_usd ?? 0, czas_s, tury: out.result?.num_turns ?? null,
    narzedzia: def.narzedzia, narzedzia_uzyte: out.narzedzia.length, odmowy, kryteria: w.wiersze, punkty, uwagi: raport?.uwagi ?? [], ustalenia: w.ustalenia, ustalenia_typ: w.ustalenia_typ, braki: w.braki, podsumowanie: raport?.podsumowanie ?? null };
  // poprzedni protokol zostaje jako protokol.proba-N (kazde uruchomienie audytu ma slad)
  if (existsSync(path.join(kat, 'protokol.json'))) { const n = readdirSync(kat).filter((f) => /^protokol\.proba-\d+\.json$/.test(f)).length + 1; for (const r of ['json', 'md']) if (existsSync(path.join(kat, `protokol.${r}`))) renameSync(path.join(kat, `protokol.${r}`), path.join(kat, `protokol.proba-${n}.${r}`)); }
  writeFileSync(path.join(kat, 'protokol.json'), JSON.stringify(protokol, null, 1) + '\n'); writeFileSync(path.join(kat, 'protokol.md'), protokolMd(protokol));
  log(`WERDYKT (kod): ${v.werdykt}${v.powod ? ' · ' + v.powod.slice(0, 220) : ''}`);
  log(`protokol: ${posix(path.relative(root, path.join(kat, 'protokol.md')))}`);
  return { ...protokol, plik: posix(path.relative(root, path.join(kat, 'protokol.md'))) };
}

// ---------- CLI ----------
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2); const info = (m) => console.log(`master: ${m}`);
  if (args.includes('--check')) {
    let def; try { def = czytajMaster(); } catch (e) { info(`nie da sie wczytac ${PLIK}: ${e.message}`); process.exit(1); }
    const p = sprawdzMaster(def); if (p.length) { for (const x of p) info(x); process.exit(1); }
    info(`model ${def.model} · wysilek ${def.effort}${def.effort_wymagany ? ' wymagany, bez obnizania' : ' (nie jest wymagany)'} · ${def.punkty.length} punktow w ${new Set(def.punkty.map((x) => x.grupa)).size} grupach · narzedzia ${def.narzedzia.join(', ')} · bez modelu zapasowego`); process.exit(0);
  }
  const cel = args.find((a) => !a.startsWith('--'));
  if (!cel) { console.log('uzycie: node sdk/master.mjs <zadanie> [--pokaz] | --check'); process.exit(2); }
  const { czytajRejestr, routuj } = await import('../.claude/hooks/routing.mjs'); const rejestr = czytajRejestr(path.join(root, 'registry', 'projects.yaml'));
  const r = rejestr[cel] ? { ok: true, projekt: cel } : routuj(cel, rejestr, { root }); if (!r.ok) { info(`ODMOWA routingu: ${r.powod}`); process.exit(2); }
  const zadanie = rejestr[cel] ? 'zadanie' : cel; const runtime = path.resolve(root, '..', 'runtime', r.projekt);
  if (args.includes('--pokaz')) { const f = path.join(runtime, 'master', zadanie, 'protokol.md'); if (!existsSync(f)) { info(`brak protokolu ${zadanie}: master review jeszcze sie nie odbyl`); process.exit(2); } console.log(readFileSync(f, 'utf8')); process.exit(0); }
  const plikCp = path.join(runtime, 'workflow', `${zadanie}.json`); if (!existsSync(plikCp)) { info(`brak checkpointu ${zadanie}: master review jest ostatnim stanem zadania, najpierw asf run --workflow`); process.exit(2); }
  const cp = JSON.parse(readFileSync(plikCp, 'utf8')); const wf = JSON.parse(readFileSync(path.join(root, 'workflows', `${cp.workflow ?? 'zadanie'}.json`), 'utf8')); const i = wf.stany.findIndex((s) => s.typ === 'master-review');
  if (i < 0) { info(`workflow ${cp.workflow} nie ma stanu master-review`); process.exit(2); }
  if (cp.wynik === 'GOTOWE') { info(`${zadanie}: zatwierdzone ${cp.master?.kiedy ?? ''} na wersji kodu ${cp.master?.hash_drzewa ?? '?'}; protokol: asf master ${zadanie} --pokaz`); process.exit(0); }
  const wRundzie = cp.petla?.rundy?.at(-1)?.wynik === null; // 0.26.0 (E026): stany poprawki i dowodu naprawy licza sie tylko w otwartej rundzie
  if (cp.wynik === 'ESKALACJA') { info(`ODMOWA: ${zadanie} jest po eskalacji petli poprawek (${cp.powod}); najpierw decyzja czlowieka: asf petla ${zadanie}`); process.exit(4); }
  const przed = wf.stany.slice(0, i).filter((s) => !s.tylko_w_rundzie || wRundzie).filter((s) => cp.stany?.[s.id]?.status !== 'zakonczony');
  if (przed.length) { info(`ODMOWA: ${zadanie} nie doszlo do master review; niezakonczone stany: ${przed.map((s) => `${s.id} (${cp.stany?.[s.id]?.status ?? 'brak'})`).join(', ')}`); process.exit(4); }
  // ponowny audyt = czlowiek swiadomie zeruje licznik prob stanu master; streszczenie JSON silnika (stdout) pomijamy, komunikaty ida na stderr
  const ponowny = (cp.stany?.[wf.stany[i].id]?.proby ?? []).length > 0;
  const w = spawnSync(process.execPath, [path.join(root, 'sdk', 'workflow.mjs'), cel, '--wznow', ...(ponowny ? ['--odblokuj'] : [])], { cwd: root, stdio: ['inherit', 'ignore', 'inherit'] }); process.exit(w.status ?? 2);
}
