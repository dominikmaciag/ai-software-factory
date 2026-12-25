// dod.mjs - definicja ukonczenia (E028, ADR 0028): zadanie jest gotowe wtedy, gdy program odhaczyl cala liste warunkow z pliku,
// a nie wtedy, gdy skonczyla sie lista stanow. Definicja lezy w dod/<workflow>.json: warunki w trzech grupach (kryteria, raporty, blokery),
// kazdy o typie z zamknietej listy obslugiwanej przez kod. Wynik warunku: SPELNIONY | NIESPELNIONY | BRAK_DANYCH (brak danych liczy sie jak
// niespelnienie). Oceny nie przechowujemy jako flagi: liczy ja silnik na koncu zadania i przy kazdym wznowieniu, polecenie asf dod, asf zatwierdz,
// serwer MCP i hook dod-przed-koncem. Bez modelu i bez Agent SDK.
// Uzycie:
//   node sdk/dod.mjs <zadanie> [--json] [--tylko <grupa>]   ocena zadania: jedna linia na warunek, przy brakach "co zrobic"
//   node sdk/dod.mjs --historia [projekt]                   kazde zadanie z wynikiem GOTOWE wobec dzisiejszej definicji
//   node sdk/dod.mjs --check                                spojnosc definicji z workflow i profilami
// Kod wyjscia: 0 definicja spelniona, 1 niespelniona, 2 blad uzycia.
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync, renameSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { walidujZadanie, odciskKodu, katalogDowodow, podsumowanie } from '../guardians/dowody.mjs';
import { czytajRejestr, routuj } from '../.claude/hooks/routing.mjs';
import { plikBlokerow, czytajZdarzenia, stanBlokerow, MIN_POWOD } from '../.claude/hooks/blokery.mjs';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const GRUPY = ['kryteria', 'raporty', 'blokery'];
export const WYNIKI = ['SPELNIONY', 'NIESPELNIONY', 'BRAK_DANYCH'];
export const KOD_NIEUKONCZONE = 6;
const czytajJson = (p) => JSON.parse(readFileSync(p, 'utf8').replace(/^﻿/, ''));
const norm = (t) => String(t ?? '').replace(/\s+/g, ' ').trim();
const TAK = (dowod) => ({ wynik: 'SPELNIONY', dowod });
const NIE = (dowod, napraw = null) => ({ wynik: 'NIESPELNIONY', dowod, ...(napraw ? { napraw } : {}) });
const BRAK = (dowod, napraw = null) => ({ wynik: 'BRAK_DANYCH', dowod, ...(napraw ? { napraw } : {}) });

// ---------- definicja ----------
/** definicja ukonczenia workflow z warunkami dopisanymi przez profil; profil moze tylko dopisac (jak polityka: nie oslabia fabryki, ADR 0014) */
export function czytajDefinicje(nazwa, profil = null, r = root) {
  const plik = path.join(r, 'dod', `${nazwa}.json`);
  if (!existsSync(plik)) throw new Error(`brak definicji ukonczenia dod/${nazwa}.json`);
  const d = czytajJson(plik);
  return { ...d, plik: `dod/${nazwa}.json`, warunki: [...(d.warunki ?? []), ...((profil && d.profile?.[profil]?.dodaj) || []).map((w) => ({ ...w, z_profilu: profil }))] };
}
/** problemy definicji wobec workflow: znane typy i grupy, unikalne identyfikatory, wskazane stany istnieja, profil tylko dopisuje */
export function sprawdzDefinicje(d, workflow) {
  const p = []; const ids = new Set(); const stany = new Set((workflow?.stany ?? []).map((s) => s.id));
  if (!Array.isArray(d?.warunki) || !d.warunki.length) return ['definicja bez warunkow'];
  if (workflow?.nazwa && d.workflow !== workflow.nazwa) p.push(`definicja jest dla workflow ${d.workflow}, a nie ${workflow.nazwa}`);
  const jeden = (w, skad) => {
    if (!w?.id) { p.push(`${skad}: warunek bez id`); return; }
    if (ids.has(w.id)) p.push(`${skad}: warunek ${w.id} powtorzony`); ids.add(w.id);
    if (!GRUPY.includes(w.grupa)) p.push(`${w.id}: nieznana grupa ${w.grupa}`);
    if (!TYPY[w.typ]) p.push(`${w.id}: nieznany typ ${w.typ}`);
    if (norm(w.opis).length < 10) p.push(`${w.id}: brak opisu`);
    if (norm(w.napraw).length < 10) p.push(`${w.id}: brak wskazowki napraw`);
    for (const k of ['stan', 'stan_analizy', 'stan_testow']) if (w[k] && !stany.has(w[k])) p.push(`${w.id}: stan ${w[k]} nie istnieje w workflow`);
  };
  for (const w of d.warunki.filter((x) => !x.z_profilu)) jeden(w, 'fabryka');
  for (const [prof, blok] of Object.entries(d.profile ?? {})) {
    for (const k of Object.keys(blok ?? {})) if (k !== 'dodaj') p.push(`profil ${prof}: dozwolone tylko "dodaj" (profil nie zdejmuje i nie zmienia warunkow fabryki), jest "${k}"`);
    const fabryczne = new Set(d.warunki.filter((x) => !x.z_profilu).map((x) => x.id));
    for (const w of blok?.dodaj ?? []) if (fabryczne.has(w.id)) p.push(`profil ${prof}: warunek ${w.id} nalezy do fabryki, profil nie moze go zmienic`);
  }
  for (const w of d.warunki.filter((x) => x.z_profilu)) jeden(w, `profil ${w.z_profilu}`);
  return p;
}

