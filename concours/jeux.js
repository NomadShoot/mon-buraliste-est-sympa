/* Les jeux, leurs variantes, leurs règles et leurs réglages.
   Pour ajouter un jeu ou une variante, il suffit de compléter JEUX. */
(function (racine) {
const X01 = (d, sortie, nom, aide) => ({ nom, aide, p: { cible: 2 }, o: { depart: d, sortie, entree: 'libre' }, feuille: 'x01' });

const JEUX = {
  petanque: {
    nom: 'Pétanque', lieu: 'Terrain', lieux: 'terrains', partie: 'partie', points: 'points', couleur: '#b4610f',
    base: { cible: 13, exA: 13, exB: 7, duree: 45, lieux: 4, classement: 'victoires', departage: 'diff', nul: false, surnombre: true, rondes: 4 },
    feuille: 'menes',
    variantes: {
      doublette: { nom: 'Doublette', aide: '2 contre 2, 3 boules chacun', taille: 2 },
      triplette: { nom: 'Triplette', aide: '3 contre 3, 2 boules chacun', taille: 3, p: { duree: 55 } },
      tete: { nom: 'Tête-à-tête', aide: '1 contre 1, 3 boules chacun', taille: 1, p: { duree: 35 } },
      provencal: { nom: 'Jeu provençal', aide: 'La longue, but entre 15 et 21 m', taille: 2, p: { duree: 75, cible: 11, exA: 11 } },
      onze: { nom: 'Partie courte', aide: 'En 11 points, pour aller plus vite', taille: 2, p: { cible: 11, exA: 11, duree: 35 } },
      tir: { nom: 'Concours de tir', aide: 'Chacun tire, on classe les scores', taille: 1, format: 'place' }
    },
    regles: [
      ['Le but', 'Placer ses boules plus près du but (le cochonnet) que celles de l’autre équipe. La première équipe à 13 points gagne.'],
      ['Commencer', 'On tire au sort. L’équipe qui gagne trace un rond, lance le but entre 6 et 10 mètres, puis joue la première boule.'],
      ['À qui de jouer ?', 'L’équipe qui n’a pas le point rejoue, jusqu’à le reprendre ou ne plus avoir de boules. Ensuite, l’autre équipe joue ce qui lui reste.'],
      ['Compter une mène', 'Quand toutes les boules sont jouées, l’équipe la plus proche marque 1 point par boule mieux placée que la meilleure boule adverse. Elle relance le but.'],
      ['Combien de boules ?', 'En tête-à-tête et en doublette : 3 boules chacun. En triplette : 2 boules chacun.'],
      ['Jeu provençal', 'Le but est lancé entre 15 et 21 mètres. On fait un pas pour pointer et trois pas d’élan pour tirer.']
    ]
  },
  belote: {
    nom: 'Belote', lieu: 'Table', lieux: 'tables', partie: 'partie', points: 'points', couleur: '#1d6b46',
    base: { cible: 0, exA: 1000, exB: 0, duree: 45, lieux: 4, classement: 'points', departage: 'diff', nul: true, surnombre: false, rondes: 4 },
    feuille: 'belote',
    variantes: {
      classique: { nom: 'Belote classique', aide: 'Avec la carte retournée', taille: 2, o: { mode: 'classique', donnes: 12, objectif: 0, capot: 252, annonces: false } },
      coinche: { nom: 'Coinche / contrée', aide: 'Avec enchères, on peut contrer', taille: 2, p: { exA: 1500, duree: 55 }, o: { mode: 'coinche', donnes: 12, objectif: 0, compte: 'faits', arrondi: true, annonces: false } },
      moderne: { nom: 'Coinche sans-atout, tout-atout', aide: 'La coinche avec toutes les couleurs', taille: 2, p: { exA: 1500, duree: 55 }, o: { mode: 'coinche', donnes: 12, objectif: 0, compte: 'faits', arrondi: true, annonces: true } },
      annonces: { nom: 'Belote à annonces', aide: 'Tierce, cinquante, cent, carrés', taille: 2, o: { mode: 'classique', donnes: 12, objectif: 0, capot: 252, annonces: true } },
      mille: { nom: 'Partie en 1 000 points', aide: 'La première équipe à 1 000 gagne', taille: 2, p: { cible: 1000, duree: 60, classement: 'victoires', nul: false }, o: { mode: 'classique', donnes: 0, objectif: 1000, capot: 252, annonces: false } },
      deux: { nom: 'Belote à deux', aide: '1 contre 1', taille: 1, p: { duree: 30 }, o: { mode: 'classique', donnes: 12, objectif: 0, capot: 252, annonces: false } }
    },
    regles: [
      ['Le but', 'Avec son partenaire assis en face, faire plus de points que l’autre équipe en gagnant des plis. On joue avec 32 cartes.'],
      ['Distribuer', '3 cartes puis 2 à chacun, et on retourne la suivante. Chacun à son tour prend cette couleur comme atout, ou passe. Au deuxième tour, on peut choisir une autre couleur. Puis on complète à 8 cartes.'],
      ['Jouer', 'On doit fournir la couleur demandée. Si on ne peut pas, on coupe à l’atout, sauf si son partenaire est maître. À l’atout, on doit monter si on peut.'],
      ['Valeur à l’atout', 'Valet 20, neuf 14, as 11, dix 10, roi 4, dame 3, huit et sept 0.'],
      ['Valeur hors atout', 'As 11, dix 10, roi 4, dame 3, valet 2, neuf, huit et sept 0.'],
      ['Compter une donne', 'Le dernier pli vaut 10 points de plus (dix de der), soit 162 en tout. Si les preneurs font moins que la défense, ils sont dedans et la défense prend tout.'],
      ['Belote et rebelote', 'Roi et dame d’atout dans la même main : 20 points, gardés même si on est dedans.'],
      ['Coinche', 'On annonce un contrat de 80 à 160, ou capot. L’adversaire peut contrer (coincher), et le preneur surcontrer.']
    ]
  },
  flechettes: {
    nom: 'Fléchettes', lieu: 'Cible', lieux: 'cibles', partie: 'match', points: 'manches', couleur: '#b3151b',
    base: { cible: 2, exA: 2, exB: 0, duree: 20, lieux: 2, classement: 'victoires', departage: 'diff', nul: false, surnombre: false, rondes: 4 },
    feuille: 'plusun',
    variantes: {
      301: { ...X01(301, 'libre', '301', 'Le plus simple pour débuter'), taille: 1, p: { cible: 2, duree: 15 } },
      501: { ...X01(501, 'double', '501 double out', 'Le classique, finir sur un double'), taille: 1, p: { cible: 2, duree: 20 } },
      '501s': { ...X01(501, 'libre', '501 sortie simple', 'Le 501 sans obligation de double'), taille: 1, p: { cible: 2, duree: 20 } },
      701: { ...X01(701, 'double', '701 en équipe', '2 contre 2, chacun son tour'), taille: 2, p: { cible: 2, duree: 30 } },
      cricket: { nom: 'Cricket', aide: 'Fermer du 15 au 20 et la bulle', taille: 1, feuille: 'cricket', o: { coupe: false }, p: { duree: 25 } },
      cut: { nom: 'Cricket cut-throat', aide: 'Les points vont à l’adversaire', taille: 1, feuille: 'cricket', o: { coupe: true }, p: { duree: 25 } },
      horloge: { nom: 'Tour de l’horloge', aide: 'Toucher de 1 à 20 dans l’ordre', taille: 1, p: { duree: 15 } },
      halve: { nom: 'Halve-it', aide: 'Cible manquée, score divisé par 2', taille: 1, p: { duree: 15 } },
      killer: { nom: 'Killer', aide: 'Tous ensemble, le dernier en vie gagne', taille: 1, format: 'place' },
      shanghai: { nom: 'Shanghai', aide: 'Tous ensemble, 7 numéros à viser', taille: 1, format: 'place' },
      volee: { nom: 'Meilleur score', aide: 'Tous ensemble, le plus de points gagne', taille: 1, format: 'place' }
    },
    regles: [
      ['La cible', 'Centre de la cible à 1,73 m du sol. On lance à 2,37 m de la face de la cible. Chacun lance 3 fléchettes, puis c’est à l’autre.'],
      ['Les points', 'Le petit anneau extérieur compte double, l’anneau du milieu compte triple. Le centre vaut 25, et 50 en plein milieu.'],
      ['301, 501, 701', 'On part de ce nombre et on descend exactement à zéro. Si on dépasse, le tour ne compte pas.'],
      ['Double out', 'La dernière fléchette doit être dans un double (ou en plein centre). Rester à 1 ne compte pas non plus.'],
      ['Cricket', 'On vise 15, 16, 17, 18, 19, 20 et le centre. Trois touches ferment un numéro. Tant que l’adversaire ne l’a pas fermé, chaque touche en plus rapporte des points. Il faut tout fermer et avoir au moins autant de points.'],
      ['Cut-throat', 'Comme le cricket, mais les points vont à l’adversaire. Le plus petit score gagne.'],
      ['Tour de l’horloge', 'Toucher 1, puis 2, et ainsi de suite jusqu’à 20. Le premier arrivé gagne.'],
      ['Halve-it', 'À chaque tour, une cible imposée. Si aucune fléchette ne la touche, le score est divisé par deux.'],
      ['Killer', 'Chacun a son numéro et 3 vies. On touche le double de son numéro pour devenir killer, puis les doubles des autres pour leur retirer des vies.'],
      ['Shanghai', 'On vise le 1 au premier tour, le 2 au deuxième, jusqu’au 7. Simple, double et triple dans le même tour : victoire immédiate.']
    ]
  },
  autre: {
    nom: 'Autre jeu', lieu: 'Table', lieux: 'tables', partie: 'partie', points: 'points', couleur: '#44546a',
    base: { cible: 0, exA: 1, exB: 0, duree: 20, lieux: 2, classement: 'victoires', departage: 'diff', nul: false, surnombre: false, rondes: 4 },
    feuille: 'plusun',
    variantes: {
      babyfoot: { nom: 'Baby-foot', aide: '2 contre 2, en 10 buts', taille: 2, p: { cible: 10, exA: 10, exB: 5, duree: 12 } },
      billard: { nom: 'Billard', aide: '1 contre 1, en manches', taille: 1, p: { cible: 2, exA: 2, duree: 25 } },
      tarot: { nom: 'Tarot', aide: 'On classe les scores à la fin', taille: 1, format: 'place' },
      poker: { nom: 'Poker (classement)', aide: 'On note l’ordre d’arrivée', taille: 1, format: 'place' },
      quiz: { nom: 'Quiz', aide: 'On classe les scores à la fin', taille: 1, format: 'place' },
      libre: { nom: 'Jeu libre', aide: 'À vous de choisir', taille: 1 }
    },
    regles: [['Jeu libre', 'Choisissez le nom, le nombre de points et la formule dans les réglages. L’appli s’occupe du tirage et du classement.']]
  }
};

const FORMATS = {
  rondes: { nom: 'Tout le monde joue', court: 'Parties', aide: 'Chacun fait le même nombre de parties, puis on classe. Personne n’est éliminé.' },
  poules: { nom: 'Poules puis finales', court: 'Poules', aide: 'Des petits groupes, puis les meilleurs jouent quarts, demies et finale.' },
  elimination: { nom: 'Élimination directe', court: 'Tableau', aide: 'Celui qui perd sort, ou va en consolante. Le plus rapide.' },
  championnat: { nom: 'Tous contre tous', court: 'Championnat', aide: 'Chacun rencontre tous les autres. Idéal jusqu’à 6 équipes.' },
  place: { nom: 'Classement direct', court: 'Classement', aide: 'Pas de matchs : vous notez l’ordre d’arrivée ou le score de chacun.' }
};

const duel = p => p.format !== 'place';
const qualif = p => p.format === 'rondes' || p.format === 'poules' || p.format === 'championnat';
/* g : s = simple (toujours visible), a = avancé ; v : verrouillé une fois lancé */
const CHAMPS = [
  { k: 'rondes', l: 'Parties par équipe', t: 'n', min: 1, max: 20, g: 's', si: p => p.format === 'rondes' },
  { k: 'taillePoule', l: 'Équipes par poule', t: 'n', min: 3, max: 8, g: 's', v: 1, si: p => p.format === 'poules' && p.typePoule !== 'barrage' },
  { k: 'qualifies', l: 'Qualifiés par poule', t: 'n', min: 1, max: 4, g: 's', v: 1, si: p => p.format === 'poules' && p.typePoule !== 'barrage' },
  { k: 'finale', l: 'Finales à la fin', t: 'c', g: 's', num: 1, c: [[0, 'Sans finales'], [2, 'Finale à 2'], [4, 'Demies et finale (4)'], [8, 'Quarts, demies, finale (8)'], [16, 'À partir des huitièmes (16)']], si: (p, c) => (p.format === 'rondes' || p.format === 'championnat') && !c.tournante },
  { k: 'lieux', l: 'Nombre de {lieux}', t: 'n', min: 1, max: 64, g: 's', si: duel },
  { k: 'cible', l: 'Partie en … {points}', t: 'n', min: 0, max: 5000, g: 'a', aide: '0 = pas de limite', si: duel },
  { k: 'duree', l: 'Durée moyenne (min)', t: 'n', min: 1, max: 240, g: 'a', aide: 'Sert à estimer l’heure de fin', si: duel },
  { k: 'chrono', l: 'Partie au temps (min)', t: 'n', min: 0, max: 240, g: 'a', aide: '0 = sans chrono', si: duel },
  { k: 'tirage', l: 'Tirage des parties', t: 'c', g: 'a', c: [['hasard', 'Au hasard, sans se rejouer'], ['niveau', 'Selon le classement (système suisse)']], si: (p, c) => p.format === 'rondes' && !c.tournante },
  { k: 'typePoule', l: 'Type de poules', t: 'c', g: 'a', v: 1, c: [['tous', 'Tous contre tous'], ['barrage', 'Poules de 4 avec barrage (pétanque)']], si: p => p.format === 'poules' },
  { k: 'retour', l: 'Matchs aller et retour', t: 'b', g: 'a', v: 1, si: p => p.format === 'championnat' || (p.format === 'poules' && p.typePoule !== 'barrage') },
  { k: 'consolante', l: 'Consolante pour les perdants', t: 'b', g: 'a', v: 1, si: p => p.format === 'poules' || p.format === 'elimination' },
  { k: 'petite', l: 'Match pour la 3e place', t: 'b', g: 'a', v: 1, si: p => p.format === 'poules' || p.format === 'elimination' || (duel(p) && p.finale > 2) },
  { k: 'classement', l: 'On classe d’abord sur', t: 'c', g: 'a', c: [['victoires', 'Les victoires'], ['points', 'Le total des points marqués']], si: qualif },
  { k: 'departage', l: 'En cas d’égalité', t: 'c', g: 'a', c: [['diff', 'La différence de points'], ['confrontation', 'Le match entre eux'], ['buchholz', 'La force des adversaires (Buchholz)']], si: p => qualif(p) && p.classement === 'victoires' },
  { k: 'nul', l: 'Match nul autorisé', t: 'b', g: 'a', si: p => qualif(p) && !(p.format === 'poules' && p.typePoule === 'barrage') },
  { k: 'exA', l: 'Points gagnés si exempt', t: 'n', min: 0, max: 5000, g: 'a', aide: 'Quand le nombre est impair', si: p => p.format === 'rondes' },
  { k: 'exB', l: 'Points encaissés si exempt', t: 'n', min: 0, max: 5000, g: 'a', si: p => p.format === 'rondes' },
  { k: 'surnombre', l: 'Compléter avec un joueur en plus', t: 'b', g: 'a', aide: 'Un 3 contre 2 plutôt qu’un exempt', si: (p, c) => p.format === 'rondes' && c.tournante }
];
const OPTIONS = [
  { k: 'depart', l: 'Départ', t: 'c', num: 1, c: [[301, '301'], [501, '501'], [701, '701'], [901, '901'], [1001, '1001']] },
  { k: 'entree', l: 'Entrée', t: 'c', c: [['libre', 'Libre'], ['double', 'Sur un double (double in)']] },
  { k: 'sortie', l: 'Sortie', t: 'c', c: [['libre', 'Libre'], ['double', 'Sur un double (double out)'], ['master', 'Double ou triple (master out)']] },
  { k: 'coupe', l: 'Cut-throat (points à l’adversaire)', t: 'b' },
  { k: 'mode', l: 'Façon de prendre', t: 'c', c: [['classique', 'Carte retournée'], ['coinche', 'Enchères (coinche)']] },
  { k: 'donnes', l: 'Donnes par partie', t: 'n', min: 0, max: 60, aide: '0 = jouer jusqu’à un score' },
  { k: 'objectif', l: 'Ou partie en … points', t: 'n', min: 0, max: 5000, aide: '0 = pas de limite' },
  { k: 'compte', l: 'Compte des points', t: 'c', c: [['faits', 'Points faits + contrat'], ['demandes', 'Contrat seulement']], si: o => o.mode === 'coinche' },
  { k: 'arrondi', l: 'Arrondir à la dizaine', t: 'b', si: o => o.mode === 'coinche' },
  { k: 'capot', l: 'Valeur du capot', t: 'c', num: 1, c: [[252, '252 points'], [162, '162 points']], si: o => o.mode === 'classique' },
  { k: 'annonces', l: 'Compter les annonces', t: 'b' }
];
const BASE = { format: 'rondes', rondes: 4, tirage: 'hasard', classement: 'victoires', departage: 'diff', taillePoule: 4, qualifies: 2, typePoule: 'tous', finale: 0, consolante: true, petite: true, lieux: 4, cible: 0, nul: false, exA: 1, exB: 0, duree: 30, chrono: 0, retour: false, surnombre: false };

const X = { JEUX, FORMATS, CHAMPS, OPTIONS, BASE };
if (typeof module !== 'undefined') module.exports = X; else racine.Jeux = X;
})(this);
