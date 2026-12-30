// Pomel : cache léger pour une ouverture rapide et un minimum hors ligne.
// Les fichiers de l'appli (hachés par Vite) sont servis depuis le cache ; la page et l'API passent toujours par le réseau.
const CACHE = 'pomel-s4-v2'; // v2 : les fichiers PokePom ont maintenant une version dans leur adresse
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['./', './favicon.svg', './manifest.webmanifest']).catch(() => {}))); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (/\/(assets|legacy|icons)\//.test(u.pathname)) {
    e.respondWith(caches.open(CACHE).then(async (c) => (await c.match(e.request)) || fetch(e.request).then((r) => { if (r.ok) c.put(e.request, r.clone()); return r; })));
    return;
  }
  if (e.request.mode === 'navigate') e.respondWith(fetch(e.request).then((r) => { caches.open(CACHE).then((c) => c.put('./', r.clone())); return r; }).catch(() => caches.match('./')));
});
// Notifications envoyées par le serveur, même site fermé
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data.json(); } catch {}
  e.waitUntil(self.registration.showNotification(d.title || 'Pomel', { body: d.body || 'Du nouveau pour toi.', icon: './icons/icon-192.png', badge: './icons/icon-192.png', tag: d.tag, data: { link: d.link } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const link = /^#\/[\w/-]*$/.test(e.notification.data?.link || '') ? e.notification.data.link : '#/accueil', url = new URL('./' + link, self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (l) => {
    const c = l.find((x) => x.url.startsWith(self.registration.scope));
    if (c) { await c.focus().catch(() => {}); c.postMessage({ go: link }); return; }
    return self.clients.openWindow(url);
  }));
});
