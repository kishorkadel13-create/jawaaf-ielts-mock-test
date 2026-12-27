import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';
import { publicSeoRoutes, canonicalUrl, generateSitemap } from './public-seo-routes.mjs';
import { appEntrySeo } from '../src/data/appEntrySeo.js';
import { siteSchema } from '../src/data/businessSeo.js';
import { isolatedViteCache } from './isolated-vite-cache.mjs';

const frontend = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(frontend, 'dist');
const escapeXml = value => value.replace(/&/g, '&amp;').replace(/</g, '&lt;')
  .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

function baseTemplate(html) {
  const [head, rest] = html.split('</head>');
  if (!rest) throw new Error('Missing document head');
  const cleanHead = head
    .replace(/<title\b[^>]*data-static-seo[^>]*>[\s\S]*?<\/title>/g, '')
    .replace(/<(?:meta|link)\b[^>]*data-static-seo[^>]*>/g, '')
    .replace(/<link\b[^>]*rel="preload"[^>]*href="\/images\/home\/Jawaaf-IELTS-Hero-poster.webp"[^>]*>/g, '');
  return (cleanHead + '\n</head>' + rest).replace(/<div id="root">[\s\S]*?<\/div>/, '<div id="root"></div>');
}

function extractPage(markup, route) {
  const head = [];
  const body = markup
    .replace(/<title\b[^>]*>[\s\S]*?<\/title>|<meta\b[^>]*\/?>|<link\b[^>]*rel="(?:canonical|preload|modulepreload)"[^>]*\/?>|<script\b[^>]*type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/g, tag => {
      head.push(tag.startsWith('<link') && !tag.includes('rel="canonical"')
        ? tag : tag.replace(/^<(title|meta|link|script)\b/, '<$1 data-page-seo="true"'));
      return '';
    });
  const joined = head.join('\n');
  if ((joined.match(/<title\b/g) || []).length !== 1 ||
      (joined.match(/name="description"/g) || []).length !== 1 ||
      !joined.includes(`href="${canonicalUrl(route.path)}"`)) {
    throw new Error('Missing or incorrect metadata for ' + route.path);
  }
  return { head: joined, body };
}

function cssFor(component, manifest, template) {
  const key = 'src/pages/' + component;
  const seen = new Set();
  const css = new Set();
  function visit(id) {
    if (seen.has(id)) return;
    seen.add(id);
    const chunk = manifest[id];
    if (!chunk) throw new Error('Missing build manifest entry ' + id);
    for (const dependency of chunk.imports || []) visit(dependency);
    for (const file of chunk.css || []) css.add(file);
  }
  visit(key);
  return [...css].filter(file => !template.includes('href="/' + file + '"')).map(file => `<link rel="stylesheet" href="/${file}" />`).join('\n');
}

async function main() {
  const template = baseTemplate(fs.readFileSync(path.join(dist, 'index.html'), 'utf8'));
  const manifest = JSON.parse(fs.readFileSync(path.join(dist, '.vite/manifest.json'), 'utf8'));
  const vite = await createServer({
    configFile: false, root: frontend, cacheDir: isolatedViteCache(frontend), plugins: [react()],
    server: { middlewareMode: true, hmr: false, ws: false },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
  });
  try {
    for (const route of publicSeoRoutes) {
      const { default: Page } = await vite.ssrLoadModule('/src/pages/' + route.component);
      const markup = renderToString(React.createElement(HelmetProvider, { context: {} },
        React.createElement(MemoryRouter, { initialEntries: [route.path] },
          React.createElement(Page, route.props || {}))));
      const { head, body } = extractPage(markup, route);
      const css = cssFor(route.component, manifest, template);
      const preload = route.path === '/'
        ? '<link rel="preload" href="/images/home/Jawaaf-IELTS-Hero-poster.webp" as="image" fetchpriority="high" />' : '';
      const siteData = JSON.stringify(siteSchema(route.path)).replace(/</g, '\\u003c');
      const html = template.replace('</head>', `<script data-page-seo="true" type="application/ld+json">${siteData}</script>\n` + head + '\n' + css + '\n' + preload + '\n</head>')
        .replace('<div id="root"></div>', () => '<div id="root">' + body + '</div>');
      const filename = route.path === '/' ? 'index.html' : route.path.slice(1) + '.html';
      fs.writeFileSync(path.join(dist, filename), html);
    }
    // Private routes use an empty app shell. No public page or exam state is embedded.
    fs.writeFileSync(path.join(dist, 'app-shell.html'), template.replace('</head>',
      '<title>Jawaaf IELTS</title>\n</head>'));
    // Preserve the existing indexing policy for these application entry points.
    for (const [url, entry] of Object.entries(appEntrySeo)) {
      const head = `<title data-page-seo="true">${escapeXml(entry.title)}</title>
<meta data-page-seo="true" name="robots" content="${escapeXml(entry.robots)}" />
${entry.description ? `<meta data-page-seo="true" name="description" content="${escapeXml(entry.description)}" />` : ''}
${entry.canonical ? `<link data-page-seo="true" rel="canonical" href="${escapeXml(entry.canonical)}" />` : ''}`;
      fs.writeFileSync(path.join(dist, url.slice(1) + '.html'), template.replace('</head>', head + '\n</head>'));
    }
    const xml = generateSitemap();
    fs.writeFileSync(path.join(dist, 'sitemap.xml'), xml);
    console.log(`[prerender-seo] Generated ${publicSeoRoutes.length} public pages and ${publicSeoRoutes.length + 1} sitemap URLs`);
  } finally {
    await vite.close();
  }
}

main();
