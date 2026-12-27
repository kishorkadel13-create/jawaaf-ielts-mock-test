import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { socialPreviews, brandPreview, resolveSocialPreview } from '../src/data/socialSeo.js';
import { plans } from '../src/components/pricing/pricingData.js';

const frontend = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const publicDir = path.join(frontend, 'public');
const output = path.join(publicDir, 'images/social');
const chrome = process.env.CHROME_BIN || [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
].find(existsSync);
if (!chrome) throw new Error('Set CHROME_BIN to a Chrome or Chromium executable');
const prices = {
  online: plans.find(p => p.key === 'standard').price,
  premium: plans.find(p => p.key === 'premium').price,
};
const entries = [...Object.keys(socialPreviews).map(key => resolveSocialPreview(key, '', '', prices)),
  resolveSocialPreview('/other', brandPreview.title, brandPreview.description, prices)];
const imageData = async file => {
  const bytes = await fs.readFile(path.join(publicDir, file));
  const mime = file.endsWith('.png') ? 'image/png' : file.endsWith('.webp') ? 'image/webp' : 'image/jpeg';
  return 'data:' + mime + ';base64,' + bytes.toString('base64');
};
const logo = await imageData('/images/home/jawaaf-logo-pdf.png');
const cards = await Promise.all(entries.map(async entry => ({
  ...entry, priceHighlights: [prices.online, prices.premium].map(price => price.toLocaleString('en-US')),
  photoData: entry.photo ? await imageData(entry.photo) : null,
})));

const drawCards = async (cards, logo) => {
  const load = src => new Promise((resolve, reject) => {
    const image = new Image(); image.onload = () => resolve(image); image.onerror = reject; image.src = src;
  });
  const logoImage = await load(logo);
  const canvas = document.createElement('canvas');
  canvas.width = 1200; canvas.height = 630;
  const ctx = canvas.getContext('2d');
  const rounded = (x, y, w, h, r) => {
    ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
  };
  const cover = (img, x, y, w, h, focus = .5) => {
    const scale = Math.max(w / img.width, h / img.height);
    const sw = w / scale, sh = h / scale;
    ctx.drawImage(img, (img.width - sw) * focus, (img.height - sh) / 2, sw, sh, x, y, w, h);
  };
  const wrap = (text, width) => {
    const lines = []; let line = '';
    for (const word of text.split(' ')) {
      const next = line ? line + ' ' + word : word;
      if (line && ctx.measureText(next).width > width) { lines.push(line); line = word; }
      else line = next;
    }
    if (line) lines.push(line);
    return lines;
  };
  const results = [];
  for (const card of cards) {
    const bg = ctx.createLinearGradient(0, 0, 1200, 630);
    bg.addColorStop(0, '#10243e'); bg.addColorStop(1, '#20466b');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 1200, 630);
    if (card.photoData) {
      const photo = await load(card.photoData);
      if (card.photo.includes('/why-jawaaf/')) {
        const scale = Math.min(480 / photo.width, 480 / photo.height);
        ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 24;
        ctx.drawImage(photo, 935 - photo.width * scale / 2, 315 - photo.height * scale / 2,
          photo.width * scale, photo.height * scale); ctx.restore();
      } else {
        ctx.save(); rounded(720, 50, 430, 530, 28); ctx.clip();
        cover(photo, 720, 50, 430, 530, card.file.includes('home') ? .8 : .55); ctx.restore();
      }
    } else if (card.file.includes('course-fees')) {
      for (const [index, label] of ['Online Pro', 'Premium'].entries()) {
        const y = 135 + index * 170;
        ctx.fillStyle = index ? '#173552' : '#24496c'; rounded(725, y, 420, 145, 20); ctx.fill();
        ctx.strokeStyle = '#ff766a'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#d4e5f4'; ctx.font = 'bold 23px Arial'; ctx.textAlign = 'left';
        ctx.fillText(label, 755, y + 39);
        ctx.fillStyle = '#ffffff'; ctx.font = 'bold 43px Arial';
        ctx.fillText('NPR ' + card.priceHighlights[index], 755, y + 103);
      }
    } else {
      ctx.save(); ctx.translate(960, 315);
      for (let i = 0; i < 7; i++) {
        ctx.beginPath(); ctx.arc(0, 0, 72 + i * 27, 0, Math.PI * 2);
        ctx.strokeStyle = i === 2 ? '#ef6055' : 'rgba(153,194,226,.24)';
        ctx.lineWidth = i === 2 ? 3 : 2; ctx.stroke();
      }
      ctx.fillStyle = '#f5f7fa'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = 'bold 48px Arial'; ctx.fillText(card.file.includes('course-fees') ? 'NPR' : 'IELTS', 0, 0);
      ctx.restore();
    }
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#ffffff'; rounded(64, 47, 245, 82, 12); ctx.fill();
    ctx.drawImage(logoImage, 75, 52, 223, 71);
    ctx.fillStyle = '#ff766a'; ctx.fillRect(64, 177, 54, 5);
    ctx.font = 'bold 19px Arial'; ctx.fillStyle = '#d4e5f4';
    ctx.fillText('JAWAAF IELTS  /  NEPAL', 64, 217);
    let fontSize = 64;
    let lines;
    do {
      ctx.font = 'bold ' + fontSize + 'px Arial';
      lines = wrap(card.headline, 620);
      if (lines.length <= 3) break;
      fontSize -= 3;
    } while (fontSize > 46);
    ctx.fillStyle = '#ffffff';
    const lineHeight = fontSize * 1.12;
    lines.forEach((line, i) => ctx.fillText(line, 64, 286 + i * lineHeight));
    let y = Math.max(465, 286 + lines.length * lineHeight + 18);
    ctx.font = '24px Arial'; ctx.fillStyle = '#c8dced';
    for (const line of card.lines) {
      for (const part of wrap(line, 620)) { ctx.fillText(part, 64, y); y += 32; }
    }
    ctx.fillStyle = '#ef6055'; ctx.fillRect(64, 594, 72, 4);
    results.push(canvas.toDataURL('image/jpeg', .88).split(',')[1]);
  }
  return results;
};

