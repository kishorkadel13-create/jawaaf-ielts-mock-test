import { lazy, Suspense, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { ArrowRight, BookOpen, Headphones, Info, PenLine } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DemoPreview } from '../mockLanding/DemoPreview';
import './featuresExamExperience.css';

const WritingPreview = lazy(() => import('./FeaturesWritingPreview'));
const modules = [
  { id: 'reading', label: 'Reading', icon: BookOpen },
  { id: 'listening', label: 'Listening', icon: Headphones },
  { id: 'writing', label: 'Writing', icon: PenLine },
] as const;
type Module = typeof modules[number]['id'];

export default function FeaturesExamExperience() {
  const [active, setActive] = useState<Module>('reading');
  const [visited, setVisited] = useState<Module[]>(['reading']);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const section = useRef<HTMLElement>(null);
  useEffect(() => {
    const root = section.current;
    if (!root) return;
    let frame = 0;
    const check = () => {
      frame = 0;
      const launcher = document.querySelector<HTMLElement>('.hooty-launcher');
      const preview = root.querySelector<HTMLElement>('.fe-preview');
      if (!launcher || !preview || launcher.querySelector('[aria-expanded="true"]')) {
        delete root.dataset.collision;
        return;
      }
      const a = launcher.getBoundingClientRect(), b = preview.getBoundingClientRect();
      if (a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top) root.dataset.collision = 'true';
      else delete root.dataset.collision;
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(check); };
    const observer = new ResizeObserver(schedule);
    observer.observe(root);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    schedule();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      delete root.dataset.collision;
    };
  }, []);
  const select = (id: Module) => {
    setActive(id);
    setVisited(current => current.includes(id) ? current : [...current, id]);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let next = index;
    if (event.key === 'ArrowRight') next = (index + 1) % modules.length;
    else if (event.key === 'ArrowLeft') next = (index + modules.length - 1) % modules.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = modules.length - 1;
    else return;
    event.preventDefault();
    select(modules[next].id);
    tabs.current[next]?.focus();
  };
  return <section ref={section} className="features-experience" aria-labelledby="features-experience-title">
    <div className="fe-inner">
      <div className="fe-heading">
        <h2 id="features-experience-title">Get familiar with <em>exam day.</em></h2>
        <p>Experience the real IELTS test format, so you know exactly what to expect on the big day.</p>
      </div>
      <div className="fe-tabs" role="tablist" aria-label="Exam module">
        <span className="fe-tab-indicator" aria-hidden style={{ transform: 'translateX(' + modules.findIndex(m => m.id === active) * 100 + '%)' }} />
        {modules.map(({ id, label, icon: Icon }, index) => <button key={id} ref={node => { tabs.current[index] = node; }}
          type="button" role="tab" id={'fe-tab-' + id} aria-controls={'fe-panel-' + id} aria-selected={active === id}
          tabIndex={active === id ? 0 : -1} onKeyDown={event => onKeyDown(event, index)} onClick={() => select(id)}>
          <Icon size={20} aria-hidden />{label}
        </button>)}
      </div>
      <div className="fe-preview">
        {modules.map(({ id }) => <div key={id} role="tabpanel" id={'fe-panel-' + id}
          aria-labelledby={'fe-tab-' + id} hidden={active !== id} className="fe-panel">
          {visited.includes(id) && (id === 'writing'
            ? <Suspense fallback={<p className="fe-loading">Loading writing preview…</p>}><WritingPreview /></Suspense>
            : <DemoPreview module={id} experience />)}
        </div>)}
      </div>
      <aside className="fe-notice" aria-label="Free mock test">
        <Info className="fe-notice-icon" size={22} aria-hidden />
        <div className="fe-notice-copy">
          <h3>This is just a preview of the real exam experience.</h3>
          <p>Ready to put your skills to the test? Take a full-length computer-based IELTS mock test under real exam conditions.</p>
        </div>
        <Link className="fe-notice-cta" to="/demo-exam">
          Take a Free Mock Test <ArrowRight size={18} aria-hidden />
        </Link>
      </aside>
    </div>
  </section>;
}
