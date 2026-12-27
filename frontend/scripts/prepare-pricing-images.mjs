// Derive optimized copies of the supplied pricing images. Originals remain untouched.
// Requires a locally installed Chrome (CHROME_BIN may override the default).
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
const root = resolve('frontend/public/image/pricing');
const output = join(root, 'previews');
await mkdir(output, { recursive: true });
const names = ['recorded-courses', 'recorded-class', 'reading-mock-test', 'writing-feedback', 'unlimited-practice-tests', 'hero-classroom', 'hero-classroom-desk', 'premium-guidance', 'speaking-feedback', 'computer-lab', 'silver-membership', 'navy-membership'];
const server = createServer(async (req, res) => {
  const name = decodeURIComponent((req.url || '').slice(1));
  if (!names.includes(name)) { res.end('<!doctype html><title>Pricing image preparation</title>'); return; }
  try {
    const file = name === 'writing-feedback-photo' ? 'writing-feedback.jpg' :
      name.includes('classroom') || name.includes('guidance') || name.includes('membership') || name === 'speaking-feedback' || name === 'computer-lab' ? name+'.jpg' : name+'.png';
    res.setHeader('Content-Type', file.endsWith('png') ? 'image/png' : 'image/jpeg');
    res.end(await readFile(name === 'unlimited-practice-tests' ? resolve('frontend/design-references/Jawaaf-Pricing-Kit/assets/unlimited-practice-tests.png') : name === 'hero-classroom-desk' ? resolve('frontend/design-references/Jawaaf-Pricing-Kit/assets/hero-classroom-desk-generated.jpg') : join(root, file)));
  } catch { res.statusCode=404; res.end(); }
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const port = server.address().port;
const profile = await mkdtemp(join(tmpdir(),'pricing-image-chrome-'));
const chrome = spawn(process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ['--headless','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'], {stdio:'ignore'});
let ws;
try {
  let debugPort;
  for(let i=0;i<150&&!debugPort;i++){try{debugPort=(await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0];}catch{await new Promise(r=>setTimeout(r,100));}}
  if(!debugPort) throw Error('Chrome did not start');
  const target=await (await fetch('http://127.0.0.1:'+debugPort+'/json/new?http://127.0.0.1:'+port,{method:'PUT'})).json();
  ws=new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
  let seq=0;const pending=new Map();
  ws.onmessage=e=>{const m=JSON.parse(e.data);if(pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id);}};
  const send=(method,params)=>new Promise(r=>{const id=++seq;pending.set(id,r);ws.send(JSON.stringify({id,method,params}));});
  for(let i=0;i<100;i++){const v=await send('Runtime.evaluate',{expression:'location.origin',returnByValue:true});if(v.result?.result?.value==='http://127.0.0.1:'+port)break;await new Promise(r=>setTimeout(r,50));}
  const convert=async(name, width, crop, dest, quality=.88)=>{
    const expression=`(async()=>{const im=new Image();im.src=${JSON.stringify('/'+name)};await im.decode();const c=document.createElement('canvas');const b=${JSON.stringify(crop)} || [0,0,im.naturalWidth,im.naturalHeight];c.width=${width};c.height=Math.round(c.width*b[3]/b[2]);const ctx=c.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(im,...b,0,0,c.width,c.height);
      if (!${JSON.stringify(crop)} && ${JSON.stringify(name)} === 'unlimited-practice-tests') {
        ctx.save(); ctx.scale(c.width/2000,c.height/1282); ctx.fillStyle='#f8f9fa'; ctx.fillRect(840,78,350,57); ctx.fillRect(1685,89,45,34);
        ctx.fillStyle='#f7f8f9'; ctx.fillRect(1515,900,260,145); ctx.restore();
      }
      if (!${JSON.stringify(crop)} && ${JSON.stringify(name)} === 'recorded-class') {
        ctx.save(); ctx.scale(c.width/2000,c.height/1282); ctx.fillStyle='#a6c6d7'; ctx.fillRect(565,375,165,42);
        ctx.fillRect(760,755,72,21); ctx.fillRect(1165,755,75,21); ctx.restore();
      }
      return c.toDataURL('image/webp',${quality}).split(',')[1]})()`;
    const result=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
    const data=result.result?.result?.value;if(!data)throw Error(JSON.stringify(result).slice(0,500));
    await writeFile(join(root,dest),Buffer.from(data,'base64'));
  };
  for(const name of names.slice(0,5)){
    await convert(name,1600,null,name+'-optimized.webp');
    await convert(name,800,null,name+'-optimized-800.webp');
  }
  for(const name of ['recorded-courses','recorded-class']){
    await convert(name,1200,[250,78,1500,974], 'previews/'+(name==='recorded-courses'?'course-dashboard':'course-lesson')+'.webp');
  }
  for(const name of ['hero-classroom','premium-guidance','speaking-feedback','computer-lab','silver-membership','navy-membership'])
    await convert(name, name.includes('membership')?700:1400,null,'previews/'+name+'.webp');
  // The existing writing preview contains the classroom review photograph.
  // Extract its interior for the in-person writing feature.
  await convert('writing-feedback', 1400, [250, 80, 1500, 970], 'previews/writing-review.webp');
  await convert('hero-classroom-desk',1400,[0,840,1536,184],'previews/desk-grain.webp');
} finally {ws?.close();chrome.kill();server.close();await rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:150});}
