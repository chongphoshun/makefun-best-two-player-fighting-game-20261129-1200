// Rift Duel — take the 4 screenshots in shots.json with headless Chrome
// over CDP. Serves this directory on 127.0.0.1, opens game/index.html with
// each shot's query, waits for the page to flag window.__shotReady, then
// captures 1280x480 JPEGs into screenshots/. Nothing is edited or
// composited: each file is a real render of the game's own code.
//   node shot.mjs [chrome-path]

import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { createReadStream, existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const shots = JSON.parse(readFileSync(join(here, 'shots.json'), 'utf8'));
const CHROME = process.argv[2]
  || process.env.CHROME
  || '/home/hatch/workspace/x-session/chrome-extracted/opt/google/chrome/chrome';
const CDP_PORT = 9333;
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(url, timeoutMs, label) {
  const end = Date.now() + timeoutMs;
  for (;;) {
    try {
      const res = await fetch(url);
      if (res.ok) return res;
    } catch {
      // not up yet
    }
    if (Date.now() > end) throw new Error(`timeout waiting for ${label}`);
    await sleep(200);
  }
}

// Minimal CDP client over the global WebSocket (Node 22+).
class Cdp {
  constructor(url) {
    this.ws = new WebSocket(url);
    this.nextId = 1;
    this.pending = new Map();
    this.events = [];
    this.ws.onmessage = (m) => {
      const msg = JSON.parse(m.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(JSON.stringify(msg.error)));
        else resolve(msg.result);
      } else if (msg.method) {
        this.events.push(msg);
      }
    };
    this.ready = new Promise((resolve, reject) => {
      this.ws.onopen = resolve;
      this.ws.onerror = reject;
    });
  }
  async send(method, params = {}) {
    await this.ready;
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expr) {
    const r = await this.send('Runtime.evaluate', { expression: expr, returnByValue: true });
    if (r.exceptionDetails) throw new Error(`page error: ${JSON.stringify(r.exceptionDetails)}`);
    return r.result.value;
  }
  close() {
    try { this.ws.close(); } catch { /* already closed */ }
  }
}

const server = createServer((req, res) => {
  const path = decodeURIComponent((req.url || '/').split('?')[0]);
  const file = join(here, path === '/' ? 'game/index.html' : path);
  if (!file.startsWith(here) || !existsSync(file) || !statSync(file).isFile()) {
    res.writeHead(404);
    res.end('not found');
    return;
  }
  res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
  createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const httpPort = server.address().port;

const chrome = spawn(CHROME, [
  '--headless=new',
  '--no-sandbox',
  '--disable-gpu',
  '--mute-audio',
  '--hide-scrollbars',
  `--remote-debugging-port=${CDP_PORT}`,
  '--window-size=1280,480',
  '--user-data-dir=/tmp/rift-duel-chrome-profile',
  'about:blank',
], { stdio: 'ignore' });

try {
  await waitFor(`http://127.0.0.1:${CDP_PORT}/json/version`, 30000, 'chrome CDP');
  const targets = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`)).json();
  const page = targets.find((t) => t.type === 'page');
  const cdp = new Cdp(page.webSocketDebuggerUrl);
  await cdp.send('Page.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 1280, height: 480, deviceScaleFactor: 1, mobile: false,
  });
  for (const shot of shots) {
    const url = `http://127.0.0.1:${httpPort}/game/index.html${shot.query}`;
    await cdp.send('Page.navigate', { url });
    const end = Date.now() + 20000;
    let ready = false;
    while (Date.now() < end) {
      try {
        ready = await cdp.eval('window.__shotReady === true');
      } catch {
        ready = false;
      }
      if (ready) break;
      await sleep(150);
    }
    if (!ready) throw new Error(`shot ${shot.name} never became ready (${url})`);
    // One more beat so the staged pose is fully painted.
    await sleep(120);
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 82 });
    const out = join(here, 'screenshots', shot.name);
    writeFileSync(out, Buffer.from(data, 'base64'));
    const bytes = statSync(out).size;
    console.log(`${shot.name}: ${bytes} bytes ${bytes <= 250000 ? 'OK' : 'OVER 250000!'}`);
    if (bytes > 262144) throw new Error(`${shot.name} exceeds the 256 KiB cap`);
  }
  cdp.close();
} finally {
  chrome.kill('SIGKILL');
  server.close();
}
console.log('shots done');
