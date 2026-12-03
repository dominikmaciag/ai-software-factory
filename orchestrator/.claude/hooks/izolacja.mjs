// izolacja.mjs - wspolny modul kontroli izolacji kontekstu (E014, ADR 0013). Uzywaja go: scripts/kontekst.mjs, scripts/doctor.mjs,
// scripts/bootstrap.mjs i hook zaladowane-instrukcje. Lezy w .claude/hooks/, bo ten katalog jest pakowany do pluginu asf-core.
// Fakt z dokumentacji (memory): Claude Code laduje CLAUDE.md i CLAUDE.local.md z katalogu roboczego ORAZ z kazdego katalogu nad nim.
// Plik instrukcji polozony nad projektem trafia wiec do kazdej sesji w kazdym projekcie pod nim.
import { existsSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

const PLIKI = ['CLAUDE.md', 'CLAUDE.local.md', path.join('.claude', 'CLAUDE.md')];
export const norm = (p) => path.resolve(p).replace(/\\/g, '/').replace(/\/+$/, '');
const mniejsze = (a, b) => norm(a).toLowerCase() === norm(b).toLowerCase();

/** czy plik lezy w katalogu (albo jest nim) */
export function wKatalogu(plik, katalog) {
  const p = norm(plik).toLowerCase(), k = norm(katalog).toLowerCase();
  return p === k || p.startsWith(k + '/');
}

/**
 * Pliki instrukcji w katalogach NAD projektem (od rodzica do korzenia dysku), ktore Claude Code zaladuje na starcie sesji w projekcie.
 * Pomija katalog domowy uzytkownika (~/.claude to zakres uzytkownika, nie wyciek miedzy projektami).
 */
export function instrukcjeNadProjektem(projektDir, { dom = process.env.USERPROFILE ?? process.env.HOME ?? '' } = {}) {
  const wynik = [];
  let d = path.dirname(path.resolve(projektDir));
  for (let i = 0; i < 40; i++) {
    const tuDom = dom && mniejsze(d, dom);
    for (const f of PLIKI) {
      if (tuDom && f.startsWith('.claude')) continue;
      const p = path.join(d, f);
      if (existsSync(p) && statSync(p).isFile()) wynik.push(norm(p));
    }
    const reguly = path.join(d, '.claude', 'rules');
    if (!tuDom && existsSync(reguly) && statSync(reguly).isDirectory() && readdirSync(reguly).some((x) => x.endsWith('.md'))) wynik.push(norm(reguly) + '/');
    const wyzej = path.dirname(d);
    if (wyzej === d) break;
    d = wyzej;
  }
  return wynik;
}

/** klasyfikacja zaladowanego pliku instrukcji wzgledem projektu sesji */
export function czyjPlik(plik, projektDir, zakres) {
  if (wKatalogu(plik, projektDir)) return 'projekt';
  if (zakres === 'User' || zakres === 'Managed') return 'uzytkownik';
  return 'OBCY';
}
