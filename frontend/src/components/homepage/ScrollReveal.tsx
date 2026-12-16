import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react';

// Observe the stationary wrapper. Only its child moves, so the trigger cannot
// shift when the entrance starts. Content is visible without JS or observers.
export function Reveal({ children, className = '', delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !('IntersectionObserver' in window)) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let observer: IntersectionObserver | undefined;
    const show = () => { el.removeAttribute('data-pending'); observer?.disconnect(); };
    const setup = () => {
      observer?.disconnect();
      if (reduced.matches) { show(); return; }
      const trigger = window.innerHeight * .85;
      if (el.getBoundingClientRect().top <= trigger) { show(); return; }
      el.setAttribute('data-pending', '');
      observer = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting) show();
      }, { rootMargin: `0px 0px -${Math.round(window.innerHeight * .15)}px 0px` });
      observer.observe(el);
    };
    setup();
    const resize = () => { if (el.hasAttribute('data-pending')) setup(); };
    const motionChange = () => { if (reduced.matches) show(); };
    window.addEventListener('resize', resize);
    reduced.addEventListener('change', motionChange);
    return () => { observer?.disconnect(); window.removeEventListener('resize', resize); reduced.removeEventListener('change', motionChange); el.removeAttribute('data-pending'); };
  }, []);
  return <div ref={ref} className={`jca-section-reveal ${className}`} style={{ '--reveal-delay': `${delay}ms` } as CSSProperties}><div className="jca-reveal-content">{children}</div></div>;
}
