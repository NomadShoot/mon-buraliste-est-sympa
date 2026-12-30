/* Joueurs, lieux et tableaux de résultats. Tout marche sur l'appareil, et se met en commun quand le lieu est en ligne.
   La première moitié est du calcul pur, testé dans tests/bar.test.js. */
(function (racine) {
const M = typeof module !== 'undefined' ? require('./moteur.js') : racine.Moteur;
const plat = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/œ/g, 'oe').trim();
const cleNom = t => { const s = plat(t).replace(/[^a-z0-9]/g, ''); return ('j' + (s || 'x' + [...String(t)].map(c => c.codePointAt(0).toString(16)).join(''))).slice(0, 40); };
const propre = t => String(t || '').replace(/\s+/g, ' ').trim().slice(0, 40);
const provisoire = t => /^(joueur|joueuse|équipe|equipe|nous|eux) ?\d*$/i.test(String(t).trim());
const couper = t => String(t).split(/\s*[&+/,]\s*|\s+et\s+/i).map(propre).filter(Boolean);
/* Les personnes derrière un inscrit : la liste donnée, ou ce qu'on lit dans le nom (« Paul et Léa »). */
function membresDe(c, p) {
  const L = p.membres ? p.membres : M.estTournante(c) || c.taille === 1 ? [propre(p.nom)] : (x => (x.length > 1 && x.length <= c.taille ? x : []))(couper(p.nom));
  return L.filter(x => x && !provisoire(x));
}

/* ---------- lecture d'un lieu : E = { 'j|id': {maj,data}, 'r|id': … } ---------- */
/* Retrouve un joueur par son nom, même s'il a été renommé ou réuni avec un autre. */
function resoudre(E, nom) {
  const s = cleNom(nom); let id = s;
  for (const k in E) if (k[0] === 'j' && E[k].data && !E[k].data.vers && cleNom(E[k].data.nom) === s) { id = k.slice(2); break; }
  return suivre(E, id);
}
function suivre(E, id) { for (let i = 0; i < 9; i++) { const x = E['j|' + id]; if (x && x.data && x.data.vers) id = x.data.vers; else break; } return id; }
const nomJoueur = (E, id) => { const x = E['j|' + id]; return x && x.data ? x.data.nom : null; };

/* Ce qu'un concours rapporte à chacun : ses matchs et ses concours gagnés. */
function deConcours(c, E) {
  const noms = {}, qui = {}, parties = [], gains = [];
  c.participants.forEach(p => { qui[p.id] = [...new Set(membresDe(c, p).map(n => { const id = resoudre(E, n); if (!noms[id]) noms[id] = nomJoueur(E, id) || n; return id; }))]; });
  const ids = q => [...new Set((q || []).flatMap(i => qui[i] || []))];
  let k = 0;
  c.epreuves.forEach(e => {
    if (!e.lance) return;
    e.matchs.forEach(m => { k++; if (!m.ok || m.ex) return; const a = ids(m.a), b = ids(m.b); if (a.length || b.length) parties.push({ t: m.t || c.cree + k, j: e.jeu, v: e.variante, a, b, r: m.sa > m.sb ? 'a' : m.sb > m.sa ? 'b' : 'n' }); });
    if (M.etape(c, e) !== 'fini') return;
    const L = M.classementFinal(c, e), g = L.filter(l => l.rang === 1).map(l => l.id); if (L.length < 2) return;
    if (e.p.format === 'place' && g.length < L.length) parties.push({ t: c.cree + ++k, j: e.jeu, v: e.variante, a: ids(g), b: ids(L.filter(l => l.rang > 1).map(l => l.id)), r: 'a' });
    if (g.length < L.length) gains.push({ j: e.jeu, a: ids(g), ...(c.epreuves.length > 1 ? { s: 1 } : {}) });
  });
  if (c.epreuves.length > 1 && c.epreuves.every(e => M.etape(c, e) === 'fini')) { const L = M.general(c), g = L.filter(l => l.rang === 1); if (g.length < L.length) gains.push({ j: 'general', a: ids(g.map(l => l.id)) }); }
  return parties.length ? { nom: c.nom, date: c.date, t: c.cree, parties, gains, noms } : null;
}
/* Une partie rapide ou un tournoi de poker. a et b : listes de noms ; r : 'a', 'b' ou 'n'. */
function dePartie(E, x) {
  const noms = {}, ids = L => [...new Set(L.map(propre).filter(n => n && !provisoire(n)).map(n => { const id = resoudre(E, n); if (!noms[id]) noms[id] = nomJoueur(E, id) || n; return id; }))];
  const a = ids(x.a), b = ids(x.b); if (!a.length && !b.length) return null;
  return { nom: x.nom, date: new Date(x.t).toISOString().slice(0, 10), t: x.t, parties: [{ t: x.t, j: x.jeu, v: x.variante || '', a, b, r: x.r }], gains: x.gain ? [{ j: x.jeu, a }] : [], noms };
}

/* Les Pélicoins : 1 par partie jouée, 3 de plus par victoire. Pas de prime pour un concours gagné : tout le monde ne peut pas y venir. */
const GAIN = { partie: 1, victoire: 3 };
/* Le tableau : Pélicoins, victoires, séries, concours gagnés. f = { jeu, depuis, jusqua, tri } */
const TRIS = { p: ['p', 'v', 'taux'], v: ['v', 'taux', 'c'], taux: ['taux', 'v', 'c'], c: ['c', 'v', 'taux'], record: ['record', 'v', 'taux'], serie: ['serie', 'v', 'taux'] };
function tableau(E, f) {
  f = f || {}; const S = {}, P = [], G = [];
  const dedans = t => (!f.depuis || t >= f.depuis) && (!f.jusqua || t < f.jusqua);
  for (const k in E) { const d = k[0] === 'r' && E[k].data; if (!d) continue;
    (d.parties || []).forEach(p => { if (dedans(p.t) && (!f.jeu || p.j === f.jeu)) P.push(p); });
    if (dedans(d.t)) (d.gains || []).forEach(g => { if (f.jeu ? g.j === f.jeu : !g.s) G.push(g); });
  }
  P.sort((x, y) => x.t - y.t);
  const l = i => { const id = suivre(E, i), nom = nomJoueur(E, id); return nom === null ? null : S[id] = S[id] || { id, nom, j: 0, v: 0, n: 0, d: 0, serie: 0, record: 0, c: 0, der: 0 }; };
  P.forEach(p => ['a', 'b'].forEach(k => new Set(p[k].map(l)).forEach(x => {
    if (!x) return; x.j++; x.der = p.t;
    if (p.r === k) { x.v++; x.serie++; x.record = Math.max(x.record, x.serie); } else { x.serie = 0; if (p.r === 'n') x.n++; else x.d++; }
  })));
  G.forEach(g => new Set(g.a.map(l)).forEach(x => { if (x) x.c++; }));
  const L = Object.values(S).filter(x => x.j || x.c), cles = TRIS[f.tri] || TRIS.p;
  L.forEach(x => { x.taux = x.j ? x.v / x.j : 0; x.p = x.j * GAIN.partie + x.v * GAIN.victoire; x.peu = f.tri === 'taux' && x.j < 5 ? 1 : 0; });
  const cmp = (x, y) => { if (x.peu !== y.peu) return x.peu - y.peu; for (const k of cles) if (x[k] !== y[k]) return y[k] - x[k]; return 0; };
  L.sort((x, y) => cmp(x, y) || x.nom.localeCompare(y.nom, 'fr'));
  L.forEach((x, i) => { x.rang = i && !cmp(L[i - 1], x) ? L[i - 1].rang : i + 1; });
  return L;
}
const mois = (d, n) => new Date(d.getFullYear(), d.getMonth() + (n || 0), 1).getTime();
function joueurDuMois(E, d, jeu) { const L = tableau(E, { depuis: mois(d), jusqua: mois(d, 1), jeu }); return L.filter(x => x.rang === 1 && x.p > 0); }
/* Les gagnants des mois terminés, du plus récent au plus ancien */
function palmares(E, d) {
  const S = new Set(), fin = mois(d); for (const k in E) { const r = k[0] === 'r' && E[k].data; if (r) (r.parties || []).forEach(p => { if (p.t && p.t < fin) S.add(mois(new Date(p.t))); }); }
  return [...S].sort((a, b) => b - a).map(t => ({ t, L: joueurDuMois(E, new Date(t)) })).filter(x => x.L.length);
}
/* ---------- pseudos masqués : première et dernière lettre, toujours quatre étoiles ---------- */
function masque(nom) { nom = String(nom || ''); if (nom.includes('****')) return nom; const L = [...nom.normalize('NFC')].filter(x => /[\p{L}\p{N}]/u.test(x)); return (L[0] || '') + '****' + (L.length > 2 ? L[L.length - 1] : ''); }
/* Une copie du tableau à montrer. Deux joueurs au même masque restent séparés : le second porte un numéro. clairs : ceux qu'on laisse lisibles. */
function voiler(E, clairs) {
  const F = {}, n = {}; Object.keys(E).sort().forEach(k => { const x = E[k], d = x.data; if (k[0] !== 'j' || !d) { F[k] = x; return; } let nom = clairs && clairs.has(k.slice(2)) ? d.nom : masque(d.nom); if (nom.includes('****') && !d.vers) { n[nom] = (n[nom] || 0) + 1; if (n[nom] > 1) nom += ' ' + n[nom]; } F[k] = { ...x, data: { ...d, nom } }; });
  return F;
}
/* Ce que voit un invité : le tableau masqué du serveur, ses propres joueurs en clair, et ses parties pas encore envoyées. V : reçu, E : noté ici, T : identifiant d'ici vers celui du tableau */
function vueInvite(V, E, T) {
  const F = {}, clairs = new Set(), tr = L => L.map(i => T[i] || i); for (const k in V) F[k] = V[k];
  for (const i in T) { const nom = nomJoueur(E, i), q = suivre(F, T[i]), x = F['j|' + q]; if (nom && x && x.data) { F['j|' + q] = { ...x, data: { ...x.data, nom } }; clairs.add(q); } }
  for (const k in E) { const x = E[k], d = x.data; if (!x.sale) continue; if (k[0] === 'r') F[k] = { data: d && { ...d, parties: d.parties.map(p => ({ ...p, a: tr(p.a), b: tr(p.b) })), gains: d.gains.map(g => ({ ...g, a: tr(g.a) })) } }; }
  for (const k in E) if (k[0] === 'j' && E[k].data && !T[k.slice(2)]) { F[k] = E[k]; clairs.add(k.slice(2)); }
  return voiler(F, clairs);
}
/* La récompense du mois, un texte libre rangé avec les résultats pour suivre le lieu en ligne */
const RECOMPENSE = 'recompense';
const recompense = E => { const x = E['r|' + RECOMPENSE]; return x && x.data ? String(x.data.nom || '') : ''; };
/* Propositions pendant la frappe : ceux dont un mot commence par le texte, les plus habitués d'abord. */
function proposer(L, texte, max) {
  const q = plat(texte); if (!q) return [];
  return L.map(x => { const n = plat(x.nom); return { ...x, note: n === q ? 3 : n.startsWith(q) ? 2 : n.split(/[\s-]+/).some(m => m.startsWith(q)) ? 1 : 0 }; }).filter(x => x.note).sort((x, y) => y.note - x.note || y.j - x.j || x.nom.localeCompare(y.nom, 'fr')).slice(0, max || 5);
}
/* Ce qui vient du serveur ou d'un code : on ne garde que la bonne forme. */
function assainir(g, d) {
  if (d === null || typeof d !== 'object') return null; const liste = (L, n) => (Array.isArray(L) ? L.slice(0, n).filter(x => x && typeof x === 'object') : []);
  const id = x => (typeof x === 'string' && /^[a-z0-9]{2,40}$/i.test(x) ? x : null), ids = L => (Array.isArray(L) ? L.slice(0, 600).map(id).filter(Boolean) : []), t = x => (Number.isFinite(x) && x > 0 && x < 1e14 ? x : 0), txt = (x, n) => String(x === undefined || x === null ? '' : x).slice(0, n);
  if (g === 'j') return { nom: propre(d.nom) || '?', ...(id(d.vers) ? { vers: id(d.vers) } : {}) };
  return { nom: txt(d.nom, 80), date: txt(d.date, 10), t: t(d.t), parties: liste(d.parties, 6000).map(p => ({ t: t(p.t), j: txt(p.j, 20), v: txt(p.v, 20), a: ids(p.a), b: ids(p.b), r: ['a', 'b', 'n'].includes(p.r) ? p.r : 'n' })), gains: liste(d.gains, 20).map(x => ({ j: txt(x.j, 20), a: ids(x.a), ...(x.s ? { s: 1 } : {}) })) };
}
/* Distance en mètres entre deux points */
function distance(p, q) { const r = Math.PI / 180, x = (q[1] - p[1]) * r * Math.cos((p[0] + q[0]) / 2 * r), y = (q[0] - p[0]) * r; return Math.sqrt(x * x + y * y) * 6371000; }

/* ---------- les lieux : un type, un nom pour soi, et ce que les autres en voient ---------- */
const TYPES = { bar: 'Bar', domicile: 'Domicile', salle: 'Salle des fêtes', autre: 'Autre lieu' }, NP = 'Lieu non précisé';
const typeDe = l => (TYPES[l.type] ? l.type : l.id === 'bar' ? 'bar' : /^(domicile|chez) /.test(plat(l.nom) + ' ') ? 'domicile' : /^salle /.test(plat(l.nom) + ' ') ? 'salle' : /^(bar|cafe|brasserie) /.test(plat(l.nom) + ' ') ? 'bar' : 'autre');
function nomLieu(type, n) {
  n = String(n || '').replace(/\s+/g, ' ').trim(); if (!n) return TYPES[type] || TYPES.autre; const de = /^[aeiouyh]/.test(plat(n)) ? 'd’' : 'de ', p = plat(n) + ' ';
  if (type === 'domicile') return /^(domicile|chez|maison) /.test(p) ? n : 'Domicile ' + de + n;
  if (type === 'salle') return /(^| )(salle|foyer) /.test(p) ? n : 'Salle des fêtes ' + de + n;
  if (type === 'bar') return /(^| )(bar|cafe|brasserie|pub) /.test(p) ? n : 'Bar ' + n;
  return n;
}
/* « nom », « type » ou « rien ». Sans choix, rien n'est montré. Un lieu déjà en ligne avant ce réglage garde le nom qu'il montrait. */
const vuDe = l => (l.id === 'bar' ? 'nom' : l.id === 'np' ? 'rien' : l.vu || (l.code ? 'nom' : 'rien'));
const nomPublic = l => ({ nom: l.nom, type: TYPES[typeDe(l)] }[vuDe(l)] || NP);
/* La copie d'un concours envoyée aux autres : jamais l'identifiant du lieu, seulement ce que son master montre */
function publique(c, l) { const { lieu, ...x } = c; return { ...x, ou: l && (l.vu || l.id === 'bar') ? nomPublic(l) : NP }; }
const pur = { masque, voiler, vueInvite, TYPES, typeDe, nomLieu, vuDe, nomPublic, publique, plat, cleNom, propre, provisoire, couper, membresDe, resoudre, suivre, deConcours, dePartie, tableau, joueurDuMois, palmares, recompense, GAIN, proposer, assainir, distance, mois };
if (typeof module !== 'undefined') { module.exports = pur; return; }

/* ---------- enregistrement sur l'appareil ---------- */
const CLE = 'monjaux-bar', API = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? 'http://localhost:8788' : 'https://concours-monjaux.clyra-nomads.workers.dev';
const POS_BAR = [47.9897971, 3.6163151];
const alea = n => [...crypto.getRandomValues(new Uint8Array(n))].map(x => 'abcdefghijklmnopqrstuvwxyz0123456789'[x % 36]).join('');
let mem = null; const ecoute = [];
const PRES = 12 * 3600000; /* après s'être situé au bar, on peut choisir Monjbar pendant 12 heures */
function vide() { const id = 'l' + alea(15), b = { lieux: { bar: { id: 'bar', nom: 'Monjbar', seq: 0 }, [id]: { id, nom: 'Chez moi', seq: 0 } }, e: { bar: {}, [id]: {} }, dernier: id }; poserBase(b); return b; }
function base() { try { const s = localStorage.getItem(CLE); if (s) { const b = JSON.parse(s); if (b && b.lieux && b.e) return avecNp(b); } } catch (x) {} return avecNp(mem || vide()); }
/* « Non précisé » est un lieu comme un autre, mais il ne quitte jamais l'appareil */
function avecNp(b) { if (!b.lieux.np) { b.lieux.np = { id: 'np', nom: 'Non précisé', seq: 0 }; b.e.np = b.e.np || {}; } return b; }
function poserBase(b) { mem = b; try { localStorage.setItem(CLE, JSON.stringify(b)); } catch (x) {} }
const prevenir = () => ecoute.forEach(f => f());
const lieux = () => { const b = base(); return Object.values(b.lieux).sort((x, y) => (y.id === 'bar') - (x.id === 'bar') || (x.id === 'np') - (y.id === 'np') || x.nom.localeCompare(y.nom, 'fr')); };
const lieu = id => base().lieux[id] || null;
const auBar = () => { const l = base().lieux.bar; return !!l.cle && (l.role === 'master' || Date.now() - (l.ici || 0) < PRES); };
const possibles = garde => lieux().filter(l => l.id !== 'bar' || garde === 'bar' || auBar());
const dernier = () => { const b = base(), L = possibles(); return L.some(l => l.id === b.dernier) ? b.dernier : L[0].id; };
const choisir = id => { const b = base(); if (b.lieux[id]) { b.dernier = id; poserBase(b); } };
const entrees = id => base().e[id] || {};
/* Le tableau à afficher ici : en clair pour qui gère le lieu, masqué pour un invité */
const vue = id => { const b = base(), l = b.lieux[id], E = b.e[id] || {}; return !l || id !== 'bar' || l.role === 'master' ? E : vueInvite((b.v || {})[id] || {}, E, (b.miens || {})[id] || {}); };
function ajouterLieu(nom, pos, type) { nom = String(nom).replace(/\s+/g, ' ').trim().slice(0, 60); const b = base(), deja = Object.values(b.lieux).find(l => l.id !== 'bar' && plat(l.nom) === plat(nom)); const l = deja || { id: 'l' + alea(15), nom, seq: 0 }; if (TYPES[type] && l.id !== 'np') l.type = type; if (pos) l.pos = pos; b.lieux[l.id] = l; b.e[l.id] = b.e[l.id] || {}; b.dernier = l.id; poserBase(b); return l.id; }
function renommerLieu(id, nom, type) { const b = base(); if (!b.lieux[id] || id === 'np' || !nom.trim()) return; b.lieux[id].nom = nom.trim().slice(0, 60); if (TYPES[type]) b.lieux[id].type = type; b.lieux[id].renomme = true; poserBase(b); bientot(); redire(id); }
/* Ce que les autres voient du lieu : « nom », « type » ou « rien » */
function montrer(id, vu) { const b = base(), l = b.lieux[id]; if (!l || id === 'bar' || id === 'np' || !['nom', 'type', 'rien'].includes(vu)) return; l.vu = vu; l.renomme = true; poserBase(b); bientot(); redire(id); }
const redire = id => Object.keys(lesDirects()).forEach(k => { const c = lireConcours(k); if (c && c.lieu === id) modifie(k); });
const persos = () => lieux().filter(l => l.id !== 'bar' && l.id !== 'np');
function oublierLieu(id) { const b = base(); if (id === 'bar' || id === 'np' || persos().length < 2) return; delete b.lieux[id]; delete b.e[id]; poserBase(b); }
function poser(b, l, k, data) { const E = b.e[l] = b.e[l] || {}, a = E[k]; if (a && JSON.stringify(a.data) === JSON.stringify(data)) return false; E[k] = { maj: Math.max(Date.now(), a ? a.maj + 1 : 0), data, sale: 1 }; return true; }
/* Enregistre un résultat dans un lieu et l'enlève des autres. data = null : il ne compte plus. */
function noter(id, l, data) {
  const b = base(); let ch = false; id = id.slice(0, 40);
  if (!b.lieux[l]) data = null;
  for (const x in b.e) if (b.e[x]['r|' + id] && b.e[x]['r|' + id].data && (x !== l || !data)) ch = poser(b, x, 'r|' + id, null) || ch;
  if (data) { const { noms, ...r } = data; for (const j in noms) if (!nomJoueur(b.e[l], j)) ch = poser(b, l, 'j|' + j, { nom: noms[j] }) || ch; ch = poser(b, l, 'r|' + id, r) || ch; }
  if (ch) { poserBase(b); bientot(); }
  return ch;
}
const noterConcours = c => noter(c.id, c.lieu, !c.lieu || c.suivi === false ? null : deConcours(c, entrees(c.lieu)));
const noterPartie = (id, l, x) => noter(id, l, x && dePartie(entrees(l), x));
function poserRecompense(l, t) { const b = base(); if (!b.lieux[l]) return; t = String(t || '').replace(/\s+/g, ' ').trim().slice(0, 80); if (poser(b, l, 'r|' + RECOMPENSE, t ? { nom: t, date: '', t: 0, parties: [], gains: [] } : null)) { poserBase(b); bientot(); } }
function renommer(l, id, nom) {
  const b = base(), E = b.e[l]; nom = propre(nom); if (!nom) return;
  const autre = Object.keys(E).find(k => k[0] === 'j' && k.slice(2) !== id && E[k].data && !E[k].data.vers && cleNom(E[k].data.nom) === cleNom(nom));
  if (autre) throw new Error(E[autre].data.nom + ' existe déjà. Utilisez « Réunir » si c’est la même personne.');
  poser(b, l, 'j|' + id, { nom }); poserBase(b); bientot();
}
function reunir(l, id, vers) { const b = base(), E = b.e[l]; vers = suivre(E, vers); if (vers === id || !nomJoueur(E, id)) return; poser(b, l, 'j|' + id, { nom: E['j|' + id].data.nom, vers }); poserBase(b); bientot(); }
/* Efface une personne : son nom disparaît, et ses parties ne portent plus que la mention « retiré ». */
function effacer(l, id) {
  const b = base(), E = b.e[l], qui = Object.keys(E).filter(k => k[0] === 'j' && E[k].data && suivre(E, k.slice(2)) === id).map(k => k.slice(2)), z = L => [...new Set(L.map(i => (qui.includes(i) ? 'retire' : i)))];
  Object.keys(E).forEach(k => { const d = k[0] === 'r' && E[k].data; if (d) poser(b, l, k, { ...d, nom: d.nom, parties: d.parties.map(p => ({ ...p, a: z(p.a), b: z(p.b) })), gains: d.gains.map(g => ({ ...g, a: z(g.a) })) }); });
  qui.forEach(i => poser(b, l, 'j|' + i, null)); poserBase(b); bientot();
}
/* Tous les joueurs connus ici, ceux du lieu choisi d'abord */
function connus(l) {
  const b = base(), T = {}; [l, ...Object.keys(b.e).filter(x => x !== l)].forEach(x => { if (!b.e[x]) return; const S = {}; tableau(b.e[x]).forEach(s => { S[s.id] = s; }); for (const k in b.e[x]) if (k[0] === 'j') { const d = b.e[x][k].data, id = k.slice(2); if (d && !d.vers && !T[cleNom(d.nom)]) T[cleNom(d.nom)] = { v: 0, j: 0, serie: 0, ...S[id], id, nom: d.nom }; } });
  return Object.values(T);
}

/* ---------- réseau ---------- */
async function appel(chemin, methode, corps, cle) {
  const ctl = new AbortController(), h = setTimeout(() => ctl.abort(), 15000); let r;
  try { r = await fetch(API + chemin, { method: methode || 'GET', signal: ctl.signal, headers: { ...(corps ? { 'Content-Type': 'application/json' } : {}), ...(cle ? { Authorization: 'Bearer ' + cle } : {}) }, body: corps ? JSON.stringify(corps) : undefined }); }
  catch (e) { const x = new Error('Pas de connexion internet.'); x.reseau = true; throw x; } finally { clearTimeout(h); }
  const d = await r.json().catch(() => ({})); if (!r.ok) { const x = new Error(d.erreur || 'Le serveur ne répond pas.'); x.statut = r.status; throw x; } return d;
}
let enCours = null, encore = false, mt = 0;
const bientot = () => { clearTimeout(mt); mt = setTimeout(() => synchro().catch(() => {}), 1200); };
function synchro() { if (enCours) { encore = true; return enCours; } enCours = tout().finally(() => { enCours = null; if (encore) { encore = false; bientot(); } }); return enCours; }
async function tout() { for (const l of lieux()) if (l.cle) await unLieu(l.id); }
/* Le serveur ne reconnaît plus cet appareil (mot de passe changé, appareil déconnecté) : on oublie la clé et ce qui venait du serveur, on garde ce qui n'est pas encore envoyé. */
function fermerBar() { const b = base(), l = b.lieux.bar, E = b.e.bar || {}; for (const k in E) if (!E[k].sale) delete E[k]; b.e.bar = E; if (b.v) delete b.v.bar; if (b.miens) delete b.miens.bar; b.lieux.bar = { id: 'bar', nom: l.nom, seq: 0 }; poserBase(b); prevenir(); }
async function unLieu(id) { const l = lieu(id); try { await envoyer(id); } catch (e) { const m = lieu(id); if (id === 'bar' && e.statut === 403 && l && m && l.cle === m.cle) fermerBar(); throw e; } }
async function envoyer(id) {
  let recu = false;
  for (let i = 0; i < 60; i++) {
    let b = base(); const l = b.lieux[id]; if (!l || !l.cle) return;
    /* par paquets de 90 entrées et 1,5 Mo */
    const env = []; let poids = 0; for (const k in b.e[id]) { const x = b.e[id][k]; if (!x.sale) continue; const n = JSON.stringify(x.data).length; if (env.length === 90 || (env.length && poids + n > 1.5e6)) break; poids += n; env.push({ g: k[0], id: k.slice(2), maj: x.maj, data: x.data }); }
    const r = await appel('/l/' + id + '/sync', 'POST', { depuis: l.role === 'invite' && !(b.v && b.v[id]) ? 0 : l.seq || 0, entrees: env, ...(l.renomme || !l.code ? { nom: nomPublic(l) } : {}) }, l.cle);
    b = base(); const E = b.e[id], m = b.lieux[id]; if (!m) return;
    env.forEach(e => { const x = E[e.g + '|' + e.id]; if (x && x.maj === e.maj) delete x.sale; });
    let C = E; if (!r.master) { b.v = b.v || {}; C = b.v[id] = b.v[id] || {}; } else if (b.v) delete b.v[id];
    if (r.miens && Array.isArray(r.miens.r)) {
      /* On ne garde en clair que ce qu'on a noté soi-même */
      (b.miens = b.miens || {})[id] = r.miens.j; const R = new Set(r.miens.r), J = new Set(Object.keys(r.miens.j)); for (const k in E) if (!E[k].sale && !(k[0] === 'r' ? R : J).has(k.slice(2))) { delete E[k]; recu = true; }
    }
    r.entrees.forEach(e => { const k = e.g + '|' + e.id, x = C[k]; if (/^[jr]$/.test(e.g) && /^[a-z0-9]{2,40}$/i.test(e.id) && (!x || e.maj > x.maj)) { C[k] = { maj: e.maj, data: assainir(e.g, e.data) }; recu = true; } });
    if (m.nom === l.nom && m.vu === l.vu && m.type === l.type) { delete m.renomme; if (r.nom && r.nom !== m.nom && vuDe(m) === 'nom') { m.nom = r.nom; recu = true; } }
    m.seq = r.seq; m.code = r.code; m.role = r.master ? 'master' : 'invite'; if (r.master && id === 'bar') { if (m.mdp !== r.mdp || m.appareils !== r.appareils) recu = true; m.mdp = r.mdp; m.appareils = r.appareils; } if (r.commune) m.commune = r.commune; else delete m.commune; poserBase(b);
    if (!r.suite && !Object.values(E).some(x => x.sale)) break;
  }
  if (recu) prevenir();
}
async function enLigne(id) { if (id === 'np') throw new Error('Un lieu non précisé ne se partage pas.'); const b = base(), l = b.lieux[id]; if (!l.vu && !l.code && id !== 'bar') l.vu = 'rien'; if (!l.cle) { if (id === 'bar') throw new Error('Il faut être au bar pour voir Monjbar.'); l.cle = alea(40); l.seq = 0; poserBase(b); try { await unLieu(id); } catch (e) { const c = base(); if (!c.lieux[id].code) { delete c.lieux[id].cle; poserBase(c); } throw e; } } else await unLieu(id); return lieu(id); }
async function activer(id, cle) {
  if (!/^[a-z0-9]{2,40}$/i.test(id) || !/^[A-Za-z0-9_-]{20,100}$/.test(cle)) throw new Error('Ce lien d’accès est incomplet.');
  const r = await appel('/l/' + id + '/sync', 'POST', { depuis: 0, entrees: [] }, cle);
  const b = base(); b.lieux[id] = { ...(b.lieux[id] || { id }), nom: String(r.nom).slice(0, 60), cle, code: r.code, role: r.master ? 'master' : 'invite', seq: 0 }; b.e[id] = b.e[id] || {}; b.dernier = id; poserBase(b); await unLieu(id); return lieu(id);
}
/* ---------- le patron de Monjbar : un mot de passe, une clé par appareil ----------
   Le mot de passe ne quitte pas le téléphone : 600 000 tours de PBKDF2 en font un secret, et le serveur n'en garde que l'empreinte. */
async function enSecret(mdp) {
  if (!racine.crypto || !crypto.subtle) throw new Error('Ce navigateur est trop ancien pour cette page.');
  const t = new TextEncoder(), k = await crypto.subtle.importKey('raw', t.encode(mdp.normalize('NFC')), 'PBKDF2', false, ['deriveBits']);
  return [...new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: t.encode('concours-monjaux|lbar'), iterations: 600000 }, k, 256))].map(x => x.toString(16).padStart(2, '0')).join('');
}
async function entrerPatron(mdp) { const cle = alea(40); await appel('/l/bar/entrer', 'POST', { secret: await enSecret(mdp) }, cle); return activer('bar', cle); }
async function choisirMdp(mdp, ancien) {
  const neuve = alea(40), secret = await enSecret(mdp), a = ancien ? { ancien: await enSecret(ancien) } : {};
  if (enCours) await enCours.catch(() => {}); await appel('/l/bar/motdepasse', 'POST', { secret, neuve, ...a }, lieu('bar').cle); return activer('bar', neuve);
}
async function seulAppareil() { await appel('/l/bar/seul', 'POST', {}, lieu('bar').cle); await unLieu('bar'); }
async function sortirPatron() { const E = entrees('bar'); if (Object.values(E).some(x => x.sale)) await unLieu('bar'); await appel('/l/bar/sortir', 'POST', {}, lieu('bar').cle); fermerBar(); }
/* Un mot de passe trop facile à deviner, ou null s'il convient */
const faible = m => (m.length < 10 ? 'Il faut au moins 10 caractères.' : new Set(m.toLowerCase()).size < 5 || /^(\D{0,12}(monj|brienon|buraliste|tabac|azerty|qwerty|motdepasse|password|pelicoin)[a-z]*[\W\d_]*)$/i.test(plat(m)) || /^[\d\s.\-/]+$/.test(m) ? 'Trop facile à deviner. Prenez trois mots sans rapport entre eux.' : null);

