import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';
import { seoGuidesData } from '../src/data/seoGuidesData.js';
import { mockSchema } from '../src/components/mockLanding/schema.js';
import { pricingSeo, pricingSchema, plans, formatPrice } from '../src/components/pricing/pricingData.js';
import { mockSeo, faqs as mockFaqs } from '../src/components/mockLanding/content.js';
import { guideStudyNotes } from '../src/data/guideStudyNotes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const FRONTEND_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(FRONTEND_DIR, 'dist');
const BASE_URL = 'https://jawaafielts.com';

const escapeHtml = (value = '') =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const allGuideLinks = Object.values(seoGuidesData).map((g) => ({
  href: `/${g.slug}`,
  label: `${g.h1Prefix}${g.h1Highlight}${g.h1Suffix}`,
}));

const coreStaticRoutes = [
  {
    slug: 'features',
    canonicalSlug: 'features',
    title: 'Features — Jawaaf IELTS Lab | Online IELTS Prep in Nepal',
    description:
      'Explore Jawaaf IELTS Lab: computer-based IELTS mock tests, listening audio practice, academic reading, writing evaluation & recorded video classes.',
    keywords:
      'IELTS mock test in Nepal, online IELTS preparation Nepal, computer based IELTS mock test Nepal, best IELTS coaching online Nepal, IELTS listening practice, IELTS writing evaluation',
    h1: 'Complete Computer-Based IELTS Mock Test & Practice Features in Nepal',
    intro:
      'Experience the real CD-IELTS interface with timed Reading and Writing modules, locked continuous Listening audio, expert Writing Task 1 & Task 2 evaluation, 1-on-1 Speaking mock booking, and Band 8+ recorded video courses.',
    bullets: [
      'Full-length Computer-Based IELTS Mock Tests (Academic & General Training)',
      'Authentic Split-Screen Reading Practice with True/False/Not Given & Matching Headings',
      'Locked Continuous IELTS Listening Audio Player with Instant Scoring',
      'Shared 60-Minute Writing Editor with Expert Instructor Evaluation',
      'Band 8+ Recorded Video Courses & 1-on-1 Speaking Mock Sessions',
    ],
  },
  {
    slug: 'pricing',
    canonicalSlug: 'pricing',
    title: pricingSeo.title,
    description: pricingSeo.description,
    keywords: 'IELTS course fee in Nepal, online IELTS course fee, IELTS class fee Kathmandu',
    h1: 'IELTS Preparation Course Fees in Nepal',
    intro: 'Compare online and physical IELTS preparation at Jawaaf.',
    bullets: plans.map(p => p.name + ' — ' + formatPrice(p.price)),
  },
  {
    slug: 'about-us',
    canonicalSlug: 'about-us',
    title: 'About Us — Jawaaf IELTS Lab | Jawaaf Consulting Academy Nepal',
    description:
      'Meet Jawaaf IELTS Lab by Jawaaf Consulting Academy, Putalisadak, Kathmandu — Nepal’s trusted computer-based IELTS mock test & preparation platform.',
    keywords:
      'About Jawaaf IELTS Lab, Jawaaf Consulting Academy Putalisadak, best IELTS institute in Kathmandu, online IELTS preparation Nepal',
    h1: 'About Jawaaf IELTS Lab — Built for Nepali IELTS Aspirants',
    intro:
      'Powered by Jawaaf Consulting Academy Pvt. Ltd. in New Plaza, Putalisadak, Kathmandu, Jawaaf IELTS Lab combines physical Band 8+ mentorship with authentic computer-delivered IELTS exam software.',
    bullets: [
      '50,000+ Nepali students prepared for Australia, UK, Canada, USA & New Zealand',
      'Authentic computer-based IELTS simulation software built in Nepal',
      'Dedicated Writing & Speaking evaluation from experienced IELTS instructors',
    ],
  },
  {
    slug: 'about',
    canonicalSlug: 'about-us',
    title: 'About Us — Jawaaf IELTS Lab | Jawaaf Consulting Academy Nepal',
    description:
      'Meet Jawaaf IELTS Lab by Jawaaf Consulting Academy, Putalisadak, Kathmandu — Nepal’s trusted computer-based IELTS mock test & preparation platform.',
    keywords:
      'About Jawaaf IELTS Lab, Jawaaf Consulting Academy Putalisadak, best IELTS institute in Kathmandu',
    h1: 'About Jawaaf IELTS Lab — Jawaaf Consulting Academy, Putalisadak',
    intro:
      'Learn how Jawaaf Consulting Academy Pvt. Ltd. in Kathmandu helps students achieve Band 7.0 to 8.5+ through computer-based mock tests and expert classes.',
    bullets: [
      'Campus Location: New Plaza, Putalisadak, Kathmandu, Nepal',
      'Phone: 01-4547115 | Email: myjawaafofficial@gmail.com',
    ],
  },
  {
    slug: 'contact',
    canonicalSlug: 'contact',
    title: 'Contact Jawaaf IELTS | Putalisadak, Kathmandu (01-4547115)',
    description:
      'Contact Jawaaf Consulting Academy at New Plaza, Putalisadak, Kathmandu. Call 01-4547115 or email myjawaafofficial@gmail.com for IELTS mock tests.',
    keywords:
      'Contact Jawaaf IELTS, Jawaaf Consulting Academy Putalisadak, IELTS mock test support Nepal, 01-4547115, myjawaafofficial@gmail.com',
    h1: 'Contact Jawaaf IELTS — Putalisadak, Kathmandu',
    intro:
      'Reach out to Jawaaf Consulting Academy Pvt. Ltd. for IELTS classes, computer-based mock test access, speaking booking, or technical support.',
    bullets: [
      'Office Address: New Plaza, Putalisadak, Kathmandu, Nepal',
      'Phone: 01-4547115',
      'Email: myjawaafofficial@gmail.com',
    ],
  },
  {
    slug: 'contact-us',
    canonicalSlug: 'contact',
    title: 'Contact Jawaaf IELTS | Putalisadak, Kathmandu (01-4547115)',
    description:
      'Contact Jawaaf Consulting Academy at New Plaza, Putalisadak, Kathmandu. Call 01-4547115 or email myjawaafofficial@gmail.com for IELTS mock tests.',
    keywords: 'Contact Jawaaf IELTS, Putalisadak Kathmandu IELTS, 01-4547115',
    h1: 'Contact Jawaaf IELTS — Putalisadak, Kathmandu',
    intro:
      'Get in touch with Jawaaf Consulting Academy Pvt. Ltd. at New Plaza, Putalisadak, Kathmandu for IELTS classes and mock tests.',
    bullets: [
      'Address: New Plaza, Putalisadak, Kathmandu, Nepal',
      'Phone: 01-4547115 | Email: myjawaafofficial@gmail.com',
    ],
  },
  {
    slug: 'demo-exam',
    canonicalSlug: 'demo-exam',
    title: 'Free Demo IELTS Mock Test Online | Jawaaf IELTS Lab Nepal',
    description:
      'Take a free computer-based IELTS demo mock test online at Jawaaf IELTS Lab. Experience authentic Listening, Reading & Writing sections with instant results.',
    keywords:
      'free IELTS mock test online, IELTS mock test online free, computer based IELTS demo test Nepal, free IELTS practice test',
    h1: 'Free Computer-Based IELTS Demo Mock Test Online',
    intro:
      'Try Jawaaf IELTS Lab free before enrolling. Experience authentic CD-IELTS Reading, Listening, and Writing exam screens from your computer anywhere in Nepal.',
    bullets: [
      'Instant access to real Computer-Delivered IELTS interface',
      'Realistic timed Listening, Reading & Writing sections',
      'Immediate Band Score preview & upgrade path to full mock exams',
    ],
  },
  {
    slug: 'register',
    canonicalSlug: 'register',
    title: 'Create Account — Jawaaf IELTS Lab | Free IELTS Demo Test',
    description:
      'Register free on Jawaaf IELTS Lab for your computer-based IELTS demo mock test, Reading/Listening/Writing practice & 1-on-1 Speaking mock booking.',
    keywords: 'Jawaaf IELTS register, free IELTS account Nepal, online IELTS mock test signup',
    h1: 'Register Free on Jawaaf IELTS Lab',
    intro:
      'Create your student account in seconds to unlock your free computer-based IELTS mock test and explore Band 8+ recorded courses.',
    bullets: [
      'Includes 1 Free Demo Computer-Based Mock Test & Speaking Session',
      'Track band score progress across Listening, Reading, Writing & Speaking',
    ],
  },
  {
    slug: 'login',
    canonicalSlug: 'login',
    title: 'Student Login — Jawaaf IELTS Lab | Access Mock Tests & Courses',
    description:
      'Log in to Jawaaf IELTS Lab to continue your computer-based IELTS mock tests, recorded video classes, writing evaluations, and speaking mock bookings.',
    keywords: 'Jawaaf IELTS login, student portal Jawaaf IELTS Lab',
    h1: 'Log In to Jawaaf IELTS Lab',
    intro:
      'Sign in to access your IELTS dashboard, mock test history, video lessons, and instructor feedback.',
    bullets: [
      'Resume full-length CBT mock tests and practice modules',
      'View instructor feedback on Writing Task 1 & Task 2',
    ],
  },
];

