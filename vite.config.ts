import { defineConfig, type Plugin } from 'vite';

/**
 * Emits sw.js with the exact list of built files, so the service worker can
 * precache everything on first load and the game then runs fully offline.
 */
function offlineServiceWorker(): Plugin {
  return {
    name: 'offline-service-worker',
    apply: 'build',
    generateBundle(_options, bundle) {
      const files = Object.keys(bundle).filter((f) => !f.endsWith('.map'));
      const assets = ['./', './index.html', './favicon.svg', './manifest.webmanifest', ...files.map((f) => `./${f}`)];
      const version = files.filter((f) => f.startsWith('assets/')).sort().join('|');
      let hash = 0;
      for (const ch of version) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
      const source = `// Generated at build time — do not edit.
const CACHE = 'akr-${hash.toString(36)}';
const ASSETS = ${JSON.stringify([...new Set(assets)])};
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((hit) => hit || fetch(event.request).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(event.request, copy)); }
      return res;
    }).catch(() => caches.match('./index.html'))),
  );
});
`;
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

// `base: './'` keeps asset URLs relative so the build works on GitHub Pages
// sub-paths, Netlify, or straight from a folder.
export default defineConfig({
  base: './',
  build: { target: 'es2020' },
  plugins: [offlineServiceWorker()],
  test: {
    include: ['tests/unit/**/*.test.ts', 'tests/data/**/*.test.ts'],
    // The data tests check every prompt in a bank of thousands.
    testTimeout: 180_000,
  },
} as never);
