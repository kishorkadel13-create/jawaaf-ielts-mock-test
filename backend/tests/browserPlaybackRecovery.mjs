// Isolated Chrome regression test for the real playback hook.
import { createServer } from '../../frontend/node_modules/vite/dist/node/index.js';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createReadStream, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const chrome = process.env.CHROME_BIN;
const file = process.env.VIDEO_FIXTURE;
if (!chrome || !file) throw new Error('Set CHROME_BIN and VIDEO_FIXTURE');
const size = statSync(file).size;
const counts = new Map();
const sleep = ms => new Promise(r => setTimeout(r, ms));
const server = await createServer({
  configFile: false, root: resolve('frontend'), server: { host: '127.0.0.1', port: 0 },
  plugins: [{
    name: 'playback-test-api', enforce: 'pre',
    resolveId(source, importer) {
      if (source === '../../services/api' && importer?.includes('useProtectedCoursePlayback')) return '\0test-api';
    },
    load(id) {
      if (id !== '\0test-api') return;
      return `export const api = {
        post: async () => ({ data: { session_id: 'test-session' } }),
        put: async () => {
          const mode = new URLSearchParams(location.search).get('mode');
          if (mode === 'revoked') throw { status: 403, error: 'PlaybackAccessRevoked' };
          if (mode === 'slow-heartbeat') {
            await new Promise(resolve => setTimeout(resolve, 20000));
            throw { status: null, error: 'NetworkError' };
          }
          return {};
        },
        delete: async () => ({})
      };`;
    },
    configureServer(vite) {
      vite.middlewares.use((req, res, next) => {
        const url = new URL(req.url, 'http://localhost');
        if (url.pathname !== '/test-media') return next();
        const mode = url.searchParams.get('mode');
        const count = (counts.get(mode) || 0) + 1;
        counts.set(mode, count);
        if (mode === 'failure' || (['recover', 'slow-heartbeat'].includes(mode) && count === 1)) {
          res.writeHead(502).end(); return;
        }
        const match = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
        const start = match ? Number(match[1]) : 0;
        const end = Math.min(match?.[2] ? Number(match[2]) : start + 4194303, size - 1);
        if (start >= size) { res.writeHead(416, { 'Content-Range': `bytes */${size}` }).end(); return; }
        res.writeHead(206, { 'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes',
          'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': end - start + 1 });
        const stream = createReadStream(file, { start, end });
        res.once('close', () => stream.destroy());
        stream.pipe(res);
      });
    }
  }]
});
await server.listen();
const base = server.resolvedUrls.local[0];
const profile = await mkdtemp(join(tmpdir(), 'jawaaf-recovery-'));
const child = spawn(chrome, ['--headless', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
  '--autoplay-policy=no-user-gesture-required', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
let socket;
try {
  let port;
  for (let i = 0; i < 100 && !port; i++) {
    try { port = (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]; }
    catch { await sleep(100); }
  }
  if (!port) throw new Error('Chrome startup failed');
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
  socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  let id = 0;
  const pending = new Map();
  socket.onmessage = event => {
    const message = JSON.parse(event.data);
    if (pending.has(message.id)) { pending.get(message.id)(message); pending.delete(message.id); }
  };
  const send = (method, params) => new Promise(resolve => {
    const requestId = ++id; pending.set(requestId, resolve);
    socket.send(JSON.stringify({ id: requestId, method, params }));
  });
  for (const mode of ['success', 'recover', 'slow-heartbeat', 'failure', 'revoked']) {
    await send('Page.navigate', { url: base + 'tests/playbackHarness.html?mode=' + mode });
    await sleep(600);
    const result = await send('Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression: `
      (async () => {
        for (let i=0; i<300; i++) {
          const v = document.querySelector('video'), notice = document.querySelector('main')?.dataset.notice;
          if ((v?.currentTime > 0 && !v.paused) || notice === 'failed' || notice === 'revoked')
            return { time: v?.currentTime || 0, notice, ready: v?.readyState || 0 };
          await new Promise(r => setTimeout(r, 100));
        }
        return { timeout: true };
      })()
    ` });
    const value = result.result?.result?.value;
    console.log(JSON.stringify({ mode, result: value, mediaRequests: counts.get(mode) || 0 }));
    const passed = ['success', 'recover', 'slow-heartbeat'].includes(mode) ? value?.time > 0 && !value.notice
      : mode === 'revoked' ? value?.notice === 'revoked' : value?.notice === 'failed';
    if (!passed) process.exitCode = 1;
  }
} finally {
  socket?.close(); child.kill(); await server.close(); await sleep(300);
  await rm(profile, { recursive: true, force: true }).catch(() => undefined);
}
