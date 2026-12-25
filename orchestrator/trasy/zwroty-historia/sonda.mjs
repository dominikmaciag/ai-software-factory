// Sonda trasy historii zwrotow (E030, ADR 0030): prawdziwe zwroty przez API, a potem prawdziwy ekran historii w Chrome.
// Uzycie: node trasy/zwroty-historia/sonda.mjs '<json: projekty, wejscie, katalog, budowanie>'   -> ostatnia linia stdout: JSON z wartosciami na przystankach
// Niczego nie udaje: buduje oba projekty, uruchamia backend z plikami frontendu, zglasza zwrot z przykladu, drugi zwrot tego samego zamowienia
// i jeden zwrot innego zamowienia, wpisuje numer klawiatura, klika przycisk i czyta z ekranu wiersze oraz sume. Zrzut ekranu: <katalog>/historia.png.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';

if (!process.argv[2]) { console.log('uzycie: node trasy/zwroty-historia/sonda.mjs \'{"projekty":{...},"wejscie":{...},"katalog":"...","budowanie":true}\' (uruchamia ja sdk/spojnosc.mjs: asf spojnosc zwroty-historia)'); process.exit(2); }
const { projekty, wejscie, katalog, budowanie = true } = JSON.parse(process.argv[2]);
const F = projekty['zwroty-frontend'], B = projekty['zwroty-backend'];
const DRUGI = { kwota: 20.00, powod: 'Uszkodzone opakowanie' };
const INNE = { numerZamowienia: wejscie.numerZamowienia === 'ZAM-18' ? 'ZAM-19' : 'ZAM-18', kwota: 59.00, powod: 'Zły kolor' };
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
/** "1 234,50 zł" -> 1234.5; null, gdy w tekscie nie ma kwoty w zapisie z ekranu */
const kwotaZEkranu = (t) => { const m = /(-?\d[\d\s\u00a0]*,\d{2})\s*zł/.exec(t ?? ''); return m ? Number(m[1].replace(/[\s\u00a0]/g, '').replace(',', '.')) : null; };