async function nouveauCode(id) { const l = lieu(id), r = await appel('/l/' + id + '/code', 'POST', {}, l.cle), b = base(); b.lieux[id].code = r.code; poserBase(b); return r.code; }

/* ---------- carte : la commune seulement, choisie à la main ---------- */
async function communes(q) {
  q = q.trim(); if (q.length < 2) return []; const cp = /^\d{5}$/.test(q); let r;
  try { r = await fetch('https://geo.api.gouv.fr/communes?' + (cp ? 'codePostal=' : 'boost=population&nom=') + encodeURIComponent(q) + '&fields=nom,code,centre,departement&limit=8'); } catch (e) { throw new Error('Pas de connexion internet.'); }
  if (!r.ok) throw new Error('La liste des communes ne répond pas.');
  return (await r.json()).filter(c => c.centre).map(c => ({ commune: c.nom, insee: c.code, dep: c.departement ? c.departement.nom : '', lat: Math.round(c.centre.coordinates[1] * 100) / 100, lng: Math.round(c.centre.coordinates[0] * 100) / 100 }));
}
async function placer(id, c) { const l = await enLigne(id); await appel('/l/' + id + '/carte', 'PUT', { commune: c.commune, insee: c.insee, lat: c.lat, lng: c.lng }, l.cle); const b = base(); b.lieux[id].commune = c.commune; poserBase(b); }
async function deplacer(id) { const b = base(), l = b.lieux[id], cle = l && l.role === 'master' ? l.cle : b.lieux.bar.cle; await appel('/l/' + id + '/carte', 'DELETE', null, cle); const n = base(); if (n.lieux[id]) { delete n.lieux[id].commune; poserBase(n); } }
const carte = async () => (await appel('/carte')).lieux;

