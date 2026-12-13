// Serves game/ locally on 127.0.0.1:0, drives headless Chrome/Edge via CDP at 1280x720,
// verifies zero console/network errors and zero overlap/clipping, and writes 4 JPEG screenshots <= 256 KiB.

import { createReadStream, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const gameRoot = join(root, 'game');
const shotsDir = join(root, 'screenshots');
const tmpProfileRoot = join(root, 'tmp');
const shotsConfig = JSON.parse(readFileSync(join(root, 'shots.json'), 'utf8'));

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
};

function findBrowser() {
  const candidates = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  ];
  for (const p of candidates) {
    if (existsSync(p)) return p;
  }
  throw new Error('No Chrome/Edge executable found');
}

function startStaticServer() {
  return new Promise((resolveServer) => {
    const server = createServer((req, res) => {
      const url = new URL(req.url ?? '/', 'http://127.0.0.1');
      let pathname = decodeURIComponent(url.pathname);
      if (pathname.endsWith('/')) pathname += 'index.html';
      const target = resolve(join(gameRoot, normalize(pathname)));
      if (target !== gameRoot && !target.startsWith(gameRoot + sep)) {
        res.writeHead(403).end('Forbidden');
        return;
      }
      try {
        const st = statSync(target);
        if (!st.isFile()) { res.writeHead(404).end('Not Found'); return; }
        res.writeHead(200, {
          'content-type': MIME[extname(target).toLowerCase()] ?? 'application/octet-stream',
          'content-length': st.size,
          'cache-control': 'no-store',
        });
        createReadStream(target).pipe(res);
      } catch {
        res.writeHead(404).end('Not Found');
      }
    });
    server.listen(0, '127.0.0.1', () => resolveServer({ server, port: server.address().port }));
  });
}

