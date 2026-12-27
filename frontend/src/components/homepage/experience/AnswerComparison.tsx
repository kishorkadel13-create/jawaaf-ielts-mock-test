import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Check, PenLine, Play, RotateCcw, X } from 'lucide-react';
import { formatDuration, instructorLessons, instructorModules, phraseParts, writingBefore, writingAfter } from '../../../data/instructorLessons';
import type { InstructorLesson, CorrectionSegment } from '../../../data/instructorLessons';
import { hasMedia } from './instructorMedia';
import { useAuthStore } from '../../../store/authStore';
import { demoCinemaPath, rememberDemoIntent, type DemoIntent } from '../../../utils/demoIntent';
import { useInstructorPresentation } from './useInstructorPresentation';
import './answerComparison.css';
import '../../publicContextLinks.css';

function publicAsset(path: string) {
  if (/^https?:\/\//i.test(path)) return path;
  return (import.meta as ImportMeta & { env: { BASE_URL: string } }).env.BASE_URL.replace(/\/$/, '') + '/' + path.replace(/^\//, '');
}

type InkLine = { x: number; y: number; width: number };

function CorrectionText({ text, phrases, segments, improved = false }: {
  text: string; phrases: readonly string[]; segments: readonly CorrectionSegment[]; improved?: boolean;
}) {
  const root = useRef<HTMLSpanElement>(null);
  const [lines, setLines] = useState<InkLine[]>([]);
  const parts = segments.map(part => part.text).join('') === text
    ? segments.map(part => ({ text: part.text, highlighted: !!part.mark }))
    : phraseParts(text, phrases);

  useLayoutEffect(() => {
    const node = root.current;
    const paragraph = node?.parentElement;
    if (improved || !node || !paragraph) return;
    let active = true;
    let frame = 0;
    const measure = () => {
      if (!active) return;
      const bounds = paragraph.getBoundingClientRect();
      const next = Array.from(node.querySelectorAll('.jca-correction-weak')).flatMap(mark =>
        Array.from(mark.getClientRects()).filter(rect => rect.width > 0).map(rect => ({
          x: rect.left - bounds.left, y: rect.bottom - bounds.top - 1, width: rect.width,
        })));
      setLines(previous => JSON.stringify(previous) === JSON.stringify(next) ? previous : next);
    };
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(measure); };
    measure();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(schedule) : null;
    observer?.observe(paragraph);
    window.addEventListener('resize', schedule);
    void document.fonts?.ready.then(schedule);
    return () => {
      active = false; cancelAnimationFrame(frame); observer?.disconnect();
      window.removeEventListener('resize', schedule);
    };
  }, [text, phrases, improved]);

  return <span ref={root} className="jca-annotation-text">
    {parts.map((part, index) => part.highlighted
      ? <span key={index} className={improved ? 'jca-correction-improved' : 'jca-correction-weak'}>{part.text}</span>
      : <span key={index}>{part.text}</span>)}
    {!improved && <span className="jca-ink-layer" aria-hidden="true">
      {lines.map((line, index) => <svg key={index} style={{ left: line.x, top: line.y, width: line.width }}
        viewBox="0 0 100 6" preserveAspectRatio="none">
        <path d="M1 4 Q13 1 26 3 T51 3 T76 2.8 T99 3.2" pathLength="100" vectorEffect="non-scaling-stroke"/>
      </svg>)}
    </span>}
  </span>;
}

type CorrectionState = { phase: 'before' | 'mark' | 'after'; selected: 'before' | 'after' };

function AnswerComparisonCard({ lesson, snapshot, initial, demoSeen, suspended = false }: {
  lesson: InstructorLesson;
  snapshot?: RefObject<CorrectionState>;
  initial?: CorrectionState;
  demoSeen?: RefObject<boolean>;
  suspended?: boolean;
}) {
  const [phase, setPhase] = useState<CorrectionState['phase']>(initial?.phase ?? 'before');
  const [selected, setSelected] = useState<CorrectionState['selected']>(initial?.selected ?? 'before');
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const answerRef = useRef<HTMLDivElement>(null);
  const [demonstrating, setDemonstrating] = useState(false);
  useLayoutEffect(() => {
    if (suspended) {
      timers.current.forEach(clearTimeout); timers.current = [];
      setDemonstrating(false);
    }
  }, [suspended]);
  useEffect(() => {
    const answer = answerRef.current;
    if (!answer || !demoSeen || demoSeen.current || !('IntersectionObserver' in window) ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || entry.intersectionRatio < .65 || demoSeen.current) return;
      demoSeen.current = true;
      observer.disconnect();
      setDemonstrating(true);
      const mark = 650 + Math.max(0, lesson.correction.markDelayMs);
      const reveal = 650 + Math.max(lesson.correction.markDelayMs, lesson.correction.revealDelayMs);
      timers.current = [
        setTimeout(() => setPhase('mark'), mark),
        setTimeout(() => { setSelected('after'); setPhase('after'); }, reveal),
        setTimeout(() => setDemonstrating(false), reveal + 300),
      ];
    }, { threshold: .65 });
    observer.observe(answer);
    return () => observer.disconnect();
  }, [demoSeen, lesson]);

  useLayoutEffect(() => {
    if (snapshot) snapshot.current = { phase, selected };
  }, [phase, selected, snapshot]);
  const cancel = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  useEffect(() => () => { timers.current.forEach(clearTimeout); }, []);
  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const select = (value: 'before' | 'after') => {
    cancel(); if (demoSeen) demoSeen.current = true; setDemonstrating(false); setSelected(value);
    if (value === 'after' && !reduced()) {
      setPhase('mark');
      timers.current = [setTimeout(() => setPhase('after'), 520)];
    } else setPhase(value);
  };
  const replay = () => {
    cancel(); if (demoSeen) demoSeen.current = true; setDemonstrating(false); setSelected('after');
    if (reduced()) { setPhase('after'); return; }
    setPhase('before');
    timers.current = [
      setTimeout(() => setPhase('mark'), Math.max(0, lesson.correction.markDelayMs)),
      setTimeout(() => setPhase('after'), Math.max(lesson.correction.markDelayMs, lesson.correction.revealDelayMs)),
    ];
  };
  return <article className="jca-instructor-comparison-card">
    <header className="jca-comparison-card-header">
      <h3><span className="jca-comparison-icon"><PenLine size={21} aria-hidden="true"/></span><span className="jca-comparison-module">{lesson.module}</span></h3>
      <div className="jca-comparison-segment" role="group" aria-label="Answer version">
        <span aria-hidden="true" className="jca-comparison-indicator" data-after={selected === 'after'}/>
        <button type="button" aria-pressed={selected === 'before'} onClick={() => select('before')}>Before</button>
        <button type="button" aria-pressed={selected === 'after'} onClick={() => select('after')}>After</button>
      </div>
    </header>
    <div ref={answerRef} className={'jca-correction-text phase-' + phase + (demonstrating ? ' is-demonstrating' : '')} aria-live="polite" aria-atomic="true">
      <p className="jca-correction-before" aria-hidden={phase === 'after'}>
        <CorrectionText text={lesson.before} phrases={lesson.weakPhrases} segments={writingBefore}/>
      </p>
      <p className="jca-correction-after" aria-hidden={phase !== 'after'}>
        <CorrectionText text={lesson.after} phrases={lesson.improvedPhrases} segments={writingAfter} improved/>
      </p>
    </div>
    <footer className="jca-comparison-card-footer">
      <button type="button" onClick={replay}><RotateCcw size={18} aria-hidden="true"/> Replay Correction</button>
      <DemoLink intent={instructorModules[0].demoIntent}/>
    </footer>
  </article>;
}

