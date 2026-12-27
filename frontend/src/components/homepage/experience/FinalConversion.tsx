import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import './finalConversion.css';
import '../../publicContextLinks.css';

// Replace with /images/homepage/hooty-final-cta.png when the dedicated art is supplied.
const hootySrc = '/images/study_plan/hooty-04-ready-800.webp';

function HootyIllustration() {
  return <div className="jca-invite-art" aria-hidden="true">
    <svg className="jca-invite-contours" viewBox="0 0 420 420" fill="none">
      <path d="M-38 310C30 158 145 75 294 42S454 37 480 16" />
      <path d="M-34 339C38 180 153 98 300 65S460 62 482 39" />
      <path d="M-29 369C48 208 163 124 308 91S467 88 486 67" />
      <path d="M48 420C115 319 211 257 324 223S457 190 484 165" />
      <path d="M77 427C146 331 226 282 336 249S459 218 485 194" />
    </svg>
    <div className="jca-invite-mascot">
      <img src={hootySrc} alt="" width="800" height="800" decoding="async" />
    </div>
    <svg className="jca-invite-correction" viewBox="0 0 64 64" fill="none">
      <g className="jca-invite-cross">
        <path pathLength="100" d="M22 22Q31 30 42 42" />
        <path pathLength="100" d="M42 21Q32 32 21 43" />
      </g>
      <path className="jca-invite-check" pathLength="100" d="M18 32L28 42Q36 30 47 20" />
      <circle className="jca-invite-ring" cx="32" cy="32" r="25" />
    </svg>
  </div>;
}

export function FinalConversion() {
  const finalCtaSectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const section = finalCtaSectionRef.current;
    if (!section || !('IntersectionObserver' in window)) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (motion.matches) return;

    let observer: IntersectionObserver | undefined;
    const reveal = (animate: boolean) => {
      delete section.dataset.pending;
      if (animate && !motion.matches) section.dataset.playing = '';
      else delete section.dataset.playing;
      observer?.disconnect();
    };
    const onFocus = () => reveal(false);
    const onMotionChange = () => { if (motion.matches) reveal(false); };
    try {
      observer = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting) reveal(true);
      }, { rootMargin: '0px 0px -25% 0px' });
      if (section.getBoundingClientRect().top > window.innerHeight * .75) {
        section.dataset.pending = '';
      } else {
        section.dataset.playing = '';
        return;
      }
      observer.observe(section);
      section.addEventListener('focusin', onFocus);
      motion.addEventListener('change', onMotionChange);
    } catch {
      reveal(false);
    }
    return () => {
      observer?.disconnect();
      section.removeEventListener('focusin', onFocus);
      motion.removeEventListener('change', onMotionChange);
      delete section.dataset.pending;
      delete section.dataset.playing;
    };
  }, []);

  return <section id="final-invitation" ref={finalCtaSectionRef} className="jca-invitation" aria-labelledby="jca-invitation-title">
    <div className="jca-container">
      <div className="jca-invitation-panel">
        <div className="jca-invite-intro">
          <p className="jca-invite-eyebrow"><span aria-hidden="true" />YOUR FIRST STEP IS FREE</p>
          <h2 id="jca-invitation-title">
            <span className="jca-invite-title-line"><span>Make Your <span className="jca-invite-mistakes">Mistakes
              <svg viewBox="0 0 120 12" preserveAspectRatio="none" aria-hidden="true">
                <path pathLength="100" d="M2 8C27 2 54 3 76 5S103 8 118 3" />
              </svg>
            </span> Here.</span></span>
            <span className="jca-invite-title-serif"><span>Not on Exam Day.</span></span>
          </h2>
          <p className="jca-invite-description">Take a free <Link className="jca-context-link" to="/computer-based-ielts-mock-test">computer-based IELTS mock test in Nepal</Link>. Discover where you're losing marks, learn from your mistakes and prepare with personalised expert guidance.</p>
        </div>
        <HootyIllustration />
        <div className="jca-invite-actions">
          <div className="jca-invite-action"><Link className="jca-invite-primary" to="/demo-exam"><span>Take My Free Mock Test</span> <ArrowRight size={19} aria-hidden="true" /></Link></div>
          <div className="jca-invite-action"><Link className="jca-invite-secondary" to="/contact?enquiry=trial-class#contact-form"><span>Book 2 Free Trial Classes</span> <ArrowUpRight size={19} aria-hidden="true" /></Link></div>
        </div>
      </div>
    </div>
  </section>;
}
