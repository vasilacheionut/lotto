const CACHE_VERSION = 'lotto90-v6';
const STATIC_CACHE = `${CACHE_VERSION}-static`;
const PAGES_CACHE = `${CACHE_VERSION}-pages`;
const DATA_CACHE = `${CACHE_VERSION}-data`;
const FONTS_CACHE = `${CACHE_VERSION}-fonts`;

const PRECACHE_STATIC = [
  '/offline.html',
  '/manifest.webmanifest',
  '/icon.svg',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/apple-touch-icon.png',
  '/assets/app.css',
  '/assets/pwa.js',
  '/assets/offline-engine.js',
  '/assets/matrice.js',
  '/assets/verifica.js',
  '/assets/table-controls.js',
  '/assets/i18n.js',
];

const PRECACHE_DATA = [
  '/data/ruote.json',
  '/data/numeri_lotto.json',
  '/data/storico.json',
];

const PRECACHE_PAGES = [
  '/',
  '/archivio',
  '/ruota',
  '/frequenze1',
  '/verifica',
  '/legenda',
  '/matrice',
  '/configura',
];

async function cacheUrlsSafely(cacheName, urls) {
  const cache = await caches.open(cacheName);
  await Promise.allSettled(
    urls.map(async (url) => {
      try {
        const res = await fetch(url, { credentials: 'same-origin', cache: 'reload' });
        if (res && res.ok) {
          await cache.put(url, res);
        }
      } catch {
        // Ignore individual failure so other resources still cache cleanly
      }
    })
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    Promise.all([
      cacheUrlsSafely(STATIC_CACHE, PRECACHE_STATIC),
      cacheUrlsSafely(DATA_CACHE, PRECACHE_DATA),
      cacheUrlsSafely(PAGES_CACHE, PRECACHE_PAGES),
    ]).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  const allowed = new Set([STATIC_CACHE, PAGES_CACHE, DATA_CACHE, FONTS_CACHE]);
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => !allowed.has(key))
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

function shouldBypass(url) {
  if (url.pathname.startsWith('/api/')) return true;
  if (url.pathname === '/firebase-applet-config.json') return true;
  if (url.pathname === '/sw.js') return true;
  if (
    url.hostname.includes('firebaseio.com') ||
    (url.hostname.includes('googleapis.com') && !url.hostname.startsWith('fonts.')) ||
    url.hostname.includes('identitytoolkit.') ||
    url.hostname.includes('securetoken.') ||
    url.hostname.includes('firebaseapp.com') ||
    (url.hostname.includes('gstatic.com') && !url.hostname.startsWith('fonts.'))
  ) {
    return true;
  }
  return false;
}

function getShellPath(pathname) {
  const clean = pathname.replace(/\.php$/i, '') || '/';
  if (clean === '/' || clean === '/index') return '/';
  if (clean === '/archivio') return '/archivio';
  if (clean === '/ruota') return '/ruota';
  if (/^\/frequenze[1-5]$/.test(clean)) return '/frequenze1';
  if (clean === '/verifica') return '/verifica';
  if (clean === '/legenda') return '/legenda';
  if (clean === '/matrice') return '/matrice';
  if (clean === '/configura') return '/configura';
  return clean;
}

async function markOfflineHtml(cachedResponse, originalPathname) {
  try {
    const html = await cachedResponse.text();
    const flag = `<script>window.__LOTTO_OFFLINE=true;window.__LOTTO_OFFLINE_PATH=${JSON.stringify(originalPathname)};</script>`;
    const injected = html.includes('</head>')
      ? html.replace('</head>', `${flag}</head>`)
      : `${flag}${html}`;
    const headers = new Headers(cachedResponse.headers);
    headers.set('Content-Type', 'text/html; charset=utf-8');
    headers.set('X-Lotto-Offline', '1');
    headers.delete('Content-Length');
    headers.delete('Content-Encoding');
    return new Response(injected, {
      status: 200,
      statusText: 'OK',
      headers,
    });
  } catch {
    return cachedResponse;
  }
}

async function serveOfflineNavigation(request, url) {
  const pagesCache = await caches.open(PAGES_CACHE);
  const shellPath = getShellPath(url.pathname);

  // 1) Try exact URL first (only if it has no query string mismatches), then shell HTML
  let cached = await pagesCache.match(request);
  if (!cached && url.search === '') {
    cached = await pagesCache.match(url.pathname);
  }
  if (!cached) {
    cached = await pagesCache.match(shellPath);
  }
  if (!cached) {
    cached = await pagesCache.match('/');
  }
  if (cached) {
    return markOfflineHtml(cached, url.pathname);
  }

  const offlineFallback = await caches.match('/offline.html');
  return (
    offlineFallback ||
    new Response('Offline', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    })
  );
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (shouldBypass(url)) return;

  // Google Fonts: Cache-first
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(
      caches.open(FONTS_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        try {
          const response = await fetch(request);
          if (response.ok || response.type === 'opaque') {
            cache.put(request, response.clone()).catch(() => {});
          }
          return response;
        } catch {
          return cached || Response.error();
        }
      })
    );
    return;
  }

  // Leave other cross-origin requests alone
  if (url.origin !== self.location.origin) return;

  // Offline JSON datasets: Cache-first with background refresh
  if (url.pathname.startsWith('/data/')) {
    event.respondWith(
      caches.open(DATA_CACHE).then(async (cache) => {
        const cached = await cache.match(url.pathname);
        if (cached) {
          // Opportunistically refresh in background when online
          fetch(url.pathname, { credentials: 'same-origin' })
            .then((res) => {
              if (res && res.ok) cache.put(url.pathname, res).catch(() => {});
            })
            .catch(() => {});
          return cached;
        }
        try {
          const response = await fetch(request);
          if (response.ok && response.type === 'basic') {
            cache.put(url.pathname, response.clone()).catch(() => {});
          }
          return response;
        } catch {
          return Response.error();
        }
      })
    );
    return;
  }

  // HTML navigations: Network-first, falling back to cached shell + offline engine
  const accept = request.headers.get('accept') || '';
  if (request.mode === 'navigate' || accept.includes('text/html')) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          // Cache only canonical query-less shell routes to prevent unbounded cache growth
          if (response.ok && response.type === 'basic' && !url.search) {
            const copy = response.clone();
            caches.open(PAGES_CACHE).then((cache) => cache.put(url.pathname, copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => serveOfflineNavigation(request, url))
    );
    return;
  }

  // Same-origin static assets (CSS/JS/icons):
  // - Exact URL cache hit: stale-while-revalidate
  // - Versioned ?v= miss: network-first so deploys never serve stale unversioned bundles online
  event.respondWith(
    caches.open(STATIC_CACHE).then(async (cache) => {
      const exactHit = await cache.match(request);
      const networkFetch = () =>
        fetch(request)
          .then((response) => {
            if (response.ok && response.type === 'basic') {
              cache.put(request, response.clone()).catch(() => {});
              if (url.pathname.startsWith('/assets/')) {
                cache.put(url.pathname, response.clone()).catch(() => {});
              }
            }
            return response;
          })
          .catch(async () => exactHit || (await cache.match(url.pathname)) || Response.error());

      if (exactHit) {
        networkFetch();
        return exactHit;
      }
      if (url.search && url.pathname.startsWith('/assets/')) {
        return networkFetch();
      }
      const pathHit = await cache.match(url.pathname);
      if (pathHit) {
        networkFetch();
        return pathHit;
      }
      return networkFetch();
    })
  );
});
