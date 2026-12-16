import { faqs, mockSeo } from './content.js';

export function mockSchema() {
  const home = 'https://jawaafielts.com/';
  return {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebPage', '@id': mockSeo.canonical + '#page', url: mockSeo.canonical,
        name: mockSeo.title, description: mockSeo.description, publisher: { '@id': home + '#organization' } },
      { '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: home },
        { '@type': 'ListItem', position: 2, name: 'Computer-Based IELTS Mock Test', item: mockSeo.canonical },
      ] },
      { '@type': 'FAQPage', mainEntity: faqs.map(([q, a]) => ({
        '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a },
      })) },
    ],
  };
}
