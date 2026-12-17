import React, { useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { useProtectedCoursePlayback } from '../src/components/coursePlayer/useProtectedCoursePlayback';

const mode = new URLSearchParams(location.search).get('mode') || 'success';
function Harness() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const playback = useProtectedCoursePlayback({ lessonId: mode, userId: 'test', enabled: true, videoRef });
  useEffect(() => {
    if (!playback.sessionId || !['revoked', 'slow-heartbeat'].includes(mode)) return;
    document.dispatchEvent(new Event('visibilitychange'));
  }, [playback.sessionId]);
  useEffect(() => {
    if (playback.sessionId) void videoRef.current?.play().catch(error => {
      if (error.name !== 'AbortError') playback.mediaError(true);
    });
    // The test starts once per session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playback.sessionId]);
  return <main data-notice={playback.notice?.kind || ''}>
    {playback.sessionId && <video ref={videoRef} muted playsInline preload="metadata"
      src={'/test-media?mode=' + mode} onError={() => playback.mediaError()} />}
    <button onClick={playback.retry}>Retry</button>
  </main>;
}
createRoot(document.getElementById('root')!).render(<Harness />);
