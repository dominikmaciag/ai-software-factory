// Sonda trasy zwrotu (E022, ADR 0022): jeden prawdziwy zwrot od formularza w Chrome do systemu zamowien.
// Uzycie: node trasy/zwroty/sonda.mjs '<json: projekty, wejscie, katalog, budowanie>'   -> ostatnia linia stdout: JSON z wartosciami na przystankach
// Niczego nie udaje: buduje trzy projekty, uruchamia backend, wypelnia formularz klawiatura, czyta baze przez API, zdarzenie z pliku i wynik odbiorcy.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';

const { projekty, wejscie, katalog, budowanie = true } = JSON.parse(process.argv[2]);
const F = projekty['zwroty-frontend'], B = projekty['zwroty-backend'], Z = projekty['zamowienia-demo'];
const win = process.platform === 'win32'; mkdirSync(katalog, { recursive: true });
const log = (m) => console.log(`sonda: ${m}`);
const czekaj = (ms) => new Promise((r) => setTimeout(r, ms));
function uruchom(cwd, plik, args) {
  const r = win ? spawnSync(`"${plik}"`, args, { cwd, encoding: 'utf8', shell: true, windowsHide: true, timeout: 300000 }) : spawnSync(plik, args, { cwd, encoding: 'utf8', timeout: 300000 });
  if (r.status !== 0) throw new Error(`${path.basename(plik)} ${args.join(' ')}: exit ${r.status} ${(r.stdout + r.stderr).slice(-600)}`);
}
const jar = (d) => path.join(d, 'target', readdirSync(path.join(d, 'target')).find((f) => f.endsWith('.jar')));
/** java i chrome startuja na Windows przez nakladke: kill() zamyka tylko ja, dlatego cale drzewo procesow */
const zakoncz = (p) => (win ? spawnSync('taskkill', ['/pid', String(p.pid), '/T', '/F'], { windowsHide: true }) : p.kill());
const wolnyPort = () => new Promise((r) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => r(port)); }); });

