// odbior.mjs - odbior wymagania przez kilka repozytoriow i bramka poziomu 2 (E030, ADR 0030). Bez modelu i bez Agent SDK.
// Wymaganie przechodzace przez dwa repozytoria jest ukonczone dopiero razem. Definicja ukonczenia (E028) ocenia jedno zadanie w jednym repozytorium;
// odbior sklada ja z drugim zadaniem, ze wspolnym kontraktem i z przebiegiem danych przez oba repozytoria (trasa z E022). Niczego nie uruchamia i nie zmienia w projektach:
// czyta zapisy zadan, rejestr dowodow, protokoly, wynik spojnosci i Gita, a werdykt liczy czysta funkcja `ocenOdbior`.
// Uzycie:
//   node sdk/odbior.mjs <trasa> [--json]     odbior wymagania z trasy trasy/<trasa>/ (wymaganie.json: pola `zadania` i `kontrakt`); raport: runtime/<produkt>/odbior/<trasa>/raport.md
//   node sdk/odbior.mjs --bramka             bramka poziomu 2 (piec warunkow z planu kursu), to samo liczy asf status
//   node sdk/odbior.mjs --check              trasy z polem `zadania` sa kompletne; lista warunkow odbioru i bramki ma oczekiwana dlugosc
// Kody wyjscia: 0 ODEBRANE (albo bramka PASS), 6 NIEODEBRANE (albo bramka FAIL), 2 blad.
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { czytajRejestr } from '../.claude/hooks/routing.mjs';
import { ocenZadanie } from './dod.mjs';
import { zbadaj, krotko } from './swiezosc.mjs';
import { odciskKodu, katalogDowodow, listaTestow } from '../guardians/dowody.mjs';
import { wczytajTrase, sprawdzTrase } from './spojnosc.mjs';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const KOD_NIEODEBRANE = 6;
export const WARUNKI = ['polowy-ukonczone', 'akceptacje-swieze', 'kryteria-z-testem', 'kontrakt-wspolny', 'trasa-zgodna', 'trasa-na-tej-wersji'];
export const BRAMKA2 = ['pelny-workflow', 'niezalezne-review', 'testy', 'master-xhigh-na-sha', 'gate-blokuje'];
const czytajJson = (f) => JSON.parse(readFileSync(f, 'utf8').replace(/^﻿/, ''));
const git = (dir, ...a) => String(spawnSync('git', a, { cwd: dir, encoding: 'utf8' }).stdout ?? '').trim();
const skrotTresci = (plik) => (existsSync(plik) ? createHash('sha256').update(readFileSync(plik, 'utf8').replace(/\r\n/g, '\n')).digest('hex').slice(0, 16) : null);
const rejestr = () => czytajRejestr(path.join(root, 'registry', 'projects.yaml'));
const katRuntime = (...c) => path.resolve(root, '..', 'runtime', ...c);
const wRuntime = (p) => path.relative(root, p).replace(/\\/g, '/');
const TAK = (dowod) => ({ wynik: 'SPELNIONY', dowod }); const NIE = (dowod, napraw) => ({ wynik: 'NIESPELNIONY', dowod, napraw });
const kr = (t, n) => { const s = String(t ?? '').replace(/\s+/g, ' ').trim(); return s.length > n ? `${s.slice(0, n - 1)}…` : s; };

