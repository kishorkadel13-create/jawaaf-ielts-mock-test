import process from 'node:process'
import { defineConfig } from 'vite'
import { rm } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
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

// https://vite.dev/config/
export default defineConfig({
  // Keep optimized dependencies isolated from config-less SSR and test servers.
  cacheDir: 'node_modules/.vite-jawaaf',
  define: {
    __HOOTY_ASSEMBLY_AVAILABLE__: JSON.stringify(
      ['body', 'head', 'left-wing', 'right-wing', 'feet', 'glasses', 'graduation-cap']
        .every(name => existsSync(new URL('./public/images/mascot/hooty/' + name + '.png', import.meta.url)))
    ),
  },
  plugins: [{
    name: 'isolate-browser-test-cache',
    config(config) {
      if (config.server?.port === 0) return { cacheDir: 'node_modules/.vite-browser-tests' }
    },
  }, react(), publicSitemapPlugin(), readingCoverManifestPlugin(), idpAssetsPlugin(), excludeLocalGoodAnswersVideos()],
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
    rolldownOptions: {
      output: {
        // Keep stable dependencies cacheable between application releases.
        codeSplitting: {
          groups: [
            { name: 'react-runtime', test: /node_modules\/(react|react-dom|scheduler)\// },
            { name: 'supabase', test: /node_modules\/@supabase\// },
          ],
        },
        chunkFileNames: (chunkInfo) => {
          if (['react-runtime', 'supabase'].includes(chunkInfo.name)) return 'assets/[name]-[hash].js'
          const facadeModuleId = chunkInfo.facadeModuleId?.split('/').pop() || 'chunk'
          return `assets/${facadeModuleId}-[hash].js`
        },
      },
    },
  },
})
