/* Belote à deux, face à face, sans partenaire. Il n'existe pas de règlement officiel de la belote à deux (la FF Belote ne décrit que le jeu à quatre) :
   ce fichier suit la forme « avec des cartes en main », la plus proche du jeu à quatre.
   - La donne (réglable dans DONNE) : 5 cartes en main à chacun (3 puis 2), on retourne la suivante. Deux tours de parole comme à quatre, l'adversaire du donneur parle en premier.
     Le preneur ramasse la retourne et reçoit 2 cartes, l'autre 3 : 8 cartes en main chacun. Les 16 cartes qui restent sont posées devant les joueurs :
     4 tas de 2 cartes chacun, une carte cachée sous une carte visible. Les 32 cartes se jouent, en 16 plis : la donne vaut 162 points, comme à quatre.
   - Le jeu : on fournit, on coupe, on monte, comme à quatre. On joue d'abord les cartes de sa main ; quand elle est vide, les cartes visibles de ses tas.
     Une carte visible jouée découvre celle du dessous. (DONNE.tasLibres = true permet de jouer les cartes visibles à tout moment.)
   - Le compte : celui du jeu à quatre (preneur dedans : 162 à l'adversaire ; capot, les 16 plis : 252 ; litige ; belote et rebelote : 20).
   Ce fichier ne touche pas à l'écran. Il s'appuie sur belote-moteur.js pour les cartes. Sièges : 0 et 1. */
