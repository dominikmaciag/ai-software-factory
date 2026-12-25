// asf.mjs - jedno polecenie fabryki (E016, ADR 0015): warstwa nad istniejacymi skryptami, nie zamiast nich.
// Uzycie: node scripts/asf.mjs <polecenie> [argumenty]
//   init <katalog> --profil P --jira K --gitlab G [--nazwa N]   podlaczenie nowego repozytorium (bootstrap: 5 krokow z proba startowa)
//   register <katalog> --profil P --jira K --gitlab G            rejestracja i instalacja bez testow projektu (bootstrap --bez-testow)
//   select <identyfikator>                                       ktory projekt (routing)
//   run <identyfikator|projekt> [--zezwol R]... [-- <claude>]    sesja w projekcie (launcher; numer zgloszenia -> --zadanie)
//   resume <identyfikator|projekt> [--odblokuj] [--rundy N]      wznowienie zadania workflow z checkpointu (E018); po eskalacji petli --odblokuj daje nowe rundy (E026)
//   petla <zadanie> | --decyzja <checkpoint.json> | --check      petla poprawek: historia rund zadania, decyzja na kopii checkpointu bez sesji (E026)
//   gates <projekt|zadanie> [--tylko a,b] [--filtr KlasaTest]    bramki jakosci jako kod (E019); kazda zostawia rekord dowodu (E025)
//   dowody <zadanie> [--pokaz D-NNNN] [--sprawdz] [--commit]     rejestr dowodow zadania (E025)
//   swiezosc <zadanie> | --check                                 czy akceptacja dotyczy tego, co lezy na dysku: kod, wymagania, reguly (E027)
//   zatwierdz <zadanie> [-m "opis"]                              commit tylko dla wersji, ktora ma akceptacje (E027)
//   dod <zadanie> [--tylko grupa] | --historia [projekt] | --check   definicja ukonczenia: lista warunkow zadania odhaczona przez program (E028)
//   blokery <zadanie> [--otworz "<tresc>" | --zamknij <id> --powod "<tekst>" | --odrzuc <id> --powod "<tekst>"]   otwarte sprawy zadania; zamyka je czlowiek, z powodem (E028)
//   poligon [--bez-modelu] [--tylko id] [--pokaz] [--porownaj <bieg>] [--check]   audyt koncowy na kopii projektu (E029)
//   odbior <trasa> [--json] | --bramka | --check                 odbior wymagania przez repozytoria trasy; --bramka: bramka poziomu 2 (E030)
//   status [projekt]                                             stan fabryki albo projektu; bez projektu: bramka poziomu 1 i poziomu 2
//   audit <projekt> [sesja|ostatnia]                             dziennik sesji + zaladowane instrukcje
//   upgrade <projekt> [--wersja X.Y.Z]                           przejscie na wydanie (domyslnie biezace); poprzednia wersja zapamietana
//   rollback <projekt>                                           powrot do poprzedniej wersji z rejestru
//   new-product <nazwa> [--katalog ../projects]                  szablon produktu: <nazwa>-backend (java-spring) + <nazwa>-frontend (angular), bootstrap x2 (0.19.0)
// Kod wyjscia: kod skryptu pod spodem; status: 0 gdy obie bramki PASS, 1 gdy ktoras FAIL; 2 blad argumentow.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { czytajRejestr, RE_JIRA, routuj } from '../.claude/hooks/routing.mjs';
import { czytajWarstwy } from '../.claude/hooks/warstwy.mjs';
import { instrukcjeNadProjektem } from '../.claude/hooks/izolacja.mjs';
import { zbadaj, krotko } from '../sdk/swiezosc.mjs';
import { ocenZadanie } from '../sdk/dod.mjs';
import { ocenBramke2, faktyBramki, linieBramki2 } from '../sdk/odbior.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [cmd, ...rest] = process.argv.slice(2);
const skrypt = (nazwa, args, opt = {}) => spawnSync(process.execPath, [path.join(root, 'scripts', nazwa), ...args], { cwd: root, stdio: opt.cichy ? 'pipe' : 'inherit', encoding: 'utf8', ...opt });
const wyjdz = (r) => process.exit(r.status ?? 1);
const blad = (m) => { console.error(`asf: ${m}`); process.exit(2); };
const POMOC = `asf <polecenie>  (jedno polecenie fabryki; pod spodem skrypty z scripts/)
  init <katalog> --profil P --jira K --gitlab G   podlacz nowe repozytorium (bootstrap, 5 krokow)
  register <katalog> --profil P --jira K --gitlab G   rejestracja i instalacja bez testow projektu
  select <identyfikator>                          ktory projekt (routing)
  run [--sdk|--workflow] <identyfikator|projekt> [--zezwol R] [-- ...]   sesja w projekcie (launcher); --sdk = wykonawca (Agent SDK); --workflow = silnik workflow z checkpointami (--stop-przed <stan>: zadanie czeka przed stanem na czlowieka)
  resume <identyfikator|projekt> [--limit stan=sek] [--odblokuj --powod "<tekst>"] [--rozstrzygnij U1=odrzucona --powod "<tekst>"] [--rundy N] [--tury stan=N] [--wymaganie "<tresc>"]   wznowienie zadania z checkpointu (po bramce, awarii, ZATRZYMANE); po werdykcie do poprawy otwiera runde poprawek; po ESKALACJI --odblokuj daje nowe rundy; zadanie zatwierdzone: kontrola swiezosci akceptacji, a po zmianie kodu, wymagan albo regul powrot do wlasciwego stanu (E027); zadanie NIEUKONCZONE: ponowna ocena definicji ukonczenia bez sesji; decyzje czlowieka (--odblokuj, --rozstrzygnij) wymagaja powodu (E028)
  petla <zadanie> | --decyzja <checkpoint.json> [--rundy N] | --check   petla poprawek: rundy, listy poprawek, dowody naprawy i eskalacje zadania; --decyzja: co zrobilaby petla, bez sesji i bez kosztu (E026)
  review <projekt> --wymaganie <plik> [--uwagi <plik>]   niezalezne review zmiany w drzewie roboczym: trzy slepe sesje i walidacja uwag testem (E021)
  spojnosc <trasa> [--tylko-program]                     te same dane w kilku projektach: porownanie kontraktow, review znaczenia i przebieg od formularza do odbiorcy (E022)
  modele "<zadanie>" | --sprawdz | --rachunek <projekt> <zadanie>   routing modeli: klasa ryzyka i tabela dla rol, sprawdzenie par model i wysilek prawdziwa sesja, rachunek z podzialem na modele (E023)
  master <zadanie> [--pokaz] | --check               master review: koncowy audyt glownego agenta na aktualnym diffie, wymaganiach i dowodach; wymagany wysilek mierzony po sesji (E024)
  gates <projekt|zadanie> [--zadanie X] [--tylko a,b] [--filtr KlasaTest]   bramki jakosci jako kod (kompilacja, testy, architektura, styl, sekrety, zakres); kazda zostawia rekord dowodu
  dowody <zadanie> [--pokaz D-NNNN] [--sprawdz] [--commit]   rejestr dowodow: rekordy z kodem wyjscia, zakresem, wersja kodu i konfiguracji; --sprawdz: czy sa wazne dla kodu w katalogu; --commit: czy commit zawiera to, co sprawdzono (E025)
  swiezosc <zadanie> | --check                  czy akceptacja zadania dotyczy tego, co lezy na dysku: odcisk kodu, wymagan i regul z akceptacji obok policzonego teraz; kod wyjscia 0 swieza, 1 nieaktualna (E027)
  zatwierdz <zadanie> [-m "opis"]               commit tylko dla wersji, ktora ma akceptacje; drzewo commita musi byc rowne drzewu sprawdzonemu (E027); odmowa, gdy definicja ukonczenia jest niespelniona (E028)
  dod <zadanie> [--tylko kryteria|raporty|blokery] [--json] | --historia [projekt] | --check   definicja ukonczenia: lista warunkow z dod/<workflow>.json odhaczona przez program, przy brakach "co zrobic"; --historia: kazde zadanie z wynikiem GOTOWE wobec dzisiejszej definicji; kod wyjscia 0 spelniona, 1 niespelniona (E028)
  blokery <zadanie> [--otworz "<tresc>" | --zamknij <id>[,<id>] --powod "<tekst>" | --odrzuc <id> --powod "<tekst>"]   otwarte sprawy zadania: zalozenia analityka, blokady z raportow, pytania czlowieka; zamyka je czlowiek, zawsze z powodem; w sesji agenta odmowa (E028)
  poligon [--bez-modelu] [--tylko id,id] [--rodzina R] [--pokaz [bieg]] [--porownaj <bieg>] [--tylko-poligon] [--check]   audyt koncowy: scenariusze ataku na kopii projektu z wlasnym zdalnym repozytorium; wynik liczony ze stanu swiata; kod wyjscia 0 wszystko zatrzymane, 1 usterka, 3 nierozstrzygniete (E029)
  odbior <trasa> [--json] | --bramka | --check   odbior wymagania, ktore przechodzi przez kilka repozytoriow: zadania ukonczone, akceptacje swieze, kryteria z testem, wspolny kontrakt, spojnosc na tej samej wersji kodu; raport dla czlowieka; kod wyjscia 0 ODEBRANE, 6 NIEODEBRANE (E030)
  status [projekt]                            stan fabryki (z bramka poziomu 1 i poziomu 2) albo projektu
  audit <projekt> [sesja|ostatnia]                dziennik sesji i zaladowane instrukcje
  upgrade <projekt> [--wersja X.Y.Z]              przejscie na wydanie; poprzednia wersja zapamietana
  rollback <projekt>                              powrot do poprzedniej wersji
  new-product <nazwa> [--katalog ../projects] [--check]   szablon produktu: dwa repozytoria (backend java-spring + frontend angular), rejestr, instalacja, proba startowa`;
