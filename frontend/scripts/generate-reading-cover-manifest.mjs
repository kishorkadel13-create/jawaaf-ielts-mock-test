import { readdir, rename, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { watch } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND_ROOT = path.resolve(SCRIPT_DIR, '..');
export const READING_COVER_DIR = path.join(FRONTEND_ROOT, 'public/images/recently-asked/reading');
const MANIFEST_PATH = path.join(READING_COVER_DIR, 'manifest.json');
const IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.avif']);
const EXCLUDED_FILES = new Set([
  'Hooty reads the news.png',
  'Soft 3D open book with ribbon.png',
].map((filename) => filename.toLowerCase()));

// Preserve established editorial labels while new filenames receive generated labels.
const CUSTOM_LABELS = new Map([
  ['01-Spinning-Jenny.png', 'James Hargreaves and the Spinning Jenny'],
  ['02-Modern-Management.png', 'Modern Management'],
  ['03-Verbal-and-Nonverbal-Messages.png', 'Verbal and Nonverbal Messages'],
  ['04-Beaver-in-Britain.png', 'The Reintroduction of the Beaver to Britain'],
  ['05-Seaweed.png', 'Seaweed'],
  ['06-Thames-Tunnel.png', 'The Thames Tunnel'],
  ['07-Placebo-Effect.png', 'The Placebo Effect'],
  ['08-Travel-Books.png', 'Travel Books'],
  ['09-Dolphin-Sound.png', 'Dolphin Sound'],
  ['10-Development-of-Plastic.png', 'The Development of Plastic'],
  ['11-Yawning.png', 'Yawning'],
  ['12-Star-Performers.png', 'Star Performers'],
]);

export const getReadingCoverLabel = (filename) => CUSTOM_LABELS.get(filename)
  || filename
    .replace(/\.[^.]+$/, '')
    .replace(/^\d+[-_\s]*/, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export const createReadingCoverManifest = async () => {
  const filenames = await readdir(READING_COVER_DIR, { withFileTypes: true });
  const images = filenames
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name)
    .filter((filename) => IMAGE_EXTENSIONS.has(path.extname(filename).toLowerCase()))
    .filter((filename) => !EXCLUDED_FILES.has(filename.toLowerCase()))
    .filter((filename) => !/(^|[-_\s])(hero|banner|mascot|decorative|fallback|background)([-_.\s]|$)|hooty|open[-_\s]+book/i.test(filename))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }))
    .map((filename) => ({
      filename,
      label: getReadingCoverLabel(filename),
      url: `/images/recently-asked/reading/${encodeURIComponent(filename)}`,
    }));

  const temporaryPath = `${MANIFEST_PATH}.${randomUUID()}.tmp`;
  await writeFile(temporaryPath, `${JSON.stringify(images, null, 2)}\n`, 'utf8');
  await rename(temporaryPath, MANIFEST_PATH);
  return images;
};

export const watchReadingCoverDirectory = async (onUpdate = () => {}) => {
  await createReadingCoverManifest();
  let debounceTimer;
  let pollTimer;
  let watcher;
  let lastSignature = (await readdir(READING_COVER_DIR, { withFileTypes: true }))
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name)
    .sort()
    .join('\n');

  const refreshIfChanged = async () => {
    try {
      const entries = await readdir(READING_COVER_DIR, { withFileTypes: true });
      const signature = entries.filter((entry) => entry.isFile()).map((entry) => entry.name).sort().join('\n');
      if (signature === lastSignature) return;
      const images = await createReadingCoverManifest();
      lastSignature = signature;
      onUpdate(images);
    } catch (error) {
      console.error('[reading-cover-manifest] Regeneration failed:', error);
    }
  };
  const startPollingFallback = () => {
    if (pollTimer) return;
    console.warn('[reading-cover-manifest] Filesystem watcher unavailable; using 1s directory polling.');
    pollTimer = setInterval(refreshIfChanged, 1000);
  };

  try {
    watcher = watch(READING_COVER_DIR, { persistent: true }, () => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(refreshIfChanged, 120);
    });
    watcher.on('error', (error) => {
      console.warn('[reading-cover-manifest] Watcher failed; switching to polling:', error.message);
      watcher?.close();
      startPollingFallback();
    });
  } catch (error) {
    console.warn('[reading-cover-manifest] Watcher could not start:', error.message);
    startPollingFallback();
  }

  return {
    close() {
      clearTimeout(debounceTimer);
      if (pollTimer) clearInterval(pollTimer);
      watcher?.close();
    },
  };
};

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const images = await createReadingCoverManifest();
  console.log(`[reading-cover-manifest] Generated ${images.length} covers at ${MANIFEST_PATH}`);
  if (process.argv.includes('--watch')) {
    await watchReadingCoverDirectory((updatedImages) => {
      console.log(`[reading-cover-manifest] Updated: ${updatedImages.length} covers`);
    });
    console.log(`[reading-cover-manifest] Watching ${READING_COVER_DIR}`);
  }
}