(function (racine) {
'use strict';
const B = typeof module !== 'undefined' && module.exports ? require('./belote-moteur.js') : racine.Belote;
const DONNE = { main1: [3, 2], tas: 4, tasLibres: false };
const autre = j => 1 - j;

function nouvelle(o) { o = o || {}; return { v: 1, jeu: 'deux', cible: o.cible || 1001, scores: [0, 0], litige: 0, donneur: o.donneur ? 1 : 0, donnes: [], phase: 'attente' }; }

function donner(e, rng) {
  const p = B.melanger(B.PAQUET.slice(), rng), ordre = [autre(e.donneur), e.donneur]; let i = 0; e.mains = [[], []];
  for (const n of DONNE.main1) for (const j of ordre) for (let k = 0; k < n; k++) e.mains[j].push(p[i++]);
  e.retourne = p[i++]; e.talon = p.slice(i);
  Object.assign(e, { phase: 'encheres', tour: 1, parle: ordre[0], passes: 0, preneur: -1, atout: '', tas: [[], []], pli: [], joues: [], pts: [0, 0], nb: [0, 0], dernier: null, belote: -1, dit: 0, res: null, aQui: -1, paroles: [] });
  return e;
}
/* Parler : 'passe', ou une couleur. Au premier tour, seulement celle de la retourne ; au second, une autre. Deux passes au second tour : on redonne, l'autre distribue. */
function encherir(e, a) {
  if (e.phase !== 'encheres') throw new Error('Ce n’est pas le moment de parler.');
  const j = e.parle, ev = [];
  if (a === 'passe') {
    e.paroles.push({ j, tour: e.tour, a }); ev.push({ t: 'passe', j, tour: e.tour });
    if (++e.passes < 2) e.parle = autre(j);
    else if (e.tour === 1) { e.tour = 2; e.passes = 0; e.parle = autre(e.donneur); }
    else { e.donneur = autre(e.donneur); e.phase = 'passee'; ev.push({ t: 'redonne' }); }
    return ev;
  }
  if (!B.COULEURS.includes(a) || (e.tour === 1) !== (a === e.retourne[0])) throw new Error('Cette couleur ne peut pas être prise.');
  e.paroles.push({ j, tour: e.tour, a }); e.preneur = j; e.atout = a; e.mains[j].push(e.retourne);
  let i = 0; const ordre = [autre(e.donneur), e.donneur], T = e.talon;
  for (const k of ordre) for (let n = k === j ? 2 : 3; n > 0; n--) e.mains[k].push(T[i++]);
  /* les tas : d'abord les cartes cachées, puis une carte visible sur chacune */
  for (const k of ordre) { const cache = []; for (let n = 0; n < DONNE.tas; n++) cache.push(T[i++]); e.tas[k] = cache.map(c => ({ v: '', c })); }
  for (const k of ordre) for (const t of e.tas[k]) t.v = T[i++];
  e.talon = []; e.phase = 'jeu'; e.aQui = autre(e.donneur);
  const tout = k => e.mains[k].concat(e.tas[k].flatMap(t => [t.v, t.c]));
  e.belote = [0, 1].findIndex(k => tout(k).includes(a + 'R') && tout(k).includes(a + 'D'));
  ev.push({ t: 'prise', j, atout: a, tour: e.tour });
  return ev;
}
/* Les cartes qu'un joueur a sous la main à cet instant : sa main, puis (ou aussi) les cartes visibles de ses tas. */
function dispo(e, j) { const vis = e.tas[j].map(t => t.v).filter(Boolean); return DONNE.tasLibres ? e.mains[j].concat(vis) : e.mains[j].length ? e.mains[j].slice() : vis; }
function jouables(e, j) { return B.jouables(dispo(e, j), e.pli, e.atout); }
function pourquoi(e, j, c) { return B.pourquoi(dispo(e, j), e.pli, e.atout, c); }

function jouer(e, c) {
  if (e.phase !== 'jeu') throw new Error('Ce n’est pas le moment de jouer.');
  const j = e.aQui, at = e.atout;
  if (!jouables(e, j).includes(c)) throw new Error('Cette carte ne peut pas être jouée.');
  const ev = [{ t: 'carte', j, c }], m = e.mains[j].indexOf(c);
  if (m >= 0) e.mains[j].splice(m, 1);
  else { const t = e.tas[j].find(x => x.v === c); t.v = t.c; t.c = ''; if (t.v) ev.push({ t: 'decouvre', j, c: t.v }); }
  e.pli.push({ j, c }); e.joues.push(c);
  if (j === e.belote && c[0] === at && (c[1] === 'R' || c[1] === 'D')) ev.push({ t: ++e.dit === 1 ? 'belote' : 'rebelote', j });
  if (e.pli.length < 2) { e.aQui = autre(j); return ev; }
  const g = e.pli[B.maitre(e.pli, at)].j; let p = 0; for (const x of e.pli) p += B.valeur(x.c, at);
  const der = e.joues.length === 32; if (der) p += 10;
  e.pts[g] += p; e.nb[g]++; e.dernier = { pli: e.pli, g }; ev.push({ t: 'pli', g, pli: e.pli, points: p }); e.pli = []; e.aQui = g;
  if (!der) return ev;
  /* le compte est celui du jeu à quatre ; le capot, ici, c'est les 16 plis */
  const r = B.compter(e.pts, e.nb.map(n => (n === 16 ? 8 : 0)), e.preneur, e.dit === 2 ? e.belote : -1, e.litige, [0, 0]); e.res = r; e.phase = 'finDonne'; e.aQui = -1;
  if (e.sim) return ev;
  e.scores[0] += r.marque[0]; e.scores[1] += r.marque[1]; e.litige = r.litige;
  e.donnes.push({ p: e.preneur, a: at, m: r.marque, i: r.issue, c: r.capot, b: e.dit === 2 ? e.belote : -1 });
  e.donneur = autre(e.donneur);
  if (Math.max(e.scores[0], e.scores[1]) >= e.cible && e.scores[0] !== e.scores[1]) { e.phase = 'finPartie'; e.gagnant = e.scores[0] > e.scores[1] ? 0 : 1; }
  ev.push({ t: e.phase, res: r });
  return ev;
}

/* ---------- l'ordinateur ---------- */
/* Parler : il compte ce que vaudrait sa main avec cette couleur à l'atout (il ne voit que ses 5 cartes et la retourne). */
function parler(e, j) {
  const main = e.mains[j], note = a => {
    const m = e.tour === 1 ? main.concat(e.retourne) : main, at = m.filter(c => c[0] === a); let n = 0;
    for (const c of m) n += B.valeur(c, a); n += at.length * 6;
    if (at.includes(a + 'V')) n += 12; if (at.includes(a + '9')) n += 6; if (at.includes(a + 'R') && at.includes(a + 'D')) n += 12;
    return at.length >= 2 ? n : 0;
  };
  const C = e.tour === 1 ? [e.retourne[0]] : B.COULEURS.filter(c => c !== e.retourne[0]);
  let mieux = '', haut = 0; for (const a of C) { const n = note(a); if (n > haut) { haut = n; mieux = a; } }
  return haut >= (e.tour === 1 ? 62 : 58) ? mieux : 'passe';
}
/* Jouer : en tête, une carte maîtresse si elle rapporte, sinon la plus petite ; en second, prendre au moins cher si le pli le vaut, sinon se défaire de sa plus petite carte. */
function choisir(e, j) {
  const at = e.atout, L = jouables(e, j), F = c => B.force(c, at), V = c => B.valeur(c, at), vues = new Set(e.joues);
  const miennes = new Set(e.mains[j].concat(e.tas[j].map(t => t.v)));
  const bas = A => A.reduce((m, c) => (V(c) < V(m) || (V(c) === V(m) && F(c) < F(m)) ? c : m));
  const estMaitre = c => B.RANGS.every(r => { const x = c[0] + r; return x === c || vues.has(x) || miennes.has(x) || F(x) < F(c); });
  if (!e.pli.length) {
    const M = L.filter(estMaitre); if (M.length) { const hors = M.filter(c => c[0] !== at); return (hors.length ? hors : M).reduce((m, c) => (V(c) > V(m) ? c : m)); }
    const hors = L.filter(c => c[0] !== at); return bas(hors.length ? hors : L);
  }
  const p = e.pli[0].c, bat = c => (c[0] === at ? p[0] !== at || F(c) > F(p) : c[0] === p[0] && p[0] !== at && F(c) > F(p)), G = L.filter(bat);
  if (!G.length) return bas(L);
  const moins = G.reduce((m, c) => (F(c) < F(m) ? c : m)), der = e.joues.length === 31;
  if (der || V(p) >= 10 || moins[0] !== at || L.length === G.length) return G.some(c => c[0] !== at) ? G.filter(c => c[0] !== at).reduce((m, c) => (V(c) > V(m) ? c : m)) : moins;
  const autres = L.filter(c => !bat(c)); return autres.length ? bas(autres) : moins;
}
/* Ce qu'un joueur a le droit de voir : sa main, toutes les cartes visibles, jamais les cartes cachées ni la main d'en face. */
function vue(e, j) {
  const s = Object.assign({}, e, { mains: e.mains ? e.mains.map((m, k) => (k === j ? m.slice() : m.map(() => ''))) : e.mains, talon: undefined });
  if (e.tas) s.tas = e.tas.map(T => T.map(t => ({ v: t.v, c: t.c ? '?' : '' })));
  return s;
}

const D = { DONNE, nouvelle, donner, encherir, dispo, jouables, pourquoi, jouer, parler, choisir, vue };
if (typeof module !== 'undefined' && module.exports) module.exports = D; else racine.BeloteDeux = D;
})(this);