const profile = await fs.mkdtemp(path.join(os.tmpdir(), 'jawaaf-social-'));
const processHandle = spawn(chrome, ['--headless', '--disable-gpu', '--no-first-run',
  '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore' });
let socket;
try {
  let port;
  for (let i = 0; i < 150 && !port; i++) {
    try { port = (await fs.readFile(path.join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]; }
    catch { await new Promise(resolve => setTimeout(resolve, 100)); }
  }
  if (!port) throw new Error('Chrome did not start');
  const target = await (await fetch('http://127.0.0.1:' + port + '/json/new?about:blank', { method: 'PUT' })).json();
  socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  const response = new Promise((resolve, reject) => {
    socket.onmessage = event => {
      const message = JSON.parse(event.data);
      if (message.id !== 1) return;
      if (message.error || message.result.exceptionDetails) reject(Error(JSON.stringify(message.error || message.result.exceptionDetails)));
      else resolve(message.result.result.value);
    };
  });
  socket.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: {
    expression: '(' + drawCards.toString() + ')(' + JSON.stringify(cards) + ',' + JSON.stringify(logo) + ')',
    awaitPromise: true, returnByValue: true,
  } }));
  const images = await response;
  await fs.mkdir(output, { recursive: true });
  for (let i = 0; i < entries.length; i++) {
    await fs.writeFile(path.join(publicDir, entries[i].file), Buffer.from(images[i], 'base64'));
  }
  await fs.writeFile(path.join(frontend, 'scripts/social-image-manifest.json'), JSON.stringify({ prices, width: 1200, height: 630 }, null, 2) + '\n');
  console.log('Generated ' + entries.length + ' social previews.');
} finally {
  socket?.close();
  const stopped = new Promise(resolve => processHandle.once('exit', resolve));
  processHandle.kill(); await stopped;
  await fs.rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