/* ---------- suivi en direct d'un concours ---------- */
const DIR = 'monjaux-direct'; const lesDirects = () => { try { return JSON.parse(localStorage.getItem(DIR)) || {}; } catch (x) { return {}; } }, poserDirects = d => { try { localStorage.setItem(DIR, JSON.stringify(d)); } catch (x) {} };
const direct = id => lesDirects()[id] || null; const minut = {}, vol = {};
let lireConcours = () => null;
async function pousser(id) {
  if (vol[id]) { vol[id] = 2; return; } const d = direct(id); if (d && d.fin) return arreter(id); const c = lireConcours(id); if (!d || !c) return; vol[id] = 1;
  try { const n = d.sale, r = await appel('/c/' + id, 'PUT', publique(c, lieu(c.lieu)), d.cle), t = lesDirects(); if (t[id]) { t[id].code = r.code; if (t[id].sale === n) delete t[id].sale; poserDirects(t); } }
  finally { const e = vol[id] === 2; delete vol[id]; if (e) modifie(id); }
}
function modifie(id) { const t = lesDirects(); if (!t[id]) return; t[id].sale = alea(6); poserDirects(t); clearTimeout(minut[id]); minut[id] = setTimeout(() => pousser(id).catch(() => {}), 400); }
async function inviter(id) { const t = lesDirects(); if (!t[id]) { t[id] = { cle: alea(40), sale: 'x' }; poserDirects(t); } try { await pousser(id); } catch (e) { const u = lesDirects(); if (u[id] && !u[id].code) { delete u[id]; poserDirects(u); } throw e; } return direct(id); }
async function arreter(id) { const d = direct(id); if (!d) return; await appel('/c/' + id, 'DELETE', null, d.cle).catch(e => { if (e.statut !== 404) throw e; }); const t = lesDirects(); delete t[id]; poserDirects(t); }
/* Concours supprimé : le suivi s'arrête aussi, tout de suite ou dès que la connexion revient. */
function supprimerDirect(id) { const t = lesDirects(); if (!t[id]) return; t[id].fin = 1; poserDirects(t); modifie(id); }
const rattraper = () => { Object.entries(lesDirects()).forEach(([id, d]) => { if (d.sale) pousser(id).catch(() => {}); }); synchro().catch(() => {}); };
const voir = (code, maj) => appel('/v/' + encodeURIComponent(code) + (maj === undefined ? '' : '?maj=' + maj));
function demarrer(f) { lireConcours = f || lireConcours; rattraper(); window.addEventListener('online', rattraper); setInterval(() => { if (!document.hidden) rattraper(); }, 45000); document.addEventListener('visibilitychange', () => { if (!document.hidden) rattraper(); }); }

