// Bump this version whenever an app-shell file changes. Keep updates atomic:
// a new worker waits until existing tabs close instead of interrupting a timer.
const CACHE = 'dodado-shell-v36';
const SHELL = ['index.html', 'style.css', 'src/lib/stream_client.js', 'gis-init.js', 'app.js', 'pwa.js', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png'];
const shellURLs = SHELL.map(path => new URL(path, self.registration.scope).href);
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(shellURLs)));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith('dodado-shell-') && key !== CACHE)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  // Never cache credentials, API traffic, task data or unrelated repository files.
  const root = new URL(self.registration.scope);
  const isEntry = request.mode === 'navigate' &&
    (url.pathname === root.pathname || url.pathname === root.pathname + 'index.html');
  const key = isEntry ? new URL('index.html', root).href : url.href;
  if (!shellURLs.includes(key)) return;
  event.respondWith(caches.open(CACHE).then(async cache => {
    const cached = await cache.match(key);
    return cached || fetch(request);
  }));
});
