import { useEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import { ArrowRight, Check, Maximize2, Play, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import JawaafLogo from '../JawaafLogo';
import { Reveal } from '../homepage/ScrollReveal';
import { TextReveal } from '../homepage/motion';
import { Enrol } from './PricingEnrol';
import { plans } from './pricingData';
import './pricingShowcase.css';
import { ContextText, publicRoutes } from '../PublicContextLinks';

const root = '/image/pricing/';
const media = {
  library: { file: 'recorded-courses', label: 'Recorded course library' },
  lessons: { file: 'recorded-class', label: 'Writing Task 1 recorded lesson' },
  practice: { file: 'unlimited-practice-tests', label: 'Reading, Listening and Writing practice tests' },
  mock: { file: 'reading-mock-test', label: 'IELTS Reading mock test with highlights and notes' },
  writing: { file: 'writing-feedback', label: 'Sample instructor review · Writing Task 1 · Premium example' },
} as const;
type MediaId = keyof typeof media;
const mediaUrl = (id: MediaId, small = false) => root + media[id].file + '-optimized' + (small ? '-800' : '') + '.webp';
const onlineFeatures: { title: string; description: string; media: MediaId }[] = [
  { title: 'Recorded video lessons', description: 'Replay a class whenever you need to review a skill.', media: 'lessons' },
  { title: 'Unlimited practice tests', description: 'Practise Reading, Listening and Writing at your own pace.', media: 'practice' },
  { title: 'Full-length mock tests', description: 'Highlight key phrases and take notes as you read.', media: 'mock' },
  { title: 'Online writing feedback', description: 'Review AI feedback on your writing and see how to revise your answer.', media: 'writing' },
];
const premiumFeatures = [
  { title: 'In-person IELTS classes', description: 'Work through IELTS skills with your instructor in class.', photo: 'premium-guidance', caption: 'In-person IELTS guidance' },
  { title: 'Dedicated computer lab', description: 'Practise in a dedicated computer-based test environment.', photo: 'computer-lab', caption: 'Computer-based practice' },
  { title: 'One-to-one speaking', description: 'Practise speaking with an instructor and receive personal feedback.', photo: 'speaking-feedback', caption: 'One-to-one speaking practice' },
  { title: 'Hand-checked writing', description: 'Review your essay together with your instructor in person.', photo: 'writing-review', caption: 'In-person writing review' },
];
const tabs: { label: string; media: MediaId }[] = [
  { label: 'Recorded lessons', media: 'lessons' },
  { label: 'Mock tests', media: 'mock' },
  { label: 'Writing feedback', media: 'writing' },
];

function useDecodedMedia(requested: MediaId) {
  const [shown, setShown] = useState(requested);
  useEffect(() => {
    if (shown === requested) return;
    let current = true;
    const image = new Image();
    image.srcset = mediaUrl(requested, true) + ' 800w, ' + mediaUrl(requested) + ' 1600w';
    image.sizes = '(max-width: 900px) 90vw, 55vw';
    image.src = mediaUrl(requested);
    const ready = () => { if (current) setShown(requested); };
    if (image.decode) void image.decode().then(ready, () => {});
    else image.onload = ready;
    return () => { current = false; image.onload = null; image.onerror = null; };
  }, [requested, shown]);
  return shown;
}

function MediaImage({ id, eager = false, animate = false }: { id: MediaId; eager?: boolean; animate?: boolean }) {
  const initial = useRef(id);
  return <img key={id} className={'ps-media-image' + (animate || id !== initial.current ? ' ps-media-swapped' : '')} src={mediaUrl(id)} srcSet={mediaUrl(id, true) + ' 800w, ' + mediaUrl(id) + ' 1600w'}
    sizes="(max-width: 900px) 90vw, 55vw" width={id === 'mock' ? 2528 : 2000}
    height={id === 'mock' ? 1620 : 1282} loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : 'auto'}
    alt={media[id].label} />;
}

function MediaDialog({ id, open, onClose, allowLibrary = false, trigger }: {
  id: MediaId; open: boolean; onClose: () => void; allowLibrary?: boolean; trigger: RefObject<HTMLButtonElement | null>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [alternate, setAlternate] = useState<MediaId | null>(null);
  const selected = alternate || id;
  const shown = useDecodedMedia(selected);
  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (open && !el.open) { setAlternate(null); el.showModal(); }
    if (!open && el.open) el.close();
  }, [open]);
  return <dialog ref={dialog} className="ps-media-dialog"
    onClose={() => { onClose(); requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true })); }}
    onKeyDown={e => { if (e.key === 'Escape') { e.preventDefault(); dialog.current?.close(); } }}
    onClick={e => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
    {open && <div className="ps-dialog-inner">
      <header><strong>{media[shown].label}</strong><button type="button" aria-label="Close preview" onClick={() => dialog.current?.close()}><X size={20}/></button></header>
      <MediaImage id={shown}/>
      {allowLibrary && <div className="ps-dialog-options">
        <button type="button" aria-pressed={selected === 'lessons'} onClick={() => setAlternate('lessons')}>Lesson preview</button>
        <button type="button" aria-pressed={selected === 'library'} onClick={() => setAlternate('library')}>Course library</button>
      </div>}
    </div>}
  </dialog>;
}

