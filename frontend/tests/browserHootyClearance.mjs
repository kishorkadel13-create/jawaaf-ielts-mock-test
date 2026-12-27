import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const root = resolve(import.meta.dirname, '..');
process.chdir(root);
const profile = await mkdtemp(join(tmpdir(), 'jawaaf-hooty-'));
const server = await createServer({ root, server: { host: '127.0.0.1', port: 0 } });
await server.listen();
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
    for (let i = 0; i < 55; i++) {
      if (await evaluate(expression)) return;
      await sleep(100);
    }
    throw Error('Timed out: ' + expression + await evaluate('location.pathname + document.body.innerText.slice(0,90)'));
  };
  const navigate = async path => {
    await send('Page.navigate', { url: server.resolvedUrls.local[0].replace(/\/$/, '') + path });
    await wait('location.pathname === ' + JSON.stringify(path) + ' && !!document.querySelector("#root")');
  };
  const size = (width, height) => send('Emulation.setDeviceMetricsOverride', { width, height, mobile: width < 768, deviceScaleFactor: 1 });
  await send('Network.enable');
  await send('Network.setBlockedURLs', { urls: ['https://*'] });
  await send('Emulation.setEmulatedMedia', { features: [{name:'prefers-reduced-motion', value:'reduce'}] });
  for (const path of ['/login', '/pricing']) {
    await navigate(path);
    await wait('!!document.querySelector(".hooty-speech-bubble")');
    await wait(path === '/login' ? '!!document.querySelector("input")' : '!!document.querySelector(".pricing-page")');
    // Isolate the real launcher from page-specific CTAs, then add known obstacles.
    await evaluate(`{
      window.launcher = document.querySelector('.hooty-launcher');
      for (const sibling of launcher.parentElement.children) if (sibling !== launcher) sibling.inert = true;
      window.box = document.createElement('div');
      document.body.append(box);
      window.place = (element, target) => {
        const r = target.getBoundingClientRect();
        element.style.cssText = 'position:fixed;z-index:89;width:40px;height:30px;left:' + (r.left+r.width/2-20) + 'px;top:' + (r.top+r.height/2-15) + 'px';
      };
      window.launcherVisible = () => getComputedStyle(launcher).visibility === 'visible';
    }`);
    for (const [width,height] of [[1280,800],[390,844]]) {
      await size(width,height);
      await sleep(250);
      await wait('launcherVisible()');
      const original = await evaluate('[launcher.offsetWidth,launcher.offsetHeight]');
      if (path === '/login') assert.deepEqual(original, width === 1280 ? [132,146] : [86,96]);
      await evaluate(`box.innerHTML='<a href="#fixture">link</a>';place(box.firstChild, launcher)`);
      await wait('!launcherVisible()');
      assert.ok(await evaluate(`(() => {
        const r = box.firstChild.getBoundingClientRect();
        const hit = document.elementFromPoint(r.left + 10, r.top + 10);
        if (hit !== box.firstChild) return false;
        hit.click();
        return true;
      })()`));
      assert.equal(await evaluate('location.hash'), '#fixture');
      await evaluate('box.replaceChildren()');
      await wait('launcherVisible()');
      await evaluate(`box.innerHTML='<button>Go</button>';place(box.firstChild,launcher.querySelector('.hooty-speech-bubble'))`);
      await wait('!launcherVisible()');
      await evaluate(`box.innerHTML='<div style="height:100px"></div><input style="height:24px;width:30px"><div style="height:100px"></div>';
        place(box, launcher);box.style.overflow='auto'`);
      await wait('launcherVisible()');
      await evaluate('box.scrollTop=100');
      await wait('!launcherVisible()');
      await evaluate('box.scrollTop=0');
      await wait('launcherVisible()');
      assert.deepEqual(await evaluate('[launcher.offsetWidth,launcher.offsetHeight]'), original);
      await evaluate('box.replaceChildren();box.removeAttribute("style")');
      console.log(path,width,height,original,'passed');
    }
  }
  // Exercise the actual course layout using local sample lessons.
  await size(1280,800);
  await navigate('/pricing');
  await wait('!!document.querySelector(".pricing-page")');
  await evaluate(`(async () => {
    const {useAuthStore} = await import('/src/store/authStore.js');
    const {api} = await import('/src/services/api.js');
    const student = {id:'fixture',role:'student',email_confirmed_at:'2025-01-01',email:'sample@example.invalid',full_name:'Sample',has_full_access:true};
    const lessons = Array.from({length:22}, (_,i) => ({
      id:String(i+1), title:'Writing Task 1 – Class 01: Introduction & Overview',
      notes:'Sample notes', is_published:true, duration_minutes:47,
      progress:{completed:true,watched_seconds:0},video_url:'/images/home/Jawaaf-IELTS-Hero.mp4'
    }));
    api.get = async url => ({data:url==='/courses'?[{id:'1',slug:'writing-task-1',title:'Writing Task 1',lessons}]:[]});
    for (const m of ['post','delete','patch','put']) api[m]=async()=>({data:{}});
    useAuthStore.setState({user:student,profile:student,isAuthenticated:true,isLoading:false,hasInitialized:true,token:null});
    history.pushState({},'', '/courses?section=writing-task-1');
    dispatchEvent(new PopStateEvent('popstate'));
  })()`);
  await wait('!!document.querySelector(".cinema-tabs")');
  await sleep(3200);
  for (const [width,height] of [[1280,800],[390,844]]) {
    await size(width,height);
    await sleep(250);
    const dims = await evaluate(`Array.from(document.querySelectorAll('.hooty-launcher'), el=>[el.offsetWidth,el.offsetHeight])`);
    assert.deepEqual(dims, width===1280 ? [[132,146]] : [[86,96]]);
    const control = width===1280 ? 'main > aside:last-child button' : '.cinema-tabs button:last-child';
    await evaluate(`document.querySelector('${control}').scrollIntoView({block:'end'})`);
    await sleep(300);
    assert.ok(await evaluate(`(() => {
      const launcher = document.querySelector('.hooty-launcher');
      const button = document.querySelector('${control}');
      const a = launcher.getBoundingClientRect(), b = button.getBoundingClientRect();
      const x = (Math.max(a.left,b.left) + Math.min(a.right,b.right))/2;
      const y = (Math.max(a.top,b.top) + Math.min(a.bottom,b.bottom))/2;
      return x > a.left && x < a.right && y > a.top && y < a.bottom &&
        getComputedStyle(launcher).visibility === 'hidden' && button.contains(document.elementFromPoint(x,y));
    })()`), 'Course action should receive clicks under Hooty at ' + width);
    console.log('course',width,dims,'passed');
  }
} finally {
  socket?.close();
  const stopped = new Promise(resolve => chrome.once('exit', resolve));
  chrome.kill();
  await stopped;
  await server.close();
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
}