/** Chrome sterowany przez --remote-debugging-pipe: bez zaleznosci npm i bez otwartego portu */
function chrome() {
  const kandydaci = [process.env.CHROME_BIN, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'];
  const bin = kandydaci.find((k) => k && existsSync(k)); if (!bin) throw new Error('nie znaleziono Chrome: ustaw CHROME_BIN');
  const p = spawn(bin, ['--headless=new', '--remote-debugging-pipe', '--no-first-run', '--window-size=900,760', `--user-data-dir=${path.join(katalog, 'chrome')}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'], windowsHide: true });
  let nr = 0, bufor = ''; const oczekuja = new Map(), zdarzenia = [];
  p.stdio[4].on('data', (d) => { bufor += d.toString('utf8'); const cz = bufor.split('\0'); bufor = cz.pop(); for (const c of cz) { const m = JSON.parse(c); if (m.id) { const o = oczekuja.get(m.id); oczekuja.delete(m.id); m.error ? o.odrzuc(new Error(m.error.message)) : o.ok(m.result); } else zdarzenia.push(m); } });
  const cmd = (method, params = {}, sessionId) => new Promise((ok, odrzuc) => { const id = ++nr; oczekuja.set(id, { ok, odrzuc }); p.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0'); });
  return { p, cmd, zdarzenia };
}

async function formularz(url) {
  const { p, cmd, zdarzenia } = chrome();
  try {
    const { targetId } = await cmd('Target.createTarget', { url: 'about:blank' }); const { sessionId: s } = await cmd('Target.attachToTarget', { targetId, flatten: true });
    await cmd('Network.enable', {}, s); await cmd('Page.enable', {}, s); await cmd('Page.navigate', { url }, s);
    const js = async (w) => (await cmd('Runtime.evaluate', { expression: w, returnByValue: true }, s)).result.value;
    for (let i = 0; i < 60 && !(await js("!!document.querySelector('#numer')")); i++) await czekaj(250);
    for (const [id, v] of [['numer', wejscie.numerZamowienia], ['kwota', String(wejscie.kwota)], ['powod', wejscie.powod]]) { await js(`document.querySelector('#${id}').focus()`); await cmd('Input.insertText', { text: v }, s); }
    const zdjecie = async (n) => writeFileSync(path.join(katalog, n), Buffer.from((await cmd('Page.captureScreenshot', { format: 'png' }, s)).data, 'base64'));
    const wpisane = JSON.parse(await js("JSON.stringify({ numerZamowienia: document.querySelector('#numer').value, kwota: Number(document.querySelector('#kwota').value), powod: document.querySelector('#powod').value })"));
    await zdjecie('formularz.png'); await js("document.querySelector('#wyslij').click()");
    const znajdz = (m, f) => zdarzenia.find((z) => z.method === m && f(z.params));
    let zad, odp; for (let i = 0; i < 40 && !odp; i++) { await czekaj(250); zad = znajdz('Network.requestWillBeSent', (x) => x.request.url.endsWith('/api/zwroty')); odp = zad && znajdz('Network.responseReceived', (x) => x.requestId === zad.params.requestId); }
    if (!odp) throw new Error('formularz nie wyslal zgloszenia'); await czekaj(300);
    const tresc = (await cmd('Network.getResponseBody', { requestId: zad.params.requestId }, s)).body; await zdjecie('formularz-po.png');
    return { wpisane, wyslano: JSON.parse(zad.params.request.postData), status: odp.params.response.status, tresc, komunikat: await js("document.querySelector('#komunikat').textContent") };
  } finally { await Promise.race([cmd('Browser.close').catch(() => {}), czekaj(2000)]); zakoncz(p); }
}

if (budowanie) { const t = Date.now(); for (const d of [B, Z]) uruchom(d, path.join(d, win ? 'mvnw.cmd' : 'mvnw'), ['-q', 'package', '-DskipTests']); uruchom(F, process.execPath, [path.join('node_modules', '@angular', 'cli', 'bin', 'ng.js'), 'build']); log(`zbudowane trzy projekty · ${Math.round((Date.now() - t) / 1000)} s`); }
const port = await wolnyPort(); const zdarzenia = path.join(katalog, 'zdarzenia'); const strona = path.join(F, 'dist', 'zwroty-frontend', 'browser').split(path.sep).join('/');
const serwer = spawn('java', ['-jar', jar(B), `--server.port=${port}`, '--server.address=127.0.0.1', `--zwroty.katalog-zdarzen=${zdarzenia}`, `--spring.web.resources.static-locations=file:${strona}/`], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
let dziennik = ''; serwer.stdout.on('data', (d) => { dziennik += d; }); serwer.stderr.on('data', (d) => { dziennik += d; });
const wynik = { wejscie };
try {
  const url = `http://127.0.0.1:${port}/`; let dziala = false;
  for (let i = 0; i < 120 && !dziala; i++) { dziala = await fetch(url).then((r) => r.ok, () => false); if (!dziala) await czekaj(250); }
  if (!dziala) throw new Error(`backend nie wstal: ${dziennik.slice(-600)}`);
  const f = await formularz(url); wynik.formularz = f.wpisane; wynik.api = { status: f.status, przyslano: f.wyslano, odpowiedz: f.tresc.slice(0, 400), komunikat: f.komunikat };
  log(`formularz ${JSON.stringify(f.wyslano)} -> API ${f.status}`);
  if (f.status === 201) {
    const { id, ...wiersz } = await (await fetch(`${url}api/zwroty/${JSON.parse(f.tresc).id}`)).json(); wynik.baza = wiersz; log(`baza ${JSON.stringify(wiersz)}`);
    const plik = path.join(zdarzenia, `zwrot-${wejscie.numerZamowienia}.json`); wynik.zdarzenie = JSON.parse(readFileSync(plik, 'utf8')); log(`zdarzenie ${JSON.stringify(wynik.zdarzenie)}`);
    const o = spawnSync('java', ['-Dstdout.encoding=UTF-8', '-jar', jar(Z), `--zdarzenie=${plik}`], { encoding: 'utf8', windowsHide: true, timeout: 60000 });
    const m = /^ZWROT numer=(\S+) suma=(\S+) powod=(.*)$/m.exec(o.stdout); if (!m) throw new Error(`odbiorca: ${(o.stdout + o.stderr).slice(-400)}`);
    const powod = m[3].trim(); wynik.zamowienia = { numerZamowienia: m[1], kwota: Number(m[2]), powod: powod === 'null' ? null : powod }; log(`zamowienia ${m[0].trim()}`);
  } else wynik.blad = /Value too long[^\r\n]{0,120}/.exec(dziennik)?.[0] ?? /ERROR[^\r\n]{0,200}/.exec(dziennik)?.[0] ?? null;
} finally { zakoncz(serwer); }
process.stdout.write(JSON.stringify(wynik) + '\n', () => process.exit(0)); // potoki Chrome trzymaja petle zdarzen
