/* Notifications des tirages. L'envoi est vide : on lit ici le résultat du jeu choisi, puis on l'affiche. */
importScripts('texte.js');
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => e.waitUntil((async () => {
  let titre = 'Résultats des tirages', corps = 'De nouveaux résultats sont arrivés.', jeu = '';
  try {
    const { serveur, jeu: j } = await (await (await caches.open('tirages-reglages')).match('reglages')).json(); jeu = j;
    const r = await (await fetch(serveur + '/resultats', { cache: 'no-store' })).json(), t = r.jeux[j][0];
    titre = `${Textes.noms[j]}, ${Textes.jour(t.d)}`; corps = Textes.resume(j, t);
  } catch (x) {}
  await self.registration.showNotification(titre, { body: corps, tag: 'tirage-' + jeu, icon: '../concours/icone-192.png', lang: 'fr', data: { url: './' + (jeu ? '#' + jeu : '') } });
})()));
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const u = new URL(e.notification.data.url, self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(L => L.length ? L[0].focus().then(c => c.navigate(u)).catch(() => self.clients.openWindow(u)) : self.clients.openWindow(u)));
});