function useSmallLayout() {
  const [small, setSmall] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 900px)').matches);
  useEffect(() => {
    const query = window.matchMedia('(max-width: 900px)');
    const change = () => setSmall(query.matches);
    change(); query.addEventListener('change', change);
    return () => query.removeEventListener('change', change);
  }, []);
  return small;
}

function HeroPreview() {
  const [tab, setTab] = useState(1);
  const [requested, setRequested] = useState<MediaId>('mock');
  const [open, setOpen] = useState(false);
  const shown = useDecodedMedia(requested);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const trigger = useRef<HTMLButtonElement>(null);
  const choose = (i: number) => { setTab(i); setRequested(tabs[i].media); };
  const key = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const next = e.key === 'ArrowRight' ? (i + 1) % 3 : e.key === 'ArrowLeft' ? (i + 2) % 3 :
      e.key === 'Home' ? 0 : e.key === 'End' ? 2 : -1;
    if (next < 0) return;
    e.preventDefault(); choose(next); buttons.current[next]?.focus();
  };
  return <div className="ps-hero-product">
    <div role="tabpanel" id="pricing-hero-panel" aria-labelledby={'pricing-preview-tab-' + tab}>
      <button ref={trigger} type="button" className="ps-hero-device" onClick={() => setOpen(true)} aria-label={'Expand ' + media[shown].label}>
        <MediaImage id={shown} eager/>
      </button>
    </div>
    <div className="ps-tabs" role="tablist" aria-label="Product previews" style={{ '--active-tab': tab } as React.CSSProperties}>
      {tabs.map((t, i) => <button key={t.label} id={'pricing-preview-tab-' + i} type="button" role="tab" aria-selected={tab === i} aria-controls="pricing-hero-panel"
        tabIndex={tab === i ? 0 : -1} ref={el => { buttons.current[i] = el; }}
        onKeyDown={e => key(e, i)} onClick={() => choose(i)}>{t.label}</button>)}
    </div>
    <MediaDialog id={requested} open={open} onClose={() => setOpen(false)} allowLibrary={tab === 0} trigger={trigger}/>
  </div>;
}

const onlineLinks = [
  { text: 'Explore recorded courses', to: publicRoutes.lessons },
  { text: 'Explore skill practice', to: publicRoutes.practice },
  { text: 'Explore the exam interface', to: publicRoutes.mock },
  { text: 'Explore writing practice', to: publicRoutes.writing },
];
const premiumLinks = [
  { text: 'IELTS classes in Kathmandu', to: publicRoutes.kathmandu },
  { text: 'IELTS classes in Putalisadak', to: publicRoutes.putalisadak },
  { text: 'Explore speaking practice', to: publicRoutes.speaking },
  { text: 'Explore writing evaluation', to: publicRoutes.writing },
];
function FeatureRows({ items, selected, onSelect, renderInline, links }: {
  items: { title: string; description: string }[]; selected: number; onSelect: (i: number) => void;
  renderInline?: (i: number) => React.ReactNode;
  links: { text: string; to: string }[];
}) {
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const key = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const next = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? (i + 1) % items.length :
      e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? (i + items.length - 1) % items.length :
      e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : -1;
    if (next < 0) return;
    e.preventDefault(); onSelect(next); buttons.current[next]?.focus({ preventScroll: true });
  };
  return <div className="ps-feature-list">
    {items.map((item, i) => <Reveal key={item.title} delay={i * 90}
      className={'ps-feature-row jca-row-reveal' + (selected === i ? ' is-active' : '')}>
      <button type="button" className="ps-feature" aria-pressed={selected === i}
        ref={el => { buttons.current[i] = el; }} onKeyDown={e => key(e, i)} onClick={() => onSelect(i)}>
        <span className="ps-feature-number">{String(i + 1).padStart(2, '0')}</span>
        <span className="ps-feature-text"><strong>{item.title}</strong>
          <span className="ps-feature-description" aria-hidden={selected !== i}>{item.description}</span></span>
        <ArrowRight className="ps-feature-arrow" size={18} aria-hidden/>
      </button>
      {selected === i && <p className="jca-context-row"><Link className="jca-context-link" to={links[i].to}>{links[i].text}</Link></p>}
      {selected === i && renderInline?.(i)}
    </Reveal>)}
  </div>;
}