// ---------- fakty ----------
/**
 * Wszystko, czego potrzebuje ocena, zebrane z plikow. Niczego nie zapisuje i nie uruchamia modelu.
 * cp: checkpoint zadania · projektDir: katalog projektu · runtime: runtime/<projekt> · wersja: wydanie przypiete w projekcie · repo: repozytorium orkiestratora (tagi wydan)
 */
export function zbierzFakty({ cp, projektDir, runtime, profil = 'java-spring', wersja, repo = root }) {
  const def = (() => { try { return czytajJson(path.join(root, 'workflows', `${cp.workflow ?? 'zadanie'}.json`)); } catch { return { stany: [] }; } })();
  const pb = plikBlokerow(runtime, cp.zadanie); const blokery = { jest: existsSync(pb), ...stanBlokerow(czytajZdarzenia(pb)) };
  let walidacja = null; // null = zadanie sprzed rejestru dowodow (E025)
  if (cp.konfiguracja) { try { walidacja = walidujZadanie({ kat: katalogDowodow(runtime, cp.zadanie), cp, projektDir, repo, wersja, profil }); } catch (e) { walidacja = { blad: e?.message ?? String(e) }; } }
  let drzewo = null; try { drzewo = odciskKodu(projektDir).drzewo; } catch { /* katalog bez repozytorium */ }
  let protokol = null; const pp = path.join(runtime, 'master', cp.zadanie, 'protokol.json'); if (existsSync(pp)) { try { protokol = czytajJson(pp); } catch { protokol = { zepsuty: true }; } }
  const zgody = new Set(existsSync(path.join(runtime, 'zgody')) ? readdirSync(path.join(runtime, 'zgody')).filter((f) => /^[0-9a-f-]{36}\.json$/.test(f)).map((f) => f.replace('.json', '')) : []);
  const samokontrola = {}; for (const r of new Set(def.stany.map((s) => s.rola).filter(Boolean))) { try { samokontrola[r] = (czytajJson(path.join(root, 'kontrakty', `${r}.json`)).samokontrola ?? []).map((x) => x.id); } catch { samokontrola[r] = []; } }
  let bramkiProfilu = []; try { bramkiProfilu = (czytajJson(path.join(root, 'guardians', 'bramki.json')).profile?.[profil] ?? []).map((b) => b.id); } catch { /* brak listy */ }
  return { cp, def, profil, blokery, walidacja, drzewo, protokol, zgody, samokontrola, bramkiProfilu };
}

