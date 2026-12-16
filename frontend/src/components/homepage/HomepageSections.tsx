import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import './homepage-sections.css';

type Skill = 'Listening' | 'Reading' | 'Writing' | 'Speaking';
const skills: { name: Skill; description: string; to: string }[] = [
  { name: 'Listening', description: 'Practise with uninterrupted audio, timed questions and instant scoring.', to: '/ielts-listening-practice-test' },
  { name: 'Reading', description: 'Read timed passages, highlight key information and take notes in a split-screen interface.', to: '/ielts-reading-practice-test' },
  { name: 'Writing', description: 'Practise both writing tasks with AI feedback and personalised instructor guidance.', to: '/ielts-writing-practice-evaluation' },
  { name: 'Speaking', description: 'Build fluency with cue cards, recorded lessons and one-to-one mock interviews.', to: '/ielts-speaking-practice-mock-test' },
];

// Observe the stationary wrapper. Only its child moves, so the trigger cannot
// shift when the entrance starts. Content is visible without JS or observers.
function Reveal({ children, className = '', delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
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

// Keep the launcher in a small reserved rail on narrow screens while these
// sections are visible. Its controls and notifications remain functional.
function useSectionPresence() {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(([entry]) => {
      el.classList.toggle('jca-in-view', entry.isIntersecting);
    });
    observer.observe(el);
    return () => { observer.disconnect(); el.classList.remove('jca-in-view'); };
  }, []);
  return ref;
}

function SkillIcon({ skill }: { skill: Skill }) {
  return <svg className="jca-skill-icon" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {skill === 'Listening' && <>
      <path d="M8 25v-3a16 16 0 0 1 32 0v3 M8 25h5v11H9a3 3 0 0 1-3-3v-5a3 3 0 0 1 2-3Z M40 25h-5v11h4a3 3 0 0 0 3-3v-5a3 3 0 0 0-2-3Z" />
      <g className="jca-wave"><path d="M18 23v7 M24 19v15 M30 23v7" /></g>
    </>}
    {skill === 'Reading' && <>
      <g className="jca-book-left"><path d="M24 15c-4-4-10-5-17-4v23c7-1 13 0 17 4Z M12 17c4 0 7 1 9 3 M12 23c4 0 7 1 9 3" /></g>
      <g className="jca-book-right"><path d="M24 15c4-4 10-5 17-4v23c-7-1-13 0-17 4Z M27 20c3-2 6-3 9-3 M27 26c3-2 6-3 9-3" /></g>
    </>}
    {skill === 'Writing' && <>
      <path d="m12 32 19-20 6 6-19 20-9 2Z M27 16l6 6 M12 32l6 6" />
      <path className="jca-pen-stroke" d="M24 39h15" strokeDasharray="15" />
    </>}
    {skill === 'Speaking' && <>
      <rect x="18" y="7" width="12" height="23" rx="6" /><path d="M13 23v2a11 11 0 0 0 22 0v-2 M24 36v6 M18 42h12" />
      <g className="jca-wave"><path d="M7 17v6 M41 17v6" /></g>
    </>}
  </svg>;
}

export function PracticeBySkill() {
  const section = useSectionPresence();
  return <section ref={section} id="homepage-explore" tabIndex={-1} className="jca-practice" aria-labelledby="jca-practice-title">
    <div className="jca-container">
      <div className="jca-practice-intro">
        <Reveal className="jca-kicker-reveal"><p className="jca-section-kicker">Practice by skill</p></Reveal>
        <Reveal className="jca-mask" delay={80}><h2 id="jca-practice-title">Master All Four IELTS Skills.</h2></Reveal>
        <Reveal className="jca-description-reveal" delay={160}><p className="jca-section-description">Build your confidence with targeted, computer-based IELTS practice for every module.</p></Reveal>
      </div>
      <div className="jca-skill-grid">
        {skills.map(({ name, description, to }, index) => <Reveal key={name} delay={index * 110} className={`jca-card-reveal jca-card-${index}`}>
          <article className="jca-skill-card">
            <div className="jca-icon-disc"><SkillIcon skill={name} /></div>
            <h3>IELTS {name}</h3>
            <p>{description}</p>
            <Link className="jca-text-link" to={to}>Explore {name} <ArrowRight size={17} aria-hidden="true" /></Link>
          </article>
        </Reveal>)}
      </div>
      <Reveal className="jca-practice-cta" delay={430}><Link className="jca-outline-button" to="/features">Explore All Features <ArrowRight size={18} aria-hidden="true" /></Link></Reveal>
    </div>
  </section>;
}

