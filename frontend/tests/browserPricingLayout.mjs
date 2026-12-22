import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(root);
const output = resolve(root, '../artifacts/pricing-layout');
await mkdir(output, { recursive: true });
const profile = await mkdtemp(join(tmpdir(), 'jawaaf-fees-chrome-'));
const server = await createServer({ root, server: { host: '127.0.0.1', port: 0 } });
await server.listen();
const chrome = spawn(process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ['--headless', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
let socket;
try {
  let port;
  for (let i = 0; i < 150 && !port; i++) {
    try { port = (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]; }
    catch { await sleep(100); }
  }
  assert.ok(port, 'Chrome started');
  const target = await (await fetch('http://127.0.0.1:' + port + '/json/new?about:blank', { method: 'PUT' })).json();
  socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  let sequence = 0;
  const pending = new Map(), errors = [];
  socket.onmessage = event => {
    const message = JSON.parse(event.data);
    if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.text);
    if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') errors.push(message.params.args.map(a => a.value || a.description).join(' '));
    if (pending.has(message.id)) { pending.get(message.id)(message); pending.delete(message.id); }
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++sequence;
    pending.set(id, message => message.error ? reject(Error(message.error.message)) : resolve(message.result));
    socket.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async expression => {
    const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture: true });
    if (result.exceptionDetails) throw Error(result.exceptionDetails.text);
    return result.result?.value;
  };
  const wait = async selector => {
    for (let i = 0; i < 150; i++) {
      if (await evaluate('!!document.querySelector(' + JSON.stringify(selector) + ')')) return;
      await sleep(100);
    }
    throw Error('Missing ' + selector);
  };
  const size = (width, height) => send('Emulation.setDeviceMetricsOverride', { width, height, mobile: width < 768, deviceScaleFactor: 1 });
  const navigate = async () => { await send('Page.navigate', { url: server.resolvedUrls.local[0] + 'pricing' }); await wait('#online-pro'); await evaluate('document.fonts.ready.then(()=>true)'); };
  const capture = async name => {
    const clip = await evaluate(`(()=>{const a=document.querySelector('#online-pro').getBoundingClientRect(),b=document.querySelector('#premium-mentorship').getBoundingClientRect();return {x:0,y:Math.floor(a.top+scrollY),width:document.documentElement.clientWidth,height:Math.ceil(b.bottom-a.top),scale:1}})()`);
    const captureStyle = '.jca-header,.hooty-launcher{visibility:hidden!important}' +
      '#online-pro .jca-reveal-content,#premium-mentorship .jca-reveal-content{opacity:1!important;transform:none!important;clip-path:none!important;animation:none!important}' +
      (phase === 'before' ? '.pricing-page .ps-online-layout{grid-template-columns:minmax(0,40fr) minmax(0,60fr)!important}.pricing-page .ps-premium-layout{grid-template-columns:minmax(0,60fr) minmax(0,40fr)!important}.pricing-page .ps-online-layout > .ps-copy,.pricing-page .ps-premium-layout > .ps-photo-reveal{grid-column:1!important;grid-row:1!important}.pricing-page .ps-online-layout > .ps-preview-reveal,.pricing-page .ps-premium-layout > .ps-copy{grid-column:2!important;grid-row:1!important}' : '');
    await evaluate(`(()=>{const s=document.createElement('style');s.id='qa-hide-fixed';s.textContent=${JSON.stringify(captureStyle)};document.head.append(s)})()`);
    try {
      const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip });
      await writeFile(join(output, name + '.png'), Buffer.from(shot.data, 'base64'));
    } finally { await evaluate('document.getElementById("qa-hide-fixed")?.remove()'); }
  };
  await send('Runtime.enable'); await send('Page.enable');
  const phase = process.env.LAYOUT_PHASE || 'before';
  const measurements = {};
  for (const width of [1920,1536,1440,1280,1024,768,390]) {
    await size(width, 900); await navigate();
    await sleep(900);
    measurements[width] = await evaluate("(()=>{const rect=e=>{if(!e)return null;const r=e.getBoundingClientRect();return {x:r.x,w:r.width,h:r.height}};return {hero:document.querySelector('[role=tab][aria-selected=true]')?.textContent,onlineCopy:rect(document.querySelector('.ps-online .ps-copy')),onlineMedia:rect(document.querySelector('.ps-online .ps-preview-reveal')),onlineImage:rect(document.querySelector('.ps-online-preview img')),premiumCopy:rect(document.querySelector('.ps-premium .ps-copy')),premiumMedia:rect(document.querySelector('.ps-photo-reveal')),premiumImage:rect(document.querySelector('.ps-premium-photo img'))}})()");
    if ([1440,390].includes(width)) await capture(phase + '-' + width);
  }
  await writeFile(join(output, phase + '.json'), JSON.stringify(measurements, null, 2));
  if (phase === 'after') {
    await size(1440, 900); await navigate(); await sleep(900);
    assert.equal(await evaluate("document.querySelector('[role=tab][aria-selected=true]').textContent"), 'Mock tests');
    assert.equal(await evaluate("document.querySelector('.ps-online .ps-feature[aria-pressed=true] strong').textContent"), 'Recorded video lessons');
    for (const section of ['.ps-online', '.ps-premium']) {
      const sources = [];
      for (let i = 0; i < 4; i++) {
        await evaluate(`document.querySelectorAll('${section} .ps-feature')[${i}].click()`);
        await sleep(600);
        sources.push(await evaluate(`document.querySelector('${section} .ps-online-preview img, ${section} .ps-premium-photo img').getAttribute('src')`));
      }
      assert.equal(new Set(sources).size, 4, section + ' previews');
    }
  }

} finally {
  socket?.close(); chrome.kill(); await server.close(); 
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 });
}
