import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, symlink } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';
import { build, preview } from 'vite';

process.env.VITE_SUPABASE_URL='http://127.0.0.1:1';
process.env.VITE_SUPABASE_ANON_KEY='fixture';
const root = resolve(import.meta.dirname, '..');
process.chdir(root);
const profile = await mkdtemp(join(tmpdir(), 'jawaaf-benchmark-'));
const outDir = join(profile, 'build');
const fixture = `
import {useAuthStore} from './store/authStore.js';
import {api} from './services/api.js';
const student = {id:'test',role:'student',full_name:'Example',has_full_access:true,email_confirmed_at:'2025-01-01'};
useAuthStore.setState({user:student,profile:student,isAuthenticated:true,isLoading:false,hasInitialized:true,initializeAuth:()=>{},token:null});
api.defaults.baseURL='/api';
api.get=async url=>{
 if(location.pathname==='/tests' && url==='/tests') return {data:[{
   id:'recent', title:'Reading Passage 1 – The history of transport and modern cities', duration:20,
   description:JSON.stringify({is_recently_asked:true}), sections:[{type:'reading',question_groups:[]}]
 }]};
 if(location.pathname==='/history' && url==='/attempts/history') return {data:[{
   id:'example', status:'completed', attempt_mode:'mock', score:7, submitted_at:'2025-01-01T12:00:00Z',
   mock_tests:{title:'Sample IELTS full mock test with a long title',duration:160,sections:[]}
 }]};
 return {data:[]};
};
for(const method of ['put','post','patch','delete'])api[method]=async()=>({data:{}});
`;
await build({root,logLevel:'error',build:{outDir,copyPublicDir:false},plugins:[{
 name:'local-benchmark',enforce:'pre',
 transform(code,id){if(id.endsWith('/src/main.tsx'))return fixture+code;}
}]});
await symlink(join(root,'public/images'), join(outDir,'images'));
const server=await preview({root,build:{outDir},preview:{host:'127.0.0.1',port:0}});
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
  await send('Network.setBlockedURLs',{urls:['https://*','ws://*','wss://*']});
  await send('Emulation.setDeviceMetricsOverride',{width:1280,height:800,mobile:false,deviceScaleFactor:1});
  for (const page of ['practice', 'recent', 'history']) {
    const path = page === 'history' ? '/history' : '/tests?mode=' + page;
    await send('Page.navigate',{url:server.resolvedUrls.local[0].slice(0,-1)+path});
    await wait('location.pathname+location.search === '+JSON.stringify(path)+' && !!document.querySelector("main")');
    const cards = '[...document.querySelectorAll("main button")].filter(b=>b.innerText.includes("Estimated Time"))';
    if(page === 'history') await wait('!!document.querySelector("main article")');
    else await wait(cards+'.length===3');
    if(page === 'recent') {
      await evaluate(cards+'[0].click()');
      await wait('!!document.querySelector("main article")');
      await evaluate(`const date=document.querySelector('select[aria-label*="exam date"]');date.value="custom";date.dispatchEvent(new Event("change",{bubbles:true}))`);
      await wait('!!document.querySelector("input[type=date]")');
    }
    for(const [width,height] of [[320,568],[390,844],[768,1024],[1024,768],[1280,800],[1440,900],[1680,1050]]) {
      await send('Emulation.setDeviceMetricsOverride',{width,height,mobile:width<768,deviceScaleFactor:1});
      await sleep(100);
      const issues = await evaluate(`(() => {
        const main=document.querySelector('main'), errors=[];
        if(document.documentElement.scrollWidth>innerWidth || main.scrollWidth>main.clientWidth+1) errors.push('page overflow');
        for(const el of main.querySelectorAll('article,button,h1,h3,select,input,a,p')){
          const box=el.getBoundingClientRect();
          if(!box.width) continue;
          if(box.left < -1 || box.right > innerWidth+1 || (el.matches('button,article,h1,p') && el.scrollWidth>el.clientWidth+1 && !el.classList.contains('truncate'))) errors.push(el.tagName+':'+el.innerText.slice(0,32));
        }
        const cards=${cards};
        if(cards.length) {
          if(innerWidth===1280 && new Set(cards.map(c=>c.offsetTop)).size!==1) errors.push('card rows');
          for(const card of cards){
            const photo=card.querySelector('img').getBoundingClientRect();
            if(photo.right>card.getBoundingClientRect().right || photo.left<card.querySelector('svg').getBoundingClientRect().right) errors.push('artwork');
          }
        }
        return errors;
      })()`);
      console.log(page,width,issues);
      assert.deepEqual(issues, []);
      if(page==='history' && width===390){
        await evaluate('document.querySelector("main header button").click()');
        await wait('!!document.querySelector("aside[aria-hidden=false]")');
        await evaluate('document.querySelector("aside[aria-hidden=false] button").click()');
      }
    }
  }
} finally {
  socket?.close();
  const stopped = new Promise(resolve => chrome.once('exit', resolve));
  chrome.kill();
  await stopped;
  await new Promise(resolve => server.httpServer.close(resolve));
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
}
