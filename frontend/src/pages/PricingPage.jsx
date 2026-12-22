import { useEffect } from 'react';
import { Helmet } from 'react-helmet-async';
import HomepageNavigation from '../components/homepage/HomepageNavigation';
import '../components/homepage/homepage.css';
import '../components/homepage/homepage-sections.css';
import '../components/homepage/experience/experience.css';
import { track } from '../components/pricing/pricingAnalytics';
import { pricingSeo, pricingSchema } from '../components/pricing/pricingData';
import PricingFaqSection from '../components/pricing/PricingFaqSection';
import { HomepageFooter } from '../components/homepage/experience/ClosingSections';
import PricingShowcase from '../components/pricing/PricingShowcase';
import GeneralTrainingSection from '../components/pricing/GeneralTrainingSection';
import JawaafCommitmentSection from '../components/pricing/JawaafCommitmentSection';
import IELTSExamFeeSection from '../components/pricing/IELTSExamFeeSection';

export default function PricingPage() {
  useEffect(() => { track('pricing_page_view'); }, []);
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const launcher = document.querySelector('.hooty-launcher');
      if (!launcher) return;
      const areas = [launcher, launcher.querySelector('.hooty-speech-bubble')]
        .filter(Boolean).map(element => element.getBoundingClientRect());
      const controls = document.querySelectorAll('.pricing-page a, .pricing-page button, .pricing-page summary');
      const overlaps = Array.from(controls).some(control => {
        const rect = control.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < window.innerHeight &&
          areas.some(area => rect.left < area.right && rect.right > area.left &&
            rect.top < area.bottom && rect.bottom > area.top);
      });
      launcher.toggleAttribute('data-pricing-overlap', overlaps);
    };
    const schedule = () => { if (!frame) frame = window.requestAnimationFrame(update); };
    const observer = new MutationObserver(records => {
      if (records.some(record => Array.from(record.addedNodes).some(node =>
        node instanceof Element && (node.matches('.hooty-launcher') || node.querySelector('.hooty-launcher'))))) schedule();
    });
    observer.observe(document.body, { childList: true, subtree: true });
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    schedule();
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (frame) window.cancelAnimationFrame(frame);
      document.querySelector('.hooty-launcher')?.removeAttribute('data-pricing-overlap');
    };
  }, []);
  return <div className="jca-home pricing-page" id="homepage-top" tabIndex={-1}>
    <Helmet>
      <title>{pricingSeo.title}</title>
      <meta name="description" content={pricingSeo.description}/>
      <meta name="robots" content="index, follow"/>
      <link rel="canonical" href={pricingSeo.canonical}/>
      <meta property="og:title" content={pricingSeo.title}/>
      <meta property="og:description" content={pricingSeo.description}/>
      <meta property="og:url" content={pricingSeo.canonical}/>
      <meta property="og:image" content="https://jawaafielts.com/images/jawaaf-social.jpg"/>
      <meta name="twitter:card" content="summary_large_image"/>
      <meta name="twitter:title" content={pricingSeo.title}/>
      <meta name="twitter:description" content={pricingSeo.description}/>
      <script type="application/ld+json">{JSON.stringify(pricingSchema())}</script>
    </Helmet>
    <HomepageNavigation/>
    <main>
      <PricingShowcase/>
      <GeneralTrainingSection/>
      <JawaafCommitmentSection/>
      <IELTSExamFeeSection/>
      <PricingFaqSection/>
    </main>
    <HomepageFooter/>
  </div>;
}
