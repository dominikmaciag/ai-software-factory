// warstwy.mjs - skladanie ustawien z czterech warstw (E015, ADR 0014): fabryka -> profil -> projekt -> zadanie.
// Uzywaja go: scripts/launch.mjs (plik efektywny dla --settings), scripts/polityka.mjs, scripts/doctor.mjs.
// Zasady (docs permissions/settings): listy allow i deny sie SUMUJA; nizsza warstwa nie ma pola "usun", wiec nie moze zdjac
// zakazu wyzszej; reguly sprawdzane sa deny -> ask -> allow, pierwsze trafienie rozstrzyga, wiec deny z gory wygrywa z allow z dolu.
// Warstwa projektu (.claude/settings.json) NIE jest skladana do pliku efektywnego: Claude Code czyta ja sam z katalogu;
// tu jest tylko odczytywana, zeby pokazac i ostrzec. Warstwa zadania to reguly z launch --zezwol (tylko allow, jedna sesja).
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const czytajJson = (p) => { try { return JSON.parse(readFileSync(p, 'utf8')); } catch { return null; } };

/** reguly jednej warstwy: { allow: [], deny: [], hooks: {} } */
const warstwa = (j) => ({ allow: [...(j?.permissions?.allow ?? [])], deny: [...(j?.permissions?.deny ?? [])], hooks: j?.hooks ?? {} });

/**
 * Sklada warstwy. Zwraca { efektywne: {permissions:{allow,deny}, hooks}, pochodzenie: [{regula, rodzaj, warstwa}], warstwy: {...}, ostrzezenia: [] }
 * fabrykaJson: policies/project-base.json z podstawionym ${ORCHESTRATOR}; profilJson: policies/profil/<profil>.json albo null;
 * projektJson: .claude/settings.json projektu albo null; zadanie: lista regul allow z --zezwol.
 */
export function zlozWarstwy({ fabrykaJson, profilJson = null, projektJson = null, zadanie = [] }) {
  const F = warstwa(fabrykaJson), P = warstwa(profilJson), J = warstwa(projektJson), Z = { allow: [...zadanie], deny: [], hooks: {} };
  const ostrzezenia = [];
  if (P.deny.length || Object.keys(P.hooks).length) ostrzezenia.push(`profil ma deny albo hooki: zakazy i straznicy naleza do fabryki (pominiete: ${[...P.deny, ...Object.keys(P.hooks)].join(', ')})`);
  for (const r of Z.allow) if (!/^[A-Za-z]+(\(.*\))?$/.test(r)) ostrzezenia.push(`zezwolenie zadania ma zly format: ${r}`);
  const pochodzenie = [];
  const dodaj = (lista, rodzaj, nazwa) => { for (const r of lista) pochodzenie.push({ regula: r, rodzaj, warstwa: nazwa }); };
  dodaj(F.deny, 'deny', 'fabryka'); dodaj(F.allow, 'allow', 'fabryka'); dodaj(P.allow, 'allow', 'profil'); dodaj(Z.allow.filter((r) => /^[A-Za-z]+(\(.*\))?$/.test(r)), 'allow', 'zadanie');
  const unik = (l) => [...new Set(l)];
  const efektywne = { permissions: { allow: unik([...F.allow, ...P.allow, ...Z.allow]), deny: unik(F.deny) }, hooks: F.hooks };
  // projekt: tylko do pokazania; ostrzez, gdy projekt probuje zezwolic na cos, co fabryka zakazuje (i tak nie zadziala)
  for (const a of J.allow) { const d = F.deny.find((x) => pokrywa(x, a)); if (d) ostrzezenia.push(`projekt zezwala "${a}", ale fabryka zakazuje "${d}": odmowa wygrywa, zezwolenie nie zadziala`); }
  if (J.deny.length) for (const d of J.deny) pochodzenie.push({ regula: d, rodzaj: 'deny', warstwa: 'projekt' });
  for (const a of J.allow) pochodzenie.push({ regula: a, rodzaj: 'allow', warstwa: 'projekt' });
  return { efektywne, pochodzenie, warstwy: { fabryka: F, profil: P, projekt: J, zadanie: Z }, ostrzezenia };
}

/** czy regula deny pokrywa regule allow: to samo narzedzie i wzorzec deny jest prefiksem (z gwiazdka) albo rowny */
export function pokrywa(deny, allow) {
  const m = (r) => /^([A-Za-z]+)(?:\((.*)\))?$/.exec(r);
  const d = m(deny), a = m(allow); if (!d || !a || d[1] !== a[1]) return false;
  if (d[2] == null) return true; // deny na cale narzedzie
  if (a[2] == null) return false; // allow na cale narzedzie nie "pokrywa sie" z deny na wzorzec: deny i tak wygra dla tego wzorca, ale to nie jest proba osłabienia
  const dw = d[2], aw = a[2];
  if (dw === aw) return true;
  if (dw.endsWith('*') && aw.startsWith(dw.slice(0, -1))) return true;
  return false;
}

/** czyta warstwy z dysku dla projektu; wersjaDir = katalog przypietej wersji orkiestratora */
export function czytajWarstwy({ wersjaDir, profil, projektDir, zadanie = [] }) {
  const plikF = path.join(wersjaDir, 'policies', 'project-base.json');
  const fabrykaJson = existsSync(plikF) ? JSON.parse(readFileSync(plikF, 'utf8').split('${ORCHESTRATOR}').join(wersjaDir.replace(/\\/g, '/'))) : null;
  const plikP = profil ? path.join(wersjaDir, 'policies', 'profil', `${profil}.json`) : null;
  const profilJson = plikP && existsSync(plikP) ? czytajJson(plikP) : null;
  const projektJson = projektDir ? czytajJson(path.join(projektDir, '.claude', 'settings.json')) : null;
  return { ...zlozWarstwy({ fabrykaJson, profilJson, projektJson, zadanie }), pliki: { fabryka: plikF, profil: plikP, projekt: projektDir ? path.join(projektDir, '.claude', 'settings.json') : null }, maProfil: Boolean(profilJson) };
}