function OnlinePreview({ shown }: { shown: MediaId }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const current = onlineFeatures.findIndex(item => item.media === shown);
  return <div className="ps-online-preview">
    <div className="ps-preview-device"><MediaImage id={shown} animate/></div>
    <div className="ps-preview-meta">
      <span className="ps-preview-count">{String(current + 1).padStart(2, '0')} / 04</span>
      <span className="ps-preview-rule" aria-hidden><i style={{ width: (current + 1) * 25 + '%' }}/></span>
      <span className="ps-preview-caption">{shown === 'writing' ? media.writing.label : media[shown].label}</span>
      <button ref={trigger} type="button" onClick={() => setOpen(true)}><Maximize2 size={15}/> Expand preview</button>
    </div>
    <MediaDialog id={shown} open={open} onClose={() => setOpen(false)} trigger={trigger}/>
  </div>;
}

function PremiumPhoto({ index }: { index: number }) {
  const requested = premiumFeatures[index];
  const [shown, setShown] = useState(index);
  useEffect(() => {
    if (index === shown) return;
    let active = true;
    const image = new Image();
    image.src = root + 'previews/' + requested.photo + '.webp';
    const ready = () => { if (active) setShown(index); };
    if (image.decode) void image.decode().then(ready, () => {});
    else image.onload = ready;
    return () => { active = false; image.onload = null; };
  }, [index, shown, requested.photo]);
  return <figure className="ps-premium-photo" data-feature={premiumFeatures[shown].photo}>
    <img key={premiumFeatures[shown].photo} src={root + 'previews/' + premiumFeatures[shown].photo + '.webp'} alt={premiumFeatures[shown].caption}
      width="1400" height="820" loading="lazy"/>
    <figcaption><span>{String(shown + 1).padStart(2, '0')} / 04</span> {premiumFeatures[shown].caption}</figcaption>
  </figure>;
}

function Pass({ dark = false, selected, onSelect }: { dark?: boolean; selected: boolean; onSelect: () => void }) {
  const plan = plans.find(p => p.key === (dark ? 'premium' : 'standard'))!;
  return <button type="button" aria-pressed={selected}
    onClick={onSelect} className={'ps-pass ' + (dark ? 'ps-pass-dark' : 'ps-pass-silver')}>
    <span className="ps-pass-title"><span className="ps-brand-mark" aria-hidden><JawaafLogo trimWhitespace/></span>{dark ? 'Premium Mentorship' : 'Online Pro'}</span>
    <span className="ps-pass-price"><small>NPR</small> <strong>{plan.price.toLocaleString('en-US')}</strong></span>
    <span>{dark ? 'Online + in person' : 'Online only'}</span>
    <small>≈ NPR {Math.round(plan.price / 90)}/day · 90 days</small>
  </button>;
}