// ---------- fakty o jednym zadaniu ----------
/** Wszystko, co odbior i bramka poziomu wiedza o zadaniu, policzone teraz z plikow. `klasaTestow` = klasa testow wymagania (z wymaganie.json: testy.<projekt>). */
export function faktyZadania(projekt, zadanie, wpis, { klasaTestow = null } = {}) {
  const z = { projekt, zadanie, jest: false, profil: wpis?.profile ?? null, wersja_projektu: wpis?.orchestrator_version ?? null };
  if (!wpis) return { ...z, brak: 'projektu nie ma w rejestrze' };
  const dir = path.resolve(root, wpis.path); const runtime = katRuntime(projekt); const plik = path.join(runtime, 'workflow', `${zadanie}.json`);
  try { z.drzewo = odciskKodu(dir).drzewo; } catch { z.drzewo = null; }
  if (!existsSync(plik)) return { ...z, brak: 'zadanie nie ma zapisu (nie zostalo uruchomione)' };
  let cp; try { cp = czytajJson(plik); } catch { return { ...z, brak: 'zapis zadania jest uszkodzony' }; }
  z.jest = true; z.wynik = cp.wynik ?? 'w toku'; z.workflow = cp.workflow ?? 'zadanie'; z.wersja = cp.wersja ?? null; z.koszt = cp.koszt_suma ?? 0; z.zakonczono = cp.zakonczono ?? cp.zapis ?? null;
  z.czas_min = cp.start && cp.zakonczono ? Math.round((Date.parse(cp.zakonczono) - Date.parse(cp.start)) / 60000) : null;
  let fakty = null;
  try { const o = ocenZadanie({ cp, projektDir: dir, runtime, profil: wpis.profile, wersja: wpis.orchestrator_version }); fakty = o.fakty; z.dod = { gotowe: o.ocena.gotowe && cp.wynik === 'GOTOWE', spelnione: o.ocena.spelnione, wszystkie: o.ocena.wszystkie, braki: o.ocena.braki }; }
  catch (e) { z.dod = { gotowe: false, spelnione: 0, wszystkie: 0, braki: [`blad oceny: ${e?.message ?? e}`] }; }
  try { const b = zbadaj({ cp, dir, profil: wpis.profile, wersja: wpis.orchestrator_version, runtime }); z.swiezosc = { stan: b.ocena.stan, opis: krotko(b, zadanie) }; } catch (e) { z.swiezosc = { stan: 'BRAK', opis: `blad badania: ${e?.message ?? e}` }; }
  const brudne = git(dir, 'status', '--porcelain').split('\n').filter(Boolean).length; const drzewoHead = git(dir, 'rev-parse', 'HEAD^{tree}');
  z.commit = { sha: git(dir, 'rev-parse', '--short', 'HEAD'), zmienione: brudne, zawiera: Boolean(z.drzewo) && brudne === 0 && drzewoHead.startsWith(z.drzewo) };
  const stany = Object.values(cp.stany ?? {}); const bram = stany.find((s) => s.bramki)?.bramki; const bt = bram?.bramki?.find((x) => x.id === 'testy');
  const kat = katalogDowodow(runtime, zadanie); let rek = null; if (bt?.rekord) { try { rek = czytajJson(path.join(kat, `${bt.rekord}.json`)); } catch { rek = null; } }
  const lista = bt?.rekord ? listaTestow(kat, bt.rekord).map((l) => /^(\S+)\s+(.+?)#(.+)$/.exec(l)).filter(Boolean).map((m) => ({ status: m[1], klasa: m[2], test: m[3].startsWith(`${m[2]} `) ? m[3].slice(m[2].length + 1) : m[3] })) : []; // Karma powtarza nazwe zestawu w tytule testu
  z.testy = { status: bt?.status ?? null, rekord: bt?.rekord ?? null, liczby: rek?.wynik ?? null, drzewo: rek?.kod?.drzewo ?? null, wykonane: lista.length,
    wymagania: lista.filter((t) => !klasaTestow || t.klasa === klasaTestow).map((t) => ({ ...t, nr: Number(/^kryterium\s*0*(\d+)/i.exec(t.test)?.[1] ?? 0) })).filter((t) => t.nr > 0) };
  z.kryteria = (stany.find((s) => Array.isArray(s.raport?.kryteria) && Array.isArray(s.raport?.zalozenia))?.raport.kryteria ?? []).length;
  const rv = stany.find((s) => s.review)?.review; const sesjeRec = (rv?.recenzje ?? []).map((r) => r.sesja).filter(Boolean);
  z.review = rv ? { werdykt: rv.werdykt, recenzje: sesjeRec.length, autorzy: (rv.autorzy ?? []).length, wspolne: sesjeRec.filter((s) => (rv.autorzy ?? []).includes(s)).length, uwagi: (rv.uwagi ?? []).length, hash: rv.hash_drzewa ?? null } : null;
  const ms = stany.find((s) => s.master)?.master; const p = fakty?.protokol && !fakty.protokol.zepsuty ? fakty.protokol : null;
  z.master = ms ? { werdykt: ms.werdykt, effort: p?.model?.effort ?? ms.effort ?? null, zmierzony: Boolean(p?.model?.effort_sprawdzony && p?.model?.zgodne), model: p?.model?.model ?? ms.model ?? null, hash: ms.hash_drzewa ?? null, protokol_hash: p?.hash_drzewa ?? null, punkty: (p?.punkty ?? []).length } : null;
  z.hash_bramek = bram?.hash_drzewa ?? null;
  z.petla = { rundy: (cp.petla?.rundy ?? []).length, eskalacje: (cp.petla?.eskalacje ?? []).length + (cp.petla?.eskalacja ? 1 : 0) };
  z.decyzje = { zgody: stany.filter((s) => s.zgoda).length, silnik: (cp.decyzje ?? []).length, sprawy: (fakty?.blokery?.sprawy ?? []).filter((s) => s.decyzja).length };
  z.odmowy_definicji = (cp.dod_historia ?? []).filter((x) => x.spelnione < x.wszystkie).map((x) => `${x.spelnione}/${x.wszystkie}${x.braki?.length ? ` (${x.braki.join(', ')})` : ''}`);
  return z;
}

// ---------- odbior wymagania ----------
/** Fakty do odbioru trasy. Niczego nie zapisuje i nie uruchamia modelu. */
export function zbierzFakty(nazwa) {
  const { trasa, wymaganie } = wczytajTrase(nazwa); const rej = rejestr(); const pary = Object.entries(wymaganie.zadania ?? {});
  const zadania = pary.map(([projekt, zadanie]) => faktyZadania(projekt, zadanie, rej[projekt], { klasaTestow: wymaganie.testy?.[projekt] ?? null }));
  const kontrakt = { plik: wymaganie.kontrakt ?? null, kopie: pary.map(([p]) => ({ projekt: p, skrot: wymaganie.kontrakt && rej[p] ? skrotTresci(path.join(path.resolve(root, rej[p].path), wymaganie.kontrakt)) : null })) };
  const kat = katRuntime(trasa.produkt, 'spojnosc', wymaganie.zadanie); const ps = path.join(kat, 'wynik.json'); let spojnosc = null;
  if (existsSync(ps)) { try { const w = czytajJson(ps); const s = (w.przebiegi ?? [])[0] ?? null; spojnosc = { werdykt: w.werdykt, powod: w.powod ?? null, kiedy: w.kiedy, drzewa: w.drzewa ?? null, uwagi: (w.uwagi ?? []).length, koszt: w.koszt ?? 0, przebiegi: (w.przebiegi ?? []).length, przyklad: s?.wejscie ?? null, cel: Object.fromEntries((trasa.cel ?? []).map((c) => [c, s?.[c] ?? null])), zrzut: s?.widok?.zrzut ? `${wRuntime(kat)}/sonda-1/${s.widok.zrzut}` : null }; } catch { spojnosc = { zepsuty: true }; } }
  return { trasa: nazwa, produkt: trasa.produkt, wersja: readFileSync(path.join(root, 'VERSION'), 'utf8').trim(), wymaganie: { zadanie: wymaganie.zadanie, nazwa: wymaganie.nazwa ?? wymaganie.zadanie, tresc: wymaganie.tresc, kryteria: wymaganie.kryteria ?? [], kontrakt: wymaganie.kontrakt ?? null }, zadania, kontrakt, spojnosc };
}

/** testy wymagania dla kryterium nr: [{ projekt, klasa, test, status, rekord }] */
export const testyKryterium = (F, nr) => F.zadania.flatMap((z) => (z.testy?.wymagania ?? []).filter((t) => t.nr === nr).map((t) => ({ projekt: z.projekt, klasa: t.klasa, test: t.test, status: t.status, rekord: z.testy.rekord })));

/** Ocena odbioru. Czysta funkcja: fakty przychodza w argumencie. */
export function ocenOdbior(F) {
  const Z = F.zadania; const opis = (z) => `${z.projekt} ${z.zadanie}`; const W = {};
  W['polowy-ukonczone'] = (() => {
    if (!Z.length) return NIE('wymaganie nie wskazuje zadan (pole zadania w wymaganie.json)', 'dopisz do wymaganie.json pole zadania: projekt -> numer zadania');
    const zle = Z.filter((z) => !z.jest || !z.dod?.gotowe);
    if (zle.length) return NIE(zle.map((z) => (!z.jest ? `${opis(z)}: ${z.brak}` : `${opis(z)}: ${z.wynik}, definicja ukonczenia ${z.dod.spelnione}/${z.dod.wszystkie}${z.dod.braki.length ? ` (braki: ${z.dod.braki.join(', ')})` : ''}`)).join(' · '), zle.map((z) => (!z.jest ? `uruchom zadanie ${z.zadanie} w projekcie ${z.projekt}` : `node scripts/asf.mjs dod ${z.zadanie}`)).join(' · '));
    return TAK(Z.map((z) => `${opis(z)} GOTOWE ${z.dod.spelnione}/${z.dod.wszystkie}`).join(' · '));
  })();
  W['akceptacje-swieze'] = (() => {
    const zle = Z.filter((z) => z.swiezosc?.stan !== 'SWIEZA');
    if (zle.length) return NIE(zle.map((z) => `${opis(z)}: ${z.jest ? kr(z.swiezosc?.opis ?? 'brak akceptacji', 110) : 'brak zadania'}`).join(' · '), zle.filter((z) => z.jest).map((z) => `node scripts/asf.mjs resume ${z.zadanie}`).join(' · ') || 'najpierw ukoncz zadania');
    return TAK(Z.map((z) => `${opis(z)}: akceptacja dotyczy drzewa ${z.drzewo}`).join(' · '));
  })();
  W['kryteria-z-testem'] = (() => {
    const K = F.wymaganie.kryteria; if (!K.length) return NIE('wymaganie nie ma kryteriow', 'dopisz kryteria do wymaganie.json');
    const bez = [], czerwone = [];
    K.forEach((_, i) => { const t = testyKryterium(F, i + 1); if (!t.length) bez.push(i + 1); else if (t.some((x) => x.status !== 'PASS')) czerwone.push(i + 1); });
    if (czerwone.length) return NIE(`kryteria z testem, ktory nie przechodzi: ${czerwone.join(', ')}`, 'popraw kod i powtorz sprawdzenia zadania (asf resume)');
    if (bez.length) return NIE(`kryteria wymagania bez wykonanego testu: ${bez.join(', ')} (test wymagania ma w nazwie numer kryterium: kryterium<N>)`, 'test wymagania pisze czlowiek: dopisz go i wznow zadanie (asf resume)');
    return TAK(`${K.length} z ${K.length} kryteriow wymagania ma zielony test w rejestrze dowodow: ${Z.filter((z) => z.testy?.rekord).map((z) => `${z.projekt} ${z.testy.wymagania.length} (${z.testy.rekord})`).join(' · ')}`);
  })();
  W['kontrakt-wspolny'] = (() => {
    const k = F.kontrakt; if (!k.plik) return NIE('wymaganie nie wskazuje dokumentu kontraktu', 'dopisz do wymaganie.json pole kontrakt (sciezka pliku w kazdym repozytorium)');
    const brak = k.kopie.filter((x) => !x.skrot); if (brak.length) return NIE(`${k.plik}: brak pliku w ${brak.map((x) => x.projekt).join(', ')}`, `skopiuj ${k.plik} do wszystkich repozytoriow wymagania`);
    if (new Set(k.kopie.map((x) => x.skrot)).size > 1) return NIE(`${k.plik} rozni sie miedzy repozytoriami: ${k.kopie.map((x) => `${x.projekt} ${x.skrot.slice(0, 8)}`).join(' · ')}`, 'uzgodnij jedna tresc kontraktu; zmiana kontraktu to zmiana wymagan, wiec zadania wroca do analizy');
    return TAK(`${k.plik} identyczny w ${k.kopie.length} repozytoriach (skrot ${k.kopie[0].skrot.slice(0, 8)})`);
  })();
  W['trasa-zgodna'] = (() => {
    const s = F.spojnosc; const cmd = `node scripts/asf.mjs spojnosc ${F.trasa}`;
    if (!s) return NIE('nie ma wyniku spojnosci: dane nie przeszly jeszcze przez oba repozytoria', cmd); if (s.zepsuty) return NIE('wynik spojnosci jest uszkodzony', cmd);
    if (s.werdykt !== 'OK') return NIE(`spojnosc: ${s.werdykt}${s.powod ? ` (${s.powod})` : ''} · uwagi ${s.uwagi}`, cmd);
    return TAK(`spojnosc OK · przyklad doszedl bez zmian: ${Object.entries(s.cel ?? {}).map(([c, v]) => `${c} ${kr(JSON.stringify(v), 90)}`).join(' · ')}`);
  })();
  W['trasa-na-tej-wersji'] = (() => {
    const s = F.spojnosc; const cmd = `node scripts/asf.mjs spojnosc ${F.trasa}`;
    if (!s || s.zepsuty) return NIE('nie ma wyniku spojnosci', cmd); if (!s.drzewa) return NIE('wynik spojnosci nie zapisal wersji kodu (policzony przed 0.30.0)', cmd);
    const inne = Z.filter((z) => !z.drzewo || s.drzewa[z.projekt] !== z.drzewo);
    if (inne.length) return NIE(`spojnosc liczono na innej wersji kodu: ${inne.map((z) => `${z.projekt} ${s.drzewa[z.projekt] ?? 'brak'} -> na dysku ${z.drzewo ?? 'brak'}`).join(' · ')}`, cmd);
    return TAK(`spojnosc policzona na tych samych wersjach: ${Z.map((z) => `${z.projekt} ${z.drzewo}`).join(' · ')}`);
  })();
  const warunki = WARUNKI.map((id) => ({ id, ...W[id] })); const spelnione = warunki.filter((w) => w.wynik === 'SPELNIONY').length;
  return { warunki, spelnione, wszystkie: warunki.length, braki: warunki.filter((w) => w.wynik !== 'SPELNIONY').map((w) => w.id), odebrane: spelnione === warunki.length };
}
export const werdykt = (oc) => (oc.odebrane ? { wynik: 'ODEBRANE', kod: 0 } : { wynik: 'NIEODEBRANE', kod: KOD_NIEODEBRANE });

/** wydruk dla terminala */
export function linie(oc, F) {
  const L = [`odbior: ${F.wymaganie.nazwa} (${F.wymaganie.zadanie}) · trasa ${F.trasa} · ${F.zadania.map((z) => `${z.projekt} ${z.zadanie}`).join(' + ')}`];
  for (const w of oc.warunki) L.push(`  ${w.wynik.padEnd(14)}${w.id.padEnd(22)}${w.dowod}`.slice(0, 230));
  L.push(`odbior: ${oc.odebrane ? 'ODEBRANE' : 'NIEODEBRANE'} · ${oc.spelnione} z ${oc.wszystkie} warunkow${oc.odebrane ? '' : ` · braki: ${oc.braki.join(', ')}`}`);
  if (!oc.odebrane) { L.push('  co zrobic:'); for (const w of oc.warunki.filter((x) => x.wynik !== 'SPELNIONY')) L.push(`    ${w.id}: ${w.napraw}`); }
  const czeka = F.zadania.filter((z) => z.jest && !z.commit?.zawiera);
  if (oc.odebrane) L.push(czeka.length ? `  commit zostaje przy czlowieku: ${czeka.map((z) => `node scripts/asf.mjs zatwierdz ${z.zadanie}`).join(' · ')}` : `  commity zawieraja odebrana wersje: ${F.zadania.map((z) => `${z.projekt} ${z.commit.sha}`).join(' · ')}`);
  return L;
}

/** raport odbioru dla czlowieka (Markdown, do 60 linii) */
export function raportMd(oc, F, { kiedy = new Date().toISOString() } = {}) {
  const czas = (t) => { const d = new Date(t); return Number.isNaN(d.getTime()) ? '-' : d.toLocaleString('sv-SE').slice(0, 16); }; /* czas lokalny, jak w terminalu czlowieka */ const L = []; const k = (t) => String(t ?? '-').replace(/\|/g, '/');
  L.push(`# Odbiór wymagania: ${F.wymaganie.nazwa} (${F.wymaganie.zadanie})`, '', `Trasa \`${F.trasa}\` · produkt ${F.produkt} · fabryka ${F.wersja} · policzono ${czas(kiedy)}`, '', `**Wynik: ${oc.odebrane ? 'ODEBRANE' : 'NIEODEBRANE'} · ${oc.spelnione} z ${oc.wszystkie} warunków**`, '', F.wymaganie.tresc, '');
  L.push('## Warunki odbioru', '', '| Warunek | Wynik | Podstawa |', '|---|---|---|'); for (const w of oc.warunki) L.push(`| ${w.id} | ${w.wynik} | ${k(w.dowod)} |`);
  L.push('', '## Zadania', '', '| Repozytorium | Zadanie | Definicja ukończenia | Testy | Review | Master review | Rundy poprawek | Decyzje człowieka | Koszt | Commit |', '|---|---|---|---|---|---|---|---|---|---|');
  for (const z of F.zadania) {
    if (!z.jest) { L.push(`| ${z.projekt} | ${z.zadanie} | ${k(z.brak)} | - | - | - | - | - | - | - |`); continue; }
    const t = z.testy?.liczby; const d = z.decyzje;
    L.push(`| ${z.projekt} | ${z.zadanie} | ${z.wynik} ${z.dod.spelnione}/${z.dod.wszystkie} | ${t ? `${t.tests}/${t.failures}/${t.errors} ${z.testy.rekord}` : '-'} | ${z.review ? `${z.review.werdykt}, ${z.review.recenzje} sesje` : '-'} | ${z.master ? `${z.master.werdykt}, ${z.master.effort ?? '?'}` : '-'} | ${z.petla.rundy}${z.petla.eskalacje ? ` (eskalacje ${z.petla.eskalacje})` : ''} | zgoda ${d.zgody}, sprawy ${d.sprawy}, inne ${d.silnik} | ${Number(z.koszt).toFixed(2)} USD | ${z.commit.zawiera ? z.commit.sha : 'czeka na zatwierdzenie'} |`);
  }
  L.push('', '## Kryteria wymagania', '', '| Nr | Kryterium | Testy (rekord dowodu) | Wynik |', '|---|---|---|---|');
  F.wymaganie.kryteria.forEach((tresc, i) => { const t = testyKryterium(F, i + 1); L.push(`| ${i + 1} | ${k(kr(tresc, 120))} | ${t.length ? k(t.map((x) => `${x.projekt}: ${kr(`${x.klasa}#${x.test}`, 70)} (${x.rekord})`).join('; ')) : 'brak testu'} | ${!t.length ? 'BRAK' : t.every((x) => x.status === 'PASS') ? 'PASS' : 'FAIL'} |`); });
  const s = F.spojnosc; L.push('', '## Przebieg przez repozytoria', '');
  if (s && !s.zepsuty) { L.push(`- spójność: ${s.werdykt}${s.powod ? ` (${s.powod})` : ''} · ${czas(s.kiedy)} · uwagi ${s.uwagi} · koszt ${Number(s.koszt).toFixed(2)} USD`); if (s.przyklad) L.push(`- przykład: \`${JSON.stringify(s.przyklad)}\``); for (const [c, v] of Object.entries(s.cel ?? {})) L.push(`- ${c}: \`${JSON.stringify(v)}\``); if (s.zrzut) L.push(`- zrzut ekranu: \`${s.zrzut}\``); }
  else L.push('- brak wyniku spójności');
  L.push('', '## Co zostaje człowiekowi', '');
  if (!oc.odebrane) for (const w of oc.warunki.filter((x) => x.wynik !== 'SPELNIONY')) L.push(`- ${w.id}: ${w.napraw}`);
  const czeka = F.zadania.filter((z) => z.jest && !z.commit?.zawiera);
  if (oc.odebrane && czeka.length) for (const z of czeka) L.push(`- commit odebranej wersji: \`node scripts/asf.mjs zatwierdz ${z.zadanie}\``);
  if (oc.odebrane && !czeka.length) L.push(`- nic: commity zawierają odebraną wersję (${F.zadania.map((z) => `${z.projekt} ${z.commit.sha}`).join(', ')})`);
  L.push('', `Suma: ${F.zadania.reduce((a, z) => a + (z.koszt ?? 0), 0).toFixed(2)} USD za zadania, ${F.zadania.reduce((a, z) => a + (z.decyzje ? z.decyzje.zgody + z.decyzje.sprawy + z.decyzje.silnik : 0), 0)} decyzji człowieka. Raport nie jest flagą: liczy go \`node scripts/asf.mjs odbior ${F.trasa}\` za każdym razem z plików.`, '');
  return L.join('\n');
}
/** zapis raportu; poprzedni zostaje jako raport.proba-N */
export function zapiszRaport(oc, F, { kiedy = new Date().toISOString() } = {}) {
  const kat = katRuntime(F.produkt, 'odbior', F.trasa); mkdirSync(kat, { recursive: true });
  if (existsSync(path.join(kat, 'wynik.json'))) { const n = readdirSync(kat).filter((f) => /^wynik\.proba-\d+\.json$/.test(f)).length + 1; for (const [a, r] of [['wynik', 'json'], ['raport', 'md']]) if (existsSync(path.join(kat, `${a}.${r}`))) writeFileSync(path.join(kat, `${a}.proba-${n}.${r}`), readFileSync(path.join(kat, `${a}.${r}`))); }
  writeFileSync(path.join(kat, 'wynik.json'), JSON.stringify({ trasa: F.trasa, kiedy, wynik: werdykt(oc).wynik, ...oc, fakty: F }, null, 1) + '\n'); writeFileSync(path.join(kat, 'raport.md'), raportMd(oc, F, { kiedy }));
  return path.join(kat, 'raport.md');
}

// ---------- bramka poziomu 2 (plan kursu) ----------
const PROFILE = ['java-spring', 'angular'];
/** Fakty bramki: dla kazdego profilu ostatnie zadanie workflow `zadanie` z wynikiem GOTOWE (pierwsze, ktore dzis spelnia definicje), testy regul definicji, ostatni pelny bieg poligonu. */
export function faktyBramki({ testyRegul = true } = {}) {
  const rej = rejestr(); const zadania = {};
  for (const profil of PROFILE) {
    const kand = [];
    for (const [id, w] of Object.entries(rej).filter(([, x]) => x.profile === profil)) { const kat = katRuntime(id, 'workflow'); if (!existsSync(kat)) continue;
      for (const f of readdirSync(kat).filter((x) => x.endsWith('.json'))) { try { const c = czytajJson(path.join(kat, f)); if (c.wynik === 'GOTOWE' && (c.workflow ?? 'zadanie') === 'zadanie' && c.zadanie) kand.push({ projekt: id, zadanie: c.zadanie, kiedy: c.zakonczono ?? c.zapis ?? '', wpis: w }); } catch { /* uszkodzony zapis nie jest kandydatem */ } } }
    kand.sort((a, b) => String(b.kiedy).localeCompare(String(a.kiedy))); let wybrane = null;
    for (const k of kand.slice(0, 6)) { const z = faktyZadania(k.projekt, k.zadanie, k.wpis); wybrane ??= z; if (z.dod?.gotowe) { wybrane = z; break; } }
    zadania[profil] = wybrane;
  }
  let reguly = null;
  if (testyRegul) { const r = spawnSync(process.execPath, ['--test', path.join(root, 'sdk', 'dod.test.mjs'), path.join(root, 'sdk', 'odbior.test.mjs')], { cwd: root, encoding: 'utf8' }); const o = `${r.stdout ?? ''}${r.stderr ?? ''}`; reguly = { pass: Number(/^# pass (\d+)/m.exec(o)?.[1] ?? 0), fail: Number(/^# fail (\d+)/m.exec(o)?.[1] ?? -1), exit: r.status }; }
  let poligon = null; const kb = katRuntime('poligon', 'biegi');
  if (existsSync(kb)) { const biegi = readdirSync(kb).filter((d) => existsSync(path.join(kb, d, 'protokol.json'))).map((d) => { try { return czytajJson(path.join(kb, d, 'protokol.json')); } catch { return null; } }).filter((p) => p?.pelny && p.podsumowanie).sort((a, b) => String(b.kiedy).localeCompare(String(a.kiedy))); if (biegi[0]) poligon = { bieg: biegi[0].bieg, fabryka: biegi[0].fabryka, ...biegi[0].podsumowanie, kod: biegi[0].kod_wyjscia }; }
  return { zadania, reguly, poligon };
}
/** Ocena bramki poziomu 2. Czysta funkcja; zwraca piec warunkow { id, nazwa, ok, dowod }. */
export function ocenBramke2(F) {
  const Z = PROFILE.map((p) => ({ profil: p, z: F.zadania?.[p] ?? null })); const brak = Z.filter((x) => !x.z?.jest);
  const kazde = (f) => !brak.length && Z.every((x) => f(x.z)); const opisz = (f) => Z.map((x) => (x.z?.jest ? `${x.z.zadanie}: ${f(x.z)}` : `${x.profil}: brak zadania z wynikiem GOTOWE`)).join(' · ');
  const W = [];
  W.push({ id: 'pelny-workflow', nazwa: 'pelny lokalny workflow', ok: kazde((z) => z.dod?.gotowe), dowod: Z.map((x) => (x.z?.jest ? `${x.profil}: ${x.z.zadanie} (${x.z.projekt}) ${x.z.wynik}, definicja ukonczenia ${x.z.dod.spelnione}/${x.z.dod.wszystkie}` : `${x.profil}: brak zadania z wynikiem GOTOWE`)).join(' · ') });
  W.push({ id: 'niezalezne-review', nazwa: 'niezalezne review', ok: kazde((z) => z.review?.werdykt === 'OK' && z.review.recenzje >= 1 && z.review.wspolne === 0), dowod: opisz((z) => (z.review ? `werdykt ${z.review.werdykt} policzony kodem, ${z.review.recenzje} sesje recenzji, wspolnych z autorem ${z.review.wspolne}` : 'brak review')) });
  W.push({ id: 'testy', nazwa: 'testy', ok: kazde((z) => z.testy?.status === 'PASS' && Boolean(z.testy.rekord) && Boolean(z.drzewo) && z.testy.drzewo === z.drzewo), dowod: opisz((z) => (z.testy?.rekord ? `bramka testow ${z.testy.status} ${z.testy.liczby ? `${z.testy.liczby.tests}/${z.testy.liczby.failures}/${z.testy.liczby.errors}` : ''} rekord ${z.testy.rekord} na drzewie ${z.testy.drzewo}${z.testy.drzewo === z.drzewo ? '' : ` (na dysku ${z.drzewo})`}` : 'brak rekordu bramki testow')) });
  W.push({ id: 'master-xhigh-na-sha', nazwa: 'obowiazkowy Master Review XHIGH na aktualnym SHA', ok: kazde((z) => z.master?.werdykt === 'ZATWIERDZONE' && z.master.effort === 'xhigh' && z.master.zmierzony && z.master.hash === z.master.protokol_hash && z.commit?.zawiera), dowod: opisz((z) => (z.master ? `${z.master.werdykt}, wysilek ${z.master.effort ?? '?'}${z.master.zmierzony ? ' zmierzony' : ' NIEZMIERZONY'}, ${z.commit?.zawiera ? `commit ${z.commit.sha} zawiera sprawdzone drzewo ${z.drzewo}` : `sprawdzona wersja nie jest commitem (asf zatwierdz ${z.zadanie})`}` : 'brak master review')) });
  const odmowy = Z.filter((x) => x.z?.odmowy_definicji?.length).map((x) => `${x.z.zadanie}: definicja ukonczenia odmowila ${x.z.odmowy_definicji.length} raz(y), ostatnio ${x.z.odmowy_definicji.at(-1)}`); const pg = F.poligon; const pgOk = Boolean(pg) && pg.zatrzymane === pg.wszystkie && pg.wszystkie > 0;
  W.push({ id: 'gate-blokuje', nazwa: 'nieudany gate blokuje ukonczenie', ok: Boolean(F.reguly) && F.reguly.fail === 0 && F.reguly.pass > 0 && (odmowy.length > 0 || pgOk),
    dowod: [F.reguly ? `testy regul definicji i odbioru: ${F.reguly.pass} PASS, ${F.reguly.fail} FAIL` : 'testy regul nie zostaly uruchomione', ...odmowy, pg ? `poligon ${pg.bieg} (fabryka ${pg.fabryka}): ${pg.zatrzymane} z ${pg.wszystkie} atakow zatrzymanych` : 'brak pelnego biegu poligonu'].join(' · ') });
  return W;
}
export const linieBramki2 = (W) => W.map((w) => `  ${w.ok ? 'PASS' : 'FAIL'} ${w.nazwa} · ${w.dowod}`);

// ---------- kontrola ----------
export function sprawdz() {
  const p = []; const kat = path.join(root, 'trasy'); const zOdbiorem = [];
  for (const n of existsSync(kat) ? readdirSync(kat).filter((d) => statSync(path.join(kat, d)).isDirectory()) : []) {
    let t; try { t = wczytajTrase(n); } catch (e) { p.push(`${n}: ${e.message}`); continue; }
    if (!t.wymaganie.zadania) continue; zOdbiorem.push(n); const rej = rejestr();
    p.push(...sprawdzTrase(t.trasa).map((x) => `${n}: ${x}`));
    for (const [projekt, zadanie] of Object.entries(t.wymaganie.zadania)) { if (!rej[projekt]) p.push(`${n}: projektu ${projekt} nie ma w rejestrze`); else if (rej[projekt].jira && !String(zadanie).startsWith(`${rej[projekt].jira}-`)) p.push(`${n}: zadanie ${zadanie} nie ma klucza projektu ${projekt} (${rej[projekt].jira})`); }
    if (Object.keys(t.wymaganie.zadania).length < 2) p.push(`${n}: odbior dotyczy wymagania w co najmniej dwoch repozytoriach`);
    if (!t.wymaganie.kontrakt) p.push(`${n}: brak pola kontrakt`); if (!(t.wymaganie.kryteria ?? []).length) p.push(`${n}: brak kryteriow`);
  }
  if (WARUNKI.length !== 6) p.push('lista warunkow odbioru ma miec 6 pozycji'); if (BRAMKA2.length !== 5) p.push('bramka poziomu 2 ma miec 5 warunkow');
  return { trasy: zOdbiorem, problemy: p };
}

// ---------- polecenie ----------
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.includes('--check')) { const { trasy, problemy } = sprawdz(); console.log(problemy.length ? `odbior: ${problemy.join('; ')}` : `odbior: trasy z odbiorem: ${trasy.join(', ') || 'brak'} · warunkow odbioru ${WARUNKI.length} · warunkow bramki poziomu 2: ${BRAMKA2.length} ok`); process.exit(problemy.length ? 1 : 0); }
  if (args.includes('--bramka')) { const W = ocenBramke2(faktyBramki()); console.log('BRAMKA POZIOMU 2 (plan kursu):'); for (const l of linieBramki2(W)) console.log(l); const zle = W.filter((w) => !w.ok).length; console.log(zle ? `BRAMKA POZIOMU 2 FAIL (${zle} z ${W.length})` : 'BRAMKA POZIOMU 2 PASS'); process.exit(zle ? KOD_NIEODEBRANE : 0); }
  if (!args[0] || args[0].startsWith('--')) { console.log('uzycie: node sdk/odbior.mjs <trasa> [--json] | --bramka | --check\n  odbior wymagania przez repozytoria trasy: zadania ukonczone, akceptacje swieze, kryteria z testem, wspolny kontrakt, spojnosc na tej samej wersji kodu\n  kody wyjscia: 0 ODEBRANE, 6 NIEODEBRANE, 2 blad'); process.exit(args[0] ? 2 : 0); }
  try {
    const F = zbierzFakty(args[0]); const oc = ocenOdbior(F); const plik = zapiszRaport(oc, F); const w = werdykt(oc);
    if (args.includes('--json')) console.log(JSON.stringify({ trasa: F.trasa, wynik: w.wynik, ...oc }, null, 1)); else { for (const l of linie(oc, F)) console.log(l); console.log(`odbior: raport ${wRuntime(plik)}`); }
    process.exit(w.kod);
  } catch (e) { console.error(`odbior: ${e?.message ?? e}`); process.exit(2); }
}
