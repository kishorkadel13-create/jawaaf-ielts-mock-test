import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUp, ArrowRight } from 'lucide-react';
import { Reveal } from '../homepage/ScrollReveal';
import { bookingWhatsAppUrl, pricingFaqs } from './pricingData';
import { track } from './pricingAnalytics';
import { ContextText, publicRoutes } from '../PublicContextLinks';
import './pricingFaqSection.css';

const initialCount = 7;

function AnswerText({ text }) {
  return text.split(/(NPR [\d,]+|90 days|90-day)/g).map((part, index) =>
    /^(NPR [\d,]+|90 days|90-day)$/.test(part) ? <strong key={index}>{part}</strong> : part);
}

function FaqRow({ entry: [question, answer], index }) {
  return <details className="pricing-faq-row" open={index === 0 ? true : undefined}
    onToggle={event => {
      if (event.currentTarget.open) track('pricing_faq_open', { interaction_type: question });
    }}>
    <summary><span className="pricing-faq-triangle" aria-hidden="true"/><span>{question}</span></summary>
    <div className="pricing-faq-answer">
      <p>{index === 5 ? <ContextText links={[{ text: 'free computer-based IELTS mock test', to: publicRoutes.mock }]}>{answer}</ContextText> :
        index === 2 ? <ContextText links={[{ text: 'prepare from home', to: publicRoutes.online }]}>{answer}</ContextText> :
        index === 0 ? <ContextText links={[{ text: 'Putalisadak academy in Kathmandu', to: publicRoutes.kathmandu }]}>{answer}</ContextText> : <AnswerText text={answer}/>}</p>
      {index === 5 && <Link className="pricing-faq-link" to="/demo-exam">
        Try a Free Mock Test <ArrowRight size={16} aria-hidden="true"/>
      </Link>}
      {index === 6 && <a className="pricing-faq-link" href={bookingWhatsAppUrl} target="_blank" rel="noopener noreferrer">
        Book IELTS with Jawaaf <ArrowRight size={16} aria-hidden="true"/>
      </a>}
    </div>
  </details>;
}

export default function PricingFaqSection() {
  const [showAll, setShowAll] = useState(false);
  const hasMore = pricingFaqs.length > initialCount;
  return <section className="pricing-faq-section" id="pricing-faq" aria-labelledby="pricing-faq-heading">
    <div className="pricing-faq-landscape" aria-hidden="true"/>
    <div className="ps-container pricing-faq-container">
      <div className="pricing-faq-content">
        <Reveal className="pricing-faq-intro">
          <p className="pricing-faq-label">Pricing FAQ</p>
          <h2 id="pricing-faq-heading">Frequently Asked Questions</h2>
        </Reveal>
        <Reveal className="pricing-faq-list" delay={80}>
          <div className="pricing-faq-rows">
            {pricingFaqs.slice(0, initialCount).map((entry, index) =>
              <FaqRow key={entry[0]} entry={entry} index={index}/>)}
            {hasMore && <>
              <button type="button" className="pricing-faq-toggle" aria-expanded={showAll}
                aria-controls="pricing-faq-extra" onClick={() => setShowAll(value => !value)}>
                {showAll ? 'Show fewer FAQs' : 'View all FAQs'}
                {showAll ? <ArrowUp size={17} aria-hidden="true"/> : <ArrowDown size={17} aria-hidden="true"/>}
              </button>
              <div id="pricing-faq-extra" className={'pricing-faq-extra' + (showAll ? ' is-open' : '')}
                inert={!showAll} aria-hidden={!showAll}>
                <div className="pricing-faq-extra-inner">
                  {pricingFaqs.slice(initialCount).map((entry, index) =>
                    <FaqRow key={entry[0]} entry={entry} index={index + initialCount}/>)}
                </div>
              </div>
            </>}
          </div>
        </Reveal>
      </div>
    </div>
  </section>;
}
