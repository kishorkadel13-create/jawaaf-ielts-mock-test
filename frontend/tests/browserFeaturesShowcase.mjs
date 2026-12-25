import { spawn } from 'node:child_process';
import { readFile, writeFile, mkdtemp, mkdir, rm } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({ server: { host: '127.0.0.1', port: 5198 } });
await server.listen();
const output = resolve('../artifacts/features-showcase');
await mkdir(output, { recursive: true });
const profile = await mkdtemp('/private/tmp/showcase-');
const chrome = spawn(process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ['--headless', '--no-first-run', '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
let socket;
try {
  let port;
  for (let i = 0; i < 150 && !port; i++) {
    try { port = (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]; }
    catch { await sleep(100); }
  }
  assert(port, 'Chrome did not start');
  const pages = await (await fetch('http://127.0.0.1:' + port + '/json')).json();
  socket = new WebSocket(pages.find(page => page.type === 'page').webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  let sequence = 0;
  const pending = new Map(), errors = [];
  socket.onmessage = event => {
    const message = JSON.parse(event.data);
    if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.text);
    if (pending.has(message.id)) { pending.get(message.id)(message); pending.delete(message.id); }
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++sequence;
    pending.set(id, message => message.error ? reject(Error(message.error.message)) : resolve(message.result));
    socket.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async expression => {
    const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) throw Error(result.exceptionDetails.text);
    return result.result.value;
  };
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Page.navigate', { url: server.resolvedUrls.local[0] + 'features' });
  for (let i = 0; i < 150 && !(await evaluate('!!document.querySelector(".features-showcase")')); i++) await sleep(100);
  assert(await evaluate('!!document.querySelector(".features-showcase")'));
  for (const [width, height] of [[1920,1080],[1680,1050],[1536,864],[1440,900],[1366,768],[1280,800],[768,1024],[390,844],[375,812]]) {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await evaluate('document.querySelector(".fs-recent-image").scrollIntoView({behavior:"instant",block:"center"}); true');
    await sleep(800);
    const metrics = await evaluate(`(()=>{const s=document.querySelector('.features-showcase');return {
      width:document.documentElement.clientWidth, scrollWidth:document.documentElement.scrollWidth,
      cards:[...s.querySelectorAll('.fs-cards article')].map(e=>Math.round(e.getBoundingClientRect().height)),
      images:[...s.querySelectorAll('img')].map(i=>i.naturalWidth)
    }})()`);
    assert(metrics.scrollWidth <= metrics.width, 'Horizontal overflow at ' + width);
    assert(metrics.images.every(Boolean), 'Image missing at ' + width);
    if (width >= 768) assert.equal(...metrics.cards, 'Unequal cards at ' + width);
    console.log(width, height, metrics);
    if (width >= 1024 || width === 390) {
      await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
      await evaluate(`(()=>{const s=document.querySelector('.features-showcase');window.scrollTo({top:s.getBoundingClientRect().top+scrollY-72,behavior:'instant'});return true})()`);
      await sleep(700);
      const layout = await evaluate(`(()=>{const s=document.querySelector('.features-showcase'), rect=e=>e.getBoundingClientRect(), n=rect(document.querySelector('.jca-header')), r=rect(s), a=rect(s.querySelector('.fs-recorded')), b=rect(s.querySelector('.fs-practice')), c=rect(s.querySelector('.fs-recent'));return {viewport:innerHeight,navbar:n.height,available:innerHeight-n.height,section:r.height,recorded:a.height,bottom:b.height,otherBottom:c.height,gutter:a.left,sectionBottom:r.bottom,overflow:Math.max(0,r.bottom-innerHeight),ctaVisible:[...s.querySelectorAll('.fs-link')].every(e=>rect(e).bottom<=innerHeight),images:[...s.querySelectorAll('img')].map(e=>({loaded:e.complete&&e.naturalWidth>0,fit:getComputedStyle(e).objectFit}))}})()`);
      console.log('Layout', width, height, layout);
      if (![1920, 1440, 1366, 390].includes(width)) {
        await send('Emulation.setEmulatedMedia', { features: [] });
        continue;
      }
      const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
      await writeFile(join(output, width + 'x' + height + '.png'), Buffer.from(shot.data, 'base64'));
      await send('Emulation.setEmulatedMedia', { features: [] });
    }
  }
  assert.deepEqual(errors, []);
} finally {
  socket?.close(); chrome.kill(); await server.close(); await sleep(300);
  await rm(profile, { recursive: true, force: true }).catch(() => {});
}
