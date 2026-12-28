import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, symlink } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';
import { build, preview } from 'vite';
import { jsPDF } from 'jspdf';
import { gzipSync } from 'node:zlib';

const root = resolve(import.meta.dirname, '..');
process.chdir(root);
const profile = await mkdtemp(join(tmpdir(), 'jawaaf-benchmark-'));
const outDir = join(profile, 'build');
const fixture = `
import {useAuthStore} from './store/authStore.js';
import {api} from './services/api.js';
import { useExamStore } from './store/examStore.js';
window.exam = useExamStore;
const student = {id:'test',role:location.pathname.startsWith('/admin')?'admin':'student',full_name:'Example',has_full_access:true,email_confirmed_at:'2025-01-01'};
useAuthStore.setState({user:student,profile:student,isAuthenticated:true,isLoading:false,hasInitialized:true,initializeAuth:()=>{},token:null});
api.defaults.baseURL='/api';
window.calls=[];
api.get=async (url, options)=>{
 const call={url,start:performance.now()};window.calls.push(call);
 await new Promise(resolve=>setTimeout(resolve,150));
 call.end=performance.now();
 if(options?.params?.dashboard === 1) {
   if (url === '/tests') return { data: { count: 111 } };
   if (url === '/attempts/history') return { data: [{status:'completed', attempt_mode:'mock', score:6}] };
   if (url === '/visa-promotions/notices') return { data: ['Small','Retry','Broken'].map(id => ({
     id, title:id, image_url:'https://drive.google.com/file/d/'+id+'/view'
   })) };
 }
 if(location.pathname==='/tests' && url==='/tests') return {data:[{
   id:'recent', title:'Reading Passage 1 – The history of transport and modern cities', duration:20,
   description:JSON.stringify({is_recently_asked:true}), sections:[{type:'reading',question_groups:[]}]
 }]};
 if(location.pathname==='/history' && url==='/attempts/history') return {data:[{
   id:'example', status:'completed', attempt_mode:'mock', score:7, submitted_at:'2025-01-01T12:00:00Z',
   mock_tests:{title:'Sample IELTS full mock test with a long title',duration:160,sections:[]}
 }]};
 if(url==='/admin/students/signups'||url==='/admin/students'){
   return {data:Array.from({length:1000},(_,i)=>({id:String(i),full_name:'Student '+i,email:i+'@example.test'}))};
 }
 if(url==='/tests/public/demo'||url==='/tests/sample'){
   return {data:{id:'sample',title:'Sample IELTS',duration:60,sections:[{
     id:'s',type:'reading',title:'Reading',duration:60,question_groups:[{
       id:'g',title:'Reading',instruction:'Enter a word',passage:'Sample passage',
       questions:[{id:'q',question_number:1,question_type:'SHORT_ANSWER',question_text:'What is your answer?'}]
     }]
   }]}};
 }
 return {data:url==='/courses'?[{id:'1',slug:'reading',title:'Reading',lessons:[{id:'1',title:'Reading 01',is_published:true,video_url:'/local.mp4',notes:'Notes',resources:[{id:'1',title:'Sample'}]}]}]:[]};
};
for(const method of ['put','post','patch','delete'])api[method]=async()=>({data:{}});
`;
await build({root,logLevel:'error',build:{outDir,copyPublicDir:false},plugins:[{
 name:'local-benchmark',enforce:'pre',
 transform(code,id){if(id.endsWith('/src/main.tsx'))return fixture+code;}
}]});
await symlink(join(root,'public/images'), join(outDir,'images'));
const sample = new jsPDF();
sample.text('Example course notes',10,25);
const server=await preview({root,build:{outDir},plugins:[{
  name:'course-fixture',
  configurePreviewServer(server) {
    server.middlewares.use('/api/courses/resources/1/content', (_req,res)=>{
      res.setHeader('Content-Type','application/pdf');
      res.end(Buffer.from(sample.output('arraybuffer')));
    });
  }
}],preview:{host:'127.0.0.1',port:0}});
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
    if (message.method === 'Fetch.requestPaused') {
      const { requestId, request } = message.params;
      const url = new URL(request.url);
      const id = url.searchParams.get('id');
      const width = url.searchParams.get('sz');
      if (url.hostname === 'drive.google.com' && (id === 'Small' || (id === 'Retry' && width === 'w1200'))) {
        void send('Fetch.fulfillRequest', { requestId, responseCode: 200,
          responseHeaders: [{name:'Content-Type',value:'image/svg+xml'}],
          body: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48"><circle r="20"/></svg>').toString('base64') });
      } else {
        void send('Fetch.failRequest', {requestId, errorReason:'Failed'});
      }
    }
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
  await send('Network.setBlockedURLs',{urls:['ws://*','wss://*']});
  await send('Fetch.enable',{patterns:[{urlPattern:'https://*'}]});
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,mobile:true,deviceScaleFactor:1});
  for(const route of ['/dashboard','/courses?section=reading']){
    await send('Page.navigate',{url:server.resolvedUrls.local[0].slice(0,-1)+route});
    await sleep(4000);
    const data=await evaluate(`({
      path:location.pathname,calls:window.calls,
      js:[...new Set(performance.getEntriesByType('resource').map(r=>new URL(r.name).pathname).filter(n=>n.startsWith('/assets/')&&n.endsWith('.js')))]
    })`);
    assert.equal(data.path,route.split('?')[0]);
    const sizes=await Promise.all(data.js.map(async name=>gzipSync(await readFile(join(outDir,name))).length));
    const core=data.calls.filter(c=>['/attempts/history','/tests','/courses','/visa-promotions/notices'].includes(c.url));
    assert.ok(core.length);
    assert.ok(!data.js.some(name=>/coursePdf|AdminTestDetails|BulkQuestionBuilder/.test(name)));
    assert.equal(data.calls.filter(c=>c.url==='/hooty/unread-count').length,1);
    assert.ok(!data.calls.some(c=>c.url.endsWith('/questions')));
    if(route==='/dashboard'){
      assert.ok(!data.js.some(name=>name.includes('CoursesPage')));
      assert.equal(data.calls.filter(c=>c.url==='/notifications').length,1);
      assert.equal(core.length,4);
      await wait('document.body.textContent.includes("1/111")');
      await wait('document.querySelector(\'img[alt="Banner Background"]\')?.naturalWidth > 0');
      assert.ok(await evaluate(`document.querySelector('img[alt="Banner Background"]').currentSrc.endsWith('dashboard-cover-640.webp')`));
      for (const [name, size] of [['Small',144],['Retry',1200]]) {
        await wait(`document.querySelector('img[alt="${name}"]')?.naturalWidth > 0`);
        assert.ok(await evaluate(`document.querySelector('img[alt="${name}"]').currentSrc.endsWith('sz=w${size}')`));
      }
      await wait(`[...document.querySelectorAll('article div')].some(el => el.textContent === 'B')`);
      console.log('Notice thumbnails decoded, retry and initial fallback passed');
      assert.ok(Math.max(...core.map(c=>c.start)) < Math.min(...core.map(c=>c.end)));
    }
    console.log(route,JSON.stringify({jsFiles:sizes.length,gzipBytes:sizes.reduce((a,b)=>a+b,0),calls:data.calls.map(c=>c.url),dataMs:Math.round(Math.max(...core.map(c=>c.end))-Math.min(...core.map(c=>c.start)))}));
    if(route.startsWith('/courses')){
      await evaluate("document.querySelector('.cinema-tabs').children[1].click()");
      await wait('document.querySelector("#notes img")?.naturalWidth > 0');
      console.log('Sample PDF rendered');
      await evaluate("document.querySelector('.cinema-tabs').children[2].click()");
      await wait('window.calls.some(c => c.url.endsWith("/questions") && c.end)');
      console.log('Discussion loaded');
    }
  }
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
  await send('Emulation.setDeviceMetricsOverride',{width:1280,height:800,mobile:false,deviceScaleFactor:1});
  const navigate = async path => {
    await send('Page.navigate',{url:server.resolvedUrls.local[0].slice(0,-1)+path});
    await wait('location.pathname === '+JSON.stringify(path));
  };
  for (const [path, url] of [
    ['/admin/registered-students','/admin/students/signups'],
    ['/admin/students','/admin/students'],
  ]) {
    await navigate(path);
    await wait('document.querySelector("tbody tr button") != null');
    const table = await evaluate(`({
      rows: document.querySelectorAll('tbody tr button').length,
      nodes: document.querySelectorAll('*').length,
      elapsed: Math.round(performance.now()-window.calls.find(c=>c.url==='${url}').end)
    })`);
    console.log(path, table);
    assert.ok(table.rows > 0 && table.rows < 50);
    await evaluate(`const area = document.querySelector('table').parentElement;
      area.scrollTop = area.scrollHeight;`);
    await wait('document.body.innerText.includes("Student 999")');
    await evaluate(`const input = document.querySelector('input[placeholder^="Search"]');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input,'Student 123');
      input.dispatchEvent(new Event('input',{bubbles:true}));`);
    await wait('document.querySelectorAll("tbody tr button").length === 1 && document.body.innerText.includes("Student 123")');
    await evaluate('document.querySelector("tbody tr button").click()');
    await wait('document.body.innerText.split("Student 123").length >= 3');
  }
  await navigate('/admin/tests/sample');
  await wait('document.body.textContent.includes("Preview as Student")');
  console.log('Loaded admin editor');
  const press = async text => evaluate(`[...document.querySelectorAll('button')].find(b=>b.textContent.includes('${text}')).click()`);
  await press('Preview as Student');
  await wait(`!!document.querySelector('[title="Exit Preview"]')`);
  await evaluate(`document.querySelector('[title="Exit Preview"]').click()`);
  console.log('Preview opened and closed');
  await press('Bulk Add Questions');
  await wait('document.body.textContent.includes("Bulk Question Group Builder")');
  console.log('Exam preview and bulk editor loaded');
  await navigate('/demo-exam');
  await wait('window.exam?.getState().isActive && document.body.innerText.includes("Sample passage")');
  const seconds = await evaluate('window.exam.getState().secondsRemaining');
  await evaluate('window.exam.getState().setAnswer("q","sample")');
  await wait('window.exam.getState().secondsRemaining < '+seconds);
  assert.equal(await evaluate('window.exam.getState().answers.q'), 'sample');
  assert.ok(await evaluate('!document.querySelector(".hooty-launcher")'));
  console.log('Demo exam rendered, timer advanced and answer retained');
} finally {
  socket?.close();
  const stopped = new Promise(resolve => chrome.once('exit', resolve));
  chrome.kill();
  await stopped;
  await new Promise(resolve => server.httpServer.close(resolve));
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
}
