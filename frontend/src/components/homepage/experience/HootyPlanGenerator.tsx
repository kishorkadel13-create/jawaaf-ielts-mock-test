import { useEffect, useRef, useState } from 'react';
import { BookOpen, Check, Headphones, Mic, PenLine } from 'lucide-react';
import { skills, type PlanAnswers } from './studyPlanEngine';
import type { PlanPhase } from './useStudyPlanAnimation';

const poses = ['hooty-01-goals', 'hooty-02-schedule', 'hooty-03-focus', 'hooty-04-ready'];
const src = (index: number, extension = 'webp') => `/images/study_plan/${poses[index]}.${extension}`;
const stages = ['goals', 'schedule', 'focus', 'ready'] as const;
const labels = ['Goals', 'Schedule', 'Focus', 'Ready'];
const icons = [Headphones, BookOpen, PenLine, Mic];
const preloadCache = new Map<string, Promise<boolean>>();

export function preloadHooty() {
  if (typeof window === 'undefined') return;
  poses.forEach((_, i) => {
    const url = src(i);
    if (preloadCache.has(url)) return;
    const image = new Image();
    image.src = url;
    const loaded = image.decode().then(() => true, () => false);
    preloadCache.set(url, loaded);
  });
}

export function useHootyPreload() {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (!('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { preloadHooty(); observer.disconnect(); }
    }, { rootMargin: '350px' });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return ref;
}

function HootyCharacter({ index }: { index: number }) {
  const [source, setSource] = useState(0);
  return <div className="jca-hooty-pose">
    {source < 2 && <img src={src(index, source === 0 ? 'webp' : 'png')} alt="" width="480" height="480"
      onError={() => setSource(s => s + 1)} />}
    {source === 2 && <span className="jca-hooty-fallback">Hooty</span>}
    {index === 1 && <span className="jca-hooty-calendar" aria-hidden="true"><svg viewBox="0 0 32 32" width="30" height="30" fill="none"><rect x="3" y="6" width="26" height="23" rx="4" fill="white" stroke="#193966" strokeWidth="1.5"/><path d="M3 13h26M9 3v6M23 3v6" stroke="#193966" strokeWidth="2" strokeLinecap="round"/>{[0, 1, 2].map(i => <circle key={i} cx={9 + i * 7} cy="20" r="2" fill="#f16055"/>)}</svg></span>}
    {index === 0 && <span className="jca-hooty-check" aria-hidden="true"><Check size={15}/></span>}
    {index === 3 && <><span className="jca-hooty-check" aria-hidden="true"><Check size={15}/></span>
      <span className="jca-hooty-confetti" aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <i key={i} style={{ '--particle': i } as React.CSSProperties}/>)}</span></>}
  </div>;
}

export function getHootyStatus(phase: PlanPhase, answers: PlanAnswers, weeks: number) {
  const focus = {
    Listening: 'Giving extra attention to Listening.', Reading: 'Strengthening your Reading skills.',
    Writing: 'Giving extra attention to Writing.', Speaking: 'Building your Speaking confidence.',
    'All Skills': 'Balancing all four IELTS skills.',
  };
  switch (phase) {
    case 'goals': return ['Understanding your goals...', answers.current === null ? `Starting with a diagnostic assessment · Target Band ${answers.target.toFixed(1)}` : `Band ${answers.current.toFixed(1)} → Band ${answers.target.toFixed(1)}`];
    case 'schedule': return ['Planning your schedule...', `Creating your ${weeks}-week study plan`];
    case 'focus': return ['Finding your focus...', focus[answers.priority]];
    case 'ready': return ['Your study plan is ready!', `Let's work towards Band ${answers.target.toFixed(1)}.`];
    default: return ['', ''];
  }
}

export function HootyPlanGenerator({ phase, answers, weeks, onSkip }: {
  phase: PlanPhase; answers: PlanAnswers; weeks: number; onSkip: () => void;
}) {
  const index = Math.max(0, stages.findIndex(stage => stage === phase));
  const [heading, message] = getHootyStatus(phase, answers, weeks);
  return <div className="jca-hooty-generator" data-stage={stages[index]}>
    <p className="jca-hooty-eyebrow">Building your study plan</p>
    <div className="jca-hooty-stage-art">
      {index > 0 && <div className="jca-hooty-previous" key={'previous-' + index} aria-hidden="true"><img src={src(index - 1)} alt="" width="480" height="480" onError={e => { e.currentTarget.style.visibility = 'hidden'; }}/></div>}
      <HootyCharacter key={index} index={index}/>
    </div>
    <div className="jca-hooty-copy" key={'copy-' + index}>
      <h3>{heading}</h3>{index === 0 && answers.current !== null ? <p className="jca-hooty-bands">
        <span>Band {answers.current.toFixed(1)}</span><svg width="24" height="12" viewBox="0 0 24 12" aria-hidden="true"><path d="M1 6h20m-5-5 5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>
        <span>Band {answers.target.toFixed(1)}</span>
      </p> : <p>{message}</p>}
    </div>
    <div className="jca-hooty-skill-slot">{index === 2 && <div className="jca-hooty-skills" aria-hidden="true">{skills.map((skill, i) => {
      const Icon = icons[i];
      return <span key={skill} data-active={answers.priority === 'All Skills' ? 'all' : answers.priority === skill} style={{ '--skill-index': i } as React.CSSProperties}><Icon size={17}/>{skill}</span>;
    })}</div>}</div>
    <div className="jca-hooty-progress" role="progressbar" aria-label="Study plan presentation stages" aria-valuemin={0} aria-valuemax={4} aria-valuenow={index + 1} aria-valuetext={`Step ${index + 1} of 4, ${labels[index]}`}>
      <div className="jca-hooty-track"><span style={{ transform: `scaleX(${(index + 1) / 4})` }}/></div>
      <div className="jca-hooty-markers">{labels.map((label, i) => <div key={label} data-complete={i < index || index === 3} data-current={i === index}>
        <span>{i < index || index === 3 ? <Check size={13}/> : `0${i + 1}`}</span><small>{label}</small>
      </div>)}</div>
    </div>
    <button type="button" className="jca-hooty-skip" onClick={onSkip}>Skip animation <span aria-hidden="true">→</span></button>
  </div>;
}
