import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import '../publicContextLinks.css';
import { ArrowRight } from 'lucide-react';
import { AnimatedButton, TextReveal } from './motion';

const videoUrl = '/images/home/Jawaaf-IELTS-Hero.mp4';
const posterUrl = '/images/home/Jawaaf-IELTS-Hero-poster.webp';

export default function CinematicHero() {
  const heroRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    const hero = heroRef.current;
    if (!video || !hero) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const connection = (navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }).connection;
    let frame = 0;
    let startFrame = 0;
    let idle = 0;
    let fallbackTimer = 0;
    let heroHeight = hero.offsetHeight;
    const update = () => {
      frame = 0;
      const progress = motion.matches ? 0 : Math.min(1, Math.max(0, window.scrollY / Math.max(1, heroHeight)));
      hero.style.setProperty('--jca-hero-progress', String(progress));
    };
    const scroll = () => { if (!frame) frame = window.requestAnimationFrame(update); };
    const resize = () => { heroHeight = hero.offsetHeight; scroll(); };
    const applyMotion = () => {
      if (document.hidden || motion.matches || connection?.saveData || ['slow-2g', '2g'].includes(connection?.effectiveType ?? '')) {
        video.pause();
      } else {
        if (!video.getAttribute('src')) video.src = videoUrl;
        void video.play().catch(() => setPlaying(false));
      }
      scroll();
    };
    video.muted = true;
    // Let the poster and hero text paint before starting the background transfer.
    startFrame = window.requestAnimationFrame(() => {
      if (typeof window.requestIdleCallback === 'function') idle = window.requestIdleCallback(applyMotion, { timeout: 1000 });
      else fallbackTimer = window.setTimeout(applyMotion, 100);
    });
    const visibility = () => { if (document.hidden || video.getAttribute('src')) applyMotion(); };
    motion.addEventListener('change', applyMotion);
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('scroll', scroll, { passive: true });
    window.addEventListener('resize', resize);
    scroll();
    return () => {
      motion.removeEventListener('change', applyMotion);
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('scroll', scroll);
      window.removeEventListener('resize', resize);
      if (frame) window.cancelAnimationFrame(frame);
      window.cancelAnimationFrame(startFrame);
      if (idle) window.cancelIdleCallback(idle);
      window.clearTimeout(fallbackTimer);
      video.pause();
      video.removeAttribute('src');
      video.load();
      hero.style.removeProperty('--jca-hero-progress');
    };
  }, []);

  return <section ref={heroRef} className="jca-hero" aria-labelledby="jca-hero-title">
    <div className="jca-hero-media" aria-hidden="true" style={{ backgroundImage: `url("${posterUrl}")` }}>
      <video ref={videoRef} muted loop playsInline preload="none" poster={posterUrl}
        className={playing && !failed ? 'is-playing' : ''}
        onPlaying={() => setPlaying(true)} onPause={() => setPlaying(false)}
        onError={() => { if (videoRef.current?.getAttribute('src')) { setFailed(true); setPlaying(false); } }} />
    </div>
    <div className="jca-hero-overlay" aria-hidden="true" />
    <div className="jca-hero-content jca-container">
      <p className="jca-eyebrow jca-enter jca-enter-eyebrow">COMPUTER-BASED IELTS PREPARATION IN NEPAL</p>
      <h1 id="jca-hero-title">
        <TextReveal className="jca-title-first">Practice Like It’s</TextReveal>{' '}
        <TextReveal className="jca-title-second">The Real IELTS.</TextReveal>
      </h1>
      <p className="jca-hero-description jca-enter">Experience computer-based IELTS mock tests, complete recorded courses, weekly practice tests and one-to-one expert feedback — all in one platform.</p>
      <div className="jca-hero-actions">
      <AnimatedButton to="/demo-exam" className="jca-hero-cta jca-enter">
        Start Free Mock Test <ArrowRight size={21} aria-hidden="true" />
      </AnimatedButton>
      <Link className="jca-hero-explore jca-enter" to="/computer-based-ielts-mock-test">Explore Exam Interface <ArrowRight size={17} aria-hidden="true"/></Link>
      </div>
    </div>
  </section>;
}
