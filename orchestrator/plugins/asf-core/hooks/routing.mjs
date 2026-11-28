// routing.mjs - wspolny modul rejestru i routingu (E012, ADR 0011). Uzywaja go: scripts/route.mjs, scripts/launch.mjs (--zadanie),
// serwer MCP (narzedzie znajdz_projekt) i hook straznik-zadania. Lezy w .claude/hooks/, bo pack.mjs pakuje ten katalog do pluginu asf-core.
// Zasada: routing jest deterministyczny i odmawia zamiast zgadywac. Jeden kandydat = odpowiedz; zero albo wiecej = odmowa z powodem.
// Identyfikatory Jira i GitLab to na razie napisy w rejestrze (bez polaczenia z tymi systemami).
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

/** minimalny parser registry/projects.yaml: projects.<id>.<klucz>: <wartosc> */
export function czytajRejestr(plik) {
  const projects = {};
  if (!plik || !existsSync(plik)) return projects;
  let biezacy = null;
  for (const linia of readFileSync(plik, 'utf8').split(/\r?\n/)) {
    if (!linia.trim() || linia.trim().startsWith('#')) continue;
    const m2 = /^  ([\w-]+):\s*$/.exec(linia);
    const m4 = /^    ([\w_]+):\s*'?([^'#]+?)'?\s*(#.*)?$/.exec(linia);
    if (m2) { biezacy = m2[1]; projects[biezacy] = {}; }
    else if (m4 && biezacy) projects[biezacy][m4[1]] = m4[2].trim();
  }
  return projects;
}

export const RE_JIRA = /^([A-Z][A-Z0-9]{1,9})-(\d{1,7})$/;
const RE_JIRA_W_TEKSCIE = /(?<![A-Za-z0-9-])([A-Z][A-Z0-9]{1,9})-(\d{1,7})(?![A-Za-z0-9-])/g;
const norm = (p) => path.resolve(p).replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();

