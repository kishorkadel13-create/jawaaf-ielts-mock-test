import { useAdaptiveSource } from './useAdaptiveSource';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { LoaderCircle, Maximize2, Minimize2, Pause, Play, RotateCcw, RotateCw, Volume2, VolumeX } from 'lucide-react';
import { useCourseFullscreen } from './useCourseFullscreen';
import { playbackMetrics, recordMediaTiming, reportPlaybackMetrics } from './playbackMetrics.js';
import './coursePlayer.css';

type Props = {
  videoRef: RefObject<HTMLVideoElement | null>;
  source: string;
  adaptive?: boolean;
  iframeSource?: string;
  isIframe: boolean;
  title: string;
  poster?: string;
  onTimeUpdate: () => void;
  onPause?: () => void;
  notice?: { kind: 'connecting' | 'reconnecting' | 'failed' | 'revoked'; text: string } | null;
  onRetry?: () => void;
  onEnded: () => void;
  onMetadata: (video: HTMLVideoElement) => void;
  onMediaError: () => void;
  onPlayFailure?: (error: unknown) => void;
  children: ReactNode;
};

const speeds = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
const timeLabel = (value: number) => {
  const seconds = Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
  const hours = Math.floor(seconds / 3600);
  return (hours ? hours + ':' : '') + String(Math.floor(seconds / 60) % 60).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
};

