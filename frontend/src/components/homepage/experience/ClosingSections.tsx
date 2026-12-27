import { Link } from 'react-router-dom';
import { ArrowUp, Mail, MapPin, Phone } from 'lucide-react';
import JawaafLogo from '../../JawaafLogo';

export { FinalConversion } from './FinalConversion';

const footerGroups = [
  { title: 'Company', links: [['Home', '/'], ['About Us', '/about-us'], ['Contact', '/contact']] },
  { title: 'Platform', links: [['Features', '/features'], ['Computer-Based IELTS Mock Test', '/computer-based-ielts-mock-test'], ['Free Demo Mock Test', '/demo-exam'], ['IELTS Course Fees', '/pricing'], ['Online IELTS Classes', '/best-online-ielts-classes-nepal'], ['Recorded Video Courses', '/ielts-recorded-video-courses']] },
  { title: 'IELTS Preparation', links: [['Listening', '/ielts-listening-practice-test'], ['Reading', '/ielts-reading-practice-test'], ['Writing', '/ielts-writing-practice-evaluation'], ['Speaking', '/ielts-speaking-practice-mock-test'], ['IELTS Classes in Kathmandu', '/ielts-classes-in-kathmandu']] },
  { title: 'Student Access', links: [['Create Account', '/register'], ['Student Login', '/login']] },
];

export function HomepageFooter() {
  return <footer className="jca-footer">
    <div className="jca-container">
      <div className="jca-footer-grid">
        <div className="jca-footer-brand">
          <Link to="/" aria-label="Jawaaf IELTS home"><JawaafLogo isWhite trimWhitespace className="jca-footer-logo"/></Link>
          <p>Jawaaf Consulting Academy Pvt. Ltd.</p>
          <address><span><MapPin size={16}/> New Plaza, Putalisadak, Kathmandu, Nepal</span>
            <a href="tel:+97714547115"><Phone size={16}/> 01-4547115</a>
            <a href="mailto:myjawaafofficial@gmail.com"><Mail size={16}/> myjawaafofficial@gmail.com</a>
          </address>
          <div className="jca-socials">
            <a href="https://www.facebook.com/myjawaaf" aria-label="Jawaaf on Facebook"><svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M14 21v-8h3l.5-3H14V8c0-1 .3-2 2-2h2V3.2A22 22 0 0 0 15 3c-3 0-5 1.8-5 5v2H7v3h3v8z"/></svg></a>
            <a href="https://www.youtube.com/@JAWAAF" aria-label="Jawaaf on YouTube"><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21 8a3 3 0 0 0-2-2c-2-.5-12-.5-14 0a3 3 0 0 0-2 2 27 27 0 0 0 0 8 3 3 0 0 0 2 2c2 .5 12 .5 14 0a3 3 0 0 0 2-2 27 27 0 0 0 0-8Zm-11 7V9l6 3z"/></svg></a>
            <a href="https://www.tiktok.com/@jawaaf.edu" aria-label="Jawaaf on TikTok"><span aria-hidden="true">♪</span></a>
          </div>
        </div>
        <nav className="jca-footer-nav" aria-label="Footer navigation">
          {footerGroups.map(group => <div key={group.title}><h2>{group.title}</h2><ul>
            {group.links.map(([label, to]) => <li key={to}><Link to={to}>{label}</Link></li>)}
          </ul></div>)}
        </nav>
      </div>
      <div className="jca-footer-bottom"><p>© {new Date().getFullYear()} Jawaaf Consulting Academy Pvt. Ltd.</p>
        <a href="#top" onClick={event => { event.preventDefault(); window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }); document.getElementById('homepage-top')?.focus({ preventScroll: true }); }}>
          Back to top <ArrowUp size={17}/>
        </a>
      </div>
    </div>
  </footer>;
}
