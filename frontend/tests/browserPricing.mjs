import { spawn } from 'node:child_process';
import { readFile, writeFile, mkdtemp, rm, mkdir } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';
import { isolatedViteCache } from '../scripts/isolated-vite-cache.mjs';

process.chdir(resolve(dirname(fileURLToPath(import.meta.url)), '../..'));
const out = resolve(process.env.SCREENSHOT_DIR || 'artifacts/pricing-concept');
await mkdir(out, { recursive: true });
const { createServer } = await import(resolve('frontend/node_modules/vite/dist/node/index.js'));
const { default: react } = await import('@vitejs/plugin-react');
const frontendRoot = resolve('frontend');
process.chdir(frontendRoot);
const server = await createServer({ configFile: false, cacheDir: isolatedViteCache(frontendRoot), plugins: [react()], root: frontendRoot, server: { host: '127.0.0.1', port: 0 } });
await server.listen();
const profile = await mkdtemp(join(tmpdir(), 'jawaaf-concept-chrome-'));
const chrome = spawn(process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ['--headless','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let socket;
try {
  let port;
  for (let i=0; i<150 && !port; i++) {
    try { port = (await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0]; } catch { await sleep(100); }
  }
  if (!port) throw Error('Chrome did not start');
  const target = await (await fetch('http://127.0.0.1:'+port+'/json/new?about:blank',{method:'PUT'})).json();
  socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r,j) => { socket.onopen=r; socket.onerror=j; });
  let sequence=0;
  const pending=new Map(), errors=[], listeners=new Map();
  socket.onmessage = event => {
    const m=JSON.parse(event.data);
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map(a=>a.value||a.description).join(' '));
    listeners.get(m.method)?.(m.params);
    if (pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  };
  const send=(method,params={}) => new Promise((r,j) => {
    const id=++sequence;
    pending.set(id,m=>m.error ? j(Error(method+': '+m.error.message)) : r(m.result));
    socket.send(JSON.stringify({id,method,params}));
  });
  const ev=async expression => {
    const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});
    if (r.exceptionDetails) throw Error(r.exceptionDetails.text);
    return r.result?.value;
  };
  const wait=async selector => {
    for(let i=0;i<150;i++){if(await ev('!!document.querySelector('+JSON.stringify(selector)+')')) return; await sleep(100);}
    throw Error('Missing '+selector);
  };
  const navigate=async path => { await send('Page.navigate',{url:server.resolvedUrls.local[0]+path}); };
  const size=async (width,height,mobile=false,scale=1) => send('Emulation.setDeviceMetricsOverride',{width,height,mobile,deviceScaleFactor:scale});
  const click=async selector => {
    await wait(selector);
    await ev('document.querySelector('+JSON.stringify(selector)+').click()'); await sleep(300);
  };
  const scroll=async selector => {
    await ev('document.querySelector('+JSON.stringify(selector)+').scrollIntoView({behavior:"instant",block:"center"})'); await sleep(550);
  };
  const shot=async name => {
    const s=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
    await writeFile(join(out,name+'.png'),Buffer.from(s.data,'base64'));
  };
  const rect=async () => ev(`(()=>{const e=document.querySelector('.hooty-launcher');if(!e)return null;
    const r=e.getBoundingClientRect();return {left:r.left,top:r.top,width:r.width,height:r.height,right:innerWidth-r.right,bottom:innerHeight-r.bottom,position:getComputedStyle(e).position}})()`);
  await send('Runtime.enable'); await send('Page.enable'); await send('Performance.enable');
  const layouts=[[1440,900,false],[1366,768,false],[1710,1107,false],[1920,1080,false],[1536,864,false],[1280,720,false],[1024,768,false],[768,1024,false],[430,932,true],[390,844,true],[360,800,true],[320,740,true]];
  const hootyLog=[];
  for (const [width,height,mobile] of layouts) {
    await size(width,height,mobile); await navigate('pricing'); await wait('.ps-hero h1');
    await ev('document.fonts.ready.then(()=>true)'); await sleep(1350);
    const layout=await ev(`(()=>({viewport:innerWidth,scroll:document.documentElement.scrollWidth,
      nav:document.querySelector('.jca-header').getBoundingClientRect().bottom,
      hero:document.querySelector('.ps-hero').getBoundingClientRect().top,
      images:[...document.querySelectorAll('.ps-hero img')].filter(i=>i.complete&&!i.naturalWidth).map(i=>i.src)}))()`);
    assert.ok(layout.scroll<=width, 'Overflow '+width); assert.deepEqual(layout.images,[]);
    assert.ok(layout.hero>=layout.nav-1,'Header overlaps hero '+width);
    const alignment=await ev(`(()=>{const x=s=>document.querySelector(s).getBoundingClientRect().left;
      const h=document.querySelector('.ps-hero h1');return {logo:x('.jca-logo'),hero:x('.ps-hero h1'),section:x('.ps-online .ps-container'),
      lines:Math.round(h.getBoundingClientRect().height/parseFloat(getComputedStyle(h).lineHeight))}})()`);
    assert.ok(Math.abs(alignment.logo-alignment.hero)<=2,'Hero alignment '+width);
    assert.ok(Math.abs(alignment.logo-alignment.section)<=2,'Section alignment '+width);
    if(width>900) assert.equal(alignment.lines,2,'Desktop heading lines '+width);
    if(width>900) {
      const columns=await ev(`(()=>{const w=s=>document.querySelector(s).getBoundingClientRect().width;
        const gap=s=>parseFloat(getComputedStyle(document.querySelector(s)).columnGap);
        return {onlineText:w('.ps-online-layout > .ps-copy'),premiumText:w('.ps-premium-layout > .ps-copy'),
          onlineMedia:w('.ps-online-layout > .ps-preview-reveal'),premiumMedia:w('.ps-premium-layout > .ps-photo-reveal'),
          onlineGap:gap('.ps-online-layout'),premiumGap:gap('.ps-premium-layout')}})()`);
      assert.ok(Math.abs(columns.onlineText-columns.premiumText)<=1,'Text columns '+width);
      assert.ok(Math.abs(columns.onlineMedia-columns.premiumMedia)<=1,'Media columns '+width);
      assert.ok(Math.abs(columns.onlineGap-columns.premiumGap)<=1,'Column gaps '+width);
      console.log('Mirrored columns',width,columns);
    }
    await shot('hero-'+width); console.log('Layout',width,layout);
    if ([1440,390].includes(width)) {
      if (width===1440) {
        assert.equal(await ev("getComputedStyle(document.querySelector('.ps-hero h1 .jca-text-reveal > span')).animationName"),'jca-text-enter');
        assert.ok(await ev("!!document.querySelector('.ps-premium .jca-mask[data-pending]')"),'Offscreen heading waits for reveal');
      }
      const initialPosition=await ev('({x:scrollX,y:scrollY,hash:location.hash})');
      await click('.ps-pass-silver');
      assert.equal(await ev("document.querySelector('.ps-pass-silver').getAttribute('aria-pressed')"),'true');
      assert.deepEqual(await ev('({x:scrollX,y:scrollY,hash:location.hash})'),initialPosition);
      assert.ok(await ev("document.querySelector('.ps-hero-art').classList.contains('is-online')"));
      assert.ok(await ev("document.querySelector('.ps-classroom').src.includes('nepal-connected-learning')"));
      if (width===1440) {
        await ev("document.querySelector('.ps-classroom').decode().then(()=>window.scrollTo({top:0,behavior:'instant'}))");
        await sleep(400);
        await shot('hero-online-1440');
      }
      await click('.ps-pass-dark');
      assert.equal(await ev("document.querySelector('.ps-pass-dark').getAttribute('aria-pressed')"),'true');
      assert.deepEqual(await ev('({x:scrollX,y:scrollY,hash:location.hash})'),initialPosition);
      assert.ok(await ev("!document.querySelector('.ps-hero-art').classList.contains('is-online')"));
      if (width===1440) {
        await click('.ps-hero-actions .ps-primary');
        assert.equal(await ev('location.hash'),'#online-pro');
        assert.equal(await ev("document.querySelector('.ps-copy-actions .ps-primary').getAttribute('href')"),'/register');
        assert.equal(await ev("document.querySelector('.ps-premium-actions .ps-primary').getAttribute('href')"),'/register');
      }
      if (width===390) {
        await click('.jca-menu-trigger');
        assert.ok(await ev("!!document.querySelector('#jca-mobile-navigation')"));
        await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape'});
        await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape'});
        await sleep(250);
        assert.ok(!await ev("!!document.querySelector('#jca-mobile-navigation')"));
      }
      for(let i=0;i<3;i++){
        await click('.ps-tabs button:nth-child('+(i+1)+')');
        assert.equal(await ev("document.querySelectorAll('.ps-tabs [aria-selected=true]').length"),1);
      }
      await click('.ps-hero-device'); assert.equal(await ev("document.querySelector('.ps-media-dialog[open]')!==null"),true);
      await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape'}); await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape'});
      await sleep(200);
      await click('.ps-tabs button:first-child'); await click('.ps-hero-device');
      await click('.ps-dialog-options button:nth-child(2)');
      await click('.ps-media-dialog[open] .ps-dialog-inner header button');
      if (width===1440) {
        await ev("document.querySelector('#pricing-preview-tab-0').focus()");
        await send('Input.dispatchKeyEvent',{type:'keyDown',key:'ArrowRight'});
        await send('Input.dispatchKeyEvent',{type:'keyUp',key:'ArrowRight'});
        assert.equal(await ev("document.activeElement.id"),'pricing-preview-tab-1');
        await click('.ps-tabs button:first-child');
        await ev("document.querySelector('.ps-hero-device').focus()");
        await click('.ps-hero-device');
        await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape'});
        await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape'});
        await sleep(200);
        assert.ok(await ev("document.activeElement.matches('.ps-hero-device')"),'Dialog restores focus');
      }
      for(let i=0;i<4;i++){
        let paused;
        if (width===1440 && i===1) {
          listeners.set('Fetch.requestPaused',p=>{paused=p.requestId;});
          await send('Fetch.enable',{patterns:[{urlPattern:'*unlimited-practice-tests-optimized*'}]});
        }
        await click('.ps-online .ps-feature-row:nth-child('+(i+1)+') button');
        if (width===1440 && i===1) {
          assert.ok(paused,'Practice image request was intercepted');
          assert.ok(await ev("document.querySelector('.ps-online .ps-preview-device img').src.includes('recorded-class')"),'Outgoing image retained while loading');
          await send('Fetch.continueRequest',{requestId:paused});
          await send('Fetch.disable'); listeners.delete('Fetch.requestPaused');
          for(let n=0;n<100;n++){
            if(await ev("document.querySelector('.ps-online .ps-preview-device img').src.includes('unlimited-practice-tests')")) break;
            await sleep(100);
          }
          assert.ok(await ev("document.querySelector('.ps-online .ps-preview-device img').src.includes('unlimited-practice-tests')"));
        }
        await scroll('.ps-online .ps-online-preview');
        assert.equal(await ev("document.querySelectorAll('.ps-online .ps-feature[aria-pressed=true]').length"),1);
        await shot('online-'+i+'-'+width);
        await click('.ps-preview-meta button');
        assert.equal(await ev("!!document.querySelector('.ps-media-dialog[open]')"),true);
        await click('.ps-media-dialog[open] .ps-dialog-inner header button');
      }
      for(let i=0;i<4;i++){
        await click('.ps-premium .ps-feature-row:nth-child('+(i+1)+') button');
        const photo=['premium-guidance','computer-lab','speaking-feedback','writing-review'][i];
        await wait('.ps-premium-photo[data-feature="'+photo+'"]');
        await scroll('.ps-premium-photo'); await shot('premium-'+i+'-'+width);
      }
      if(width===1440) {
        await click('.ps-online .ps-feature-row:nth-child(3) button');
        await click('.ps-premium .ps-feature-row:nth-child(4) button');
        await scroll('.ps-online-preview'); await scroll('.ps-premium-photo'); await scroll('#plan-comparison');
        await ev('document.activeElement?.blur(); window.scrollTo({top:0,behavior:"instant"})'); await sleep(550);
        const clip=await ev("({x:0,y:0,width:document.documentElement.clientWidth,height:Math.ceil(document.querySelector('#plan-comparison').getBoundingClientRect().bottom),scale:1})");
        const sectionsClip=await ev("({x:0,y:0,width:document.documentElement.clientWidth,height:Math.ceil(document.querySelector('.ps-premium').getBoundingClientRect().bottom),scale:1})");
        const sections=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:sectionsClip});
        await writeFile(join(out,'pricing-three-sections-desktop.png'),Buffer.from(sections.data,'base64'));
        const pairClip=await ev("({x:0,y:Math.floor(document.querySelector('.ps-online').getBoundingClientRect().top+scrollY),width:document.documentElement.clientWidth,height:Math.ceil(document.querySelector('.ps-premium').getBoundingClientRect().bottom-document.querySelector('.ps-online').getBoundingClientRect().top),scale:1})");
        const pair=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:pairClip});
        await writeFile(join(out,'pricing-online-premium-1440.png'),Buffer.from(pair.data,'base64'));
        const full=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip});
        await writeFile(join(out,'concept-desktop-full.png'),Buffer.from(full.data,'base64'));
      }
      if(width===390) {
        await click('.ps-online .ps-feature-row:first-child button');
        await ev('document.activeElement?.blur(); window.scrollTo({top:0,behavior:"instant"})'); await sleep(550);
        const clip=await ev("({x:0,y:0,width:document.documentElement.clientWidth,height:Math.ceil(document.querySelector('.ps-premium').getBoundingClientRect().bottom),scale:1})");
        const sections=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip});
        await writeFile(join(out,'pricing-three-sections-mobile.png'),Buffer.from(sections.data,'base64'));
      }
      await click('.ps-premium-details summary');
      assert.equal(await ev("document.querySelector('.ps-premium-details').open"),true);
      await click('.ps-premium-details summary');
      assert.equal(await ev("document.querySelector('.ps-premium-details').open"),false);
      await scroll('#plan-comparison'); await shot('comparison-'+width);
      assert.equal(await ev("document.querySelectorAll('#plan-comparison tbody tr').length"),21);
      await click('.hooty-mascot-button'); await sleep(350);
      assert.ok(await ev("!!document.querySelector('[role=dialog].hooty-panel-motion.is-visible')"));
      await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape'}); await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape'});
      await sleep(350);
      assert.ok(!await ev("!!document.querySelector('[role=dialog].hooty-panel-motion.is-visible')"),'Hooty closes with Escape');
    }
    if(width===1440) {
      for(const p of [0,.25,.5,.75,1]){
        await ev('window.scrollTo({top:(document.documentElement.scrollHeight-innerHeight)*'+p+',behavior:"instant"})'); await sleep(150);
        hootyLog.push({fraction:p,...await rect()});
      }
      const base=hootyLog[0];
      for(const r of hootyLog){assert.equal(r.position,'fixed');assert.ok(Math.abs(r.right-base.right)<=1 && Math.abs(r.bottom-base.bottom)<=1,'Hooty moved');}
    }
  }
  await size(1440,900); await navigate(''); await wait('.jca-home:not(.pricing-page)'); await wait('a[href="/pricing"]');
  await click('a[href="/pricing"]'); await wait('.ps-hero h1');
  await send('Page.reload'); await wait('.ps-hero h1');
  await size(720,450,false,2); await sleep(250);
  assert.ok(await ev('document.documentElement.scrollWidth<=innerWidth'),'200% reflow overflow');
  await size(1440,900);
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  await navigate('pricing'); await wait('.ps-hero h1');
  assert.ok(await ev("matchMedia('(prefers-reduced-motion: reduce)').matches"));
  assert.ok(await ev("!document.querySelector('.pricing-page [data-pending]')"),'Reduced motion shows all sections');
  assert.equal(await ev("getComputedStyle(document.querySelector('.ps-hero-sub')).animationDelay"),'0s');
  await send('Emulation.setEmulatedMedia',{features:[]});
  const profiles=[];
  for(const route of ['', 'pricing']){
    await navigate(route); await wait(route ? '.ps-hero h1' : '.jca-header'); await sleep(1200);
    await ev('window.scrollTo({top:0,behavior:"instant"})'); await sleep(200);
    const before=await send('Performance.getMetrics');
    let traceEvents=0;
    listeners.set('Tracing.dataCollected',p=>{traceEvents+=p.value.length});
    await send('Tracing.start',{categories:'devtools.timeline',transferMode:'ReportEvents'});
    await ev(`(async()=>{for(let i=0;i<=48;i++){const n=i<=24?i:48-i;
      window.scrollTo({top:n*125,behavior:'instant'});await new Promise(r=>setTimeout(r,45));}return true})()`);
    const complete=new Promise(r=>listeners.set('Tracing.tracingComplete',r));
    await send('Tracing.end'); await complete;
    const after=await send('Performance.getMetrics');
    const dict=m=>Object.fromEntries(m.metrics.map(x=>[x.name,x.value]));
    const a=dict(before), b=dict(after);
    profiles.push({route:route||'/',traceEvents,delta:Object.fromEntries(['LayoutCount','RecalcStyleCount','LayoutDuration','ScriptDuration','TaskDuration'].map(k=>[k,+(b[k]-a[k]).toFixed(4)]))});
  }
  await writeFile(join(out,'browser-results.json'),JSON.stringify({hootyLog,profiles,errors},null,2));
  console.log('Hooty',hootyLog,'Profiles',profiles,'Errors',errors);
  assert.deepEqual(errors,[]);
} finally { socket?.close(); chrome.kill(); await server.close(); await rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:150}); }
