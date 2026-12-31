/* Les jeux de tirage : une seule description, lue par la page, par l'action GitHub et par le serveur.
   n : numéros [combien, minimum, maximum]. s : numéro(s) en plus. jours : 0 = dimanche. h : heure du tirage à Paris. */
export const JEUX = {
  loto: { nom: 'Loto', n: [5, 1, 49], s: [1, 1, 10], sNom: 'Numéro Chance', jours: [1, 3, 6], h: '20:20' },
  euromillions: { nom: 'Euromillions', n: [5, 1, 50], s: [2, 1, 12], sNom: 'Étoiles', jours: [2, 5], h: '21:00' },
  eurodreams: { nom: 'EuroDreams', n: [6, 1, 40], s: [1, 1, 5], sNom: 'Numéro Dream', jours: [1, 4], h: '21:00' },
  crescendo: { nom: 'Crescendo', n: [10, 1, 25], lettre: 'Lettre', jours: [6], h: '19:00' },
  keno: { nom: 'Keno', n: [16, 1, 56], mult: 'Multiplicateur', jours: [0, 1, 2, 3, 4, 5, 6], h: '20:00' },
  joker: { nom: 'Joker+', chiffres: 7, jours: [0, 1, 2, 3, 4, 5, 6], h: '20:00' }
};
/* L'Amigo est à part : un tirage toutes les 5 minutes. On garde aujourd'hui et hier, sans notification. */
export const AMIGO = { nom: 'Amigo', n: [7, 1, 28], s: [5, 1, 28] };
const P = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
/* « 2026-12-29 21:42 » à l'heure de Paris */
export const paris = t => P.format(t);
/* Repère d'un tirage : date et heure, comparables comme du texte */
export const repere = (jeu, t) => t.d + ' ' + (t.h || JEUX[jeu].h);
/* Dernier tirage qui aurait déjà dû avoir lieu (hors tirages exceptionnels) */
export function attendu(jeu, maintenant = Date.now()) {
  const ici = paris(maintenant), j = JEUX[jeu];
  for (let i = 0; i < 8; i++) {
    const d = new Date(Date.parse(ici.slice(0, 10) + 'T12:00:00Z') - i * 864e5), r = d.toISOString().slice(0, 10) + ' ' + j.h;
    if (j.jours.includes(d.getUTCDay()) && r <= ici) return r;
  }
}
/* Vrai si plus d'un jour a passé depuis un tirage attendu qu'on n'a toujours pas : la page le dit au lieu de faire croire que c'est le dernier. */
export const enRetard = (jeu, t, maintenant = Date.now()) => repere(jeu, t) < attendu(jeu, maintenant - 864e5);
