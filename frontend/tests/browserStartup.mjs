import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';
import { preview } from 'vite';

const root = resolve(import.meta.dirname, '..');
process.chdir(root);
const profile = await mkdtemp(join(tmpdir(), 'jawaaf-benchmark-'));
// Run after npm run build, or set LOCAL=1 for the existing Vite dev server.
const server = process.env.LOCAL ? null : await preview({ preview: { host: '127.0.0.1', port: 0 } });
const base = server?.resolvedUrls.local[0] ?? 'http://127.0.0.1:5173/';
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
    if(message.method==='Runtime.exceptionThrown') console.log(message.params.exceptionDetails.exception?.description?.slice(0,500));
    if(message.method==='Network.responseReceived'&&message.params.response.status>=400)console.log(message.params.response.status,message.params.response.url.split('?')[0].slice(0,110));
    if (pending.has(message.id)) { pending.get(message.id)(message); pending.delete(message.id); }
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++sequence;
    const timeout = setTimeout(() => reject(Error('Timed out: '+method)), 20000);
    pending.set(id, message => {
      clearTimeout(timeout);
      if(message.error) reject(Error(message.error.message));
      else resolve(message.result);
    });
    socket.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async expression => {
    const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture: true });
    if (result.exceptionDetails) throw Error(result.exceptionDetails.text);
    return result.result?.value;
  };
  const wait = async expression => {
    for (let i = 0; i < 55; i++) {
      if (await evaluate(expression)) return;
      await sleep(100);
    }
    throw Error('Timed out: ' + expression + await evaluate('location.pathname + document.body.innerText.slice(0,90)'));
  };
  await send('Network.enable');
  await send('Network.setCacheDisabled',{cacheDisabled:true});
  const blocked = ['https://*', 'ws://*', 'wss://*'];
  await send('Network.setBlockedURLs', { urls: blocked });
  await send('Emulation.setDeviceMetricsOverride', {width:390,height:844,mobile:true,deviceScaleFactor:1});
  await send('Runtime.enable');
  for (const [path, text] of [['','Jawaaf'], ['login','Welcome back'], ['courses','Welcome back'], ['register','Create Account']]) {
    await send('Page.navigate', { url: base + path });
    await wait(`document.body.innerText.includes(${JSON.stringify(text)}) && !document.body.innerText.includes('Loading Jawaaf')`);
    assert.ok(await evaluate('!!document.querySelector("#root button, #root a")'));
    console.log('Rendered', path || '/');
  }
  if (server) {
    await send('Network.setBlockedURLs', { urls: [...blocked, '*LoginPage*.js'] });
    await send('Page.navigate', { url: base + 'login' });
    await wait('!!document.querySelector("#root [role=alert] button")');
    await send('Network.setBlockedURLs', { urls: blocked });
    await evaluate('document.querySelector("#root [role=alert] button").click()');
    await wait('document.body.innerText.includes("Welcome back")');
    console.log('Recovered after blocked login chunk');
  }
} finally {
  socket?.close();
  const stopped = new Promise(resolve => chrome.once('exit', resolve));
  chrome.kill();
  await stopped;
  if (server) await new Promise(resolve => server.httpServer.close(resolve));
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
}
