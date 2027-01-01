import { defineConfig } from 'vite';
import { serviceWorker } from './scripts/service-worker-plugin.js';
import { OWNER } from './src/config.js';

/** Keeps search engines away until the site opens to everyone. */
const hideFromSearch = () => ({
  name: 'darsnest-hide-from-search',
  transformIndexHtml: () => [
    { tag: 'meta', attrs: { name: 'robots', content: 'noindex, nofollow' }, injectTo: 'head' },
  ],
});

export default defineConfig(({ command, mode }) => {
  const isPublic = mode === 'public';
  if (command === 'build' && isPublic && !Object.values(OWNER).every(Boolean)) {
    throw new Error('Fill in OWNER in src/config.js before building the public site.');
  }
  return {
    // Relative, so the site works at any address.
    base: './',
    // The recipes are most of the code, and every page needs them.
    build: { modulePreload: { polyfill: false }, chunkSizeWarningLimit: 700 },
    plugins: [!isPublic && hideFromSearch(), serviceWorker({ source: 'src/service-worker.js' })],
    test: { include: ['tests/unit/**/*.test.js'] },
  };
});
