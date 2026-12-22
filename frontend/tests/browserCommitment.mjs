import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const out = join(root, 'artifacts/commitment');
await mkdir(out, { recursive: true });
process.chdir(join(root, 'frontend'));
const { createServer } = await import('vite');
const server = await createServer({ server: { host: '127.0.0.1', port: 0 } });
await server.listen();
const profile = await mkdtemp(join(tmpdir(), 'jawaaf-general-chrome-'));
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
  const capture = async (name, selector, extra = 0) => {
    const clip = await evaluate(`(()=>{const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();
      const y=Math.max(0,Math.floor(r.top+scrollY)-${extra}); return {x:0,y,width:document.documentElement.clientWidth,height:Math.ceil(r.bottom+scrollY-y),scale:1}})()`);
    // Fixed navigation and the assistant otherwise appear midway through full-section captures.
    await evaluate(`(()=>{const s=document.createElement('style');s.id='qa-hide-fixed';s.textContent='.jca-header,.hooty-launcher{visibility:hidden!important}';document.head.append(s)})()`);
    try {
      const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip });
      await writeFile(join(out, name + '.png'), Buffer.from(shot.data, 'base64'));
    } finally { await evaluate('document.getElementById("qa-hide-fixed")?.remove()'); }
  };
  await send('Runtime.enable'); await send('Page.enable');
  const sizes = [[1920,1080],[1710,1107],[1440,900],[1366,768],[1024,768],[768,1024],[430,932],[390,844],[360,800]];
  for (const [width, height] of sizes) {
    await send('Emulation.setDeviceMetricsOverride', { width, height, mobile: width < 768, deviceScaleFactor: 1 });
    await send('Page.navigate', { url: server.resolvedUrls.local[0] + 'pricing' });
    await wait('#our-commitment');
    await evaluate('document.fonts.ready.then(()=>true)');
    if (width === 1440) {
      assert.ok(await evaluate('!!document.querySelector(".jc-timeline-reveal[data-pending]")'), 'Timeline waits for viewport');
      await evaluate('document.querySelector(".jc-timeline-area").scrollIntoView({behavior:"instant",block:"center"})');
      await sleep(160);
      const motion = await evaluate(`(()=>{const dots=[...document.querySelectorAll('.jc-dot')].map(e=>Number(getComputedStyle(e).opacity));
        return {dots,line:getComputedStyle(document.querySelector('.jc-timeline'),'::before').transform}})()`);
      assert.ok(motion.dots[0] > motion.dots[2], 'Milestones reveal in sequence');
      assert.notEqual(motion.line, 'matrix(1, 0, 0, 1, 0, 0)', 'Line is still drawing');
    }
    await evaluate(`(async()=>{const r=document.querySelector('#our-commitment').getBoundingClientRect(),
      top=r.top+scrollY, end=r.bottom+scrollY;for(let y=top;y<end;y+=innerHeight*.55){
        scrollTo({top:y,behavior:'instant'});await new Promise(r=>setTimeout(r,150));
      }return true})()`);
    await sleep(1100);
    await evaluate('document.querySelector(".jc-photo img").decode().then(()=>true)');
    await evaluate(`scrollTo({top:document.querySelector('#our-commitment').getBoundingClientRect().top+scrollY-100,behavior:'instant'})`);
    await sleep(200);
    const layout = await evaluate(`(()=>{const section=document.querySelector('#our-commitment'), img=section.querySelector('.jc-photo img'),
      timeline=section.querySelector('.jc-timeline'), grid=getComputedStyle(timeline), link=section.querySelector('a');
      return {width:document.documentElement.scrollWidth, viewport:innerWidth, display:grid.display,
      columns:grid.gridTemplateColumns.split(' ').length, count:timeline.children.length, headings:section.querySelectorAll('h2').length,
      pending:section.querySelectorAll('[data-pending]').length, image:img.naturalWidth, href:link.href, target:link.target,
      generalBefore:section.previousElementSibling?.id==='general-ielts'}})()`);
    assert.ok(layout.width <= layout.viewport, 'No horizontal overflow at ' + width);
    assert.equal(layout.display, width < 768 ? 'block' : 'grid');
    if (width >= 768) assert.equal(layout.columns, 3);
    assert.equal(layout.count, 3); assert.equal(layout.headings, 1); assert.equal(layout.image, 2172);
    assert.ok(layout.generalBefore, 'Section order at ' + width);
    const url = new URL(layout.href);
    assert.equal(url.origin + url.pathname, 'https://wa.me/9779861047646');
    assert.equal(url.searchParams.get('text'), 'Hello Sir, I am interested in IELTS preparation at Jawaaf. I would like to know more about your courses, personal guidance and which package would be suitable for me.');
    assert.equal(layout.target, '_blank');
    assert.equal(layout.pending, 0, 'All features revealed at ' + width);
    console.log(width, layout);
    if ([1440,390].includes(width)) await capture('commitment-' + width, '#our-commitment');
    if (width === 1440) {
      await capture('general-to-commitment', '#our-commitment .jc-banner', 220);
      await capture('photograph-and-heading', '.jc-banner');
      await capture('timeline', '.jc-timeline-area');
    }
  }
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await send('Page.navigate', { url: server.resolvedUrls.local[0] + 'pricing' }); await wait('#our-commitment');
  assert.equal(await evaluate('document.querySelectorAll(".jc-commitment [data-pending]").length'), 0);
  assert.deepEqual(errors, []);
} finally {
  socket?.close(); chrome.kill(); await server.close();
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 });
}
