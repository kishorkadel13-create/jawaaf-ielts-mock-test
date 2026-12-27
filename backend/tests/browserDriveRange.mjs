// Optional local Chrome smoke test. Set CHROME_BIN and VIDEO_FIXTURE to a
// locally authorized MP4 larger than 4 MiB. Alternatively set DRIVE_LESSON_ID
// and use the configured backend database to test an authorized Drive lesson.
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { randomUUID } from 'node:crypto';
import express from 'express';
import { getDriveFileId, resolveGoogleDriveResponse } from '../src/utils/driveMedia.js';
import { deliverDriveRanges } from '../src/utils/driveRangeDelivery.js';
import { sendProtectedMedia } from '../src/utils/protectedMediaResponse.js';

const file = process.env.VIDEO_FIXTURE;
const chrome = process.env.CHROME_BIN;
const lessonId = process.env.DRIVE_LESSON_ID;
if ((!file && !lessonId) || !chrome) throw new Error('Set CHROME_BIN and VIDEO_FIXTURE or DRIVE_LESSON_ID');
let driveUrl = '';
if (lessonId) {
  const { config } = await import('dotenv');
  config({ path: new URL('../.env', import.meta.url), quiet: true });
  const { createClient } = await import('@supabase/supabase-js');
  const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  const { data, error } = await db.from('course_lessons').select('video_url,is_published,course_sections!inner(is_published)').eq('id', lessonId).single();
  if (error || !data?.is_published || !data.course_sections?.is_published || !getDriveFileId(data.video_url))
    throw new Error('Published Drive lesson unavailable');
  driveUrl = data.video_url;
}
const size = file ? (await stat(file)).size : 0;
const token = randomUUID();
const profile = await mkdtemp(join(tmpdir(), 'jawaaf-chrome-'));
const requests = [];
const app = express();
app.use((req, res, next) => req.query.key === token ? next() : res.sendStatus(403));
app.get('/', (_req, res) => res.type('html').send(`<video id="v" muted playsinline preload="auto" src="/video?key=${token}"></video>`));
app.get('/video', async (req, res) => {
  requests.push(req.headers.range || 'none');
  const cancellation = new AbortController();
  res.once('close', () => cancellation.abort());
  try {
  const response = await deliverDriveRanges(req.headers.range, async range => {
    if (driveUrl) return resolveGoogleDriveResponse(driveUrl, range,
      (url, options) => fetch(url, { ...options, signal: cancellation.signal }));
    const match = /^bytes=(\d+)-(\d+)$/.exec(range);
    if (!match) throw new Error('Unexpected test range');
    const start = Number(match[1]), end = Math.min(Number(match[2]), size - 1);
    if (start >= size) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${size}` } });
    return new Response(Readable.toWeb(createReadStream(file, { start, end })), { status: 206, headers: {
      'content-type': 'video/mp4', 'content-range': `bytes ${start}-${end}/${size}`,
      'content-length': String(end - start + 1), 'accept-ranges': 'bytes'
    } });
  });
  sendProtectedMedia(response, res, 'fixture', Boolean(req.headers.range));
  } catch (error) {
    if (!res.destroyed && !res.headersSent) res.status(503).end();
    console.warn('Local media request ended:', error.code || error.name);
  }
});
const server = app.listen(0, '127.0.0.1');
await new Promise(resolve => server.once('listening', resolve));
const base = `http://127.0.0.1:${server.address().port}`;
const child = spawn(chrome, ['--headless', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
  '--autoplay-policy=no-user-gesture-required', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'],
{ stdio: 'ignore' });
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
let socket;
try {
  let port;
  for (let i = 0; i < 100 && !port; i++) {
    try { port = (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]; }
    catch { await sleep(100); }
  }
  if (!port) throw new Error('Chrome debugging port unavailable');
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
  socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  let id = 0;
  const pending = new Map();
  socket.onmessage = event => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) { pending.get(message.id)(message); pending.delete(message.id); }
  };
  const send = (method, params) => new Promise(resolve => {
    const requestId = ++id; pending.set(requestId, resolve);
    socket.send(JSON.stringify({ id: requestId, method, params }));
  });
  await send('Page.navigate', { url: base + '/?key=' + token });
  await sleep(1000);
  const result = await send('Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression: `
    (async () => {
      for (let i=0; i<100 && !document.querySelector('video'); i++) await new Promise(r=>setTimeout(r,100));
      const v = document.querySelector('video');
      await v.play();
      await new Promise(r=>setTimeout(r,1500));
      const before = { time: v.currentTime, ready: v.readyState, duration: v.duration };
      v.currentTime = v.duration * .7;
      await new Promise((resolve,reject) => {
        const timer = setTimeout(()=>reject(Error('seek timeout')),20000);
        v.addEventListener('seeked',()=>{clearTimeout(timer);resolve()}, {once:true});
      });
      await new Promise(r=>setTimeout(r,1000));
      return { before, after: {time:v.currentTime, ready:v.readyState, error:v.error?.code || null} };
    })()
  ` });
  if (result.error || result.result?.exceptionDetails) throw new Error(result.error?.message || result.result.exceptionDetails.text);
  const value = result.result?.result?.value;
  console.log(JSON.stringify({ playback: value, ranges: requests }, null, 2));
  if (!value || value.before.time <= 0 || value.after.error || value.after.ready < 2) process.exitCode = 1;
} finally {
  socket?.close(); child.kill(); server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
  await sleep(300);
  await rm(profile, { recursive: true, force: true }).catch(() => undefined);
}