function DemoLink({ intent }: { intent: DemoIntent }) {
  const { isAuthenticated, user } = useAuthStore();
  const signedIn = Boolean(isAuthenticated && (user?.email_confirmed_at || user?.confirmed_at));
  return <Link to={signedIn ? demoCinemaPath(intent) : '/register?intent=' + intent}
    onClick={() => { if (!signedIn) rememberDemoIntent(intent); }}>
    <Play size={17} aria-hidden="true"/> Watch Demo Video <ArrowRight size={19} aria-hidden="true"/>
  </Link>;
}

type PortraitMedia = Pick<InstructorLesson, 'title' | 'videoSrc' | 'thumbnailSrc' | 'captionsSrc' | 'durationSeconds'>;
function PortraitInstructorVideo({ lesson, videoRef, reading = false, onRefresh, readingPlayRef, onReadingAvailability }: {
  lesson: PortraitMedia; videoRef: RefObject<HTMLVideoElement | null>; reading?: boolean; onRefresh: () => void;
  readingPlayRef: RefObject<(() => void) | null>; onReadingAvailability: (available: boolean) => void;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const [availability, setAvailability] = useState<'checking' | 'available' | 'missing'>('checking');
  const [started, setStarted] = useState(false);
  const [failed, setFailed] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const [duration, setDuration] = useState<number | undefined>();
  const [resolvedSrc, setResolvedSrc] = useState<string | null>(null);
  const posterSrc = lesson.thumbnailSrc;
  useEffect(() => {
    if (!lesson.videoSrc) { setAvailability('missing'); return; }
    const controller = new AbortController();
    let observer: IntersectionObserver | undefined;
    let requested = false;
    const check = () => {
      if (requested) return;
      requested = true; observer?.disconnect();
      const resolve = async () => {
        const src = await hasMedia(publicAsset(lesson.videoSrc), controller.signal) ? lesson.videoSrc : null;
        if (controller.signal.aborted) return;
        setResolvedSrc(src);
        setAvailability(src ? 'available' : 'missing');
        if (!src) onRefresh();
      };
      void resolve().catch(() => { if (!controller.signal.aborted) setAvailability('missing'); });
    };
    if (reading) check();
    else if ('IntersectionObserver' in window && frame.current) {
      observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) check(); }, { rootMargin: '300px' });
      observer.observe(frame.current);
    } else check();
    return () => { controller.abort(); observer?.disconnect(); };
  }, [lesson.videoSrc, reading, onRefresh]);
  useLayoutEffect(() => {
    const media = videoRef.current;
    return () => {
      if (media) { media.pause(); media.removeAttribute('src'); media.load(); }
    };
  }, [videoRef, resolvedSrc]);
  const play = (revealPlayer = false) => {
    const media = videoRef.current;
    if (!media) return;
    setFailed(false); setStarted(true);
    if (resolvedSrc && (!media.getAttribute('src') || failed)) { media.src = publicAsset(resolvedSrc); media.load(); }
    void media.play().catch((error: DOMException) => {
      if (videoRef.current === media && error.name !== 'AbortError') { setStarted(false); setFailed(true); }
    });
    if (revealPlayer && window.matchMedia('(max-width: 699px)').matches) {
      const bounds = frame.current?.getBoundingClientRect();
      if (bounds && (bounds.top < 0 || bounds.bottom > window.innerHeight)) {
        frame.current?.scrollIntoView({
          block: 'center',
          behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
        });
      }
    }
    const launcher = document.querySelector('.hooty-launcher')?.getBoundingClientRect();
    const bounds = frame.current?.getBoundingClientRect();
    if (launcher && bounds && bounds.right > launcher.left && bounds.left < launcher.right &&
      bounds.bottom > launcher.top && bounds.top < launcher.bottom) {
      frame.current?.scrollIntoView({
        block: 'center',
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      });
    }
  };
  useLayoutEffect(() => {
    if (!reading || availability !== 'available') return;
    readingPlayRef.current = () => play(true);
    return () => { readingPlayRef.current = null; };
  });
  useEffect(() => {
    if (reading && availability !== 'checking') onReadingAvailability(availability === 'available');
  }, [reading, availability, onReadingAvailability]);
  return <div className="jca-portrait-frame" ref={frame}>
    {resolvedSrc && <video ref={videoRef} src={resolvedSrc ? publicAsset(resolvedSrc) : undefined}
      poster={resolvedSrc && posterSrc ? publicAsset(posterSrc) : undefined} playsInline controls={started && !failed} preload="none" hidden={!resolvedSrc || failed || (!started && !!posterSrc && !imageFailed)}
      aria-label={lesson.title + ' — instructor explanation'}
      onPlay={() => frame.current?.setAttribute("data-media-interacted", "")}
      onLoadedMetadata={event => { if (Number.isFinite(event.currentTarget.duration)) setDuration(Math.round(event.currentTarget.duration)); }}
      onError={() => {
        onRefresh();
        if (reading) setAvailability('missing');
        if (started) { setFailed(true); setStarted(false); }
      }}>
      {lesson.captionsSrc && <track kind="captions" src={publicAsset(lesson.captionsSrc)} srcLang="en" label="English"/>}
    </video>}
    {(!started || failed) && <div className="jca-portrait-mask"><div className="jca-portrait-poster">
      {availability === 'available' && posterSrc && !imageFailed && <img src={publicAsset(posterSrc)} alt="" loading="lazy" onError={() => { setImageFailed(true); onRefresh(); }}/>}
      {availability === 'available'
        ? <><span className="jca-portrait-pulse" aria-hidden="true"/><button type="button" className="jca-portrait-play" disabled={availability !== 'available'} onClick={() => play()} aria-label={failed ? 'Retry instructor video' : 'Play instructor explanation'}>
          <Play size={30} fill="currentColor" aria-hidden="true"/>
        </button></>
        : <div className="jca-portrait-fallback">
          {reading && availability === 'missing' && <BookOpen size={36} aria-hidden="true"/>}
          <span>{availability === 'missing' && reading ? 'Reading Masterclass' : 'Instructor explanation'}</span>
        </div>}
      {availability === 'available' && <div className="jca-portrait-caption">
        <strong>{failed ? 'Playback failed. Try again' : 'Learn From Our Instructor'}</strong>
        {formatDuration(duration ?? lesson.durationSeconds) && <span>{formatDuration(duration ?? lesson.durationSeconds)}</span>}
      </div>}
    </div></div>}

  </div>;
}

