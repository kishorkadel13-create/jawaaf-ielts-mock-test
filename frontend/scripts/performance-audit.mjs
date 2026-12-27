import { spawn } from 'node:child_process';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { preview } from 'vite';

const root = resolve(import.meta.dirname, '..');
const output = process.argv[2] || '/tmp/jawaaf-performance.json';
const mode = process.env.PERF_MODE || 'mobile';
const repeats = Number(process.env.PERF_RUNS || 1);
const paths = (process.env.PERF_PATHS || '/,/pricing,/computer-based-ielts-mock-test,/features,/ielts-classes-in-kathmandu,/best-online-ielts-classes-nepal,/demo-exam').split(',');
const profile = await mkdtemp(join(tmpdir(), 'jawaaf-perf-'));
const server = await preview({ root, preview: { host: '127.0.0.1', port: 0 } });
const chrome = spawn(process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ['--headless', '--no-first-run', '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
let socket;
try {
  let port;
  for (let i = 0; i < 150 && !port; i++) {
    try { port = (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]; } catch { await sleep(100); }
  }
  if (!port) throw Error('Chrome failed to start');
  const target = await (await fetch('http://127.0.0.1:' + port + '/json/new?about:blank', { method: 'PUT' })).json();
  socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  let seq = 0;
  const pending = new Map();
  socket.onmessage = event => {
    const msg = JSON.parse(event.data);
    if (pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, msg => msg.error ? reject(Error(msg.error.message)) : resolve(msg.result));
    socket.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async expression => {
    const res = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (res.exceptionDetails) throw Error(res.exceptionDetails.text);
    return res.result?.value;
  };
  await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
  const mobile = mode === 'mobile';
  await send('Emulation.setDeviceMetricsOverride', { width: mobile ? 390 : 1440, height: mobile ? 844 : 900, deviceScaleFactor: 1, mobile });
  await send('Emulation.setCPUThrottlingRate', { rate: mobile ? 4 : 1 });
  await send('Network.emulateNetworkConditions', { offline: false, latency: mobile ? 150 : 0, downloadThroughput: mobile ? 200000 : -1, uploadThroughput: mobile ? 93750 : -1 });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `
    window.__perf = { lcp: null, cls: 0, tasks: [], shifts: [] };
    for (const type of ['largest-contentful-paint', 'layout-shift', 'longtask']) {
      try { new PerformanceObserver(list => {
        for (const e of list.getEntries()) {
          if (type === 'largest-contentful-paint') window.__perf.lcp = { time: e.startTime, element: e.element?.tagName, id: e.element?.id, url: e.url };
          if (type === 'layout-shift' && !e.hadRecentInput) { window.__perf.cls += e.value; window.__perf.shifts.push(e.value); }
          if (type === 'longtask') window.__perf.tasks.push({ start: e.startTime, duration: e.duration });
        }
      }).observe({ type, buffered: true }); } catch {}
    }` });
  const base = server.resolvedUrls.local[0].replace(/\/$/, '');
  const results = [];
  for (const path of paths) for (let run = 1; run <= repeats; run++) {
    await send('Network.clearBrowserCache');
    for (const cache of ['cold', 'warm']) {
      await send('Page.navigate', { url: base + path });
      for (let i = 0; i < 200; i++) {
        await sleep(100);
        try { if (await evaluate('location.href === ' + JSON.stringify(base + path) + ' && document.readyState === "complete"')) break; } catch {}
      }
      await sleep(3500);
      const metrics = await evaluate(`(() => {
        const nav = performance.getEntriesByType('navigation')[0];
        const resources = performance.getEntriesByType('resource');
        const kind = e => /\\.(js|mjs)(\\?|$)/.test(e.name) ? 'js' : /\\.css(\\?|$)/.test(e.name) ? 'css' : /\\.(mp4|webm)(\\?|$)/.test(e.name) ? 'video' : /\\.(woff2?|ttf|otf)(\\?|$)/.test(e.name) ? 'font' : /\\.(png|jpe?g|webp|avif|svg|gif)(\\?|$)/.test(e.name) ? 'image' : 'other';
        const bytes = { html: nav?.transferSize || 0, js: 0, css: 0, video: 0, font: 0, image: 0, other: 0 };
        for (const e of resources) bytes[kind(e)] += e.transferSize;
        const tasks = window.__perf?.tasks || [];
        return { bytes, requests: resources.length + 1, fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime,
          lcp: window.__perf?.lcp, cls: window.__perf?.cls, longTaskMs: tasks.reduce((a,t)=>a+t.duration,0),
          tbtDiagnosticMs: tasks.reduce((a,t)=>a+Math.max(0,t.duration-50),0),
          blocking: resources.filter(e=>e.renderBlockingStatus === 'blocking').map(e=>e.name),
          largest: resources.map(e=>({url:e.name,bytes:e.transferSize})).sort((a,b)=>b.bytes-a.bytes).slice(0,8) };
      })()`);
      results.push({ path, run, cache, ...metrics });
      await writeFile(output, JSON.stringify({ config: { mode, repeats, viewport: mobile ? '390x844' : '1440x900', cpuRate: mobile ? 4 : 1, latencyMs: mobile ? 150 : 0, downloadBytesPerSecond: mobile ? 200000 : -1, observationAfterLoadMs: 3500, host: 'local Vite production preview' }, results }, null, 2));
      console.log(path, mode, run, cache, 'LCP', Math.round(metrics.lcp?.time || 0), 'bytes', Object.values(metrics.bytes).reduce((a,b)=>a+b,0));
    }
  }
  await writeFile(output, JSON.stringify({ config: { mode, repeats, viewport: mode === 'mobile' ? '390x844' : '1440x900', cpuRate: mode === 'mobile' ? 4 : 1, latencyMs: mode === 'mobile' ? 150 : 0, downloadBytesPerSecond: mode === 'mobile' ? 200000 : -1, observationAfterLoadMs: 3500, host: 'local Vite production preview' }, results }, null, 2));
} finally {
  socket?.close();
  const stopped = new Promise(resolve => chrome.once('exit', resolve)); chrome.kill(); await stopped;
  await new Promise(resolve => server.httpServer.close(resolve));
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
}
