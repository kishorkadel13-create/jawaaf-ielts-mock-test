import { useLayoutEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, ChevronRight, Headphones, Mic2, PenLine } from 'lucide-react';
import './featuresProductShowcase.css';

const modules = [
  { name: 'Reading', icon: BookOpen, to: '/ielts-reading-practice-test' },
  { name: 'Listening', icon: Headphones, to: '/ielts-listening-practice-test' },
  { name: 'Writing', icon: PenLine, to: '/ielts-writing-practice-evaluation' },
  { name: 'Speaking', icon: Mic2, to: '/ielts-speaking-practice-mock-test' },
];

export default function FeaturesProductShowcase() {
  const section = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const root = section.current;
    if (!root || !('IntersectionObserver' in window)) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const items = [...root.querySelectorAll<HTMLElement>('[data-showcase-reveal]')];
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        (entry.target as HTMLElement).removeAttribute('data-pending');
        observer.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    let frame = 0;
    const checkCollision = () => {
      frame = 0;
      const launcher = document.querySelector<HTMLElement>('.hooty-launcher');
      const image = root.querySelector<HTMLElement>('.fs-recent-image');
      if (!launcher || !image || launcher.querySelector('[aria-expanded="true"]')) {
        delete root.dataset.collision;
        return;
      }
      const a = launcher.getBoundingClientRect(), b = image.getBoundingClientRect();
      if (a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top) root.dataset.collision = 'true';
      else delete root.dataset.collision;
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(checkCollision); };
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    schedule();
    const showAll = () => {
      if (!motion.matches) return;
      items.forEach(item => item.removeAttribute('data-pending'));
      observer.disconnect();
    };
    if (!motion.matches) {
      items.forEach(item => {
        if (item.getBoundingClientRect().top < window.innerHeight * .92) return;
        item.setAttribute('data-pending', '');
        observer.observe(item);
      });
    }
    motion.addEventListener('change', showAll);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      delete root.dataset.collision;
      motion.removeEventListener('change', showAll);
      items.forEach(item => item.removeAttribute('data-pending'));
    };
  }, []);

  return <section ref={section} className="features-showcase" aria-label="Jawaaf IELTS learning tools">
    <div className="fs-inner">
      <article className="fs-recorded" data-showcase-reveal>
        <div className="fs-recorded-image" data-showcase-reveal>
          <img src="/images/features/recorded-lessons-laptop.png" width="1619" height="972"
            loading="lazy" decoding="async" alt="Jawaaf IELTS recorded Writing Task 2 lessons displayed on a laptop." />
        </div>
        <div className="fs-recorded-content">
          <h2 data-showcase-reveal>Missed a class?<br />Replay <em>the lesson.</em></h2>
          <p data-showcase-reveal>Learn from expert-led recorded IELTS lessons, anytime, at your own pace.</p>
          <Link className="fs-link" data-showcase-reveal to="/courses">Explore Recorded Courses <ArrowRight size={18} aria-hidden /></Link>
        </div>
      </article>
      <div className="fs-cards">
        <article className="fs-practice" data-showcase-reveal style={{ '--fs-delay': '80ms' } as React.CSSProperties}>
          <div data-showcase-reveal>
            <h2>Focus on <em>one skill.</em></h2>
            <p>Unlimited practice for each IELTS module. Work on what needs improvement.</p>
          </div>
          <div className="fs-modules">
            {modules.map(({ name, icon: Icon, to }, index) => <div key={name} data-showcase-reveal style={{ '--fs-delay': `${index * 80}ms` } as React.CSSProperties}>
              <Link className="fs-module" to={to}><Icon size={22} aria-hidden /><span>{name}</span><ChevronRight className="fs-chevron" size={18} aria-hidden /></Link>
            </div>)}
          </div>
          <Link className="fs-link fs-card-link" to="/tests?mode=practice">Explore Practice Tests <ArrowRight size={18} aria-hidden /></Link>
        </article>
        <article className="fs-recent" data-showcase-reveal style={{ '--fs-delay': '160ms' } as React.CSSProperties}>
          <div data-showcase-reveal>
            <h2>Recently asked <em>questions.</em></h2>
            <p>Explore IELTS Reading passages based on recent test taker reports.</p>
          </div>
          <Link className="fs-recent-image" data-showcase-reveal to="/tests?mode=recent" aria-label="Explore recently asked questions">
            <img src="/images/features/recently-asked-questions-laptop.png" width="1536" height="1024"
              loading="lazy" decoding="async" alt="Jawaaf IELTS Recently Asked Reading Questions dashboard displayed on a laptop." />
          </Link>
          <Link className="fs-link fs-card-link" to="/tests?mode=recent">Explore Recent Questions <ArrowRight size={18} aria-hidden /></Link>
        </article>
      </div>
    </div>
  </section>;
}
