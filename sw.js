/*
 * Orça3D · service worker: deixa o app abrir sem internet depois da primeira visita.
 * - Arquivos do próprio site: busca na rede primeiro (sempre a versão nova) e guarda cópia;
 *   sem internet, usa a cópia.
 * - Fontes e leitor de imagens (Tesseract, de CDN): usa a cópia e atualiza por trás.
 * Ao mudar arquivos do app, aumente VERSION para limpar o cache antigo.
 */
const VERSION = 'orca3d-v5';
const SHELL = [
  '/',
  '/css/styles.css',
  '/js/parsers.js',
  '/js/files.js',
  '/js/ocr.js',
  '/js/pdf.js',
  '/js/app.js',
  '/js/vendor/jspdf.umd.min.js',
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/apple-touch-icon.png',
  '/icons/favicon-64.png',
];
const CDN = /^https:\/\/(cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com|tessdata\.projectnaptha\.com)\//;

self.addEventListener('install', event => {
  event.waitUntil(caches.open(VERSION).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function networkFirst(request) {
  const cache = await caches.open(VERSION);
  try {
    const response = await fetch(request);
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch (err) {
    const cached = await cache.match(request, { ignoreSearch: request.mode === 'navigate' });
    if (cached) return cached;
    // a Vercel redireciona /index.html para / (cleanUrls), então a página fica guardada como '/'
    if (request.mode === 'navigate') return cache.match('/');
    throw err;
  }
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(VERSION);
  const cached = await cache.match(request);
  const update = fetch(request)
    .then(response => { if (response.ok || response.type === 'opaque') cache.put(request, response.clone()); return response; })
    .catch(() => cached);
  return cached || update;
}

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin === self.location.origin) {
    event.respondWith(networkFirst(request));
  } else if (CDN.test(request.url)) {
    event.respondWith(staleWhileRevalidate(request));
  }
});
