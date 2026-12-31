/* Compteur de visites anonyme. Il envoie deux choses : la page ouverte, et si on arrive d'ailleurs (une visite) ou d'une autre page du site.
   Ni cookie, ni identifiant, ni rien d'écrit sur le téléphone, sauf le refus d'être compté (confidentialite.html). Serveur : serveur-visites/. */
(function () {
  var SERVEUR = 'https://visites-monjaux.clyra-nomads.workers.dev/vu';
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) SERVEUR = 'http://localhost:8790/vu';
  else if (!/^(www\.)?monburalisteestsympa\.fr$/.test(location.hostname)) return;
  try { if (localStorage.getItem('monjaux-sans-compter')) return; } catch (e) {}
  if (navigator.webdriver && location.hostname !== 'localhost') return; // robots
  var n = performance.getEntriesByType ? performance.getEntriesByType('navigation')[0] : null;
  if (n && (n.type === 'reload' || n.type === 'back_forward')) return; // recharger ou revenir en arrière ne compte pas

  var neuve = true;
  try {
    var r = new URL(document.referrer);
    /* L'ancienne adresse /concours/ renvoie vers l'Espace jeux : c'est toujours la même arrivée */
    neuve = r.host !== location.host || (/^\/concours\//.test(r.pathname) && /^\/espace-jeux\//.test(location.pathname));
  } catch (e) {}

  function envoyer() {
    if (document.visibilityState !== 'visible') return; // page préparée d'avance par le navigateur, pas encore vue
    document.removeEventListener('visibilitychange', envoyer);
    fetch(SERVEUR, { method: 'POST', body: JSON.stringify({ page: location.pathname, neuve: neuve }), credentials: 'omit', keepalive: true }).catch(function () {});
  }
  document.addEventListener('visibilitychange', envoyer);
  envoyer();
})();
