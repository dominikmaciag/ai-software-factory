// wykonawca.mjs - wykonawca procesu na Claude Agent SDK (E017, ADR 0016). Od 0.17.0 sesja jest wspolna (sdk/sesja.mjs) z silnikiem workflow.
//   1. sesja z kodu     query() w projekcie z rejestru: polityka launchera, paczki projektu (settingSources: project), MCP (strictMcpConfig)
//   2. raport wg schematu  outputFormat json_schema: status, zmienione_pliki, testy, dowody (structured_output)
//   3. straznik w procesie hook PreToolUse w kodzie: blokuje git push i zapisuje decyzje do dziennika audytu
//   4. wznowienie        bramka czlowieka (defer) -> stan w runtime/<projekt>/wykonawca/<zadanie>.json -> po zgodzie `--wznow` (resume)
//   5. wymuszanie workflow raport bez dowodow nie jest przyjety: odsylany do sesji z powodem (najwyzej --maks-prob razy), potem ODRZUCONY
// Uzycie:
//   node sdk/wykonawca.mjs <identyfikator|projekt> "<zadanie>" [--model <model>] [--maks-prob 2] [--maks-tur 40]
//   node sdk/wykonawca.mjs <identyfikator|projekt> --wznow
//   node sdk/wykonawca.mjs --check
// Kod wyjscia: 0 OK, 3 czeka na zgode (bramka), 4 ODRZUCONY, 2 blad.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { przygotuj, sesja, podsumuj, root } from './sesja.mjs';

process.env.ASF_LOG_PREFIX = 'wykonawca';
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const wznow = args.includes('--wznow');
const model = opt('--model', process.env.ASF_SDK_MODEL ?? undefined);
const maksProb = Number(opt('--maks-prob', 2));
const maksTur = Number(opt('--maks-tur', 40));
const info = (m) => console.error(`wykonawca: ${m}`);
const blad = (m) => { info(m); process.exit(2); };

if (args.includes('--check')) {
  const pj = JSON.parse(readFileSync(path.join(root, 'sdk', 'package.json'), 'utf8'));
  const chce = pj.dependencies?.['@anthropic-ai/claude-agent-sdk'];
  let ma = null; try { ma = JSON.parse(readFileSync(path.join(root, 'sdk', 'node_modules', '@anthropic-ai', 'claude-agent-sdk', 'package.json'), 'utf8')).version; } catch {}
  console.log(`wykonawca: SDK ${chce ?? 'brak w package.json'} · zainstalowane ${ma ?? 'brak'} · ${typeof sesja === 'function' ? 'sesja() dostepna' : 'brak sesja()'}`);
  process.exit(chce && ma === chce.replace(/^[\^~]/, '') ? 0 : 1);
}

export const SCHEMAT_RAPORTU = {
  type: 'object', additionalProperties: false,
  required: ['status', 'zadanie', 'zmienione_pliki', 'testy', 'dowody'],
  properties: {
    status: { type: 'string', enum: ['OK', 'BLOKADA', 'BLAD'] },
    zadanie: { type: 'string' },
    podsumowanie: { type: 'string' },
    zmienione_pliki: { type: 'array', items: { type: 'string' } },
    testy: { type: 'object', additionalProperties: false, required: ['tests', 'failures', 'errors', 'status'], properties: { tests: { type: 'integer' }, failures: { type: 'integer' }, errors: { type: 'integer' }, status: { type: 'string', enum: ['PASS', 'FAIL', 'BRAK'] } } },
    dowody: { type: 'array', items: { type: 'string' }, description: 'polecenie -> wynik, po jednym na linie' },
    uwagi: { type: 'array', items: { type: 'string' } },
  },
};
export function sprawdzRaport(r) {
  const p = [];
  if (!r || typeof r !== 'object') return ['brak raportu wedlug schematu'];
  if (!Array.isArray(r.dowody) || !r.dowody.length) p.push('brak dowodow (lista dowody jest pusta)');
  else if (!r.dowody.some((d) => /->|=>|:/.test(String(d)))) p.push('dowody nie maja postaci "polecenie -> wynik"');
  if (r.status === 'OK' && r.testy?.status !== 'PASS') p.push(`status OK, a testy ${r.testy?.status ?? 'brak'}`);
  if (r.status === 'OK' && (!Array.isArray(r.zmienione_pliki) || !r.zmienione_pliki.length)) p.push('status OK bez zmienionych plikow');
  return p;
}

