// blokery.mjs - rejestr blokerow zadania (E028, ADR 0028): otwarte sprawy, ktore nie pozwalaja zamknac zadania.
// Uzycie:
//   node scripts/blokery.mjs <zadanie>                                    lista spraw: otwarte, zamkniete, odrzucone
//   node scripts/blokery.mjs <zadanie> --otworz "<tresc>"                 pytanie albo przeszkoda zgloszona przez czlowieka (sprawa C<n>)
//   node scripts/blokery.mjs <zadanie> --zamknij <id> --powod "<tekst>"   decyzja czlowieka: sprawa zalatwiona
//   node scripts/blokery.mjs <zadanie> --odrzuc <id> --powod "<tekst>"    czlowiek nie zgadza sie z zalozeniem: sprawa blokuje dalej, potrzebna zmiana wymagania
// Zamknac i odrzucic moze tylko czlowiek: polecenie odmawia bez powodu i wtedy, gdy dziala w sesji agenta (CLAUDECODE=1 albo zmienne launchera).
// Kod wyjscia: 0 brak otwartych spraw (albo zmiana zapisana), 1 sa sprawy otwarte albo odmowa, 2 blad uzycia.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { czytajRejestr, routuj } from '../.claude/hooks/routing.mjs';
import { plikBlokerow, czytajZdarzenia, stanBlokerow, otworz, zdecyduj, otwarte, wSesjiAgenta } from '../.claude/hooks/blokery.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2); const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const blad = (m) => { console.error(`blokery: ${m}`); process.exit(2); };
const wartosci = new Set(['--otworz', '--zamknij', '--odrzuc', '--powod']); const poz = args.filter((a, i) => !a.startsWith('--') && !wartosci.has(args[i - 1]));
if (!poz.length) { console.log('uzycie: node scripts/blokery.mjs <zadanie> [--otworz "<tresc>" | --zamknij <id> --powod "<tekst>" | --odrzuc <id> --powod "<tekst>"]\n  bez opcji: lista spraw zadania (kod wyjscia 0, gdy zadna nie jest otwarta)\n  sprawe zamyka czlowiek, zawsze z powodem; w sesji agenta polecenie odmawia'); process.exit(args.length ? 2 : 0); }
const rejestr = czytajRejestr(path.join(root, 'registry', 'projects.yaml'));
let projekt = poz[0], zadanie = poz[1] ?? null;
if (!rejestr[projekt]) { const r = routuj(poz[0], rejestr, { root }); if (!r.ok) blad(`ODMOWA routingu: ${r.powod}`); projekt = r.projekt; zadanie = poz[0]; }
if (!zadanie) blad('podaj numer zadania');
const plik = plikBlokerow(path.resolve(root, '..', 'runtime', projekt), zadanie);
const czas = (t) => String(t ?? '').slice(0, 16).replace('T', ' ');

function lista() {
  const st = stanBlokerow(czytajZdarzenia(plik)); const o = otwarte(st);
  console.log(`blokery: ${zadanie} · ${projekt} · spraw ${st.sprawy.length} · otwarte ${o.filter((s) => s.stan === 'OTWARTA').length} · odrzucone ${o.filter((s) => s.stan === 'ODRZUCONA').length} · zamkniete ${st.sprawy.length - o.length}`);
  for (const s of st.sprawy) { console.log(`  ${s.id.padEnd(4)}${s.stan.padEnd(11)}${s.zrodlo.padEnd(18)}${s.tresc}`.slice(0, 200)); if (s.decyzja) console.log(`      ${czas(s.decyzja.kiedy)} · powod: ${s.decyzja.powod}`.slice(0, 200)); }
  for (const p of st.problemy) console.log(`  UWAGA: ${p}`);
  if (o.length) console.log(`blokery: zadanie nie dostanie wyniku GOTOWE, dopoki czlowiek nie zamknie spraw: node scripts/asf.mjs blokery ${zadanie} --zamknij <id> --powod "<tekst>"`);
  return o.length || st.problemy.length ? 1 : 0;
}

if (opt('--otworz') !== undefined) {
  const tresc = String(opt('--otworz') ?? '').trim(); if (!tresc || tresc.startsWith('--')) blad('--otworz: podaj tresc sprawy w cudzyslowie');
  const agent = wSesjiAgenta(); // sesja agenta moze zglosic przeszkode (to tylko dopisuje sprawe), ale wpis mowi, kto ja otworzyl
  const r = otworz(plik, { rodzaj: 'czlowiek', zrodlo: agent ? 'sesja agenta' : 'czlowiek', tresc });
  console.log(r.nowa ? `blokery: ${zadanie} · otwarta sprawa ${r.id} · ${tresc}` : `blokery: ${zadanie} · taka sprawa juz jest: ${r.id}`);
  process.exit(0);
}
for (const [flaga, co] of [['--zamknij', 'zamkniety'], ['--odrzuc', 'odrzucony']]) {
  if (opt(flaga) === undefined) continue;
  // kilka spraw naraz (Z1,Z2) tylko wtedy, gdy jedna decyzja i jeden powod dotycza ich wszystkich; kazda dostaje wlasny wpis w rejestrze
  const lista = String(opt(flaga) ?? '').split(',').map((x) => x.trim()).filter(Boolean); if (!lista.length || lista.some((id) => !/^[ZRSC]\d+$/.test(id))) blad(`${flaga}: podaj identyfikator sprawy, np. Z1 (kilka: Z1,Z2)`);
  if (co === 'odrzucony' && lista.length > 1) blad('--odrzuc: jedna sprawa naraz (kazde odrzucenie ma wlasny powod)');
  const znane = stanBlokerow(czytajZdarzenia(plik)).sprawy; const obce = lista.filter((id) => !znane.some((s) => s.id === id)); if (obce.length) { console.log(`blokery: ODMOWA · nie ma sprawy ${obce.join(', ')} · rejestr bez zmian`); process.exit(1); }
  for (const id of lista) {
    const r = zdecyduj(plik, id, co, opt('--powod') ?? '');
    if (!r.ok) { console.log(`blokery: ODMOWA · ${r.powod_odmowy} · rejestr bez zmian`); process.exit(1); }
    console.log(`blokery: ${zadanie} · sprawa ${id} ${co === 'zamkniety' ? 'ZAMKNIETA' : 'ODRZUCONA'} · powod: ${String(opt('--powod')).trim()}`);
  }
  if (co === 'odrzucony') console.log(`blokery: odrzucone zalozenie blokuje dalej; zmien wymaganie: node scripts/asf.mjs resume ${zadanie} --wymaganie "<nowa tresc>"`);
  const zostalo = otwarte(stanBlokerow(czytajZdarzenia(plik))).length; console.log(zostalo ? `blokery: zostalo spraw do decyzji: ${zostalo}` : `blokery: wszystkie sprawy zamkniete · ocena: node scripts/asf.mjs resume ${zadanie}`);
  process.exit(0);
}
process.exit(lista());