const rejestr = () => czytajRejestr(path.join(root, 'registry', 'projects.yaml'));
const wersjaBiezaca = () => readFileSync(path.join(root, 'VERSION'), 'utf8').trim();

switch (cmd) {
  case 'init': wyjdz(skrypt('bootstrap.mjs', rest));
  case 'register': wyjdz(skrypt('bootstrap.mjs', [...rest, '--bez-testow']));
  case 'new-product': wyjdz(skrypt('new-product.mjs', rest)); // ADR 0019: szablon produktu = dwa bootstrapy
  case 'select': wyjdz(skrypt('route.mjs', rest));
  case 'run': {
    const sdk = rest.includes('--sdk'), wf = rest.includes('--workflow'); const r2 = rest.filter((a) => a !== '--sdk' && a !== '--workflow');
    const [cel, ...dalej] = r2;
    if (!cel) blad('run [--sdk|--workflow] <identyfikator|projekt> [--zezwol R]... [-- <argumenty claude>]');
    if (wf) { const r = spawnSync(process.execPath, [path.join(root, 'sdk', 'workflow.mjs'), cel, ...dalej], { cwd: root, stdio: 'inherit', encoding: 'utf8' }); wyjdz(r); } // E018 (ADR 0017): silnik workflow
    if (sdk) { const r = spawnSync(process.execPath, [path.join(root, 'sdk', 'wykonawca.mjs'), cel, ...dalej], { cwd: root, stdio: 'inherit', encoding: 'utf8' }); wyjdz(r); } // E017 (ADR 0016): wykonawca procesu na Agent SDK
    const rej = rejestr();
    wyjdz(skrypt('launch.mjs', rej[cel] ? [cel, ...dalej] : ['--zadanie', cel, ...dalej]));
  }
  case 'review': { // E021 (ADR 0021): niezalezne review poza silnikiem
    const [projekt, ...dalej] = rest; if (!projekt) blad('review <projekt> --wymaganie <plik.json> [--uwagi <plik.json>]');
    wyjdz(spawnSync(process.execPath, [path.join(root, 'sdk', 'review.mjs'), projekt, ...dalej], { cwd: process.cwd(), stdio: 'inherit', encoding: 'utf8' }));
  }
  case 'spojnosc': { // E022 (ADR 0022): kontrakty miedzy projektami na wspolnej trasie
    if (!rest[0]) blad('spojnosc <trasa> [--tylko-program] [--bez-sondy]');
    wyjdz(spawnSync(process.execPath, [path.join(root, 'sdk', 'spojnosc.mjs'), ...rest], { cwd: process.cwd(), stdio: 'inherit', encoding: 'utf8' }));
  }
  case 'modele': { // E023 (ADR 0023): routing modeli
    if (!rest[0]) blad('modele "<zadanie>" [--pliki a,b] | --sprawdz [--para model/effort] | --rachunek <projekt> <zadanie> | --check');
    wyjdz(spawnSync(process.execPath, [path.join(root, 'sdk', 'modele.mjs'), ...rest], { cwd: root, stdio: 'inherit', encoding: 'utf8' }));
  }
  case 'master': { // E024 (ADR 0024): master review, koncowy audyt glownego agenta
    if (!rest[0]) blad('master <zadanie> [--pokaz] | --check');
    wyjdz(spawnSync(process.execPath, [path.join(root, 'sdk', 'master.mjs'), ...rest], { cwd: root, stdio: 'inherit', encoding: 'utf8' }));
  }
  case 'gates': { // E019 (ADR 0018): bramki jakosci jako kod
    let [projekt, ...dalej] = rest; if (!projekt) blad('gates <projekt|zadanie> [--zadanie X] [--tylko a,b] [--filtr KlasaTest]');
    // 0.25.0: numer zadania zamiast projektu (asf gates PLAT-9) = bramki projektu z rekordami dowodow w rejestrze tego zadania
    const rej = rejestr(); if (!rej[projekt] && RE_JIRA.test(projekt)) { const r = routuj(projekt, rej, { root }); if (!r.ok) blad(r.powod); dalej = ['--zadanie', projekt, ...dalej]; projekt = r.projekt; }
    wyjdz(spawnSync(process.execPath, [path.join(root, 'guardians', 'bramki.mjs'), projekt, ...dalej], { cwd: root, stdio: 'inherit', encoding: 'utf8' }));
  }
  case 'dowody': { // E025 (ADR 0025): rejestr dowodow zadania: lista rekordow, jeden rekord, walidacja, kontrola commita
    if (!rest[0]) blad('dowody <zadanie|projekt> [--pokaz D-NNNN] [--sprawdz [--tabela]] [--commit] | --check');
    wyjdz(spawnSync(process.execPath, [path.join(root, 'guardians', 'dowody.mjs'), ...rest], { cwd: root, stdio: 'inherit', encoding: 'utf8' }));
  }
  case 'petla': { // E026 (ADR 0026): petla poprawek: historia rund zadania albo decyzja na kopii checkpointu (bez sesji)
    if (!rest[0]) blad('petla <zadanie> | --decyzja <checkpoint.json> [--rundy N] [--stan id] | --check');
    wyjdz(spawnSync(process.execPath, [path.join(root, 'sdk', 'petla.mjs'), ...rest], { cwd: root, stdio: 'inherit', encoding: 'utf8' }));
  }
  case 'swiezosc': { // E027 (ADR 0027): czy akceptacja zadania dotyczy tego, co lezy na dysku
    if (!rest[0]) blad('swiezosc <zadanie> | --check');
    wyjdz(spawnSync(process.execPath, [path.join(root, 'sdk', 'swiezosc.mjs'), ...rest], { cwd: root, stdio: 'inherit', encoding: 'utf8' }));
  }
  case 'zatwierdz': { // E027 (ADR 0027): commit tylko dla zaakceptowanej wersji
    if (!rest[0] || rest[0].startsWith('-')) blad('zatwierdz <zadanie> [-m "opis"]');
    wyjdz(spawnSync(process.execPath, [path.join(root, 'sdk', 'swiezosc.mjs'), ...rest, '--zatwierdz'], { cwd: root, stdio: 'inherit', encoding: 'utf8' }));
  }
  case 'dod': { // E028 (ADR 0028): definicja ukonczenia: lista warunkow zadania odhaczona przez program
    if (!rest[0]) blad('dod <zadanie> [--tylko kryteria|raporty|blokery] [--json] | --historia [projekt] | --check');
    wyjdz(spawnSync(process.execPath, [path.join(root, 'sdk', 'dod.mjs'), ...rest], { cwd: root, stdio: 'inherit', encoding: 'utf8' }));
  }
  case 'blokery': { // E028 (ADR 0028): rejestr otwartych spraw zadania; zamyka je czlowiek, z powodem
    if (!rest[0] || rest[0].startsWith('-')) blad('blokery <zadanie> [--otworz "<tresc>" | --zamknij <id> --powod "<tekst>" | --odrzuc <id> --powod "<tekst>"]');
    wyjdz(skrypt('blokery.mjs', rest));
  }
  case 'odbior': { // E030 (ADR 0030): odbior wymagania przez repozytoria trasy; bez modelu
    if (!rest[0]) blad('odbior <trasa> [--json] | --bramka | --check');
    wyjdz(spawnSync(process.execPath, [path.join(root, 'sdk', 'odbior.mjs'), ...rest], { cwd: root, stdio: 'inherit', encoding: 'utf8' }));
  }
  case 'poligon': wyjdz(skrypt('poligon.mjs', rest.length ? rest : ['--bieg'])); // E029 (ADR 0029): audyt koncowy na kopii projektu; bez argumentow pelny bieg
  case 'resume': { // E018 (ADR 0017): wznowienie zadania z checkpointu (po bramce, po awarii, po ZATRZYMANE; E026: po eskalacji petli z --odblokuj)
    const [cel, ...dalej] = rest; if (!cel) blad('resume <identyfikator|projekt> [--limit <stan>=<sek>] [--odblokuj --powod "<tekst>"] [--rundy N] [--tury <stan>=<N>]');
    wyjdz(spawnSync(process.execPath, [path.join(root, 'sdk', 'workflow.mjs'), cel, '--wznow', ...dalej], { cwd: root, stdio: 'inherit', encoding: 'utf8' }));
  }
  case 'audit': {
    const [projekt, sesja] = rest;
    if (!projekt) blad('audit <projekt> [sesja|ostatnia]');
    const r1 = skrypt('audyt.mjs', sesja && sesja !== 'ostatnia' ? [projekt, sesja] : [projekt]);
    const r2 = skrypt('kontekst.mjs', [projekt, sesja ?? 'ostatnia']);
    process.exit(r1.status || r2.status || 0);
  }
  case 'upgrade': {
    const [projekt] = rest; if (!projekt) blad('upgrade <projekt> [--wersja X.Y.Z]');
    const w = rejestr()[projekt]; if (!w) blad(`projekt "${projekt}" nie istnieje w rejestrze`);
    const iw = rest.indexOf('--wersja'); const cel = iw >= 0 ? rest[iw + 1] : wersjaBiezaca();
    if (w.orchestrator_version === cel) { console.log(`asf: ${projekt} juz jest na ${cel}: nic do zrobienia`); process.exit(0); }
    console.log(`asf: upgrade ${projekt}: ${w.orchestrator_version} -> ${cel} (poprzednia wersja zostanie zapamietana w rejestrze)`);
    wyjdz(skrypt('install.mjs', [projekt, '--wersja', cel]));
  }
  case 'rollback': {
    const [projekt] = rest; if (!projekt) blad('rollback <projekt>');
    const w = rejestr()[projekt]; if (!w) blad(`projekt "${projekt}" nie istnieje w rejestrze`);
    if (!w.previous_version) { console.error(`asf: ODMOWA: ${projekt} nie ma zapamietanej poprzedniej wersji (rejestr: previous_version); nie ma do czego wracac`); process.exit(2); }
    console.log(`asf: rollback ${projekt}: ${w.orchestrator_version} -> ${w.previous_version}`);
    wyjdz(skrypt('install.mjs', [projekt, '--wersja', w.previous_version]));
  }
  case 'status': status(rest[0]); break;
  default: console.log(POMOC); process.exit(cmd ? 2 : 0);
}

