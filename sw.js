const CACHE_NAME = 'esmart10-pwa-v15';

self.addEventListener('install', function(event) {
  self.skipWaiting();
});

self.addEventListener('activate', function(event) {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', function(event) {
  // Network-first strategy: selalu ambil data terbaru, fallback ke cache jika offline
  if (event.request.method !== 'GET') return;
  if (event.request.url.indexOf('supabase.co') !== -1) return;
  event.respondWith(
    fetch(event.request).catch(function() {
      return caches.match(event.request);
    })
  );
});
