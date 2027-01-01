/* Toujours demander au serveur si le fichier a changé (cache: 'no-cache'), sinon le navigateur garde l'ancien dix minutes.
   Réseau d'abord, copie locale si le réseau manque : l'appli marche aussi au bord du terrain. */
const C = 'espace-v61';
const BASE = ['./', 'index.html', 'style.css', 'jeux.js', 'moteur.js', 'marque.js', 'qrcode.js', 'bar.js', 'sauve.js', 'app.js', 'amis-accueil.js', 'plus.js', 'plus.css', 'poker.html', 'poker.js', 'poker.css', 'belote.html', 'belote.js', 'belote-moteur.js', 'belote.css', 'cartes/CV.webp', 'cartes/CD.webp', 'cartes/CR.webp', 'cartes/KV.webp', 'cartes/KD.webp', 'cartes/KR.webp', 'cartes/PV.webp', 'cartes/PD.webp', 'cartes/PR.webp', 'cartes/TV.webp', 'cartes/TD.webp', 'cartes/TR.webp', 'cartes/filigrane.webp', 'avatars/0.webp', 'avatars/1.webp', 'avatars/2.webp', 'avatars/3.webp', 'avatars/4.webp', 'avatars/5.webp', 'avatars/6.webp', 'avatars/7.webp', 'avatars/8.webp', 'avatars/9.webp', '../polices/polices.css', '../polices/work.woff2', '../polices/zilla-600.woff2', '../polices/alfa.woff2', '../polices/barlow-600.woff2', '../polices/barlow-700.woff2', '../logo.webp', '../pelican.webp', '../rafraichir.js', '../visite.js', 'icone-192.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(BASE.map(u => new Request(u, { cache: 'no-cache' }))))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('espace-') && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok || r.type === 'opaque') { const k = r.clone(); caches.open(C).then(c => c.put(e.request, k)).catch(() => {}); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || Response.error())));
});