type ReadingModule = Extract<(typeof instructorModules)[number], { id: 'reading' }>;
type ReadingOption = ReadingModule['options'][number];

function ReadingChallenge({ module, videoAvailable, onPlay }: {
  module: ReadingModule; videoAvailable: boolean | null; onPlay: () => void;
}) {
  const [answer, setAnswer] = useState<ReadingOption | null>(null);
  const correct = answer === module.correctAnswer;
  return <article className="jca-instructor-comparison-card jca-reading-card">
    <header className="jca-comparison-card-header">
      <h3><span className="jca-comparison-icon"><BookOpen size={21} aria-hidden="true"/></span><span className="jca-comparison-module">{module.title}</span></h3>
      <span className="jca-reading-type">True / False / Not Given</span>
    </header>
    <p className="jca-reading-passage">{module.passage}</p>
    <p className="jca-reading-statement">{module.statement}</p>
    <div className="jca-reading-options" role="group" aria-label="Choose an answer">
      {module.options.map(option => <button key={option} type="button" aria-pressed={answer === option}
        data-result={answer && option === module.correctAnswer ? 'correct' : answer === option ? 'incorrect' : undefined}
        onClick={() => setAnswer(option)}>
        {answer && option === module.correctAnswer ? <Check size={16} aria-hidden="true"/> : answer === option ? <X size={16} aria-hidden="true"/> : null}{option}
      </button>)}
    </div>
    {answer && <div className="jca-reading-feedback" role="status">
      <strong>{correct ? 'Correct!' : 'Incorrect. The correct answer is ' + module.correctAnswer + '.'}</strong>
      <p>{videoAvailable === true
        ? <button type="button" className="jca-reading-video-link" onClick={onPlay}>Watch our instructor’s video for the explanation.</button>
        : 'Watch our instructor’s video for the explanation.'}</p>
    </div>}
    <footer className="jca-comparison-card-footer">
      <button type="button" onClick={() => setAnswer(null)}><RotateCcw size={18} aria-hidden="true"/> Try Again</button>
      <DemoLink intent={module.demoIntent}/>
    </footer>
  </article>;
}