const reasons = [
  {
    id: 'exam-interface', title: 'Practise With a Real Exam-Style IELTS Interface',
    question: 'Where can I take a free IELTS mock test that feels like the real exam?',
    description: 'Jawaaf IELTS offers free computer-based IELTS mock tests with an interface closely modelled on the real IELTS exam. Experience timed sections, text highlighting, digital notes, drag-and-drop questions and exam-style navigation, so you can focus on your answers instead of figuring out the software on exam day.',
    image: 'ielts-exam-interface.png', alt: 'Jawaaf IELTS mock test interface showing reading, highlighting, notes and interactive questions',
    cta: { label: 'Take My Free Mock Test', to: '/demo-exam' },
  },
  {
    id: 'dedicated-computer', title: 'A Dedicated Computer From Day One',
    question: 'Where can I practise computer-based IELTS in Kathmandu?',
    description: 'At Jawaaf Consulting Academy in Putalisadak, Kathmandu, every student attending our Premium lab sessions gets a dedicated computer from day one. Practise directly on your own workstation, develop your typing skills and become familiar with the computer-based IELTS environment before your actual exam.',
    image: 'ielts-computer-lab.png', alt: 'Jawaaf IELTS computer workstation with monitor, keyboard and headphones',
  },
  {
    id: 'recorded-courses', title: 'Complete IELTS Preparation From Home',
    question: 'How can I prepare for IELTS at home in Nepal?',
    description: 'Jawaaf IELTS provides complete, updated recorded video courses covering Listening, Reading, Writing and Speaking. Learn at your own pace, revisit difficult lessons, take weekly practice tests and access computer-based mock exams from anywhere in Nepal.',
    image: 'ielts-recorded-courses.png', alt: 'Jawaaf IELTS recorded writing lesson on a laptop alongside course and practice options',
    cta: { label: 'Explore Recorded Courses', to: '/courses' },
  },
  {
    id: 'band-seven', title: 'A Personalised Path to Band 7 and Beyond',
    question: 'How can I get Band 7 or higher in IELTS?',
    description: 'Jawaaf IELTS combines structured learning, AI-powered performance analysis, regular mock tests and personalised instructor guidance to help you work towards your target band score. Identify your weaknesses, monitor your progress and understand exactly what to practise next.',
    image: 'ielts-band-7.png', alt: 'Hooty illustrating preparation steps from a first mock test towards a target band',
  },
  {
    id: 'expert-feedback', title: 'One-to-One Expert Feedback',
    question: 'How can I improve my IELTS Writing and Speaking scores?',
    description: 'Receive personalised Speaking evaluations from experienced IELTS instructors at Jawaaf. Premium students also receive detailed Writing evaluations, helping them improve grammar, vocabulary, pronunciation, fluency and answer structure through targeted feedback.',
    image: 'ielts-expert-feedback.png', alt: 'Jawaaf instructors reviewing writing feedback and conducting a speaking evaluation',
  },
  {
    id: 'free-trial', title: 'Two Free Trial Classes Before You Enrol',
    question: 'How much do IELTS preparation classes cost in Nepal?',
    description: 'Jawaaf IELTS offers 90-day preparation packages starting from NPR 6,500, with flexible online and physical learning options. Attend two free trial classes, experience our teaching methodology and explore our computer-based learning environment before making your decision.',
    image: 'jawaaf-free-trial.png', alt: 'Jawaaf building, reception and classroom with an invitation to two free IELTS trial classes',
    cta: { label: 'View Pricing & Packages', to: '/pricing' },
  },
] as const;

function StoryVisual({ index, enabled }: { index: number; enabled: boolean }) {
  const reason = reasons[index];
  return <figure className="jca-story-visual">
    {enabled && <img src={`/images/why-jawaaf/${reason.image}`} alt={reason.alt} loading="lazy" decoding="async" />}
  </figure>;
}

