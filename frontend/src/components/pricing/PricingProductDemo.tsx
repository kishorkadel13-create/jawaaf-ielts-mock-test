import { useEffect, useRef, useState, type ReactNode } from 'react';
import { BookOpen, ChevronDown, FilePenLine, Maximize2, Sparkles, X } from 'lucide-react';
import ReadingPracticeList from '../ReadingPracticeList';
import { DemoPreview } from '../mockLanding/DemoPreview';
import { writingBefore, writingAfter } from '../../data/instructorLessons';

export const previewPath = '/image/pricing/previews/';
export const courseScreens = [previewPath + 'course-dashboard.webp', previewPath + 'course-lesson.webp'];

// The supplied screenshots contain changing lesson counts and a player watermark.
// Cover these regions in the presentation without altering the original assets.
export function ScreenPrivacyMasks({ lesson }: { lesson: boolean }) {
  return lesson ? <span className="ps-lesson-masks" aria-hidden>
    <span className="ps-lesson-count">Premium lessons</span>
    <span className="ps-lesson-progress">Lesson progress</span>
    <span className="ps-lesson-watermark">Writing Task 1 · Lesson preview</span>
  </span> : <span className="ps-count-masks" aria-hidden>
    {Array.from({ length: 5 }, (_, i) => <span key={i}>Lessons</span>)}
  </span>;
}

export function CourseScreen({ lesson, onToggle, highlight = false }: {
  lesson: boolean; onToggle?: () => void; highlight?: boolean;
}) {
  const content = <>
    {courseScreens.map((src, i) => <img key={src} src={src} alt="" loading="lazy"
      className={Number(lesson) === i ? 'is-active' : ''} />)}
    <ScreenPrivacyMasks lesson={lesson}/>
    {highlight && !lesson && <span className="ps-course-highlight" aria-hidden="true" />}
  </>;
  return onToggle
    ? <button type="button" className="ps-course-screen" onClick={onToggle}
        aria-label={lesson ? 'Show recorded course dashboard' : 'Show Writing Task 1 lesson preview'}>{content}</button>
    : <div className="ps-course-screen" aria-label={lesson ? 'Writing Task 1 lesson preview' : 'Recorded course dashboard'}>{content}</div>;
}

// This read-only example follows the criteria and report layout used in ResultPage.
const criteria = ['Task Achievement', 'Coherence & Cohesion', 'Lexical Resource', 'Grammatical Range & Accuracy'];
export function WritingEvaluation() {
  const [criterion, setCriterion] = useState(2);
  const [revised, setRevised] = useState(false);
  const suggestions = [
    'Describe the main features and support them with relevant comparisons.',
    'Group related changes into clear paragraphs and connect the ideas.',
    'Use a wider range of words to describe changes in the figures.',
    'Check verb agreement and vary your sentence structures.',
  ];
  return <div className="ps-evaluation">
    <header><span className="ps-eval-icon"><FilePenLine size={22}/></span><div><small>Writing Task 1</small><h3>Feedback Report</h3></div><Sparkles size={19} className="ps-eval-spark"/></header>
    <div className="ps-eval-body"><p className="ps-eval-label">Criteria feedback</p>
      <div className="ps-criteria">{criteria.map((name, i) => <button type="button" key={name}
        aria-pressed={criterion === i} onClick={() => setCriterion(i)}>{name}</button>)}</div>
      <div className="ps-suggestion"><b>{criteria[criterion]}</b><p>{suggestions[criterion]}</p></div>
      <div className="ps-essay-heading"><b>Example answer</b><button type="button" onClick={() => setRevised(!revised)}
        aria-pressed={revised}>{revised ? 'Show original' : 'Show revision'}</button></div>
      <p className="ps-essay">{(revised ? writingAfter : writingBefore).map((part, i) =>
        part.mark ? <mark key={i}>{part.text}</mark> : <span key={i}>{part.text}</span>)}</p>
    </div>
  </div>;
}

const readingCards = [
  { id: 'sample-1', category: 'passage-1' as const, title: 'Reading Passage 1',
    test: { id: 'sample-1', title: 'Reading Passage 1', description: 'Sample passage', is_locked: false, is_demo: true },
    questionTypeKey: 'tfng', questionTypeLabel: 'True / False / Not Given',
    questionTypeKeys: ['tfng'], questionTypeLabels: ['True / False / Not Given'],
    questionCount: 0, duration: 20, difficulty: 'Standard' },
  { id: 'sample-2', category: 'passage-1' as const, title: 'Matching Headings',
    test: { id: 'sample-2', title: 'Matching Headings', description: 'Sample passage', is_locked: false, is_demo: true },
    questionTypeKey: 'matching_headings', questionTypeLabel: 'Matching Headings',
    questionTypeKeys: ['matching_headings'], questionTypeLabels: ['Matching Headings'],
    questionCount: 0, duration: 20, difficulty: 'Standard' },
];

export function PracticeDemo() {
  const [category, setCategory] = useState<'complete' | 'passage-1' | 'passage-2' | 'passage-3'>('passage-1');
  const [opened, setOpened] = useState(false);
  return opened ? <><button className="ps-demo-return" type="button" onClick={() => setOpened(false)}>Back to practice library</button>
    <DemoPreview module="reading" feature="single"/></> :
    <ReadingPracticeList preview category={category} cards={readingCards} completedTestIds={new Set()}
      startingTestId={null} onStartTest={() => setOpened(true)} onBack={() => setCategory('passage-1')}
      onCategoryChange={setCategory}/>;
}

// Scale the real library to fit the stage. The expanded view remains available on small screens.
export function ScaledPreview({ children, label }: { children: ReactNode; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [width, setWidth] = useState(0);
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  const scale = width / 1100;
  return <div className="ps-scaled-preview">
    <div ref={ref} className="ps-scaled-viewport" style={{ height: width ? 680 * scale : undefined }}>
      {width > 0 && !expanded && <div className="ps-scaled-canvas" style={{ transform: 'scale(' + scale + ')' }}>{children}</div>}
    </div>
    <div className="ps-preview-toolbar"><span>{label} · sample preview</span>
      <button ref={trigger} type="button" onClick={() => { setExpanded(true); dialog.current?.showModal(); }}><Maximize2 size={15}/> Expand</button></div>
    <dialog ref={dialog} className="ps-preview-dialog" onClose={() => { setExpanded(false); requestAnimationFrame(() => trigger.current?.focus()); }}>
      <header><b>{label} · sample preview</b><button type="button" aria-label="Close preview" onClick={() => dialog.current?.close()}><X size={20}/></button></header>
      {expanded && <div className="ps-dialog-content">{children}</div>}
    </dialog>
  </div>;
}

export function ProductDemo({ index, lesson, onLessonChange }: {
  index: number; lesson: boolean; onLessonChange: (value: boolean) => void;
}) {
  if (index === 0) return <>
    <CourseScreen lesson={lesson} onToggle={() => onLessonChange(!lesson)} />
    <div className="ps-preview-toolbar"><span><BookOpen size={16}/> Recorded video lessons</span>
      <button type="button" onClick={() => onLessonChange(!lesson)}><ChevronDown size={15}/>{lesson ? 'Dashboard' : 'Lesson preview'}</button></div>
  </>;
  if (index === 1) return <ScaledPreview label="Reading practice library"><PracticeDemo/></ScaledPreview>;
  if (index === 2) return <div className="ps-live-demo"><DemoPreview module="reading" feature="highlight"/></div>;
  return <WritingEvaluation/>;
}
