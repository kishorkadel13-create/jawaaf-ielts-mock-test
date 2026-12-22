import { defineConfig } from 'vite'
import { rm } from 'node:fs/promises'
import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { createReadingCoverManifest, watchReadingCoverDirectory } from './scripts/generate-reading-cover-manifest.mjs'
import { idpAssetsPlugin } from './scripts/generate-idp-assets.mjs'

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

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), readingCoverManifestPlugin(), idpAssetsPlugin(), excludeLocalGoodAnswersVideos()],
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
    cssCodeSplit: true,
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: (id) => {
          if (id.includes('node_modules')) {
            if (id.includes('react') || id.includes('react-dom') || id.includes('react-router-dom')) {
              return 'vendor';
            }
            if (id.includes('lucide-react') || id.includes('framer-motion')) {
              return 'ui';
            }
            if (id.includes('@supabase/supabase-js')) {
              return 'supabase';
            }
            if (id.includes('@tanstack/react-query') || id.includes('axios')) {
              return 'query';
            }
            if (id.includes('pdfjs-dist')) {
              return 'pdf';
            }
            if (id.includes('react-hook-form') || id.includes('@hookform/resolvers') || id.includes('zod')) {
              return 'form';
            }
          }
        },
        chunkFileNames: (chunkInfo) => {
          const facadeModuleId = chunkInfo.facadeModuleId?.split('/').pop() || 'chunk'
          return `assets/${facadeModuleId}-[hash].js`
        },
      },
    },
  },
})
