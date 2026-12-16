import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { ArrowRight, ArrowUpRight, MapPin } from 'lucide-react';
import { Reveal } from '../components/homepage/ScrollReveal';
import { TextReveal } from '../components/homepage/motion';
import '../components/homepage/homepage-sections.css';
import HomepageNavigation from '../components/homepage/HomepageNavigation';
import { HomepageFooter } from '../components/homepage/experience/ClosingSections';
import { ExamPreview, FeatureShowcase, track } from '../components/mockLanding/Interactive';
import { mockSchema } from '../components/mockLanding/schema.js';
import { MockFaq } from '../components/mockLanding/MockFaq';
import { mockSeo, modules } from '../components/mockLanding/content';
import '../components/homepage/homepage.css';
import '../components/homepage/experience/experience.css';
import '../components/mockLanding/mock.css';

// Google Business listing linked by the matching Jawaaf Academy listing.
const officePlaceId = 'ChIJayQer7QZ6zkRhhFoY6_iFkQ';
const officeDirections = 'https://www.google.com/maps/dir/?api=1&destination=Jawaaf+Consulting+Academy&destination_place_id=' + officePlaceId;
// Coordinates are taken from the linked Google Maps listing, matching the academy name and phone.
const officeEmbed = 'https://www.google.com/maps?q=Jawaaf+Consulting+Academy+New+Plaza+Putalisadak+Kathmandu+Nepal&ll=27.7016234,85.3239564&z=16&output=embed';

