import { sendCourseHls } from '../src/utils/courseHls.js';
// Run with CHROME_BIN pointing to an installed Chrome executable.
import { createServer } from '../../frontend/node_modules/vite/dist/node/index.js';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

if (!process.env.CHROME_BIN) throw new Error('Set CHROME_BIN');
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const hlsDir = process.env.HLS_FIXTURE;
const segments = [];
function configureServer(server) {
  if (!hlsDir) return;
  server.middlewares.use('/video', async (req, res) => {
    const file = new URL(req.url, 'http://localhost').searchParams.get('hls');
    if (!file) {
      res.writeHead(302, { Location: '/images/home/Jawaaf-IELTS-Hero.mp4' });
      return res.end();
    }
    if (process.env.HLS_FAIL) { res.writeHead(404); return res.end(); }
    const response = {
      set: (name, value) => res.setHeader(name, value),
      type(value) { res.setHeader('Content-Type', value); return this; },
      send: body => res.end(body),
      sendStatus(code) { res.writeHead(code); res.end(); },
      redirect(code, url) { res.writeHead(code, { Location: url }); res.end(); },
    };
    await sendCourseHls(response, { base: '/cdn/' }, file, 'test', ({url}) => url,
      async url => new Response(await readFile(join(hlsDir, url.slice(5)))));
  });
  server.middlewares.use('/cdn', async (req, res) => {
    const name = req.url.slice(1);
    if (!/^(360|480|720)-\d{6}\.ts$/.test(name)) { res.writeHead(404); return res.end(); }
    segments.push(name);
    res.setHeader('Content-Type', 'video/mp2t');
    res.end(await readFile(join(hlsDir, name)));
  });
}
const server = await createServer({ plugins: [{ name: 'test-course-cdn', configureServer }], cacheDir: resolve('frontend/node_modules/.vite-fullscreen'), root: resolve('frontend'), server: { host: '127.0.0.1', port: 0 } });
await server.listen();
const profile = await mkdtemp(join(tmpdir(), 'jawaaf-fullscreen-'));
const chrome = spawn(process.env.CHROME_BIN, ['--headless', '--no-first-run', '--no-default-browser-check',
  '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore' });
