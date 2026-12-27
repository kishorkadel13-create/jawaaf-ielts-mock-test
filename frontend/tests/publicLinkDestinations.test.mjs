import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { seoGuidesData } from '../src/data/seoGuidesData.js';

const read = path => readFileSync(new URL('../src/' + path, import.meta.url), 'utf8');
const routes = new Set([...read('routes/AppRoutes.jsx').matchAll(/path="([^"]+)"/g)].map(match => match[1]));
const config = read('components/PublicContextLinks.tsx');

test('contextual destinations are registered public routes', () => {
  const destinations = [...config.matchAll(/\w+: '(\/[^']+)'/g)].map(match => match[1]);
  assert.ok(destinations.length > 0);
  for (const destination of destinations) assert.ok(routes.has(destination), destination);
  assert.ok(routes.has('/demo-exam'));
  assert.ok(routes.has('/tests'));
  assert.match(read('routes/AppRoutes.jsx'), /path="\/tests"[\s\S]*?<ProtectedRoute roles=\{\['student'\]\}/);
});

test('guide links match their visible source text', () => {
  let slug = '';
  for (const line of read('components/GuideContextLinks.tsx').split('\n')) {
    const heading = line.match(/^  '([^']+)': \[/);
    if (heading) slug = heading[1];
    const link = line.match(/field: '(intro|highlight|checklist)'(?:, index: (\d+))?, text: '([^']+)'/);
    if (!link) continue;
    const [, field, index, text] = link;
    const guide = seoGuidesData[slug];
    const content = field === 'intro' ? guide?.intro :
      field === 'highlight' ? guide?.highlights[Number(index)]?.desc : guide?.checklist[Number(index)];
    assert.ok(content?.toLowerCase().includes(text.toLowerCase()), slug + ': ' + text);
  }
});