function DemoLink({ location, children = 'Start Free Demo' }: { location: string; children?: React.ReactNode }) {
  return <Link className="mock-primary" to="/demo-exam" onClick={() => track('mock_demo_cta_click', { cta_location: location })}>{children} <ArrowRight size={18}/></Link>;
}
function MobileCTA() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const hero = document.getElementById('mock-hero-cta');
    const final = document.getElementById('mock-final');
    let frame = 0;
    const update = () => {
      frame = 0;
      const h = hero?.getBoundingClientRect(); const f = final?.getBoundingClientRect();
      setVisible(window.matchMedia('(max-width: 599px)').matches && !!h && h.bottom < 0 && !!f && f.top > window.innerHeight);
    };
    const schedule = () => { if (!frame) frame = window.requestAnimationFrame(update); };
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule); update();
    return () => { window.cancelAnimationFrame(frame); window.removeEventListener('scroll', schedule); window.removeEventListener('resize', schedule); };
  }, []);
  return visible ? <div className="mock-mobile-cta"><DemoLink location="mobile"/></div> : null;
}
function ResultPreview() {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { track('mock_result_preview_view'); observer.disconnect(); } });
    observer.observe(ref.current); return () => observer.disconnect();
  }, []);
  return <section ref={ref} className="mock-section mock-result"><div className="mock-wrap mock-split">
    <div><Reveal className="jca-kicker-reveal"><p className="mock-kicker">AFTER YOUR TEST</p></Reveal><Reveal className="jca-mask" delay={80}><h2>More Than a Score.<br/>Know What to Improve.</h2></Reveal>
      <Reveal delay={160}><p className="mock-lead">Review your performance, understand your mistakes and plan your next practice session.</p></Reveal>
      <DemoLink location="result"/></div>
    <Reveal className="jca-card-reveal" delay={200}><div className="mock-report"><small>SAMPLE RESULT · ILLUSTRATIVE</small><h3>Practice report</h3>
      {[['Listening','32/40',80,'6 incorrect · 2 unanswered'],['Academic Reading','30/40',75,'8 incorrect · 2 unanswered']].map(([name, score, percent, breakdown]) =>
        <div key={name}><div className="mock-report-row"><strong>{name}</strong><span>{score}</span></div>
          <div className="mock-progress" aria-hidden="true"><span style={{ width: percent + '%' }}/></div>
          <div className="mock-report-breakdown"><span>{breakdown}</span></div></div>)}
      <p>Review your answers to identify areas to practise next. Practice scores are estimates, not official IELTS results.</p>
    </div></Reveal>
  </div></section>;
}
export default function ComputerBasedMockPage() {
  const viewed = useRef(false);
  useEffect(() => {
    // Helmet owns the same schema after the client app starts.
    document.querySelector('script[data-mock-static-schema]')?.remove();
    if (!viewed.current) { track('mock_landing_view'); viewed.current = true; }
  }, []);
  const schema = mockSchema();
  return <div className="jca-home mock-page" onClickCapture={event => {
    const link = (event.target as Element).closest<HTMLAnchorElement>('a[href]');
    if (!link) return;
    const path = new URL(link.href, window.location.href).pathname;
    const location = link.closest('header') ? 'navbar' : link.closest('footer') ? 'footer' : '';
    if (!location) return;
    if (path === '/demo-exam') track('mock_demo_cta_click', { cta_location: location });
    if (path === '/register') track('mock_signup_click', { cta_location: location });
    if (path === '/pricing') track('mock_pricing_click', { cta_location: location });
  }}>
    <Helmet><title>{mockSeo.title}</title><meta name="description" content={mockSeo.description}/>
      <meta name="robots" content="index, follow"/><link rel="canonical" href={mockSeo.canonical}/>
      <meta property="og:title" content={mockSeo.title}/><meta property="og:description" content={mockSeo.description}/>
      <meta property="og:url" content={mockSeo.canonical}/><meta property="og:image" content="https://jawaafielts.com/images/jawaaf-social.jpg"/>
      <meta property="og:type" content="website"/><meta property="og:site_name" content="Jawaaf IELTS"/>
      <meta name="twitter:card" content="summary_large_image"/><meta name="twitter:title" content={mockSeo.title}/>
      <meta name="twitter:description" content={mockSeo.description}/><meta name="twitter:image" content="https://jawaafielts.com/images/jawaaf-social.jpg"/><script type="application/ld+json">{JSON.stringify(schema)}</script>
    </Helmet>
    <HomepageNavigation showDemo/>
    <main>
      <section className="mock-hero"><div className="mock-wrap mock-hero-grid">
        <div><p className="mock-kicker jca-enter mock-hero-kicker">COMPUTER-BASED IELTS PRACTICE IN NEPAL</p>
          <h1><TextReveal className="jca-title-first">Free <span className="mock-nowrap">Computer-Based</span></TextReveal> {' '}<TextReveal className="jca-title-second mock-hero-accent">IELTS Mock Test Demo</TextReveal></h1>
          <p className="mock-hero-description jca-enter">Get familiar with computer-based IELTS before test day. Practise timed questions, explore exam-style tools and experience the test interface from anywhere in Nepal.</p>
          <div className="mock-actions jca-enter mock-hero-actions" id="mock-hero-cta"><DemoLink location="hero"/><a className="mock-secondary" href="#exam-interface" onClick={() => track('mock_interface_explore', { cta_location: 'hero' })}>Explore Exam Interface ↓</a></div>
          <p className="mock-trust jca-enter mock-hero-trust">No login to start · Begins with Listening · Desktop or laptop recommended</p>
        </div><div className="mock-hero-preview"><ExamPreview hero/></div>
      </div></section>
      <section className="mock-section mock-tint"><div className="mock-wrap">
        <Reveal className="jca-kicker-reveal"><p className="mock-kicker">PRACTISE YOUR WAY</p></Reveal><Reveal className="jca-mask" delay={80}><h2>Choose Your IELTS Mock Test</h2></Reveal>
        <Reveal delay={160}><p className="mock-lead">Explore full mock tests or focus on an individual skill. Full tests require eligible student access.</p></Reveal>
        <Reveal delay={200}><div className="mock-full"><div><h3>Full-Length IELTS Mock Test</h3><p>Practise Listening, Reading and Writing in a timed session.</p></div>
          <Link className="mock-primary" to="/tests?mode=mock">Explore Full Mock Tests <ArrowRight size={18}/></Link></div></Reveal>
        <div className="mock-module-list">{modules.map(([name, info, desc, href], i) =>
          <Reveal key={name} delay={Math.min(i, 4) * 80}><div className="mock-module"><span>0{i+1}</span><div><h3>IELTS {name} Practice</h3><p>{desc}</p><small>{info}</small></div>
          <Link to={href} onClick={() => { track('mock_module_click', { module_name: String(name) }); }} aria-label={'Explore ' + name}>Explore {name} Practice <ArrowRight size={16}/></Link></div></Reveal>)}</div>
      </div></section>
      <div id="exam-interface"><FeatureShowcase/></div>
      <ResultPreview/>
      <section className="mock-section"><div className="mock-wrap mock-split">
        <div><Reveal className="jca-kicker-reveal"><p className="mock-kicker">PRACTISE IN PERSON</p></Reveal><Reveal className="jca-mask" delay={80}><h2>Looking for an IELTS Mock Test in Kathmandu?</h2></Reveal>
          <Reveal delay={160}><p className="mock-lead">Practise computer-based IELTS at Jawaaf Consulting Academy, the academy behind Jawaaf IELTS, in New Plaza, Putalisadak, Kathmandu. Eligible Premium students can attend scheduled physical training with computer lab access and instructor guidance.</p></Reveal>
          <Reveal delay={240}><div className="mock-actions"><Link className="mock-primary" to="/ielts-classes-in-putalisadak">Explore Our Computer Lab <ArrowRight size={18}/></Link>
            <a className="mock-secondary" href={officeDirections} target="_blank" rel="noopener noreferrer" onClick={() => track('mock_lab_directions_click')}>Get Directions <ArrowUpRight size={16}/></a></div></Reveal>
        </div><div className="mock-location-card">
          <Reveal className="mock-location-info" delay={100}><address className="mock-location">
            <MapPin size={28} aria-hidden="true"/><strong>Jawaaf Consulting Academy</strong>
            <span>New Plaza, Putalisadak<br/>Kathmandu, Nepal</span>
            <a href="tel:+97714547115">01-4547115</a><a href="mailto:myjawaafofficial@gmail.com">myjawaafofficial@gmail.com</a>
            <small>Physical lab access depends on the selected plan.</small>
          </address></Reveal>
          <Reveal className="mock-map-reveal" delay={180}>
            <iframe title="Google Maps location of Jawaaf Consulting Academy" src={officeEmbed}
              loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen/>
          </Reveal>
        </div>
      </div></section>
      <section className="mock-section mock-tint"><div className="mock-wrap"><Reveal className="jca-kicker-reveal"><p className="mock-kicker">THE PROCESS</p></Reveal><Reveal className="jca-mask" delay={80}><h2>What Is a Computer-Based IELTS Mock Test?</h2></Reveal><Reveal delay={160}><p className="mock-lead">A timed practice exam helps you read, type and navigate questions on screen before test day.</p></Reveal>
        <Reveal delay={200}><h3>How to Take a Free IELTS Mock Test Demo</h3></Reveal>
        <ol className="mock-steps">{[['Open the demo','Start the public demo without logging in.'],['Explore the interface','Read instructions and navigate between questions.'],['Complete the attempt','Work within the time limits shown.'],['Review your next steps','View the result preview or create an account for available details.']].map(([t,d], i) => <li key={t}><Reveal delay={i * 80}><strong>{t}</strong><p>{d}</p></Reveal></li>)}</ol>
      </div></section>
      <MockFaq/>
      <section id="mock-final" className="mock-final"><div className="mock-wrap mock-final-layout">
        <div className="mock-final-copy">
          <Reveal className="jca-kicker-reveal"><p className="mock-kicker">READY TO GET STARTED?</p></Reveal>
          <Reveal className="mock-final-heading" delay={80}><h2><span>Your IELTS Journey</span>{' '}<span>Starts Here.</span></h2></Reveal>
          <Reveal delay={160}><p>Get familiar with the computer-based IELTS experience, practise under timed conditions and build your confidence before exam day.</p></Reveal>
          <Reveal delay={240}><div className="mock-actions">
            <DemoLink location="final"/>
            <Link className="mock-secondary" to="/pricing" onClick={() => track('mock_pricing_click')}>Explore Preparation Plans <ArrowRight size={18}/></Link>
          </div></Reveal>
        </div>
        <Reveal className="mock-final-mascot" delay={260}>
          <img id="mock-final-hooty" src="/images/study_plan/hooty-04-ready.png" width="1254" height="1254" alt="Hooty giving a thumbs-up" loading="lazy" decoding="async"/>
        </Reveal>
      </div></section>
    </main>
    <HomepageFooter/><MobileCTA/>
  </div>;
}
