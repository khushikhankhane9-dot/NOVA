// Lets Nova be installed, and opens it when the connection drops.
// Newest files come from the internet first; the saved copy is only a fallback.
// Your data and logins go straight to Supabase and are never stored here.
const CACHE = 'nova-v1';
const LIBS = ['cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.add('./')).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('nova-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));

const save = (req, res) => { if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return res; };
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url), own = url.origin === location.origin;
  if (e.request.method !== 'GET' || (!own && !LIBS.includes(url.hostname))) return;
  if (e.request.mode === 'navigate') {   // the address can hold a one-time login code, so it is never saved
    e.respondWith(fetch(e.request).catch(() => caches.match('./')));
    return;
  }
  e.respondWith(own ? fetch(e.request, { cache: 'no-cache' }).then(r => save(e.request, r)).catch(async () => await caches.match(e.request) || Response.error())
    : caches.match(e.request).then(hit => hit || fetch(e.request).then(r => save(e.request, r))));
});
