import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { guideStudyNotes } from '../src/data/guideStudyNotes.js';

const frontend = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(frontend, 'dist');
const config = JSON.parse(fs.readFileSync(path.join(frontend, '../vercel.json'), 'utf8'));
const read = (name) => fs.readFileSync(path.join(dist, name), 'utf8');
const mock = read('computer-based-ielts-mock-test.html');
assert.equal((mock.match(/<h1\b/g) || []).length, 1, 'Mock landing must have one H1');
assert.equal((mock.match(/rel="canonical"/g) || []).length, 1, 'Mock landing must have one canonical');
assert.match(mock, /https:\/\/jawaafielts\.com\/computer-based-ielts-mock-test/);
assert.match(mock, /ComputerBasedMockPage-.*\.css/);
assert.match(mock, /Frequently Asked Questions/);
assert.match(mock, /BreadcrumbList/);
const home = read('index.html');
assert.equal((home.match(/<h1\b/g) || []).length, 1, 'Homepage must have one H1');
assert.match(home, /rel="canonical" href="https:\/\/jawaafielts\.com\/"/);
assert.match(home, /jawaaf-social\.jpg/);
assert.ok(fs.statSync(path.join(dist, 'images/jawaaf-social.jpg')).size < 300_000);
for (const name of ['login.html', 'register.html', '404.html']) {
  assert.match(read(name), /noindex/, name + ' must be noindex');
}
const sitemap = read('sitemap.xml');
assert.doesNotMatch(sitemap, /<lastmod>|\/login<|\/register<|\/admin[<\/]|\/dashboard</);
const locations = [...sitemap.matchAll(/<loc>https:\/\/jawaafielts\.com\/([^<]*)<\/loc>/g)].map((m) => m[1]);
for (const slug of locations) {
  assert.ok(fs.existsSync(path.join(dist, slug ? slug + '.html' : 'index.html')), 'Missing static page: ' + slug);
}
for (const [slug, notes] of Object.entries(guideStudyNotes)) {
  const html = read(slug + '.html');
  if (slug !== 'computer-based-ielts-mock-test') assert.ok(html.includes(notes.title), 'Missing static study notes: ' + slug);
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
