/* Le moteur du tarot : les règles (règlement de la Fédération française de tarot, donnes libres, à 3, 4 ou 5) et les joueurs ordinateur.
   Aucun affichage ici : la page (tarot.js) et le serveur (serveur-belote/table-tarot.js) s'en servent tous les deux.
   Une carte : couleur puis rang sur deux chiffres. P, C, K, T : pique, cœur, carreau, trèfle, de 01 à 14 (11 valet, 12 cavalier, 13 dame, 14 roi). A01 à A21 : les atouts. EX : l'Excuse. */
(function (racine, f) { if (typeof module === 'object' && module.exports) module.exports = f(); else racine.Tarot = f(); })(typeof self !== 'undefined' ? self : this, function () {
'use strict';
const COULEURS = ['P', 'C', 'K', 'T'], NOMS = { P: 'pique', C: 'cœur', K: 'carreau', T: 'trèfle', A: 'atout' };
const RANGS = { 1: 'As', 11: 'Valet', 12: 'Cavalier', 13: 'Dame', 14: 'Roi' };
const CONTRATS = { 1: 'Petite', 2: 'Garde', 4: 'Garde sans', 6: 'Garde contre' };
const deux = n => (n < 10 ? '0' : '') + n;
const JEU = []; for (const k of COULEURS) for (let r = 1; r <= 14; r++) JEU.push(k + deux(r)); for (let r = 1; r <= 21; r++) JEU.push('A' + deux(r)); JEU.push('EX');
const coul = c => (c === 'EX' ? 'E' : c[0]), rang = c => (c === 'EX' ? 0 : +c.slice(1)), atout = c => c[0] === 'A', bout = c => c === 'EX' || c === 'A01' || c === 'A21';
/* Les points sont comptés en demi-points : 9 pour un bout ou un roi, 7, 5, 3, et 1 pour le reste. 182 demi-points, soit 91 points. */
const val = c => (bout(c) ? 9 : atout(c) ? 1 : [3, 5, 7, 9][rang(c) - 11] || 1);
const somme = L => L.reduce((s, c) => s + val(c), 0);
const nomCarte = c => (c === 'EX' ? 'L’Excuse' : atout(c) ? (c === 'A01' ? 'Le Petit' : 'Le ' + rang(c) + ' d’atout') : (RANGS[rang(c)] || String(rang(c))) + ' de ' + NOMS[c[0]]);
/* Cartes par joueur, cartes au chien, et nombre d'atouts des trois poignées. */
const TABLE = { 3: { main: 24, chien: 6, poi: [13, 15, 18] }, 4: { main: 18, chien: 6, poi: [10, 13, 15] }, 5: { main: 15, chien: 3, poi: [8, 10, 13] } };
const BUTS = [56, 51, 41, 36], PRIMES = [20, 30, 40];
const suiv = (e, j) => (j + 1) % e.n; /* le tour passe au voisin de droite */
const melange = (L, rng) => { for (let i = L.length - 1; i > 0; i--) { const k = Math.floor(rng() * (i + 1)); [L[i], L[k]] = [L[k], L[i]]; } return L; };

/* o : { n : joueurs, tours : chacun donne « tours » fois, donneur } */
function nouvelle(o) {
  const n = [3, 4, 5].includes(o.n) ? o.n : 4, tours = Math.min(5, Math.max(1, o.tours | 0 || 1));
  return { v: 1, jeu: 'tarot', n, tours, nd: n * tours, scores: Array(n).fill(0), donneur: (o.donneur === undefined ? 0 : o.donneur) % n, phase: 'attente', donnes: [], vierge: true };
}
function donner(e, rng, paquet) {
  if (!e.vierge) e.donneur = suiv(e, e.donneur); e.vierge = false;
  const T = TABLE[e.n], J = paquet ? paquet.slice() : melange(JEU.slice(), rng);
  e.mains = Array.from({ length: e.n }, (_, j) => J.slice(j * T.main, (j + 1) * T.main)); e.chien = J.slice(e.n * T.main);
  Object.assign(e, { phase: 'encheres', parle: suiv(e, e.donneur), aQui: -1, paroles: [], preneur: -1, contrat: 0, appel: '', assoc: -1, su: false, montre: false, ecart: [], ecartA: [], chelem: false, pli: [], nb: 0, plisA: 0, tasA: [], tasD: [], exc: null, poi: [], jou: Array(e.n).fill(0), vides: Array.from({ length: e.n }, () => ''), plafond: Array(e.n).fill(22), joues: [], dernier: null, petit: null, res: null, sec: -1 });
  /* Le Petit sec (seul atout, sans l'Excuse) annule la donne. */
  const s = e.mains.findIndex(M => M.includes('A01') && !M.includes('EX') && M.filter(atout).length === 1);
  if (s >= 0) { e.phase = 'passee'; e.sec = s; return [{ t: 'donne' }, { t: 'petitSec', j: s }]; }
  return [{ t: 'donne' }];
}

/* ---------- les enchères : un seul tour, chacun parle une fois ---------- */
const permisE = e => [1, 2, 4, 6].filter(c => c > e.contrat);
function encherir(e, x) {
  if (e.phase !== 'encheres') throw new Error('phase'); const c = x === 'passe' ? 0 : +x, j = e.parle; if (c && !permisE(e).includes(c)) throw new Error('enchère');
  e.paroles.push({ j, c }); if (c) { e.contrat = c; e.preneur = j; }
  const ev = [{ t: 'parole', j, c }];
  if (e.paroles.length < e.n && e.contrat !== 6) { e.parle = suiv(e, j); return ev; }
  if (e.preneur < 0) { e.phase = 'passee'; ev.push({ t: 'personne' }); return ev; }
  ev.push({ t: 'prise', j: e.preneur, c: e.contrat }); e.parle = e.preneur;
  if (e.n === 5) { e.phase = 'appel'; return ev; }
  return ev.concat(versEcart(e));
}
/* À 5, le preneur appelle un roi. S'il a les quatre rois, il peut appeler une dame, puis un cavalier, puis un valet. Il peut s'appeler lui-même. */
function appelables(M) { for (let r = 14; r >= 11; r--) { if (r === 11 || !COULEURS.every(k => M.includes(k + r))) return COULEURS.map(k => k + r).concat(r < 14 ? [14, 13, 12].filter(x => x > r).flatMap(x => COULEURS.map(k => k + x)) : []); } }
function appeler(e, c) {
  if (e.phase !== 'appel' || !appelables(e.mains[e.preneur]).includes(c)) throw new Error('appel');
  e.appel = c; const k = e.mains.findIndex(M => M.includes(c)); e.assoc = k === e.preneur ? -1 : k; /* -1 : seul contre quatre ; personne ne le sait avant que la carte paraisse */
  return [{ t: 'appel', j: e.preneur, c }].concat(versEcart(e));
}
/* Petite et garde : le chien est retourné, le preneur le prend et écarte. Garde sans et garde contre : il reste caché ; on demande seulement si le preneur tente le chelem. */
function versEcart(e) {
  e.phase = 'ecart'; if (e.contrat > 2) return [];
  e.montre = true; e.mains[e.preneur] = e.mains[e.preneur].concat(e.chien); if (e.appel && e.chien.includes(e.appel)) e.su = true;
  return [{ t: 'chien', c: e.chien.slice() }];
}
/* Ni roi ni bout à l'écart ; un atout seulement si le preneur ne peut pas faire autrement, et il le montre. */
function ecartables(M, n) { const L = M.filter(c => !atout(c) && c !== 'EX' && rang(c) !== 14); return L.length >= n ? { L, A: [], na: 0 } : { L, A: M.filter(c => atout(c) && !bout(c)), na: n - L.length }; }
function pourquoiEcart(M, n, c) {
  const x = ecartables(M, n); if (x.L.includes(c) || x.A.includes(c)) return '';
  return bout(c) ? 'On n’écarte pas un bout.' : rang(c) === 14 && !atout(c) ? 'On n’écarte pas un roi.' : 'On n’écarte un atout que si l’on n’a pas le choix.';
}
function ecarter(e, cartes, chelem) {
  if (e.phase !== 'ecart') throw new Error('phase'); const p = e.preneur, M = e.mains[p], n = e.contrat > 2 ? 0 : TABLE[e.n].chien;
  cartes = cartes || []; if (cartes.length !== n || new Set(cartes).size !== n || !cartes.every(c => M.includes(c))) throw new Error('écart');
  if (n) { const x = ecartables(M, n), a = cartes.filter(atout); if (!cartes.every(c => x.L.includes(c) || x.A.includes(c)) || a.length !== x.na) throw new Error('écart'); e.ecart = cartes.slice(); e.ecartA = a; e.mains[p] = M.filter(c => !cartes.includes(c)); e.tasA = e.ecart.slice(); }
  else if (e.contrat === 4) e.tasA = e.chien.slice(); else e.tasD = e.chien.slice();
  if (e.appel && e.assoc < 0 && e.montre === false && e.chien.includes(e.appel)) e.su = false;
  e.chelem = !!chelem; e.phase = 'jeu'; e.aQui = e.chelem ? p : suiv(e, e.donneur);
  return [{ t: 'jeu', j: p, atouts: e.ecartA, chelem: e.chelem }];
}

/* ---------- le jeu de la carte ---------- */
const attaque = (e, j) => j === e.preneur || (e.assoc >= 0 && j === e.assoc);
const demandee = P => { const x = P.find(y => y.c !== 'EX'); return x ? x.c[0] : ''; };
const fort = P => P.reduce((m, x) => (atout(x.c) ? Math.max(m, rang(x.c)) : m), 0);
function gagnant(P) { const k = demandee(P); let g = -1, m = -1; for (const x of P) { if (x.c === 'EX') continue; const f = atout(x.c) ? 100 + rang(x.c) : x.c[0] === k ? rang(x.c) : 0; if (f > m) { m = f; g = x.j; } } return g < 0 ? P[0].j : g; }
function jouables(M, P, interdit) {
  const k = demandee(P);
  if (!k) { if (!interdit || P.length) return M.slice(); const L = M.filter(c => c[0] !== interdit[0] || c === interdit); return L.length ? L : M.slice(); }
  const ex = M.includes('EX') ? ['EX'] : [], A = M.filter(atout), haut = fort(P), monte = A.filter(c => rang(c) > haut);
  if (k !== 'A') { const F = M.filter(c => c[0] === k && c !== 'EX'); if (F.length) return F.concat(ex); }
  return A.length ? (monte.length ? monte : A).concat(ex) : M.slice();
}
/* À 5, la première carte du jeu ne peut pas être de la couleur appelée, sauf la carte appelée elle-même. */
const interdit = e => (e.n === 5 && e.nb === 0 && !e.pli.length ? e.appel : '');
const permis = (e, j) => jouables(e.mains[j], e.pli, interdit(e));
function pourquoi(e, j, c) {
  const M = e.mains[j]; if (permis(e, j).includes(c)) return ''; const k = demandee(e.pli);
  if (!k) return 'La première carte ne peut pas être à ' + NOMS[e.appel[0]] + ', la couleur appelée, sauf la carte appelée.';
  if (k !== 'A' && M.some(x => x[0] === k && x !== 'EX')) return 'Il faut fournir à ' + NOMS[k] + '.';
  if (!atout(c)) return k === 'A' ? 'Il faut jouer atout.' : 'Pas de ' + NOMS[k] + ' : il faut couper à l’atout.';
  return 'Il faut monter : jouez un atout plus fort que le ' + fort(e.pli) + '.';
}
/* La poignée se montre juste avant sa première carte. Les atouts mis à l'écart par le preneur comptent. L'Excuse n'y figure que s'il n'a pas d'autre atout à montrer. */
function poignee(e, j) {
  if (e.phase !== 'jeu' || e.jou[j]) return null; const A = e.mains[j].concat(j === e.preneur ? e.ecartA : []).filter(atout).sort((a, b) => rang(b) - rang(a)), T = TABLE[e.n].poi, t = A.length + (e.mains[j].includes('EX') ? 1 : 0);
  let k = -1; T.forEach((s, i) => { if (t >= s) k = i; }); if (k < 0) return null;
  return { j, k, cartes: A.length >= T[k] ? A.slice(0, T[k]) : ['EX'].concat(A) };
}
function jouer(e, c, montrer) {
  const j = e.aQui; if (e.phase !== 'jeu' || !permis(e, j).includes(c)) throw new Error('carte'); const ev = [];
  if (montrer) { const p = poignee(e, j); if (p) { e.poi.push(p); ev.push(Object.assign({ t: 'poignee' }, p)); } }
  /* Ce que la carte apprend à tout le monde : une couleur absente, un plafond d'atout. */
  const k = demandee(e.pli), h = fort(e.pli);
  if (k && c !== 'EX') { if (c[0] !== k && !e.vides[j].includes(k)) e.vides[j] += k; if (c[0] !== k && !atout(c) && !e.vides[j].includes('A')) e.vides[j] += 'A'; if (atout(c) && rang(c) < h) e.plafond[j] = Math.min(e.plafond[j], h); }
  e.mains[j] = e.mains[j].filter(x => x !== c); e.jou[j]++; e.pli.push({ j, c }); e.joues.push(c); if (c === e.appel) e.su = true;
  ev.push({ t: 'carte', j, c }); if (e.pli.length < e.n) { e.aQui = suiv(e, j); return ev; }
  /* le pli est complet */
  const reste = e.mains[0].length, P = e.pli; let g = gagnant(P); const x = P.find(y => y.c === 'EX'), camp = J => attaque(e, J);
  /* Au dernier pli, l'Excuse change de camp, sauf si son camp a fait tous les plis : elle emporte alors celui-ci. */
  const tous = J => (camp(J) ? e.plisA === e.nb : e.plisA === 0);
  let exDe = null; if (x) { exDe = camp(x.j); if (!reste) { if (tous(x.j) && e.nb) g = x.j; else exDe = !exDe; } }
  const ga = camp(g), tas = ga ? e.tasA : e.tasD; P.forEach(y => { if (y.c !== 'EX') tas.push(y.c); });
  if (x) e.exc = { a: exDe, ech: exDe !== ga }; /* ech : le camp qui garde l'Excuse doit une carte basse en échange */
  if (P.some(y => y.c === 'A01')) e.petit = { nb: e.nb, a: ga };
  e.nb++; if (ga) e.plisA++; e.dernier = { pli: P, g }; e.pli = []; e.aQui = g; ev.push({ t: 'pli', g, pli: P });
  if (!reste) { compter(e); ev.push({ t: 'finDonne', res: e.res }); if (e.phase === 'finPartie') ev.push({ t: 'finPartie' }); }
  return ev;
}
function compter(e) {
  const T = TABLE[e.n].main; let d = somme(e.tasA), b = e.tasA.filter(bout).length;
  if (e.exc) { if (e.exc.a) { d += 9; b++; } if (e.exc.ech) d += e.exc.a ? -1 : 1; }
  const but = BUTS[b], fait = d >= 2 * but, pts = fait ? Math.ceil(d / 2) : Math.floor(d / 2), ecart = pts - but, c = e.contrat; /* le demi-point va au camp gagnant */
  const chA = e.plisA === T, chD = e.plisA === 0, dern = T - 1, pb = e.petit && (e.petit.nb === dern || ((chA || chD) && e.petit.nb === dern - 1 && e.dernier.pli.some(x => x.c === 'EX' && x.j === e.dernier.g))) ? (e.petit.a ? 1 : -1) : 0;
  const pg = e.poi.reduce((s, p) => s + PRIMES[p.k], 0), ch = chA ? (e.chelem ? 400 : 200) : (e.chelem ? -200 : 0) + (chD ? -200 : 0);
  const v = (fait ? 1 : -1) * ((25 + Math.abs(ecart)) * c + pg) + pb * 10 * c + ch, x = Array(e.n).fill(-v);
  if (e.assoc >= 0) { x[e.preneur] = 2 * v; x[e.assoc] = v; } else x[e.preneur] = (e.n - 1) * v;
  x.forEach((y, j) => { x[j] = y || 0; e.scores[j] += y || 0; });
  e.su = true; e.res = { bouts: b, but, pts, ecart, fait, pb, pg, ch, v, x, c, plisA: e.plisA };
  e.donnes.push({ p: e.preneur, a: e.assoc, ap: e.appel, c, b, pts, fait, v, x: x.slice(), pb, pg, ch, po: e.poi.map(q => [q.j, q.k]) }); e.phase = e.donnes.length >= e.nd ? 'finPartie' : 'finDonne';
}
/* Classement : rangs des joueurs, ex æquo au même rang. */
const rangs = S => S.map(s => 1 + S.filter(x => x > s).length);

/* ---------- les joueurs ordinateur ----------
   Ils ne regardent que leur main et ce qui s'est passé à la table. Pour jouer, ils imaginent plusieurs répartitions possibles des cartes cachées, les jouent jusqu'au bout avec des réflexes simples, et gardent la carte qui rapporte le plus. */
function force(M, n) {
  const A = M.filter(atout), a = A.length, S = M.length / 18; let p = 0;
  p += M.includes('A21') ? 10 : 0; p += M.includes('EX') ? 8 : 0; if (M.includes('A01')) p += a * (18 / M.length) >= 7 ? 9 : a * (18 / M.length) >= 6 ? 7 : a * (18 / M.length) >= 5 ? 5 : 0;
  p += a * 2; for (const c of A) if (rang(c) >= 16) p += 2; const H = A.filter(c => rang(c) >= 16).length; if (H >= 3) p += H;
  for (const k of COULEURS) {
    const F = M.filter(c => c[0] === k && c !== 'EX'), R = F.includes(k + '14'), D = F.includes(k + '13');
    p += R && D ? 10 : R ? 6 : D ? 3 : 0; if (F.includes(k + '12')) p += 2; if (F.includes(k + '11')) p += 1;
    const q = F.length / S; if (q >= 7) p += 9; else if (q >= 6) p += 7; else if (q >= 5) p += 5; if (!F.length) p += 5; else if (F.length === 1) p += 3;
  }
  return p;
}
const SEUILS = { 3: [46, 55, 80, 95], 4: [43, 51, 71, 83], 5: [34, 41, 60, 71] } /* réglés en faisant jouer les robots entre eux : environ une donne sur deux réussie à la petite, trois sur quatre à la garde */;
function parler(e, j) { const f = force(e.mains[j], e.n), S = SEUILS[e.n], P = permisE(e); let c = 0; [1, 2, 4, 6].forEach((x, i) => { if (f >= S[i]) c = x; }); return c && P.includes(c) ? String(c) : 'passe'; }
function choisirAppel(e) {
  const M = e.mains[e.preneur], L = appelables(M), r = rang(L[0]), C = COULEURS.map(k => k + r).filter(c => !M.includes(c)); if (!C.length) return L[0];
  const note = c => { const F = M.filter(x => x[0] === c[0] && x !== 'EX'); return (F.includes(c[0] + '13') ? 6 : 0) + (F.includes(c[0] + '12') ? 2 : 0) + F.length * 1.2 - (F.length ? 0 : 5); };
  return C.sort((a, b) => note(b) - note(a))[0];
}
/* L'écart : faire des coupes franches, mettre à l'abri les figures sans roi, garder les couleurs du roi et de la carte appelée. */
function choisirEcart(e) {
  const M = e.mains[e.preneur], n = e.contrat > 2 ? 0 : TABLE[e.n].chien; if (!n) return [];
  const x = ecartables(M, n), E = []; if (x.na) return x.L.concat(x.A.sort((a, b) => rang(a) - rang(b)).slice(0, x.na));
  const F = {}; for (const k of COULEURS) F[k] = M.filter(c => c[0] === k && c !== 'EX'); const garde = k => F[k].includes(k + '14') || (e.appel && e.appel[0] === k);
  const ordre = COULEURS.filter(k => F[k].length && !garde(k)).sort((a, b) => F[a].length - somme(F[a]) * 0.08 - F[b].length + somme(F[b]) * 0.08);
  for (const k of ordre) if (F[k].length <= n - E.length) E.push(...F[k]);
  const R = x.L.filter(c => !E.includes(c)).sort((a, b) => (garde(a[0]) ? 1 : 0) - (garde(b[0]) ? 1 : 0) || val(b) - val(a) || F[a[0]].length - F[b[0]].length || rang(a) - rang(b));
  return E.concat(R.slice(0, n - E.length));
}
const tenterChelem = e => { const M = e.mains[e.preneur]; return M.filter(c => atout(c) && rang(c) >= 15).length >= 6 && M.filter(atout).length >= TABLE[e.n].main * 0.66 && M.includes('A21'); };

/* Réflexes d'un joueur, pour finir vite une donne imaginée (et pour départager). s : { mains, pli, att : tableau des camps, n, hauts : plus fort rang encore dehors par couleur } */
const ID = {}, CL = [], RG = [], VL = []; JEU.forEach((c, i) => { ID[c] = i; CL.push('PCKTA'.indexOf(c[0]) < 0 ? 5 : c === 'EX' ? 5 : 'PCKTA'.indexOf(c[0])); RG.push(rang(c)); VL.push(val(c)); });
const PETIT = ID.A01, EXC = ID.EX, VINGTUN = ID.A21;
function legaux(M, k, haut) {
  if (k < 0) return M; let n = 0; const R = [];
  if (k !== 4) { for (const c of M) if (CL[c] === k) R.push(c); if (R.length) { if (M.includes(EXC)) R.push(EXC); return R; } }
  for (const c of M) if (CL[c] === 4) { n++; if (RG[c] > haut) R.push(c); }
  if (!n) return M; if (!R.length) for (const c of M) if (CL[c] === 4) R.push(c); if (M.includes(EXC)) R.push(EXC); return R;
}
function reflexe(M, L, k, gC, gJ, j, att, rest, vu, preneur, entame, alea) {
  /* gC : carte qui tient le pli, gJ : qui la tient, rest : joueurs qui parlent après moi, vu : cartes déjà tombées */
  if (L.length === 1) return L[0]; const mien = att[j]; let best = -1, b = -1e9;
  if (k < 0) { /* entamer */
    let na = 0; const nc = [0, 0, 0, 0]; for (const c of M) if (CL[c] === 4) na++; else if (CL[c] < 4) nc[CL[c]]++;
    for (const c of L) {
      let s; const t = CL[c]; if (t === 5) s = M.length <= 2 ? 50 : -60;
      else if (t === 4) { s = j === preneur ? (na * 2 >= M.length ? 14 + RG[c] * 0.3 : RG[c] >= 19 && na > 4 ? 8 : -6) : mien ? 2 - RG[c] * 0.1 : -8 - RG[c] * 0.2; if (c === PETIT) s -= 60; }
      else { const maitre = RG[c] === 14 || (RG[c] > 10 && (() => { for (let r = RG[c] + 1; r <= 14; r++) if (!vu[t * 14 + r - 1]) return false; return true; })());
        s = nc[t] * (mien ? 1.2 : 1) + (maitre ? (M.length > 8 ? 7 : 3) : -VL[c] * 1.6) + (entame[t] ? (entame[t] === (mien ? 1 : 2) ? 5 : -3) : 0); }
      s += alea() * 3; if (s > b) { b = s; best = c; }
    }
    return best;
  }
  const ami = att[gJ] === mien, der = rest === 0;
  for (const c of L) {
    let s; const t = CL[c], v = VL[c];
    if (t === 5) { s = M.length <= 2 ? 40 : 0; if (M.length > 2) { let pire = -99; for (const d of L) if (d !== c) { const bat = CL[d] === 4 ? (CL[gC] !== 4 || RG[d] > RG[gC]) : CL[d] === k && CL[gC] === k && RG[d] > RG[gC]; pire = Math.max(pire, (bat && der) || (ami && der) ? 9 : d === PETIT ? -12 : -VL[d]); } s = pire < -2 ? 1 : -14; } }
    else {
      const bat = t === 4 ? CL[gC] !== 4 || RG[c] > RG[gC] : t === k && CL[gC] === k && RG[c] > RG[gC];
      let sur = der ? 1 : t === 4 ? Math.min(0.95, 0.35 + RG[c] / 40 - rest * 0.05) : RG[c] === 14 ? 0.8 : RG[c] === 13 && vu[t * 14 + 13] ? 0.72 : 0.2; if (c === VINGTUN) sur = 1;
      if (t !== 4 && M.length < 7 && sur < 1) sur *= 0.7;
      if (bat) s = sur * (v + 3) - (1 - sur) * v * 1.2 - (t === 4 ? RG[c] * 0.18 : 0); else s = ami ? (der ? v : CL[gC] === 4 ? (RG[gC] > 14 ? v * 0.7 : v * 0.1) : RG[gC] === 14 ? v * 0.5 : -v * 0.4) : -v * 1.3 - (t === 4 ? RG[c] * 0.05 : RG[c] * 0.03);
      if (c === PETIT) s += bat && der ? 12 : !bat && ami && der ? 10 : !bat && ami && CL[gC] === 4 && RG[gC] >= 18 ? 7 : -16;
    }
    s += alea() * 0.6; if (s > b) { b = s; best = c; }
  }
  return best;
}
/* Jouer une donne imaginée jusqu'au bout et rendre le score du joueur j. */
function finir(m, j, alea) {
  const n = m.n, att = m.att, mains = m.mains, T = m.total; let pli = m.pli, aQui = m.aQui, nb = m.nb, plisA = m.plisA, d = m.d, b = m.b, exc = m.exc, petit = m.petit, der = null; const vu = m.vu, entame = m.entame;
  let k = -1, haut = 0, gC = -1, gJ = -1; for (const [q, c] of pli) poser(q, c);
  function poser(q, c) { const t = CL[c]; if (t === 5) return; if (k < 0) { k = t; gC = c; gJ = q; } else if (t === 4 ? CL[gC] !== 4 || RG[c] > RG[gC] : t === k && CL[gC] === k && RG[c] > RG[gC]) { gC = c; gJ = q; } if (t === 4 && RG[c] > haut) haut = RG[c]; }
  while (nb < T) {
    while (pli.length < n) {
      let c; if (m.force >= 0) { c = m.force; m.force = -1; } else { const M = mains[aQui]; c = reflexe(M, legaux(M, k, haut), k, gC, gJ < 0 ? aQui : gJ, aQui, att, n - 1 - pli.length, vu, m.preneur, entame, alea); }
      const M = mains[aQui]; M.splice(M.indexOf(c), 1); if (!pli.length && CL[c] < 4) entame[CL[c]] = att[aQui] ? 1 : 2; pli.push([aQui, c]); vu[c] = 1; poser(aQui, c); aQui = (aQui + 1) % n;
    }
    let g = gJ < 0 ? pli[0][0] : gJ; const dernier = nb === T - 1, x = pli.find(y => y[1] === EXC); let exA = false;
    if (x) { exA = att[x[0]]; if (dernier) { if (nb && (exA ? plisA === nb : plisA === 0)) g = x[0]; else exA = !exA; } }
    const ga = att[g]; for (const y of pli) if (y[1] !== EXC) { if (ga) { d += VL[y[1]]; if (y[1] === PETIT || y[1] === VINGTUN) b++; } if (y[1] === PETIT) petit = { nb, a: ga }; }
    if (x) exc = { a: exA, ech: exA !== ga }; nb++; if (ga) plisA++; der = x && g === x[0]; pli = []; k = -1; haut = 0; gC = -1; gJ = -1; aQui = g;
  }
  if (exc) { if (exc.a) { d += 9; b++; } if (exc.ech) d += exc.a ? -1 : 1; }
  const fait = d >= 2 * BUTS[b], ec = (fait ? Math.ceil(d / 2) : Math.floor(d / 2)) - BUTS[b], chA = plisA === T, chD = plisA === 0;
  const pb = petit && (petit.nb === T - 1 || ((chA || chD) && petit.nb === T - 2 && der)) ? (petit.a ? 1 : -1) : 0;
  const v = (fait ? 1 : -1) * ((25 + Math.abs(ec)) * m.c + m.pg) + pb * 10 * m.c + (chA ? (m.chelem ? 400 : 200) : 0) + (chD ? -200 : 0);
  return att[j] ? v : -v;
}
/* Imaginer où sont les cartes que le joueur j ne voit pas, d'accord avec tout ce qui a été montré. */
function imaginer(e, j, rng) {
  const n = e.n, p = e.preneur, moi = e.mains[j], su = new Set(e.joues.concat(moi)), cap = e.mains.map((M, k) => (k === j ? 0 : M.length)), mains = e.mains.map((M, k) => (k === j ? moi.slice() : []));
  const cache = e.contrat > 2 ? e.chien.length : j === p ? 0 : e.ecart.length, E = []; let capE = cache;
  if (j === p) e.ecart.forEach(c => su.add(c)); else e.ecartA.forEach(c => { su.add(c); E.push(c); capE--; });
  const sur = (k, c) => { if (!su.has(c) && cap[k] > 0) { su.add(c); mains[k].push(c); cap[k]--; } };
  if (e.montre && j !== p) for (const c of e.chien) if (atout(c) || c === 'EX' || rang(c) === 14) sur(p, c);
  for (const q of e.poi) if (q.j !== j) q.cartes.forEach(c => sur(q.j, c));
  const R = melange(JEU.filter(c => !su.has(c)), rng), fixe = { cap: cap.slice(), mains: mains.map(M => M.slice()), capE };
  const peut = (c, k) => k !== j && !(c !== 'EX' && e.vides[k].includes(c[0])) && !(atout(c) && rang(c) > e.plafond[k]);
  /* la carte appelée n'est ni chez le preneur (sauf s'il s'est appelé, ce qui est rare) ni, à la petite et à la garde, dans son écart */
  const choix = c => { const L = []; for (let k = 0; k < n; k++) if (peut(c, k) && !(c === e.appel && k === p)) L.push(k); if (cache && !(e.contrat <= 2 && (atout(c) || c === 'EX' || rang(c) === 14 || c === e.appel))) L.push(n); return L; };
  const X = R.map(c => [c, choix(c)]).sort((a, b) => a[1].length - b[1].length);
  for (let essai = 0; essai < 12; essai++) {
    const C = fixe.cap.slice(), H = fixe.mains.map(M => M.slice()), Q = E.slice(); let qE = fixe.capE, ok = true;
    for (const [c, L] of X) {
      let tot = 0; const W = L.map(k => { const q = k === n ? qE : C[k]; let w = q; if (k === p && (atout(c) || c === 'EX')) w *= 1.9; else if (k === p && rang(c) === 14) w *= 1.4; if (k === n && e.contrat <= 2) w *= rang(c) > 10 ? 1.5 : 1; tot += w; return w; });
      let r = rng() * tot, k = -1; if (tot <= 0) { ok = essai === 11; if (!ok) break; k = C.findIndex(q => q > 0); if (k < 0) k = n; } else for (let i = 0; i < L.length; i++) { r -= W[i]; if (W[i] > 0) { k = L[i]; if (r <= 0) break; } }
      if (k === n) { Q.push(c); qE--; } else { H[k].push(c); C[k]--; }
    }
    if (ok) return { mains: H, cache: Q };
  }
}
/* ia : { mondes : répartitions imaginées, ms : temps à ne pas dépasser } */
function choisir(e, j, rng, ia) {
  rng = rng || Math.random; const P = permis(e, j); if (P.length === 1) return P[0];
  ia = ia || {}; const n = e.n, T = TABLE[n].main, t0 = Date.now(), M = e.mains[j];
  /* Deux petites cartes voisines se valent : inutile d'essayer les deux. */
  const vus = new Set(e.joues.concat(M)), L = P.slice().sort((a, b) => (a < b ? -1 : 1)).filter((c, i, A) => { if (!i || c === 'EX' || A[i - 1] === 'EX' || A[i - 1][0] !== c[0] || val(c) !== val(A[i - 1])) return true; for (let r = rang(A[i - 1]) + 1; r < rang(c); r++) if (!vus.has(c[0] + deux(r))) return true; return false; });
  if (L.length === 1) return L[0]; const S = L.map(() => 0), pg = e.poi.reduce((s, p) => s + PRIMES[p.k], 0); let faits = 0;
  for (let w = 0; w < (ia.mondes || 14); w++) {
    if (w >= 3 && ia.ms && Date.now() - t0 > ia.ms) break;
    const m = imaginer(e, j, rng); if (!m) continue; let as = e.n === 5 ? m.mains.findIndex(H => H.includes(e.appel)) : -1; if (e.n === 5 && e.su) as = e.assoc; if (as === e.preneur) as = -1;
    const att = Array.from({ length: n }, (_, k) => k === e.preneur || k === as), fixes = e.contrat === 4 ? m.cache : e.contrat <= 2 ? (j === e.preneur ? e.ecart : m.cache) : [];
    /* les plis déjà faits : leurs points, selon les camps de ce monde */
    let d = somme(fixes), b = fixes.filter(bout).length, pa = 0, exc = null, petit = null; const entame = [0, 0, 0, 0];
    for (const q of e.plis || []) { const ga = att[q.g]; if (ga) pa++; for (const c of q.c) { if (c === 'EX') exc = { a: att[q.x], ech: att[q.x] !== ga }; else { if (ga) { d += val(c); if (bout(c)) b++; } if (c === 'A01') petit = { nb: -1, a: ga }; } } const k0 = q.k ? 'PCKT'.indexOf(q.k) : -1; if (k0 >= 0) entame[k0] = att[q.o] ? 1 : 2; }
    const vu = new Uint8Array(78); e.joues.forEach(c => { vu[ID[c]] = 1; }); const graine = Math.floor(rng() * 2147483646) + 1;
    L.forEach((c, i) => { let z = graine; const alea = () => { z = (z * 48271) % 2147483647; return z / 2147483647; };
      S[i] += finir({ n, att, mains: m.mains.map(H => H.map(y => ID[y])), pli: e.pli.map(y => [y.j, ID[y.c]]), aQui: j, nb: e.nb, plisA: pa, d, b, exc, petit, c: e.contrat, pg, chelem: e.chelem, preneur: e.preneur, total: T, vu: vu.slice(), entame: entame.slice(), force: ID[c] }, j, alea); });
    faits++;
  }
  if (!faits) return L[0]; let k = 0; S.forEach((s, i) => { if (s > S[k]) k = i; }); return L[k];
}
/* Un robot montre toujours sa poignée s'il est preneur et fort, ou en défense seulement si elle est double. */
const montrerPoignee = (e, j) => { const p = poignee(e, j); return !!p && (attaque(e, j) ? true : p.k > 0); };

/* Garder les plis passés (pour les robots) sans alourdir le jeu : rangé à part. */
const jouer2 = (e, c, montrer) => { if (!e.plis || !e.nb && !e.pli.length) e.plis = []; const ev = jouer(e, c, montrer), p = ev.find(x => x.t === 'pli'); if (p) { const x = p.pli.find(y => y.c === 'EX'); e.plis.push({ g: p.g, o: p.pli[0].j, k: p.pli[0].c === 'EX' ? '' : p.pli[0].c[0], c: p.pli.map(y => y.c), x: x ? x.j : -1 }); } return ev; };

return { COULEURS, NOMS, RANGS, CONTRATS, JEU, TABLE, BUTS, PRIMES, coul, rang, atout, bout, val, somme, nomCarte, nouvelle, donner, permisE, encherir, appelables, appeler, ecartables, pourquoiEcart, ecarter, attaque, demandee, gagnant, jouables, permis, pourquoi, poignee, jouer: jouer2, rangs, force, parler, choisirAppel, choisirEcart, tenterChelem, choisir, montrerPoignee, SEUILS };
});