let socket;
try {
  let port;
  for (let i = 0; i < 100 && !port; i++) {
    try { port = (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]; }
    catch { await sleep(100); }
  }
  if (!port) throw new Error('Chrome did not start');
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
  socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  let nextId = 0;
  const pending = new Map();
  socket.onmessage = event => {
    const message = JSON.parse(event.data);
    if (pending.has(message.id)) { pending.get(message.id)(message); pending.delete(message.id); }
  };
  const send = (method, params = {}) => new Promise(resolve => {
    const id = ++nextId; pending.set(id, resolve); socket.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async expression => (await send('Runtime.evaluate', { expression, returnByValue: true, userGesture: true })).result?.result?.value;
  if (process.env.HLS_MSE) {
    await send('Page.enable');
    await send('Page.addScriptToEvaluateOnNewDocument', { source: `
      const original = HTMLMediaElement.prototype.canPlayType;
      HTMLMediaElement.prototype.canPlayType = function(type) {
        return /mpegurl/i.test(type) ? '' : original.call(this, type);
      };
    ` });
  }
  await send('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148' });
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await send('Page.navigate', { url: server.resolvedUrls.local[0] + 'tests/fullscreenHarness.html' });
  for (let i = 0; i < 100 && !(await evaluate('!!document.querySelector(\'button[aria-label="Enter fullscreen"]\')')); i++) await sleep(100);
  await evaluate('document.querySelector(\'button[aria-label="Enter fullscreen"]\').click()');
  await sleep(300);
  const measure = `(()=>{const s=document.querySelector('.course-player-stage');
    const rect=e=>{if(!e)return null;const r=e.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,bottom:r.bottom,right:r.right}};
    return {modal:!!document.querySelector('dialog:modal'), native:!!document.fullscreenElement,
      stage:rect(s), media:rect(s.querySelector('.course-media-surface')),
      toolbar:rect(s.querySelector('.course-iframe-fullscreen, .course-controls')),
      transform:getComputedStyle(s).transform, viewport:[innerWidth,innerHeight]}})()`;
  const fits = r => r && r.stage.x >= -1 && r.stage.y >= -1 && r.stage.right <= r.viewport[0]+1
    && r.stage.bottom <= r.viewport[1]+1 && r.media.x >= -1 && r.media.y >= -1
    && r.media.right <= r.viewport[0]+1 && r.media.bottom <= r.viewport[1]+1;
  const portrait = await evaluate(measure);
  if (!portrait?.modal || portrait.transform === 'none' || !fits(portrait))
    throw new Error('Portrait landscape fullscreen failed: ' + JSON.stringify(portrait));
  await send('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 2, mobile: true });
  await sleep(200);
  const landscape = await evaluate(measure);
  if (!landscape?.modal || landscape.transform !== 'none' || !fits(landscape)) throw new Error('Landscape failed: ' + JSON.stringify(landscape));
  await evaluate('document.querySelector(\'button[aria-label="Exit fullscreen"]\').click()');
  await sleep(150);
  if (await evaluate('!!document.querySelector("dialog:modal")')) throw new Error('Fullscreen did not exit');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await send('Page.navigate', { url: server.resolvedUrls.local[0] + 'tests/fullscreenHarness.html?native' + (hlsDir ? '&hls' : '') });
  for (let i=0;i<100 && !(await evaluate('!!document.querySelector("video") && document.querySelector("video").readyState >= 2'));i++) await sleep(100);
  if (hlsDir) {
    const status = await evaluate('({src:document.querySelector("video").currentSrc, ready:document.querySelector("video").readyState})');
    console.log('HLS', status, segments);
    if (!status.ready || (process.env.HLS_FAIL ? !status.src.includes('/video?session=test') : (!segments.length || (process.env.HLS_MSE && !status.src.startsWith('blob:'))))) throw Error('Unexpected playback source');
  }
  const appearance = await evaluate(`(()=>{const v=document.querySelector('video'), c=document.querySelector('.course-controls');
    const r=v.getBoundingClientRect(), b=c.getBoundingClientRect();return {opacity:getComputedStyle(v).opacity,
      filter:getComputedStyle(v).filter, videoBottom:r.bottom, controlsTop:b.top, count:document.querySelectorAll('video').length}})()`);
  if (appearance.opacity !== '1' || appearance.filter !== 'none' || appearance.controlsTop < appearance.videoBottom-1 || appearance.count !== 1)
    throw new Error('Native video presentation failed: ' + JSON.stringify(appearance));
  for (const width of [320, 360, 375, 390, 393, 414, 430]) {
    await send('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 2, mobile: true });
    const fit = await evaluate(`(()=>{const row=document.querySelector('.course-controls-row').getBoundingClientRect();
      const end=document.querySelector('[aria-label="Enter fullscreen"]').getBoundingClientRect();
      const time=document.querySelector('.course-time').getBoundingClientRect();
      return {right:end.right<=row.right+1, time:time.right<=end.left+1, scroll:document.documentElement.scrollWidth<=innerWidth}})()`);
    if (!fit.right || !fit.time || !fit.scroll) throw new Error('Controls overflow at '+width+': '+JSON.stringify(fit));
  }
  if (process.env.SCREENSHOT_DIR) {
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    await writeFile(join(process.env.SCREENSHOT_DIR, 'course-inline.png'), Buffer.from(shot.result.data, 'base64'));
  }
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await evaluate(`window.originalVideo=document.querySelector('video'); window.originalVideo.muted=true; window.originalVideo.play()`);
  await sleep(350);
  for(let i=0;i<10;i++){
    await evaluate('document.querySelector(\'button[aria-label="Enter fullscreen"]\').click()');
    await sleep(80);
    if (!(await evaluate('document.querySelector("dialog").matches(":modal")'))) throw new Error('Enter failed');
    await evaluate('document.querySelector(\'button[aria-label="Exit fullscreen"]\').click()');
    await sleep(80);
  }
  const continuity = await evaluate(`({same:window.originalVideo===document.querySelector('video'),time:window.originalVideo.currentTime,
    playing:!window.originalVideo.paused,source:window.originalVideo.currentSrc})`);
  if (!continuity.same || !continuity.playing || continuity.time <= 0) throw new Error('Playback continuity failed: ' + JSON.stringify(continuity));
  await evaluate('window.originalVideo.pause(); document.querySelector(\'button[aria-label="Enter fullscreen"]\').click()');
  await sleep(100);
  if (process.env.SCREENSHOT_DIR) {
    await send('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 2, mobile: true });
    await sleep(100);
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    await writeFile(join(process.env.SCREENSHOT_DIR, 'course-landscape.png'), Buffer.from(shot.result.data, 'base64'));
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await sleep(100);
  }
  const range = await evaluate(`(()=>{const r=document.querySelector('input[type=range]').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
  for (const fraction of [0, .25, .5, .75, 1]) {
    const point = await evaluate(`(()=>{const r=document.querySelector('input[type=range]').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+4+(r.height-8)*${fraction}}})()`);
    await send('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...point});
    await send('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...point});
    await sleep(100);
    const actual = await evaluate('window.originalVideo.currentTime / window.originalVideo.duration');
    if (Math.abs(actual-fraction) > .07) throw new Error('Fullscreen seek failed: '+fraction+' got '+actual);
  }
  await evaluate('document.querySelector(\'button[aria-label="Exit fullscreen"]\').click()');
  if (hlsDir) console.log(segments);
  console.log(JSON.stringify({portrait,landscape,appearance,continuity,seek:'passed',cycles:10}));
} finally {
  socket?.close(); chrome.kill(); await server.close(); await sleep(300);
  await rm(profile, { recursive: true, force: true }).catch(() => undefined);
}
