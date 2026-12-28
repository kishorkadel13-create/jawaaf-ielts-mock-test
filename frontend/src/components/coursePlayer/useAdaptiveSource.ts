import { useEffect, useRef, type RefObject } from 'react';

// Keep a single video element so the custom controls, watermark, progress,
// playback lease and fullscreen container remain attached across quality changes.
export function useAdaptiveSource(ref: RefObject<HTMLVideoElement | null>, source: string, enabled: boolean) {
  const recover = useRef<(() => void) | null>(null);
  useEffect(() => {
    const video = ref.current;
    if (!video || !enabled || !source) return;
    let disposed = false;
    let player: import('hls.js').default | undefined;
    let requested = false;
    let time = 0;
    const manifest = source + '&hls=master.m3u8';
    const capture = () => { if (video.currentTime > 0) time = video.currentTime; };
    const play = () => {
      requested = true;
    };
    const restore = () => {
      if (time > 0 && time < video.duration) video.currentTime = time;
    };
    const fallback = () => {
      if (disposed || !recover.current) return;
      recover.current = null;
      const resume = !video.paused || (requested && !!video.error);
      const rate = video.playbackRate;
      player?.destroy();
      player = undefined;
      video.removeEventListener('timeupdate', capture);
      video.addEventListener('loadedmetadata', restore, { once: true });
      video.src = source;
      video.playbackRate = rate;
      if (resume) void video.play().catch(() => {});
    };
    recover.current = fallback;
    video.addEventListener('play', play);
    video.addEventListener('timeupdate', capture);
    if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = manifest;
    } else {
      void import('hls.js').then(({ default: Hls }) => {
        if (disposed || !recover.current) return;
        if (!Hls.isSupported()) return fallback();
        const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
        player = new Hls({
          startLevel: 0, capLevelToPlayerSize: true,
          maxBufferLength: 6, maxMaxBufferLength: 8, backBufferLength: 12,
          manifestLoadingMaxRetry: 1, fragLoadingMaxRetry: 2,
        });
        player.on(Hls.Events.ERROR, (_, error) => { if (error.fatal) fallback(); });
        player.on(Hls.Events.MANIFEST_PARSED, () => {
          if (connection?.saveData) player!.autoLevelCapping = 0;
        });
        player.attachMedia(video);
        player.loadSource(manifest);
      }).catch(fallback);
    }
    return () => {
      disposed = true;
      recover.current = null;
      video.removeEventListener('play', play);
      video.removeEventListener('timeupdate', capture);
      video.removeEventListener('loadedmetadata', restore);
      player?.destroy();
      video.removeAttribute('src');
      video.load();
    };
  }, [ref, source, enabled]);
  return recover;
}
