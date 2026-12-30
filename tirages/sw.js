/* Notifications des tirages. L'envoi est vide : on lit ici les résultats des jeux cochés, et on affiche les nouveaux. */
importScripts('texte.js');
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => e.waitUntil((async () => {
  const montrer = (titre, body, jeu) => self.registration.showNotification(titre, { body, tag: 'tirage-' + jeu, icon: '../espace-jeux/icone-192.png', lang: 'fr', data: { url: './' + (jeu ? '#' + jeu : '') } });
  let neufs = 0;
  try {
    const g = await Reglages.lire(), { jeux } = await (await fetch(g.serveur + '/resultats', { cache: 'no-store' })).json();
    const L = g.jeux.map(j => [j, Textes.aAnnoncer(j, jeux[j])]).filter(([j, t]) => t && t.d > (g.vus[j] || ''));
    for (const [j, t] of L) { await montrer(`${Textes.noms[j]}, ${Textes.jour(t.d)}`, Textes.resume(j, t), j); neufs++; }
    await Reglages.ecrire({ ...g, vus: { ...g.vus, ...Textes.reperes(jeux) } });
  } catch (x) {}
  /* L'iPhone exige un message à chaque réveil */
  if (!neufs) await montrer('Résultats des tirages', 'Les derniers résultats de vos jeux sont sur la page.', '');
})()));
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const u = new URL(e.notification.data.url, self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(L => L.length ? L[0].focus().then(c => c.navigate(u)).catch(() => self.clients.openWindow(u)) : self.clients.openWindow(u)));
});