export function CourseVideoPlayer({ videoRef, source, adaptive = false, iframeSource, isIframe, title, poster, onTimeUpdate, onPause, notice, onRetry, onEnded, onMetadata, onMediaError, onPlayFailure, children }: Props) {
  const { stageRef, dialogRef, mode, error, enter, exit, mobileViewport } = useCourseFullscreen();
  const recover = useAdaptiveSource(videoRef, source, adaptive && !isIframe);
  const [playing, setPlaying] = useState(false);
  const [visible, setVisible] = useState(true);
  const [muted, setMuted] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [ratio, setRatio] = useState(16 / 9);
  const [interacting, setInteracting] = useState(false);
  const [message, setMessage] = useState('');
  const [metadataReady, setMetadataReady] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const tap = useRef<{ time: number; side: number } | null>(null);
  const tapTimer = useRef<number | undefined>(undefined);
  const frameRequest = useRef<number | undefined>(undefined);
  const lastTimeUpdate = useRef(0);
  const frameCallback = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (!isIframe) playbackMetrics.count('playerMounts');
    return () => { if (!isIframe) playbackMetrics.count('playerUnmounts'); };
  }, [isIframe]);

  useEffect(() => {
    if (!isIframe) {
      playbackMetrics.count('sourceAssignments');
    }
    setPlaying(false); setVisible(true); setTime(0); setDuration(0); setBuffered(0); setRatio(16 / 9); setMessage('');
    setMetadataReady(false); setBuffering(false);
    const video = videoRef.current;
    return () => {
      window.clearTimeout(tapTimer.current);
      if (frameCallback.current !== undefined) video?.cancelVideoFrameCallback?.(frameCallback.current);
      frameCallback.current = undefined;
    };
  }, [source, iframeSource, isIframe, videoRef]);

  useEffect(() => {
    if (mode === 'inline' || !playing || !visible || interacting || isIframe) return;
    const timer = window.setTimeout(() => setVisible(false), 3000);
    return () => window.clearTimeout(timer);
  }, [playing, visible, interacting, isIframe, mode]);

  useEffect(() => { setVisible(true); }, [mode]);

  // Keep the global chat launcher away from the player and lesson navigation on small screens.
  useEffect(() => {
    const check = () => {
      const launcher = document.querySelector('.hooty-launcher');
      const stage = stageRef.current;
      const overlaps = (a: DOMRect, b: DOMRect) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
      const covered = window.innerWidth < 1024 && Boolean(launcher && stage && [
        stage, ...document.querySelectorAll('[data-course-navigation]')
      ].some(el => overlaps(el.getBoundingClientRect(), launcher.getBoundingClientRect())));
      document.body.classList.toggle('course-player-covering', covered);
    };
    const schedule = () => {
      if (frameRequest.current !== undefined) return;
      frameRequest.current = window.requestAnimationFrame(() => { frameRequest.current = undefined; check(); });
    };
    check();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    window.visualViewport?.addEventListener('resize', schedule);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedule);
    if (stageRef.current) observer?.observe(stageRef.current);
    return () => {
      observer?.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      window.visualViewport?.removeEventListener('resize', schedule);
      if (frameRequest.current !== undefined) window.cancelAnimationFrame(frameRequest.current);
      frameRequest.current = undefined;
      document.body.classList.remove('course-player-covering');
    };
  }, [stageRef]);

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      playbackMetrics.mark('play');
      playbackMetrics.count('playRequests');
      if (playbackMetrics.enabled && video.requestVideoFrameCallback && frameCallback.current === undefined) {
        frameCallback.current = video.requestVideoFrameCallback(() => {
          playbackMetrics.mark('frame');
          recordMediaTiming(video.currentSrc);
          reportPlaybackMetrics();
        });
      }
      const result = video.play();
      if (result) void result.catch((error: unknown) => {
        const name = error instanceof Error ? error.name : '';
        // Loading or pausing can abort a pending play request during recovery.
        if (name === 'AbortError') return;
        if (name === 'NotAllowedError') setMessage('Tap Play to allow video playback.');
        else if (onPlayFailure) onPlayFailure(error);
        else setMessage('Playback could not start. Tap Play to retry.');
      });
    } else video.pause();
    setVisible(true);
  };
  const seek = (value: number) => {
    const video = videoRef.current;
    if (!video || !Number.isFinite(video.duration)) return;
    video.currentTime = Math.max(0, Math.min(video.duration, value));
    setTime(video.currentTime);
    setVisible(true);
  };
  const surfaceTap = (event: React.PointerEvent<HTMLButtonElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const rotated = mobileViewport && window.matchMedia('(orientation: portrait)').matches;
    const side = (rotated ? event.clientY < rect.top + rect.height / 2
      : event.clientX < rect.left + rect.width / 2) ? -1 : 1;
    const now = Date.now();
    if (tap.current && now - tap.current.time < 280 && tap.current.side === side) {
      window.clearTimeout(tapTimer.current);
      tap.current = null;
      seek((videoRef.current?.currentTime || 0) + side * 10);
      return;
    }
    tap.current = { time: now, side };
    window.clearTimeout(tapTimer.current);
    tapTimer.current = window.setTimeout(() => { tap.current = null; setVisible(v => expanded && playing ? !v : true); }, 280);
  };
  const expanded = mode !== 'inline';
  const fullscreenButton = <button type="button" className="course-control-button" onClick={expanded ? exit : enter}
    aria-label={expanded ? 'Exit fullscreen' : 'Enter fullscreen'} title={expanded ? 'Exit fullscreen' : 'Enter fullscreen'}>
    {expanded ? <Minimize2 size={21}/> : <Maximize2 size={21}/>}
  </button>;

  return <dialog ref={dialogRef} open aria-label={title + ' video player'} className="course-player-dialog" onCancel={event => { event.preventDefault(); exit(); }}>
    <div ref={stageRef} className={'course-player-stage' + (expanded ? ' is-expanded' : '') + (mobileViewport ? ' is-mobile-viewport' : '') + (isIframe ? ' is-embedded' : '')}
      style={{ '--video-ratio': ratio } as CSSProperties}>
      <div className="course-video-area"><div className="course-media-surface">
        {isIframe ? <iframe src={iframeSource} title={title}
          allow="autoplay; encrypted-media; picture-in-picture" sandbox="allow-scripts allow-same-origin allow-presentation"
          className="course-embedded-video" /> :
          <video ref={videoRef} src={adaptive ? undefined : source} draggable={false} playsInline preload="metadata" poster={poster}
            controlsList="nodownload noremoteplayback nofullscreen" disablePictureInPicture disableRemotePlayback
            className="course-native-video" onContextMenu={event => event.preventDefault()} onDragStart={event => event.preventDefault()}
            onPlay={() => { setPlaying(true); setVisible(true); setMessage(''); }}
            onPlaying={() => {
              setBuffering(false); setMessage('');
              if (!videoRef.current?.requestVideoFrameCallback) {
                playbackMetrics.mark('playingFallback');
                reportPlaybackMetrics();
              }
            }}
            onCanPlay={() => playbackMetrics.mark('playable')}
            onWaiting={() => { if (videoRef.current && !videoRef.current.paused && videoRef.current.readyState < 3) setBuffering(true); }}
            onPause={() => { setPlaying(false); setBuffering(false); setVisible(true); onPause?.(); }}
            onVolumeChange={event => setMuted(event.currentTarget.muted)}
            onRateChange={event => setSpeed(event.currentTarget.playbackRate)}
            onProgress={event => {
              const video = event.currentTarget;
              if (Number.isFinite(video.duration) && video.duration > 0 && video.buffered.length) {
                setBuffered(Math.min(100, video.buffered.end(video.buffered.length - 1) / video.duration * 100));
              }
            }}
            onTimeUpdate={event => {
              if (Date.now() - lastTimeUpdate.current >= 1000) {
                lastTimeUpdate.current = Date.now();
                setTime(event.currentTarget.currentTime);
              }
              onTimeUpdate();
            }}
            onEnded={() => { setPlaying(false); setVisible(true); onEnded(); }}
            onError={() => recover.current ? recover.current() : onMediaError?.()}
            onLoadedMetadata={event => {
              const video = event.currentTarget;
              playbackMetrics.mark('metadata');
              recordMediaTiming(video.currentSrc);
              setMetadataReady(true);
              if (Number.isFinite(video.duration)) setDuration(video.duration);
              if (video.videoWidth && video.videoHeight) setRatio(video.videoWidth / video.videoHeight);
              onMetadata(video);
            }} />}
        {children}
        {!isIframe && <button type="button" className="course-touch-surface" aria-label="Show or hide video controls"
          onPointerUp={surfaceTap} onClick={event => { if (event.detail === 0) setVisible(v => mode !== 'inline' && playing ? !v : true); }} />}
        {!isIframe && (!metadataReady || buffering) && !notice && !message &&
          <div className="course-loading" role="status"><LoaderCircle size={24} className="animate-spin"/>
            <span>{metadataReady ? 'Buffering…' : 'Loading video…'}</span></div>}
      </div></div>
      {!isIframe && (mode === 'inline' || visible || !playing) &&
        <div className="course-controls" onPointerEnter={event => { if (event.pointerType === 'mouse') setInteracting(true); }}
          onPointerLeave={() => setInteracting(false)}
          onFocus={() => setInteracting(true)}
          onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setInteracting(false); }}>
          <input type="range" min={0} max={duration || 1} step={0.1} value={Math.min(time, duration || 1)} aria-label="Video progress"
            style={{ '--progress': (duration ? time / duration * 100 : 0) + '%', '--buffered': buffered + '%' } as CSSProperties}
            onPointerDown={() => setInteracting(true)} onPointerUp={() => setInteracting(false)}
            onPointerCancel={() => setInteracting(false)} onChange={event => seek(Number(event.target.value))}/>
          <div className="course-controls-row">
            <button type="button" className="course-control-button" aria-label={playing ? 'Pause' : 'Play'} onClick={togglePlay}>
              {playing ? <Pause size={22} fill="currentColor"/> : <Play size={22} fill="currentColor"/>}
            </button>
            <div className="course-skip-controls">
              <button type="button" className="course-control-button" aria-label="Rewind 10 seconds" onClick={() => seek(time - 10)}><RotateCcw size={20}/><small>10</small></button>
              <button type="button" className="course-control-button" aria-label="Forward 10 seconds" onClick={() => seek(time + 10)}><RotateCw size={20}/><small>10</small></button>
            </div>
            <span className="course-time">{timeLabel(time)} / {metadataReady && duration > 0 ? timeLabel(duration) : '—'}</span>
            <button type="button" className="course-control-button course-volume" aria-label={muted ? 'Unmute' : 'Mute'}
              onClick={() => { if (videoRef.current) videoRef.current.muted = !videoRef.current.muted; }}>
              {muted ? <VolumeX size={20}/> : <Volume2 size={20}/>}
            </button>
            <details className="course-mobile-settings" onToggle={event => setInteracting(event.currentTarget.open)}>
              <summary aria-label="Playback settings">⋮</summary>
              <div className="course-settings-menu">
                <button type="button" onClick={() => { if (videoRef.current) videoRef.current.muted = !videoRef.current.muted; }}>{muted ? 'Unmute' : 'Mute'}</button>
                <button type="button" onClick={() => seek(time - 10)}>Rewind 10s</button>
                <button type="button" onClick={() => seek(time + 10)}>Forward 10s</button>
              </div>
            </details>
            <select aria-label="Playback speed" value={speed} onChange={event => {
              if (videoRef.current) videoRef.current.playbackRate = Number(event.target.value);
            }}>{speeds.map(value => <option key={value} value={value}>{value}x</option>)}</select>
            {fullscreenButton}
          </div>
        </div>}
      {isIframe && <div className="course-iframe-fullscreen">{fullscreenButton}</div>}
      {notice && notice.kind !== 'connecting' && <div className="course-player-message" role="status">
        {notice.text}{notice.kind === 'failed' && <button type="button" onClick={onRetry}>Retry</button>}
      </div>}
      {(error || message) && <div className="course-player-message" role="status">{error || message}
        <button type="button" onClick={error ? enter : togglePlay}>Retry</button></div>}
    </div>
  </dialog>;
}
