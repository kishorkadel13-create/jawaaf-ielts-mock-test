import { Link } from 'react-router-dom';
import { ArrowRight, Check, Plus } from 'lucide-react';
import { Reveal } from '../homepage/ScrollReveal';
import { pricingFaqs } from './pricingData';
import { track } from './pricingAnalytics';
import './pricing.css';

function FeatureGroup({ group: [title, features] }) {
  return <div className="price-feature-group">
    <h3>{title}</h3>
    <ul>{features.map(feature => <li key={feature}><Check size={16} aria-hidden="true"/><span>{feature}</span></li>)}</ul>
  </div>;
}

export function PlanCard({ plan, index }) {
  const paid = Boolean(plan.days);
  return <Reveal className="price-card-reveal" delay={index * 80}>
    <article className={'price-card price-card-' + plan.key} id={plan.key}>
      <div className="price-card-heading">
        <h2>{plan.name}</h2>
        <p className="price-formal">{plan.formal}</p>
      </div>
      <p className="price-card-desc">{plan.description}</p>
      <div className="price-card-action">
        <div className="price-amount"><span>NPR</span><strong>{plan.price.toLocaleString('en-US')}</strong></div>
        <p className="price-validity">{paid ? '90 Days Full Access' : 'Free demo access'}</p>
        <Link className="price-button" to={plan.href} onClick={() => track('pricing_' + plan.key + '_click', { package_name: plan.name, value: plan.price, currency: 'NPR', cta_location: 'plans' })}>
          {plan.action}<ArrowRight size={17} aria-hidden="true"/>
        </Link>
      </div>
      <div className="price-features">
        {plan.key === 'premium' && <p className="price-inherited">Everything in Online Pro, plus</p>}
        <FeatureGroup group={plan.groups[0]}/>
        {plan.groups.length > 1 && <details className="price-more">
          <summary><span>View all features</span><Plus size={18} aria-hidden="true"/></summary>
          <div>{plan.groups.slice(1).map(group => <FeatureGroup key={group[0]} group={group}/>)}</div>
        </details>}
      </div>
    </article>
  </Reveal>;
}

export function Faq() {
  return <section className="price-faq-section" id="pricing-faq" aria-labelledby="pricing-faq-heading">
    <div className="price-inner">
      <Reveal className="jca-mask">
        <p className="price-faq-eyebrow">Pricing FAQ</p>
        <h2 id="pricing-faq-heading">Frequently asked questions</h2>
      </Reveal>
      <div className="price-faq">{pricingFaqs.map(([q, a]) => <details key={q} onToggle={e => {
        if (e.currentTarget.open) track('pricing_faq_open', { interaction_type: q });
      }}>
        <summary>{q}<Plus size={20} aria-hidden="true"/></summary>
        <div><p>{a}</p></div>
      </details>)}</div>
    </div>
  </section>;
}