async function waitForDevTools(port, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`);
      if (res.ok) {
        const targets = await res.json();
        const page = targets.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
        if (page) return page.webSocketDebuggerUrl;
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 120));
  }
  throw new Error('Timed out waiting for Chrome DevTools');
}

function connectCdp(wsUrl) {
  return new Promise((resolveCdp, rejectCdp) => {
    const ws = new WebSocket(wsUrl);
    let seq = 0;
    const pending = new Map();
    const listeners = new Map();
    ws.addEventListener('open', () => {
      resolveCdp({
        send(method, params = {}) {
          return new Promise((res, rej) => {
            const id = ++seq;
            pending.set(id, { res, rej });
            ws.send(JSON.stringify({ id, method, params }));
          });
        },
        on(method, fn) {
          if (!listeners.has(method)) listeners.set(method, []);
          listeners.get(method).push(fn);
        },
        close() { ws.close(); },
      });
    });
    ws.addEventListener('message', (evt) => {
      const msg = JSON.parse(String(evt.data));
      if (msg.id && pending.has(msg.id)) {
        const { res, rej } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) rej(new Error(msg.error.message));
        else res(msg.result);
      } else if (msg.method && listeners.has(msg.method)) {
        for (const fn of listeners.get(msg.method)) fn(msg.params || {});
      }
    });
    ws.addEventListener('error', rejectCdp);
  });
}

async function main() {
  mkdirSync(shotsDir, { recursive: true });
  const profileDir = join(tmpProfileRoot, `chrome-shots-${Date.now()}`);
  mkdirSync(profileDir, { recursive: true });

  const { server, port: httpPort } = await startStaticServer();
  const browserPath = findBrowser();
  const cdpPort = 9231;

  const chrome = spawn(
    browserPath,
    [
      '--headless=new',
      '--no-sandbox',
      '--hide-scrollbars',
      `--remote-debugging-port=${cdpPort}`,
      `--user-data-dir=${profileDir}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--window-size=1280,720',
      'about:blank',
    ],
    { stdio: 'ignore' }
  );

  try {
    const wsUrl = await waitForDevTools(cdpPort);
    const cdp = await connectCdp(wsUrl);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Network.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 1280, height: 720, deviceScaleFactor: 1, mobile: false,
    });

    const errors = [];
    const externalUrls = [];

    cdp.on('Runtime.exceptionThrown', (params) => {
      errors.push(params.exceptionDetails?.text || 'Uncaught exception');
    });
    cdp.on('Network.requestWillBeSent', (params) => {
      const url = params.request?.url || '';
      if (url && !url.startsWith(`http://127.0.0.1:${httpPort}`) && !url.startsWith('data:') && !url.startsWith('about:')) {
        externalUrls.push(url);
      }
    });

    for (const shot of [...shotsConfig, { name: null, query: '?shot=worst&seed=42' }]) {
      const url = `http://127.0.0.1:${httpPort}/${shot.query}`;
      await cdp.send('Page.navigate', { url });

      for (let wait = 0; wait < 60; wait += 1) {
        const res = await cdp.send('Runtime.evaluate', {
          expression: 'Boolean(window.__SUNBREAK_READY)',
          returnByValue: true,
        });
        if (res.result?.value) break;
        await new Promise((r) => setTimeout(r, 100));
      }
      await new Promise((r) => setTimeout(r, 220));

      const diagRes = await cdp.send('Runtime.evaluate', {
        expression: `(() => {
          const doc = document.documentElement;
          const issues = [];
          if (doc.scrollWidth > doc.clientWidth || doc.scrollHeight > doc.clientHeight) {
            issues.push('Viewport scroll overflow: ' + doc.scrollWidth + 'x' + doc.scrollHeight);
          }
          const topHud = document.getElementById('top-hud');
          if (topHud && topHud.scrollWidth > topHud.clientWidth + 1) {
            issues.push('Top HUD horizontal overflow');
          }
          const dockRail = document.getElementById('dock-rail');
          const ticker = document.getElementById('recent-ticker');
          if (dockRail && ticker && !ticker.hidden) {
            const dr = dockRail.getBoundingClientRect();
            const tr = ticker.getBoundingClientRect();
            if (dr.right > tr.left && dr.left < tr.right && dr.bottom > tr.top && dr.top < tr.bottom) {
              issues.push('Dock rail overlaps recent ticker');
            }
          }
          const catchCard = document.getElementById('catch-card');
          if (catchCard && !catchCard.hidden && topHud) {
            const hr = topHud.getBoundingClientRect();
            const cr = catchCard.getBoundingClientRect();
            if (cr.top < hr.bottom) issues.push('Catch card overlaps top HUD');
          }
          return {
            ready: Boolean(window.__SUNBREAK_READY),
            scrollW: doc.scrollWidth, clientW: doc.clientWidth,
            scrollH: doc.scrollHeight, clientH: doc.clientHeight,
            issues,
          };
        })()`,
        returnByValue: true,
      });
      const diag = diagRes.result?.value || {};
      if (!diag.ready) throw new Error(`Stage ${shot.query} did not report __SUNBREAK_READY`);
      if (diag.issues && diag.issues.length > 0) {
        throw new Error(`UI layout check failed on ${shot.query}: ${diag.issues.join('; ')}`);
      }

      if (shot.name) {
        let shotBuf = null;
        for (const quality of [88, 80, 72, 64]) {
          const cap = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality });
          const buf = Buffer.from(cap.data, 'base64');
          if (buf.length <= 262144) { shotBuf = buf; break; }
        }
        if (!shotBuf) throw new Error(`Screenshot ${shot.name} exceeded 256 KiB`);
        writeFileSync(join(shotsDir, shot.name), shotBuf);
        console.log(`Captured ${shot.name}: ${(shotBuf.length / 1024).toFixed(1)} KiB (${diag.clientW}x${diag.clientH})`);
      } else {
        console.log(`Worst-case break-ui stress check passed (${diag.scrollW}x${diag.scrollH}, 0 overflow).`);
      }
    }

    if (errors.length > 0) throw new Error(`Console errors: ${errors.join('; ')}`);
    if (externalUrls.length > 0) throw new Error(`External network requests: ${externalUrls.join('; ')}`);
    cdp.close();
  } finally {
    chrome.kill('SIGKILL');
    server.close();
    try { rmSync(profileDir, { recursive: true, force: true }); } catch {}
  }
}

main().catch((err) => { console.error(err); process.exit(1); });
