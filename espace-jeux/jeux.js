/* Les jeux, leurs variantes, leurs règles et leurs réglages.
   Pour ajouter un jeu ou une variante, il suffit de compléter JEUX.
   cache : variante retirée, gardée pour que les anciens concours s'ouvrent encore.
   Chaque règle vient des textes cités dans « sources ». VERIFIE : date du dernier contrôle.
   taille : joueurs par équipe d'habitude. equipes : toutes les tailles possibles, si le jeu en accepte plusieurs. */
(function (racine) {
const X01 = (d, sortie, nom, aide) => ({ nom, aide, p: { cible: 2 }, o: { depart: d, sortie, entree: 'libre' }, feuille: 'x01', equipes: [1, 2] });

const VERIFIE = '2026-12-31';
const JEUX = {
  petanque: {
    nom: 'Pétanque', lieu: 'Terrain', lieux: 'terrains', partie: 'partie', points: 'points', couleur: '#b4610f',
    base: { cible: 13, exA: 13, exB: 7, duree: 45, lieux: 4, classement: 'victoires', departage: 'diff', nul: false, surnombre: true, rondes: 4 },
    feuille: 'menes',
    variantes: {
      doublette: { nom: 'Doublette', aide: '2 contre 2, 3 boules chacun', taille: 2 },
      triplette: { nom: 'Triplette', aide: '3 contre 3, 2 boules chacun', taille: 3, p: { duree: 55 } },
      tete: { nom: 'Tête-à-tête', aide: '1 contre 1, 3 boules chacun', taille: 1, p: { duree: 35 } },
      provencal: { nom: 'Jeu provençal', aide: 'La longue, but entre 15 et 20 m', taille: 2, equipes: [2, 3], p: { duree: 120 } },
      onze: { nom: 'Partie courte', aide: 'En 11 points, permis en poules', taille: 2, equipes: [1, 2, 3], p: { cible: 11, exA: 11, duree: 35 } },
      tir: { nom: 'Concours de tir', aide: '20 tirs sur 5 ateliers, noté sur 100', taille: 1, format: 'place' }
    },
    regles: [
      ['Le but', 'Placer ses boules plus près du but (le cochonnet) que celles de l’autre équipe. La première équipe à 13 points gagne. En poules, on peut jouer en 11.'],
      ['Les équipes', 'Triplette : 3 contre 3, 2 boules chacun. Doublette : 2 contre 2, 3 boules chacun. Tête-à-tête : 1 contre 1, 3 boules chacun.'],
      ['Commencer', 'On tire au sort. L’équipe qui gagne pose un cercle de 50 cm, lance le but entre 6 et 10 mètres, puis joue la première boule. Les pieds restent dans le cercle jusqu’à ce que la boule touche le sol.'],
      ['But mal lancé', 'À partir du 1er janvier 2027, on n’a droit qu’à un essai. S’il est raté, l’autre équipe prend le but à son tour.'],
      ['À qui de jouer ?', 'L’équipe qui n’a pas le point rejoue, jusqu’à le reprendre ou ne plus avoir de boules. Ensuite, l’autre équipe joue ce qui lui reste. On a une minute par boule.'],
      ['Compter une mène', 'Quand toutes les boules sont jouées, l’équipe la plus proche marque 1 point par boule mieux placée que la meilleure boule adverse. Elle relance le but.'],
      ['Jeu provençal', 'En doublette ou en triplette, avec le but entre 15 et 20 mètres. On fait un pas pour pointer et trois pas pour tirer. Partie en 13 points, ou en 11 avant les demi-finales.'],
      ['Concours de tir', '5 ateliers, 4 tirs par atelier, à 6, 7, 8 et 9 mètres. Chaque tir vaut 0, 1, 3 ou 5 points, donc 100 points au plus.']
    ],
    sources: [
      ['Règlement officiel de pétanque 2027 (FIPJP)', 'https://www.ffpjp06.fr/wp-content/uploads/2026/12/FIPJP-Reglement-officiel-du-jeu-de-petanque-version-2027-FR.pdf'],
      ['Règlement du jeu provençal 2024 (FFPJP)', 'https://www.ffpjp.org/portail/images/2024/arbitrage/Reglement_Jeu_Provençal_2024.pdf'],
      ['Tir de précision 2025 (FIPJP)', 'https://www.fipjp.org/images/pdf/2025/tir-de-precision2025.pdf']
    ]
  },
  belote: {
    nom: 'Belote', lieu: 'Table', lieux: 'tables', partie: 'partie', points: 'points', couleur: '#1d6b46',
    base: { cible: 0, exA: 1000, exB: 0, duree: 45, lieux: 4, classement: 'points', departage: 'diff', nul: true, surnombre: false, rondes: 4 },
    feuille: 'belote',
    variantes: {
      classique: { nom: 'Belote classique', aide: 'Carte retournée, 12 donnes', taille: 2, o: { mode: 'classique', donnes: 12, objectif: 0, capot: 252, annonces: false } },
      coinche: { nom: 'Coinche / contrée', aide: 'Avec enchères, sans annonces', taille: 2, p: { exA: 1500, duree: 55 }, o: { mode: 'coinche', donnes: 12, objectif: 0, compte: 'faits', arrondi: true, annonces: false } },
      moderne: { nom: 'Coinche sans-atout, tout-atout', aide: 'La coinche avec toutes les couleurs', taille: 2, p: { exA: 1500, duree: 55 }, o: { mode: 'coinche', donnes: 12, objectif: 0, compte: 'faits', arrondi: true, annonces: true } },
      annonces: { nom: 'Belote à annonces', aide: 'Tierce, cinquante, cent, carrés', taille: 2, o: { mode: 'classique', donnes: 12, objectif: 0, capot: 252, annonces: true } },
      mille: { nom: 'Partie en 1 000 points', aide: 'La première équipe à 1 000 gagne', taille: 2, p: { cible: 1000, duree: 60, classement: 'victoires', nul: false }, o: { mode: 'classique', donnes: 0, objectif: 1000, capot: 252, annonces: false } },
      deux: { nom: 'Belote à deux', aide: '1 contre 1, en 501 points', taille: 1, p: { cible: 501, duree: 30, classement: 'victoires', nul: false, exA: 501 }, o: { mode: 'classique', donnes: 0, objectif: 501, capot: 252, annonces: false } }
    },
    regles: [
      ['Le but', 'À 4 joueurs, 2 contre 2, partenaires face à face. Il faut faire plus de points que l’autre équipe en gagnant des plis. On joue avec 32 cartes.'],
      ['Distribuer', '5 cartes à chacun, puis on retourne la suivante. Chacun à son tour prend cette couleur comme atout, ou passe. Au deuxième tour, on peut choisir une autre couleur. Puis on complète à 8 cartes.'],
      ['Jouer', 'On doit fournir la couleur demandée. Si on ne peut pas, on coupe à l’atout, sauf si son partenaire est maître. À l’atout, on doit monter si on peut.'],
      ['Valeur à l’atout', 'Valet 20, neuf 14, as 11, dix 10, roi 4, dame 3, huit et sept 0.'],
      ['Valeur hors atout', 'As 11, dix 10, roi 4, dame 3, valet 2, neuf, huit et sept 0.'],
      ['Compter une donne', 'Le dernier pli vaut 10 points de plus (dix de der), soit 162 en tout. Si les preneurs font moins que la défense, ils sont dedans et la défense marque 162. Tous les plis pour la même équipe, c’est le capot : 252 points.'],
      ['Égalité (litige)', 'La défense marque ses points. Ceux des preneurs vont à l’équipe qui gagne la donne suivante. À la dernière donne, chacun marque les siens.'],
      ['Belote et rebelote', 'Roi et dame d’atout dans la même main : 20 points, gardés même si on est dedans. Il faut le dire en jouant les deux cartes.'],
      ['Les annonces', 'Seulement si on les a prévues avant de jouer. Tierce 20, cinquante 50, cent 100. Carré de valets 200, de neufs 150, d’as, dix, rois ou dames 100. Si les preneurs sont dedans, leurs annonces vont à la défense.'],
      ['Coinche ou contrée', 'On annonce un contrat de 80 à 160, de 10 en 10, ou capot. L’adversaire peut coincher (contrer) : le contrat compte double. Le preneur peut surcoincher : il compte quatre fois. S’il est chuté, la défense marque 160 plus le contrat.'],
      ['Sans-atout et tout-atout', 'Variante de la coinche. Sans atout, l’as vaut 19, rien ne coupe et il n’y a pas de belote. Tout atout : valet 13, neuf 9, as 6, dix 5, roi 3, dame 2. Certaines tables comptent le valet 14 et la dame 1. Le total reste à 162.'],
      ['Belote à deux', 'Une adaptation à 1 contre 1, sans règlement officiel. Une partie des cartes se pose sur la table, moitié cachée, moitié visible. Les cartes gardent la même valeur. Mettez-vous d’accord sur la distribution avant de commencer.'],
      ['Gagner la partie', 'Hors concours, la feuille compte une partie en 1 001 points, sans limite de donnes : la première équipe qui les atteint gagne. La revanche se joue pareil. À une partie partout, la belle se joue en 1 500 points. Vous pouvez changer ces réglages sous la feuille.'],
      ['En concours', 'L’usage est de jouer 4 parties de 12 donnes et de classer sur le total des points.']
    ],
    sources: [
      ['Règles officielles de la belote (FF Belote)', 'https://www.ffbelote.org/wp-content/uploads/2016/01/regles-officielles-de-la-Belote-27-01-2016.pdf'],
      ['Belote avec ou sans annonces (FF Belote)', 'https://www.ffbelote.org/reglements-de-la-belote-avec-ou-sans-annonce/'],
      ['Règles de la belote contrée (FF Belote)', 'https://www.ffbelote.org/wp-content/uploads/2015/11/REGLES-DE-LA-BELOTE-CONTREE.pdf'],
      ['Le même texte de la belote contrée (La Ciotat)', 'https://www.laciotatentreprendre.fr/wp-content/uploads/2025/03/REGLES-DE-LA-BELOTE-CONTREE.pdf'],
      ['Exemple de règlement de concours (Pont-de-Claix)', 'https://www.pontdeclaix.fr/sites/default/files/2024-01/65a68d18ab985_rglementconcoursdebelote.pdf'],
      ['Belote à deux (Exoty)', 'https://exoty.com/regles-belote-a-2']
    ]
  },
  flechettes: {
    nom: 'Fléchettes', lieu: 'Cible', lieux: 'cibles', partie: 'match', points: 'manches', couleur: '#b3151b',
    base: { cible: 2, exA: 2, exB: 0, duree: 20, lieux: 2, classement: 'victoires', departage: 'diff', nul: false, surnombre: false, rondes: 4 },
    feuille: 'plusun',
    variantes: {
      301: { ...X01(301, 'libre', '301', 'Le plus simple pour débuter'), taille: 1, p: { cible: 2, duree: 15 } },
      501: { ...X01(501, 'double', '501 double out', 'Celui des compétitions, finir sur un double'), taille: 1, p: { cible: 2, duree: 20 } },
      '501s': { ...X01(501, 'libre', '501 sortie simple', 'Le 501 sans obligation de double'), taille: 1, p: { cible: 2, duree: 20 } },
      701: { ...X01(701, 'double', '701 en équipe', '2 contre 2, chacun son tour'), taille: 2, cache: true, p: { cible: 2, duree: 30 } },
      cricket: { nom: 'Cricket', aide: 'Fermer du 15 au 20 et le centre', taille: 1, equipes: [1, 2], feuille: 'cricket', o: { coupe: false }, p: { duree: 25 } },
      cut: { nom: 'Cricket cut-throat', aide: 'Les points vont à l’adversaire', taille: 1, cache: true, feuille: 'cricket', o: { coupe: true }, p: { duree: 25 } },
      horloge: { nom: 'Tour de l’horloge', aide: 'Toucher de 1 à 20 dans l’ordre', taille: 1, p: { cible: 1, exA: 1, duree: 15 } },
      halve: { nom: 'Halve-it', aide: 'Tous ensemble, cible manquée : score divisé par 2', taille: 1, format: 'place' },
      killer: { nom: 'Killer', aide: 'Tous ensemble, le dernier en vie gagne', taille: 1, format: 'place' },
      shanghai: { nom: 'Shanghai', aide: 'Tous ensemble, 7 numéros à viser', taille: 1, format: 'place' },
      volee: { nom: 'Count-up', aide: 'Tous ensemble, le plus de points en 8 tours', taille: 1, format: 'place' }
    },
    regles: [
      ['La cible', 'Centre de la cible à 1,73 m du sol. On lance à 2,37 m de la face de la cible. Chacun lance 3 fléchettes, puis c’est à l’autre.'],
      ['Seul ou à deux', 'On joue à 1 contre 1, ou en doublette à 2 contre 2. En doublette, l’équipe a un seul score et les partenaires lancent chacun leur tour.'],
      ['Les points', 'Le petit anneau extérieur compte double, l’anneau du milieu compte triple. Le centre vaut 25, et 50 en plein milieu.'],
      ['301 et 501', 'On part de ce nombre et on descend exactement à zéro. Si on dépasse, le tour ne compte pas. Les compétitions se jouent en 501, en plusieurs manches.'],
      ['Double out', 'La dernière fléchette doit être dans un double, ou en plein centre. Rester à 1 ne compte pas non plus. Pour débuter, on peut s’en passer.'],
      ['Cricket', 'On vise 15, 16, 17, 18, 19, 20 et le centre. Trois touches ferment un numéro. Tant que l’adversaire ne l’a pas fermé, chaque touche en plus rapporte des points. Il faut tout fermer et avoir au moins autant de points.'],
      ['Tour de l’horloge', 'Toucher 1, puis 2, et ainsi de suite jusqu’à 20. Le premier arrivé gagne.'],
      ['Halve-it', 'On choisit les cibles avant de commencer. À chaque tour, si aucune fléchette ne touche la cible, le score est divisé par deux. Le plus gros score gagne.'],
      ['Killer', 'Chacun lance une fléchette de sa mauvaise main pour avoir son numéro. On le touche pour gagner des vies : simple 1, double 2, triple 3. À 3 vies, on devient killer et on vise les numéros des autres pour leur en retirer. Le dernier en vie gagne.'],
      ['Shanghai', 'On vise le 1 au premier tour, le 2 au deuxième, jusqu’au 7. Le plus de points gagne. Simple, double et triple dans le même tour : victoire immédiate.'],
      ['Count-up', '8 tours de 3 fléchettes, tous les points s’ajoutent. Le plus gros total gagne.']
    ],
    sources: [
      ['Règlement sportif (FF Darts)', 'https://www.ffdarts.fr/wp-content/uploads/2023/10/Reglement-sportif-OF_V1.pdf'],
      ['Règles de jeu (World Darts Federation)', 'https://site.dartswdf.com/wp-content/uploads/2020/05/2018-02-28_WDF_Playing_and_Tournament_Rules_rev20.pdf'],
      ['Cricket (Wikipédia, en anglais)', 'https://en.wikipedia.org/wiki/Cricket_(darts)'],
      ['Killer (Darts Corner, en anglais)', 'https://www.dartscorner.co.uk/blogs/how-to/how-to-play-killer-darts'],
      ['Shanghai (DartCounter, en anglais)', 'https://dartcounter.net/games/shanghai'],
      ['Halve-it (Wikipédia, en anglais)', 'https://en.wikipedia.org/wiki/Halve_it'],
      ['Count-up (DARTSLIVE, en anglais)', 'https://www.dartslive.com/beginner/en/countup/index.html']
    ]
  },
  tarot: {
    nom: 'Tarot', lieu: 'Table', lieux: 'tables', partie: 'partie', points: 'points', couleur: '#2f4a8a',
    base: { cible: 0, exA: 1, exB: 0, duree: 60, lieux: 2, classement: 'points', departage: 'diff', nul: true, surnombre: false, rondes: 4 },
    feuille: 'plusun',
    variantes: {
      tables: { nom: 'Tarot à 4', aide: 'Chacun pour soi, par tables de 4', taille: 1, format: 'place' }
    },
    regles: [
      ['Le but', 'On joue avec 78 cartes, le plus souvent à 4. Celui qui prend joue seul contre les autres, le temps d’une donne. Il doit faire assez de points dans ses plis.'],
      ['Les trois bouts', 'Le 21 d’atout, le 1 d’atout (le petit) et l’excuse. Plus le preneur a de bouts dans ses plis, moins il lui faut de points : sans bout 56, avec un bout 51, avec deux 41, avec trois 36.'],
      ['Distribuer', 'À 4 : 18 cartes chacun, données 3 par 3, et 6 cartes au chien. On donne et on joue dans le sens inverse des aiguilles d’une montre.'],
      ['Les enchères', 'Chacun parle une seule fois, en commençant par le joueur à droite du donneur. Du plus petit au plus fort : prise (ou petite), garde, garde sans le chien, garde contre le chien. Si tout le monde passe, on redonne.'],
      ['Le chien', 'En prise et en garde, le preneur montre le chien, le prend, puis écarte 6 cartes : ni roi, ni bout, et un atout seulement s’il ne peut pas faire autrement. En garde sans, le chien reste caché et compte pour le preneur. En garde contre, il compte pour la défense.'],
      ['Jouer', 'On fournit la couleur demandée. Si on n’en a pas, on coupe à l’atout. À l’atout, on doit monter sur le plus fort déjà posé, si on peut. Sans la couleur ni atout, on joue ce qu’on veut.'],
      ['L’excuse', 'Elle se joue quand on veut et ne gagne pas le pli. Elle reste à son camp, qui donne une petite carte en échange. Jouée au dernier pli, elle passe à l’autre camp.'],
      ['Compter les cartes', 'Bout et roi 4,5. Dame 3,5. Cavalier 2,5. Valet 1,5. Les autres cartes 0,5. On compte deux par deux : un roi et une petite carte font 5, deux petites cartes font 1. Le jeu entier fait 91.'],
      ['La marque', 'On prend l’écart entre les points faits et les points à faire, on ajoute 25, puis on multiplie : prise par 1, garde par 2, garde sans par 4, garde contre par 6. Chaque défenseur donne ce total au preneur s’il gagne, ou le reçoit s’il chute. Le total de la table fait toujours zéro.'],
      ['Petit au bout', 'Le camp qui gagne le dernier pli avec le petit dedans marque 10 points, multipliés comme le contrat, même s’il perd la donne.'],
      ['Poignée', 'Avant de jouer sa première carte, on peut montrer ses atouts. À 4 : 10 atouts valent 20, 13 valent 30, 15 valent 40. La prime va au camp qui gagne la donne.'],
      ['Chelem', 'Faire tous les plis. Annoncé et réussi : 400. Réussi sans l’annoncer : 200. Annoncé et raté : 200 de moins. Si c’est la défense qui fait tous les plis, chaque défenseur reçoit 200.'],
      ['À 3', '24 cartes chacun, données 4 par 4, et 6 au chien. Poignées : 13, 15 ou 18 atouts. Le preneur marque deux fois le total. Un demi-point s’arrondit pour le camp qui gagne la donne.'],
      ['À 5', '15 cartes chacun et 3 au chien. Le preneur appelle un roi : celui qui l’a joue avec lui, sans le dire. Le preneur prend deux tiers du total, son partenaire un tiers. Si le roi est au chien ou dans sa main, il joue seul contre quatre. Poignées : 8, 10 ou 13 atouts.'],
      ['Petit sec', 'Un joueur qui a le petit pour seul atout, sans l’excuse, le dit avant les enchères. On montre son jeu et on redonne.']
    ],
    sources: [
      ['Règlement du tarot, donnes libres (FF Tarot)', 'https://fftarot.fr/assets/documents/ReglementFFT_DonnesLibres.pdf']
    ]
  },
  autre: {
    nom: 'Autre jeu', lieu: 'Table', lieux: 'tables', partie: 'partie', points: 'points', couleur: '#44546a',
    base: { cible: 0, exA: 1, exB: 0, duree: 20, lieux: 2, classement: 'victoires', departage: 'diff', nul: false, surnombre: false, rondes: 4 },
    feuille: 'plusun',
    variantes: {
      babyfoot: { nom: 'Baby-foot de bar', aide: 'Le premier à 10 buts', taille: 2, equipes: [1, 2], p: { cible: 10, exA: 10, exB: 5, duree: 12 } },
      babyfootc: { nom: 'Baby-foot compétition', aide: '3 manches gagnantes de 5 buts', taille: 2, equipes: [1, 2], p: { cible: 3, exA: 3, duree: 25 } },
      billard: { nom: 'Billard', aide: 'Blackball, en 2 manches gagnantes', taille: 1, equipes: [1, 2], p: { cible: 2, exA: 2, duree: 25 } },
      tarot: { nom: 'Tarot', aide: 'Chacun pour soi, par tables de 4', taille: 1, format: 'place', cache: true },
      poker: { nom: 'Poker (classement)', aide: 'On note l’ordre d’arrivée', taille: 1, format: 'place' },
      quiz: { nom: 'Quiz', aide: 'On classe les scores à la fin', taille: 1, equipes: [1, 2, 3, 4], format: 'place' },
      libre: { nom: 'Jeu libre', aide: 'À vous de choisir', taille: 1, equipes: [1, 2, 3, 4] }
    },
    regles: [
      ['Baby-foot', 'À 1 contre 1 ou 2 contre 2. Au bar, on joue le plus souvent en 10 buts. En compétition, il faut gagner 3 manches de 5 buts et les roulettes sont interdites. Celui qui encaisse remet la balle en jeu.'],
      ['Billard (blackball)', 'Chacun empoche les billes de sa couleur, puis la noire. Empocher la noire trop tôt fait perdre la partie. Après une faute, l’adversaire a un coup libre, puis il joue sa visite.'],
      ['Quiz et jeu libre', 'Choisissez le nom, les points et la formule dans les réglages. L’appli s’occupe du tirage et du classement.']
    ],
    sources: [
      ['Baby-foot, règles officielles et de bar', 'https://www.baby-foot.com/regles-baby-foot/'],
      ['Blackball International, règles 2024 (en anglais)', 'https://www.slideshare.net/slideshow/blackball-international-rules-2024-v1-pdf/270364087']
    ]
  }
};

const variantes = jeu => Object.entries(JEUX[jeu].variantes).filter(([, v]) => !v.cache);
const tailles = e => { const v = JEUX[e.jeu].variantes[e.variante]; return v.equipes || [v.taille]; };
/* Tailles d'équipe qui vont à toutes les épreuves d'un concours. Une épreuve sans match ne compte que s'il n'y a qu'elles.
   Liste vide : aucune équipe ne peut tout jouer, il faut changer de partenaires d'une partie à l'autre. */
function taillesCommunes(L) {
  const duels = L.filter(e => JEUX[e.jeu].variantes[e.variante].format !== 'place');
  return (duels.length ? duels : L).reduce((t, e) => t.filter(n => tailles(e).includes(n)), [1, 2, 3, 4]);
}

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
  { k: 'surnombre', l: 'Compléter avec un joueur en plus', t: 'b', g: 'a', aide: 'Un 3 contre 2 plutôt qu’un exempt', si: (p, c, e) => p.format === 'rondes' && c.tournante && e.jeu === 'petanque' }
];
const OPTIONS = [
  { k: 'depart', l: 'Départ', t: 'c', num: 1, c: [[301, '301'], [501, '501'], [701, '701']] },
  { k: 'entree', l: 'Entrée', t: 'c', c: [['libre', 'Libre'], ['double', 'Sur un double (double in)']] },
  { k: 'sortie', l: 'Sortie', t: 'c', c: [['libre', 'Libre'], ['double', 'Sur un double (double out)'], ['master', 'Double ou triple (master out)']] },
  { k: 'coupe', l: 'Cut-throat (points à l’adversaire)', t: 'b', si: o => o.coupe },
  { k: 'mode', l: 'Façon de prendre', t: 'c', c: [['classique', 'Carte retournée'], ['coinche', 'Enchères (coinche)']] },
  { k: 'donnes', l: 'Donnes par partie', t: 'n', min: 0, max: 60, aide: '0 = jouer jusqu’à un score' },
  { k: 'objectif', l: 'Ou partie en … points', t: 'n', min: 0, max: 5000, aide: '0 = pas de limite' },
  { k: 'compte', l: 'Compte des points', t: 'c', c: [['faits', 'Points faits + contrat'], ['demandes', 'Contrat seulement']], si: o => o.mode === 'coinche' },
  { k: 'arrondi', l: 'Arrondir à la dizaine', t: 'b', si: o => o.mode === 'coinche' },
  { k: 'annonces', l: 'Compter les annonces', t: 'b' }
];
const BASE = { format: 'rondes', rondes: 4, tirage: 'hasard', classement: 'victoires', departage: 'diff', taillePoule: 4, qualifies: 2, typePoule: 'tous', finale: 0, consolante: true, petite: true, lieux: 4, cible: 0, nul: false, exA: 1, exB: 0, duree: 30, chrono: 0, retour: false, surnombre: false };

const X = { JEUX, VERIFIE, variantes, tailles, taillesCommunes, FORMATS, CHAMPS, OPTIONS, BASE };
if (typeof module !== 'undefined') module.exports = X; else racine.Jeux = X;
})(this);
