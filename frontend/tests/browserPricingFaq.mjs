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
const output = resolve(root, '../artifacts/pricing-faq');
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
  const navigate = async () => { await send('Page.navigate', { url: server.resolvedUrls.local[0] + 'pricing' }); await wait('#pricing-faq'); await evaluate('document.fonts.ready.then(()=>true)'); };
  const capture = async name => {
    const clip = await evaluate(`(()=>{const r=document.querySelector('#pricing-faq').getBoundingClientRect();return {x:0,y:Math.floor(r.top+scrollY),width:document.documentElement.clientWidth,height:Math.ceil(r.height),scale:1}})()`);
    await evaluate(`(()=>{const s=document.createElement('style');s.id='qa-hide-fixed';s.textContent='.jca-header,.hooty-launcher{visibility:hidden!important}';document.head.append(s)})()`);
    try {
      const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip });
      await writeFile(join(output, name + '.png'), Buffer.from(shot.data, 'base64'));
    } finally { await evaluate('document.getElementById("qa-hide-fixed")?.remove()'); }
  };
  await send('Runtime.enable'); await send('Page.enable');
  for (const [width, height] of [[1920,1080],[1536,960],[1440,900],[1280,800],[1024,768],[768,1024],[430,932],[390,844],[375,812]]) {
    await size(width, height); await navigate();
    await evaluate(`document.querySelector('#pricing-faq').scrollIntoView({behavior:'instant',block:'start'})`); await sleep(850);
    const layout = await evaluate(`(()=>{const e=document.querySelector('#pricing-faq');return {width:document.documentElement.scrollWidth,viewport:innerWidth,open:e.querySelectorAll('details[open]').length,hidden:e.querySelector('.pricing-faq-extra').inert,rows:e.querySelectorAll('details').length}})()`);
    assert.ok(layout.width <= layout.viewport, 'No overflow at ' + width);
    assert.equal(layout.open, 1); assert.ok(layout.hidden); assert.ok(layout.rows > 7);
    if ([1440,390].includes(width)) await capture('faq-' + width);
    await evaluate('document.querySelector(".pricing-faq-toggle").click()'); await sleep(400);
    assert.equal(await evaluate('document.querySelector(".pricing-faq-extra").inert'), false);
    await evaluate('document.querySelector(".pricing-faq-toggle").click()'); await sleep(400);
    assert.equal(await evaluate('document.querySelector(".pricing-faq-extra").inert'), true);
  }
  assert.deepEqual(errors, []);
  console.log('Pricing FAQ responsive layouts, initial state and expansion passed.');
} finally {
  socket?.close(); chrome.kill(); await server.close(); 
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 });
}
