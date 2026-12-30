/* Un tirage en toutes lettres, pour la page et pour les notifications */
self.Textes = {
  noms: { loto: 'Loto', euromillions: 'Euromillions', eurodreams: 'EuroDreams', crescendo: 'Crescendo', keno: 'Keno', joker: 'Joker+' },
  jour: (d, annee) => new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', ...(annee ? { year: 'numeric' } : {}) }).format(new Date(d + 'T12:00:00Z')).replace(/ 1 /, ' 1er '),
  joker: c => c[0] + ' ' + c.slice(1, 4) + ' ' + c.slice(4),
  resume(j, t) {
    const n = (t.n || []).join(' · ');
    return j === 'joker' ? this.joker(t.c) : j === 'loto' ? `${n}, numéro Chance ${t.s[0]}` : j === 'euromillions' ? `${n}, étoiles ${t.s.join(' et ')}` : j === 'eurodreams' ? `${n}, numéro Dream ${t.s[0]}`
      : j === 'crescendo' ? `Tirage de ${t.h.replace(':00', 'h')} : ${n}, lettre ${t.l}` : `${n}, multiplicateur ${t.m}`;
  },
  /* Le tirage à annoncer pour un jeu. Crescendo : seulement le dernier de la journée. */
  aAnnoncer: (j, L) => (L || []).find(t => j !== 'crescendo' || t.h === '19:00'),
  reperes(jeux) { return Object.fromEntries(Object.keys(this.noms).map(j => [j, (this.aAnnoncer(j, jeux[j]) || { d: '' }).d])); }
};
/* Choix gardé sur le téléphone, lisible par la page et par sw.js */
self.Reglages = {
  lire: async () => (await (await caches.open('tirages-reglages')).match('reglages')).json(),
  ecrire: async r => (await caches.open('tirages-reglages')).put('reglages', new Response(JSON.stringify(r)))
};