/** Chrome sterowany przez --remote-debugging-pipe: bez zaleznosci npm i bez otwartego portu */
function chrome() {
  const kandydaci = [process.env.CHROME_BIN, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'];
  const bin = kandydaci.find((k) => k && existsSync(k)); if (!bin) throw new Error('nie znaleziono Chrome: ustaw CHROME_BIN');
  const p = spawn(bin, ['--headless=new', '--remote-debugging-pipe', '--no-first-run', '--window-size=900,900', `--user-data-dir=${path.join(katalog, 'chrome')}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'], windowsHide: true });
  let nr = 0, bufor = ''; const oczekuja = new Map(), zdarzenia = [];
  p.stdio[4].on('data', (d) => { bufor += d.toString('utf8'); const cz = bufor.split('\0'); bufor = cz.pop(); for (const c of cz) { const m = JSON.parse(c); if (m.id) { const o = oczekuja.get(m.id); oczekuja.delete(m.id); m.error ? o.odrzuc(new Error(m.error.message)) : o.ok(m.result); } else zdarzenia.push(m); } });
  const cmd = (method, params = {}, sessionId) => new Promise((ok, odrzuc) => { const id = ++nr; oczekuja.set(id, { ok, odrzuc }); p.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0'); });
  return { p, cmd, zdarzenia };
}

/** ekran historii: numer wpisany klawiatura, klik w przycisk, odczyt wierszy i sumy z DOM */
async function ekranHistorii(url, numer) {
  const { p, cmd, zdarzenia } = chrome();
  try {
    const { targetId } = await cmd('Target.createTarget', { url: 'about:blank' }); const { sessionId: s } = await cmd('Target.attachToTarget', { targetId, flatten: true });
    await cmd('Network.enable', {}, s); await cmd('Page.enable', {}, s); await cmd('Page.navigate', { url }, s);
    const js = async (w) => (await cmd('Runtime.evaluate', { expression: w, returnByValue: true }, s)).result.value;
    for (let i = 0; i < 60 && !(await js("!!document.querySelector('#historia-numer')")); i++) await czekaj(250);
    if (!(await js("!!document.querySelector('#historia-numer')"))) throw new Error('na stronie nie ma pola #historia-numer (widok historii nie jest pokazany)');
    await js("document.querySelector('#historia-numer').focus()"); await cmd('Input.insertText', { text: numer }, s);
    await js("document.querySelector('#pokaz-zwroty').click()");
    const znajdz = (m, f) => zdarzenia.find((z) => z.method === m && f(z.params));
    let zad, odp; for (let i = 0; i < 40 && !odp; i++) { await czekaj(250); zad = znajdz('Network.requestWillBeSent', (x) => x.request.method === 'GET' && x.request.url.includes('/api/zwroty?')); odp = zad && znajdz('Network.responseReceived', (x) => x.requestId === zad.params.requestId); }
    if (!odp) throw new Error('ekran nie wyslal zapytania o historie');
    const czytaj = "JSON.stringify({ wiersze: [...document.querySelectorAll('#historia-lista .zwrot')].map((w) => w.textContent.replace(/\\s+/g, ' ').trim()), suma: (document.querySelector('#historia-suma')?.textContent ?? '').replace(/\\s+/g, ' ').trim(), komunikat: (document.querySelector('#historia-komunikat')?.textContent ?? '').replace(/\\s+/g, ' ').trim() })";
    let widok = JSON.parse(await js(czytaj)); for (let i = 0; i < 20 && !widok.wiersze.length && !widok.komunikat; i++) { await czekaj(250); widok = JSON.parse(await js(czytaj)); }
    const tresc = (await cmd('Network.getResponseBody', { requestId: zad.params.requestId }, s)).body;
    writeFileSync(path.join(katalog, 'historia.png'), Buffer.from((await cmd('Page.captureScreenshot', { format: 'png' }, s)).data, 'base64'));
    return { zapytanie: zad.params.request.url, status: odp.params.response.status, tresc, ...widok };
  } finally { await Promise.race([cmd('Browser.close').catch(() => {}), czekaj(2000)]); zakoncz(p); }
}

if (budowanie) { const t = Date.now(); uruchom(B, path.join(B, win ? 'mvnw.cmd' : 'mvnw'), ['-q', 'package', '-DskipTests']); uruchom(F, process.execPath, [path.join('node_modules', '@angular', 'cli', 'bin', 'ng.js'), 'build']); log(`zbudowane dwa projekty · ${Math.round((Date.now() - t) / 1000)} s`); }
const port = await wolnyPort(); const strona = path.join(F, 'dist', 'zwroty-frontend', 'browser').split(path.sep).join('/');
const serwer = spawn('java', ['-jar', jar(B), `--server.port=${port}`, '--server.address=127.0.0.1', `--zwroty.katalog-zdarzen=${path.join(katalog, 'zdarzenia')}`, `--spring.web.resources.static-locations=file:${strona}/`], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
let dziennik = ''; serwer.stdout.on('data', (d) => { dziennik += d; }); serwer.stderr.on('data', (d) => { dziennik += d; });
const wynik = { wejscie };
try {
  const url = `http://127.0.0.1:${port}/`; let dziala = false;
  for (let i = 0; i < 120 && !dziala; i++) { dziala = await fetch(url).then((r) => r.ok, () => false); if (!dziala) await czekaj(250); }
  if (!dziala) throw new Error(`backend nie wstal: ${dziennik.slice(-600)}`);
  const zglos = async (z) => { const r = await fetch(`${url}api/zwroty`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(z) }); return { status: r.status, tresc: await r.text() }; };
  const zgloszenia = [{ numerZamowienia: wejscie.numerZamowienia, kwota: wejscie.kwota, powod: wejscie.powod }, { numerZamowienia: wejscie.numerZamowienia, ...DRUGI }, INNE];
  wynik.zgloszenia = []; for (const z of zgloszenia) { const r = await zglos(z); wynik.zgloszenia.push({ ...z, status: r.status }); if (r.status !== 201) { wynik.api = { status: r.status }; wynik.blad = `zgloszenie zwrotu odrzucone: ${r.tresc.slice(0, 160)}`; break; } }
  log(`zgloszenia: ${wynik.zgloszenia.map((z) => `${z.numerZamowienia} ${z.kwota} -> ${z.status}`).join(' · ')}`);
  if (!wynik.blad) {
    const e = await ekranHistorii(url, wejscie.numerZamowienia); wynik.api = { status: e.status, zapytanie: e.zapytanie.replace(`http://127.0.0.1:${port}`, ''), odpowiedz: e.tresc.slice(0, 600) };
    log(`ekran zapytal ${wynik.api.zapytanie} -> API ${e.status}`);
    if (e.status === 200) {
      const o = JSON.parse(e.tresc); const pierwszy = e.wiersze[0] ?? '';
      wynik.odpowiedz = { numerZamowienia: o.numerZamowienia, kwota: o.zwroty?.[0]?.kwota ?? null, powod: o.zwroty?.[0]?.powod ?? null, pozycji: o.zwroty?.length ?? null, suma: o.suma };
      wynik.ekran = { numerZamowienia: new URL(e.zapytanie).searchParams.get('numerZamowienia'), kwota: kwotaZEkranu(pierwszy), powod: pierwszy.includes(wejscie.powod) ? wejscie.powod : pierwszy.replace(/-?\d[\d\s\u00a0]*,\d{2}\s*zł/, '').trim(), pozycji: e.wiersze.length, suma: kwotaZEkranu(e.suma) };
      wynik.widok = { wiersze: e.wiersze, suma: e.suma, komunikat: e.komunikat, zrzut: 'historia.png' };
      log(`odpowiedz ${JSON.stringify(wynik.odpowiedz)}`); log(`ekran ${JSON.stringify(wynik.ekran)} · wiersze: ${e.wiersze.join(' | ')} · ${e.suma}`);
    } else wynik.blad = e.tresc.slice(0, 160);
  }
} finally { zakoncz(serwer); }
process.stdout.write(JSON.stringify(wynik) + '\n', () => process.exit(0)); // potoki Chrome trzymaja petle zdarzen