function buildRootShell({ slug, h1, intro, bullets = [], faqs = [] }) {
  const notes = guideStudyNotes[slug];
  const notesHtml = notes
    ? `<section><h2>${escapeHtml(notes.title)}</h2><p>${escapeHtml(notes.intro)}</p>
       <ol>${notes.steps.map((step) => `<li>${escapeHtml(step)}</li>`).join('')}</ol>
       <p>${escapeHtml(notes.example)}</p>
       <nav aria-label="Related study resources">${notes.links.map((link) =>
         `<a href="${escapeHtml(link.href)}">${escapeHtml(link.label)}</a>`
       ).join(' · ')}</nav></section>`
    : '';
  const bulletsHtml = bullets.length
    ? `<section style="margin-top:24px;"><h2 style="font-size:20px;color:#1E3A6E;margin-bottom:10px;">Key Highlights</h2><ul style="padding-left:20px;color:#334155;">${bullets
        .map((b) => `<li style="margin-bottom:6px;">${escapeHtml(b)}</li>`)
        .join('')}</ul></section>`
    : '';

  const faqsHtml = faqs.length
    ? `<section style="margin-top:28px;"><h2 style="font-size:20px;color:#1E3A6E;margin-bottom:10px;">Frequently Asked Questions</h2>${faqs
        .map(
          (f) =>
            `<div style="margin-bottom:12px;"><h3 style="font-size:16px;color:#0B2558;margin:0 0 4px;">${escapeHtml(
              f.q
            )}</h3><p style="margin:0;color:#475569;">${escapeHtml(f.a)}</p></div>`
        )
        .join('')}</section>`
    : '';

  const navLinksHtml = allGuideLinks
    .map((l) => `<li><a href="${escapeHtml(l.href)}">${escapeHtml(l.label)}</a></li>`)
    .join('');

  return `<div id="root">
    <header style="max-width:1120px;margin:0 auto;padding:20px 24px;display:flex;justify-content:space-between;align-items:center;font-family:system-ui,-apple-system,sans-serif;border-bottom:1px solid #e2e8f0;">
      <a href="/" style="font-weight:800;font-size:20px;color:#1E3A6E;text-decoration:none;">Jawaaf IELTS Lab</a>
      <nav aria-label="Main Navigation" style="display:flex;gap:18px;flex-wrap:wrap;font-size:14px;">
        <a href="/features" style="color:#334155;text-decoration:none;">Features</a>
        <a href="/pricing" style="color:#334155;text-decoration:none;">Pricing</a>
        <a href="/demo-exam" style="color:#EE6055;font-weight:700;text-decoration:none;">Free Demo Mock Test</a>
        <a href="/about-us" style="color:#334155;text-decoration:none;">About Us</a>
        <a href="/contact" style="color:#334155;text-decoration:none;">Contact</a>
      </nav>
    </header>
    <main style="max-width:1120px;margin:0 auto;padding:40px 24px;font-family:system-ui,-apple-system,sans-serif;color:#0f172a;line-height:1.65;">
      <h1 style="font-size:34px;color:#0B2558;margin:0 0 14px;">${escapeHtml(h1)}</h1>
      <p style="font-size:17px;color:#475569;max-width:780px;margin:0 0 20px;">${escapeHtml(intro)}</p>
      ${bulletsHtml}
      ${notesHtml}
      ${faqsHtml}
      <section style="margin-top:32px;">
        <h2 style="font-size:18px;color:#1E3A6E;margin-bottom:10px;">Explore Jawaaf IELTS Nepal Resources</h2>
        <ul style="padding-left:20px;color:#334155;">${navLinksHtml}</ul>
      </section>
      <footer style="margin-top:32px;padding-top:16px;border-top:1px solid #e2e8f0;font-size:14px;color:#475569;">
        <p style="margin:0 0 8px;">Jawaaf Consulting Academy Pvt. Ltd. • New Plaza, Putalisadak, Kathmandu, Nepal • Tel: 01-4547115 • Email: myjawaafofficial@gmail.com</p>
        <p style="margin:0;">Official Channels: <a href="https://www.youtube.com/@JAWAAF" rel="noopener noreferrer">YouTube</a> · <a href="https://www.facebook.com/myjawaaf" rel="noopener noreferrer">Facebook</a> · <a href="https://www.tiktok.com/@jawaaf.edu" rel="noopener noreferrer">TikTok</a></p>
      </footer>
    </main>
  </div>`;
}

