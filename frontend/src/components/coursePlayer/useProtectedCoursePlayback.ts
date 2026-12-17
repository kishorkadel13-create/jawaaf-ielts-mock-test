import { useEffect, useRef, useState, type RefObject } from 'react';
import { api } from '../../services/api';
import { createPlaybackLeaseManager, mediaFailureAction, playbackFailureKind, playbackRetryDelay, playbackStartMessage } from './playbackLease.js';
import { playbackMetrics } from './playbackMetrics.js';

const requestOptions = { timeout: 10000, withCredentials: true, preserveAuthOnTransientFailure: true };
const leases = createPlaybackLeaseManager({
  start: async (lessonId: string) => (await api.post(`/courses/lessons/${lessonId}/playback`, {}, requestOptions)).data,
  end: async (id: string) => { await api.delete(`/courses/playback/${id}`, requestOptions); }
});

type Notice = { kind: 'connecting' | 'reconnecting' | 'failed' | 'revoked'; text: string } | null;
type Checkpoint = { time: number; rate: number; muted: boolean; playing: boolean };
type Options = { lessonId?: string; userId?: string; enabled: boolean; videoRef: RefObject<HTMLVideoElement | null> };
const reconnecting: Notice = { kind: 'reconnecting', text: 'Connection interrupted. Reconnecting…' };
const failed: Notice = { kind: 'failed', text: 'Unable to resume playback. Please try again.' };
const revoked: Notice = { kind: 'revoked', text: 'Your playback access has ended. Please reopen the lesson if you still have access.' };
const playStarted = new WeakMap<HTMLVideoElement, number>();
const sessionVideos = new Map<string, WeakRef<HTMLVideoElement>>();

// Native media errors hide HTTP statuses. Inspect only a one-byte range after
// failure, and discard the body even if the provider ignores Range.
async function inspectStream(video: HTMLVideoElement): Promise<number | undefined> {
  const source = video.currentSrc || video.src;
  if (!source || new URL(source, window.location.href).origin !== window.location.origin) return;
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch(source, {
      credentials: 'include', headers: { Range: 'bytes=0-0' }, cache: 'no-store', signal: controller.signal
    });
    const status = response.status;
    await response.body?.cancel().catch(() => undefined);
    return status;
  } catch { return undefined; }
  finally { window.clearTimeout(timeout); }
}

function diagnostic(event: string, video: HTMLVideoElement | null, attempt = 0, status?: number) {
  if (!import.meta.env.PROD && !import.meta.env.DEV) return;
  const ua = navigator.userAgent;
  const family = /Firefox/i.test(ua) ? 'Firefox' : /Edg/i.test(ua) ? 'Edge' : /Chrome|CriOS/i.test(ua) ? 'Chrome' : /Safari/i.test(ua) ? 'Safari' : 'Other';
  const details = { event, browser: family, device: /iPhone|Android|iPad/i.test(ua) ? 'mobile' : 'desktop',
    position: Math.floor(video?.currentTime || 0), ready: video?.readyState, network: navigator.onLine ? 'online' : 'offline',
    elapsed: video && playStarted.has(video) ? Math.floor((Date.now() - (playStarted.get(video) || 0)) / 1000) : 0,
    mediaCode: video?.error?.code, status, attempt };
  if (import.meta.env.DEV || /failed|revoked|error|recovery|auth-refreshed|page-reload|unexpected-pause|video-remounted/i.test(event)) {
    console.info('[course playback]', details);
  }
}

