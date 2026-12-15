import fs from 'node:fs';

const host = 'jawaafielts.com';
const key = '5ebbca1ea3ba10fa946d4c04e3963ef5';
const origin = `https://${host}`;
const keyLocation = `${origin}/${key}.txt`;
const sitemapLocation = `${origin}/sitemap.xml`;
const dryRun = process.argv.includes('--dry-run');

function extractUrls(xml) {
  const urls = [...xml.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)]
    .map((match) => new URL(match[1].replace(/&amp;/g, '&')))
    .filter((url) => url.origin === origin && !url.search && !url.hash)
    .filter((url) => !/^\/(admin|teacher|api)(\/|$)/.test(url.pathname))
    .map((url) => url.href);
  return [...new Set(urls)];
}

async function main() {
  if (dryRun) {
    const xml = fs.readFileSync(new URL('../frontend/dist/sitemap.xml', import.meta.url), 'utf8');
    console.log(`IndexNow dry run: ${extractUrls(xml).length} public URLs`);
    return;
  }

  const request = (url, options = {}) => fetch(url, {
    ...options,
    signal: AbortSignal.timeout(20000),
  });
  const keyResponse = await request(keyLocation);
  if (!keyResponse.ok || (await keyResponse.text()).trim() !== key) {
    throw new Error('Public IndexNow key is not deployed correctly');
  }
  const sitemapResponse = await request(sitemapLocation);
  if (!sitemapResponse.ok) throw new Error(`Sitemap HTTP ${sitemapResponse.status}`);
  const urls = extractUrls(await sitemapResponse.text());
  if (!urls.length || urls.length > 10000) throw new Error('Invalid sitemap URL count');

  const response = await request('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host, key, keyLocation, urlList: urls }),
  });
  if (![200, 202].includes(response.status)) {
    throw new Error(`IndexNow HTTP ${response.status}`);
  }
  console.log(`IndexNow received ${urls.length} URLs (HTTP ${response.status})`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