const [cel, ...reszta] = args.filter((a, i) => !a.startsWith('--') && !['--model', '--maks-prob', '--maks-tur'].includes(args[i - 1]));
if (!cel) blad('uzycie: node sdk/wykonawca.mjs <identyfikator|projekt> "<zadanie>" | --wznow | --check');
let ctx; try { ctx = przygotuj(cel, { log: info }); } catch (e) { blad(e.message); }
const { projekt, zadanieId, runtime } = ctx;
const stanDir = path.join(runtime, 'wykonawca'); mkdirSync(stanDir, { recursive: true });
const plikStanu = path.join(stanDir, `${zadanieId ?? 'zadanie'}.json`);
const zapiszStan = (s) => writeFileSync(plikStanu, JSON.stringify({ projekt, zadanie: zadanieId, czas: new Date().toISOString(), ...s }, null, 1) + '\n');
const uruchom = (prompt, resume) => sesja(ctx, { prompt, schema: SCHEMAT_RAPORTU, resume, model, maxTurns: maksTur, log: info });

async function main() {
  let prompt, resume = null, proby = 0;
  if (wznow) {
    if (!existsSync(plikStanu)) blad(`brak stanu do wznowienia: ${plikStanu}`);
    const s = JSON.parse(readFileSync(plikStanu, 'utf8'));
    if (s.etap !== 'bramka') blad(`stan zadania to ${s.etap}, nie bramka`);
    resume = s.sesja; prompt = 'Zgoda udzielona przez człowieka. Kontynuuj od miejsca, w którym sesja się zatrzymała, i na koniec oddaj raport według schematu.';
    info(`wznowienie sesji ${resume}`);
  } else {
    prompt = reszta.join(' ').trim(); if (!prompt) blad('podaj tresc zadania');
    prompt += '\n\nNa koniec oddaj raport według schematu: dowody jako "polecenie -> wynik", testy z wynikiem skryptu testy-java.';
  }
  let { result, narzedzia } = await uruchom(prompt, resume);
  if (!result) blad('sesja zakonczona bez wyniku');
  info(`${wznow ? 'faza po zgodzie' : 'faza 1'}: ${podsumuj(result)}`);
  if (result.deferred_tool_use || result.stop_reason === 'tool_deferred') {
    zapiszStan({ etap: 'bramka', sesja: result.session_id, deferred: result.deferred_tool_use ?? null, koszt: result.total_cost_usd, tury: result.num_turns });
    info(`BRAMKA: sesja czeka na zgode czlowieka. Zgoda: node scripts/zgoda.mjs ${projekt} ${result.session_id} · potem: node sdk/wykonawca.mjs ${cel} --wznow`);
    process.exit(3);
  }
  let raport = result.structured_output ?? null; let powody = sprawdzRaport(raport); let kosztSuma = result.total_cost_usd ?? 0, turySuma = result.num_turns ?? 0;
  while (powody.length && proby < maksProb) {
    proby++;
    info(`raport ODRZUCONY (proba ${proby}/${maksProb}): ${powody.join('; ')} -> odsylam do sesji`);
    ({ result } = await uruchom(`Raport został odrzucony przez wykonawcę procesu z powodów: ${powody.join('; ')}. Uzupełnij raport prawdziwymi dowodami (polecenie -> wynik) i wynikiem testów ze skryptu testy-java. Nie zmieniaj kodu, jeśli nie trzeba. Oddaj raport według schematu.`, result.session_id));
    if (!result) blad('sesja zakonczona bez wyniku');
    info(`poprawka ${proby}: ${podsumuj(result)}`); kosztSuma += result.total_cost_usd ?? 0; turySuma += result.num_turns ?? 0;
    raport = result.structured_output ?? null; powody = sprawdzRaport(raport);
  }
  const stan = powody.length ? 'ODRZUCONY' : raport.status;
  zapiszStan({ etap: 'koniec', sesja: result.session_id, stan, raport, powody, proby, koszt: Number(kosztSuma.toFixed(4)), tury: turySuma, narzedzia: [...new Set(narzedzia)] });
  console.log(JSON.stringify({ projekt, zadanie: zadanieId, stan, sesja: result.session_id, proby, koszt: Number(kosztSuma.toFixed(4)), tury: turySuma, raport, powody }, null, 1));
  info(powody.length ? `ODRZUCONY po ${proby} probach: ${powody.join('; ')}` : `${stan}: raport przyjety · stan w ${path.relative(root, plikStanu).replace(/\\/g, '/')}`);
  process.exit(powody.length ? 4 : 0);
}
main().catch((e) => blad(e?.message ?? String(e)));