export function AnswerComparison({ lessons = instructorLessons }: { lessons?: readonly InstructorLesson[] }) {
  const instructorSectionRef = useInstructorPresentation();
  const demoSeen = useRef(false);
  const [reading, setReading] = useState(false);
  const [switching, setSwitching] = useState<'leaving' | 'entering' | null>(null);
  const switchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const switchBusy = useRef(false);
  useEffect(() => () => clearTimeout(switchTimer.current), []);
  const videoRef = useRef<HTMLVideoElement>(null);
  const readingPlayRef = useRef<(() => void) | null>(null);
  const [readingVideoAvailable, setReadingVideoAvailable] = useState<boolean | null>(null);
  const [publishedMedia, setPublishedMedia] = useState<Partial<Record<'writing' | 'reading', { videoUrl: string; posterUrl: string | null; duration?: number } | null>>>({});
  const lastRefresh = useRef(0);
  const refreshMedia = useCallback(() => {
    if (Date.now() - lastRefresh.current < 30000) return;
    lastRefresh.current = Date.now();
    const base = (import.meta as ImportMeta & { env: { VITE_API_URL?: string } }).env.VITE_API_URL || '/api';
    void fetch(base.replace(/\/$/, '') + '/homepage/good-answers-videos', { cache: 'no-store' })
      .then(response => response.ok ? response.json() : null)
      .then(data => { if (data) setPublishedMedia(data); })
      .catch(() => {});
  }, []);
  useEffect(() => { refreshMedia(); }, [refreshMedia]);
  const writingLesson = lessons.find(lesson => lesson.published) || instructorLessons[0];
  const readingModule = instructorModules[1];
  const media: PortraitMedia = reading ? {
    title: 'IELTS Reading', videoSrc: publishedMedia.reading?.videoUrl || '', thumbnailSrc: publishedMedia.reading?.posterUrl || null,
    captionsSrc: readingModule.captionsSrc, durationSeconds: publishedMedia.reading?.duration,
  } : { ...writingLesson, videoSrc: publishedMedia.writing?.videoUrl || '', thumbnailSrc: publishedMedia.writing?.posterUrl || null, durationSeconds: publishedMedia.writing?.duration };
  const toggle = () => {
    if (switchBusy.current) return;
    switchBusy.current = true;
    setReadingVideoAvailable(null);
    const video = videoRef.current;
    if (video) { video.pause(); video.removeAttribute('src'); video.load(); }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const change = () => {
      setReading(value => !value);
      setSwitching(reduced ? null : 'entering');
      if (reduced) { switchBusy.current = false; return; }
      switchTimer.current = setTimeout(() => {
        setSwitching(null); switchBusy.current = false;
      }, 400);
    };
    if (reduced) change();
    else { setSwitching('leaving'); switchTimer.current = setTimeout(change, 180); }
  };
  return <section ref={instructorSectionRef} id="answer-comparison" className="jca-comparison" aria-labelledby="jca-comparison-title">
    <svg className="jca-comparison-lines" viewBox="0 0 1440 720" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="1.3">
        <path d="M-120 720 C140 460 340 820 675 570 S1000 70 1490 -60"/>
        <path d="M-130 748 C150 490 360 842 695 589 S1020 95 1490 -30"/>
        <path d="M850 -80 C650 160 790 350 1010 380 S1300 260 1520 130"/>
        <path d="M878 -85 C680 160 810 325 1020 360 S1300 238 1520 110"/>
      </g>
    </svg>
    <div className="jca-container jca-comparison-container">
      <div className="jca-comparison-layout">
        <div className="jca-comparison-left">
          <div className="jca-instructor-intro">
            <p className="jca-comparison-eyebrow"><span aria-hidden="true"/>See the difference</p>
            <h2 id="jca-comparison-title"><span className="jca-heading-mask"><span>Good Answers.</span></span>
              <span className="jca-heading-mask jca-heading-accent"><span>Even Better Answers.</span></span></h2>
            <p className="jca-comparison-description">See how our instructors break down IELTS questions and show you how to approach them with confidence.</p>
          </div>
          <div className="jca-comparison-card-wrap">
            <div key={reading ? 'reading' : 'writing'} className="jca-module-change" data-switch={switching || undefined} inert={switching === 'leaving'}>
              {reading ? <ReadingChallenge module={readingModule} videoAvailable={readingVideoAvailable} onPlay={() => readingPlayRef.current?.()}/> :
                <AnswerComparisonCard lesson={writingLesson} demoSeen={demoSeen} suspended={switching === 'leaving'}/>}
            </div>
          </div>
          <p className="jca-comparison-practice-link">
            <Link className="jca-context-link" to={reading ? '/ielts-reading-practice-test' : '/ielts-writing-practice-evaluation'}>
              {reading ? 'Explore IELTS Reading Practice' : 'Explore IELTS Writing Practice'}
            </Link>
          </p>
          <nav className="jca-module-nav" aria-label="Instructor sections">
            <span>{reading ? '02' : '01'} / 02</span>
            <span className="jca-module-dots" aria-hidden="true"><i data-active={!reading}/><i data-active={reading}/></span>
            <button type="button" onClick={toggle} aria-disabled={!!switching}>Next Section: {reading ? 'Writing' : 'Reading'} <ArrowRight size={17} aria-hidden="true"/></button>
          </nav>
        </div>
        <div className="jca-comparison-right">
          <svg className="jca-comparison-arrow" viewBox="0 0 76 60" fill="none" aria-hidden="true">
            <path d="M3 53 Q39 54 68 12" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round"/>
            <path d="M52 15 L69 10 L66 28" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
          <div className="jca-portrait-reveal">
            <PortraitInstructorVideo key={(reading ? 'reading:' : 'writing:') + media.videoSrc} lesson={media} videoRef={videoRef} reading={reading} onRefresh={refreshMedia}
              readingPlayRef={readingPlayRef} onReadingAvailability={setReadingVideoAvailable}/>
          </div>
        </div>
      </div>
    </div>
  </section>;
}
