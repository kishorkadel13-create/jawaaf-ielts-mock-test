import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';
import { createServer, preview } from 'vite';

const root = resolve(import.meta.dirname, '..');
process.chdir(root);
const profile = await mkdtemp(join(tmpdir(), 'jawaaf-public-links-'));
const production = process.env.PUBLIC_LINK_PREVIEW === '1';
const server = production
  ? await preview({ root, preview: { host: '127.0.0.1', port: 0 } })
  : await createServer({ root, server: { host: '127.0.0.1', port: 0 } });
if (!production) await server.listen();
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
  assert.ok(port, 'Chrome started');
  const target = await (await fetch('http://127.0.0.1:' + port + '/json/new?about:blank', { method: 'PUT' })).json();
  socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  let sequence = 0;
  const pending = new Map();
  socket.onmessage = event => {
    const message = JSON.parse(event.data);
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
  const wait = async expression => {
    for (let i = 0; i < 150; i++) {
      if (await evaluate(expression)) return;
      await sleep(100);
    }
    throw Error('Timed out: ' + expression);
  };
  const navigate = async path => {
    await send('Page.navigate', { url: server.resolvedUrls.local[0].replace(/\/$/, '') + path });
    await wait('location.pathname === ' + JSON.stringify(path.split('?')[0]) + ' && !!document.querySelector(' + JSON.stringify(path === '/' ? '.jca-hero' : '#root') + ')');
  };
  const click = async selector => {
    await evaluate('document.querySelector(' + JSON.stringify(selector) + ').click()');
  };
  const size = (width, height) => send('Emulation.setDeviceMetricsOverride', { width, height, mobile: width < 768, deviceScaleFactor: 1 });
  const screenshot = async name => {
    if (!process.env.PUBLIC_LINK_SCREENSHOTS) return;
    await sleep(1800);
    await mkdir(process.env.PUBLIC_LINK_SCREENSHOTS, { recursive: true });
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    await writeFile(join(process.env.PUBLIC_LINK_SCREENSHOTS, name + '.png'), Buffer.from(shot.data, 'base64'));
  };
  const query = async (selector, property) => evaluate('document.querySelector(' + JSON.stringify(selector) + ')?.' + property);
  const exists = async selector => Boolean(await query(selector, 'outerHTML'));
  await send('Page.enable');
  await size(1440, 900);
  await navigate('/');
  assert.equal(await evaluate('document.title'), 'IELTS Preparation in Nepal | Online & Physical Classes – Jawaaf');
  assert.equal(await query('.jca-desktop-nav a[href="/computer-based-ielts-mock-test"]', 'textContent'), 'Mock Tests');
  assert.equal(await evaluate('document.querySelector(".jca-hero-cta").getAttribute("href")'), '/demo-exam');
  await send('Page.reload');
  await sleep(500);
  await wait('!!document.querySelector(".jca-hero") && document.title.startsWith("IELTS Preparation")');
  await evaluate('document.querySelector(".jca-hero-explore").focus()');
  assert.equal(await evaluate('document.activeElement.classList.contains("jca-hero-explore")'), true);
  await screenshot('home-desktop');
  await click('.jca-desktop-nav a[href="/computer-based-ielts-mock-test"]');
  await wait('location.pathname === "/computer-based-ielts-mock-test" && !!document.querySelector(".mock-hero") && document.title.startsWith("Free Computer-Based")');
  await click('.jca-desktop-nav a[href="/"]');
  await wait('location.pathname === "/" && !!document.querySelector(".jca-hero") && document.title.startsWith("IELTS Preparation")');
  await click('.jca-hero-explore');
  await wait('location.pathname === "/computer-based-ielts-mock-test" && !!document.querySelector(".mock-hero") && document.title.startsWith("Free Computer-Based")');
  await wait('!!document.querySelector(' + JSON.stringify('.jca-desktop-nav a.is-active[href="/computer-based-ielts-mock-test"]') + ')');
  assert.equal(await query('.jca-desktop-nav a.is-active[href="/computer-based-ielts-mock-test"]', 'textContent'), 'Mock Tests');
  assert.ok(await exists('a[href="/demo-exam"]'));
  await click('.jca-desktop-nav a[href="/pricing"]');
  await wait('location.pathname === "/pricing" && document.title.startsWith("IELTS Course Fee")');
  await wait('!!document.querySelector(".ps-hero")');
  await evaluate('history.back()');
  await wait('location.pathname === "/computer-based-ielts-mock-test" && !!document.querySelector(".mock-hero") && document.title.startsWith("Free Computer-Based")');
  await evaluate('history.forward()');
  await wait('location.pathname === "/pricing" && !!document.querySelector(".ps-hero") && document.title.startsWith("IELTS Course Fee")');
  await screenshot('pricing-desktop');
  await click('.ps-hero-device');
  await wait('!!document.querySelector(".ps-media-dialog[open]")');
  await click('.ps-media-dialog header button');
  await wait('!document.querySelector(".ps-media-dialog[open]")');
  await click('.ps-pass-dark');
  assert.equal(await evaluate('document.querySelector(".ps-pass-dark").getAttribute("aria-pressed")'), 'true');
  await click('.ps-feature-list .ps-feature');
  await click('.pricing-faq-toggle');
  assert.equal(await evaluate('document.querySelector(".pricing-faq-toggle").getAttribute("aria-expanded")'), 'true');
  await click('.jca-desktop-nav a[href="/"]');
  await wait('location.pathname === "/" && document.title.startsWith("IELTS Preparation")');
  for (const width of [320, 375, 390, 430, 768, 1024, 1280, 1440, 1920]) {
    await size(width, 900);
    await sleep(150);
    const layout = await evaluate('({width: document.documentElement.scrollWidth, viewport: innerWidth})');
    assert.ok(layout.width <= layout.viewport, 'Homepage horizontal overflow at ' + width + ': ' + JSON.stringify(layout));
  }
  await size(390, 844);
  await screenshot('home-mobile');
  await click('.jca-menu-trigger');
  assert.ok(await exists('.jca-mobile-panel a[href="/computer-based-ielts-mock-test"]'));
  await click('.jca-mobile-panel a[href="/computer-based-ielts-mock-test"]');
  await wait('location.pathname === "/computer-based-ielts-mock-test" && !document.querySelector(".jca-mobile-panel")');
  await click('.mock-primary[href="/demo-exam"]');
  await wait('location.pathname === "/demo-exam"');
  await wait('document.body.innerText.includes("Important Listening Test Instructions") || document.body.innerText.includes("Exam session needs reconnecting") || !!document.querySelector("[data-reading-workspace]")');
  console.log('Anonymous demo screen:', await evaluate('document.body.innerText.slice(0, 180)'));
  assert.equal(await evaluate('location.pathname'), '/demo-exam');
  for (const path of ['/pricing', '/features', '/ielts-classes-in-kathmandu']) {
    await send('Page.navigate', { url: server.resolvedUrls.local[0].replace(/\/$/, '') + path });
    await wait('location.pathname === ' + JSON.stringify(path) + ' && !!document.querySelector(".jca-footer")');
    for (const width of [320, 375, 390, 430, 768, 1024, 1280, 1440, 1920]) {
      await size(width, 900);
      await sleep(80);
      const layout = await evaluate('({width: document.documentElement.scrollWidth, viewport: innerWidth})');
      assert.ok(layout.width <= layout.viewport, path + ' horizontal overflow at ' + width + ': ' + JSON.stringify(layout));
    }
    assert.ok(await exists('.jca-footer a[href="/computer-based-ielts-mock-test"]'));
  }
  console.log('Public navigation, metadata, pricing controls, preview dialog, mobile menu, demo route and responsive layouts passed.');
} finally {
  socket?.close();
  const stopped = new Promise(resolve => chrome.once('exit', resolve));
  chrome.kill();
  await stopped;
  if (production) await new Promise(resolve => server.httpServer.close(resolve));
  else await server.close();
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
}