/** sciezka GitLab z adresu MR/issue, skrotu (grupa/repo!5, grupa/repo#12) albo samej sciezki grupa/repo */
export function sciezkaGitlab(ident) {
  let s = String(ident).trim();
  const url = /^https?:\/\/[^/]+\/(.+)$/.exec(s);
  if (url) s = url[1];
  s = s.replace(/\/-\/.*$/, '').replace(/[!#]\d+$/, '').replace(/\.git$/, '').replace(/^\/+|\/+$/g, '');
  return /^[\w.-]+(\/[\w.-]+)+$/.test(s) ? s : null;
}

/**
 * Zamienia identyfikator na projekt. Zwraca { ok: true, projekt, regula, dopasowanie } albo { ok: false, powod, kandydaci }.
 * Reguly w stalej kolejnosci: nazwa projektu -> klucz Jira -> sciezka GitLab -> sciezka pliku. Pierwsza regula, ktora rozpozna format, rozstrzyga.
 */
export function routuj(identyfikator, rejestr, { root = process.cwd() } = {}) {
  const ident = String(identyfikator ?? '').trim();
  const lista = Object.entries(rejestr);
  const wynik = (regula, dopasowanie, kandydaci) => {
    if (kandydaci.length === 1) return { ok: true, projekt: kandydaci[0], regula, dopasowanie };
    if (!kandydaci.length) return { ok: false, powod: `brak projektu dla "${ident}" (${regula}: ${dopasowanie})`, kandydaci: [], regula };
    return { ok: false, powod: `niejednoznaczne: "${ident}" pasuje do ${kandydaci.length} projektow (${regula}: ${dopasowanie})`, kandydaci, regula };
  };
  if (!ident) return { ok: false, powod: 'pusty identyfikator', kandydaci: [], regula: 'brak' };
  if (ident.length > 300) return { ok: false, powod: 'identyfikator za dlugi (max 300 znakow)', kandydaci: [], regula: 'brak' };
  if (rejestr[ident]) return { ok: true, projekt: ident, regula: 'nazwa projektu', dopasowanie: ident };
  const j = RE_JIRA.exec(ident);
  if (j) return wynik('klucz Jira', j[1], lista.filter(([, w]) => w.jira === j[1]).map(([id]) => id));
  const g = !/^[A-Za-z]:[\\/]|^\.{0,2}[\\/]/.test(ident) ? sciezkaGitlab(ident) : null;
  if (g && lista.some(([, w]) => w.gitlab === g)) return wynik('sciezka GitLab', g, lista.filter(([, w]) => w.gitlab === g).map(([id]) => id));
  if (/[\\/]/.test(ident)) {
    const cel = norm(path.isAbsolute(ident) ? ident : path.resolve(root, ident));
    const kand = lista.filter(([, w]) => w.path && (cel === norm(path.resolve(root, w.path)) || cel.startsWith(norm(path.resolve(root, w.path)) + '/'))).map(([id]) => id);
    if (kand.length || existsSync(cel)) return wynik('sciezka pliku', cel, kand);
    if (g) return wynik('sciezka GitLab', g, []);
  }
  return { ok: false, powod: `nie rozpoznano formatu identyfikatora "${ident}" (oczekiwane: nazwa projektu, numer zgloszenia KLUCZ-123, sciezka GitLab grupa/repo albo sciezka pliku)`, kandydaci: [], regula: 'brak' };
}

/** numery zgloszen w tekscie, ktorych klucz jest znany rejestrowi; dla kazdego: do ktorych projektow nalezy */
export function zgloszeniaWTekscie(tekst, rejestr) {
  const znane = new Map();
  for (const [id, w] of Object.entries(rejestr)) if (w.jira) znane.set(w.jira, [...(znane.get(w.jira) ?? []), id]);
  const wynik = []; const widziane = new Set();
  for (const m of String(tekst ?? '').matchAll(RE_JIRA_W_TEKSCIE)) {
    const numer = `${m[1]}-${m[2]}`;
    if (!znane.has(m[1]) || widziane.has(numer)) continue;
    widziane.add(numer); wynik.push({ numer, klucz: m[1], projekty: znane.get(m[1]) });
  }
  return wynik;
}

/** kontrola rejestru: duplikaty kluczy, sciezek GitLab i katalogow; katalog w katalogu. Zwraca liste opisow bledow. */
export function sprawdzRejestr(rejestr, { root = process.cwd() } = {}) {
  const bledy = []; const lista = Object.entries(rejestr);
  for (const pole of ['jira', 'gitlab']) {
    const m = new Map();
    for (const [id, w] of lista) if (w[pole]) m.set(w[pole], [...(m.get(w[pole]) ?? []), id]);
    for (const [wartosc, ids] of m) if (ids.length > 1) bledy.push(`${pole} "${wartosc}" maja ${ids.length} projekty: ${ids.join(', ')} (routing bylby niejednoznaczny)`);
  }
  for (const [id, w] of lista) {
    if (w.jira && !/^[A-Z][A-Z0-9]{1,9}$/.test(w.jira)) bledy.push(`${id}: klucz jira "${w.jira}" ma zly format (wielkie litery i cyfry, 2-10 znakow)`);
    if (w.gitlab && !/^[\w.-]+(\/[\w.-]+)+$/.test(w.gitlab)) bledy.push(`${id}: sciezka gitlab "${w.gitlab}" ma zly format (grupa/repo)`);
  }
  const sc = lista.filter(([, w]) => w.path).map(([id, w]) => [id, norm(path.resolve(root, w.path))]);
  for (let i = 0; i < sc.length; i++) for (let k = 0; k < sc.length; k++) {
    if (i === k) continue;
    if (sc[i][1] === sc[k][1]) { if (i < k) bledy.push(`katalog ${sc[i][1]} maja dwa projekty: ${sc[i][0]}, ${sc[k][0]}`); }
    else if (sc[i][1].startsWith(sc[k][1] + '/')) bledy.push(`katalog projektu ${sc[i][0]} lezy w katalogu projektu ${sc[k][0]}`);
  }
  return bledy;
}
