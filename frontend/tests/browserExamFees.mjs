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
const output = resolve(root, '../artifacts/exam-fees');
await mkdir(output, { recursive: true });
const profile = await mkdtemp(join(tmpdir(), 'jawaaf-fees-chrome-'));
const server = await createServer({ root, server: { host: '127.0.0.1', port: 0 } });
const fixture = await createServer({ configFile: false, root, cacheDir: join(profile, 'fixture-vite'), plugins: [react(), {
  name: 'certificate-test-fixture', enforce: 'pre',
  resolveId(source) { if (source === './idpAssets.generated.json') return '\0idp-test-fixture'; },
  load(id) {
    if (id === '\0idp-test-fixture') return 'export default ' + JSON.stringify({
      logo: '/image/pricing/idp-logo.png', certificate: '/image/pricing/jawaaf-journey.png',
      certificateSize: { width: 2172, height: 724 },
    });
  },
}], server: { host: '127.0.0.1', port: 0 } });
await server.listen(); await fixture.listen();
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
  const navigate = async base => { await send('Page.navigate', { url: base + 'pricing' }); await wait('#ielts-exam-fees-nepal'); await evaluate('document.fonts.ready.then(()=>true)'); };
  const capture = async name => {
    const clip = await evaluate(`(()=>{const r=document.querySelector('#ielts-exam-fees-nepal').getBoundingClientRect();return {x:0,y:Math.floor(r.top+scrollY),width:document.documentElement.clientWidth,height:Math.ceil(r.height),scale:1}})()`);
    await evaluate(`(()=>{const s=document.createElement('style');s.id='qa-hide-fixed';s.textContent='.jca-header,.hooty-launcher{visibility:hidden!important}';document.head.append(s)})()`);
    try {
      const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip });
      await writeFile(join(output, name + '.png'), Buffer.from(shot.data, 'base64'));
    } finally { await evaluate('document.getElementById("qa-hide-fixed")?.remove()'); }
  };
  await send('Runtime.enable'); await send('Page.enable');
  for (const [width, height] of [[1920,1080],[1710,1107],[1440,900],[1366,768],[1024,768],[768,1024],[430,932],[390,844],[360,800]]) {
    await size(width, height); await navigate(server.resolvedUrls.local[0]);
    await evaluate(`document.querySelector('#ielts-exam-fees-nepal').scrollIntoView({behavior:'instant',block:'start'})`); await sleep(950);
    const layout = await evaluate(`(()=>{const e=document.querySelector('#ielts-exam-fees-nepal');return {width:document.documentElement.scrollWidth,
      viewport:innerWidth,fees:[...e.querySelectorAll('tbody td')].map(x=>x.textContent),partner:!!e.querySelector('.ef-partner'),tables:e.querySelectorAll('table').length}})()`);
    assert.ok(layout.width <= layout.viewport, 'No overflow at ' + width);
    assert.deepEqual(layout.fees, ['NPR 39,500','NPR 39,500','NPR 39,500','NPR 39,500','NPR 32,000','NPR 25,000','NPR 14,000','NPR 21,000']);
    assert.equal(layout.tables, 2); assert.equal(layout.partner, false, 'Missing certificate stays hidden');
    if ([1440,390].includes(width)) await capture('fees-' + width);
  }
  // The existing journey photo is only a test image for the lightbox. It is never published as a certificate.
  for (const [width, height] of [[1440,900],[390,844]]) {
    await size(width, height); await navigate(fixture.resolvedUrls.local[0]);
    await evaluate(`document.querySelector('#ielts-exam-fees-nepal').scrollIntoView({behavior:'instant',block:'start'})`); await sleep(950);
    const layout = await evaluate(`(()=>{const e=document.querySelector('#ielts-exam-fees-nepal'), p=e.querySelector('.ef-partner-reveal'), img=e.querySelector('.ef-certificate-trigger img');
      return {width:document.documentElement.scrollWidth,viewport:innerWidth,divider:getComputedStyle(p,'::before').width,
      imageWidth:img.getBoundingClientRect().width,imageHeight:img.getBoundingClientRect().height,columns:getComputedStyle(e.querySelector('.ef-layout')).gridTemplateColumns.split(' ').length}})()`);
    assert.ok(layout.width <= layout.viewport); assert.equal(layout.columns, width < 768 ? 1 : 2);
    if (width === 1440) assert.equal(layout.divider, '1px');
    assert.ok(Math.abs(layout.imageWidth / layout.imageHeight - 3) < .03, 'Image keeps its proportions');
    await evaluate('document.querySelector(".ef-partner-reveal").scrollIntoView({behavior:"instant",block:"center"})');
    await sleep(950);
    await capture('test-fixture-layout-' + width);
    await evaluate('document.querySelector(".ef-certificate-trigger").click()');
    assert.ok(await evaluate('document.querySelector(".ef-lightbox").open'));
    assert.equal(await evaluate('document.body.style.overflow'), 'hidden');
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }); await sleep(300);
    assert.ok(await evaluate('!document.querySelector(".ef-lightbox").open && document.activeElement.matches(".ef-certificate-trigger")'));
    assert.equal(await evaluate('document.body.style.overflow'), '');
  }
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await navigate(fixture.resolvedUrls.local[0]);
  assert.equal(await evaluate('document.querySelectorAll(".ef-section [data-pending]").length'), 0);
  assert.deepEqual(errors, []);
  console.log('Exam fee layouts, missing assets, certificate lightbox and reduced motion passed.');
} finally {
  socket?.close(); chrome.kill(); await server.close(); await fixture.close();
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 });
}
