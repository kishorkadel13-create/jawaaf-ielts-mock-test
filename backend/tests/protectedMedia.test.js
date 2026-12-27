import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { resolveGoogleDriveResponse } from '../src/utils/driveMedia.js';
import { sendProtectedMedia } from '../src/utils/protectedMediaResponse.js';

const source = 'https://drive.google.com/file/d/lesson123/view';
const form = '<form method="get" action="https://drive.usercontent.google.com/download"><input name="id" value="lesson123"><input name="confirm" value="t"><input name="uuid" value="test"></form>';
const html = body => new Response(body, { headers: { 'content-type': 'text/html' } });

test('Drive confirmation forwards the requested range and returns actual media', async () => {
  const calls = [];
  const response = await resolveGoogleDriveResponse(source, 'bytes=1024-2047', async (url, options) => {
    calls.push({ url, options });
    return calls.length === 1 ? html(form) : new Response(new Uint8Array(1024), {
      status: 206, headers: { 'content-type': 'video/mp4', 'content-range': 'bytes 1024-2047/4096' }
    });
  });
  assert.equal(response.status, 206);
  assert.equal(calls.length, 2);
  assert.equal(calls[1].options.headers.Range, 'bytes=1024-2047');
  assert.equal(new URL(calls[1].url).searchParams.get('id'), 'lesson123');
  await response.body.cancel();
});

test('Drive quota after confirmation remains a failure with a specific code', async () => {
  let count = 0;
  await assert.rejects(resolveGoogleDriveResponse(source, 'bytes=0-1', async () =>
    ++count === 1 ? html(form) : html('Too many users have viewed or downloaded this file recently.')),
  { code: 'DRIVE_QUOTA_EXCEEDED' });
  assert.equal(count, 2);
});

test('Drive access denial and untrusted confirmation links fail safely', async () => {
  await assert.rejects(resolveGoogleDriveResponse(source, '', async () => html('Request access')),
    { code: 'DRIVE_ACCESS_DENIED' });
  await assert.rejects(resolveGoogleDriveResponse(source, '', async () =>
    html('<a href="https://example.com/?confirm=t">download</a>')), { code: 'DRIVE_INVALID_DESTINATION' });
});

test('Express streams matching 200/206 responses and preserves 416', async () => {
  const app = express();
  app.get('/:mode', (req, res) => {
    const response = req.params.mode === 'partial'
      ? new Response('bc', { status: 206, headers: { 'content-type': 'video/mp4', 'content-length': '2', 'content-range': 'bytes 1-2/4', 'accept-ranges': 'bytes' } })
      : req.params.mode === 'invalid'
        ? new Response(null, { status: 416, headers: { 'content-range': 'bytes */4' } })
        : new Response('abcd', { headers: { 'content-type': 'video/mp4', 'content-length': '4' } });
    sendProtectedMedia(response, res, 'lesson');
  });
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const partial = await fetch(base + '/partial');
    assert.equal(partial.status, 206);
    assert.equal(partial.headers.get('content-range'), 'bytes 1-2/4');
    assert.equal(await partial.text(), 'bc');
    const full = await fetch(base + '/full');
    assert.equal(full.status, 200);
    assert.equal(full.headers.get('accept-ranges'), null);
    assert.equal(await full.text(), 'abcd');
    const invalid = await fetch(base + '/invalid');
    assert.equal(invalid.status, 416);
    assert.equal(invalid.headers.get('content-range'), 'bytes */4');
  } finally { await new Promise(resolve => server.close(resolve)); }
});
