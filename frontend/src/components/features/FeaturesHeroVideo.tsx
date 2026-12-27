import { useEffect, useRef, useState } from 'react';

const poster = '/images/features/jawaaf-features-poster.webp';
const desktopVideo = '/images/features/Jawaaf-Glide.mp4';
const mobileVideo = '/images/features/Jawaaf-Glide-Mobile.mp4';

export default function FeaturesHeroVideo() {
  const player = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [source, setSource] = useState<string>();
  const [started, setStarted] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const media = video.current;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const connection = (navigator as Navigator & { connection?: EventTarget & { saveData?: boolean } }).connection;
    let visible = true;

    const syncPlayback = () => {
      if (!media?.getAttribute('src')) return;
      if (!visible || document.hidden || motion.matches || connection?.saveData) {
        media.pause();
        return;
      }
      void media.play().catch(() => { /* Keep the poster if autoplay is unavailable. */ });
    };
    const updatePolicy = () => {
      if (!motion.matches && !connection?.saveData) {
        setSource(current => current || (window.matchMedia('(max-width: 767px)').matches ? mobileVideo : desktopVideo));
      }
      syncPlayback();
    };

    updatePolicy();
    const observer = 'IntersectionObserver' in window ? new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting && entry.intersectionRatio >= 0.15;
      syncPlayback();
    }, { threshold: [0, 0.15] }) : undefined;
    if (player.current) observer?.observe(player.current);
    motion.addEventListener('change', updatePolicy);
    connection?.addEventListener('change', updatePolicy);
    document.addEventListener('visibilitychange', syncPlayback);
    return () => {
      observer?.disconnect();
      motion.removeEventListener('change', updatePolicy);
      connection?.removeEventListener('change', updatePolicy);
      document.removeEventListener('visibilitychange', syncPlayback);
      media?.pause();
    };
  }, []);

  useEffect(() => {
    const media = video.current;
    if (!media || !source) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (!motion.matches && !connection?.saveData && !document.hidden) {
      void media.play().catch(() => { /* Keep the poster if autoplay is unavailable. */ });
    }
  }, [source]);

  return <div ref={player} className="fh-player" aria-label="Jawaaf IELTS platform video preview">
    <div className="fh-video-stage">
      <video ref={video} src={source} autoPlay muted loop playsInline preload="metadata"
        aria-label="Jawaaf IELTS platform demonstration"
        onPlaying={() => setStarted(true)}
        onError={() => { if (source) setFailed(true); }} />
      {(!started || failed) && <img className="fh-poster" src={poster} alt="Jawaaf IELTS recorded course library" fetchPriority="high" />}
      {failed && <p className="fh-video-error">Video preview unavailable.</p>}
    </div>
  </div>;
}
