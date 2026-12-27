import SocialMetadata from '../components/SocialMetadata';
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
  return <div className="jca-home pricing-page" id="homepage-top" tabIndex={-1}>
    <Helmet>
      <title>{pricingSeo.title}</title>
      <meta name="description" content={pricingSeo.description}/>
      <meta name="robots" content="index, follow"/>
      <link rel="canonical" href={pricingSeo.canonical}/>
      <script type="application/ld+json">{JSON.stringify(pricingSchema())}</script>
    </Helmet>
      <SocialMetadata path={'/pricing'} title={pricingSeo.title} description={pricingSeo.description} />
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
