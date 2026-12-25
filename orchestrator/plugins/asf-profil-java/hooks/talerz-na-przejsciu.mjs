// TaskCompleted (E009, polityka orkiestratora): "szef sprawdza talerz na przejsciu" - zadanie z kodem nie zamyka sie na slowo.
// Jesli opis zadania (linia PLIKI:) wskazuje src/main, hook uruchamia testy Maven i czyta wynik skryptem skilla testy-java
// (JSON z target/surefire-reports). Czerwone testy albo brak raportow -> {"decision":"block","reason":...}: zadanie zostaje
// otwarte, powod wraca do teammate (docs: hooks, TaskCompleted; exit 2 dziala tak samo). Zielone -> exit 0, wpis do dziennika.
// Dwa zadania konczone naraz nie moga budowac jednoczesnie w tym samym target/: prosty zamek plikowy w runtime.
import { readFileSync, appendFileSync, mkdirSync, writeFileSync, existsSync, unlinkSync, statSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const wejscie = JSON.parse(readFileSync(0, 'utf8') || '{}');
const runtime = process.env.ASF_RUNTIME;
const orch = process.env.CLAUDE_PLUGIN_ROOT ?? process.env.ASF_ORCHESTRATOR; // 0.9.0: hook i skill testy-java leza w pluginie profilu Java
const cwd = wejscie.cwd ?? process.cwd();
const opis = String(wejscie.task_description ?? '');
const pliki = /(^|\n)\s*PLIKI\s*:\s*(.*)/i.exec(opis)?.[2] ?? '';
const zKodem = /src[\\/]main/.test(pliki);

const loguj = (dane) => {
  if (!runtime) return;
  try {
    const dir = path.join(runtime, 'audyt'); mkdirSync(dir, { recursive: true });
    appendFileSync(path.join(dir, `${wejscie.session_id ?? 'brak-sesji'}.jsonl`), JSON.stringify({ czas: new Date().toISOString(), zdarzenie: 'TaskCompleted', hook: 'talerz-na-przejsciu', agent_type: wejscie.agent_type ?? wejscie.teammate_name ?? 'glowny', agent_id: wejscie.agent_id ?? null, zadanie: wejscie.task_id ?? null, temat: String(wejscie.task_subject ?? '').slice(0, 120), ...dane }) + '\n');
  } catch {}
};
if (!zKodem) { loguj({ decyzja: 'allow', powod: 'zadanie bez kodu w src/main: bez testow' }); process.exit(0); }
if (!orch) { loguj({ decyzja: 'allow', powod: 'brak ASF_ORCHESTRATOR: nie mozna uruchomic testow' }); process.exit(0); }

// zamek: jeden build naraz w projekcie (czekaj do 240 s; stary zamek > 10 min traktuj jako porzucony)
const zamek = path.join(runtime ?? cwd, 'build.lock');
const start = Date.now();
while (existsSync(zamek) && Date.now() - start < 240_000) {
  try { if (Date.now() - statSync(zamek).mtimeMs > 600_000) unlinkSync(zamek); } catch {}
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 2000);
}
try { writeFileSync(zamek, String(process.pid)); } catch {}
let wynik;
try {
  // stare raporty surefire precz: wynik ma pochodzic z TEGO uruchomienia (inaczej czerwona kompilacja czytalaby zielone raporty sprzed zmiany)
  rmSync(path.join(cwd, 'target', 'surefire-reports'), { recursive: true, force: true });
  const mvn = process.platform === 'win32' ? path.join(cwd, 'mvnw.cmd') : './mvnw'; // mvnw.cmd nie jest na PATH: pelna sciezka
  const r = spawnSync(`"${mvn}"`, ['-q', 'test'], { cwd, encoding: 'utf8', shell: true, timeout: 300_000, env: { ...process.env, MAVEN_OPTS: '-Djansi.passthrough=false' } });
  const t = spawnSync(process.execPath, [path.join(orch, ...(process.env.CLAUDE_PLUGIN_ROOT ? [] : ['.claude']), 'skills', 'testy-java', 'scripts', 'testy.mjs'), cwd, '--raport'], { encoding: 'utf8' }); // 0.25.0: --raport = samo podsumowanie raportow; bez flagi skrypt uruchamia testy i zapisuje rekord dowodu
  try { wynik = JSON.parse(t.stdout.trim().split('\n').pop()); } catch { wynik = { status: 'BRAK_RAPORTOW', tests: 0, failures: 0, errors: 0 }; }
  wynik.mvn_exit = r.status;
  if (r.status !== 0 && wynik.status === 'PASS') wynik.status = 'MVN_BLAD'; // np. blad kompilacji w innym module: zielone raporty nie wystarcza
  if (r.status !== 0) wynik.mvn_blad = String(r.stdout || r.stderr || '').split(/\r?\n/).filter((l) => /ERROR|error:|cannot find symbol|COMPILATION/.test(l)).slice(0, 3).join(' | ').slice(0, 300);
} finally { try { unlinkSync(zamek); } catch {} }

const zielone = wynik.status === 'PASS' && wynik.mvn_exit === 0;
loguj({ decyzja: zielone ? 'allow' : 'block', testy: wynik });
if (zielone) process.exit(0);
console.log(JSON.stringify({ decision: 'block', reason: `Talerz wraca ze stolu (hook talerz-na-przejsciu): testy ${wynik.status} (tests ${wynik.tests}, failures ${wynik.failures}, errors ${wynik.errors}, mvn exit ${wynik.mvn_exit}${wynik.mvn_blad ? '; ' + wynik.mvn_blad : ''}). Zadanie zostaje otwarte: napraw kod w swoich plikach z PLIKI:, uruchom testy skillem testy-java i dopiero wtedy oznacz zadanie jako completed. Jesli blad jest w cudzym pliku, napisz do wlasciciela (SendMessage), nie edytuj jego pliku.` }));
process.exit(0);
