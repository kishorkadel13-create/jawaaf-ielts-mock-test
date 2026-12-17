// Serialize starts within this tab and share a pending start across React remounts.
// A short release grace period covers Strict Mode's setup/cleanup replay.
export function createPlaybackLeaseManager({ start, end, schedule = setTimeout, cancel = clearTimeout }) {
  const leases = new Map();
  let queue = Promise.resolve();
  const enqueue = (operation) => {
    const result = queue.then(operation);
    queue = result.catch(() => undefined);
    return result;
  };

  return {
    acquire(key, lessonId) {
      // A different lesson may start before the previous lease's grace timer.
      // Retire it now so a rapid A → B → A cannot reuse a revoked session.
      for (const [otherKey, other] of leases) {
        if (otherKey === key || other.refs) continue;
        if (other.timer !== null) cancel(other.timer);
        leases.delete(otherKey);
        void enqueue(async () => {
          const session = await other.promise.catch(() => null);
          if (session?.session_id) await end(session.session_id).catch(() => undefined);
        });
      }
      let lease = leases.get(key);
      if (!lease) {
        lease = { refs: 0, timer: null, promise: null };
        leases.set(key, lease);
        lease.promise = enqueue(() => start(lessonId)).catch(error => {
          if (leases.get(key) === lease) leases.delete(key);
          throw error;
        });
      }
      if (lease.timer !== null) cancel(lease.timer);
      lease.timer = null;
      lease.refs += 1;
      let released = false;
      return {
        session: lease.promise,
        release() {
          if (released) return;
          released = true;
          lease.refs -= 1;
          if (lease.refs) return;
          lease.timer = schedule(() => {
            if (lease.refs || leases.get(key) !== lease) return;
            leases.delete(key);
            void enqueue(async () => {
              const session = await lease.promise.catch(() => null);
              if (session?.session_id) await end(session.session_id).catch(() => undefined);
            });
          }, 250);
        }
      };
    }
  };
}

export function playbackFailureKind(error) {
  const code = error?.error || error?.response?.data?.error;
  const status = error?.status || error?.response?.status;
  if (['StudentLoginSessionInactive', 'PlaybackAccessRevoked', 'PremiumLocked', 'Forbidden',
    'PlaybackSessionExpired', 'PlaybackAccessRevoked', 'ProfileRequired', 'EmailNotVerified'].includes(code)) return 'terminal';
  if (status === 403 || status === 410) return 'terminal';
  // An expired JWT or unavailable auth service is not proof of revocation.
  return 'temporary';
}

export function playbackStartMessage(error) {
  const status = error?.status || error?.response?.status;
  const code = error?.error || error?.response?.data?.error;
  if (status === 429) return 'Too many playback requests. Wait one minute before retrying.';
  if (code === 'PlaybackSessionConflict' || status === 409) return 'Another playback session is starting. Wait briefly and retry.';
  if (code === 'PlaybackMigrationRequired' || code === 'PlaybackCookieSecretMissing')
    return 'Protected playback is not configured on the server. Please contact support.';
  if (status === 401) return 'Your login could not be verified. Sign in again to continue.';
  if (status === 403) return 'Your account does not have access to this lesson.';
  if (status === 410) return 'This playback session has ended. Reopen the lesson to continue.';
  return 'Playback could not be started. Please retry shortly.';
}

export const playbackRetryDelay = (attempt, random = Math.random) =>
  Math.round(Math.min(15000, 2000 * 2 ** attempt) * (0.8 + random() * 0.4));

// Count reloads until playback actually starts, including startup failures.
export const canRetryMediaRecovery = (hasPlayed, attempts) => attempts < (hasPlayed ? 4 : 2);

// Async recovery results belong to the attempt that started them.
export function createPlaybackAttemptGuard() {
  let generation = 0;
  return {
    begin: () => ++generation,
    invalidate: () => { generation += 1; },
    isCurrent: token => token === generation
  };
}