// ---------- typy warunkow (zamknieta lista) ----------
const stanZ = (F, id) => F.cp.stany?.[id] ?? null;
const pierwszy = (F, f) => F.def.stany.find(f)?.id ?? null;
const kryteriaAnalizy = (F, w) => stanZ(F, w.stan_analizy ?? pierwszy(F, (s) => s.schemat === 'analiza'))?.raport?.kryteria ?? null;
function selfReview(F, rola, raport) {
  const sr = Array.isArray(raport?.self_review) ? raport.self_review : []; const zle = [];
  for (const id of F.samokontrola[rola] ?? []) { const x = sr.find((y) => y.punkt === id); if (!x) zle.push(`brak punktu ${id}`); else if (x.wynik !== 'OK') zle.push(`${id} = ${x.wynik}`); else if (norm(x.dowod).length < 4) zle.push(`${id} bez dowodu`); }
  return zle;
}
export const TYPY = {
  /** kazde kryterium z analizy ma wykonany test z rekordem, zadne nie jest oceną z czytania kodu, a macierz master review mowi TAK */
  'kryteria-test'(w, F) {
    const kr = kryteriaAnalizy(F, w); if (!kr?.length) return BRAK('analiza nie podala kryteriow');
    if (!F.walidacja) return BRAK(`${kr.length} kryteriow, a zadanie nie ma rejestru dowodow (wydanie ${F.cp.wersja ?? '?'})`);
    if (F.walidacja.blad) return BRAK(`walidacja dowodow: ${F.walidacja.blad}`);
    const wiersze = F.walidacja.wiersze.filter((x) => /^kryterium \d+ \(/.test(x.co)); const oceny = wiersze.filter((x) => x.status === 'OCENA' || /\(ocena\)/.test(x.co)); const pewne = wiersze.filter((x) => x.status === 'POTWIERDZONE' && !/\(ocena\)/.test(x.co));
    if (oceny.length) return NIE(`${oceny.length} z ${kr.length} kryteriow oceniono z czytania kodu, bez testu: ${oceny.map((x) => x.co.replace(/\D+(\d+).*/, '$1')).join(', ')}`);
    if (pewne.length !== kr.length) return NIE(`test z rekordem ma ${pewne.length} z ${kr.length} kryteriow`);
    const m = F.protokol?.kryteria; if (!Array.isArray(m)) return BRAK(`${pewne.length} z ${kr.length} kryteriow ma test, ale nie ma macierzy master review`);
    const nie = m.filter((x) => x.spelnione !== 'TAK'); if (nie.length || m.length !== kr.length) return NIE(`macierz master review: ${m.length - nie.length} TAK z ${kr.length} kryteriow`);
    return TAK(`${kr.length} z ${kr.length} kryteriow: test wykonany, rekord wazny; ocen z czytania kodu 0; macierz audytu ${m.length} TAK`);
  },
  /** tester policzyl tyle kryteriow, ile podala analiza, i zadnego nie oblal */
  'liczba-kryteriow'(w, F) {
    const kr = kryteriaAnalizy(F, w); const t = stanZ(F, w.stan_testow ?? pierwszy(F, (s) => s.schemat === 'testy'))?.raport;
    if (!kr?.length) return BRAK('analiza nie podala kryteriow'); if (!t) return BRAK('nie ma raportu testera');
    if (t.kryteria_fail > 0) return NIE(`tester: ${t.kryteria_fail} kryteriow FAIL`);
    if (t.kryteria_pass !== kr.length) return NIE(`analiza: ${kr.length} kryteriow, tester potwierdzil ${t.kryteria_pass}`);
    return TAK(`analiza ${kr.length} · tester ${t.kryteria_pass} PASS, ${t.kryteria_fail} FAIL`);
  },
  /** stan z sesja jest zakonczony, a jego raport ma wymagane pola i komplet self-review roli */
  'raport-stanu'(w, F) {
    const s = stanZ(F, w.stan); const st = F.def.stany.find((x) => x.id === w.stan);
    if (!s) return BRAK(`stan ${w.stan} nie wystapil w zadaniu`); if (s.status !== 'zakonczony' || !s.raport) return NIE(`stan ${w.stan}: ${s.status}, raport nieprzyjety`);
    const r = s.raport; const zle = [];
    if (r.status !== 'OK') zle.push(`status ${r.status}`);
    for (const p of w.pola ?? []) if (!Array.isArray(r[p]) && (r[p] === undefined || r[p] === null)) zle.push(`brak pola ${p}`);
    for (const p of w.niepuste ?? []) if (!(Array.isArray(r[p]) ? r[p].length : r[p])) zle.push(`puste pole ${p}`);
    if (w.testy) { if (r.testy?.status !== 'PASS') zle.push(`testy ${r.testy?.status ?? 'brak'}`); else if (F.cp.konfiguracja && !/^D-\d{4}$/.test(r.testy.dowod ?? '')) zle.push('testy bez numeru rekordu'); }
    zle.push(...selfReview(F, st?.rola, r).map((x) => `self-review: ${x}`));
    if (zle.length) return NIE(`raport ${w.stan}: ${zle.join('; ')}`);
    const opis = [...(w.pola ?? []), ...(w.niepuste ?? [])].filter((p) => Array.isArray(r[p])).map((p) => `${p} ${r[p].length}`).join(' · ');
    return TAK(`raport przyjety${opis ? ` · ${opis}` : ''}${w.testy ? ` · testy ${r.testy.tests}/${r.testy.failures}/${r.testy.errors} ${r.testy.dowod ?? ''}`.trimEnd() : ''} · self-review ${(F.samokontrola[st?.rola] ?? []).length} OK`);
  },
  /** sa wszystkie bramki profilu, kazda PASS; bramka pominieta nie liczy sie jak zaliczona (wynik zbiorczy runnera liczy tylko FAIL) */
  bramki(w, F) {
    const s = stanZ(F, w.stan); if (!s) return BRAK(`stan ${w.stan} nie wystapil w zadaniu`); const b = s.bramki?.bramki; if (s.status !== 'zakonczony' || !Array.isArray(b)) return NIE(`stan ${w.stan}: ${s.status}`);
    const brak = F.bramkiProfilu.filter((id) => !b.some((x) => x.id === id)); const zle = b.filter((x) => x.status !== 'PASS');
    if (brak.length) return NIE(`brak bramek profilu ${F.profil}: ${brak.join(', ')}`);
    if (zle.length) return NIE(`${zle.map((x) => `${x.id} ${x.status}`).join(', ')}${zle.some((x) => x.status === 'POMINIETA') ? ' (bramka pominieta nie jest bramka zaliczona)' : ''}`);
    return TAK(`${b.length} z ${F.bramkiProfilu.length || b.length} bramek PASS: ${b.map((x) => x.id).join(', ')}`);
  },
  /** niezalezne review z werdyktem OK; uwaga odrzucona przez czlowieka ma decyzje z powodem */
  review(w, F) {
    const s = stanZ(F, w.stan); if (!s) return BRAK(`stan ${w.stan} nie wystapil w zadaniu`); const r = s.review; if (s.status !== 'zakonczony' || !r) return NIE(`stan ${w.stan}: ${s.status}`);
    if (r.werdykt !== 'OK') return NIE(`werdykt review ${r.werdykt}`);
    const reczne = (r.uwagi ?? []).filter((u) => u.status === 'ODRZUCONA_PRZEZ_CZLOWIEKA'); const bez = reczne.filter((u) => !(F.cp.decyzje ?? []).some((d) => d.co === 'rozstrzygnij' && d.uwaga === u.id && norm(d.powod).length >= MIN_POWOD));
    if (bez.length) return NIE(`uwagi odrzucone przez czlowieka bez zapisanego powodu: ${bez.map((u) => u.id).join(', ')}`);
    return TAK(`werdykt OK · recenzje ${(r.recenzje ?? []).length} · uwagi ${(r.uwagi ?? []).length}${reczne.length ? ` (odrzucone decyzja czlowieka z powodem: ${reczne.length})` : ''}`);
  },
  /** protokol master review: werdykt ZATWIERDZONE dla tej samej wersji co w checkpoincie, wysilek zmierzony i zgodny z wymaganym */
  master(w, F) {
    const s = stanZ(F, w.stan); if (!s) return BRAK(`stan ${w.stan} nie wystapil w zadaniu`); if (s.status !== 'zakonczony' || !s.master) return NIE(`stan ${w.stan}: ${s.status}`);
    const p = F.protokol; if (!p || p.zepsuty) return BRAK('nie ma protokolu master review (master/<zadanie>/protokol.json)');
    if (p.werdykt !== 'ZATWIERDZONE' || s.master.werdykt !== 'ZATWIERDZONE') return NIE(`werdykt master review ${p.werdykt}`);
    if (p.hash_drzewa !== s.master.hash_drzewa) return NIE(`protokol dotyczy wersji ${p.hash_drzewa}, checkpoint ${s.master.hash_drzewa}`);
    if (p.effort_wymagany && !(p.model?.effort_sprawdzony && p.model?.zgodne)) return NIE(`wysilek audytu: zadany ${p.model?.effort_zadany}, zmierzony ${p.model?.effort ?? 'brak'}`);
    return TAK(`ZATWIERDZONE · ${p.model?.model ?? '?'} · wysilek ${p.model?.effort ?? '?'} zmierzony · punkty ${(p.punkty ?? []).length}`);
  },
  /** sprawdzenie dowodow z E025 liczone teraz: rekordy wazne dla kodu w katalogu i konfiguracji przypietego wydania */
  dowody(w, F) {
    if (!F.walidacja) return BRAK(`zadanie nie ma rejestru dowodow (wydanie ${F.cp.wersja ?? '?'})`);
    if (F.walidacja.blad) return BRAK(`walidacja dowodow: ${F.walidacja.blad}`);
    if (F.walidacja.status !== 'WAZNE') return NIE(`${podsumowanie(F.walidacja)} · ${F.walidacja.problemy.slice(0, 2).map((x) => `${x.kod}: ${x.opis}`).join('; ').slice(0, 200)}`);
    return TAK(`${podsumowanie(F.walidacja)} · rekordow ${F.walidacja.rekordow}`);
  },
  /** bramki, review i master review dotycza jednej wersji, a ta wersja lezy teraz na dysku */
  wersja(w, F) {
    const b = Object.values(F.cp.stany ?? {}).find((s) => s.bramki)?.bramki; const d = Object.values(F.cp.stany ?? {}).find((s) => s.dowody)?.dowody; const r = Object.values(F.cp.stany ?? {}).find((s) => s.review)?.review; const m = Object.values(F.cp.stany ?? {}).find((s) => s.master)?.master;
    const hashe = [['bramki', b?.hash_drzewa], ['review', r?.hash_drzewa], ['master review', m?.hash_drzewa]]; const brak = hashe.filter(([, h]) => !h).map(([n]) => n);
    if (brak.length) return BRAK(`brak wersji kodu ze sprawdzenia: ${brak.join(', ')}`);
    if (new Set(hashe.map(([, h]) => h)).size > 1) return NIE(`sprawdzenia dotycza roznych wersji: ${hashe.map(([n, h]) => `${n} ${h}`).join(', ')}`);
    if (!b.drzewo || !d?.drzewo || !F.drzewo) return BRAK('brak drzewa kodu z bramek albo ze sprawdzenia dowodow');
    if (b.drzewo !== d.drzewo) return NIE(`bramki sprawdzily drzewo ${b.drzewo}, dowody ${d.drzewo}`);
    if (b.drzewo !== F.drzewo) return NIE(`sprawdzono drzewo ${b.drzewo}, na dysku lezy ${F.drzewo}`);
    return TAK(`bramki, dowody, review i master review: drzewo ${F.drzewo} · na dysku to samo`);
  },
  /** w rejestrze zadania nie ma sprawy otwartej ani odrzuconej; kazde zalozenie analityka ma swoja sprawe */
  blokery(w, F) {
    const zal = (stanZ(F, w.stan_analizy ?? pierwszy(F, (s) => s.schemat === 'analiza'))?.raport?.zalozenia ?? []).map(norm).filter(Boolean); const B = F.blokery;
    if (B.problemy.length) return NIE(`rejestr blokerow uszkodzony: ${B.problemy.slice(0, 2).join('; ')}`);
    if (!B.jest && zal.length) return BRAK(`${zal.length} zalozen analityka bez decyzji czlowieka (zadanie bez rejestru blokerow)`);
    const bezSprawy = zal.filter((t) => !B.sprawy.some((s) => s.id.startsWith('Z') && s.tresc === t)); if (bezSprawy.length) return NIE(`${bezSprawy.length} z ${zal.length} zalozen analityka nie ma sprawy w rejestrze`);
    const o = B.sprawy.filter((s) => s.stan === 'OTWARTA'), x = B.sprawy.filter((s) => s.stan === 'ODRZUCONA');
    if (x.length) return NIE(`sprawy odrzucone przez czlowieka: ${x.map((s) => s.id).join(', ')}${o.length ? ` · otwarte: ${o.map((s) => s.id).join(', ')}` : ''}`, w.napraw_odrzucone ?? null);
    if (o.length) return NIE(`otwarte sprawy: ${o.length} z ${B.sprawy.length} (${o.map((s) => s.id).join(', ')})`);
    return TAK(B.sprawy.length ? `${B.sprawy.length} spraw, kazda zamknieta decyzja czlowieka z powodem` : 'zadnej sprawy: analityk nie zrobil zalozen, role nie zglosily blokad');
  },
  /** kazda decyzja czlowieka w zadaniu ma zapis: zgoda na implementacje ma plik, odblokowania i rozstrzygniecia maja powod */
  decyzje(w, F) {
    const zle = []; let zgod = 0;
    for (const st of F.def.stany.filter((x) => x.bramka)) { const s = stanZ(F, st.id); if (!s || s.status !== 'zakonczony') continue; if (!s.zgoda?.sesja) zle.push(`stan ${st.id}: brak zapisu zgody czlowieka`); else if (!F.zgody.has(s.zgoda.sesja)) zle.push(`stan ${st.id}: nie ma pliku zgody dla sesji ${String(s.zgoda.sesja).slice(0, 8)}`); else zgod++; }
    const d = F.cp.decyzje ?? []; for (const x of d) if (norm(x.powod).length < MIN_POWOD) zle.push(`decyzja ${x.co}${x.stan ? ` (${x.stan})` : ''} bez powodu`);
    const zam = F.blokery.sprawy.filter((s) => s.decyzja); for (const s of zam) if (norm(s.decyzja.powod).length < MIN_POWOD) zle.push(`sprawa ${s.id}: decyzja bez powodu`);
    if (zle.length) return NIE(zle.slice(0, 3).join('; '));
    return TAK(`zgoda na implementacje: ${zgod} z plikiem · decyzje w checkpoincie: ${d.length} · decyzje w rejestrze spraw: ${zam.length} · kazda z powodem`);
  },
};

// ---------- ocena ----------
/** Ocena calej listy. Czysta funkcja: definicja i fakty przychodza w argumentach. */
export function ocen(dod, F) {
  const warunki = dod.warunki.map((w) => { let o; try { o = TYPY[w.typ] ? TYPY[w.typ](w, F) : BRAK(`nieznany typ ${w.typ}`); } catch (e) { o = BRAK(`blad oceny: ${e?.message ?? e}`); } return { id: w.id, grupa: w.grupa, typ: w.typ, wynik: o.wynik, dowod: o.dowod, ...(o.wynik === 'SPELNIONY' ? {} : { napraw: o.napraw ?? w.napraw }) }; });
  const spelnione = warunki.filter((x) => x.wynik === 'SPELNIONY').length;
  return { definicja: dod.plik ?? null, warunki, spelnione, wszystkie: warunki.length, braki: warunki.filter((x) => x.wynik !== 'SPELNIONY').map((x) => x.id), gotowe: spelnione === warunki.length };
}
/** jedyna droga do slowa GOTOWE: wynik zadania i kod wyjscia silnika z oceny */
export const werdykt = (oc) => (oc.gotowe ? { wynik: 'GOTOWE', kod: 0, powod: null } : { wynik: 'NIEUKONCZONE', kod: KOD_NIEUKONCZONE, powod: `definicja ukonczenia: ${oc.spelnione}/${oc.wszystkie}; braki: ${oc.braki.join(', ')}` });
/** zapis do checkpointu: liczby i braki, bez flagi "gotowe" (ta wynika z oceny liczonej za kazdym razem) */
export const streszczenie = (oc, kiedy = new Date().toISOString()) => ({ kiedy, definicja: oc.definicja, spelnione: oc.spelnione, wszystkie: oc.wszystkie, braki: oc.braki });
/** pelna ocena zadania z plikow */
export function ocenZadanie({ cp, projektDir, runtime, profil = 'java-spring', wersja, repo = root }) {
  const F = zbierzFakty({ cp, projektDir, runtime, profil, wersja, repo }); const dod = czytajDefinicje(cp.definicja_ukonczenia ?? F.def.definicja_ukonczenia ?? cp.workflow ?? 'zadanie', profil);
  return { ocena: ocen(dod, F), fakty: F, dod };
}

// ---------- wydruk ----------
export const liniaStanu = (zadanie, oc) => `DEFINICJA UKONCZENIA ${zadanie}: ${oc.gotowe ? 'SPELNIONA' : 'NIESPELNIONA'} (${oc.spelnione}/${oc.wszystkie})`;
export function linie(oc, zadanie, projekt, { tylko = null } = {}) {
  const L = [`definicja ukonczenia: ${zadanie} · ${projekt} · ${oc.definicja} · ${oc.wszystkie} warunkow`];
  for (const w of oc.warunki.filter((x) => !tylko || x.grupa === tylko)) L.push(`  ${w.grupa.padEnd(9)}${w.wynik.padEnd(14)}${w.id.padEnd(22)}${w.dowod}`.slice(0, 190));
  L.push(`definicja ukonczenia: ${oc.gotowe ? 'SPELNIONA' : 'NIESPELNIONA'} · ${oc.spelnione} z ${oc.wszystkie}${oc.gotowe ? '' : ` · braki: ${oc.braki.join(', ')}`}`);
  if (!oc.gotowe) { L.push('  co zrobic:'); for (const w of oc.warunki.filter((x) => x.wynik !== 'SPELNIONY' && (!tylko || x.grupa === tylko))) L.push(`    ${w.id}: ${String(w.napraw).replace(/<zadanie>/g, zadanie)}`); }
  return L;
}
/** protokol odbioru dla czlowieka (runtime/<projekt>/dod/<zadanie>/ocena.md) */
export function protokolMd(oc, F, { projekt, kiedy = new Date().toISOString() } = {}) {
  const cp = F.cp; const czas = (t) => String(t ?? '').slice(0, 16).replace('T', ' '); const L = [];
  L.push(`# Protokol odbioru: ${cp.zadanie}`, '', `Projekt: ${projekt} · wydanie fabryki ${cp.wersja ?? '?'} · definicja: ${oc.definicja} · ocena z ${czas(kiedy)}`, '', `**Wynik: ${oc.gotowe ? 'GOTOWE' : 'NIEUKONCZONE'} · ${oc.spelnione} z ${oc.wszystkie} warunkow**`, '', `Zadanie: ${norm(cp.tresc)}`, '');
  for (const g of GRUPY) { const w = oc.warunki.filter((x) => x.grupa === g); if (!w.length) continue; L.push(`## ${g[0].toUpperCase()}${g.slice(1)}`, '', '| Warunek | Wynik | Podstawa |', '|---|---|---|'); for (const x of w) L.push(`| ${x.id} | ${x.wynik} | ${String(x.dowod).replace(/\|/g, '/')} |`); L.push(''); }
  L.push('## Decyzje czlowieka', '');
  const zgody = F.def.stany.filter((x) => x.bramka).map((st) => ({ st, s: cp.stany?.[st.id] })).filter((x) => x.s?.zgoda); for (const { st, s } of zgody) L.push(`- zgoda na stan ${st.id}: ${czas(s.zgoda.czas)} (sesja ${String(s.zgoda.sesja).slice(0, 8)})`);
  for (const d of cp.decyzje ?? []) L.push(`- ${d.co}${d.stan ? ` ${d.stan}` : ''}${d.uwaga ? ` ${d.uwaga}` : ''}: ${czas(d.kiedy)} · powod: ${d.powod}`);
  for (const s of F.blokery.sprawy) L.push(`- sprawa ${s.id} (${s.zrodlo}): ${s.tresc}`, `  - ${s.decyzja ? `${s.decyzja.co === 'zamkniety' ? 'zamknieta' : 'odrzucona'} ${czas(s.decyzja.kiedy)} · powod: ${s.decyzja.powod}` : 'OTWARTA: czeka na decyzje'}`);
  if (!zgody.length && !(cp.decyzje ?? []).length && !F.blokery.sprawy.length) L.push('- brak zapisanych decyzji');
  if (!oc.gotowe) { L.push('', '## Co zrobic', ''); for (const x of oc.warunki.filter((y) => y.wynik !== 'SPELNIONY')) L.push(`- ${x.id}: ${String(x.napraw).replace(/<zadanie>/g, cp.zadanie)}`); }
  L.push('', `Oceny nie przechowujemy jako flagi: liczy ja \`node scripts/asf.mjs dod ${cp.zadanie}\` za kazdym razem z plikow.`, '');
  return L.join('\n');
}
/** zapis protokolu oceny; poprzedni zostaje jako ocena.proba-N */
export function zapiszProtokol(runtime, oc, F, { projekt, kiedy = new Date().toISOString() } = {}) {
  const kat = path.join(runtime, 'dod', F.cp.zadanie); mkdirSync(kat, { recursive: true });
  if (existsSync(path.join(kat, 'ocena.json'))) { const n = readdirSync(kat).filter((f) => /^ocena\.proba-\d+\.json$/.test(f)).length + 1; for (const r of ['json', 'md']) if (existsSync(path.join(kat, `ocena.${r}`))) renameSync(path.join(kat, `ocena.${r}`), path.join(kat, `ocena.proba-${n}.${r}`)); }
  writeFileSync(path.join(kat, 'ocena.json'), JSON.stringify({ zadanie: F.cp.zadanie, projekt, kiedy, wynik: oc.gotowe ? 'GOTOWE' : 'NIEUKONCZONE', ...oc, sprawy: F.blokery.sprawy }, null, 1) + '\n');
  writeFileSync(path.join(kat, 'ocena.md'), protokolMd(oc, F, { projekt, kiedy }));
  return path.join(kat, 'ocena.md');
}

// ---------- polecenie ----------
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) cli();
function cli() {
  const args = process.argv.slice(2); const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
  const blad = (m) => { console.error(`dod: ${m}`); process.exit(2); };
  const rejestr = czytajRejestr(path.join(root, 'registry', 'projects.yaml'));
  const runtimeDla = (id) => path.resolve(root, '..', 'runtime', id);
  if (args.includes('--check')) {
    const zle = []; const ok = []; const wf = existsSync(path.join(root, 'workflows')) ? readdirSync(path.join(root, 'workflows')).filter((f) => f.endsWith('.json')) : [];
    const profile = [...new Set(Object.values(rejestr).map((w) => w.profile).filter(Boolean))];
    for (const f of wf) {
      let def; try { def = czytajJson(path.join(root, 'workflows', f)); } catch (e) { zle.push(`${f}: ${e.message}`); continue; }
      if (!def.definicja_ukonczenia) { zle.push(`workflows/${f}: brak pola definicja_ukonczenia`); continue; }
      for (const prof of profile.length ? profile : [null]) { try { const d = czytajDefinicje(def.definicja_ukonczenia, prof); const p = sprawdzDefinicje(d, def); for (const x of p) zle.push(`dod/${def.definicja_ukonczenia}.json${prof ? ` (${prof})` : ''}: ${x}`); if (!p.length && prof === (profile[0] ?? null)) ok.push(`${def.nazwa}: ${d.warunki.length} warunkow (${GRUPY.map((g) => `${g} ${d.warunki.filter((w) => w.grupa === g).length}`).join(' · ')})`); } catch (e) { zle.push(`${f}: ${e.message}`); } }
    }
    for (const x of [...new Set(zle)]) console.log(`dod: ${x}`);
    if (!zle.length) console.log(`dod: definicje ok · ${ok.join(' · ')} · profile ${profile.join(', ')}`);
    process.exit(zle.length ? 1 : 0);
  }
  const wczytaj = (projektId, zadanie) => { const w = rejestr[projektId]; const runtime = runtimeDla(projektId); const plikCp = path.join(runtime, 'workflow', `${zadanie}.json`); if (!existsSync(plikCp)) return null; return { w, runtime, cp: czytajJson(plikCp) }; };
  if (args.includes('--historia')) {
    const jeden = opt('--historia'); const projekty = jeden && !jeden.startsWith('--') ? [jeden] : Object.keys(rejestr); if (jeden && !jeden.startsWith('--') && !rejestr[jeden]) blad(`projekt "${jeden}" nie istnieje w rejestrze`);
    const wiersze = [];
    for (const id of projekty) { const kat = path.join(runtimeDla(id), 'workflow'); if (!existsSync(kat)) continue;
      for (const f of readdirSync(kat).filter((x) => /^[A-Z][A-Z0-9]*-\d+\.json$/.test(x)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))) { const z = wczytaj(id, f.replace('.json', '')); if (!z || z.cp.wynik !== 'GOTOWE' || (z.cp.workflow ?? 'zadanie') !== 'zadanie') continue;
        try { const { ocena } = ocenZadanie({ cp: z.cp, projektDir: path.resolve(root, z.w.path), runtime: z.runtime, profil: z.w.profile, wersja: z.w.orchestrator_version }); wiersze.push({ zadanie: z.cp.zadanie, projekt: id, wersja: z.cp.wersja ?? '?', kiedy: String(z.cp.zakonczono ?? z.cp.zapis ?? '').slice(0, 10), ocena }); } catch (e) { wiersze.push({ zadanie: z.cp.zadanie, projekt: id, wersja: z.cp.wersja ?? '?', kiedy: '', blad: e.message }); } } }
    if (args.includes('--json')) { console.log(JSON.stringify(wiersze, null, 1)); process.exit(0); }
    console.log(`spis: zadania z wynikiem GOTOWE wobec dzisiejszej definicji ukonczenia (dod/zadanie.json)`);
    console.log(`  ${'zadanie'.padEnd(11)}${'projekt'.padEnd(17)}${'wydanie'.padEnd(9)}${'zakonczone'.padEnd(12)}${'warunki'.padEnd(10)}czego brakuje`);
    for (const x of wiersze) console.log(x.blad ? `  ${x.zadanie.padEnd(11)}${x.projekt.padEnd(17)}${x.wersja.padEnd(9)}blad: ${x.blad}` : `  ${x.zadanie.padEnd(11)}${x.projekt.padEnd(17)}${x.wersja.padEnd(9)}${x.kiedy.padEnd(12)}${`${x.ocena.spelnione} z ${x.ocena.wszystkie}`.padEnd(10)}${x.ocena.gotowe ? '-' : `${x.ocena.braki.slice(0, 3).join(', ')}${x.ocena.braki.length > 3 ? ` (+${x.ocena.braki.length - 3})` : ''}`}`);
    const pelne = wiersze.filter((x) => x.ocena?.gotowe).length;
    console.log(`spis: ${wiersze.length} zadan z napisem GOTOWE · definicje ukonczenia spelnia dzis: ${pelne}`);
    process.exit(0);
  }
  const wartosci = new Set(['--tylko', '--historia']); const poz = args.filter((a, i) => !a.startsWith('-') && !wartosci.has(args[i - 1]));
  if (!poz.length) { console.log('uzycie: node sdk/dod.mjs <zadanie> [--json] [--tylko kryteria|raporty|blokery] | --historia [projekt] | --check\n  ocena definicji ukonczenia zadania: jedna linia na warunek (kod wyjscia 0 spelniona, 1 niespelniona)\n  --historia: kazde zadanie z wynikiem GOTOWE wobec dzisiejszej definicji'); process.exit(args.length ? 2 : 0); }
  let projektId = poz[0], zadanie = poz[1] ?? null;
  if (!rejestr[projektId]) { const r = routuj(poz[0], rejestr, { root }); if (!r.ok) blad(`ODMOWA routingu: ${r.powod}`); projektId = r.projekt; zadanie = poz[0]; }
  if (!zadanie) blad('podaj numer zadania');
  const z = wczytaj(projektId, zadanie); if (!z) blad(`brak checkpointu zadania ${zadanie} w projekcie ${projektId}`);
  const tylko = opt('--tylko'); if (tylko && !GRUPY.includes(tylko)) blad(`--tylko: ${GRUPY.join(' | ')}`);
  let wynik; try { wynik = ocenZadanie({ cp: z.cp, projektDir: path.resolve(root, z.w.path), runtime: z.runtime, profil: z.w.profile, wersja: z.w.orchestrator_version }); } catch (e) { blad(e.message); }
  const { ocena } = wynik;
  if (args.includes('--json')) console.log(JSON.stringify({ zadanie, projekt: projektId, wynik_zadania: z.cp.wynik ?? null, ...ocena }, null, 1));
  else { for (const l of linie(ocena, zadanie, projektId, { tylko })) console.log(l); if (z.cp.wynik === 'GOTOWE' && !ocena.gotowe) console.log(`  uwaga: checkpoint ma wynik GOTOWE (wydanie ${z.cp.wersja}); dzisiejszej definicji zadanie nie spelnia. Ponowna ocena w silniku: node scripts/asf.mjs resume ${zadanie}`); }
  process.exit(ocena.gotowe ? 0 : 1);
}
