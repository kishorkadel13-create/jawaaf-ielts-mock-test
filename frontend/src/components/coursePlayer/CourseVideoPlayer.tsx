import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { Maximize2, Minimize2, Pause, Play, RotateCcw, RotateCw, Volume2, VolumeX } from 'lucide-react';
import { useCourseFullscreen } from './useCourseFullscreen';
import './coursePlayer.css';

type Props = {
  videoRef: RefObject<HTMLVideoElement | null>;
  source: string;
  iframeSource?: string;
  isIframe: boolean;
  title: string;
  poster?: string;
  onTimeUpdate: () => void;
  onEnded: () => void;
  onMetadata: (video: HTMLVideoElement) => void;
  onMediaError: () => void;
  children: ReactNode;
};

const speeds = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
const timeLabel = (value: number) => {
  const seconds = Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
  const hours = Math.floor(seconds / 3600);
  return (hours ? hours + ':' : '') + String(Math.floor(seconds / 60) % 60).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
};

export function CourseVideoPlayer({ videoRef, source, iframeSource, isIframe, title, poster, onTimeUpdate, onEnded, onMetadata, onMediaError, children }: Props) {
  const { stageRef, dialogRef, mode, error, enter, exit } = useCourseFullscreen();
  const [playing, setPlaying] = useState(false);
  const [visible, setVisible] = useState(true);
  const [muted, setMuted] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [ratio, setRatio] = useState(16 / 9);
  const [interacting, setInteracting] = useState(false);
  const [message, setMessage] = useState('');
  const tap = useRef<{ time: number; side: number } | null>(null);
  const tapTimer = useRef<number | undefined>(undefined);
  const frameRequest = useRef<number | undefined>(undefined);

  useEffect(() => {
    setPlaying(false); setVisible(true); setTime(0); setDuration(0); setRatio(16 / 9); setMessage('');
    return () => window.clearTimeout(tapTimer.current);
  }, [source, iframeSource]);

  useEffect(() => {
    if (!playing || !visible || interacting || isIframe) return;
    const timer = window.setTimeout(() => setVisible(false), 3000);
    return () => window.clearTimeout(timer);
  }, [playing, visible, interacting, isIframe]);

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
      const result = video.play();
      if (result) void result.catch(() => setMessage('Playback could not start. Tap Play to retry.'));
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
    const side = event.clientX < rect.left + rect.width / 2 ? -1 : 1;
    const now = Date.now();
    if (tap.current && now - tap.current.time < 280 && tap.current.side === side) {
      window.clearTimeout(tapTimer.current);
      tap.current = null;
      seek((videoRef.current?.currentTime || 0) + side * 10);
      return;
    }
    tap.current = { time: now, side };
    window.clearTimeout(tapTimer.current);
    tapTimer.current = window.setTimeout(() => { tap.current = null; setVisible(v => playing ? !v : true); }, 280);
  };
  const expanded = mode !== 'inline';
  const fullscreenButton = <button type="button" className="course-control-button" onClick={expanded ? exit : enter}
    aria-label={expanded ? 'Exit fullscreen' : 'Enter fullscreen'} title={expanded ? 'Exit fullscreen' : 'Enter fullscreen'}>
    {expanded ? <Minimize2 size={21}/> : <Maximize2 size={21}/>}
  </button>;

  return <dialog ref={dialogRef} open aria-label={title + ' video player'} className="course-player-dialog" onCancel={event => { event.preventDefault(); exit(); }}>
    <div ref={stageRef} className={'course-player-stage' + (expanded ? ' is-expanded' : '')}
      style={{ '--video-ratio': ratio } as CSSProperties}>
      <div className="course-media-surface">
        {isIframe ? <iframe src={iframeSource} title={title}
          allow="autoplay; encrypted-media; picture-in-picture" sandbox="allow-scripts allow-same-origin allow-presentation"
          className="course-embedded-video" /> :
          <video ref={videoRef} src={source} draggable={false} playsInline preload="metadata" poster={poster}
            controlsList="nodownload noremoteplayback nofullscreen" disablePictureInPicture disableRemotePlayback
            className="course-native-video" onContextMenu={event => event.preventDefault()} onDragStart={event => event.preventDefault()}
            onPlay={() => { setPlaying(true); setVisible(true); setMessage(''); }}
            onPause={() => { setPlaying(false); setVisible(true); }}
            onVolumeChange={event => setMuted(event.currentTarget.muted)}
            onRateChange={event => setSpeed(event.currentTarget.playbackRate)}
            onTimeUpdate={event => { setTime(event.currentTarget.currentTime); onTimeUpdate(); }}
            onEnded={() => { setPlaying(false); setVisible(true); onEnded(); }}
            onError={onMediaError}
            onLoadedMetadata={event => {
              const video = event.currentTarget;
              if (Number.isFinite(video.duration)) setDuration(video.duration);
              if (video.videoWidth && video.videoHeight) setRatio(video.videoWidth / video.videoHeight);
              onMetadata(video);
            }} />}
        {children}
      </div>
      {!isIframe && <>
        <button type="button" className="course-touch-surface" aria-label="Show or hide video controls"
          onPointerUp={surfaceTap} onClick={event => { if (event.detail === 0) setVisible(v => playing ? !v : true); }} />
        {visible && <div className="course-controls" onPointerEnter={event => { if (event.pointerType === 'mouse') setInteracting(true); }}
          onPointerLeave={() => setInteracting(false)} onFocus={event => { if (event.target.matches(':focus-visible')) setInteracting(true); }}
          onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setInteracting(false); }}>
          <div className="course-controls-top"><span>{title}</span>{fullscreenButton}</div>
          <div className="course-controls-center">
            <button type="button" className="course-control-button" aria-label="Rewind 10 seconds" onClick={() => seek(time - 10)}><RotateCcw size={22}/><small>10</small></button>
            <button type="button" className="course-control-button course-play-button" aria-label={playing ? 'Pause' : 'Play'} onClick={togglePlay}>
              {playing ? <Pause size={27} fill="currentColor"/> : <Play size={27} fill="currentColor"/>}
            </button>
            <button type="button" className="course-control-button" aria-label="Forward 10 seconds" onClick={() => seek(time + 10)}><RotateCw size={22}/><small>10</small></button>
          </div>
          <div className="course-controls-bottom">
            <input type="range" min={0} max={duration || 1} step={0.1} value={Math.min(time, duration || 1)} aria-label="Video progress"
              onPointerDown={() => setInteracting(true)} onPointerUp={() => setInteracting(false)}
              onPointerCancel={() => setInteracting(false)} onChange={event => seek(Number(event.target.value))}/>
            <div className="course-controls-row">
              <button type="button" className="course-control-button" aria-label={muted ? 'Unmute' : 'Mute'}
                onClick={() => { if (videoRef.current) videoRef.current.muted = !videoRef.current.muted; }}>
                {muted ? <VolumeX size={20}/> : <Volume2 size={20}/>}
              </button>
              <span className="course-time">{timeLabel(time)} / {timeLabel(duration)}</span>
              <select aria-label="Playback speed" value={speed} onChange={event => {
                if (videoRef.current) videoRef.current.playbackRate = Number(event.target.value);
              }}>{speeds.map(value => <option key={value} value={value}>{value.toFixed(2)}x</option>)}</select>
              {fullscreenButton}
            </div>
          </div>
        </div>}
        {!visible && expanded && <div className="course-exit-only">{fullscreenButton}</div>}
      </>}
      {isIframe && <div className="course-iframe-fullscreen">{fullscreenButton}</div>}
      {(error || message) && <div className="course-player-message" role="status">{error || message}
        <button type="button" onClick={error ? enter : togglePlay}>Retry</button></div>}
    </div>
  </dialog>;
}
