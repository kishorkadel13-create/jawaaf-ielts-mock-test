import test from 'node:test';
import assert from 'node:assert/strict';
import { hasMedia } from '../src/components/homepage/experience/instructorMedia.ts';

test('media detection rejects SPA HTML and accepts video or MP4 signatures', async () => {
  const originalFetch = globalThis.fetch;
  const signal = new AbortController().signal;
  try {
    globalThis.fetch = async () => new Response(null, { headers: { 'content-type': 'text/html' } });
    assert.equal(await hasMedia('/missing.mp4', signal), false);
    globalThis.fetch = async () => new Response(null, { headers: { 'content-type': 'video/mp4' } });
    assert.equal(await hasMedia('/video.mp4', signal), true);
    globalThis.fetch = async (_url, options) => options.method === 'HEAD'
      ? new Response(null, { headers: { 'content-type': 'application/octet-stream' } })
      : new Response(new Uint8Array([0, 0, 0, 24, 102, 116, 121, 112, 0, 0, 0, 0]));
    assert.equal(await hasMedia('/video.mp4', signal), true);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
