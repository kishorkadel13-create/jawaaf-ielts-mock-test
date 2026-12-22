import { generalTrainingPackage } from './pricingData.js';
import { ArrowUpRight, BookOpen, CalendarCheck, ClipboardCheck, FilePenLine, GraduationCap, MessagesSquare } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Reveal } from '../homepage/ScrollReveal';
import './generalTrainingSection.css';
import { ContextText, publicRoutes } from '../PublicContextLinks';

const features = [
  { icon: GraduationCap, title: 'Unlimited classes', description: 'Attend as many in-person General IELTS classes as you need.' },
  { icon: ClipboardCheck, title: 'Unlimited mock & practice tests', description: 'Practise individual skills and take full-length computer-based IELTS mock tests without limits.' },
  { icon: BookOpen, title: 'General Reading & Writing', description: 'Work on everyday texts, letters and essays for General Training.' },
  { icon: MessagesSquare, title: 'One-to-one speaking practice', description: 'Practise speaking with an instructor and get feedback on your fluency.' },
  { icon: FilePenLine, title: 'Personal writing feedback', description: 'Get detailed corrections on your letters and essays from your instructor.' },
  { icon: CalendarCheck, title: 'Guidance until exam day', description: 'Get ongoing support right up to the day of your IELTS exam.' },
];

export default function GeneralTrainingSection() {
  return <section className="gt-section" id="general-ielts" aria-labelledby="general-ielts-title">
    <div className="ps-container">
      <div className="gt-intro">
        <div className="gt-copy">
          <Reveal className="gt-eyebrow-reveal"><p className="gt-eyebrow">General Training</p></Reveal>
          <Reveal className="gt-heading-reveal" delay={80}>
            <h2 id="general-ielts-title"><span><span>Taking IELTS</span></span><span><span>General Training?</span></span></h2>
          </Reveal>
          <Reveal delay={160}><p className="gt-description">Join our dedicated in-person General IELTS classes in Putalisadak, Kathmandu.</p></Reveal>
        </div>
        <Reveal className="gt-ticket-reveal" delay={120}>
          <div className="gt-ticket">
            <img src="/image/pricing/general-ielts-ticket.png" alt="" aria-hidden="true" width="2041" height="771" loading="lazy" decoding="async"/>
            <div className="gt-ticket-content">
              <p className="gt-ticket-label">General Training <span aria-hidden="true">/</span> Course Fee</p>
              <p className="gt-price">NPR {generalTrainingPackage.price.toLocaleString('en-US')}</p>
              <Link className="gt-enquire" to="/contact">Enquire about classes <ArrowUpRight size={17} aria-hidden="true"/></Link>
            </div>
          </div>
        </Reveal>
      </div>
      <div className="gt-grid">
        {features.map(({ icon: Icon, title, description }, index) => <Reveal key={title} className="gt-feature" delay={index * 75}>
          <article>
            <Icon className="gt-icon" strokeWidth={1.6} aria-hidden="true"/>
            <h3>{title}</h3>
            <p>{index === 1 ? <ContextText links={[{ text: 'computer-based IELTS mock tests', to: publicRoutes.mock }]}>{description}</ContextText> : description}</p>
          </article>
        </Reveal>)}
      </div>
    </div>
  </section>;
}
