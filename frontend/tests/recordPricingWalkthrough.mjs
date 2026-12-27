import { createServer as createHttpServer } from 'node:http';
import { spawn } from 'node:child_process';
import { readFile, writeFile, mkdtemp, rm, mkdir } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import { isolatedViteCache } from '../scripts/isolated-vite-cache.mjs';
process.chdir(resolve(dirname(fileURLToPath(import.meta.url)), '../..'));
const { createServer } = await import(resolve('frontend/node_modules/vite/dist/node/index.js'));
const artifacts = resolve(process.env.SCREENSHOT_DIR || 'artifacts/pricing-concept');
await mkdir(artifacts, { recursive: true });
process.chdir(resolve('frontend'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const { default: react } = await import('@vitejs/plugin-react');
const server = await createServer({ configFile: false, cacheDir: isolatedViteCache(process.cwd()), plugins: [react()], root: process.cwd(), server: { host: '127.0.0.1', port: 0 } });
await server.listen();
const profile = await mkdtemp(join(tmpdir(), 'jawaaf-pricing-chrome-'));
const chrome = spawn(process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0', '--user-data-dir='+profile, 'about:blank'], {stdio:'ignore'});
let socket;
try {
  let port;
  for(let i=0;i<100&&!port;i++){try{port=(await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0]}catch{await sleep(100)}}
  if(!port) throw Error('Chrome failed');
  const target=await (await fetch('http://127.0.0.1:'+port+'/json/new?about:blank',{method:'PUT'})).json();
  socket=new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r,j)=>{socket.onopen=r;socket.onerror=j});
  let id=0;const pending=new Map(); const exceptions=[]; const consoleErrors=[];
  socket.onmessage=e=>{const m=JSON.parse(e.data);if(m.method==="Runtime.exceptionThrown") exceptions.push(m.params.exceptionDetails.text);
    if(m.method==="Runtime.consoleAPICalled" && m.params.type==="error") consoleErrors.push(m.params.args.map(a=>a.value||a.description).join(" "));if(pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id)}};
  const send=(method,params={})=>new Promise(r=>{const n=++id;pending.set(n,r);socket.send(JSON.stringify({id:n,method,params}))});
  const ev=async expression=>(await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true})).result?.result?.value;
  const shot=async (name, selector)=>{
    const clip=await ev(`(()=>{const r=document.querySelector('${selector}').getBoundingClientRect();return {x:0,y:Math.max(0,Math.floor(r.top+scrollY)),width:document.documentElement.clientWidth,height:Math.ceil(r.height),scale:1}})()`);
    const s=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip});
    await writeFile(join(artifacts,name+'.png'),Buffer.from(s.result.data,'base64'));
  };

  await send('Runtime.enable');
  const waitFor = async selector => {
    for (let i=0; i<150; i++) {
      if (await ev(`!!document.querySelector('${selector}')`)) return;
      await sleep(100);
    }
    throw Error('Missing ' + selector);
  };
  const navigate = async path => {
    await send('Page.navigate', {url:server.resolvedUrls.local[0]+path});
  };
  const viewportShot = async name => {
    const result=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
    await writeFile(join(artifacts,name+'.png'),Buffer.from(result.result.data,'base64'));
  };
  const hooty = () => ev(`(()=>{const e=document.querySelector('.hooty-launcher'); if(!e)return null;
    const s=getComputedStyle(e),r=e.getBoundingClientRect();return {width:r.width,height:r.height,right:s.right,bottom:s.bottom,zIndex:s.zIndex,
    position:s.position, image:!!e.querySelector('.hooty-mascot-button')}})()`);

  let frames = [];
  const encoder = createHttpServer((req,res) => {
    const match = /^\/frame\/(\d+)$/.exec(req.url || '');
    if (match && frames[Number(match[1])]) { res.setHeader('Content-Type','image/jpeg'); res.end(frames[Number(match[1])].data); }
    else { res.setHeader('Content-Type','text/html'); res.end('<!doctype html><title>Walkthrough encoder</title><body></body>'); }
  });
  await new Promise(r=>encoder.listen(0,'127.0.0.1',r));
  try {
    for (const [width,height,mobile] of [[1440,900,false],[390,844,true]]) {
      await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile});
      await navigate('pricing'); await waitFor('.ps-hero h1'); await sleep(1100);
      frames=[];
      let capturing=true;
      const capture=async()=>{
        const start=Date.now();
        while(capturing){
          const shot=await send('Page.captureScreenshot',{format:'jpeg',quality:72,captureBeyondViewport:false});
          frames.push({time:Date.now()-start,data:Buffer.from(shot.result.data,'base64')});
          await sleep(130);
        }
      };
      const capturingTask=capture();
      const go=async selector=>{
        await ev(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({behavior:'smooth',block:'center'})`);
        await sleep(950);
      };
      const press=async selector=>{
        await ev(`document.querySelector(${JSON.stringify(selector)}).click()`); await sleep(650);
      };
      await sleep(450);
      await go('.ps-hero-product'); await press('.ps-tabs button:nth-child(2)'); await press('.ps-tabs button:first-child');
      await press('.ps-hero-device'); await press('.ps-dialog-options button:nth-child(2)');
      await press('.ps-media-dialog[open] .ps-dialog-inner header button');
      await go('#online-pro .ps-feature-list'); await press('.ps-online .ps-feature-row:nth-child(3) button');
      await go('.ps-online .ps-online-preview'); await press('.ps-online .ps-feature-row:nth-child(4) button');
      await go('#premium-mentorship .ps-premium-photo'); await press('.ps-premium .ps-feature-row:nth-child(3) button');
      await go('#plan-comparison');
      capturing=false; await capturingTask;
      const port=encoder.address().port;
      await send('Page.navigate',{url:'http://127.0.0.1:'+port});
      for(let i=0;i<100;i++){if((await ev('location.port'))===String(port))break;await sleep(50);}
      const times=frames.map(f=>f.time);
      const expression=`(async()=>{
        const times=${JSON.stringify(times)};
        const images=await Promise.all(times.map((_,i)=>new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=reject;im.src='/frame/'+i;})));
        const c=document.createElement('canvas');c.width=${mobile?390:960};c.height=${mobile?844:600};
        const ctx=c.getContext('2d');document.body.append(c);ctx.drawImage(images[0],0,0,c.width,c.height);
        const stream=c.captureStream(12);const rec=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8',videoBitsPerSecond:2200000});
        const chunks=[];rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
        const done=new Promise(resolve=>rec.onstop=resolve);rec.start();
        const start=performance.now();
        await new Promise(resolve=>{const tick=()=>{const t=performance.now()-start;let i=0;while(i+1<times.length&&times[i+1]<=t)i++;
          ctx.drawImage(images[i],0,0,c.width,c.height);if(t<times.at(-1)+200)requestAnimationFrame(tick);else resolve();};tick();});
        rec.stop();await done;stream.getTracks().forEach(t=>t.stop());
        return await new Promise(resolve=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.readAsDataURL(new Blob(chunks,{type:'video/webm'}));});
      })()`;
      const data=await ev(expression);
      if(!data)throw Error('Walkthrough encoding failed');
      await writeFile(join(artifacts,'walkthrough-'+width+'.webm'),Buffer.from(data,'base64'));
      console.log('Recorded',width,frames.length,'frames');
    }
  } finally { encoder.close(); }
} finally {socket?.close();chrome.kill();await server.close();await rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:100})}
