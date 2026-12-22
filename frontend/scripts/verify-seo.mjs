import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { faqCategories, faqEntries } from '../src/components/mockLanding/faqData.js';
import { pricingSeo, pricingSchema, plans, pricingFaqs } from '../src/components/pricing/pricingData.js';
import { mockSchema } from '../src/components/mockLanding/schema.js';
import { mockSeo, faqs } from '../src/components/mockLanding/content.js';
import { guideStudyNotes } from '../src/data/guideStudyNotes.js';
import { publicSeoRoutes, canonicalUrl } from './public-seo-routes.mjs';

const frontend = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(frontend, 'dist');
const config = JSON.parse(fs.readFileSync(path.join(frontend, '../vercel.json'), 'utf8'));
const read = (name) => fs.readFileSync(path.join(dist, name), 'utf8');
const escapeHtml = value => value.replace(/&/g, '&amp;').replace(/</g, '&lt;')
  .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;');
const routerSource = fs.readFileSync(path.join(frontend, 'src/routes/AppRoutes.jsx'), 'utf8');
for (const route of publicSeoRoutes) {
  const html = read(route.path === '/' ? 'index.html' : route.path.slice(1) + '.html');
  const head = html.split('</head>')[0];
  assert.ok(routerSource.includes('path="' + route.path + '"'), 'Unregistered public route: ' + route.path);
  assert.equal((head.match(/<title\b/g) || []).length, 1, 'Title count: ' + route.path);
  assert.equal((head.match(/name="description"/g) || []).length, 1, 'Description count: ' + route.path);
  assert.equal((head.match(/rel="canonical"/g) || []).length, 1, 'Canonical count: ' + route.path);
  assert.ok(head.includes('href="' + canonicalUrl(route.path) + '"'), 'Canonical mismatch: ' + route.path);
  assert.equal((html.match(/<h1\b/g) || []).length, 1, 'Heading count: ' + route.path);
  assert.match(html, /<html lang="en"/);
  assert.match(html, /<a\b[^>]*href="\//, 'Missing internal links: ' + route.path);
  assert.doesNotMatch(head, /noindex|localhost|vercel\.app/, 'Indexability: ' + route.path);
  assert.doesNotMatch(html, /Nepal.s #1 Computer-Based IELTS Mock Test &amp; Preparation Platform/, 'Legacy fallback: ' + route.path);
}
const shell = read('app-shell.html');
assert.doesNotMatch(shell, /<h1\b|rel="canonical"|IELTS Course Fees/, 'Private shell contains public page content');
assert.equal((shell.match(/<div id="root"><\/div>/g) || []).length, 1);
const mock = read('computer-based-ielts-mock-test.html');
assert.equal((mock.match(/<h1\b/g) || []).length, 1, 'Mock landing must have one H1');
assert.equal((mock.match(/rel="canonical"/g) || []).length, 1, 'Mock landing must have one canonical');
assert.match(mock, /https:\/\/jawaafielts\.com\/computer-based-ielts-mock-test/);
assert.match(mock, /ComputerBasedMockPage-.*\.css/);
assert.match(mock, /Frequently Asked Questions/);
assert.match(mock, /BreadcrumbList/);
assert.ok(mock.includes('<title data-page-seo="true">' + mockSeo.title + '</title>'));
assert.equal((mock.match(/name="description"/g) || []).length, 1);
assert.equal((mock.match(/name="robots"/g) || []).length, 1);
assert.doesNotMatch(mock, /<div id="root">[^<]*<\/title>/, 'Malformed prerendered title');
const schemas = [...mock.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)]
  .map(m => JSON.parse(m[1]));
const faqSchemas = schemas.flatMap(s => s['@graph'] || [s]).filter(s => s['@type'] === 'FAQPage');
assert.equal(faqSchemas.length, 1, 'Mock landing must have one FAQ schema');
assert.deepEqual(faqSchemas[0].mainEntity.map(q => [q.name, q.acceptedAnswer.text]), faqs);
assert.equal(faqEntries.length, 37);
assert.equal(faqCategories.length, 6);
assert.equal(faqEntries.filter(e => e.priority != null).length, 10);
assert.equal(new Set(faqEntries.map(e => e.id)).size, 37);
for (const entry of faqEntries) {
  assert.ok(faqCategories.includes(entry.category), 'Unknown FAQ category');
  assert.ok(mock.includes('id="' + entry.id + '"'), 'FAQ missing from initial HTML: ' + entry.id);
  assert.ok(entry.blocks.length && entry.question.length, 'Empty FAQ: ' + entry.id);
  for (const [, href] of entry.relatedLinks) {
    if (href.startsWith('/')) assert.ok(mock.includes('href="' + href + '"'), 'Missing FAQ link: ' + href);
  }
}

assert.ok(schemas.some(s => JSON.stringify(s) === JSON.stringify(mockSchema())), 'Static schema must match the page schema');
for (const href of ['/ielts-listening-practice-test', '/ielts-reading-practice-test', '/pricing', '/ielts-classes-in-putalisadak']) {
  assert.ok(mock.includes('href="' + href + '"'), 'Missing contextual link: ' + href);
}
const pricing = read('pricing.html');
assert.equal((pricing.match(/<h1\b/g) || []).length, 1, 'Pricing must have one H1');
assert.equal((pricing.match(/rel="canonical"/g) || []).length, 1, 'Pricing must have one canonical');
assert.ok(pricing.includes('href="' + pricingSeo.canonical + '"'));
const pricingHeading = pricing.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1] || '';
assert.match(pricingHeading.replace(/<[^>]+>/g, ''), /IELTS Course Fees/);
for (const plan of plans) {
  assert.ok(pricing.includes('id="' + plan.key + '"'), 'Missing plan: ' + plan.key);
  if (plan.days) assert.ok(pricing.includes(plan.price.toLocaleString('en-US')), 'Missing price: ' + plan.key);
}
const pricingSchemas = [...pricing.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1]));
assert.ok(pricingSchemas.some(s => JSON.stringify(s) === JSON.stringify(pricingSchema())), 'Pricing schema mismatch');
for (const [question] of pricingFaqs) assert.ok(pricing.includes(question), 'Missing pricing FAQ: ' + question);
const home = read('index.html');
assert.equal((home.match(/<h1\b/g) || []).length, 1, 'Homepage must have one H1');
assert.match(home, /rel="canonical" href="https:\/\/jawaafielts\.com\/"/);
assert.match(home, /jawaaf-ielts-home\.jpg/);
assert.ok(fs.statSync(path.join(dist, 'images/social/jawaaf-ielts-home.jpg')).size < 300_000);
for (const name of ['login.html', 'register.html', '404.html']) {
  assert.match(read(name), /noindex/, name + ' must be noindex');
}
const sitemap = read('sitemap.xml');
assert.doesNotMatch(sitemap, /<lastmod>|\/login<|\/register<|\/admin[<\/]|\/dashboard</);
const locations = [...sitemap.matchAll(/<loc>https:\/\/jawaafielts\.com\/([^<]*)<\/loc>/g)].map((m) => m[1]);
assert.equal(locations.filter(x => x === 'computer-based-ielts-mock-test').length, 1);
assert.equal(locations.filter(x => x === 'pricing').length, 1);
for (const slug of locations) {
  assert.ok(fs.existsSync(path.join(dist, slug ? slug + '.html' : 'index.html')), 'Missing static page: ' + slug);
}
for (const [slug, notes] of Object.entries(guideStudyNotes)) {
  const html = read(slug + '.html');
  if (slug !== 'computer-based-ielts-mock-test') assert.ok(html.includes(escapeHtml(notes.title)), 'Missing static study notes: ' + slug);
  for (const link of notes.links) {
    assert.ok(locations.includes(link.href.slice(1)), 'Study link missing from sitemap: ' + link.href);
  }
}
assert.match(read('robots.txt'), /User-agent: OAI-SearchBot\nAllow: \/\nDisallow: \/api\//);
const source = fs.readFileSync(path.join(frontend, 'src/routes/AppRoutes.jsx'), 'utf8');
const routes = [...source.matchAll(/path="([^"]+)"/g)].map((m) => m[1]);
const sample = (route) => route.replace(/:[\w]+\*/g, 'example/nested').replace(/:[\w]+/g, 'example').replace(/\/\*$/, '/example/nested');
function matches(pattern, url) {
  const regex = pattern.split('/').slice(1).map((part) =>
    part.endsWith('*') ? '(?:/.*)?' : part.startsWith(':') ? '/[^/]+' : '/' + part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  ).join('');
  return new RegExp('^' + regex + '/?$').test(url);
}
for (const route of routes.filter((r) => /^\/(admin|teacher|attempts|mastery)(\/|$)|^\/(dashboard|courses|tests|history|profile|settings|access-request|book-speaking)$/.test(r))) {
  const url = sample(route);
  assert.ok(config.rewrites.some((r) => matches(r.source, url)), 'Missing SPA rewrite: ' + route);
  assert.ok(config.headers.some((r) => matches(r.source, url) && r.headers.some((h) => h.key === 'X-Robots-Tag' && h.value.includes('noindex'))), 'Missing noindex header: ' + route);
}
assert.ok(!config.rewrites.some((r) => matches(r.source, '/unknown-seo-test')), 'Unknown URLs must not use the SPA shell');
console.log('SEO build checks passed for ' + locations.length + ' sitemap URLs and protected routes.');