export default function PricingShowcase() {
  const [online, setOnline] = useState(0);
  const [premium, setPremium] = useState(3);
  const [heroPlan, setHeroPlan] = useState<'online' | 'premium' | null>(null);
  const small = useSmallLayout();
  const shown = useDecodedMedia(onlineFeatures[online].media);
  const hero = useRef<HTMLElement>(null);
  useEffect(() => {
    const section = hero.current;
    if (!section) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    const update = () => {
      frame = 0;
      const progress = motion.matches ? 0 : Math.min(1, Math.max(0, window.scrollY / section.offsetHeight));
      section.style.setProperty('--ps-hero-progress', String(progress));
    };
    const schedule = () => { if (!frame) frame = window.requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    motion.addEventListener('change', schedule);
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      motion.removeEventListener('change', schedule);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);
  return <>
    <section ref={hero} className="ps-hero" aria-labelledby="pricing-title">
      <div className="ps-hero-copy">
        <p className="ps-eyebrow jca-enter jca-enter-eyebrow">Academic &amp; General Training</p>
        <h1 id="pricing-title"><TextReveal className="jca-title-first">IELTS Course Fees</TextReveal>{' '}
          <TextReveal className="jca-title-second">in Nepal.</TextReveal></h1>
        <p className="ps-hero-sub jca-enter">See what 90 days unlock.</p>
        <p className="ps-hero-lead jca-enter">Study online with video lessons and <ContextText links={[{ text: "unlimited mock tests", to: publicRoutes.mock }]}>unlimited mock tests</ContextText>, or join our instructors in Putalisadak, Kathmandu.</p>
        <div className="ps-passes"><Pass selected={heroPlan === 'online'} onSelect={() => setHeroPlan('online')}/>
          <Pass dark selected={heroPlan === 'premium'} onSelect={() => setHeroPlan('premium')}/></div>
        <div className="ps-hero-actions">
          <a href="#online-pro" className="ps-primary jca-animated-button">Compare Plans <ArrowRight size={19}/></a>
          <Link id="demo" className="ps-demo-link" to="/demo-exam"><Play size={18}/> Try a Free Mock Test</Link>
        </div>
      </div>
      <div className={'ps-hero-art' + (heroPlan === 'online' ? ' is-online' : '')}>
        <img key={heroPlan === 'online' ? 'online' : 'classroom'} className="ps-classroom" src={root + (heroPlan === 'online' ? 'previews/nepal-connected-learning.jpg' : 'previews/hero-classroom.webp')}
          alt={heroPlan === 'online' ? 'Connected learning across Nepal' : 'Instructor and students in a classroom'}
          width="1400" height="933" fetchPriority="high"/>
        <span className="ps-visual-pill">{heroPlan !== 'online' && <img src={root + 'instructor-avatar.jpg'} alt="" width="26" height="26"/>}
          <Check size={15}/> {heroPlan === 'online' ? '90-day online access' : '1-to-1 feedback'}</span>
        <HeroPreview/>
      </div>
    </section>
    <section className="ps-online ps-section" id="online-pro" aria-labelledby="online-title">
      <span id="pricing-plans" className="ps-anchor"/><span id="standard" className="ps-anchor"/>
      <div className="ps-container ps-online-layout">
        <div className="ps-copy">
          <Reveal className="jca-kicker-reveal"><p className="ps-eyebrow">Included in both plans</p></Reveal>
          <Reveal className="jca-mask" delay={80}><h2 id="online-title">What’s included in <em>NPR 6,500?</em></h2></Reveal>
          <Reveal delay={160}><p className="ps-section-lead">90 days of online IELTS preparation for all four skills, including Academic and General Training.</p></Reveal>
          <FeatureRows items={onlineFeatures} links={onlineLinks} selected={online} onSelect={setOnline}
            renderInline={small ? () => <OnlinePreview shown={shown}/> : undefined}/>
          <div className="ps-copy-actions"><Enrol/><a href="#premium-mentorship" className="ps-see-premium">See Premium <ArrowRight size={16}/></a></div>
        </div>
        {!small && <Reveal className="ps-preview-reveal jca-visual-reveal" delay={200}><OnlinePreview shown={shown}/></Reveal>}
      </div>
    </section>
    <section className="ps-premium ps-section" id="premium-mentorship" aria-labelledby="premium-title">
      <span id="premium" className="ps-anchor"/>
      <div className="ps-container ps-premium-layout">
        <Reveal className="ps-photo-reveal jca-visual-reveal" delay={200}><PremiumPhoto index={premium}/></Reveal>
        <div className="ps-copy">
          <Reveal className="jca-kicker-reveal"><p className="ps-eyebrow">Premium IELTS Mentorship</p></Reveal>
          <Reveal className="jca-mask" delay={80}><h2 id="premium-title">What does an extra <em>NPR 3,500 unlock?</em></h2></Reveal>
          <Reveal delay={160}><p className="ps-section-lead">Keep everything in Online Pro and work with an instructor in Putalisadak, Kathmandu.</p></Reveal>
          <FeatureRows items={premiumFeatures} links={premiumLinks} selected={premium} onSelect={setPremium}/>
          <div className="ps-premium-actions"><Enrol dark/>
            <p>About NPR 39 more per day <small>over 90 days</small></p></div>
          <details className="ps-premium-details">
            <summary>More mentorship details</summary>
            <div className="ps-detail-groups">
              {plans.find(plan => plan.key === 'premium')!.groups.map(([title, items]) =>
                <div key={String(title)}><h3>{title}</h3>
                  {Array.isArray(items) && <ul>{items.map(item => <li key={item}>{item}</li>)}</ul>}
                </div>)}
            </div>
          </details>
        </div>
      </div>
    </section>
  </>;
}
