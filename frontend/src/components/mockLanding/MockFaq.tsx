import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Reveal } from '../homepage/ScrollReveal';
import { orderedFaqEntries } from './faqData';
import { track } from './analytics';

const emphasis = /(one-to-one Speaking practice|full-time IELTS instructors|unlimited online mock tests|unlimited individual practice tests|dedicated computer|guidance until examination day|further guidance|detailed individual Writing evaluation)/gi;

function EmphasisedText({ text }: { text: string }) {
  return <>{text.split(emphasis).map((part, index) =>
    index % 2 ? <strong key={index}>{part}</strong> : part)}</>;
}

export function MockFaq() {
  return <section className="mock-section">
    <div className="mock-wrap mock-faq">
      <Reveal className="jca-kicker-reveal"><p className="mock-kicker">COMMON QUESTIONS</p></Reveal>
      <Reveal className="jca-mask" delay={80}><h2>Frequently Asked Questions</h2></Reveal>
      <Reveal delay={160}>
      <div className="mock-faq-items">
        {orderedFaqEntries.map(entry => <details key={entry.id} id={entry.id}
          onToggle={event => { if (event.currentTarget.open) track('mock_faq_open', { interaction_type: entry.id }); }}>
          <summary>{entry.question}</summary>
          <div className="mock-faq-answer">
            {entry.blocks.map((block, index) => block.type === 'list' && 'items' in block
              ? <ul key={index}>{block.items?.map(item => <li key={item}><EmphasisedText text={item}/></li>)}</ul>
              : <p key={index}><EmphasisedText text={block.text || ''}/></p>)}
            {entry.relatedLinks.map(([label, href]) => href.startsWith('https://')
              ? <a key={href} className="mock-faq-link" href={href}>{label} <ArrowRight size={15} aria-hidden="true"/></a>
              : <Link key={href} className="mock-faq-link" to={href}>{label} <ArrowRight size={15} aria-hidden="true"/></Link>)}
          </div>
        </details>)}
      </div>
      </Reveal>
    </div>
  </section>;
}
