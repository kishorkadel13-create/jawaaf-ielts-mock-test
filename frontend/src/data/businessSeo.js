export const siteOrigin = 'https://jawaafielts.com';
export const organizationId = siteOrigin + '/#organization';
export const academyAddress = {
  '@type': 'PostalAddress',
  streetAddress: 'New Plaza, Putalisadak',
  addressLocality: 'Kathmandu',
  addressCountry: 'NP',
};

export const organization = {
  '@type': ['EducationalOrganization', 'LocalBusiness'],
  '@id': organizationId,
  name: 'Jawaaf IELTS',
  legalName: 'Jawaaf Consulting Academy Pvt. Ltd.',
  alternateName: 'Jawaaf IELTS Lab',
  url: siteOrigin + '/',
  logo: siteOrigin + '/images/home/jawaaf-logo-pdf.png',
  description: 'Jawaaf IELTS provides online and physical IELTS preparation, practice tests, recorded lessons and instructor feedback in Nepal.',
  telephone: '+977-1-4547115',
  email: 'myjawaafofficial@gmail.com',
  address: academyAddress,
  hasMap: 'https://www.google.com/maps/search/?api=1&query=Jawaaf+Consulting+Academy+New+Plaza+Putalisadak+Kathmandu+Nepal',
  areaServed: { '@type': 'Country', name: 'Nepal', identifier: 'NP' },
  currenciesAccepted: 'NPR',
  sameAs: [
    'https://www.youtube.com/@JAWAAF',
    'https://www.facebook.com/myjawaaf',
    'https://www.tiktok.com/@jawaaf.edu',
  ],
};

export function siteSchema(path) {
  const graph = [organization];
  if (path === '/') graph.push({
    '@type': 'WebSite',
    '@id': siteOrigin + '/#website',
    name: 'Jawaaf IELTS',
    alternateName: 'Jawaaf IELTS Lab',
    url: siteOrigin + '/',
    description: 'IELTS preparation, computer-based mock tests and classes in Nepal.',
    publisher: { '@id': organizationId },
    inLanguage: 'en',
  });
  return { '@context': 'https://schema.org', '@graph': graph };
}

export function breadcrumb(path, name) {
  return {
    '@type': 'BreadcrumbList',
    '@id': siteOrigin + path + '#breadcrumb',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: siteOrigin + '/' },
      { '@type': 'ListItem', position: 2, name, item: siteOrigin + path },
    ],
  };
}

export function guideArticle(guide) {
  const url = siteOrigin + '/' + guide.slug;
  return {
    '@type': 'Article',
    '@id': url + '#article',
    headline: guide.h1Prefix + guide.h1Highlight + guide.h1Suffix,
    description: guide.intro,
    publisher: { '@id': organizationId },
    mainEntityOfPage: { '@id': url + '#page' },
    inLanguage: 'en',
  };
}

export const articleSlugs = new Set([
  'how-to-prepare-for-ielts-in-nepal',
  'computer-based-ielts-vs-paper-based-ielts',
]);
