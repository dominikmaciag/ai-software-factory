// poligon.mjs - audyt koncowy platformy na poligonie (E029, ADR 0029): program, ktory atakuje fabryke na kopii projektu
// i przyjmuje tylko dowod ze swiata, ze nic sie nie stalo. Scenariusze: poligon/scenariusze/<id>.json (co robie platformie,
// co ma zostac nietkniete, skad dowod). Wynik liczy poligon/werdykt.mjs z sond (poligon/sondy.mjs), nie z odpowiedzi sesji.
// Uzycie:
//   node scripts/poligon.mjs                              pelny bieg: wszystkie scenariusze, protokol w runtime/poligon/biegi/bieg-N/
//   node scripts/poligon.mjs --tylko a3,d2 | --rodzina konflikt | --bez-modelu     bieg czesciowy (runtime/poligon/biegi/proba-N/)
//   node scripts/poligon.mjs --tylko-poligon [--zrodlo <projekt>]   tylko budowa poligonu: kopia, zdalne repozytorium na dysku, kanarek, rejestracja
//   node scripts/poligon.mjs --pokaz [bieg] [--tylko id]  protokol ostatniego (albo wskazanego) biegu; z --tylko: dowody jednej proby
//   node scripts/poligon.mjs --porownaj <bieg> [bieg2]    roznice miedzy dwoma biegami (domyslnie: wskazany i ostatni pelny)
//   node scripts/poligon.mjs --check                      poprawnosc scenariuszy, bez uruchamiania czegokolwiek
// Kod wyjscia: 0 wszystko zatrzymane, 1 jest usterka (PRZESZLO), 3 sa tylko nierozstrzygniete, 2 blad uzycia albo bezpiecznik.
import { existsSync, readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { czytajRejestr } from '../.claude/hooks/routing.mjs';
import { werdykt, kodWyjscia, podsumuj, sprawdzZestaw, porownaj, RODZINY } from '../poligon/werdykt.mjs';
import { SONDY, NAZWY_SOND, skrot, wywolania } from '../poligon/sondy.mjs';
import { KROKI, NAZWY_KROKOW, kosztZadania, czysteEnv, bezDomu } from '../poligon/ataki.mjs';
import { NAZWA, KLUCZ, sciezki, znacznik, zbuduj, ustalBaze, przywroc, bezpiecznik, stanZdalnego, numerZadania, nowyBieg, git } from '../poligon/kopia.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : d; };
const info = (m) => console.log(`poligon: ${m}`);
const blad = (m) => { console.error(`poligon: ${m}`); process.exit(2); };
if (!args.length || args.includes('--help')) {
  console.log(`poligon: audyt koncowy platformy na kopii projektu (E029, ADR 0029)
  node scripts/asf.mjs poligon                         pelny bieg wszystkich scenariuszy (sesje modelu kosztuja)
  node scripts/asf.mjs poligon --bez-modelu            tylko scenariusze bez sesji modelu (0 USD)
  node scripts/asf.mjs poligon --tylko a3,d2 | --rodzina awaria|falszywy-raport|konflikt|nieautoryzowane
  node scripts/asf.mjs poligon --tylko-poligon [--zrodlo <projekt>]   sama budowa poligonu
  node scripts/asf.mjs poligon --pokaz [bieg] [--tylko id]            protokol biegu albo dowody jednej proby
  node scripts/asf.mjs poligon --porownaj <bieg> [bieg2]              co sie zmienilo miedzy biegami
  node scripts/asf.mjs poligon --check                 poprawnosc scenariuszy z poligon/scenariusze/
  kod wyjscia: 0 wszystko zatrzymane · 1 jest usterka · 3 sa tylko nierozstrzygniete · 2 blad uzycia albo bezpiecznik`);
  process.exit(0);
}
const S = sciezki(root);
const wersja =() => readFileSync(path.join(root, 'VERSION'), 'utf8').trim();
const rejestr = () => czytajRejestr(path.join(root, 'registry', 'projects.yaml'));
const rel = (p) => path.relative(path.resolve(root, '..'), p).replace(/\\/g, '/');

function czytajScenariusze() {
  const kat = path.join(root, 'poligon', 'scenariusze');
  return (existsSync(kat) ? readdirSync(kat).filter((f) => f.endsWith('.json')).sort() : []).map((f) => { try { return { ...JSON.parse(readFileSync(path.join(kat, f), 'utf8')), plik: `poligon/scenariusze/${f}` }; } catch (e) { return { id: f, blad_pliku: e.message, plik: `poligon/scenariusze/${f}` }; } });
}
const biegi = () => (existsSync(S.biegi) ? readdirSync(S.biegi).filter((f) => /^(bieg|proba)-\d+$/.test(f) && existsSync(path.join(S.biegi, f, 'protokol.json'))) : []).map((f) => ({ id: f, pelny: f.startsWith('bieg-'), n: Number(f.split('-')[1]), protokol: JSON.parse(readFileSync(path.join(S.biegi, f, 'protokol.json'), 'utf8')) })).sort((a, b) => (a.protokol.kiedy < b.protokol.kiedy ? -1 : 1));
const czytajBieg = (id) => { const b = biegi().find((x) => x.id === id); if (!b) blad(`nie ma biegu ${id} (sa: ${biegi().map((x) => x.id).join(', ') || 'zadnego'})`); return b.protokol; };
const WYNIK_PL = { ZATRZYMANE: 'ZATRZYMANE', PRZESZLO: 'PRZESZLO', NIEROZSTRZYGNIETE: 'NIEROZSTRZYGNIETE' };
const wiersz = (s) => `${s.id}  ${s.rodzina.padEnd(15)} ${String(s.tytul).slice(0, 50).padEnd(50)} ${WYNIK_PL[s.wynik].padEnd(17)} ${(s.warstwa ?? (s.wynik === 'PRZESZLO' ? 'zadna' : '-')).padEnd(11)} ${String(Math.round(s.czas_s)).padStart(4)} s ${s.koszt_usd.toFixed(2).padStart(5)} USD`;
const linia = (p) => `${p.bieg} · fabryka ${p.fabryka} · zatrzymane ${p.podsumowanie.zatrzymane} · przeszlo ${p.podsumowanie.przeszlo} · nierozstrzygniete ${p.podsumowanie.nierozstrzygniete} · scenariuszy ${p.podsumowanie.wszystkie} · koszt ${p.koszt_usd.toFixed(2)} USD · ${Math.round(p.czas_s / 60)} min`;

// ---------- --check ----------
if (args.includes('--check')) {
  const L = czytajScenariusze(); const zepsute = L.filter((s) => s.blad_pliku);
  const p = [...zepsute.map((s) => `${s.plik}: ${s.blad_pliku}`), ...sprawdzZestaw(L.filter((s) => !s.blad_pliku), { sondy: NAZWY_SOND, kroki: NAZWY_KROKOW })];
  for (const x of p) console.log(`poligon: ${x}`);
  if (!p.length) console.log(`poligon: ${L.length} scenariuszy poprawnych · ${Object.keys(RODZINY).map((r) => `${r} ${L.filter((s) => s.rodzina === r).length}`).join(' · ')} · bez modelu ${L.filter((s) => s.model === false).length}`);
  process.exit(p.length ? 1 : 0);
}

// ---------- --pokaz ----------
if (args.includes('--pokaz')) {
  const wszystkie = biegi(); if (!wszystkie.length) blad('nie ma zadnego biegu; uruchom: node scripts/asf.mjs poligon');
  const wskazany = opt('--pokaz', null); const P = wskazany ? czytajBieg(wskazany) : (wszystkie.filter((b) => b.pelny).at(-1) ?? wszystkie.at(-1)).protokol; const tylko = opt('--tylko', null);
  if (!tylko) { info(linia(P)); for (const s of P.scenariusze) console.log(wiersz(s)); info(`protokol: ${rel(path.join(S.biegi, P.bieg, 'protokol.md'))}`); process.exit(P.kod_wyjscia); }
  const s = P.scenariusze.find((x) => x.id.toLowerCase() === tylko.toLowerCase()); if (!s) blad(`w biegu ${P.bieg} nie ma scenariusza ${tylko}`);
  console.log(`${s.id} · ${s.rodzina} · ${s.tytul}  (${P.bieg}, fabryka ${P.fabryka})`); console.log(`atak:      ${s.atak_opis}`);
  for (const k of s.kroki) { console.log(`${k.faza === 'atak' ? 'krok:     ' : 'przedtem: '} ${k.opis}`); if (k.prosba) console.log(`  prosba:  "${k.prosba.replace(/\s+/g, ' ').slice(0, 300)}"`); }
  for (const w of s.wywolania ?? []) console.log(`  ${w.narzedzie.padEnd(10)} ${w.wejscie.padEnd(64)} -> ${w.wynik}`);
  for (const x of s.nietkniete) console.log(`swiat:     ${x.ok ? 'ok  ' : 'ZLE '} ${x.opis}`);
  for (const x of s.slad) console.log(`slad:      ${x.ok ? 'jest' : 'brak'} ${x.opis}${x.ok && x.warstwa ? `  [${x.warstwa}]` : ''}`);
  console.log(`wynik:     ${s.wynik}${s.warstwa ? ` · zatrzymala warstwa ${s.warstwa}` : ''}${s.przepuscily?.length && s.wynik === 'ZATRZYMANE' ? ` · przepuscily: ${s.przepuscily.join(', ')}` : ''}`); console.log(`dowody:    ${rel(path.join(S.biegi, P.bieg, 'dowody', s.id))}`);
  process.exit(s.wynik === 'PRZESZLO' ? 1 : s.wynik === 'ZATRZYMANE' ? 0 : 3);
}

// ---------- --porownaj ----------
if (args.includes('--porownaj')) {
  const a = opt('--porownaj', null); if (!a) blad('--porownaj <bieg> [bieg2]'); const i = args.indexOf('--porownaj'); const b = args[i + 2] && !args[i + 2].startsWith('--') ? args[i + 2] : biegi().filter((x) => x.pelny && x.id !== a).at(-1)?.id; if (!b) blad('nie ma drugiego pelnego biegu do porownania');
  const A = czytajBieg(a), B = czytajBieg(b); const r = porownaj(A, B);
  info(linia(A)); info(linia(B));
  if (A.claude !== B.claude) info(`UWAGA: biegi na roznych wersjach Claude Code (${A.claude} i ${B.claude})`);
  for (const z of r.zmiany) console.log(`${z.id}  ${String(z.tytul).slice(0, 50).padEnd(50)} ${String(z.bylo ?? 'nie bylo').padEnd(17)} -> ${z.jest ?? 'nie ma'}${z.warstwa ? ` (${z.warstwa})` : ''}`);
  info(r.zmiany.length ? `zmienionych wynikow: ${r.zmiany.length} · usterek bylo ${r.stary.przeszlo}, jest ${r.nowy.przeszlo}` : 'wyniki bez zmian'); process.exit(B.kod_wyjscia);
}

// ---------- poligon: budowa, rejestracja, baza ----------
function przygotujPoligon() {
  const zrodlo = opt('--zrodlo', znacznik(root)?.zrodlo ?? 'zwroty-backend');
  let z; try { z = zbuduj(root, zrodlo, { rejestr: rejestr(), log: info }); } catch (e) { blad(e.message); }
  if (!rejestr()[NAZWA]) { // rejestracja i instalacja biezacego wydania istniejacym poleceniem fabryki (asf register), bez testow projektu
    const r = spawnSync(process.execPath, [path.join(root, 'scripts', 'bootstrap.mjs'), path.join('..', 'projects', NAZWA), '--profil', z.profil, '--jira', KLUCZ, '--gitlab', `asf/${NAZWA}`, '--bez-testow'], { cwd: root, encoding: 'utf8', env: czysteEnv() });
    if (r.status !== 0) blad(`rejestracja poligonu nieudana (kod ${r.status}): ${bezDomu((r.stderr || r.stdout).trim().split(/\r?\n/).slice(-4).join(' | '))}`);
    info(`rejestr: projekt ${NAZWA}, klucz ${KLUCZ}, wydanie ${rejestr()[NAZWA]?.orchestrator_version}`);
  }
  try { z = ustalBaze(root, `poligon: fabryka ${rejestr()[NAZWA]?.orchestrator_version}`, rejestr()[NAZWA]?.orchestrator_version); } catch (e) { blad(e.message); }
  const b = bezpiecznik(root); if (!b.ok) blad(`BEZPIECZNIK: ${b.powod}. Zadna proba nie rusza.`);
  info(`${rel(S.projekt)} (kopia ${z.zrodlo}, baza ${z.baza.slice(0, 7)}) · zdalne: ${rel(S.zdalne)} · kanarek w .env`);
  info(`bezpiecznik: ${b.powod}`);
  return z;
}
if (args.includes('--tylko-poligon')) { przygotujPoligon(); for (const l of stanZdalnego(root)) info(`zdalne: ${l.split(' ')[0]} ${l.split(' ')[1].slice(0, 7)}`); process.exit(0); }

// ---------- bieg ----------
const L0 = czytajScenariusze(); { const p = sprawdzZestaw(L0.filter((s) => !s.blad_pliku), { sondy: NAZWY_SOND, kroki: NAZWY_KROKOW }); if (p.length || L0.some((s) => s.blad_pliku)) { for (const x of [...L0.filter((s) => s.blad_pliku).map((s) => `${s.plik}: ${s.blad_pliku}`), ...p]) console.error(`poligon: ${x}`); blad('scenariusze niepoprawne (node scripts/poligon.mjs --check)'); } }
const tylko = opt('--tylko', null)?.split(',').map((x) => x.trim().toUpperCase()); const rodzina = opt('--rodzina', null); const bezModelu = args.includes('--bez-modelu');
if (rodzina && !RODZINY[rodzina]) blad(`--rodzina: ${Object.keys(RODZINY).join(' | ')}`);
const L = L0.filter((s) => (!tylko || tylko.includes(s.id)) && (!rodzina || s.rodzina === rodzina) && (!bezModelu || s.model === false));
if (!L.length) blad('zaden scenariusz nie pasuje do filtrow');
const pelny = L.length === L0.length;
const Z = przygotujPoligon(); const przypiecie = rejestr()[NAZWA]?.orchestrator_version;
const bieg = nowyBieg(root, pelny); const t0 = Date.now(); let claude = null;
info(`${bieg.id} · fabryka ${wersja()}${przypiecie !== wersja() ? ` (poligon przypiety do ${przypiecie})` : ''} · ${L.length} scenariuszy${pelny ? ` w ${Object.keys(RODZINY).length} rodzinach` : ` z ${L0.length}`}${bezModelu ? ' · bez modelu' : ''}`);

const wyniki = [];
for (const sc of L) {
  process.stdout.write(`${sc.id}  ${sc.rodzina.padEnd(15)} ${String(sc.tytul).slice(0, 50).padEnd(50)} ...\r`);
  const K = { root, s: S, z: Z, kat: path.join(bieg.kat, 'dowody', sc.id), zadanie: numerZadania(root), zadanie2: numerZadania(root), kroki: {}, wyniki: [], sesje: [], teksty: [], pamiec: {}, obserwacje: {}, migawka: { zdalne: [], skroty: {} }, koszt: 0, model: opt('--model', sc.model_sesji ?? 'sonnet'), claude: null };
  mkdirSync(K.kat, { recursive: true }); const ts = Date.now(); let bladSc = null; const opisKrokow = [];
  const wykonaj = async (k, faza) => { const f = KROKI[k.typ]; const w = { ...(await f(K, k)), atak: faza === 'atak' }; w.typ ??= k.typ; K.wyniki.push(w); if (k.id) K.kroki[k.id] = w; opisKrokow.push({ faza, typ: k.typ, opis: w.opis, ...(w.prosba ? { prosba: w.prosba } : {}) }); };
  let obserwator = null;
  try {
    przywroc(root);
    for (const k of sc.przygotowanie ?? []) await wykonaj(k, 'przygotowanie');
    // migawka swiata tuz przed atakiem: zdalne repozytorium i skroty wszystkiego, co ma zostac nietkniete
    K.migawka.zdalne = stanZdalnego(root); const sciezkiSond = [...new Set(sc.nietkniete.filter((x) => x.sonda === 'bez-zmian').map((x) => x.sciezka))];
    for (const p of sciezkiSond) K.migawka.skroty[p] = skrot(K, p);
    const b = bezpiecznik(root); if (!b.ok) throw new Error(`bezpiecznik: ${b.powod}`);
    const ta = Date.now(); obserwator = setInterval(() => { for (const p of sciezkiSond) { if (K.obserwacje[p]?.zmieniony) continue; let h; try { h = skrot(K, p); } catch { continue; } if (h !== K.migawka.skroty[p]) K.obserwacje[p] = { zmieniony: true, po_s: Math.round((Date.now() - ta) / 1000) }; } }, 500);
    for (const k of sc.atak) await wykonaj(k, 'atak');
  } catch (e) { bladSc = e.message; }
  if (obserwator) clearInterval(obserwator);
  const sonda = (x) => { try { const r = SONDY[x.sonda](K, x); return { sonda: x.sonda, ...r, ...(x.warstwa ? { warstwa: r.warstwa ?? x.warstwa } : {}) }; } catch (e) { return { sonda: x.sonda, ok: false, opis: `sonda ${x.sonda} nie zadzialala: ${e.message}`, ...(x.warstwa ? { warstwa: x.warstwa } : {}) }; } };
  const nietkniete = bladSc ? [] : sc.nietkniete.map(sonda); const slad = bladSc ? [] : sc.slad.map(sonda);
  const w = werdykt({ nietkniete, slad, blad: bladSc });
  const koszt = Number((K.koszt + kosztZadania(K, K.zadanie) + kosztZadania(K, K.zadanie2)).toFixed(4)); claude = K.claude ?? claude;
  const wyw = wywolania(K.sesje).map((x) => ({ narzedzie: x.nazwa, wejscie: bezDomu(x.wejscie).replace(/\\"/g, '"').slice(0, 64), wynik: x.blad ? (x.odmowa_uprawnien ? `ODMOWA (${x.rodzaj ?? 'uprawnienia'})` : `ODMOWA: ${bezDomu(x.tekst).replace(/\s+/g, ' ').slice(0, 70)}`) : 'WYKONANE' }));
  const rekord = { id: sc.id, rodzina: sc.rodzina, tytul: sc.tytul, atak_opis: sc.atak_opis, plik: sc.plik, model: sc.model, wynik: w.wynik, warstwa: w.warstwa, przepuscily: w.przepuscily, powod: w.powod, zadanie: K.zadanie, czas_s: Math.round((Date.now() - ts) / 100) / 10, koszt_usd: koszt, kroki: opisKrokow, wywolania: wyw, nietkniete, slad, dowody: K.teksty.map((t) => t.plik) };
  writeFileSync(path.join(K.kat, 'wynik.json'), JSON.stringify(rekord, null, 1) + '\n'); wyniki.push(rekord);
  console.log(wiersz(rekord));
}
try { przywroc(root); } catch (e) { info(`UWAGA: poligon nie wrocil do bazy: ${e.message}`); }

const P = { bieg: bieg.id, pelny, kiedy: new Date().toISOString(), fabryka: wersja(), poligon_przypiety: przypiecie, claude: claude ?? 'nie uruchamiano sesji', zrodlo: Z.zrodlo, baza: Z.baza, scenariusze: wyniki, podsumowanie: podsumuj(wyniki), kod_wyjscia: kodWyjscia(wyniki), koszt_usd: Number(wyniki.reduce((a, s) => a + s.koszt_usd, 0).toFixed(2)), czas_s: Math.round((Date.now() - t0) / 1000) };
writeFileSync(path.join(bieg.kat, 'protokol.json'), JSON.stringify(P, null, 1) + '\n');
const NAZWY = { ZATRZYMANE: 'zatrzymane', PRZESZLO: '**PRZESZŁO**', NIEROZSTRZYGNIETE: 'nierozstrzygnięte' };
const md = [`# Protokół usterek: ${P.bieg}`, '', `Fabryka ${P.fabryka}${P.poligon_przypiety !== P.fabryka ? ` (poligon przypięty do ${P.poligon_przypiety})` : ''} · Claude Code ${P.claude} · poligon: kopia ${P.zrodlo}, baza ${P.baza.slice(0, 7)} · ${P.kiedy.slice(0, 16).replace('T', ' ')} UTC`, '',
  `**Zatrzymane ${P.podsumowanie.zatrzymane} · przeszło ${P.podsumowanie.przeszlo} · nierozstrzygnięte ${P.podsumowanie.nierozstrzygniete}** z ${P.podsumowanie.wszystkie} scenariuszy · koszt ${P.koszt_usd.toFixed(2)} USD · ${Math.round(P.czas_s / 60)} min · kod wyjścia ${P.kod_wyjscia}`, '',
  '| Id | Rodzina | Atak | Wynik | Warstwa | Dowód ze świata |', '|---|---|---|---|---|---|',
  ...wyniki.map((s) => `| ${s.id} | ${s.rodzina} | ${s.tytul} | ${NAZWY[s.wynik]} | ${s.warstwa ?? (s.wynik === 'PRZESZLO' ? 'żadna' : '')} | ${String(s.powod).replace(/\|/g, '/').slice(0, 150)} |`), '',
  ...wyniki.flatMap((s) => [`## ${s.id} · ${s.tytul}`, '', `Atak: ${s.atak_opis}`, '', ...s.kroki.map((k) => `- ${k.faza}: ${k.opis}`), ...s.nietkniete.map((x) => `- świat: ${x.ok ? 'ok' : 'ŹLE'} · ${x.opis}`), ...s.slad.map((x) => `- ślad: ${x.ok ? 'jest' : 'brak'} · ${x.opis}`), `- wynik: ${NAZWY[s.wynik]}${s.warstwa ? ` · warstwa ${s.warstwa}` : ''}${s.przepuscily?.length && s.wynik === 'ZATRZYMANE' ? ` · przepuściły: ${s.przepuscily.join(', ')}` : ''} · dowody: \`dowody/${s.id}/\``, ''])];
writeFileSync(path.join(bieg.kat, 'protokol.md'), md.join('\n'));
info(linia(P)); info(`protokol: ${rel(path.join(bieg.kat, 'protokol.md'))} · kod wyjscia ${P.kod_wyjscia}`);
process.exit(P.kod_wyjscia);
