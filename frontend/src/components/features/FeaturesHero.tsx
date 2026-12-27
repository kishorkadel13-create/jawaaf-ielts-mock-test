import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUpRight } from 'lucide-react';
import HomepageNavigation from '../homepage/HomepageNavigation';
import FeaturesHeroVideo from './FeaturesHeroVideo';
import './featuresHero.css';

export default function FeaturesHero() {
  const shell = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = shell.current;
    if (!root) return;
    let frame = 0;
    const intersects = (a: DOMRect, b: DOMRect) =>
      a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    const check = () => {
      frame = 0;
      const launcher = document.querySelector<HTMLElement>('.hooty-launcher');
      if (!launcher || launcher.querySelector('[aria-expanded="true"]')) {
        delete root.dataset.fhCollision;
        return;
      }
      const controls = [...launcher.querySelectorAll<HTMLElement>('button')].map(node => node.getBoundingClientRect());
      const targets = [...root.querySelectorAll<HTMLElement>('.fh-copy, .fh-player')].map(node => node.getBoundingClientRect());
      if (controls.some(control => targets.some(target => intersects(control, target)))) root.dataset.fhCollision = 'true';
      else delete root.dataset.fhCollision;
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(check); };
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-expanded'] });
    const resize = new ResizeObserver(schedule);
    resize.observe(root);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    schedule();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      resize.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      delete root.dataset.fhCollision;
    };
  }, []);
  return <div ref={shell} className="jca-home features-hero-shell">
    <HomepageNavigation />
    <section className="features-hero" aria-labelledby="features-hero-title">
      <div className="fh-background" aria-hidden="true" />
      <div className="jca-container fh-layout">
        <div className="fh-copy">
          <p className="fh-eyebrow">EXPLORE JAWAAF IELTS</p>
          <h1 id="features-hero-title"><span><span>Everything IELTS.</span></span><span><span>In One Place.</span></span></h1>
          <p className="fh-description">Prepare for IELTS in Nepal with recorded video lessons, section-wise practice tests, computer-based mock exams and one-to-one instructor feedback, all in one platform.</p>
          <div className="fh-actions">
            <Link to="/demo-exam" className="fh-primary">Take a Free Mock Test <ArrowUpRight size={20} aria-hidden="true" /></Link>
            <a href="#features-platform" className="fh-secondary">Explore Features <ArrowDown size={20} aria-hidden="true" /></a>
          </div>
        </div>
        <div className="fh-video-entry"><FeaturesHeroVideo /></div>
      </div>
    </section>
  </div>;
}
