import SocialMetadata from '../components/SocialMetadata';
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
        <title>IELTS Preparation in Nepal | Online & Physical Classes – Jawaaf</title>
        <meta
          name="description"
          content="Prepare for IELTS in Nepal with recorded courses, computer-based mock tests, personal feedback and physical classes in Putalisadak, Kathmandu."
        />
        <link rel="canonical" href="https://jawaafielts.com/" />
        </Helmet>
      <SocialMetadata path={'/'} title={'IELTS Preparation in Nepal | Online & Physical Classes – Jawaaf'} description={'Prepare for IELTS in Nepal with recorded courses, computer-based mock tests, personal feedback and physical classes in Putalisadak, Kathmandu.'} />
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
