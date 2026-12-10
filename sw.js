// Solco offline: la pagina e i dati dalla rete quando c'è (così gli aggiornamenti arrivano),
// copertine, icone e caratteri dalla cache. L'audio passa sempre dalla rete.
const V = 'solco-477af5e790';
const CORE = ['./', 'index.html', 'data.json', 'local.js', 'manifest.json', 'icons/icon-180.png'];

self.addEventListener('install', e => {self.skipWaiting(); e.waitUntil(caches.open(V).then(c => c.addAll(CORE)))});
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())
));

self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || r.headers.has('range') || u.pathname.includes('/audio/')) return;
  const font = /fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (u.origin !== location.origin && !font) return;
  const fresh = r.mode === 'navigate' || /\.(html|json|js)$/.test(u.pathname) || u.pathname.endsWith('/');
  if (fresh && !font) {
    // senza passare dalla cache HTTP del telefono: un aggiornamento arriva alla prima apertura
    e.respondWith(fetch(r.mode === 'navigate' ? r.url : r, {cache: 'no-cache'}).then(res => {if (res.ok) {const cp = res.clone(); caches.open(V).then(c => c.put(r, cp))} return res})
      .catch(() => caches.match(r, {ignoreSearch: true}).then(m => m || caches.match('index.html'))));
  } else {
    e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => {if (res.ok || res.type === 'opaque') {const cp = res.clone(); caches.open(V).then(c => c.put(r, cp))} return res})));
  }
});
