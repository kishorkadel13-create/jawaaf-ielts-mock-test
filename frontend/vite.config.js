import process from 'node:process'
import { defineConfig } from 'vite'
import { rm } from 'node:fs/promises'
import { existsSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { createReadingCoverManifest, watchReadingCoverDirectory } from './scripts/generate-reading-cover-manifest.mjs'
import { idpAssetsPlugin } from './scripts/generate-idp-assets.mjs'
import { generateSitemap } from './scripts/public-seo-routes.mjs'

const readingCoverManifestPlugin = () => {
  let coverWatcher;
  return {
    name: 'jawaaf-reading-cover-manifest',
    // Runs for `vite build` as well as `npm run build`, before Vite copies public assets.
    async configResolved() {
      await createReadingCoverManifest();
    },
    configureServer(server) {
      watchReadingCoverDirectory(() => {
        server.ws.send({ type: 'full-reload' });
      }).then((watcher) => { coverWatcher = watcher; });
      server.httpServer?.once('close', () => coverWatcher?.close());
    },
  };
};

// Local promotional source files must never be copied into a production build.
const excludeLocalGoodAnswersVideos = () => {
  let output;
  return {
    name: 'exclude-local-good-answers-videos',
    apply: 'build',
    configResolved(config) { output = resolve(config.root, config.build.outDir); },
    async closeBundle() {
      await Promise.all([
        'videos/instructor/ielts-writing.mp4',
        'videos/see-the-difference/ielts-reading.mp4',
      ].map(path => rm(resolve(output, path), { force: true })));
    },
  };
};

const publicSitemapPlugin = () => ({
  name: 'jawaaf-public-sitemap',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      if (req.url?.split('?')[0] !== '/sitemap.xml') return next();
      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res.end(generateSitemap());
    });
  },
});

// Each dev server owns its dependency cache. Parallel QA servers must not
// replace optimized modules that an already open browser is using.
const devCache = fileURLToPath(new URL('./node_modules/.vite-jawaaf-' + process.pid, import.meta.url))
process.once('exit', () => rmSync(devCache, { recursive: true, force: true }))

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  ...(command === 'serve' ? { cacheDir: devCache } : {}),
  define: {
    __HOOTY_ASSEMBLY_AVAILABLE__: JSON.stringify(
      ['body', 'head', 'left-wing', 'right-wing', 'feet', 'glasses', 'graduation-cap']
        .every(name => existsSync(new URL('./public/images/mascot/hooty/' + name + '.png', import.meta.url)))
    ),
  },
  plugins: [react(), publicSitemapPlugin(), readingCoverManifestPlugin(), idpAssetsPlugin(), excludeLocalGoodAnswersVideos()],
  server: {
    headers: {
      'Permissions-Policy': 'display-capture=(), picture-in-picture=(self "https://drive.google.com"), fullscreen=(self "https://drive.google.com")',
    },
    proxy: {
      '/api': {
        target: process.env.VITE_BACKEND_URL || 'http://127.0.0.1:5001',
        changeOrigin: true,
      },
      '/audio': {
        target: process.env.VITE_BACKEND_URL || 'http://127.0.0.1:5001',
        changeOrigin: true,
      },
    },
  },
  build: {
    manifest: true,
    cssCodeSplit: true,
    sourcemap: false,
    rollupOptions: {
      output: {
        chunkFileNames: (chunkInfo) => {
          const facadeModuleId = chunkInfo.facadeModuleId?.split('/').pop() || 'chunk'
          return `assets/${facadeModuleId}-[hash].js`
        },
      },
    },
  },
}))
