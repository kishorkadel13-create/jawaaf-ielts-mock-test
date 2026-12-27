import test from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate } from 'node:timers';
import { canRetryMediaRecovery, createPlaybackAttemptGuard, createPlaybackLeaseManager, playbackFailureKind, playbackRetryDelay, playbackStartMessage } from '../src/components/coursePlayer/playbackLease.js';
import { createPlaybackMetrics } from '../src/components/coursePlayer/playbackMetrics.js';

const flush = () => new Promise(resolve => setImmediate(resolve));

test('a stale failure cannot replace a newer successful playback attempt', async () => {
  const guard = createPlaybackAttemptGuard();
  const first = guard.begin();
  const second = guard.begin();
  let state = 'loading';
  if (guard.isCurrent(second)) { state = 'playing'; guard.invalidate(); }
  await flush();
  if (guard.isCurrent(first)) state = 'failed';
  assert.equal(state, 'playing');
});

test('startup messages distinguish rate limits, configuration and access failures', () => {
  assert.match(playbackStartMessage({ status: 429 }), /one minute/);
  assert.match(playbackStartMessage({ status: 503, error: 'PlaybackMigrationRequired' }), /configured/);
  assert.match(playbackStartMessage({ status: 403 }), /access/);
  assert.match(playbackStartMessage({ status: 401 }), /Sign in/);
});
function fixture() {
  const events = [];
  const timers = new Map();
  let sequence = 0;
  const manager = createPlaybackLeaseManager({
    start: async lesson => { events.push('start:' + lesson); return { session_id: 's' + ++sequence }; },
    end: async id => { events.push('end:' + id); },
    schedule: callback => { const id = ++sequence; timers.set(id, callback); return id; },
    cancel: id => timers.delete(id)
  });
  return { manager, events, runTimers: () => { for (const [id, fn] of [...timers]) { timers.delete(id); fn(); } } };
}

test('Strict Mode replay shares the pending start and ends only after the last release', async () => {
  const { manager, events, runTimers } = fixture();
  const first = manager.acquire('u:a', 'a');
  first.release();
  const second = manager.acquire('u:a', 'a');
  assert.deepEqual(await first.session, await second.session);
  runTimers(); await flush();
  assert.deepEqual(events, ['start:a']);
  second.release(); runTimers(); await flush();
  assert.equal(events.length, 2);
  assert.match(events[1], /^end:s/);
});

test('rapid lesson changes retire old sessions instead of reusing revoked IDs', async () => {
  const { manager, events, runTimers } = fixture();
  const a = manager.acquire('u:a', 'a'); const first = await a.session; a.release();
  const b = manager.acquire('u:b', 'b'); await b.session; b.release();
  const again = manager.acquire('u:a', 'a'); const second = await again.session;
  assert.notEqual(first.session_id, second.session_id);
  assert.deepEqual(events.map(e => e.split(':')[0]), ['start', 'end', 'start', 'end', 'start']);
  again.release(); runTimers(); await flush();
});

test('failed starts can be retried without retaining a rejected lease', async () => {
  let starts = 0;
  const manager = createPlaybackLeaseManager({
    start: async () => { if (++starts === 1) throw Error('offline'); return { session_id: 'ok' }; },
    end: async () => {}
  });
  const first = manager.acquire('u:a', 'a');
  await assert.rejects(first.session);
  first.release();
  const next = manager.acquire('u:a', 'a');
  assert.equal((await next.session).session_id, 'ok');
  next.release();
});

test('temporary failures are distinct from revocation and retries are bounded', () => {
  for (const error of [{ status: 503 }, { error: 'NetworkError' }, { status: 401, error: 'Unauthorized' }, { status: 429 }])
    assert.equal(playbackFailureKind(error), 'temporary');
  for (const error of [{ status: 410 }, { status: 403 }, { status: 401, error: 'StudentLoginSessionInactive' }])
    assert.equal(playbackFailureKind(error), 'terminal');
  assert.equal(playbackRetryDelay(0, () => 0.5), 2000);
  assert.equal(playbackRetryDelay(10, () => 0.5), 15000);
});

test('startup and active playback recovery have bounded retry budgets', () => {
  assert.equal(canRetryMediaRecovery(false, 0), true);
  assert.equal(canRetryMediaRecovery(false, 1), true);
  assert.equal(canRetryMediaRecovery(false, 2), false);
  assert.equal(canRetryMediaRecovery(true, 3), true);
  assert.equal(canRetryMediaRecovery(true, 4), false);
});

test('startup metrics report observed timings and leave missing measurements unknown', () => {
  let now = 0;
  const metrics = createPlaybackMetrics(true, () => ++now);
  metrics.mark('selection'); metrics.mark('authorizationStart');
  metrics.mark('authorizationEnd'); metrics.mark('metadata');
  metrics.count('authorizationRequests'); metrics.mark('metadata');
  const report = metrics.report();
  assert.equal(report.authorizationMs, 1);
  assert.equal(report.selectionToMetadataMs, 3);
  assert.equal(report.playToFrameMs, null);
  assert.equal(report.counts.authorizationRequests, 1);
  assert.equal(createPlaybackMetrics(false).report(), null);
});
