import { spawn } from 'node:child_process';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
const root = resolve(import.meta.dirname, '..');
const profile = await mkdtemp(join(tmpdir(), 'jawaaf-hooty-'));
const chrome = spawn(process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ['--headless', '--no-first-run', '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore' });
let socket;
try {
  let port;
  for (let i = 0; i < 150 && !port; i++) {
    try { port = (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]; }
    catch { await new Promise(resolve => setTimeout(resolve, 100)); }
  }
  if (!port) throw Error('Chrome failed to start');
  const target = await (await fetch('http://127.0.0.1:' + port + '/json/new?about:blank', { method: 'PUT' })).json();
  socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  const dashboard = [640, 1024, 1440, 1774].map(width =>
    ['images/cover.png', `images/dashboard-cover-${width}.webp`, width, 0.89]);
  const assets = process.argv.includes('--dashboard') ? dashboard : [
    ...dashboard,
    ['images/mascot/hooty-chatbot.png', 'images/mascot/hooty-chatbot-640.webp', 640],
    ['images/feedback/writing-feedback-overall-mascot-natural.png', 'images/feedback/writing-feedback-overall-mascot-900.webp', 900],
    ['images/study_plan/hooty-04-ready.png', 'images/study_plan/hooty-04-ready-800.webp', 800],
    ['image/pricing/faq-mountain-bg.png', 'image/pricing/faq-mountain-bg.webp', 1600],
    ...['ielts-band-7', 'ielts-computer-lab', 'ielts-exam-interface', 'ielts-expert-feedback', 'ielts-recorded-courses', 'jawaaf-free-trial'].map(name =>
      ['images/why-jawaaf/' + name + '.png', 'images/why-jawaaf/' + name + '.webp', 1600]),
  ];
  let sequence = 0;
  for (const [input, output, maxWidth, quality = 0.94] of assets) {
  const source = (await readFile(join(root, 'public', input))).toString('base64');
  const expression = `(async () => {
    const img = new Image(); img.src = 'data:image/png;base64,${source}'; await img.decode();
    const canvas = document.createElement('canvas'); canvas.width = Math.min(img.width, ${maxWidth}); canvas.height = Math.round(img.height * canvas.width / img.width);
    const ctx = canvas.getContext('2d'); ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/webp', ${quality}).split(',')[1];
  })()`;
  const data = await new Promise((resolve, reject) => {
    socket.onmessage = event => {
      const msg = JSON.parse(event.data);
      if (msg.id !== sequence) return;
      if (msg.error || msg.result.exceptionDetails) reject(Error(JSON.stringify(msg.error || msg.result.exceptionDetails)));
      else resolve(msg.result.result.value);
    };
    socket.send(JSON.stringify({ id: ++sequence, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } }));
  });
  await writeFile(join(root, 'public', output), Buffer.from(data, 'base64'));
  console.log(output, Buffer.from(data, 'base64').length);
  }
} finally {
  socket?.close();
  const stopped = new Promise(resolve => chrome.once('exit', resolve)); chrome.kill(); await stopped;
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
}
