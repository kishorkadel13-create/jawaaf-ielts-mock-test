import { seoGuidesData } from '../src/data/seoGuidesData.js';

export const productionOrigin = 'https://jawaafielts.com';

// Public marketing pages only. The mock landing has its own component.
const coreRoutes = [
  ['/', 'LandingPage.tsx'],
  ['/pricing', 'PricingPage.jsx'],
  ['/features', 'FeaturesPage.jsx'],
  ['/computer-based-ielts-mock-test', 'ComputerBasedMockPage.tsx'],
  ['/about-us', 'AboutPage.tsx'],
  ['/contact', 'ContactPage.tsx'],
];

// Explicitly reviewed public guide routes. New content is included only after review.
const guideSlugs = [
  'ielts-classes-in-kathmandu',
  'best-online-ielts-classes-nepal',
  'ielts-visa-preparation-nepal',
  'ielts-recorded-video-courses',
  'real-ielts-mock-exam-practice-platform',
  'ielts-practice-tests-and-questions',
  'online-ielts-speaking-booking',
  'how-to-prepare-for-ielts-in-nepal',
  'computer-based-ielts-vs-paper-based-ielts',
  'ielts-reading-practice-test',
  'ielts-listening-practice-test',
  'ielts-writing-practice-evaluation',
  'ielts-speaking-practice-mock-test',
  'recently-asked-ielts-exam-questions',
  'unlimited-ielts-mock-test-and-practice',
  'individual-ielts-speaking-writing-feedback',
  'ielts-classes-in-putalisadak',
  'pre-ielts-basic-english-nepal',
  'ielts-band-7-plus-nepal',
  'ielts-latest-video-classes-nepal',
  'physical-online-ielts-classes-nepal',
];

export const publicSeoRoutes = [
  ...coreRoutes.map(([path, component]) => ({ path, component })),
  ...guideSlugs.map(slug => {
    if (!seoGuidesData[slug]) throw new Error('Missing public guide: ' + slug);
    return { path: '/' + slug, component: 'SeoGuidePage.tsx', props: { slug } };
  }),
];

export const canonicalUrl = path => productionOrigin + path;

const escapeXml = value => value.replace(/&/g, '&amp;').replace(/</g, '&lt;')
  .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

export function generateSitemap() {
  const urls = [...publicSeoRoutes.map(route => route.path), '/demo-exam'];
  if (new Set(urls).size !== urls.length) throw new Error('Duplicate sitemap URL');
  return '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.map(url => `  <url><loc>${escapeXml(canonicalUrl(url))}</loc></url>\n`).join('') +
    '</urlset>\n';
}
