import { Helmet } from 'react-helmet-async';
import HomepageNavigation from '../components/homepage/HomepageNavigation';
import CinematicHero from '../components/homepage/CinematicHero';
import '../components/homepage/homepage.css';
import '../components/homepage/experience/experience.css';
import { StudyPlanner } from '../components/homepage/experience/StudyPlanner';
import { AnswerComparison } from '../components/homepage/experience/AnswerComparison';
import { FinalConversion, HomepageFooter } from '../components/homepage/experience/ClosingSections';
import { PracticeBySkill, WhyJawaaf } from '../components/homepage/HomepageSections';

export default function LandingPage() {
  return (
    <>
      <Helmet>
        <title>Free Computer-Based IELTS Mock Test in Nepal | Jawaaf IELTS</title>
        <meta
          name="description"
          content="Take a free computer-based IELTS mock test in Nepal. Explore practice for all four skills, recorded lessons and instructor feedback at Jawaaf IELTS."
        />
        <link rel="canonical" href="https://jawaafielts.com/" />
        <meta property="og:title" content="Free Computer-Based IELTS Mock Test in Nepal | Jawaaf IELTS" />
        <meta
          property="og:description"
          content="Experience the real computer-based IELTS CBT interface with timed mock tests, instant band scoring, writing feedback, and 1-on-1 speaking practice."
        />
        <meta property="og:url" content="https://jawaafielts.com/" />
        <meta property="og:image" content="https://jawaafielts.com/images/jawaaf-social.jpg" />
      </Helmet>
      <div className="jca-home" id="homepage-top" tabIndex={-1}>
      <HomepageNavigation />
      <main>
      <CinematicHero />

      <PracticeBySkill />
      <WhyJawaaf />
      <StudyPlanner />
      <AnswerComparison />
      <FinalConversion />

      </main>
      <HomepageFooter />
      </div>
    </>
  );
}
