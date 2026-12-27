// Run with CHROME_BIN pointing to an installed Chrome executable.
import { createServer } from '../../frontend/node_modules/vite/dist/node/index.js';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

if (!process.env.CHROME_BIN) throw new Error('Set CHROME_BIN');
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const server = await createServer({ configFile: false, root: resolve('frontend'), cacheDir: resolve("frontend/node_modules/.vite-signup-tests"), server: { host: '127.0.0.1', port: 0 } });
await server.listen();
const profile = await mkdtemp(join(tmpdir(), 'jawaaf-auth-'));
const chrome = spawn(process.env.CHROME_BIN, ['--headless', '--no-first-run', '--no-default-browser-check',
  '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore' });
let socket;
try {
  let port;
  for (let i = 0; i < 100 && !port; i++) {
    try { port = (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]; }
    catch { await sleep(100); }
  }
  if (!port) throw new Error('Chrome did not start');
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
  socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  let nextId = 0;
  const pending = new Map();
  socket.onmessage = event => {
    const message = JSON.parse(event.data);
    if (pending.has(message.id)) { pending.get(message.id)(message); pending.delete(message.id); }
  };
  const send = (method, params = {}) => new Promise(resolve => {
    const id = ++nextId; pending.set(id, resolve); socket.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async expression => (await send('Runtime.evaluate', { expression, returnByValue: true, userGesture: true })).result?.result?.value;
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});
  const check = async expression => {
    for (let i=0; i<80; i++) {
      if (await evaluate(expression)) return;
      await sleep(50);
    }
    throw Error(expression+' failed '+JSON.stringify(await evaluate('[window.mock,document.body.innerText.slice(-450)]')));
  };
  const open = async path => {
    await evaluate('window.mock = null');
    await send('Page.navigate',{url:server.resolvedUrls.local[0]+'tests/signupFlow.html?'+path});
    await check('window.mock && document.querySelector("form") !== null');
  };
  const fill = async fields => {
    await evaluate(`Object.entries(${JSON.stringify(fields)}).forEach(([name,value])=>{
      const input=document.querySelector('[name="'+name+'"]');
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input),'value').set.call(input,value);
      input.dispatchEvent(new Event(input.tagName==='SELECT'?'change':'input',{bubbles:true}));
    })`);
    await sleep(80);
  };
  const submit = () => evaluate('document.querySelector("form").requestSubmit()');
  const credentials = {email:'test@example.invalid',password:'mock-password'};
  const signup = {...credentials,confirmPassword:credentials.password,fullName:'Test Student',phone:'9800000000',interestedCountry:'UK',targetScore:'7.0'};
  const resend = 'document.querySelector("button[type=button]")';
  await open('/register');
  await fill(signup);
  await evaluate('document.querySelector("form").requestSubmit(); document.querySelector("form").requestSubmit()');
  await check('!!document.querySelector("#signup-otp")');
  await check(`mock.signups===1 && ${resend}.disabled && document.body.innerText.includes("Resend in")`);
  await evaluate('document.querySelector("#signup-otp").focus()');
  await send('Input.insertText',{text:'000 111'});
  await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13,text:'\r'});
  await check('mock.attempts[0]==="000111" && document.body.innerText.includes("invalid or expired") && window.dataLayer[0].reason==="invalid_or_expired"');
  await evaluate('const clock=Date.now;Date.now=()=>clock()+61000');
  await check(`!${resend}.disabled`);
  await evaluate(`${resend}.click()`);
  await check(`mock.resends===1 && document.querySelector("#signup-otp").value==="" && ${resend}.disabled`);
  await evaluate(`(()=>{const d=new DataTransfer();d.setData("text/plain","1234 5678");document.querySelector("#signup-otp").dispatchEvent(new ClipboardEvent("paste",{clipboardData:d,bubbles:true,cancelable:true}));})()`);
  await submit();
  await check('mock.attempts[1]==="12345678" && mock.exits===1 && !!document.querySelector("[name=password]")');
  console.log('Signup, duplicate prevention, cooldown, Enter, invalid OTP, resend, formatted paste and login redirect passed');
  for (const [mode,role,target] of [['bad','student','Invalid login credentials'],['pending','student','Verification Code'],['conflict','student','Account Already Logged In'],['','student','dashboard'],['','teacher','teacher'],['','admin','admin'],['','super_admin','admin']]) {
    await open('/login');
    await evaluate(`mock.mode="${mode}";mock.role="${role}"`);
    await fill(credentials);
    await submit();
    await check(mode ? `document.body.innerText.includes("${target}")` : `mock.claims===1 && document.querySelector("#destination")?.innerText==="${target}"`);
    if(mode) await check('!document.querySelector("#destination")');
    if(mode==='pending') {
      await fill({otp:'123'});
      await submit();
      await check('mock.attempts.length===0 && document.querySelector("[role=alert]")!==null');
      await evaluate(`mock.mode="limit";${resend}.click()`);
      await check(`mock.resends===1 && ${resend}.disabled && document.body.innerText.includes("Too many requests") && document.querySelector("#signup-otp").value==="123"`);
    }
    if(mode==='conflict') await check('mock.claims===1 && mock.exits===1');
    console.log('Login passed',mode||role);
  }
  await open('/register');
  signup.email='second@example.invalid';
  await evaluate('mock.mode="limit"');
  await fill(signup);
  await submit();
  await check('document.body.innerText.includes("Too many requests") && document.querySelector("[type=submit]").disabled');
  await open('/register');
  await fill(signup);
  await check('document.querySelector("[type=submit]").disabled && mock.signups===0');
  await open('/forgot-password');
  await fill({email:signup.email});
  await submit();
  await check('mock.resets===1 && document.querySelector("[type=submit]").disabled');
  console.log('Rate limit, reload and independent password reset cooldown passed');
} finally {
  socket?.close(); chrome.kill(); await server.close(); await sleep(300);
  await rm(profile, { recursive: true, force: true }).catch(() => undefined);
}