function renderHtml(templateHtml, page) {
  const canonicalUrl = `${BASE_URL}/${page.canonicalSlug}`;
  let html = templateHtml;
  if (['login', 'register'].includes(page.slug)) {
    html = html.replace('content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1"', 'content="noindex, nofollow"');
  }

  html = html.replace(
    /<title data-static-seo="true">[\s\S]*?<\/title>/,
    `<title data-static-seo="true">${escapeHtml(page.title)}</title>`
  );
  html = html.replace(
    /<meta data-static-seo="true" name="description"\s+content="[^"]*"\s*\/>/,
    `<meta data-static-seo="true" name="description"\n    content="${escapeHtml(page.description)}" />`
  );
  html = html.replace(
    /<meta data-static-seo="true" name="keywords"\s+content="[^"]*"\s*\/>/,
    `<meta data-static-seo="true" name="keywords"\n    content="${escapeHtml(page.keywords)}" />`
  );
  html = html.replace(
    /<link data-static-seo="true" rel="canonical" href="[^"]*"\s*\/>/,
    `<link data-static-seo="true" rel="canonical" href="${canonicalUrl}" />`
  );
  html = html.replace(
    /<meta data-static-seo="true" property="og:url" content="[^"]*"\s*\/>/,
    `<meta data-static-seo="true" property="og:url" content="${canonicalUrl}" />`
  );
  html = html.replace(
    /<meta data-static-seo="true" property="og:title" content="[^"]*"\s*\/>/,
    `<meta data-static-seo="true" property="og:title" content="${escapeHtml(page.title)}" />`
  );
  html = html.replace(
    /<meta data-static-seo="true" property="og:description"\s+content="[^"]*"\s*\/>/,
    `<meta data-static-seo="true" property="og:description"\n    content="${escapeHtml(page.description)}" />`
  );
  html = html.replace(
    /<meta data-static-seo="true" name="twitter:title" content="[^"]*"\s*\/>/,
    `<meta data-static-seo="true" name="twitter:title" content="${escapeHtml(page.title)}" />`
  );
  html = html.replace(
    /<meta data-static-seo="true" name="twitter:description"\s+content="[^"]*"\s*\/>/,
    `<meta data-static-seo="true" name="twitter:description"\n    content="${escapeHtml(page.description)}" />`
  );

  if (page.slug === 'pricing' || (page.faqs && page.faqs.length > 0)) {
    const pageSchema = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebPage',
          name: page.title,
          description: page.description,
          url: canonicalUrl,
        },
        {
          '@type': 'FAQPage',
          mainEntity: (page.faqs || []).map((faq) => ({
            '@type': 'Question',
            name: faq.q,
            acceptedAnswer: { '@type': 'Answer', text: faq.a },
          })),
        },
      ],
    };
    if (page.slug === 'computer-based-ielts-mock-test') {
      pageSchema['@graph'] = mockSchema()['@graph'];
    }
    if (page.slug === 'pricing') pageSchema['@graph'] = pricingSchema()['@graph'];
    html = html.replace(
      /<!-- JSON-LD: FAQPage Schema -->[\s\S]*?<\/script>/,
      `<script type="application/ld+json"${page.slug === 'computer-based-ielts-mock-test' ? ' data-mock-static-schema="true"' : ''}>${JSON.stringify(pageSchema)}</script>`
    );
  } else {
    html = html.replace(
      /<!-- JSON-LD: FAQPage Schema -->[\s\S]*?<\/script>\s*/,
      ''
    );
  }

  const rootRegex = /<div id="root">[\s\S]*?<\/div>\s*(?=<\/body>)/;
  if (!rootRegex.test(html)) {
    throw new Error('Could not find <div id="root">...</div> placeholder in dist/index.html');
  }
  html = html.replace(rootRegex, `${page.homepageMarkup || buildRootShell(page)}\n`);
  if (page.slug === 'computer-based-ielts-mock-test') {
    const css = fs.readdirSync(path.join(DIST_DIR, 'assets')).find(name => /^ComputerBasedMockPage-.*\.css$/.test(name));
    if (!css) throw new Error('Missing mock landing page stylesheet');
    html = html.replace('</head>', `<link rel="stylesheet" href="/assets/${css}" />\n</head>`);
  }
  if (page.slug === 'pricing') {
    const css = fs.readdirSync(path.join(DIST_DIR, 'assets')).find(name => /^PricingPage-.*\.css$/.test(name));
    if (!css) throw new Error('Missing pricing page stylesheet');
    html = html.replace('</head>', `<link rel="stylesheet" href="/assets/${css}" />\n</head>`);
  }
  return html;
}

