import { spawn } from 'node:child_process';
import { readFile, writeFile, mkdtemp, rm, mkdir } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(root);
const output = resolve(root, '../artifacts/features-hero');
await mkdir(output, { recursive: true });
const server = await createServer({ root, server: { host: '127.0.0.1', port: 0 } });
await server.listen();
const profile = await mkdtemp(join('/private/tmp', 'features-qa-'));
const chrome = spawn(process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ['--headless', '--no-first-run', '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let socket;
try {
  let port;
  for (let i = 0; i < 150 && !port; i++) {
    try { port = (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]; } catch { await sleep(100); }
  }
  if (!port) throw Error('Chrome did not start');
  const pages = await (await fetch('http://127.0.0.1:' + port + '/json')).json();
  socket = new WebSocket(pages.find(p => p.type === 'page').webSocketDebuggerUrl);
  await new Promise((r, j) => { socket.onopen = r; socket.onerror = j; });
  let seq = 0;
  const pending = new Map();
  const mediaRequests = [];
  socket.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.method === 'Network.requestWillBeSent' && /Jawaaf-Glide.*\.mp4/.test(m.params.request.url)) mediaRequests.push(m.params.request.url);
    if (pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  };
  const send = (method, params = {}) => new Promise((r, j) => {
    const id = ++seq;
    pending.set(id, m => m.error ? j(Error(m.error.message)) : r(m.result));
    socket.send(JSON.stringify({ id, method, params }));
  });
  const ev = async expression => {
    const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) throw Error(result.exceptionDetails.text);
    return result.result?.value;
  };
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Network.enable');
  const size = async (width, height, mobile) => {
    await send('Emulation.setDeviceMetricsOverride', { width, height, mobile, deviceScaleFactor: 1 });
    await sleep(150);
  };
  const url = server.resolvedUrls.local[0] + 'features';
  await size(1440, 900, false);
  await send('Page.navigate', { url });
  for (let i = 0; i < 150 && !(await ev('!!document.querySelector(".fh-player")')); i++) await sleep(100);
  assert(await ev('!!document.querySelector(".fh-player")'), 'Hero did not render');
  const shot = async name => {
    const data = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    await writeFile(join(output, name + '.png'), Buffer.from(data.data, 'base64'));
  };
  for (const [width, height, mobile] of [[320,740,true],[360,780,true],[375,812,true],[390,844,true],[414,896,true],[430,932,true],[768,1024,false],[820,1100,false],[1024,768,false],[1280,720,false],[1366,768,false],[1440,800,false],[1536,900,false],[1920,1080,false]]) {
    await size(width, height, mobile);
    await sleep(250);
    const metrics = await ev('({width:innerWidth, scroll:document.documentElement.scrollWidth, videos:document.querySelectorAll(".fh-player video").length})');
    assert(metrics.scroll <= width, 'Horizontal overflow at ' + width + ': ' + metrics.scroll);
    assert.equal(metrics.videos, 1);
    if ([360,390,768,1024,1366,1440].includes(width)) {
      await sleep(1050);
      await shot(width + 'px');
    }
    console.log(width, metrics);
  }
  await size(1440, 900, false);
  for (let i = 0; i < 150 && !(await ev('document.querySelector(".fh-player video").readyState >= 2')); i++) await sleep(100);
  const media = await ev('(()=>{const v=document.querySelector(".fh-player video");return {ready:v.readyState,muted:v.muted,inline:v.playsInline,loop:v.loop,paused:v.paused,src:v.currentSrc,duration:v.duration}})()');
  console.log('Playback', media);
  assert(media.ready >= 2 && media.muted && media.inline && media.loop);
  await ev('document.querySelector(".fh-controls button")?.click()');
  assert(await ev('document.querySelector(".fh-player video").paused'));
  await ev('document.querySelector(".fh-controls button")?.click()');
  await sleep(300);
  assert(!(await ev('document.querySelector(".fh-player video").paused')), 'Resume failed');
  await ev('document.querySelector(".fh-player video").currentTime=5');
  await sleep(300);
  assert((await ev('document.querySelector(".fh-player video").currentTime')) >= 5, 'Seek failed');
  await ev('window.scrollTo(0, document.body.scrollHeight)');
  await sleep(400);
  assert(await ev('document.querySelector(".fh-player video").paused'), 'Offscreen playback did not pause');
  await ev('window.scrollTo(0, 0)');
  await sleep(400);
  assert(!(await ev('document.querySelector(".fh-player video").paused')), 'Visible playback did not resume');
  await ev('document.querySelector(".fh-controls button:last-child")?.click()');
  await sleep(200);
  assert(await ev('!!document.fullscreenElement || !!document.querySelector(".fh-expanded")'), 'Fullscreen fallback failed');
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  console.log('Reduced motion', await ev('getComputedStyle(document.querySelector(".fh-video-entry")).animationDuration'));
  console.log('Desktop media requests', [...new Set(mediaRequests)]);
  await size(390, 844, true);
  mediaRequests.length = 0;
  await send('Emulation.setEmulatedMedia', { features: [] });
  await send('Page.navigate', { url });
  await sleep(700);
  for (let i = 0; i < 150 && !(await ev('!!document.querySelector(".fh-player video")?.getAttribute("src")')); i++) await sleep(100);
  const mobileSource = await ev('document.querySelector(".fh-player video").getAttribute("src")');
  assert(mobileSource.includes('Glide-Mobile'), 'Incorrect mobile source');
  console.log('Mobile source', mobileSource, 'requests', [...new Set(mediaRequests)]);
} finally {
  socket?.close(); chrome.kill(); await server.close(); await sleep(300);
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