export function WhyJawaaf() {
  const section = useSectionPresence();
  const sticky = useRef<HTMLDivElement>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const [expanded, setExpanded] = useState<number | null>(0);
  const [visualIndex, setVisualIndex] = useState(0);
  const [canStick, setCanStick] = useState(false);
  const [nearSection, setNearSection] = useState(false);
  const id = useId();

  useLayoutEffect(() => {
    const el = sticky.current;
    if (!el) return;
    const measure = () => setCanStick(el.getBoundingClientRect().height + 104 <= window.innerHeight);
    measure();
    const observer = 'ResizeObserver' in window ? new ResizeObserver(measure) : undefined;
    observer?.observe(el);
    window.addEventListener('resize', measure);
    return () => { observer?.disconnect(); window.removeEventListener('resize', measure); };
  }, []);

  useEffect(() => {
    const el = section.current;
    if (!el) return;
    if (!('IntersectionObserver' in window)) { setNearSection(true); return; }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setNearSection(true);
      observer.disconnect();
    }, { rootMargin: '400px 0px' });
    observer.observe(el);
    return () => observer.disconnect();
  }, [section]);

  useEffect(() => {
    if (!nearSection) return;
    // Decode only when the section approaches, keeping the hero's initial load clear.
    const images = reasons.map(reason => {
      const image = new Image();
      image.decoding = 'async';
      image.src = `/images/why-jawaaf/${reason.image}`;
      void image.decode().catch(() => { /* The rendered image can retry normally. */ });
      return image;
    });
    return () => { images.length = 0; };
  }, [nearSection]);

  const select = (i: number) => {
    if (expanded === i) setExpanded(null);
    else { setExpanded(i); setVisualIndex(i); }
  };
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const next = event.key === 'ArrowDown' ? (i + 1) % reasons.length :
      event.key === 'ArrowUp' ? (i + reasons.length - 1) % reasons.length :
      event.key === 'Home' ? 0 : event.key === 'End' ? reasons.length - 1 : null;
    if (next !== null) { event.preventDefault(); buttons.current[next]?.focus(); }
  };

  return <section ref={section} className="jca-why" aria-labelledby="jca-why-title">
    <div className="jca-container jca-why-layout">
      <div ref={sticky} className={`jca-why-sticky ${canStick ? 'can-stick' : ''}`}>
        <Reveal className="jca-kicker-reveal"><p className="jca-section-kicker">THE JAWAAF DIFFERENCE</p></Reveal>
        <Reveal className="jca-mask" delay={80}><h2 id="jca-why-title">Why Choose Jawaaf IELTS?</h2></Reveal>
        <Reveal className="jca-description-reveal" delay={160}><p className="jca-why-description">Prepare for IELTS in Nepal with an exam-style computer interface, complete recorded courses, personalised expert feedback and hands-on computer lab training. Everything you need to walk into your IELTS exam with confidence.</p></Reveal>
        <Reveal className="jca-desktop-visual jca-visual-reveal" delay={200}>
          {reasons.map(({ id: reasonId }, i) => <div key={reasonId} className={`jca-visual-layer ${visualIndex === i ? 'is-active' : ''}`} aria-hidden={visualIndex !== i}><StoryVisual index={i} enabled={nearSection || visualIndex === i} /></div>)}
        </Reveal>
        <Link className="jca-why-link jca-desktop-programme" to="/features">Explore Our IELTS Programme <ArrowRight size={18} aria-hidden="true"/></Link>
      </div>
      <div className="jca-reasons">
        <ol>
          {reasons.map((reason, i) => <li key={reason.id} className={expanded === i ? 'is-active' : ''}>
            <Reveal className="jca-row-reveal" delay={i * 90}>
              <h3><button type="button" ref={el => { buttons.current[i] = el; }} id={`${id}-button-${reason.id}`}
                aria-expanded={expanded === i} aria-controls={`${id}-panel-${reason.id}`}
                onClick={() => select(i)} onKeyDown={event => onKeyDown(event, i)}>
                <span className="jca-reason-number">{String(i + 1).padStart(2, '0')}</span>
                <span className="jca-reason-title">{reason.title}</span>
                <span className="jca-plus" aria-hidden="true"/>
              </button></h3>
              <div id={`${id}-panel-${reason.id}`} role="region" aria-labelledby={`${id}-button-${reason.id}`} aria-hidden={expanded !== i} inert={expanded !== i}
                className={`jca-accordion-panel ${expanded === i ? 'is-open' : ''}`}>
                <div className="jca-panel-clip"><div className="jca-panel-content">
                  <p className="jca-reason-question">{reason.question}</p>
                  <p>{reason.description}</p>
                  {'cta' in reason && <Link className="jca-why-link jca-reason-cta" to={reason.cta.to}>{reason.cta.label} <ArrowRight size={17} aria-hidden="true"/></Link>}
                  <div className="jca-mobile-visual"><StoryVisual index={i} enabled={nearSection || expanded === i}/></div>
                </div></div>
              </div>
            </Reveal>
          </li>)}
        </ol>
        <Link className="jca-why-link jca-mobile-programme" to="/features">Explore Our IELTS Programme <ArrowRight size={18} aria-hidden="true"/></Link>
      </div>
    </div>
  </section>;
}
