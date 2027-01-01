/* Belote classique à 4, 2 contre 2, selon les règles officielles de la FF Belote (version du 27.01.2016) :
   carte retournée, deux tours d'enchères, sans annonces, belote et rebelote, dix de der, capot à 252, litige.
   Ce fichier ne touche pas à l'écran : il sert à la page belote.html et aux tests (node tests/belote.test.js).
   Les sièges tournent dans le sens du jeu (inverse des aiguilles d'une montre) : 0 sud, 1 est, 2 nord, 3 ouest.
   Équipe 0 : sud et nord. Équipe 1 : est et ouest. Une carte = couleur + rang, par exemple « CV » : valet de cœur. */
(function (racine) {
'use strict';
const COULEURS = ['P', 'C', 'K', 'T'], RANGS = ['7', '8', '9', 'X', 'V', 'D', 'R', 'A'];
const NOMS = { P: 'pique', C: 'cœur', K: 'carreau', T: 'trèfle' };
const NOMS_R = { 7: 'Sept', 8: 'Huit', 9: 'Neuf', X: 'Dix', V: 'Valet', D: 'Dame', R: 'Roi', A: 'As' };
const O_AT = '78DRXA9V', O_HA = '789VDRXA';
const V_AT = { V: 20, 9: 14, A: 11, X: 10, R: 4, D: 3, 8: 0, 7: 0 }, V_HA = { A: 11, X: 10, R: 4, D: 3, V: 2, 9: 0, 8: 0, 7: 0 };
const PAQUET = COULEURS.flatMap(c => RANGS.map(r => c + r));
const force = (c, at) => (c[0] === at ? 100 + O_AT.indexOf(c[1]) : O_HA.indexOf(c[1]));
const valeur = (c, at) => (c[0] === at ? V_AT : V_HA)[c[1]];
const equipe = j => j & 1, suivant = j => (j + 1) % 4;
const nomCarte = c => NOMS_R[c[1]] + ' de ' + NOMS[c[0]];

/* Un hasard qu'on peut rejouer à l'identique (pour les tests) */
function hasard(graine) { let a = graine >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function melanger(L, rng) { for (let i = L.length - 1; i > 0; i--) { const k = Math.floor(rng() * (i + 1)); const t = L[i]; L[i] = L[k]; L[k] = t; } return L; }

/* Qui tient le pli : le plus fort atout, sinon la plus forte carte de la couleur demandée. Rend le rang dans le pli. */
function maitre(pli, at) {
  const dem = pli[0].c[0], f = c => (c[0] === at ? 100 + O_AT.indexOf(c[1]) : c[0] === dem ? O_HA.indexOf(c[1]) : -1);
  let g = 0; for (let i = 1; i < pli.length; i++) if (f(pli[i].c) > f(pli[g].c)) g = i;
  return g;
}
/* Les cartes qu'on a le droit de jouer (règles 5.2) */
function jouables(main, pli, at) {
  if (!pli.length) return main.slice();
  const dem = pli[0].c[0], atouts = main.filter(c => c[0] === at);
  let haut = -1; for (const x of pli) if (x.c[0] === at) haut = Math.max(haut, O_AT.indexOf(x.c[1]));
  const monter = () => { const h = atouts.filter(c => O_AT.indexOf(c[1]) > haut); return h.length ? h : atouts; };
  if (dem === at) return atouts.length ? monter() : main.slice();
  const fournir = main.filter(c => c[0] === dem); if (fournir.length) return fournir;
  if (pli.length >= 2 && maitre(pli, at) === pli.length - 2) return main.slice();
  return atouts.length ? monter() : main.slice();
}
/* La raison, en clair, pour laquelle une carte est refusée */
function pourquoi(main, pli, at, c) {
  if (jouables(main, pli, at).includes(c)) return '';
  const dem = pli[0].c[0];
  if (dem === at) return c[0] === at ? 'À l’atout, il faut monter quand on peut.' : 'Il faut fournir de l’atout (' + NOMS[at] + ').';
  if (main.some(x => x[0] === dem)) return 'Il faut fournir du ' + NOMS[dem] + '.';
  return c[0] === at ? 'Il faut surcouper : jouez un atout plus fort.' : 'Vous n’avez pas de ' + NOMS[dem] + ' : il faut couper à l’atout.';
}

/* ---------- les annonces (règlement FF Belote, VII), seulement si la partie est « avec annonces » ----------
   Carré : valets 200, neufs 150, as, dix, rois, dames 100. Cent : 5 cartes qui se suivent, 100. Cinquante : 4, 50. Tierce : 3, 20.
   Ordre des suites : 7 8 9 10 valet dame roi as. Une carte ne compte que pour une annonce. */
const O_SUITE = '789XVDRA', O_CARRE = 'DRXA9V', V_CARRE = { V: 200, 9: 150, A: 100, X: 100, R: 100, D: 100 };
const NOMS_ANN = { carre: 'Carré', cent: 'Cent', cinquante: 'Cinquante', tierce: 'Tierce' };
/* La force d'une annonce : carré, puis cent, cinquante, tierce ; à hauteur égale, celle d'atout passe devant. */
const rangAnnonce = (a, at) => (a.k === 'carre' ? 400 + 2 * O_CARRE.indexOf(a.h) : { cent: 300, cinquante: 200, tierce: 100 }[a.k] + 2 * O_SUITE.indexOf(a.h) + (a.s === at ? 1 : 0));
function annoncesMain(main, at) {
  const C = [];
  for (const r of O_CARRE) if (COULEURS.every(s => main.includes(s + r))) C.push({ k: 'carre', h: r, pts: V_CARRE[r], cartes: COULEURS.map(s => s + r) });
  for (const s of COULEURS) for (let n = 5; n >= 3; n--) for (let i = 0; i + n <= 8; i++) {
    const cartes = []; for (let k = i; k < i + n; k++) cartes.push(s + O_SUITE[k]);
    if (cartes.every(c => main.includes(c))) C.push({ k: n === 5 ? 'cent' : n === 4 ? 'cinquante' : 'tierce', h: O_SUITE[i + n - 1], s, pts: n === 5 ? 100 : n === 4 ? 50 : 20, cartes });
  }
  /* Huit cartes : deux annonces au plus. On garde ce qui rapporte le plus, sans carte comptée deux fois. */
  let mieux = [], note = -1; const R = a => rangAnnonce(a, at);
  const voir = L => { const n = L.reduce((t, a) => t + a.pts, 0) * 1000 + Math.max(...L.map(R)); if (n > note) { note = n; mieux = L; } };
  C.forEach((a, i) => { voir([a]); for (let k = i + 1; k < C.length; k++) if (!C[k].cartes.some(c => a.cartes.includes(c))) voir([a, C[k]]); });
  return mieux.slice().sort((a, b) => R(b) - R(a));
}
/* Qui marque ses annonces : le camp qui a la plus forte les marque toutes, l'autre aucune ; si les deux meilleures se valent, personne. */
function annoncer(mains, at) {
  const j = mains.map(m => annoncesMain(m, at)), haut = [-1, -1], pts = [0, 0];
  j.forEach((L, k) => { for (const a of L) haut[equipe(k)] = Math.max(haut[equipe(k)], rangAnnonce(a, at)); });
  const q = haut[0] < 0 && haut[1] < 0 ? -1 : haut[0] === haut[1] ? -2 : haut[0] > haut[1] ? 0 : 1;
  if (q >= 0) j.forEach((L, k) => { if (equipe(k) === q) for (const a of L) pts[q] += a.pts; });
  return { j, q, pts };
}

function nouvelle(o) { o = o || {}; return { v: 1, ann: !!o.ann, cible: o.cible || 1001, scores: [0, 0], litige: 0, donneur: o.donneur || 0, donnes: [], phase: 'attente' }; }

/* Distribuer : 3 puis 2 cartes à chacun en commençant à droite du donneur, puis on retourne la suivante. */
function donner(e, rng) {
  const p = melanger(PAQUET.slice(), rng), ordre = [1, 2, 3, 4].map(k => (e.donneur + k) % 4);
  let i = 0; e.mains = [[], [], [], []];
  for (const n of [3, 2]) for (const j of ordre) for (let k = 0; k < n; k++) e.mains[j].push(p[i++]);
  e.retourne = p[i++]; e.talon = p.slice(i);
  Object.assign(e, { phase: 'encheres', tour: 1, parle: ordre[0], passes: 0, preneur: -1, atout: '', pli: [], joues: [], pts: [0, 0], nb: [0, 0], dernier: null, belote: -1, dit: 0, an: null, anVu: null, ch: [{}, {}, {}, {}], res: null, aQui: -1, paroles: [] });
  return e;
}
/* Parler : 'passe', ou une couleur. Au premier tour, seulement celle de la retourne ; au second, une autre. */
function encherir(e, a) {
  if (e.phase !== 'encheres') throw new Error('Ce n’est pas le moment de parler.');
  const j = e.parle, ev = [];
  if (a === 'passe') {
    e.paroles.push({ j, tour: e.tour, a }); ev.push({ t: 'passe', j, tour: e.tour });
    if (++e.passes < 4) e.parle = suivant(j);
    else if (e.tour === 1) { e.tour = 2; e.passes = 0; e.parle = suivant(e.donneur); }
    else { e.donneur = suivant(e.donneur); e.phase = 'passee'; ev.push({ t: 'redonne' }); }
    return ev;
  }
  if (!COULEURS.includes(a) || (e.tour === 1) !== (a === e.retourne[0])) throw new Error('Cette couleur ne peut pas être prise.');
  e.paroles.push({ j, tour: e.tour, a }); e.preneur = j; e.atout = a; e.mains[j].push(e.retourne);
  let i = 0; for (const k of [1, 2, 3, 4].map(x => (e.donneur + x) % 4)) for (let n = k === j ? 2 : 3; n > 0; n--) e.mains[k].push(e.talon[i++]);
  e.talon = []; e.phase = 'jeu'; e.aQui = suivant(e.donneur);
  e.belote = e.mains.findIndex(m => m.includes(a + 'R') && m.includes(a + 'D'));
  if (e.ann) e.an = annoncer(e.mains, a);
  ev.push({ t: 'prise', j, atout: a, tour: e.tour });
  return ev;
}
/* Le compte d'une donne (règles 9 et 10). pts : points des plis, dix de der compris. Rend ce que chaque équipe marque. */
function compter(pts, nb, preneur, belote, litige, ann) {
  ann = ann || [0, 0]; const A = ann[0] + ann[1];
  const P = equipe(preneur), D = 1 - P, capot = nb[0] === 8 ? 0 : nb[1] === 8 ? 1 : -1;
  const plis = capot < 0 ? pts.slice() : [capot === 0 ? 252 : 0, capot === 1 ? 252 : 0], bel = [0, 0]; if (belote >= 0) bel[equipe(belote)] = 20;
  const tot = [plis[0] + bel[0] + ann[0], plis[1] + bel[1] + ann[1]], marque = [0, 0]; let issue, reste = 0;
  /* Capot : le camp capot ne marque que sa belote ; l'autre marque 252, ses annonces et celles des capots. */
  if (capot >= 0) { issue = capot === P ? 'fait' : 'chute'; marque[capot] = 252 + bel[capot] + A + litige; marque[1 - capot] = bel[1 - capot]; }
  else if (tot[P] > tot[D]) { issue = 'fait'; marque[P] = tot[P] + litige; marque[D] = tot[D]; }
  else if (tot[P] < tot[D]) { issue = 'chute'; marque[D] = 162 + bel[D] + A + litige; marque[P] = bel[P]; }
  else { issue = 'litige'; marque[D] = tot[D]; reste = litige + tot[P]; }
  return { issue, plis, bel, ann, tot, marque, capot, verse: issue === 'litige' ? 0 : litige, litige: reste };
}
/* Jouer une carte pour le joueur dont c'est le tour. Rend ce qui vient de se passer, dans l'ordre. */
function jouer(e, c) {
  if (e.phase !== 'jeu') throw new Error('Ce n’est pas le moment de jouer.');
  const j = e.aQui, main = e.mains[j], at = e.atout;
  if (!main.includes(c) || !jouables(main, e.pli, at).includes(c)) throw new Error('Cette carte ne peut pas être jouée.');
  const ev = [{ t: 'carte', j, c }];
  /* Au premier pli, chacun dit son annonce en jouant sa carte ; à la première carte du deuxième pli, le meilleur camp montre les siennes. */
  if (e.an && !e.sim) {
    if (e.joues.length < 4 && e.an.j[j].length) ev.push({ t: 'annonce', j, noms: e.an.j[j].map(a => NOMS_ANN[a.k]) });
    if (e.joues.length === 4 && e.an.q !== -1) { e.anVu = { q: e.an.q, pts: e.an.pts, liste: e.an.q < 0 ? [] : e.an.j.flatMap((L, k) => (equipe(k) === e.an.q ? L.map(a => Object.assign({ j: k }, a)) : [])) }; ev.push({ t: 'annonces', an: e.anVu }); }
  }
  if (e.pli.length) {
    const dem = e.pli[0].c[0];
    if (c[0] !== dem) { e.ch[j][dem] = 1; if (c[0] !== at && (dem === at || !(e.pli.length >= 2 && maitre(e.pli, at) === e.pli.length - 2))) e.ch[j][at] = 1; }
  }
  main.splice(main.indexOf(c), 1); e.pli.push({ j, c }); e.joues.push(c);
  if (j === e.belote && c[0] === at && (c[1] === 'R' || c[1] === 'D')) ev.push({ t: ++e.dit === 1 ? 'belote' : 'rebelote', j });
  if (e.pli.length < 4) { e.aQui = suivant(j); return ev; }
  const g = e.pli[maitre(e.pli, at)].j, q = equipe(g); let p = 0; for (const x of e.pli) p += valeur(x.c, at);
  const der = !main.length; if (der) p += 10;
  e.pts[q] += p; e.nb[q]++; e.dernier = { pli: e.pli, g }; ev.push({ t: 'pli', g, pli: e.pli, points: p }); e.pli = []; e.aQui = g;
  if (!der) return ev;
  const r = compter(e.pts, e.nb, e.preneur, e.dit === 2 ? e.belote : -1, e.litige, e.an ? e.an.pts : null); e.res = r; e.phase = 'finDonne'; e.aQui = -1;
  if (e.sim) return ev;
  e.scores[0] += r.marque[0]; e.scores[1] += r.marque[1]; e.litige = r.litige;
  e.donnes.push({ p: e.preneur, a: at, m: r.marque, i: r.issue, c: r.capot });
  e.donneur = suivant(e.donneur);
  /* 10.4.2 : la première équipe à la cible gagne ; si les deux y sont, celle qui a le plus ; à égalité, on rejoue une donne. */
  if (Math.max(e.scores[0], e.scores[1]) >= e.cible && e.scores[0] !== e.scores[1]) { e.phase = 'finPartie'; e.gagnant = e.scores[0] > e.scores[1] ? 0 : 1; }
  ev.push({ t: e.phase, res: r });
  return ev;
}

/* ---------- les joueurs ordinateur ---------- */
function copie(e) { return Object.assign({}, e, { scores: e.scores.slice(), mains: e.mains.map(m => m.slice()), pli: e.pli.slice(), joues: e.joues.slice(), pts: e.pts.slice(), nb: e.nb.slice(), ch: e.ch.map(x => Object.assign({}, x)), talon: e.talon.slice(), paroles: e.paroles.slice(), sim: true }); }

/* Le jeu « de bon sens », avec ce que le joueur voit : sa main, les cartes tombées, qui a coupé quoi. */
function simple(e, j) {
  const at = e.atout, main = e.mains[j], L = jouables(main, e.pli, at);
  if (L.length === 1) return L[0];
  const vues = new Set(e.joues), F = c => force(c, at), V = c => valeur(c, at);
  const dehors = s => { const r = []; for (const x of RANGS) { const c = s + x; if (!vues.has(c) && !main.includes(c)) r.push(c); } return r; };
  const estMaitre = c => dehors(c[0]).every(x => F(x) < F(c));
  const part = (j + 2) % 4, adv = [(j + 1) % 4, (j + 3) % 4], atDehors = dehors(at).length;
  const peutCouper = (k, s) => s !== at && atDehors > 0 && e.ch[k][s] && !e.ch[k][at];
  const bas = A => A.reduce((m, c) => (V(c) < V(m) || (V(c) === V(m) && F(c) < F(m)) ? c : m));
  const fort = A => A.reduce((m, c) => (F(c) > F(m) ? c : m));
  if (!e.pli.length) {
    const atouts = L.filter(c => c[0] === at), autres = L.filter(c => c[0] !== at);
    const advOnt = atDehors > 0 && adv.some(a => !e.ch[a][at]);
    if (atouts.length && advOnt && equipe(e.preneur) === equipe(j)) {
      const m = atouts.filter(estMaitre); if (m.length) return fort(m);
      if (e.preneur === j ? atouts.length >= 3 : !e.ch[e.preneur][at] && e.joues.length < 8) return bas(atouts);
    }
    const surs = autres.filter(c => estMaitre(c) && !adv.some(a => peutCouper(a, c[0])));
    if (surs.length) return surs.reduce((m, c) => (V(c) > V(m) ? c : m));
    if (!autres.length) return advOnt ? bas(atouts) : fort(atouts);
    /* une petite carte : de préférence là où le partenaire coupe, jamais un dix sec si on peut l'éviter */
    let mieux = null, note = 1e9;
    for (const c of autres) { const n = V(c) * 10 + F(c) - (peutCouper(part, c[0]) ? 40 : 0) + (adv.some(a => peutCouper(a, c[0])) ? 15 : 0) + (c[1] === 'X' ? 60 : 0); if (n < note) { note = n; mieux = c; } }
    return mieux;
  }
  const dem = e.pli[0].c[0], g = maitre(e.pli, at), tient = e.pli[g], fin = e.pli.length === 3, apres = suivant(j);
  const bat = c => (c[0] === at ? (tient.c[0] !== at || F(c) > F(tient.c)) : c[0] === dem && tient.c[0] !== at && F(c) > F(tient.c));
  const gagnantes = L.filter(bat);
  const tiendra = c => fin || (estMaitre(c) && (c[0] === at || !peutCouper(apres, dem)));
  if (tient.j === part && tiendra(tient.c)) {
    /* le partenaire est maître : on charge, sans jeter un atout ni un as maître d'une autre couleur */
    const A = L.some(c => c[0] !== at) ? L.filter(c => c[0] !== at) : L;
    return A.reduce((m, c) => { const n = x => V(x) - (x[0] !== dem && x[0] !== at && estMaitre(x) ? 9 : 0); return n(c) > n(m) ? c : m; });
  }
  if (gagnantes.length) {
    const coupe = gagnantes[0][0] === at;
    if (coupe) return dem === at && !fin ? (gagnantes.some(estMaitre) ? fort(gagnantes) : gagnantes.reduce((m, c) => (F(c) < F(m) ? c : m))) : gagnantes.reduce((m, c) => (F(c) < F(m) ? c : m));
    if (fin) { const x = gagnantes.find(c => c[1] === 'X'); return x || gagnantes.reduce((m, c) => (V(c) > V(m) ? c : m)); }
    const s = gagnantes.filter(tiendra); if (s.length) return fort(s);
  }
  const A = L.some(c => c[0] !== at) ? L.filter(c => c[0] !== at) : L;
  return bas(A);
}

/* Un monde possible : les cartes qu'on ne voit pas, réparties au hasard en respectant ce qu'on sait
   (nombre de cartes de chacun, couleurs où un joueur a montré qu'il n'en avait plus, la retourne chez le preneur, la belote annoncée). */
function monde(e, j, rng) {
  const s = copie(e), vues = new Set(e.joues.concat(e.mains[j])), place = {};
  if (e.preneur !== j && e.preneur >= 0 && !vues.has(e.retourne)) place[e.retourne] = e.preneur;
  if (e.dit === 1 && e.belote !== j) for (const r of 'RD') if (!vues.has(e.atout + r)) place[e.atout + r] = e.belote;
  const libres = PAQUET.filter(c => !vues.has(c) && place[c] === undefined);
  for (let essai = 0; essai < 40; essai++) {
    const dur = essai < 30, cap = e.mains.map((m, k) => (k === j ? 0 : m.length)), M = [[], [], [], []]; let ok = true;
    for (const c in place) { M[place[c]].push(c); cap[place[c]]--; }
    const L = melanger(libres.slice(), rng);
    if (dur) L.sort((a, b) => [1, 2, 3].filter(d => !e.ch[(j + d) % 4][a[0]]).length - [1, 2, 3].filter(d => !e.ch[(j + d) % 4][b[0]]).length);
    for (const c of L) {
      let tot = 0; const el = [];
      for (let d = 1; d < 4; d++) { const k = (j + d) % 4; if (cap[k] > 0 && !(dur && e.ch[k][c[0]])) { el.push(k); tot += cap[k]; } }
      if (!el.length) { ok = false; break; }
      let x = rng() * tot, k = el[el.length - 1]; for (const q of el) { x -= cap[q]; if (x < 0) { k = q; break; } }
      M[k].push(c); cap[k]--;
    }
    if (ok) { for (let k = 0; k < 4; k++) if (k !== j) s.mains[k] = M[k]; return s; }
  }
  return s;
}
function finir(s) { while (s.phase === 'jeu') jouer(s, simple(s, s.aQui)); return s.res; }
const ecart = (r, q) => r.marque[q] - r.marque[1 - q];

/* Choisir une carte. fort : on essaie chaque carte permise dans plusieurs mondes possibles et on garde la meilleure en moyenne. */
function choisir(e, j, rng, o) {
  o = o || {}; const L = jouables(e.mains[j], e.pli, e.atout), base = simple(e, j);
  if (L.length === 1 || o.fort === false) return base;
  const q = equipe(j), somme = L.map(() => 0), max = o.mondes || 40, fin = Date.now() + (o.ms || 250); let n = 0;
  for (; n < max && (n < 6 || Date.now() < fin); n++) {
    const m = monde(e, j, rng);
    L.forEach((c, i) => { const s = copie(m); jouer(s, c); somme[i] += ecart(finir(s), q); });
  }
  let mieux = L.indexOf(base); L.forEach((c, i) => { if (somme[i] > somme[mieux] + n * 0.5) mieux = i; });
  return L[mieux];
}
/* Prendre ou passer : on imagine la donne jouée avec cet atout dans plusieurs mondes possibles. Rend aussi les chiffres, pour le conseil. */
function estimer(e, j, a, rng, o) {
  o = o || {}; const vues = new Set(e.mains[j].concat([e.retourne])), reste = PAQUET.filter(c => !vues.has(c)), q = equipe(j), max = o.mondes || 40, fin = Date.now() + (o.ms || 200);
  let n = 0, tot = 0, faits = 0;
  for (; n < max && (n < 8 || Date.now() < fin); n++) {
    const p = melanger(reste.slice(), rng), s = copie(e); let i = 0;
    for (let d = 1; d < 4; d++) s.mains[(j + d) % 4] = p.slice(i, i += 5);
    s.talon = p.slice(i); s.parle = j; s.tour = a === e.retourne[0] ? 1 : 2; encherir(s, a);
    const r = finir(s); tot += ecart(r, q); if (r.issue === 'fait') faits++;
  }
  return { a, moy: tot / n, fait: faits / n };
}
const SEUIL = { moy: 10, fait: 0.55 };
function parler(e, j, rng, o) {
  const C = e.tour === 1 ? [e.retourne[0]] : COULEURS.filter(c => c !== e.retourne[0]);
  let mieux = null; for (const a of C) { const x = estimer(e, j, a, rng, o); if (!mieux || x.moy > mieux.moy) mieux = x; }
  const s = Object.assign({}, SEUIL, o && o.seuil);
  return mieux.moy >= s.moy && mieux.fait >= s.fait ? mieux.a : 'passe';
}

const B = { NOMS_ANN, annoncesMain, annoncer, rangAnnonce, COULEURS, RANGS, NOMS, NOMS_R, PAQUET, V_AT, V_HA, O_AT, O_HA, force, valeur, equipe, suivant, nomCarte, hasard, melanger, maitre, jouables, pourquoi, nouvelle, donner, encherir, compter, jouer, copie, simple, monde, choisir, estimer, parler, SEUIL };
if (typeof module !== 'undefined' && module.exports) module.exports = B; else racine.Belote = B;
})(this);
