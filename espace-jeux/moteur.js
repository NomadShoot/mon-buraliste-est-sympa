/* Moteur des concours : tirages, tableaux, classements, feuilles de marque.
   Aucun affichage ici, pour pouvoir tout tester (voir tests/moteur.test.js). */
(function (racine) {
const J = typeof module !== 'undefined' ? require('./jeux.js') : racine.Jeux;
let hasard = Math.random;
let compteur = 0;
const uid = () => (Date.now().toString(36) + (compteur++ % 1296).toString(36).padStart(2, '0') + Math.random().toString(36).slice(2, 5));
const melanger = t => { t = t.slice(); for (let i = t.length - 1; i > 0; i--) { const j = Math.floor(hasard() * (i + 1)); [t[i], t[j]] = [t[j], t[i]]; } return t; };
const memes = (x, y) => x === y || (!!x && !!y && x.length === y.length && x.every((v, i) => v === y[i]));

/* ---------- création ---------- */
function nouvelleEpreuve(jeu, variante) {
  const j = J.JEUX[jeu], v = j.variantes[variante];
  return { id: uid(), jeu, variante, nom: '', p: { ...J.BASE, ...j.base, ...(v.p || {}), ...(v.format ? { format: v.format } : {}) }, o: { ...(v.o || {}) }, taille: v.taille, coef: 1, lance: false, matchs: [], places: {}, chrono: null };
}
const nomEpreuve = e => e.nom || (e.jeu === 'autre' ? J.JEUX.autre.variantes[e.variante].nom : J.JEUX[e.jeu].nom);
const nomVariante = e => J.JEUX[e.jeu].variantes[e.variante].nom;
const feuilleDe = e => J.JEUX[e.jeu].variantes[e.variante].feuille || J.JEUX[e.jeu].feuille;

function nouveauConcours(nom) {
  return { v: 1, id: uid(), nom: nom || 'Concours', date: new Date().toISOString().slice(0, 10), cree: Date.now(), mode: 'equipes', taille: 2, participants: [], epreuves: [], general: { bareme: 'place', perso: '10, 8, 6, 5, 4, 3, 2, 1' }, lots: '' };
}
const estTournante = c => c.mode === 'tournante';
const actifs = c => c.participants.filter(p => !p.out);
const idsTries = c => { const a = actifs(c); return [...melanger(a.filter(p => p.tete)), ...melanger(a.filter(p => !p.tete))].map(p => p.id); };

/* Formule conseillée selon le jeu et le nombre d'inscrits */
function conseiller(c, e, n) {
  const v = J.JEUX[e.jeu].variantes[e.variante];
  if (v.format === 'place') return { format: 'place' };
  if (estTournante(c)) return { format: 'rondes', rondes: n < 8 ? 3 : 4, finale: 0 };
  if (n <= 5) return { format: 'championnat', finale: 0, retour: n <= 3 };
  if (c.epreuves.length > 1) return { format: 'rondes', rondes: Math.min(n - 1, 3), finale: 0 };
  if (e.jeu === 'flechettes') return { format: 'poules', taillePoule: 4, qualifies: 2 };
  return { format: 'rondes', rondes: Math.min(n - 1, 4), finale: 0 };
}

/* ---------- matchs ---------- */
const mk = (ph, tour, a, b, plus) => ({ id: uid(), ph, tour, g: 0, a, b, sa: null, sb: null, ok: false, ex: false, src: null, lieu: 0, ...plus });
function gagnant(m) { if (!m.ok) return null; if (m.ex) return m.a.length ? m.a : m.b; return m.sa > m.sb ? m.a : m.sb > m.sa ? m.b : null; }
function perdant(m) { if (!m.ok) return null; if (m.ex) return []; return m.sa > m.sb ? m.b : m.sb > m.sa ? m.a : null; }

function depuis(idx, s) {
  const m = idx[s.m]; if (!m) return null;
  if (s.r === 'V') return gagnant(m);
  if (s.r === 'P') return perdant(m);
  /* '1P' : le perdant de son premier vrai match */
  if (!m.ex) return perdant(m);
  const x = gagnant(m), n = idx[s.m2];
  if (!x || !x.length) return [];
  const y = n && perdant(n);
  return y ? (memes(y, x) ? x : []) : null;
}
/* Propage les vainqueurs ; si un résultat corrigé change une affiche, le score de cette affiche est effacé. */
function resoudre(e) {
  const idx = {}; e.matchs.forEach(m => { idx[m.id] = m; });
  for (const m of e.matchs) {
    if (m.src) for (const k of ['a', 'b']) if (m.src[k]) {
      const n = depuis(idx, m.src[k]);
      if (!memes(n, m[k])) { m[k] = n; m.ok = false; m.sa = m.sb = null; m.ex = false; m.lieu = 0; delete m.f; delete m.t; }
    }
    if (m.a && m.b && (!m.a.length || !m.b.length)) { m.ex = true; m.ok = true; m.lieu = 0; }
  }
}
/* Donne une place (terrain, table, cible) aux matchs prêts, sans appeler deux fois la même équipe. */
function affecter(c) {
  const pris = new Set();
  const enCours = c.epreuves.filter(e => e.lance);
  enCours.forEach(e => e.matchs.forEach(m => { if (m.lieu && !m.ok) [...(m.a || []), ...(m.b || [])].forEach(i => pris.add(i)); }));
  for (const e of enCours) {
    const occ = new Set(e.matchs.filter(m => m.lieu && !m.ok).map(m => m.lieu));
    const attente = e.matchs.filter(m => !m.ok && !m.lieu && m.a && m.b).sort((x, y) => (x.ph === 'P' && y.ph === 'P' ? x.tour - y.tour : 0));
    for (const m of attente) {
      let l = 1; while (occ.has(l)) l++;
      if (l > e.p.lieux) break;
      const js = [...m.a, ...m.b];
      if (js.some(i => pris.has(i))) continue;
      m.lieu = l; occ.add(l); js.forEach(i => pris.add(i));
    }
  }
}
const maj = c => { c.epreuves.forEach(resoudre); affecter(c); return c; };

/* ---------- tirage des parties ---------- */
function historique(e) {
  const vus = {}, ex = {};
  const add = (x, y) => { (vus[x] = vus[x] || {})[y] = (vus[x][y] || 0) + 1; };
  e.matchs.filter(m => m.ph === 'R').forEach(m => {
    if (m.ex) { [...m.a, ...m.b].forEach(i => { ex[i] = (ex[i] || 0) + 1; }); return; }
    m.a.forEach(x => m.b.forEach(y => { add(x, y); add(y, x); }));
  });
  return { vus, ex };
}
function apparier(ids, vus) {
  let essais = 0;
  const deja = (x, y) => (vus[x] && vus[x][y]) || 0;
  const chercher = reste => {
    if (!reste.length) return [];
    if (++essais > 4000) return null;
    const [x, ...r] = reste;
    for (let i = 0; i < r.length; i++) if (!deja(x, r[i])) {
      const s = chercher(r.filter((_, k) => k !== i));
      if (s) return [[x, r[i]], ...s];
    }
    return null;
  };
  const s = chercher(ids);
  if (s) return s;
  /* impossible sans revanche : on limite les répétitions */
  const out = [], r = ids.slice();
  while (r.length) { const x = r.shift(); let b = 0; r.forEach((y, i) => { if (deja(x, y) < deja(x, r[b])) b = i; }); out.push([x, r.splice(b, 1)[0]]); }
  return out;
}
function rondeEquipes(c, e, tour) {
  const { vus, ex } = historique(e);
  const niveau = e.p.tirage === 'niveau' && tour > 1;
  const actif = new Set(actifs(c).map(p => p.id));
  const base = niveau ? classement(e, [...actif]).map(l => l.id) : [...actif];
  const revanches = P => P.filter(([x, y]) => vus[x] && vus[x][y]).length;
  let best = null, cout = Infinity;
  for (let k = 0; k < (niveau ? 1 : 40) && cout > 0; k++) {
    let ids = niveau ? base : melanger(base), libre = null;
    if (ids.length % 2) {
      const min = Math.min(...ids.map(i => ex[i] || 0));
      libre = [...ids].reverse().find(i => (ex[i] || 0) === min);
      ids = ids.filter(i => i !== libre);
    }
    const paires = apparier(ids, vus);
    let q = 10 * revanches(paires);
    if (!niveau && ids.length <= 16 && tour < e.p.rondes) {
      /* petits concours : vérifier que la partie suivante sera encore possible sans revanche */
      const v2 = {}; Object.keys(vus).forEach(x => { v2[x] = { ...vus[x] }; });
      paires.forEach(([x, y]) => { (v2[x] = v2[x] || {})[y] = 1; (v2[y] = v2[y] || {})[x] = 1; });
      q += apparier(ids, v2).filter(([x, y]) => v2[x][y]).length;
    }
    if (q < cout) { cout = q; best = { paires, libre }; }
  }
  return [...best.paires.map(([x, y]) => mk('R', tour, [x], [y])), ...(best.libre ? [mk('R', tour, [best.libre], [])] : [])];
}
/* Mêlée tournante : on cherche le tirage qui change le plus les partenaires et les adversaires. */
function taillesMelee(n, k, surnombre) {
  const eq = [];
  if (surnombre && k === 3) { const m = Math.ceil(n / 6), manque = 6 * m - n; if (n >= 4 && manque <= 2 * m) { for (let i = 0; i < 2 * m; i++) eq.push(3); for (let i = 0; i < manque; i++) eq[2 * m - 1 - i]--; return eq; } }
  const m = Math.floor(n / (2 * k));
  for (let i = 0; i < 2 * m; i++) eq.push(k);
  if (surnombre && k > 1) { const r = Math.min(n - 2 * m * k, 2 * m); for (let i = 0; i < r; i++) eq[2 * m - 1 - i]++; }
  return eq;
}
function rondeMelee(c, e, tour) {
  const ids = actifs(c).map(p => p.id), k = e.taille || 1;
  const eq = taillesMelee(ids.length, k, e.p.surnombre), joue = eq.reduce((a, b) => a + b, 0);
  const avec = {}, contre = {}, ex = {};
  const add = (o, x, y) => { const q = x < y ? x + '|' + y : y + '|' + x; o[q] = (o[q] || 0) + 1; };
  const lit = (o, x, y) => o[x < y ? x + '|' + y : y + '|' + x] || 0;
  const paires = (t, f) => { for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length; j++) f(t[i], t[j]); };
  e.matchs.filter(m => m.ph === 'R').forEach(m => {
    if (m.ex) { m.a.forEach(i => { ex[i] = (ex[i] || 0) + 1; }); return; }
    paires(m.a, (x, y) => add(avec, x, y)); paires(m.b, (x, y) => add(avec, x, y));
    m.a.forEach(x => m.b.forEach(y => add(contre, x, y)));
  });
  const essais = ids.length > 60 ? 150 : 500;
  let best = null, cout = Infinity;
  for (let t = 0; t < essais && cout > 0; t++) {
    /* ceux qui ont déjà été exempts jouent d'office */
    const ordre = melanger(ids).sort((x, y) => (ex[y] || 0) - (ex[x] || 0));
    const joueurs = melanger(ordre.slice(0, joue)), rest = ordre.slice(joue);
    let p = 0; const eqs = eq.map(s => joueurs.slice(p, p += s));
    let k2 = 0;
    eqs.forEach(q => paires(q, (x, y) => { k2 += 4 * lit(avec, x, y); }));
    for (let i = 0; i < eqs.length; i += 2) eqs[i].forEach(x => eqs[i + 1].forEach(y => { k2 += lit(contre, x, y); }));
    if (k2 < cout) { cout = k2; best = { eqs, rest }; }
  }
  const out = [];
  for (let i = 0; i < best.eqs.length; i += 2) out.push(mk('R', tour, best.eqs[i], best.eqs[i + 1]));
  best.rest.forEach(x => out.push(mk('R', tour, [x], [])));
  return out;
}
const rondeActuelle = e => e.matchs.reduce((t, m) => (m.ph === 'R' ? Math.max(t, m.tour) : t), 0);
function ajouterRonde(c, e) {
  const t = rondeActuelle(e) + 1;
  e.matchs.push(...(estTournante(c) && e.taille > 1 ? rondeMelee(c, e, t) : rondeEquipes(c, e, t)));
}

/* ---------- poules ---------- */
function tousContreTous(ids, ph, g, retour) {
  const t = ids.slice(); if (t.length % 2) t.push(null);
  const n = t.length, out = [];
  for (let r = 0; r < n - 1; r++) {
    for (let i = 0; i < n / 2; i++) { const x = t[i], y = t[n - 1 - i]; if (x && y) out.push(r % 2 ? [r + 1, y, x] : [r + 1, x, y]); }
    t.splice(1, 0, t.pop());
  }
  if (retour) out.push(...out.map(([r, x, y]) => [r + n - 1, y, x]));
  return out.map(([r, x, y]) => mk(ph, r, [x], [y], { g }));
}
function pouleBarrage(ids, g) {
  const q = [0, 1, 2, 3].map(i => (ids[i] ? [ids[i]] : []));
  const m1 = mk('P', 1, q[0], q[1], { g, nom: '1er match' }), m2 = mk('P', 1, q[2], q[3], { g, nom: '1er match' });
  const s = (m, r) => ({ m: m.id, r });
  const mg = mk('P', 2, null, null, { g, nom: 'Gagnants', src: { a: s(m1, 'V'), b: s(m2, 'V') } });
  const mp = mk('P', 2, null, null, { g, nom: 'Perdants', src: { a: s(m1, 'P'), b: s(m2, 'P') } });
  const ba = mk('P', 3, null, null, { g, nom: 'Barrage', src: { a: s(mg, 'P'), b: s(mp, 'V') } });
  return [m1, m2, mg, mp, ba];
}
function nbPoules(n, e) { const t = e.p.typePoule === 'barrage' ? 4 : e.p.taillePoule; return Math.max(1, Math.ceil(n / t)); }
function fairePoules(ids, e) {
  const n = nbPoules(ids.length, e), g = Array.from({ length: n }, () => []);
  ids.forEach((id, i) => { const r = Math.floor(i / n), k = i % n; g[r % 2 ? n - 1 - k : k].push(id); });
  return g.flatMap((t, i) => (e.p.typePoule === 'barrage' && t.length > 2 ? pouleBarrage(t, i) : tousContreTous(t, 'P', i, e.p.retour)));
}
const idsPoule = ms => [...new Set(ms.flatMap(m => [...(m.a || []), ...(m.b || [])]))];
function poules(e) {
  const g = {}; e.matchs.filter(m => m.ph === 'P').forEach(m => { (g[m.g] = g[m.g] || []).push(m); });
  return Object.keys(g).map(k => {
    const ms = g[k], ba = ms.find(m => m.nom === 'Barrage');
    let l = classement(e, idsPoule(ms), ms);
    if (ba) {
      const mg = ms.find(m => m.nom === 'Gagnants'), mp = ms.find(m => m.nom === 'Perdants');
      const o = [gagnant(mg), gagnant(ba), perdant(ba), perdant(mp)].map(x => x && x[0]);
      const pos = i => { const k2 = o.indexOf(i); return k2 < 0 ? 9 : k2; };
      l = l.map((x, i) => [x, i]).sort((x, y) => pos(x[0].id) - pos(y[0].id) || x[1] - y[1]).map(([x], i) => ({ ...x, rang: i + 1 }));
    }
    return { g: +k, matchs: ms, lignes: l, fini: ms.every(m => m.ok) };
  });
}

/* ---------- tableau final ---------- */
function ordreTetes(n) { let t = [1]; while (t.length < n) { const s = t.length * 2 + 1; t = t.flatMap(x => [x, s - x]); } return t; }
function tableau(ph, cotes, e, groupe) {
  let P = 2; while (P < cotes.length) P *= 2;
  const ordre = ordreTetes(P), pl = ordre.map(s => cotes[s - 1] || []);
  if (groupe) for (let i = 0; i < P; i += 2) {
    /* éviter deux équipes d'une même poule dès le premier tour */
    const g = q => (q && q.length ? groupe[q[0]] : undefined);
    if (g(pl[i]) === undefined || g(pl[i]) !== g(pl[i + 1])) continue;
    for (let j = 1; j < P; j += 2) if (j !== i + 1 && pl[j].length && g(pl[j]) !== g(pl[i]) && g(pl[i + 1]) !== g(pl[j - 1])) { [pl[i + 1], pl[j]] = [pl[j], pl[i + 1]]; break; }
  }
  return monter(ph, pl.map(q => ({ q })), e);
}
function monter(ph, places, e) {
  const out = []; let tour = 1, niv = places;
  while (niv.length > 1) {
    const suiv = [];
    for (let i = 0; i < niv.length; i += 2) {
      const x = niv[i], y = niv[i + 1];
      const m = mk(ph, tour, x.q || null, y.q || null, { g: i / 2, src: x.s || y.s ? { ...(x.s ? { a: x.s } : {}), ...(y.s ? { b: y.s } : {}) } : null });
      out.push(m); suiv.push({ s: { m: m.id, r: 'V' } });
    }
    niv = suiv; tour++;
  }
  const demies = out.filter(m => m.tour === tour - 2);
  if (ph === 'A' && e.p.petite && demies.length === 2) out.push(mk(ph, tour - 1, null, null, { g: 1, petite: true, src: { a: { m: demies[0].id, r: 'P' }, b: { m: demies[1].id, r: 'P' } } }));
  return out;
}
function tableauElimination(ids, e) {
  const A = tableau('A', ids.map(i => [i]), e);
  const r1 = A.filter(m => m.tour === 1), r2 = A.filter(m => m.tour === 2 && !m.petite);
  if (!e.p.consolante || r1.length < 4) return A;
  const B = monter('B', r1.map((m, i) => ({ s: { m: m.id, r: '1P', m2: r2[Math.floor(i / 2)].id } })), e);
  return [...A, ...B];
}
const nbTours = (e, ph) => e.matchs.reduce((t, m) => (m.ph === ph ? Math.max(t, m.tour) : t), 0);
function nomTour(e, m) {
  if (m.petite) return 'Match pour la 3e place';
  const r = nbTours(e, m.ph) - m.tour;
  return r === 0 ? 'Finale' : r === 1 ? 'Demi-finales' : r === 2 ? 'Quarts de finale' : r === 3 ? 'Huitièmes de finale' : r === 4 ? 'Seizièmes de finale' : 'Tour ' + m.tour;
}

/* ---------- classements ---------- */
function classement(e, ids, ms) {
  ms = (ms || e.matchs.filter(m => m.ph === 'R' || m.ph === 'P')).filter(m => m.ok);
  const s = {}; ids.forEach(id => { s[id] = { id, j: 0, v: 0, n: 0, d: 0, pour: 0, contre: 0, diff: 0, adv: [] }; });
  ms.forEach(m => {
    if (m.ex) {
      if (m.ph !== 'R') return;
      m.a.forEach(i => { const l = s[i]; if (l) { l.j++; l.v++; l.pour += e.p.exA; l.contre += e.p.exB; } });
      return;
    }
    [[m.a, m.sa, m.sb, m.b], [m.b, m.sb, m.sa, m.a]].forEach(([q, x, y, o]) => q.forEach(i => {
      const l = s[i]; if (!l) return;
      l.j++; l.pour += x; l.contre += y; l.adv.push(...o);
      if (x > y) l.v++; else if (x < y) l.d++; else l.n++;
    }));
  });
  const L = Object.values(s);
  L.forEach(l => { l.diff = l.pour - l.contre; l.pts = l.v + l.n / 2; });
  L.forEach(l => { l.force = l.adv.reduce((t, i) => t + (s[i] ? s[i].pts : 0), 0); });
  if (e.p.departage === 'confrontation') L.forEach(l => {
    l.entre = 0;
    ms.forEach(m => { if (m.ex) return; const o = m.a.includes(l.id) ? m.b : m.b.includes(l.id) ? m.a : null; if (o && o.some(i => s[i] && s[i].pts === l.pts) && memes(gagnant(m), m.a.includes(l.id) ? m.a : m.b)) l.entre++; });
  });
  const cles = e.p.classement === 'points' ? ['pour', 'pts', 'diff'] : e.p.departage === 'buchholz' ? ['pts', 'force', 'diff', 'pour'] : e.p.departage === 'confrontation' ? ['pts', 'entre', 'diff', 'pour'] : ['pts', 'diff', 'pour'];
  const cmp = (x, y) => { for (const k of cles) if (x[k] !== y[k]) return y[k] - x[k]; return 0; };
  return ranger(L, cmp);
}
function ranger(L, cmp) {
  L.sort(cmp);
  L.forEach((l, i) => { l.rang = i && cmp(L[i - 1], l) === 0 ? L[i - 1].rang : i + 1; });
  L.forEach(l => { l.exaequo = L.filter(x => x.rang === l.rang).length > 1; });
  return L;
}
function niveaux(e, ph) {
  const n = {}, T = nbTours(e, ph);
  e.matchs.filter(m => m.ph === ph).forEach(m => {
    [...(m.a || []), ...(m.b || [])].forEach(i => { if (!m.petite) n[i] = Math.max(n[i] || 0, m.tour); });
    if (m.ok && m.tour === T) { const g = gagnant(m); if (g) g.forEach(i => { n[i] = m.petite ? T - 0.5 : T + 1; }); }
  });
  return n;
}
function classementFinal(c, e) {
  const tous = c.participants.map(p => p.id);
  if (e.p.format === 'place') {
    const L = tous.filter(i => e.places[i] !== undefined).map(id => ({ id, place: e.places[id] }));
    return ranger(L, (x, y) => (e.sensPoints ? y.place - x.place : x.place - y.place));
  }
  const joue = new Set(e.matchs.flatMap(m => [...(m.a || []), ...(m.b || [])]));
  const ids = tous.filter(i => joue.has(i));
  const q = classement(e, ids);
  if (!e.matchs.some(m => m.ph === 'A')) return q;
  const A = niveaux(e, 'A'), B = niveaux(e, 'B');
  const V = {}; e.matchs.forEach(m => { const g = !m.ex && gagnant(m); if (g) g.forEach(i => { V[i] = (V[i] || 0) + 1; }); });
  q.forEach(l => { l.na = A[l.id] || 0; l.nb = B[l.id] || 0; l.nq = l.na || l.nb || e.p.format === 'elimination' ? 0 : -l.rang; l.v = V[l.id] || 0; });
  return ranger(q, (x, y) => y.na - x.na || y.nb - x.nb || y.nq - x.nq);
}
function general(c) {
  const n = c.participants.length, perso = String(c.general.perso || '').split(/[^\d.]+/).filter(Boolean).map(Number);
  const L = c.participants.map(p => ({ id: p.id, total: 0, par: {}, best: 0 })), idx = {};
  L.forEach(l => { idx[l.id] = l; });
  c.epreuves.forEach(e => {
    if (!e.lance) return;
    classementFinal(c, e).forEach(r => {
      let x = c.general.bareme === 'victoires' ? (e.p.format === 'place' ? (r.rang === 1 ? 1 : 0) : r.v) : c.general.bareme === 'perso' ? perso[r.rang - 1] || 0 : n - r.rang + 1;
      if (e.p.format !== 'place' && !e.matchs.some(m => m.ok)) x = 0;
      x = Math.round(x * (e.coef === undefined ? 1 : e.coef) * 100) / 100;
      const l = idx[r.id]; if (!l) return;
      l.par[e.id] = x; l.total = Math.round((l.total + x) * 100) / 100; l.best += r.rang === 1 ? 1 : 0;
    });
  });
  return ranger(L, (x, y) => y.total - x.total || y.best - x.best);
}

/* ---------- déroulement ---------- */
const reste = e => e.matchs.filter(m => !m.ok).length;
const aTableau = e => e.matchs.some(m => m.ph === 'A');
function veutFinale(e) {
  if (aTableau(e) || e.p.format === 'elimination' || e.p.format === 'place') return false;
  return e.p.format === 'poules' || e.p.finale > 1;
}
function etape(c, e) {
  if (!e.lance) return 'attente';
  if (e.p.format === 'place') return actifs(c).every(p => e.places[p.id] !== undefined) ? 'fini' : 'places';
  if (reste(e)) return 'scores';
  if (!aTableau(e)) {
    if (e.p.format === 'rondes' && rondeActuelle(e) < e.p.rondes) return 'ronde';
    if (veutFinale(e) && !(estTournante(c) && e.taille > 1)) return 'finale';
  }
  return 'fini';
}
function minimum(c, e) { return e.p.format === 'place' ? 2 : estTournante(c) ? Math.max(2, 2 * (e.taille || 1)) : 2; }
function lancer(c, e) {
  const n = actifs(c).length;
  if (n < minimum(c, e)) throw new Error('Il faut au moins ' + minimum(c, e) + (estTournante(c) || c.taille === 1 ? ' joueurs.' : ' équipes.'));
  if (estTournante(c) && e.taille > 1 && e.p.format !== 'place') e.p.format = 'rondes';
  e.lance = true; e.matchs = []; e.places = {};
  if (e.p.format === 'rondes') ajouterRonde(c, e);
  else if (e.p.format === 'championnat') e.matchs = tousContreTous(idsTries(c), 'P', 0, e.p.retour);
  else if (e.p.format === 'poules') e.matchs = fairePoules(idsTries(c), e);
  else if (e.p.format === 'elimination') e.matchs = tableauElimination(idsTries(c), e);
  maj(c);
}
function lancerFinale(c, e) {
  const actif = new Set(actifs(c).map(p => p.id));
  if (e.p.format !== 'poules') {
    const ids = classement(e, [...actif]).slice(0, e.p.finale).map(l => [l.id]);
    e.matchs.push(...tableau('A', ids, e));
  } else {
    const ps = poules(e), q = e.p.typePoule === 'barrage' ? 2 : e.p.qualifies, groupe = {}, A = [], B = [];
    const moy = (x, y) => y.pts / (y.j || 1) - x.pts / (x.j || 1) || y.diff / (y.j || 1) - x.diff / (x.j || 1);
    const max = Math.max(...ps.map(p => p.lignes.length));
    for (let r = 0; r < max; r++) {
      const L = ps.filter(p => p.lignes[r]).map(p => ({ ...p.lignes[r], g: p.g })).filter(l => actif.has(l.id)).sort(moy);
      L.forEach(l => { groupe[l.id] = l.g; (r < q ? A : B).push([l.id]); });
    }
    if (A.length < 2) A.push(...B.splice(0, 2 - A.length));
    e.matchs.push(...tableau('A', A, e, groupe));
    if (e.p.consolante && B.length > 1) e.matchs.push(...tableau('B', B, e, groupe));
  }
}
function avancer(c, e) {
  const s = etape(c, e);
  if (s === 'attente') lancer(c, e);
  else if (s === 'ronde') ajouterRonde(c, e);
  else if (s === 'finale') lancerFinale(c, e);
  return maj(c);
}
/* Revient d'une étape : enlève les finales, sinon la dernière partie, sinon tout. */
function reculer(c, e) {
  const t = rondeActuelle(e);
  if (e.p.format !== 'elimination' && aTableau(e)) e.matchs = e.matchs.filter(m => m.ph !== 'A' && m.ph !== 'B');
  else if (t > 1) e.matchs = e.matchs.filter(m => m.tour !== t);
  else { e.lance = false; e.matchs = []; e.places = {}; e.chrono = null; }
  return maj(c);
}
function scorer(c, e, id, sa, sb, f) {
  const m = e.matchs.find(x => x.id === id);
  if (!m || !m.a || !m.b || m.ex) throw new Error('Ce match n’est pas prêt.');
  if ((m.ph === 'P' || m.ph === 'R') && aTableau(e) && e.p.format !== 'elimination') throw new Error('Les finales sont lancées. Revenez d’une étape pour corriger ce score.');
  if (![sa, sb].every(x => Number.isFinite(x) && x >= 0 && x <= 99999)) throw new Error('Indiquez les deux scores.');
  if (sa === sb && (!e.p.nul || m.ph === 'A' || m.ph === 'B' || m.nom)) throw new Error('Il faut un vainqueur : les deux scores sont égaux.');
  m.sa = sa; m.sb = sb; m.ok = true; m.lieu = 0; if (f) m.f = f; if (!m.t) m.t = Date.now();
  return maj(c);
}
function effacer(c, e, id) {
  const m = e.matchs.find(x => x.id === id); if (!m || m.ex) return c;
  if ((m.ph === 'P' || m.ph === 'R') && aTableau(e) && e.p.format !== 'elimination') throw new Error('Les finales sont lancées. Revenez d’une étape pour corriger ce score.');
  m.ok = false; m.sa = m.sb = null; delete m.f; delete m.t;
  return maj(c);
}
/* Durée et nombre de matchs estimés */
function estimer(c, e, n) {
  const p = e.p; if (p.format === 'place' || n < 2) return { matchs: 0, min: 0, parEquipe: 0 };
  const L = Math.max(1, p.lieux); let min = 0, tot = 0, par = '';
  const bloc = k => { if (k > 0) { tot += k; min += Math.ceil(k / L) * p.duree; } };
  const tab = (k, petite) => { let P = 2; while (P < k) P *= 2; bloc(k - P / 2); for (P /= 2; P > 1; P /= 2) bloc(P / 2); if (petite && k > 3) tot++; };
  if (p.format === 'rondes') { const k = estTournante(c) ? taillesMelee(n, e.taille || 1, p.surnombre).length / 2 : Math.floor(n / 2); for (let i = 0; i < p.rondes; i++) bloc(k); par = p.rondes; if (p.finale > 1 && !estTournante(c)) tab(Math.min(n, p.finale), p.petite); }
  else if (p.format === 'elimination') { tab(n, p.petite); par = p.consolante && n > 4 ? 'au moins 2' : 'au moins 1'; if (p.consolante && n > 4) tot += Math.floor(n / 2) - 1; }
  else {
    const nb = p.format === 'championnat' ? 1 : nbPoules(n, e), t = Array.from({ length: nb }, (_, i) => Math.floor(n / nb) + (i < n % nb ? 1 : 0));
    const k = p.typePoule === 'barrage' && p.format === 'poules' ? t.reduce((s, x) => s + (x > 3 ? 5 : 3), 0) : t.reduce((s, x) => s + x * (x - 1) / 2, 0) * (p.retour ? 2 : 1);
    const m = Math.max(...t), tours = p.typePoule === 'barrage' && p.format === 'poules' ? 3 : (m % 2 ? m : m - 1) * (p.retour ? 2 : 1);
    tot += k; min += Math.max(tours, Math.ceil(k / L)) * p.duree;
    par = p.typePoule === 'barrage' && p.format === 'poules' ? '2 ou 3' : (Math.min(...t) === m ? '' : 'au moins ') + (Math.min(...t) - 1) * (p.retour ? 2 : 1);
    const q = p.format === 'poules' ? nb * (p.typePoule === 'barrage' ? 2 : p.qualifies) : p.finale; if (q > 1) tab(Math.min(n, q), p.petite);
  }
  return { matchs: tot, min, parEquipe: par };
}

/* Façons d'organiser un concours selon le nombre de joueurs, la plus adaptée en premier. */
function proposer(c, e, joueurs) {
  const k = c.taille, km = e.taille || k, T = Math.floor(joueurs / k), L = []; /* km : en mêlée, chaque épreuve a sa taille d'équipe */
  if (joueurs < 2 || e.p.format === 'place') return L;
  const ajout = (cle, mode, p, titre) => {
    const x = JSON.parse(JSON.stringify(e)), f = { ...c, mode, epreuves: c.epreuves }, n = mode === 'tournante' ? joueurs : T;
    Object.assign(x.p, p); x.taille = mode === 'tournante' ? km : k;
    x.p.lieux = Math.max(1, mode === 'tournante' ? taillesMelee(n, km, x.p.surnombre).length / 2 : Math.floor(T / 2));
    const s = estimer(f, x, n), repos = mode === 'tournante' ? n - taillesMelee(n, km, x.p.surnombre).reduce((a, b) => a + b, 0) : T % 2;
    L.push({ cle, mode, titre, p: { ...p, lieux: x.p.lieux }, equipes: mode === 'tournante' ? 0 : T, lieux: x.p.lieux, repos: p.format === 'elimination' || p.format === 'poules' ? 0 : repos, ...s });
  };
  const juste = joueurs % k === 0 && T >= 2;
  const fixes = () => {
    ajout('equipes', 'equipes', T === 2 ? { format: 'championnat', finale: 0, retour: true } : T <= 5 ? { format: 'championnat', finale: 0, retour: false } : { format: 'rondes', rondes: Math.min(T - 1, c.epreuves.length > 1 ? 3 : 4), finale: 0 }, k === 1 ? 'Tout le monde joue' : 'Équipes fixes');
    if (T >= 8) ajout('finales', 'equipes', { format: 'rondes', rondes: 3, finale: 4 }, 'Trois parties puis les finales');
    if (T >= 6) ajout('poules', 'equipes', { format: 'poules', typePoule: 'tous', taillePoule: T % 4 === 0 || T > 9 ? 4 : 3, qualifies: 2 }, 'Poules puis finales');
    if (T >= 4) ajout('rapide', 'equipes', { format: 'elimination', consolante: T >= 8 }, 'Élimination directe');
  };
  const melee = () => ajout('melee', 'tournante', { format: 'rondes', rondes: km === 2 && joueurs === 4 ? 3 : joueurs === 5 ? 5 : joueurs === 6 ? 3 : 4, finale: 0 }, 'Partenaires qui changent');
  if (k > 1 && joueurs >= 2 * k && !(juste && T > 2)) melee();
  if (juste) fixes();
  if (k > 1 && juste && T > 2) melee();
  return L;
}

/* ---------- feuilles de marque ---------- */
const CHELEM = { fait: 200, annonce: 400, chute: -200 };
const F = {
  menes(f, o, cible) { const s = [0, 0]; f.forEach(x => { s[x.e] += x.p; }); if (cible) s.forEach((x, i) => { s[i] = Math.min(x, cible); }); return { s, fini: !!cible && Math.max(...s) >= cible }; },
  plusun(f, o, cible) { const s = [0, 0]; f.forEach(x => { s[x.e] = Math.max(0, s[x.e] + x.p); }); return { s, fini: !!cible && Math.max(...s) >= cible }; },
  /* f : des fléchettes une par une { n, m } (n = 0 : ratée), { passe } pour finir le tour, ou l'ancien total de trois fléchettes { p, brule } des parties déjà commencées */
  x01(f, o, cible) {
    const s = [0, 0], d = o.depart || 501, clos = () => [o.entree !== 'double', o.entree !== 'double'], strict = o.sortie === 'double' || o.sortie === 'master';
    let r = [d, d], tour = 0, prem = 0, tires = [0, 0], tot = [0, 0], dernier = null, ouvert = clos(), cours = [], avant = null;
    const finir = (e, p, brule, L) => {
      dernier = { e, p, brule, L }; tires[e] += !brule && r[e] === 0 && L ? L.length : 3; cours = []; avant = null; tour = 1 - e; if (!brule) tot[e] += p;
      if (!brule && r[e] === 0) { s[e]++; dernier.manche = true; ouvert = clos(); r = [d, d]; prem = 1 - prem; tour = prem; }
    };
    f.forEach(x => {
      const e = tour;
      if (x.p !== undefined) {
        const n = r[e] - x.p, brule = !!x.brule || (!ouvert[e] && x.p === 1) || n < 0 || (strict && n === 1);
        if (!brule) { if (x.p > 0) ouvert[e] = true; r[e] = n; }
        finir(e, +x.p, brule); return;
      }
      if (!avant) avant = { r: r[e], ouvert: ouvert[e] };
      if (x.passe) { finir(e, avant.r - r[e], false, cours); return; }
      const n = +x.n || 0, m = n ? +x.m || 1 : 1; if (m === 2) ouvert[e] = true;
      const pts = ouvert[e] ? n * m : 0, reste = r[e] - pts; cours.push({ n, m, pts });
      if (reste < 0 || (strict && reste === 1) || (reste === 0 && strict && !(m === 2 || (m === 3 && o.sortie === 'master')))) { r[e] = avant.r; ouvert[e] = avant.ouvert; finir(e, cours.reduce((t, c) => t + c.pts, 0), true, cours); return; }
      r[e] = reste; if (reste === 0 || cours.length === 3) finir(e, avant.r - reste, false, cours);
    });
    return { s, r, tour, dernier, ouvert, cours, moy: tot.map((t, i) => (tires[i] ? Math.round(t / tires[i] * 30) / 10 : 0)), fini: !!cible && Math.max(...s) >= cible };
  },
  cricket(f, o, cible) {
    const N = [20, 19, 18, 17, 16, 15, 25], neuf = () => ({ t: [{}, {}], p: [0, 0] });
    const s = [0, 0]; let m = neuf(), tour = 0, prem = 0, darts = 0;
    const suivant = () => { tour = 1 - tour; darts = 0; };
    f.forEach(x => {
      if (x.passe) { suivant(); return; }
      const e = tour, a = 1 - e; darts++;
      if (N.includes(x.n)) {
        const av = m.t[e][x.n] || 0, ap = av + x.m; m.t[e][x.n] = Math.min(3, ap);
        const plus = Math.max(0, ap - 3) - Math.max(0, av - 3);
        if (plus > 0 && (m.t[a][x.n] || 0) < 3) m.p[o.coupe ? a : e] += plus * x.n;
      }
      const ferme = N.every(n => (m.t[e][n] || 0) >= 3), ok = o.coupe ? m.p[e] <= m.p[a] : m.p[e] >= m.p[a];
      if (ferme && ok) { s[e]++; m = neuf(); prem = 1 - prem; tour = prem; darts = 0; } else if (darts === 3) suivant();
    });
    return { s, t: m.t, p: m.p, tour, darts, N, fini: !!cible && Math.max(...s) >= cible };
  },
  belote(f, o) {
    const s = [0, 0], lignes = []; let litige = 0;
    f.forEach((d, i) => {
      const t = d.e, a = 1 - t, x = [0, 0]; let etat = 'fait';
      const capot = d.capot === undefined ? -1 : d.capot, bel = d.belote === undefined ? -1 : d.belote;
      const pleine = o.mode === 'coinche' ? 252 : o.capot || 252;
      const faits = [0, 0];
      if (capot >= 0) { faits[capot] = pleine; } else { faits[t] = d.p; faits[a] = 162 - d.p; }
      const b = [0, 0]; if (bel >= 0) b[bel] = 20;
      const an = o.annonces && d.an ? [d.an[0] || 0, d.an[1] || 0] : [0, 0]; let perdues = false; /* preneurs dedans : leurs annonces vont à la défense, pas leur belote */
      const jeu = [faits[0] + (bel === 0 ? 20 : 0), faits[1] + (bel === 1 ? 20 : 0)];
      if (o.mode === 'coinche') {
        const C = d.c || 80, k = d.k || 1, veutCapot = C >= 250;
        const ok = veutCapot ? capot === t : jeu[t] >= C;
        const qui = ok ? t : a; etat = ok ? 'fait' : 'chute'; perdues = !ok;
        if (o.compte === 'demandes') x[qui] = C * k;
        else if (!ok || k > 1) x[qui] = C * k + 160;
        else { x[t] = faits[t] + C; x[a] = faits[a]; }
        if (o.arrondi) { x[0] = Math.round(x[0] / 10) * 10; x[1] = Math.round(x[1] / 10) * 10; }
      } else {
        const A = faits[t] + b[t] + an[t], D = faits[a] + b[a] + an[a];
        if (capot === a || A < D) { etat = 'dedans'; perdues = true; x[a] = capot === a ? pleine : 162; }
        else if (A === D) { etat = 'litige'; x[a] = faits[a]; }
        else { x[0] = faits[0]; x[1] = faits[1]; }
        if (etat === 'litige' && o.donnes && i === o.donnes - 1) x[t] = faits[t]; /* dernière donne : chacun marque ses points */
        else if (etat === 'litige') litige += faits[t];
        else if (litige) { x[x[0] > x[1] ? 0 : 1] += litige; litige = 0; }
      }
      if (perdues) { an[a] += an[t]; an[t] = 0; }
      x[0] += b[0] + an[0]; x[1] += b[1] + an[1];
      s[0] += x[0]; s[1] += x[1]; lignes.push({ x, etat });
    });
    return { s, lignes, litige, fini: (!!o.donnes && f.length >= o.donnes) || (!!o.objectif && Math.max(...s) >= o.objectif && s[0] !== s[1]) };
  },
  /* Tarot, règlement de la FFT. o.joueurs : 3, 4 ou 5. Une donne : { e : preneur, a : partenaire appelé à 5 (−1 ou absent : seul), c : contrat 1, 2, 4 ou 6,
     b : bouts de l'attaque, p : points de l'attaque sur 91, pb : petit au bout (0 attaque, 1 défense), pg : prime de poignée 20, 30 ou 40, ch : chelem 'fait', 'annonce' ou 'chute' }.
     v est ce que chaque défenseur donne au preneur : (25 + écart) × contrat, la poignée au camp qui gagne, le petit au bout × contrat à celui qui le fait, puis le chelem. La somme d'une donne fait toujours zéro. */
  tarot(f, o) {
    const n = [3, 4, 5].includes(+o.joueurs) ? +o.joueurs : 4, s = Array(n).fill(0), borne = (x, max) => Math.min(max, Math.max(0, Math.round(+x) || 0));
    const lignes = f.map(d => {
      const e = borne(d.e, n - 1), c = [1, 2, 4, 6].includes(+d.c) ? +d.c : 1, b = borne(d.b, 3), p = borne(d.p, 91), il = [56, 51, 41, 36][b], ecart = p - il, fait = ecart >= 0;
      const pb = d.pb === 0 ? 10 : d.pb === 1 ? -10 : 0, pg = [20, 30, 40].includes(+d.pg) ? +d.pg : 0, ch = Object.prototype.hasOwnProperty.call(CHELEM, d.ch) ? d.ch : '';
      const v = (fait ? 1 : -1) * ((25 + Math.abs(ecart)) * c + pg) + pb * c + (ch ? CHELEM[ch] : 0);
      const a = n === 5 && Number.isInteger(d.a) && d.a >= 0 && d.a < n && d.a !== e ? d.a : -1, x = Array(n).fill(-v || 0);
      if (a >= 0) { x[e] = 2 * v; x[a] = v; } else x[e] = (n - 1) * v;
      x.forEach((y, i) => { s[i] += y; });
      return { x, e, a, c, b, p, il, ecart, fait, pb: d.pb === 0 || d.pb === 1 ? d.pb : -1, pg, ch, v };
    });
    return { s, lignes, n, fini: !!o.donnes && f.length >= o.donnes };
  }
};

/* ---------- import : on ne garde que ce qui a la bonne forme ---------- */
function assainir(d) {
  const txt = (x, n) => String(x === undefined || x === null ? '' : x).slice(0, n);
  const id = x => { const s = txt(x, 24); if (!/^[a-z0-9]+$/i.test(s)) throw new Error('Fichier illisible.'); return s; };
  const num = (x, def, min, max) => { x = Number(x); return Number.isFinite(x) ? Math.min(max, Math.max(min, x)) : def; };
  if (!d || typeof d !== 'object' || !Array.isArray(d.participants) || !Array.isArray(d.epreuves) || d.participants.length > 600 || !d.epreuves.length || d.epreuves.length > 12) throw new Error('Ce n’est pas un concours.');
  const c = nouveauConcours(txt(d.nom, 80) || 'Concours');
  c.id = id(d.id); c.date = /^\d{4}-\d{2}-\d{2}$/.test(d.date) ? d.date : c.date; c.cree = num(d.cree, Date.now(), 0, 1e14);
  c.mode = d.mode === 'tournante' ? 'tournante' : 'equipes'; c.taille = num(d.taille, 2, 1, 6);
  c.lots = txt(d.lots, 1000);
  if (/^[a-z0-9]{2,40}$/i.test(d.lieu || '')) c.lieu = d.lieu; if (d.ou) c.ou = txt(d.ou, 60); if (d.suivi === false) c.suivi = false;
  c.general = { bareme: ['place', 'victoires', 'perso'].includes(d.general && d.general.bareme) ? d.general.bareme : 'place', perso: txt(d.general && d.general.perso, 200) };
  c.participants = d.participants.map(p => ({ id: id(p.id), nom: txt(p.nom, 80), ...(p.tete ? { tete: true } : {}), ...(p.out ? { out: true } : {}), ...(Array.isArray(p.membres) ? { membres: p.membres.slice(0, 6).map(x => txt(x, 40)).filter(Boolean) } : {}) }));
  const connus = new Set(c.participants.map(p => p.id));
  const cote = q => (q === null || q === undefined ? null : Array.isArray(q) ? q.map(id).filter(i => connus.has(i)) : null);
  const champ = (def, v, x) => {
    if (def.t === 'b') return !!v;
    if (def.t === 'c') { const f = def.c.find(k => String(k[0]) === String(v)); return f ? f[0] : x; }
    return num(v, x, def.min, def.max);
  };
  c.epreuves = d.epreuves.map(s => {
    const j = Object.prototype.hasOwnProperty.call(J.JEUX, s.jeu) && J.JEUX[s.jeu];
    if (!j || !Object.prototype.hasOwnProperty.call(j.variantes, s.variante)) throw new Error('Jeu inconnu.');
    const e = nouvelleEpreuve(s.jeu, txt(s.variante, 20));
    e.id = id(s.id); e.nom = txt(s.nom, 60); e.taille = num(s.taille, 1, 1, 6); e.coef = num(s.coef, 1, 0, 100); e.lance = !!s.lance; e.sensPoints = !!s.sensPoints;
    const p = s.p || {}, o = s.o || {};
    J.CHAMPS.forEach(f => { if (f.k in p) e.p[f.k] = champ(f, p[f.k], e.p[f.k]); });
    if (Object.prototype.hasOwnProperty.call(J.FORMATS, p.format)) e.p.format = p.format;
    J.OPTIONS.forEach(f => { if (f.k in e.o && f.k in o) e.o[f.k] = champ(f, o[f.k], e.o[f.k]); });
    const vus = new Set();
    e.matchs = (Array.isArray(s.matchs) ? s.matchs.slice(0, 5000) : []).map(m => {
      const src = {}; ['a', 'b'].forEach(k => { const q = m.src && m.src[k]; if (q && vus.has(q.m)) src[k] = { m: id(q.m), r: ['V', 'P', '1P'].includes(q.r) ? q.r : 'V', ...(q.m2 && vus.has(q.m2) ? { m2: id(q.m2) } : {}) }; });
      const x = { id: id(m.id), ph: ['R', 'P', 'A', 'B'].includes(m.ph) ? m.ph : 'R', tour: num(m.tour, 1, 1, 99), g: num(m.g, 0, 0, 999), a: cote(m.a), b: cote(m.b), sa: m.sa === null ? null : num(m.sa, 0, 0, 99999), sb: m.sb === null ? null : num(m.sb, 0, 0, 99999), ok: !!m.ok, ex: !!m.ex, src: src.a || src.b ? src : null, lieu: num(m.lieu, 0, 0, 999) };
      if (!x.a || !x.b) { x.ok = false; x.ex = false; }
      if (x.ex && x.a.length && x.b.length) x.ex = false;
      if (x.ok && num(m.t, 0, 0, 1e14)) x.t = num(m.t, 0, 0, 1e14);
      if (m.petite) x.petite = true;
      if (['1er match', 'Gagnants', 'Perdants', 'Barrage'].includes(m.nom)) x.nom = m.nom;
      vus.add(x.id); return x;
    });
    if (s.places && typeof s.places === 'object') connus.forEach(i => { if (Object.prototype.hasOwnProperty.call(s.places, i)) e.places[i] = num(s.places[i], 0, -99999, 999999); });
    return e;
  });
  return maj(c);
}

const M = { uid, melanger, nouvelleEpreuve, nouveauConcours, nomEpreuve, nomVariante, feuilleDe, estTournante, actifs, conseiller, gagnant, perdant, classement, classementFinal, general, poules, nomTour, nbTours, rondeActuelle, etape, minimum, lancer, avancer, reculer, scorer, effacer, estimer, proposer, maj, reste, aTableau, assainir, F, _hasard: f => { hasard = f; } };
if (typeof module !== 'undefined') module.exports = M; else racine.Moteur = M;
})(this);
