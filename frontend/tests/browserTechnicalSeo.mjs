import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';
import { publicSeoRoutes, canonicalUrl } from '../scripts/public-seo-routes.mjs';
import { socialPreviews, brandPreview } from '../src/data/socialSeo.js';
import { preview } from 'vite';

const root = resolve(import.meta.dirname, '..');
process.chdir(root);
const profile = await mkdtemp(join(tmpdir(), 'jawaaf-public-links-'));
const server = await preview({ root, preview: { host: '127.0.0.1', port: 0 } });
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
  const runtimeErrors = [];
  socket.onmessage = event => {
    const message = JSON.parse(event.data);
    if (message.method === 'Runtime.exceptionThrown') {
      runtimeErrors.push(message.params.exceptionDetails.text);
    }
    if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
      const messageText = message.params.args.map(arg => arg.value || arg.description || '').join(' ');
      if (/hydration|hydrating|did not match|duplicate key/i.test(messageText)) runtimeErrors.push(messageText);
    }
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
  const size = (width, height) => send('Emulation.setDeviceMetricsOverride', { width, height, mobile: width < 768, deviceScaleFactor: 1 });
  await send('Page.enable');
  await send('Runtime.enable');
  const base = server.resolvedUrls.local[0].replace(/\/$/, '');
  for (const preview of [...Object.values(socialPreviews), brandPreview]) {
    const response = await fetch(base + preview.file);
    assert.equal(response.status, 200, preview.file);
    assert.match(response.headers.get('content-type') || '', /image\/jpeg/, preview.file);
  }
  const priorities = ['/', '/pricing', '/features', '/computer-based-ielts-mock-test', '/about-us', '/contact',
    '/ielts-classes-in-kathmandu', '/ielts-classes-in-putalisadak', '/best-online-ielts-classes-nepal',
    '/ielts-reading-practice-test', '/ielts-listening-practice-test', '/ielts-writing-practice-evaluation',
    '/ielts-speaking-practice-mock-test'];
  for (const route of publicSeoRoutes) {
    const response = await fetch(base + route.path);
    assert.equal(response.status, 200, 'HTTP ' + route.path);
    const html = await response.text();
    assert.ok(html.includes('href="' + canonicalUrl(route.path) + '"'), 'Initial canonical ' + route.path);
    const initialTitle = html.match(/<title[^>]*>(.*?)<\/title>/)?.[1];
    assert.ok(initialTitle, 'Initial title ' + route.path);
    if (!priorities.includes(route.path)) continue;
    await send('Page.navigate', { url: base + route.path });
    await wait('location.pathname === ' + JSON.stringify(route.path) +
      " && !!document.querySelector(\"title:not([data-page-seo])\") && !!document.querySelector(\"link[rel=canonical]:not([data-page-seo])\")");
    await sleep(150);
    const meta = await evaluate(`({title: document.title, canonical: [...document.querySelectorAll('link[rel=canonical]')].map(x=>x.href), descriptions: document.querySelectorAll('meta[name=description]').length, headings: document.querySelectorAll('h1').length,
      images: [...document.querySelectorAll('meta[property="og:image"]')].map(x=>x.content),
      orgs: [...document.querySelectorAll('script[type="application/ld+json"]')].flatMap(x=>{const s=JSON.parse(x.textContent); return s['@graph'] || [s]}).filter(x=>[x['@type']].flat().includes('EducationalOrganization')).length})`);
    assert.deepEqual(meta.images, ['https://jawaafielts.com' + (socialPreviews[route.path] || brandPreview).file], 'Rendered social image ' + route.path);
    assert.equal(meta.orgs, 1, 'Rendered organization ' + route.path);
    assert.deepEqual(meta.canonical, [canonicalUrl(route.path)], 'Rendered canonical ' + route.path);
    assert.equal(meta.title, initialTitle.replace(/&amp;/g, '&').replace(/&#x27;/g, "'"), 'Rendered title ' + route.path);
    assert.equal(meta.descriptions, 1, 'Rendered description ' + route.path);
    assert.equal(meta.headings, 1, 'Rendered heading ' + route.path);
    for (const width of [320, 375, 390, 430, 768, 1280, 1440]) {
      await size(width, 900);
      await sleep(60);
      const layout = await evaluate('({width:document.documentElement.scrollWidth, viewport:innerWidth})');
      assert.ok(layout.width <= layout.viewport, 'Overflow ' + route.path + ' at ' + width);
    }
    console.log(route.path, 'initial:', initialTitle, 'rendered:', meta.title);
  }
  await size(1440, 900);
  await send('Page.navigate', { url: base + '/' });
  await wait(`!!document.querySelector('.jca-desktop-nav a[href="/pricing"]') && !!document.querySelector('title:not([data-page-seo])') && document.title.startsWith("IELTS Preparation")`);
  for (const path of ['/pricing', '/computer-based-ielts-mock-test', '/features', '/']) {
    await wait(`!!document.querySelector('header a[href="${path}"]')`);
    await evaluate(`document.querySelector('header a[href="${path}"]').click()`);
    await wait('location.pathname === ' + JSON.stringify(path) +
      ' && document.querySelector("link[rel=canonical]:not([data-page-seo])")?.href === ' + JSON.stringify(canonicalUrl(path)));
  }
  await evaluate('history.back()');
  await wait('location.pathname === "/features" && document.querySelector("link[rel=canonical]:not([data-page-seo])")?.href === "https://jawaafielts.com/features"');
  await evaluate('history.forward()');
  await wait('location.pathname === "/" && document.querySelector("link[rel=canonical]:not([data-page-seo])")?.href === "https://jawaafielts.com/"');
  assert.deepEqual(runtimeErrors, [], 'Browser runtime or hydration errors');
  for (const resource of ['/sitemap.xml', '/robots.txt']) {
    const response = await fetch(base + resource);
    assert.equal(response.status, 200, resource);
    assert.ok((await response.text()).includes('https://jawaafielts.com/'), resource);
  }
  console.log('Public initial HTML, rendered metadata and responsive widths passed.');
} finally {
  socket?.close();
  const stopped = new Promise(resolve => chrome.once('exit', resolve));
  chrome.kill();
  await stopped;
  await new Promise(resolve => server.httpServer.close(resolve));
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
}
