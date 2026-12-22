import { breadcrumb, organizationId } from '../../data/businessSeo.js';
import { faqs, mockSeo } from './content.js';

export function mockSchema() {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebPage', '@id': mockSeo.canonical + '#page', url: mockSeo.canonical,
        name: mockSeo.title, description: mockSeo.description, publisher: { '@id': organizationId } },
      breadcrumb('/computer-based-ielts-mock-test', 'Computer-Based IELTS Mock Test'),
      { '@type': 'FAQPage', mainEntity: faqs.map(([q, a]) => ({
        '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a },
      })) },
    ],
  };
}
