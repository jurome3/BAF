const CACHE_VERSION = 'baf-cartoes-v1.2.1';
const STATIC_CACHE = `${CACHE_VERSION}-static`;
const RUNTIME_CACHE = `${CACHE_VERSION}-runtime`;

const APP_SHELL_URLS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icon.svg',
  '/favicon-16x16.png',
  '/favicon-32x32.png',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/pwa-maskable-192x192.png',
  '/pwa-maskable-512x512.png',
  '/apple-touch-icon.png',
  '/assets/card-bg-waves.webp',
  '/assets/card-bg-rosette.webp',
  '/assets/brigada-seal-base.webp',
  '/assets/commander-stamp.webp',
  '/assets/gb-coat-of-arms.webp',
  '/assets/gb-coat-of-arms-clean.png',
  '/assets/portraits/director.webp',
  '/assets/portraits/inspector.webp',
  '/assets/portraits/officer.webp',
  '/assets/portraits/chief.webp',
];

const BYPASS_HOSTS = [
  'supabase.co',
  'generativelanguage.googleapis.com',
];

function isDevModuleRequest(url) {
  const path = url.pathname;
  return (
    path.startsWith('/node_modules/') ||
    path.startsWith('/@vite/') ||
    path.startsWith('/@react-refresh') ||
    path.startsWith('/@fs/') ||
    path.startsWith('/@id/') ||
    (path.startsWith('/src/') && /\.(tsx?|jsx?|css)(\?.*)?$/.test(path)) ||
    url.searchParams.has('v') ||
    url.searchParams.has('t')
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => {
      return Promise.allSettled(
        APP_SHELL_URLS.map((url) =>
          cache.add(new Request(url, { cache: 'reload' })).catch(() => undefined)
        )
      );
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => !key.startsWith(CACHE_VERSION))
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || typeof data !== 'object') return;

  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }

  if (data.type === 'WARM_CACHE' && Array.isArray(data.urls)) {
    event.waitUntil(
      caches.open(RUNTIME_CACHE).then((cache) =>
        Promise.allSettled(
          data.urls
            .filter((u) => {
              if (typeof u !== 'string' || !u.startsWith(self.location.origin)) return false;
              try {
                return !isDevModuleRequest(new URL(u));
              } catch {
                return false;
              }
            })
            .map((u) =>
              cache.match(u).then((hit) => (hit ? undefined : cache.add(u).catch(() => undefined)))
            )
        )
      )
    );
  }
});

async function networkFirstWithTimeout(request, timeoutMs = 3500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(request, { signal: controller.signal });
    clearTimeout(timer);
    if (response && response.ok) {
      const cache = await caches.open(RUNTIME_CACHE);
      cache.put(request, response.clone()).catch(() => undefined);
    }
    return response;
  } catch {
    clearTimeout(timer);
    const cached = await caches.match(request);
    if (cached) return cached;
    if (request.mode === 'navigate') {
      const fallback = await caches.match('/index.html');
      if (fallback) return fallback;
    }
    return new Response(
      JSON.stringify({
        offline: true,
        message: 'Sem ligação à rede. Os dados locais continuam disponíveis.',
      }),
      {
        status: 503,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      }
    );
  }
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(RUNTIME_CACHE);
  const cached = await cache.match(request);

  const networkPromise = fetch(request)
    .then((response) => {
      if (response && (response.ok || response.type === 'opaque')) {
        cache.put(request, response.clone()).catch(() => undefined);
      }
      return response;
    })
    .catch(() => undefined);

  if (cached) {
    return cached;
  }
  const networkResponse = await networkPromise;
  if (networkResponse) return networkResponse;

  return new Response('Offline', { status: 503 });
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (BYPASS_HOSTS.some((host) => url.hostname.includes(host))) {
    return;
  }

  // Never intercept or cache Vite dev server modules / pre-bundled deps
  if (url.origin === self.location.origin && isDevModuleRequest(url)) {
    return;
  }

  // Always network-first for HTML navigations and /api/
  if (
    request.mode === 'navigate' ||
    (url.origin === self.location.origin && url.pathname.startsWith('/api/'))
  ) {
    event.respondWith(networkFirstWithTimeout(request, 3500));
    return;
  }

  if (
    url.origin === self.location.origin ||
    url.hostname === 'fonts.googleapis.com' ||
    url.hostname === 'fonts.gstatic.com'
  ) {
    event.respondWith(staleWhileRevalidate(request));
  }
});
