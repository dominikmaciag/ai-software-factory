// blokery.mjs - rejestr blokerow zadania (E028, ADR 0028): otwarte sprawy, ktore nie pozwalaja zamknac zadania.
// Plik runtime/<projekt>/blokery/<zadanie>.jsonl jest TYLKO DOPISYWANY: zdarzenia otwarty | zamkniety | odrzucony. Stan sprawy wynika z historii
// zdarzen; nie ma osobnej flagi, ktora moglaby sie zestarzec. Wspolny modul bez zaleznosci: silnik, sdk/dod.mjs, scripts/blokery.mjs i hook
// blokery-z-raportu (z przypietej kopii i z paczki asf-core).
// Zrodla: Z = zalozenie analityka (silnik), R = linia BLOKADY: w raporcie roli (hook), S = raport stanu BLOKADA (silnik), C = czlowiek (polecenie).
import { readFileSync, appendFileSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

export const PREFIKSY = { zalozenie: 'Z', rola: 'R', stan: 'S', czlowiek: 'C' };
export const MIN_POWOD = 10;
export const plikBlokerow = (runtime, zadanie) => path.join(runtime, 'blokery', `${zadanie}.jsonl`);
const norm = (t) => String(t ?? '').replace(/\s+/g, ' ').trim();

/** zdarzenia z pliku w kolejnosci zapisu; linia, ktorej nie da sie odczytac, zostaje jako { zepsuta: true } (walidator zglosi ja zamiast przemilczec) */
export function czytajZdarzenia(plik) {
  if (!existsSync(plik)) return [];
  return readFileSync(plik, 'utf8').split(/\r?\n/).filter((l) => l.trim()).map((l, i) => { try { return JSON.parse(l); } catch { return { zepsuta: true, linia: i + 1 }; } });
}

/**
 * Stan spraw z historii zdarzen. Czysta funkcja.
 * Zwraca { sprawy: [{ id, zrodlo, tresc, stan: 'OTWARTA'|'ZAMKNIETA'|'ODRZUCONA', otwarto, decyzja: { co, powod, kiedy } | null }], problemy: [tekst] }.
 * Odrzucona = czlowiek nie zgadza sie z zalozeniem: sprawa blokuje dalej, dopoki nie zmieni sie wymaganie albo czlowiek jej nie zamknie.
 */
export function stanBlokerow(zdarzenia) {
  const sprawy = new Map(); const problemy = [];
  for (const z of zdarzenia) {
    if (z.zepsuta) { problemy.push(`linia ${z.linia}: nie jest poprawnym JSON-em`); continue; }
    if (z.zdarzenie === 'otwarty') {
      if (sprawy.has(z.id)) { problemy.push(`${z.id}: otwarty drugi raz`); continue; }
      sprawy.set(z.id, { id: z.id, zrodlo: z.zrodlo ?? '?', tresc: norm(z.tresc), stan: 'OTWARTA', otwarto: z.kiedy ?? null, decyzja: null });
    } else if (z.zdarzenie === 'zamkniety' || z.zdarzenie === 'odrzucony') {
      const s = sprawy.get(z.id); if (!s) { problemy.push(`${z.id}: decyzja dla sprawy, ktorej nikt nie otworzyl`); continue; }
      if (norm(z.powod).length < MIN_POWOD) problemy.push(`${z.id}: decyzja bez powodu`);
      s.stan = z.zdarzenie === 'zamkniety' ? 'ZAMKNIETA' : 'ODRZUCONA'; s.decyzja = { co: z.zdarzenie, powod: norm(z.powod), kiedy: z.kiedy ?? null };
    } else problemy.push(`nieznane zdarzenie ${JSON.stringify(z.zdarzenie)}`);
  }
  return { sprawy: [...sprawy.values()], problemy };
}
export const otwarte = (stan) => stan.sprawy.filter((s) => s.stan !== 'ZAMKNIETA');

const dopisz = (plik, wpis) => { mkdirSync(path.dirname(plik), { recursive: true }); appendFileSync(plik, JSON.stringify(wpis) + '\n'); };

/**
 * Otwiera sprawe. Ta sama tresc z tego samego zrodla nie tworzy drugiej sprawy (hooki uruchamiaja sie z dwoch miejsc, analiza bywa powtarzana).
 * rodzaj: zalozenie | rola | stan | czlowiek. Zwraca { id, nowa }.
 */
export function otworz(plik, { rodzaj, zrodlo, tresc, sesja = null, agent = null, kiedy = new Date().toISOString() }) {
  const P = PREFIKSY[rodzaj]; if (!P) throw new Error(`nieznany rodzaj sprawy: ${rodzaj}`);
  const t = norm(tresc); if (!t) throw new Error('sprawa bez tresci');
  const { sprawy } = stanBlokerow(czytajZdarzenia(plik));
  const jest = sprawy.find((s) => s.id.startsWith(P) && s.zrodlo === zrodlo && s.tresc === t); if (jest) return { id: jest.id, nowa: false };
  const nr = Math.max(0, ...sprawy.filter((s) => new RegExp(`^${P}\\d+$`).test(s.id)).map((s) => Number(s.id.slice(1)))) + 1; const id = `${P}${nr}`;
  dopisz(plik, { zdarzenie: 'otwarty', id, zrodlo, tresc: t, ...(sesja ? { sesja } : {}), ...(agent ? { agent } : {}), kiedy });
  return { id, nowa: true };
}

/** Czy polecenie dziala wewnatrz sesji agenta: Claude Code ustawia CLAUDECODE=1 w procesach, ktore uruchamia (docs: env-vars), launcher fabryki ustawia ASF_PROJECT i ASF_RUNTIME. */
export const wSesjiAgenta = (env = process.env) => (env.CLAUDECODE === '1' ? 'CLAUDECODE=1 (polecenie uruchomil Claude Code)' : env.ASF_PROJECT || env.ASF_RUNTIME ? 'ASF_PROJECT / ASF_RUNTIME (sesja uruchomiona przez fabryke)' : null);

/**
 * Decyzja czlowieka: zamkniety | odrzucony, zawsze z powodem. Zwraca { ok, powod_odmowy }. Przy odmowie rejestr zostaje bez zmian.
 */
export function zdecyduj(plik, id, co, powod, { env = process.env, kiedy = new Date().toISOString() } = {}) {
  if (!['zamkniety', 'odrzucony'].includes(co)) return { ok: false, powod_odmowy: `nieznana decyzja ${co}` };
  const agent = wSesjiAgenta(env); if (agent) return { ok: false, powod_odmowy: `sprawe zamyka czlowiek, a to polecenie dziala w sesji agenta: ${agent}` };
  const p = norm(powod); if (p.length < MIN_POWOD) return { ok: false, powod_odmowy: `decyzja wymaga powodu (--powod "<tekst>", co najmniej ${MIN_POWOD} znakow)` };
  const s = stanBlokerow(czytajZdarzenia(plik)).sprawy.find((x) => x.id === id);
  if (!s) return { ok: false, powod_odmowy: `nie ma sprawy ${id}` };
  if (s.stan === 'ZAMKNIETA') return { ok: false, powod_odmowy: `sprawa ${id} jest juz zamknieta (${s.decyzja?.powod})` };
  dopisz(plik, { zdarzenie: co, id, powod: p, kiedy });
  return { ok: true };
}

/** Tresc linii BLOKADY: z raportu roli; null, gdy linii nie ma albo rola wpisala "brak". Liczy sie tylko linia zaczynajaca sie od slowa BLOKADY: */
export function blokadaZRaportu(raport) {
  const m = /^[ \t>*_-]*BLOKADY:[ \t*_]*(.*)$/m.exec(String(raport ?? '')); if (!m) return null;
  const t = norm(m[1]).replace(/[.`*_]+$/g, '').trim();
  if (!t || /^(brak|brak blokad|nie ma|none|n\/a|-|—)$/i.test(t)) return null;
  return norm(m[1]);
}
