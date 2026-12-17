import test from 'node:test';
import assert from 'node:assert/strict';
import { deliverDriveRanges, DRIVE_RANGE_BYTES, planDriveRange } from '../src/utils/driveRangeDelivery.js';
import { createPlaybackDiagnostics, safeByteRange } from '../src/utils/playbackDiagnostics.js';
import { EventEmitter } from 'node:events';

test('caps open and large ranges while preserving small and seek requests', () => {
  assert.equal(planDriveRange('bytes=0-').range, 'bytes=0-4194303');
  assert.equal(planDriveRange('bytes=1048576-2097151').range, 'bytes=1048576-2097151');
  assert.equal(planDriveRange('bytes=5000000-').range, 'bytes=5000000-9194303');
  assert.equal(planDriveRange('bytes=-1024').range, 'bytes=-1024');
  assert.throws(() => planDriveRange('bytes=10-2'), { code: 'DRIVE_INVALID_RANGE' });
});

test('returns real partial media for an open-ended request', async () => {
  const result = await deliverDriveRanges('bytes=0-', async range => {
    assert.equal(range, 'bytes=0-4194303');
    return new Response('abc', { status: 206, headers: { 'content-range': 'bytes 0-2/20', 'content-type': 'video/mp4' } });
  });
  assert.equal(result.status, 206);
  assert.equal(result.headers.get('content-range'), 'bytes 0-2/20');
  assert.equal(await result.text(), 'abc');
});

test('streams contiguous ranges for a request without Range', async () => {
  const bytes = new Uint8Array(DRIVE_RANGE_BYTES + 3).fill(7);
  const calls = [];
  const result = await deliverDriveRanges(undefined, async range => {
    calls.push(range);
    const [, a, b] = /^bytes=(\d+)-(\d+)$/.exec(range);
    const start = Number(a), end = Math.min(Number(b), bytes.length - 1);
    return new Response(bytes.slice(start, end + 1), { status: 206, headers: {
      'content-range': `bytes ${start}-${end}/${bytes.length}`, 'content-type': 'video/mp4'
    } });
  });
  assert.equal(result.status, 200);
  assert.equal(result.headers.get('content-range'), null);
  assert.equal(result.headers.get('content-length'), String(bytes.length));
  assert.deepEqual(new Uint8Array(await result.arrayBuffer()), bytes);
  assert.equal(calls.length, 2);
});

test('rejects mismatched upstream ranges and preserves upstream 416', async () => {
  await assert.rejects(deliverDriveRanges('bytes=10-20', async () =>
    new Response('abc', { status: 206, headers: { 'content-range': 'bytes 0-2/100' } })), { code: 'DRIVE_INVALID_RANGE' });
  const result = await deliverDriveRanges('bytes=100-', async () =>
    new Response(null, { status: 416, headers: { 'content-range': 'bytes */100' } }));
  assert.equal(result.status, 416);
});

test('diagnostics correlate responses without logging arbitrary headers or secrets', () => {
  const res = Object.assign(new EventEmitter(), { statusCode: 502, setHeader() {}, writableFinished: true });
  const logs = [];
  const trace = createPlaybackDiagnostics({ headers: { range: 'secret-token' } }, res, line => logs.push(line));
  trace.upstream(new Response(null, { status: 502, headers: { 'content-type': 'text/html; token=secret' } }), 'drive_initial_response');
  trace.failure('upstream_fetch', 'DRIVE_QUOTA_EXCEEDED');
  res.emit('finish'); res.emit('close');
  assert.equal(logs.length, 1);
  assert.equal(JSON.parse(logs[0]).range, 'invalid');
  assert.equal(JSON.parse(logs[0]).upstreamStatus, 502);
  assert.ok(!logs[0].includes('secret'));
  assert.equal(safeByteRange('bytes=0-1'), 'bytes=0-1');
});
