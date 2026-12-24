import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { SECTION_IDS } from './src/data/sections';

/** Emit real entry pages for known GitHub Pages routes and a fallback for unknown paths. */
function githubPagesEntries(): Plugin {
  return {
    name: 'github-pages-entries',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const index = bundle['index.html'];
      if (index?.type === 'asset') {
        const home = typeof index.source === 'string' ? index.source : new TextDecoder().decode(index.source);
        const html = home.replace(/<link rel="preload"[^>]*as="image"[^>]*>/g, '');
        for (const id of SECTION_IDS) {
          this.emitFile({ type: 'asset', fileName: id + '/index.html', source: html });
        }
        const fallback = html.replace('<head>', '<head><meta name="robots" content="noindex" />');
        this.emitFile({ type: 'asset', fileName: '404.html', source: fallback });
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), githubPagesEntries()],
  // The base path defaults to "/". The deploy workflow passes the Pages address with --base, e.g. /portfolio/
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
  },
});
