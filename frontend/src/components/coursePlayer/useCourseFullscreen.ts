import { useEffect, useLayoutEffect, useRef, useState } from 'react';

type WebkitElement = HTMLElement & { webkitRequestFullscreen?: () => void | Promise<void> };
type WebkitDocument = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => void | Promise<void>;
  webkitFullscreenEnabled?: boolean;
};
type Mode = 'inline' | 'native' | 'viewport';

const fullscreenElement = () => document.fullscreenElement || (document as WebkitDocument).webkitFullscreenElement || null;
const diagnostic = (event: string, stage: HTMLElement | null, video: HTMLVideoElement | null) => {
  if (!import.meta.env.DEV && !['request-rejected', 'request-threw', 'fullscreen-error', 'viewport-failed'].includes(event)) return;
  const details = {
    event,
    standard: Boolean(stage?.requestFullscreen),
    webkit: Boolean((stage as WebkitElement | null)?.webkitRequestFullscreen),
    enabled: document.fullscreenEnabled ?? (document as WebkitDocument).webkitFullscreenEnabled,
    readyState: video?.readyState,
    player: stage ? [stage.clientWidth, stage.clientHeight] : null,
    video: video ? [video.videoWidth, video.videoHeight] : null,
  };
  if (import.meta.env.DEV) console.debug('[course fullscreen]', details);
  else console.warn('[course fullscreen]', details);
};

export function useCourseFullscreen() {
  const stageRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const modeRef = useRef<Mode>('inline');
  const mounted = useRef(false);
  const checkTimer = useRef<number | undefined>(undefined);
  const mobile = useRef(false);
  const [mode, setMode] = useState<Mode>('inline');
  const [error, setError] = useState('');
  const updateMode = (next: Mode) => {
    modeRef.current = next;
    if (mounted.current) setMode(next);
  };
  const clearCheck = () => window.clearTimeout(checkTimer.current);
  const enterViewport = () => {
    if (!mounted.current || fullscreenElement() === stageRef.current || modeRef.current === 'viewport') return;
    clearCheck();
    const dialog = dialogRef.current;
    if (!dialog) return;
    try {
      dialog.close();
      dialog.showModal();
      updateMode('viewport');
      setError('');
      diagnostic('viewport', stageRef.current, stageRef.current?.querySelector('video') || null);
    } catch {
      if (!dialog.open) {
        try { dialog.show(); } catch { /* The retry button remains available. */ }
      }
      setError('Fullscreen is unavailable on this device. Please try again.');
      diagnostic('viewport-failed', stageRef.current, null);
    }
  };

  const enter = () => {
    const stage = stageRef.current as WebkitElement | null;
    if (!stage) return;
    // Keep mobile fullscreen in the top layer so custom controls remain available.
    mobile.current = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent)
      || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (mobile.current) { enterViewport(); return; }
    const request = stage.requestFullscreen || stage.webkitRequestFullscreen;
    if (!request || document.fullscreenEnabled === false && !stage.webkitRequestFullscreen) {
      enterViewport();
      return;
    }
    try {
      const result = request.call(stage);
      setError('');
      diagnostic('request', stage, stage.querySelector('video'));
      if (result && typeof result.then === 'function') {
        void result.catch(() => {
          diagnostic('request-rejected', stage, stage.querySelector('video'));
          enterViewport();
        });
      }
      // Some prefixed implementations return void and can silently decline.
      clearCheck();
      checkTimer.current = window.setTimeout(() => {
        if (!fullscreenElement() && modeRef.current === 'inline') enterViewport();
      }, 1000);
    } catch {
      diagnostic('request-threw', stage, stage.querySelector('video'));
      enterViewport();
    }
  };

  const exit = () => {
    clearCheck();
    if (modeRef.current === 'viewport') {
      const dialog = dialogRef.current;
      if (dialog?.open) {
        dialog.close();
        dialog.show();
      }
      updateMode('inline');
      return;
    }
    if (stageRef.current && fullscreenElement() === stageRef.current) {
      try {
        const doc = document as WebkitDocument;
        const result = document.exitFullscreen ? document.exitFullscreen() : doc.webkitExitFullscreen?.();
        if (result && typeof result.then === 'function') {
          void result.catch(() => setError('Could not exit fullscreen. Use your browser’s exit control.'));
        }
      } catch {
        setError('Could not exit fullscreen. Use your browser’s exit control.');
      }
    }
  };

  useEffect(() => {
    mounted.current = true;
    const sync = () => {
      clearCheck();
      const active = fullscreenElement();
      if (active && active === stageRef.current) {
        if (modeRef.current === 'native') return;
        updateMode('native');
      } else if (modeRef.current === 'native') {
        updateMode('inline');
      }
    };
    const failed = () => {
      diagnostic('fullscreen-error', stageRef.current, null);
      enterViewport();
    };
    const video = stageRef.current?.querySelector('video');
    const nativeVideoEvent = () => diagnostic('native-video-event', stageRef.current, video || null);
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('webkitfullscreenchange', sync);
    document.addEventListener('fullscreenerror', failed);
    document.addEventListener('webkitfullscreenerror', failed);
    video?.addEventListener('webkitbeginfullscreen', nativeVideoEvent);
    video?.addEventListener('webkitendfullscreen', nativeVideoEvent);
    return () => {
      mounted.current = false;
      clearCheck();
      document.removeEventListener('fullscreenchange', sync);
      document.removeEventListener('webkitfullscreenchange', sync);
      document.removeEventListener('fullscreenerror', failed);
      document.removeEventListener('webkitfullscreenerror', failed);
      video?.removeEventListener('webkitbeginfullscreen', nativeVideoEvent);
      video?.removeEventListener('webkitendfullscreen', nativeVideoEvent);
      if (stageRef.current && fullscreenElement() === stageRef.current) {
        try {
          const doc = document as WebkitDocument;
          const result = document.exitFullscreen ? document.exitFullscreen() : doc.webkitExitFullscreen?.();
          if (result) void result.catch(() => undefined);
        } catch { /* The browser may already have exited. */ }
      }
    };
    // The controller reads live refs and does not depend on playback state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useLayoutEffect(() => {
    if (mode !== 'viewport') return;
    const body = document.body;
    const y = window.scrollY;
    const previous = { position: body.style.position, top: body.style.top, width: body.style.width, overflow: body.style.overflow };
    body.style.position = 'fixed';
    body.style.top = '-' + y + 'px';
    body.style.width = '100%';
    body.style.overflow = 'hidden';
    return () => {
      Object.assign(body.style, previous);
      window.scrollTo(0, y);
    };
  }, [mode]);

  return { stageRef, dialogRef, mode, error, enter, exit, mobileViewport: mode === 'viewport' && mobile.current };
}
