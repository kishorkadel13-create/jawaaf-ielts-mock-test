import { useEffect, useRef, useState } from 'react';
import './hootyPlanner.css';
import { Link } from 'react-router-dom';
import { ArrowRight, Download, Pencil, RotateCcw } from 'lucide-react';
import { durations, skills, type Duration, type PlanAnswers, type Priority } from './studyPlanEngine';
import { HootyPlanGenerator, getHootyStatus, preloadHooty, useHootyPreload } from './HootyPlanGenerator';
import { isGenerating, useStudyPlanAnimation } from './useStudyPlanAnimation';

const defaultAnswers: PlanAnswers = { current: null, target: 7, weeks: 4, priority: 'All Skills' };
const bands = Array.from({ length: 11 }, (_, i) => 4 + i * .5);
const durationLabels: Record<Duration, string> = { 2: '2 Weeks', 4: '1 Month', 8: '2 Months', 12: '3 Months' };
const skillLinks = {
  Listening: '/ielts-listening-practice-test', Reading: '/ielts-reading-practice-test',
  Writing: '/ielts-writing-practice-evaluation', Speaking: '/ielts-speaking-practice-mock-test',
};

export function StudyPlanner() {
  const [answers, setAnswers] = useState<PlanAnswers>(defaultAnswers);
  const { phase, plan, error, generate: generatePlan, skip, reset } = useStudyPlanAnimation();
  const sectionRef = useHootyPreload();
  const [panelHeight, setPanelHeight] = useState(0);
  const [step, setStep] = useState(0);
  const [pdfState, setPdfState] = useState<'idle' | 'loading' | 'error'>('idle');
  const resultRef = useRef<HTMLHeadingElement>(null);
  const keyboardSubmit = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  const update = <K extends keyof PlanAnswers>(key: K, value: PlanAnswers[K]) => setAnswers(prev => ({ ...prev, [key]: value }));
  const generate = (event: React.FormEvent) => {
    event.preventDefault();
    if (isGenerating(phase)) return;
    keyboardSubmit.current = !!formRef.current?.querySelector('button:focus-visible');
    setPanelHeight(formRef.current?.closest('.jca-planner-panel')?.getBoundingClientRect().height ?? 0);
    setPdfState('idle');
    generatePlan(answers);
  };
  const edit = () => {
    reset(); setPdfState('idle');
    requestAnimationFrame(() => formRef.current?.querySelector('select')?.focus());
  };
  useEffect(() => {
    if (phase === 'goals' && keyboardSubmit.current && document.activeElement === document.body) {
      document.querySelector<HTMLButtonElement>('.jca-planner-panel .jca-hooty-skip')?.focus({ preventScroll: true });
    }
    if (phase === 'result' && (document.activeElement === document.body ||
      resultRef.current?.closest('.jca-planner-panel')?.contains(document.activeElement))) {
      resultRef.current?.focus({ preventScroll: true });
    }
  }, [phase]);
  const generating = isGenerating(phase);
  const status = generating && phase !== 'exiting' && plan ? getHootyStatus(phase, plan.answers, plan.weeks.length).join(' ') : '';
  const startNew = () => {
    setAnswers(defaultAnswers); setStep(0); edit();
  };
  const download = async () => {
    if (!plan || pdfState === 'loading') return;
    setPdfState('loading');
    try { const { downloadStudyPlan } = await import('./StudyPlanPDF'); await downloadStudyPlan(plan); setPdfState('idle'); }
    catch { setPdfState('error'); }
  };
  return <section ref={sectionRef} onFocusCapture={preloadHooty} onPointerEnter={preloadHooty} id="study-planner" className="jca-planner" aria-labelledby="jca-planner-title">
    <div className="jca-container jca-planner-layout">
      <div className="jca-planner-intro">
        <p className="jca-section-kicker">Your IELTS journey</p>
        <h2 id="jca-planner-title">Where Are You Now?<br/>Where Do You Want to Be?</h2>
        <p>Discover a personalised IELTS study plan based on your current English level, target band score and available preparation time.</p>
        <div className="jca-planner-mascot" data-generating={generating}><img src="/images/mascot/hooty-chatbot-640.webp" alt="" width="76" height="76"/><span>Hooty’s study planner<br/><small>No account needed</small></span></div>
      </div>
      <div className="jca-planner-panel" data-generating={generating} style={generating ? { minHeight: panelHeight || undefined } : undefined}>
        <span className="jca-visually-hidden" aria-live="polite" aria-atomic="true">{status}</span>
        <div aria-busy={generating}>
        {generating && phase !== 'exiting' && plan ? <HootyPlanGenerator phase={phase} answers={plan.answers} weeks={plan.weeks.length} onSkip={skip}/> :
        phase !== 'result' ? <form ref={formRef} onSubmit={generate} className={`jca-planner-form ${phase === 'exiting' ? 'jca-form-exiting' : ''}`} inert={phase === 'exiting'}>
          {error && <p role="alert" className="jca-plan-error">{error}</p>}
          <div className="jca-planner-panel-head"><span>Build your plan</span><span>4 questions</span></div>
          <div className="jca-planner-progress" aria-hidden="true"><span style={{ width: `${Math.min(100, (step + 1) * 25)}%` }}/></div>
          <div className="jca-form-grid">
            <label>Current band score
              <select value={answers.current ?? ''} onFocus={() => setStep(0)} onChange={e => update('current', e.target.value === '' ? null : Number(e.target.value))}>
                <option value="">Not Sure</option>{bands.map(b => <option key={b} value={b}>{b.toFixed(1)}</option>)}
              </select>
            </label>
            <label>Target band score
              <select value={answers.target} onFocus={() => setStep(1)} onChange={e => update('target', Number(e.target.value))}>
                {bands.filter(b => b >= 5).map(b => <option key={b} value={b}>{b.toFixed(1)}</option>)}
              </select>
            </label>
            <label>Preparation time
              <select value={answers.weeks} onFocus={() => setStep(2)} onChange={e => update('weeks', Number(e.target.value) as Duration)}>
                {durations.map(d => <option key={d} value={d}>{durationLabels[d]}</option>)}
              </select>
            </label>
            <label><span>Priority skill <small>(optional)</small></span>
              <select value={answers.priority} onFocus={() => setStep(3)} onChange={e => update('priority', e.target.value as Priority)}>
                <option>All Skills</option>{skills.map(s => <option key={s}>{s}</option>)}
              </select>
            </label>
          </div>
          <button className="jca-animated-button" type="submit">Generate My Study Plan <ArrowRight size={19}/></button>
        </form> : plan ? <div className="jca-plan-result">
          <h3 ref={resultRef} tabIndex={-1}>Your study roadmap</h3>
          <div className="jca-plan-summary">
            <span>Current <strong>{plan.answers.current === null ? 'Not Sure' : plan.answers.current.toFixed(1)}</strong></span>
            <span>Target <strong>{plan.answers.target.toFixed(1)}</strong></span>
            <span>Time <strong>{plan.answers.weeks} weeks</strong></span>
          </div>
          <p className="jca-plan-note">{plan.expectation}</p><p><strong>Practice schedule</strong><br/>{plan.frequency}</p>
          <ol className="jca-roadmap">{plan.weeks.map(week => <li key={week.week}>
            <span className="jca-week-number">{week.week}</span><div><h4>Week {week.week} · {week.title}</h4><p>{week.objective}</p>
              <ul>{week.activities.map(a => <li key={a}>{a}</li>)}</ul></div>
          </li>)}</ol>
          <div className="jca-plan-links">{skills.map(skill => <Link key={skill} to={skillLinks[skill]}>{skill} practice <ArrowRight size={15}/></Link>)}</div>
          <div className="jca-plan-actions">
            <button type="button" className="jca-outline-button" onClick={edit}><Pencil size={16}/> Edit answers</button>
            <button type="button" className="jca-outline-button" onClick={startNew}><RotateCcw size={16}/> Generate a new plan</button>
            <button type="button" className="jca-outline-button" onClick={download} disabled={pdfState === 'loading'}><Download size={16}/> {pdfState === 'loading' ? 'Preparing PDF…' : 'Download PDF'}</button>
          </div>
          {pdfState === 'error' && <p role="alert">The PDF could not be created. Please try again.</p>}
          <Link className="jca-animated-button" to="/demo-exam">Start Free Mock Test <ArrowRight size={19}/></Link>
        </div> : null}
        </div>
      </div>
    </div>
  </section>;
}