function generateSitemap(allPages) {
  const BASE_URL = 'https://jawaafielts.com';

  // Deduplicate by canonicalSlug to avoid duplicate URLs (e.g. /about & /about-us)
  const seen = new Set();
  const uniquePages = [];
  const sitemapPages = [
    { slug: '/', canonicalSlug: '' },
    ...allPages.filter((page) => !['login', 'register'].includes(page.slug)),
  ];
  for (const page of sitemapPages) {
    const key = page.canonicalSlug || page.slug;
    if (seen.has(key)) continue;
    seen.add(key);
    uniquePages.push(page);
  }

  let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
  xml += `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`;

  for (const page of uniquePages) {
    const slug = page.canonicalSlug ?? page.slug;
    const loc = slug === '' || slug === '/' ? `${BASE_URL}/` : `${BASE_URL}/${slug}`;

    xml += `  <url>\n`;
    xml += `    <loc>${escapeHtml(loc)}</loc>\n`;
    xml += `  </url>\n`;
  }

  xml += `</urlset>\n`;

  const outPath = path.join(DIST_DIR, 'sitemap.xml');
  fs.writeFileSync(outPath, xml, 'utf8');
  console.log(`[prerender-seo] Generated sitemap.xml with ${uniquePages.length} URLs in ${DIST_DIR}`);
}

