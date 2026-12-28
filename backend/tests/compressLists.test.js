import assert from 'node:assert/strict';
import { test } from 'node:test';
import { get } from 'node:http';
import { gunzipSync, brotliDecompressSync } from 'node:zlib';
import express from 'express';
import { compressLists } from '../src/middleware/compressLists.js';

test('compress large JSON for supporting clients without altering protected ranges', async t => {
  const app = express();
  const lessons = Array.from({ length: 120 }, (_, id) => ({ id, title: 'Reading class ' + id, completed: false }));
  app.use(compressLists);
  app.get('/list', (_, res) => res.json(lessons));
  app.get('/small', (_, res) => res.json({ ok: true }));
  app.get('/range', (_, res) => res.status(206).set('Content-Range', 'bytes 0-2047/4096').type('video/mp4').send(Buffer.alloc(2048)));
  app.get('/private', (_, res) => res.set('Cache-Control', 'private, no-transform').json(lessons));
  const server = app.listen(0, '127.0.0.1');
  t.after(() => server.close());
  await new Promise(resolve => server.once('listening', resolve));
  const request = (path, encoding) => new Promise((resolve, reject) => {
    get({ host:'127.0.0.1', port:server.address().port, path, headers:{'Accept-Encoding':encoding} }, res => {
      const chunks = [];
      res.on('data', chunk => chunks.push(chunk));
      res.on('end', () => resolve({ headers:res.headers, body:Buffer.concat(chunks) }));
    }).on('error', reject);
  });
  const plain = await request('/list', 'identity');
  for (const [encoding, decode] of [['gzip', gunzipSync], ['br', brotliDecompressSync]]) {
    const { headers, body } = await request('/list', encoding);
    assert.match(headers.vary, /Accept-Encoding/i);
    assert.equal(headers['content-encoding'], encoding);
    assert.deepEqual(decode(body), plain.body);
    assert.ok(body.length < plain.body.length);
    t.diagnostic(encoding + ' ' + plain.body.length + ' -> ' + body.length + ' bytes');
  }
  for (const path of ['/small','/range','/private']) {
    assert.equal((await request(path,'gzip')).headers['content-encoding'], undefined);
  }
});
