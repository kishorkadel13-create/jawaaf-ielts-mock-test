import { siteOrigin } from './businessSeo.js';

const preview = (file, title, description, headline, lines = [], photo) => ({
  file: '/images/social/' + file + '.jpg', title, description, headline, lines, photo,
});

export const socialPreviews = {
  '/': preview('jawaaf-ielts-home', 'Jawaaf IELTS | Practice Like It’s The Real IELTS',
    'Prepare for IELTS with computer-based mock tests, recorded courses, unlimited practice and personalised instructor feedback. Learn online or in Kathmandu.',
    'Practice Like It’s The Real IELTS.', ['Online and physical IELTS preparation'], '/image/pricing/hero-classroom.jpg'),
  '/computer-based-ielts-mock-test': preview('ielts-mock-test', 'Free Computer-Based IELTS Mock Test in Nepal',
    'Explore an exam-style IELTS interface with timed questions, highlighting and notes. Start your free demo without creating an account.',
    'Free IELTS Mock Test', ['Experience the exam interface', 'No login required to start'], '/images/why-jawaaf/ielts-exam-interface.png'),
  '/pricing': preview('ielts-course-fees', 'IELTS Course Fees in Nepal | Starting at NPR {online}',
    'Compare Online Pro at NPR {online} and Premium Mentorship at NPR {premium} with 90 days of preparation and unlimited mock tests.',
    'IELTS Course Fees in Nepal', ['90 days of preparation']),
  '/features': preview('ielts-platform-features', 'Discover the Jawaaf IELTS Learning Platform',
    'Explore recorded lessons, computer-based IELTS practice, unlimited mock tests and personalised feedback in one learning platform.',
    'IELTS Learning Platform', ['Recorded lessons · Mock tests · Feedback'], '/images/why-jawaaf/ielts-recorded-courses.png'),
  '/ielts-classes-in-kathmandu': preview('ielts-classes-kathmandu', 'IELTS Classes in Kathmandu | Two Free Trial Classes',
    'Join Jawaaf in Putalisadak, Kathmandu for physical IELTS classes, dedicated computer lab practice and one-to-one instructor support.',
    'IELTS Classes in Kathmandu', ['Putalisadak · Two free trial classes'], '/image/pricing/hero-classroom.jpg'),
  '/best-online-ielts-classes-nepal': preview('online-ielts-classes', 'Online IELTS Classes in Nepal | Learn From Anywhere',
    'Prepare at your own pace with recorded IELTS lessons, computer-based mock tests, practice materials and personalised feedback.',
    'Online IELTS Classes', ['Learn from anywhere'], '/images/why-jawaaf/ielts-recorded-courses.png'),
  ...Object.fromEntries([
    ['reading-practice-test', 'Reading'], ['listening-practice-test', 'Listening'],
    ['writing-practice-evaluation', 'Writing'], ['speaking-practice-mock-test', 'Speaking'],
  ].map(([slug, skill]) => ['/ielts-' + slug, preview('ielts-' + skill.toLowerCase() + '-practice',
    'IELTS ' + skill + ' Practice | Jawaaf IELTS',
    'Explore IELTS ' + skill + ' practice and preparation resources at Jawaaf IELTS.',
    'IELTS ' + skill + ' Practice', ['Computer-based preparation'])])),
};

export const brandPreview = preview('jawaaf-ielts-brand', 'Jawaaf IELTS',
  'IELTS preparation and practice from Jawaaf IELTS in Nepal.', 'Jawaaf IELTS', ['IELTS preparation in Nepal']);

export function resolveSocialPreview(path, fallbackTitle, fallbackDescription, prices) {
  const entry = socialPreviews[path] || { ...brandPreview, title: fallbackTitle, description: fallbackDescription };
  const fill = text => text.replace(/\{(online|premium)\}/g, (_, key) => prices[key].toLocaleString('en-US'));
  return { ...entry, title: fill(entry.title), description: fill(entry.description),
    headline: fill(entry.headline), lines: entry.lines.map(fill),
    imageUrl: siteOrigin + entry.file, url: siteOrigin + path };
}