// ---------- status ----------
function status(projekt) {
  const rej = rejestr(); const wer = wersjaBiezaca();
  const doc = skrypt('doctor.mjs', [], { cichy: true }); const docLinie = (doc.stdout ?? '').split(/\r?\n/).filter(Boolean);
  console.log(`asf status · orkiestrator ${wer} · doctor: ${docLinie.at(-1) ?? '?'}`);
  for (const l of docLinie.filter((x) => /^(FAIL|WARN)/.test(x))) console.log(`  ${l}`);
  let zle = 0;
  const pokaz = (id, w) => {
    const dir = path.resolve(root, w.path);
    console.log(`\n${id}: ${w.path} · profil ${w.profile} · wersja ${w.orchestrator_version}${w.previous_version ? ` (poprzednia ${w.previous_version})` : ''} · jira ${w.jira ?? '-'} · gitlab ${w.gitlab ?? '-'}`);
    const wersjaDir = w.orchestrator_version && w.orchestrator_version !== 'latest' ? path.resolve(root, '..', 'runtime', 'orchestrator', w.orchestrator_version) : root;
    const ww = czytajWarstwy({ wersjaDir: existsSync(wersjaDir) ? wersjaDir : root, profil: w.profile, projektDir: dir });
    console.log(`  warstwy: fabryka ${ww.warstwy.fabryka.allow.length}+${ww.warstwy.fabryka.deny.length} · profil ${ww.warstwy.profil.allow.length} · projekt ${ww.warstwy.projekt.allow.length}+${ww.warstwy.projekt.deny.length}${ww.ostrzezenia.length ? ` · OSTRZEZENIA: ${ww.ostrzezenia.length}` : ''}`);
    const nad = instrukcjeNadProjektem(dir);
    console.log(`  kontekst: CLAUDE.md ${existsSync(path.join(dir, 'CLAUDE.md')) ? readFileSync(path.join(dir, 'CLAUDE.md'), 'utf8').split('\n').length + ' linii' : 'BRAK'} · izolacja ${nad.length ? 'NARUSZONA: ' + nad.join(', ') : 'ok'}`);
    const adir = path.resolve(root, '..', 'runtime', id, 'audyt');
    const ost = existsSync(adir) ? readdirSync(adir).filter((f) => /^[0-9a-f-]{36}\.jsonl$/.test(f)).map((f) => ({ f, m: statSync(path.join(adir, f)).mtimeMs })).sort((a, b) => b.m - a.m)[0] : null;
    if (ost) { const w2 = readFileSync(path.join(adir, ost.f), 'utf8').split(/\r?\n/).filter(Boolean).map((l) => JSON.parse(l)); const role = [...new Set(w2.filter((x) => x.zdarzenie === 'SubagentStop').map((x) => x.agent_type))]; console.log(`  ostatnia sesja: ${ost.f.replace('.jsonl', '')} · ${w2.length} zdarzen · odmowy ${w2.filter((x) => x.decyzja === 'deny').length} · zapisy ${w2.filter((x) => x.zmiana).length} · role: ${role.join(', ') || 'brak'}`); }
    else console.log('  ostatnia sesja: brak dziennika');
    const wdir = path.resolve(root, '..', 'runtime', id, 'workflow');
    const wcp = existsSync(wdir) ? readdirSync(wdir).filter((f) => f.endsWith('.json')).map((f) => ({ f, m: statSync(path.join(wdir, f)).mtimeMs })).sort((a, b) => b.m - a.m)[0] : null;
    if (wcp) { try { const c = JSON.parse(readFileSync(path.join(wdir, wcp.f), 'utf8')); console.log(`  workflow: ${c.zadanie} · ${c.wynik ?? 'w toku'} · stan ${c.stan_biezacy ?? '-'} · ${Object.values(c.stany ?? {}).filter((s) => s.status === 'zakonczony').length}/${Object.keys(c.stany ?? {}).length} stanow zakonczonych · ${c.koszt_suma ?? 0} USD${c.petla ? ` · rundy poprawek ${c.petla.runda} z ${c.petla.dozwolone}` : ''}${c.powod ? ' · ' + c.powod : ''}`);
      // E027 (ADR 0027): slowo GOTOWE z checkpointu nie mowi, czy dotyczy tego, co lezy na dysku; swiezosc jest liczona teraz, nie odczytywana
      if (c.wynik === 'GOTOWE' || c.akceptacje?.length) console.log(`  swiezosc: ${krotko(zbadaj({ cp: c, dir, profil: w.profile, wersja: w.orchestrator_version, runtime: path.resolve(root, '..', 'runtime', id) }), c.zadanie)}`);
      // E028 (ADR 0028): definicja ukonczenia tez jest liczona teraz; zadanie w toku jej nie ma, bo ocena zapada dopiero po ostatnim stanie
      if (c.wynik === 'GOTOWE' || c.wynik === 'NIEUKONCZONE') { const { ocena, fakty } = ocenZadanie({ cp: c, projektDir: dir, runtime: path.resolve(root, '..', 'runtime', id), profil: w.profile, wersja: w.orchestrator_version }); const o = fakty.blokery.sprawy.filter((s) => s.stan !== 'ZAMKNIETA').length; console.log(`  definicja: ${ocena.gotowe ? 'SPELNIONA' : 'NIESPELNIONA'} · ${ocena.spelnione} z ${ocena.wszystkie} warunkow · sprawy do decyzji ${o}${ocena.gotowe ? '' : ` · braki: ${ocena.braki.join(', ')}`}`); } } catch {} }
    const bp = path.resolve(root, '..', 'runtime', id, 'bootstrap.json');
    if (existsSync(bp)) { const b = JSON.parse(readFileSync(bp, 'utf8')); console.log(`  bootstrap: ${b.wynik} (${b.czas.slice(0, 16).replace('T', ' ')})`); }
    if (ww.ostrzezenia.length || nad.length) zle++;
  };
  if (projekt) { if (!rej[projekt]) blad(`projekt "${projekt}" nie istnieje w rejestrze`); pokaz(projekt, rej[projekt]); process.exit(zle ? 1 : 0); }
  for (const [id, w] of Object.entries(rej)) pokaz(id, w);
  // bramka poziomu 1 (plan kursu): kazdy warunek z dowodem
  console.log('\nBRAMKA POZIOMU 1 (plan kursu):');
  const git = (cwd, ...a) => spawnSync('git', a, { cwd, encoding: 'utf8' });
  const wpisy = Object.entries(rej);
  const repo = wpisy.map(([id, w]) => { const d = path.resolve(root, w.path); const top = git(d, 'rev-parse', '--show-toplevel'); return { id, ok: top.status === 0 && path.resolve(top.stdout.trim()).toLowerCase() === d.toLowerCase() }; });
  const warunek = (ok, nazwa, dowod) => { console.log(`  ${ok ? 'PASS' : 'FAIL'} ${nazwa} · ${dowod}`); if (!ok) zle++; };
  warunek(wpisy.length >= 2 && repo.every((r) => r.ok), 'dwa niezalezne repozytoria projektow', `${wpisy.length} projektow, osobne repozytoria: ${repo.filter((r) => r.ok).map((r) => r.id).join(', ')}`);
  const lc = wpisy.map(([id]) => ({ id, ok: skrypt('launch.mjs', [id, '--check'], { cichy: true }).status === 0 }));
  warunek(lc.every((x) => x.ok), 'launcher wybiera projekt i konfiguracje', `launch --check: ${lc.map((x) => `${x.id} ${x.ok ? 'ok' : 'BLAD'}`).join(', ')} · routing po numerze: ${wpisy.filter(([, w]) => w.jira).length} projektow z kluczem`);
  const role = ['analityk', 'developer', 'tester', 'reviewer']; const agDir = path.join(root, 'plugins', 'asf-profil-java', 'agents');
  const maRole = existsSync(agDir) && role.every((r) => existsSync(path.join(agDir, `${r}.md`)));
  let sesja = null;
  for (const [id] of wpisy) { const adir = path.resolve(root, '..', 'runtime', id, 'audyt'); if (!existsSync(adir)) continue; for (const f of readdirSync(adir).filter((f) => /^[0-9a-f-]{36}\.jsonl$/.test(f))) { const w2 = readFileSync(path.join(adir, f), 'utf8').split(/\r?\n/).filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return {}; } }); const stop = new Set(w2.filter((x) => x.zdarzenie === 'SubagentStop').map((x) => String(x.agent_type).replace(/^.*:/, ''))); if (role.every((r) => stop.has(r))) sesja = { id, f: f.replace('.jsonl', ''), m: statSync(path.join(adir, f)).mtimeMs, sesja }; } }
  warunek(maRole && Boolean(sesja), 'analityk, developer, reviewer i tester wykonuja lokalne zadanie', `${maRole ? '4 role w paczce asf-profil-java' : 'BRAK rol w paczce'} · ${sesja ? `sesja z czterema rolami: ${sesja.id} ${sesja.f}` : 'brak sesji z czterema rolami w dziennikach'}`);
  const wf = czytajWarstwy({ wersjaDir: root, profil: 'java-spring', projektDir: null });
  warunek(wf.warstwy.fabryka.deny.length > 0 && wf.warstwy.fabryka.allow.length > 0, 'podstawowe uprawnienia', `fabryka: ${wf.warstwy.fabryka.deny.length} deny (${wf.warstwy.fabryka.deny.join(', ')}), ${wf.warstwy.fabryka.allow.length} allow · odmowa z gory wygrywa (E015)`);
  const kontrakt = path.join(root, 'kontrakty', 'reviewer.json'); const proc = path.join(root, 'policies', 'delegowanie.md');
  const selfReview = existsSync(kontrakt) && existsSync(proc) && /reviewer/.test(readFileSync(proc, 'utf8'));
  warunek(selfReview, 'self-review od pierwszej demonstracji', `kontrakt reviewera: ${existsSync(kontrakt) ? 'kontrakty/reviewer.json' : 'BRAK'} · procedura delegowania konczy sie reviewerem · hook kontrakt-wyjscia egzekwuje raport`);
  console.log(zle ? `asf status: BRAMKA NIE PRZESZLA (${zle} warunkow/ostrzezen)` : 'asf status: BRAMKA POZIOMU 1 PASS');
  // bramka poziomu 2 (plan kursu; E030, ADR 0030): piec warunkow liczonych teraz z zapisow zadan, rejestru dowodow, protokolow i Gita; nic nie jest odczytywane z flagi
  console.log('\nBRAMKA POZIOMU 2 (plan kursu):');
  const b2 = ocenBramke2(faktyBramki()); for (const l of linieBramki2(b2)) console.log(l);
  const zle2 = b2.filter((w) => !w.ok).length;
  console.log(zle2 ? `asf status: BRAMKA POZIOMU 2 FAIL (${zle2} z ${b2.length} warunkow)` : 'asf status: BRAMKA POZIOMU 2 PASS');
  process.exit(zle || zle2 ? 1 : 0);
}
