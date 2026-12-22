import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { publicSeoRoutes, canonicalUrl } from './public-seo-routes.mjs';
import { socialPreviews, brandPreview } from '../src/data/socialSeo.js';
import { organizationId, articleSlugs } from '../src/data/businessSeo.js';
import { plans, generalTrainingPackage } from '../src/components/pricing/pricingData.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'scripts/social-image-manifest.json')));
assert.deepEqual(manifest.prices, {
  online: plans.find(p => p.key === 'standard').price,
  premium: plans.find(p => p.key === 'premium').price,
}, 'Regenerate social images with npm run assets:social after price changes');
const decode = value => value.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const attr = (tag, key) => decode(tag.match(new RegExp('(?:^|\\s)' + key + '="([^"]*)"'))?.[1] || '');
function jpegSize(bytes) {
  assert.equal(bytes.readUInt16BE(0), 0xffd8, 'JPEG signature');
  for (let pos = 2; pos < bytes.length;) {
    assert.equal(bytes[pos++], 0xff);
    const marker = bytes[pos++];
    const length = bytes.readUInt16BE(pos);
    if ([0xc0, 0xc1, 0xc2, 0xc3].includes(marker)) return [bytes.readUInt16BE(pos + 5), bytes.readUInt16BE(pos + 3)];
    pos += length;
  }
  throw Error('JPEG dimensions missing');
}
const files = new Set([...Object.values(socialPreviews), brandPreview].map(p => p.file));
for (const file of files) {
  const bytes = fs.readFileSync(path.join(dist, file));
  assert.deepEqual(jpegSize(bytes), [1200, 630], file);
  assert.ok(bytes.length < 500_000, 'Oversized social image ' + file);
}
for (const route of publicSeoRoutes) {
  const html = fs.readFileSync(path.join(dist, route.path === '/' ? 'index.html' : route.path.slice(1) + '.html'), 'utf8');
  const head = html.split('</head>')[0];
  const tags = [...head.matchAll(/<meta\b[^>]*>/g)].map(m => m[0]);
  const meta = key => {
    const matches = tags.filter(tag => attr(tag, 'property') === key || attr(tag, 'name') === key);
    assert.equal(matches.length, 1, key + ' count for ' + route.path);
    return attr(matches[0], 'content');
  };
  const preview = socialPreviews[route.path] || brandPreview;
  assert.equal(meta('og:url'), canonicalUrl(route.path));
  assert.equal(meta('og:image'), 'https://jawaafielts.com' + preview.file);
  assert.equal(meta('og:image:secure_url'), meta('og:image'));
  assert.equal(meta('og:image:type'), 'image/jpeg');
  assert.equal(meta('og:image:width'), '1200');
  assert.equal(meta('og:image:height'), '630');
  for (const key of ['og:title', 'og:description', 'og:type', 'og:site_name', 'og:locale', 'og:image:alt']) assert.ok(meta(key));
  assert.equal(meta('twitter:card'), 'summary_large_image');
  assert.equal(meta('twitter:image'), meta('og:image'));
  assert.equal(meta('twitter:title'), meta('og:title'));
  assert.equal(meta('twitter:description'), meta('og:description'));
  assert.equal(meta('twitter:image:alt'), meta('og:image:alt'));
  const nodes = [...head.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)]
    .map(m => JSON.parse(m[1])).flatMap(s => s['@graph'] || [s]);
  const organizations = nodes.filter(n => [n['@type']].flat().includes('EducationalOrganization'));
  assert.equal(organizations.length, 1, 'Organization count ' + route.path);
  assert.equal(organizations[0]['@id'], organizationId);
  assert.equal(nodes.filter(n => n['@type'] === 'VideoObject').length, 0);
  const trails = nodes.filter(n => n['@type'] === 'BreadcrumbList');
  assert.ok(trails.length <= 1, 'Duplicate breadcrumbs ' + route.path);
  for (const trail of trails) trail.itemListElement.forEach((item, index) => {
    assert.equal(item.position, index + 1);
    assert.ok(item.item.startsWith('https://jawaafielts.com/'));
  });
  const articles = nodes.filter(n => n['@type'] === 'Article');
  assert.equal(articles.length, Number(articleSlugs.has(route.path.slice(1))), 'Article count ' + route.path);
  if (route.path === '/pricing') {
    const courses = nodes.filter(n => n['@type'] === 'Course');
    assert.equal(courses.length, 3);
    assert.deepEqual(courses.map(c => c.offers.price), [...plans.filter(p => p.key !== 'demo').map(p => p.price), generalTrainingPackage.price]);
    courses.forEach(c => {
      assert.equal(c.provider['@id'], organizationId);
      assert.equal(c.offers.priceCurrency, 'NPR');
      assert.equal(c.hasCourseInstance['@type'], 'CourseInstance');
    });
    assert.ok(!courses.at(-1).hasCourseInstance.courseWorkload);
  }
}
console.log('Social metadata, 11 JPEG previews and JSON-LD verified across ' + publicSeoRoutes.length + ' public pages.');