export function useProtectedCoursePlayback({ lessonId, userId, enabled, videoRef }: Options) {
  const key = enabled && lessonId && userId ? `${userId}:${lessonId}` : '';
  const [session, setSession] = useState<{ key: string; id: string } | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [attempt, setAttempt] = useState(0);
  const actions = useRef<{ mediaError: () => void; retry: () => void; playing: () => void } | null>(null);
  const checkpoint = useRef<Checkpoint>({ time: 0, rate: 1, muted: false, playing: false });
  const safetyPaused = useRef(false);
  const restoring = useRef(false);
  const blocked = useRef(false);
  const hasPlayed = useRef(false);
  const sessionId = session?.key === key ? session.id : '';

  useEffect(() => {
    setSession(null);
    setNotice(null);
    checkpoint.current = { time: 0, rate: 1, muted: false, playing: false };
    hasPlayed.current = false;
    if (!key || !lessonId) return;
    playbackMetrics.reset();
    playbackMetrics.mark('selection');
    let alive = true;
    let terminal = false;
    let confirmedAt = Date.now();
    let id = '';
    let timer: number | undefined;
    let safetyTimer: number | undefined;
    let heartbeat: Promise<boolean> | null = null;
    let recovering: Promise<void> | null = null;
    let recoveryCleanup: (() => void) | undefined;
    let failures = 0;
    let suspended = false;
    let needsReload = false;
    let mediaFailures = 0;
    let manualRequired = false;
    const lease = leases.acquire(key, lessonId);
    const clearTimer = () => window.clearTimeout(timer);
    const pauseForSafety = () => {
      blocked.current = true;
      const video = videoRef.current;
      if (video && !video.paused) {
        checkpoint.current.playing = true;
        suspended = true;
        safetyPaused.current = true;
        video.pause();
      }
    };
    const armSafety = () => {
      window.clearTimeout(safetyTimer);
      safetyTimer = window.setTimeout(() => {
        if (!alive || terminal || manualRequired) return;
        pauseForSafety();
        if (hasPlayed.current) {
          suspended = true;
          setNotice(reconnecting);
        }
      }, 60000);
    };
    const stop = () => {
      terminal = true;
      clearTimer();
      pauseForSafety();
      if (alive) setNotice(revoked);
      diagnostic('session-revoked', videoRef.current);
    };
    const schedule = (delay: number) => {
      clearTimer();
      if (alive && !terminal) timer = window.setTimeout(() => { void tick(); }, delay);
    };
    const validate = (): Promise<boolean> => {
      if (heartbeat) return heartbeat;
      if (!alive || terminal || !id || !navigator.onLine) return Promise.resolve(false);
      heartbeat = (async () => {
        try {
          await api.put(`/courses/playback/${id}/heartbeat`, {}, requestOptions);
          if (!alive) return false;
          confirmedAt = Date.now();
          armSafety();
          diagnostic('session-renewed', videoRef.current);
          return true;
        } catch (error) {
          if (!alive) return false;
          const e = error as { status?: number };
          diagnostic('heartbeat-failed', videoRef.current, failures, e.status);
          if (playbackFailureKind(error) === 'terminal') stop();
          return false;
        } finally { heartbeat = null; }
      })();
      return heartbeat;
    };
    const restore = async (reload: boolean) => {
      const video = videoRef.current;
      if (!video || !alive || terminal) return;
      const saved = { ...checkpoint.current };
      restoring.current = true;
      try {
      if (reload) {
        await new Promise<void>((resolve, reject) => {
          const finish = (error?: Error) => {
            window.clearTimeout(timeout);
            video.removeEventListener('loadedmetadata', loaded);
            video.removeEventListener('error', errored);
            recoveryCleanup = undefined;
            error ? reject(error) : resolve();
          };
          const loaded = () => finish();
          const errored = () => finish(new Error('Media unavailable'));
          const timeout = window.setTimeout(errored, 15000);
          recoveryCleanup = () => finish(new Error('Playback closed'));
          video.addEventListener('loadedmetadata', loaded, { once: true });
          video.addEventListener('error', errored, { once: true });
          video.load();
        });
      }
      if (!alive || terminal) return;
      blocked.current = false;
      if (Number.isFinite(video.duration) && saved.time > 0) video.currentTime = Math.min(saved.time, Math.max(0, video.duration - 0.1));
      video.playbackRate = saved.rate;
      video.muted = saved.muted;
      if (saved.playing) {
        try { await video.play(); } catch { /* A user tap may be required by the browser. */ }
      }
      suspended = false;
      needsReload = false;
      } finally { restoring.current = false; }
    };
    const showStreamFailure = async () => {
      const video = videoRef.current;
      const status = video ? await inspectStream(video) : undefined;
      if (!alive || terminal || !needsReload || !manualRequired) return;
      diagnostic('stream-recovery-failed', video, failures, status);
      setNotice(status === 401
        ? { kind: 'failed', text: 'The browser could not authorize the video stream. Retry or reopen this lesson.' }
        : status === 403
          ? { kind: 'failed', text: 'The video stream session was rejected. Reopen this lesson to continue.' }
          : status && status >= 500
            ? { kind: 'failed', text: 'The video provider is unavailable. Please retry shortly.' }
            : failed);
    };
    const recover = (reload: boolean) => {
      if (recovering || !alive || terminal) return;
      recovering = (async () => {
        setNotice(hasPlayed.current ? reconnecting : { kind: 'connecting', text: 'Loading video…' });
        diagnostic('recovery-attempt', videoRef.current, failures);
        try {
          if (!(await validate())) throw new Error('Validation unavailable');
          await restore(reload);
          if (alive && !terminal) {
            failures = 0;
            setNotice(null);
            diagnostic('recovery-success', videoRef.current);
            schedule(25000);
          }
        } catch {
          if (!alive || terminal) return;
          failures += 1;
          if (!hasPlayed.current || failures >= 4) {
            pauseForSafety();
            manualRequired = true;
            setNotice(failed);
            void showStreamFailure();
          } else schedule(playbackRetryDelay(failures - 1));
        } finally { recovering = null; }
      })();
    };
    async function tick() {
      if (!alive || terminal) return;
      const ok = await validate();
      if (!alive || terminal) return;
      if (manualRequired) { schedule(25000); return; }
      if (ok) {
        if (suspended || needsReload) { recover(needsReload); return; }
        failures = 0;
        blocked.current = false;
        setNotice(null);
        schedule(25000);
      } else {
        if (!navigator.onLine || Date.now() - confirmedAt > 60000) pauseForSafety();
        if (hasPlayed.current) setNotice(reconnecting);
        failures += 1;
        if (failures >= 4) {
          pauseForSafety();
          manualRequired = true;
          setNotice(hasPlayed.current ? failed : { kind: 'failed', text: 'Playback authorization could not be checked. Please retry.' });
        }
        else schedule(playbackRetryDelay(failures - 1));
      }
    }
    const online = () => { if (id && !terminal) { failures = 0; void tick(); } };
    const offline = () => {
      if (!id || terminal || manualRequired) return;
      pauseForSafety();
      if (hasPlayed.current) setNotice(reconnecting);
      schedule(playbackRetryDelay(0));
    };
    const visible = () => {
      if (document.visibilityState === 'visible' && id && !terminal) {
        if (Date.now() - confirmedAt > 60000) { pauseForSafety(); suspended = true; }
        failures = 0; void tick();
      }
    };
    const authRefreshed = () => diagnostic('auth-refreshed', videoRef.current);
    const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    if (navigation?.type === 'reload') diagnostic('page-reload', videoRef.current);
    actions.current = {
      mediaError: () => {
        if (!id || terminal || recovering) return;
        needsReload = true;
        mediaFailures += 1;
        const action = mediaFailureAction(hasPlayed.current, mediaFailures);
        if (!hasPlayed.current) {
          // Initial media errors are startup failures. Never repeatedly reload
          // metadata or create sessions before the student has watched a frame.
          manualRequired = true;
          setNotice(failed);
          void showStreamFailure();
          return;
        }
        pauseForSafety();
        if (action === 'manual') { manualRequired = true; setNotice(failed); void showStreamFailure(); }
        else recover(true);
      },
      retry: () => {
        if (!terminal) {
          failures = 0; mediaFailures = 0; manualRequired = false;
          recover(needsReload || Boolean(videoRef.current?.error));
        }
      },
      playing: () => { hasPlayed.current = true; }
    };
    window.addEventListener('online', online);
    window.addEventListener('offline', offline);
    document.addEventListener('visibilitychange', visible);
    window.addEventListener('course-auth-refreshed', authRefreshed);
    setNotice({ kind: 'connecting', text: 'Starting protected playback…' });
    void lease.session.then((result: { session_id: string }) => {
      if (!alive) return;
      id = result.session_id;
      playbackMetrics.mark('authorizationEnd');
      playbackMetrics.mark('sourceAvailable');
      playbackMetrics.count('sessions');
      playbackMetrics.count('sourceChanges');
      confirmedAt = Date.now();
      blocked.current = false;
      armSafety();
      setSession({ key, id });
      diagnostic('source-changed', videoRef.current);
      setNotice(null);
      schedule(25000);
    }).catch((error: unknown) => {
      if (!alive) return;
      const failure = error as { status?: number; error?: string };
      diagnostic('playback-start-failed', null, 0, failure.status);
      if (import.meta.env.DEV) console.info('[course playback startup]', JSON.stringify({
        status: failure.status, code: failure.error
      }));
      setNotice({ kind: playbackFailureKind(error) === 'terminal' ? 'revoked' : 'failed', text: playbackStartMessage(error) });
    });
    return () => {
      alive = false;
      clearTimer();
      window.clearTimeout(safetyTimer);
      recoveryCleanup?.();
      window.removeEventListener('online', online);
      window.removeEventListener('offline', offline);
      document.removeEventListener('visibilitychange', visible);
      window.removeEventListener('course-auth-refreshed', authRefreshed);
      actions.current = null;
      lease.release();
    };
  }, [key, lessonId, attempt, videoRef]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !sessionId) return;
    const previous = sessionVideos.get(sessionId)?.deref();
    if (previous && previous !== video) diagnostic('video-remounted', video);
    if (typeof WeakRef !== 'undefined') {
      if (sessionVideos.size >= 32) sessionVideos.delete(sessionVideos.keys().next().value!);
      sessionVideos.set(sessionId, new WeakRef(video));
    }
    const capture = () => {
      if (restoring.current) return;
      const saved = checkpoint.current;
      if (Number.isFinite(video.currentTime) && video.readyState >= 1) saved.time = video.currentTime;
      saved.rate = video.playbackRate;
      saved.muted = video.muted;
    };
    const play = () => {
      if (blocked.current) { safetyPaused.current = true; video.pause(); return; }
      capture(); checkpoint.current.playing = true;
      if (!playStarted.has(video)) playStarted.set(video, Date.now());
      diagnostic('playback-started', video);
    };
    const pause = () => {
      if (safetyPaused.current) { safetyPaused.current = false; return; }
      if (restoring.current) return;
      capture();
      if (video.error || video.readyState < 2) diagnostic('unexpected-pause', video);
      // A media failure or offline pause must retain the previous play intention.
      if (navigator.onLine && !video.error && video.readyState >= 2) checkpoint.current.playing = false;
    };
    const playing = () => actions.current?.playing();
    video.addEventListener('timeupdate', capture);
    video.addEventListener('ratechange', capture);
    video.addEventListener('volumechange', capture);
    video.addEventListener('play', play);
    video.addEventListener('pause', pause);
    video.addEventListener('playing', playing);
    diagnostic('video-mounted', video);
    return () => {
      video.removeEventListener('timeupdate', capture);
      video.removeEventListener('ratechange', capture);
      video.removeEventListener('volumechange', capture);
      video.removeEventListener('play', play);
      video.removeEventListener('pause', pause);
      video.removeEventListener('playing', playing);
    };
  }, [sessionId, videoRef]);

  const retry = () => {
    if (!sessionId) setAttempt(value => value + 1);
    else actions.current?.retry();
  };
  return { sessionId, notice, retry, mediaError: () => actions.current?.mediaError() };
}
