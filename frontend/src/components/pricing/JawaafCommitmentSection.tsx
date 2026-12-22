import { ArrowUpRight } from 'lucide-react';
import { Reveal } from '../homepage/ScrollReveal';
import './jawaafCommitmentSection.css';

const instructorNumber = '9779861047646';
const instructorMessage = 'Hello Sir, I am interested in IELTS preparation at Jawaaf. I would like to know more about your courses, personal guidance and which package would be suitable for me.';
const instructorUrl = `https://wa.me/${instructorNumber}?text=${encodeURIComponent(instructorMessage)}`;

const milestones = [
  { title: 'Start with a plan', description: 'Identify your weak areas and decide what to practise first.' },
  { title: 'Get regular feedback', description: 'Review your writing and speaking with your instructor as you practise.' },
  { title: 'Preparing again?', description: 'Get help reviewing your previous attempt and planning your next steps.' },
];

export default function JawaafCommitmentSection() {
  return <section className="jc-commitment" id="our-commitment" aria-labelledby="commitment-title">
    <Reveal className="jc-banner-reveal">
      <div className="jc-banner">
        <div className="jc-banner-copy ps-container">
          <div className="jc-copy-inner">
            <p className="jc-eyebrow">Our commitment to you</p>
            <h2 id="commitment-title"><span><span>From your first class</span></span>{' '}<span><span>to your exam day.</span></span></h2>
            <p className="jc-description">Work with a dedicated instructor online or at our Putalisadak academy.</p>
            <a className="jc-instructor-link" href={instructorUrl} target="_blank" rel="noopener noreferrer"
              aria-label="Talk to an IELTS instructor on WhatsApp">Talk to an instructor <ArrowUpRight size={19} aria-hidden="true"/></a>
          </div>
        </div>
        <div className="jc-photo">
          <img src="/image/pricing/jawaaf-journey.png" width="2172" height="724" loading="lazy" decoding="async"
            alt="Jawaaf IELTS instructor discussing IELTS preparation with a student at Putalisadak, Kathmandu."/>
        </div>
      </div>
    </Reveal>
    <div className="jc-timeline-area">
      <div className="ps-container">
        <Reveal className="jc-timeline-reveal">
          <ol className="jc-timeline" aria-label="Your IELTS preparation journey">
            {milestones.map((milestone, index) => <li key={milestone.title} style={{ '--step': index } as React.CSSProperties}>
              <span className="jc-dot" aria-hidden="true"/>
              <div className="jc-milestone-copy"><h3>{milestone.title}</h3><p>{milestone.description}</p></div>
            </li>)}
          </ol>
        </Reveal>
      </div>
    </div>
  </section>;
}
