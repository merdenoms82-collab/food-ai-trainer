/**
 * Keeps a copy of the app on the device, so it opens without a connection. It never sees the
 * kitchen, which stays in the browser's storage.
 *
 * The build fills in the version and the list of files. See scripts/service-worker-plugin.js.
 */
const VERSION = __VERSION__;
const FILES = __FILES__;

const APP_CACHE = `darsnest-app-${VERSION}`;
/** Pictures are kept by name across versions, so a new picture needs a new file name. */
const IMAGE_CACHE = 'darsnest-images';
/** On a weak connection the copy is shown after this long. */
const PATIENCE_MS = 4000;

const appRoot = new URL('./', self.location);

/** Stores the page and its files together, and only if they belong together. */
async function install() {
  const page = await fetch('./', { cache: 'reload' });
  const text = await page.clone().text();
  const scripts = FILES.filter((file) => /\.(js|css)$/.test(file));
  if (!page.ok || !scripts.every((file) => text.includes(file))) {
    throw new Error('The page and its files are from different versions');
  }
  const cache = await caches.open(APP_CACHE);
  await cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' })));
  await cache.put('./', page);
  await self.skipWaiting();
}

async function removeOldCaches() {
  const names = await caches.keys();
  const isOld = (name) =>
    name.startsWith('darsnest-') && name !== APP_CACHE && name !== IMAGE_CACHE;
  await Promise.all(names.filter(isOld).map((name) => caches.delete(name)));
  await self.clients.claim();
}

const fromAppCache = async (request) =>
  (await caches.open(APP_CACHE)).match(request, { ignoreVary: true });

/** The page comes from the network when there is one, so an update shows on the next visit. */
async function respondWithPage() {
  const network = fetch('./', { cache: 'no-cache' });
  const timeout = new Promise((resolve) => setTimeout(resolve, PATIENCE_MS));
  try {
    const response = await Promise.race([network, timeout]);
    if (response?.ok) return response;
  } catch {
    // No connection.
  }
  return (await fromAppCache('./')) ?? network;
}

async function respondWithFile(request) {
  const cached = (await fromAppCache(request)) ?? (await caches.match(request));
  if (cached) return cached;
  const response = await fetch(request);
  if (response.status === 200 && new URL(request.url).pathname.includes('/images/')) {
    const cache = await caches.open(IMAGE_CACHE);
    // A full disk only means the picture is fetched again next time.
    cache.put(request, response.clone()).catch(() => {});
  }
  return response;
}

self.addEventListener('install', (event) => event.waitUntil(install()));
self.addEventListener('activate', (event) => event.waitUntil(removeOldCaches()));
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const { origin, pathname } = new URL(request.url);
  if (request.method !== 'GET' || origin !== self.location.origin) return;
  if (request.mode !== 'navigate') {
    event.respondWith(respondWithFile(request));
  } else if ([appRoot.pathname, `${appRoot.pathname}index.html`].includes(pathname)) {
    event.respondWith(respondWithPage());
  }
});