async function main() {
  const indexPath = path.join(DIST_DIR, 'index.html');
  if (!fs.existsSync(indexPath)) {
    throw new Error(`Missing ${indexPath}. Run vite build first.`);
  }
  const templateHtml = fs.readFileSync(indexPath, 'utf8');

  const vite = await createServer({
    configFile: false,
    root: FRONTEND_DIR,
    plugins: [react()],
    server: { middlewareMode: true, hmr: false, ws: false },
    optimizeDeps: { noDiscovery: true },
    appType: 'custom',
  });

  let homepageMarkup;
  let aboutPageMarkup;
  let mockPageMarkup;
  let pricingPageMarkup;
  try {
    const renderPublicPage = async (modulePath, cleanMockMarkup = false) => {
      const { default: Page } = await vite.ssrLoadModule(modulePath);
      const rendered = renderToString(
        React.createElement(
          HelmetProvider,
          { context: {} },
          React.createElement(MemoryRouter, null, React.createElement(Page))
        )
      );
      const markup = cleanMockMarkup
        ? rendered.replace(/<title\b[^>]*>[\s\S]*?<\/title>/gi, '')
          .replace(/<script\b[^>]*type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/gi, '')
        : rendered;
      return `<div id="root">${markup.replace(/<(?:title|meta|link)\b[^>]*>(?:<\/title>)?/gi, '')}</div>`;
    };

    homepageMarkup = await renderPublicPage('/src/pages/LandingPage.tsx');
    aboutPageMarkup = await renderPublicPage('/src/pages/AboutPage.tsx');
    mockPageMarkup = await renderPublicPage('/src/pages/ComputerBasedMockPage.tsx', true);
    pricingPageMarkup = await renderPublicPage('/src/pages/PricingPage.jsx', true);
  } finally {
    await vite.close();
  }

  const guidePages = Object.values(seoGuidesData).map((g) => ({
    slug: g.slug,
    canonicalSlug: g.slug,
    title: g.metaTitle,
    description: g.metaDescription,
    keywords: g.metaKeywords,
    h1: `${g.h1Prefix}${g.h1Highlight}${g.h1Suffix}`,
    intro: g.intro,
    bullets: [...g.highlights.map((h) => `${h.title}: ${h.desc}`), ...g.checklist],
    faqs: g.faqs,
  }));

  const allPages = [...coreStaticRoutes, ...guidePages];
  const mockPage = allPages.find(page => page.slug === 'computer-based-ielts-mock-test');
  if (!mockPage) throw new Error('Missing mock landing page');
  Object.assign(mockPage, {
    title: mockSeo.title, description: mockSeo.description, homepageMarkup: mockPageMarkup,
    faqs: mockFaqs.map(([q, a]) => ({ q, a })),
  });
  const pricingPage = allPages.find(page => page.slug === 'pricing');
  if (!pricingPage) throw new Error('Missing pricing page');
  pricingPage.homepageMarkup = pricingPageMarkup;
  for (const page of coreStaticRoutes) {
    if (page.slug === 'about-us' || page.slug === 'about') page.homepageMarkup = aboutPageMarkup;
  }
  const homepage = {
    slug: '',
    canonicalSlug: '',
    title: 'Free Computer-Based IELTS Mock Test in Nepal | Jawaaf IELTS',
    description:
      'Take a free computer-based IELTS mock test in Nepal. Explore practice for all four skills, recorded lessons and instructor feedback at Jawaaf IELTS.',
    keywords: 'Jawaaf IELTS Lab',
    homepageMarkup,
  };
  fs.writeFileSync(path.join(DIST_DIR, 'index.html'), renderHtml(templateHtml, homepage), 'utf8');
  let generatedPages = 0;
  for (const page of allPages) {
    // Aliases are redirected to their canonical URL by Vercel.
    if (page.canonicalSlug && page.canonicalSlug !== page.slug) continue;
    const outPath = path.join(DIST_DIR, `${page.slug}.html`);
    fs.writeFileSync(outPath, renderHtml(templateHtml, page), 'utf8');
    generatedPages++;
  }

  generateSitemap(allPages);

  console.log(`[prerender-seo] Generated ${generatedPages} static SEO HTML files in ${DIST_DIR}`);
}

main();