/* ---------- géolocalisation : la position reste sur l'appareil, sauf au bar où elle prouve qu'on y est ---------- */
const situer = () => new Promise((res, rej) => {
  if (!navigator.geolocation) return rej(new Error('Ce téléphone ne donne pas sa position. Choisissez le lieu dans la liste.'));
  navigator.geolocation.getCurrentPosition(async p => { const ici = [p.coords.latitude, p.coords.longitude], marge = Math.min(p.coords.accuracy || 0, 150);
    if (distance(ici, POS_BAR) <= 100 + marge) try {
      let b = base(); const cle = b.lieux.bar.cle || alea(40);
      if (!b.lieux.bar.cle) await appel('/l/bar/acces', 'POST', { lat: ici[0], lng: ici[1], marge }, cle);
      b = base(); Object.assign(b.lieux.bar, { cle, ici: Date.now(), role: b.lieux.bar.role || 'invite' }); b.dernier = 'bar'; poserBase(b); await unLieu('bar').catch(() => {}); return res({ pos: ici, lieu: lieu('bar') });
    } catch (e) { return rej(e); }
    const L = lieux().filter(l => l.pos).map(l => ({ l, d: distance(ici, l.pos) })).sort((x, y) => x.d - y.d);
    res({ pos: ici, lieu: L[0] && L[0].d <= 100 + marge ? L[0].l : null }); },
  e => rej(new Error(e.code === 1 ? 'Position refusée. Choisissez le lieu dans la liste.' : 'Position introuvable. Choisissez le lieu dans la liste.')), { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
});

/* ---------- propositions pendant la frappe : champs marqués data-joueur ---------- */
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let sug = null;
const fermer = () => { if (sug) { sug.ul.remove(); sug.i.removeAttribute('aria-expanded'); sug = null; } };
function proposerIci(i) {
  fermer(); const P = proposer(connus(dernier()), i.value, 5); if (!P.length) return;
  const ul = document.createElement('ul'); ul.className = 'sug'; ul.setAttribute('role', 'listbox');
  ul.innerHTML = P.map(x => `<li role="option" data-s="${esc(x.nom)}"><b>${esc(x.nom)}</b><span>${x.j ? x.v + (x.v > 1 ? ' victoires' : ' victoire') + (x.serie > 1 ? ', ' + x.serie + ' de suite' : '') : 'Déjà venu'}</span></li>`).join('') + (P[0].note === 3 ? `<li role="option" data-autre="${esc(P[0].nom)}"><b>Un autre ${esc(P[0].nom)}</b><span>Ajoutez une initiale ou un surnom</span></li>` : '');
  (i.closest('dialog') || document.body).append(ul); sug = { ul, i, k: -1 }; i.setAttribute('aria-expanded', 'true');
  const r = i.getBoundingClientRect(), h = ul.offsetHeight, bas = (window.visualViewport ? visualViewport.height : innerHeight) - r.bottom; ul.style.width = Math.max(r.width, 230) + 'px'; ul.style.left = Math.max(8, Math.min(r.left, innerWidth - Math.max(r.width, 230) - 8)) + 'px'; ul.style.top = (bas < h + 8 && r.top > h ? r.top - h - 4 : r.bottom + 4) + 'px';
}
function prendre(li) { const i = sug.i, autre = li.dataset.autre; i.value = autre ? autre + ' ' : li.dataset.s; fermer(); i.focus(); if (!autre) { i.dispatchEvent(new Event('change', { bubbles: true })); i.dispatchEvent(new CustomEvent('joueur', { bubbles: true })); } }
document.addEventListener('input', e => { if (e.target.dataset && 'joueur' in e.target.dataset) proposerIci(e.target); });
document.addEventListener('focusout', e => { if (sug && e.target === sug.i) setTimeout(() => { if (sug && document.activeElement !== sug.i) fermer(); }, 150); });
document.addEventListener('pointerdown', e => { if (!sug) return; const li = e.target.closest('.sug li'); if (li) e.preventDefault(); else if (e.target !== sug.i) fermer(); });
document.addEventListener('click', e => { const li = sug && e.target.closest('.sug li'); if (li) { e.preventDefault(); e.stopPropagation(); prendre(li); } }, true);
document.addEventListener('keydown', e => { if (!sug || e.target !== sug.i) return; const L = [...sug.ul.children]; if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sug.k = (sug.k + (e.key === 'ArrowDown' ? 1 : -1) + L.length) % L.length; L.forEach((l, k) => l.setAttribute('aria-selected', k === sug.k)); } else if (e.key === 'Enter' && sug.k >= 0) { e.preventDefault(); prendre(L[sug.k]); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fermer(); } else if (e.key === 'Enter') fermer(); }, true);
window.addEventListener('scroll', fermer, true);
const qr = t => { const q = racine.qrcode(0, 'M'); q.addData(t); q.make(); return q.createSvgTag({ cellSize: 4, margin: 16, scalable: true }); };

racine.Bar = { ...pur, communes, placer, deplacer, carte, lieux, possibles, auBar, lieu, dernier, choisir, entrees, vue, appel, brut: base, poserBrut: b => { poserBase(b); prevenir(); }, ajouterLieu, persos, montrer, renommerLieu, oublierLieu, noterConcours, noterPartie, noter, renommer, poserRecompense, reunir, effacer, connus, synchro, enLigne, activer, entrerPatron, choisirMdp, seulAppareil, sortirPatron, faible, nouveauCode, direct, modifie, inviter, arreter, supprimerDirect, voir, demarrer, situer, qr, alea, ecouter: f => ecoute.push(f) };
})(this);
