/* Pour les applis installées avec l'ancienne adresse. Même liste que espace-jeux/sw.js, à tenir à jour avec elle. */
/* Réseau d'abord, copie locale si le réseau manque : l'appli marche aussi au bord du terrain. */
const C = 'concours-v52';
const BASE = ['./', 'index.html', 'poker.html', 'icone-192.png', '../espace-jeux/index.html', '../espace-jeux/style.css', '../espace-jeux/jeux.js', '../espace-jeux/moteur.js', '../espace-jeux/marque.js', '../espace-jeux/qrcode.js', '../espace-jeux/bar.js', '../espace-jeux/sauve.js', '../espace-jeux/app.js', '../espace-jeux/plus.js', '../espace-jeux/plus.css', '../espace-jeux/poker.html', '../espace-jeux/poker.js', '../espace-jeux/poker.css', '../espace-jeux/belote.html', '../espace-jeux/belote.js', '../espace-jeux/belote-moteur.js', '../espace-jeux/belote.css', '../polices/polices.css', '../polices/work.woff2', '../polices/zilla-600.woff2', '../polices/alfa.woff2', '../polices/barlow-600.woff2', '../polices/barlow-700.woff2', '../logo.webp', '../pelican.webp', '../rafraichir.js', '../visite.js', '../espace-jeux/icone-192.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(BASE.map(u => new Request(u, { cache: 'no-cache' }))))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('concours-') && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok || r.type === 'opaque') { const k = r.clone(); caches.open(C).then(c => c.put(e.request, k)).catch(() => {}); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || Response.error())));
});
