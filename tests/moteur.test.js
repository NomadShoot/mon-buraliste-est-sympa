/* Lancer : node tests/moteur.test.js */
const assert = require('assert'), M = require('../espace-jeux/moteur.js'), J = require('../espace-jeux/jeux.js');
let ok = 0; const test = (n, f) => { try { f(); ok++; } catch (e) { console.error('ÉCHEC ' + n + '\n', e.stack); process.exitCode = 1; } };
const creer = (n, jeu, variante, p, mode, k) => { const c = M.nouveauConcours('t'); c.mode = mode || 'equipes'; for (let i = 0; i < n; i++) c.participants.push({ id: 'p' + i, nom: 'P' + i }); for (let i = 0; i < (k || 1); i++) { const e = M.nouvelleEpreuve(jeu, variante); Object.assign(e.p, p); c.epreuves.push(e); } return c; };
const invariants = c => {
  const pris = [];
  c.epreuves.forEach(e => { const l = e.matchs.filter(m => m.lieu); l.forEach(m => { assert(!m.ok); pris.push(...m.a, ...m.b); }); assert.strictEqual(new Set(l.map(m => m.lieu)).size, l.length, 'place en double'); assert(l.every(m => m.lieu <= e.p.lieux)); });
  assert.strictEqual(new Set(pris).size, pris.length, 'équipe appelée deux fois');
};
const jouer = c => {
  for (let g = 0; g < 5000; g++) {
    invariants(c);
    const L = c.epreuves.filter(x => M.etape(c, x) !== 'fini'); if (!L.length) return;
    const e = L.find(x => M.etape(c, x) !== 'scores') || L.find(x => x.matchs.some(m => m.lieu)); assert(e, 'blocage');
    const s = M.etape(c, e);
    if (s === 'scores') { const pool = e.matchs.filter(x => !x.ok && x.lieu); assert(pool.length, 'blocage : aucun match jouable'); const m = pool[Math.floor(Math.random() * pool.length)]; assert(m.a.length && m.b.length); const w = Math.random() < .5; M.scorer(c, e, m.id, w ? 13 : 5, w ? 5 : 13); } else M.avancer(c, e);
  }
  assert.fail('ne termine pas');
};
for (const fmt of ['rondes', 'championnat', 'poules', 'elimination']) for (let n = 2; n <= 33; n++) for (const x of [{}, { typePoule: 'barrage' }, { finale: 8, tirage: 'niveau', consolante: false }, { departage: 'confrontation', taillePoule: 3, qualifies: 1, finale: 4 }, { classement: 'points', departage: 'buchholz', lieux: 1 }])
  test(fmt + n + JSON.stringify(x), () => {
    if (fmt === 'championnat' && n > 14) return;
    const c = creer(n, 'petanque', 'doublette', { format: fmt, ...x }); jouer(c);
    const e = c.epreuves[0], L = M.classementFinal(c, e);
    assert.strictEqual(L.length, n, 'classement incomplet'); assert.strictEqual(L[0].rang, 1);
    if (M.aTableau(e)) { assert(!L[0].exaequo); const f = e.matchs.find(m => m.ph === 'A' && !m.petite && m.tour === M.nbTours(e, 'A')); assert.strictEqual(M.gagnant(f)[0], L[0].id); assert.strictEqual(M.perdant(f)[0], L[1].id); }
    const d = M.assainir(JSON.parse(JSON.stringify(c))); assert.deepStrictEqual(M.classementFinal(d, d.epreuves[0]).map(l => l.id + l.rang), L.map(l => l.id + l.rang), 'import différent');
  });
test('pas de revanche', () => { for (let n = 6; n < 30; n++) { const c = creer(n, 'belote', 'classique', { format: 'rondes', rondes: 4, nul: false }); jouer(c); const v = new Set(); let ex = {}; c.epreuves[0].matchs.forEach(m => { if (m.ex) { ex[m.a[0]] = (ex[m.a[0]] || 0) + 1; return; } const k = [m.a[0], m.b[0]].sort().join(); assert(!v.has(k), 'revanche à ' + n); v.add(k); }); assert(Object.values(ex).every(x => x < 2)); } });
test('mêlée tournante', () => { for (const [v, k] of [['doublette', 2], ['triplette', 3]]) for (let n = 2 * k; n < 40; n++) for (const s of [true, false]) { const c = creer(n, 'petanque', v, { format: 'rondes', rondes: 3, surnombre: s }, 'tournante'); jouer(c); const e = c.epreuves[0]; for (let t = 1; t <= 3; t++) { const j = e.matchs.filter(m => m.tour === t).flatMap(m => [...m.a, ...m.b]); assert.strictEqual(new Set(j).size, n); assert.strictEqual(j.length, n); } if (!s) e.matchs.forEach(m => m.ex || assert(m.a.length === k && m.b.length === k)); } });
test('jumelé en même temps', () => { for (const n of [6, 9, 16, 17]) { const c = creer(n, 'petanque', 'doublette', { format: 'rondes', rondes: 2, lieux: 3 }, 'equipes', 3); c.epreuves.forEach(e => M.avancer(c, e)); jouer(c); const g = M.general(c); assert.strictEqual(g.length, n); const s = c.epreuves.map(e => M.classementFinal(c, e)); g.forEach(l => assert.strictEqual(l.total, s.reduce((t, q) => t + n - q.find(x => x.id === l.id).rang + 1, 0))); } });
test('correction dans un tableau', () => { const c = creer(8, 'petanque', 'doublette', { format: 'elimination' }), e = c.epreuves[0]; M.avancer(c, e); const r = e.matchs.filter(m => m.ph === 'A' && m.tour === 1); r.forEach(m => M.scorer(c, e, m.id, 13, 1)); const d = e.matchs.find(m => m.ph === 'A' && m.tour === 2); M.scorer(c, e, d.id, 13, 2); M.scorer(c, e, r[0].id, 1, 13); assert(!d.ok); assert.deepStrictEqual(d.a, r[0].b); });
test('égalité refusée', () => { const c = creer(4, 'petanque', 'doublette', {}), e = c.epreuves[0]; M.avancer(c, e); assert.throws(() => M.scorer(c, e, e.matchs[0].id, 5, 5)); });
test('retour en arrière', () => { const c = creer(8, 'petanque', 'doublette', { format: 'poules' }), e = c.epreuves[0]; jouer(c); M.reculer(c, e); assert.strictEqual(M.etape(c, e), 'finale'); M.reculer(c, e); assert.strictEqual(M.etape(c, e), 'attente'); });
test('barème perso', () => { const c = creer(4, 'autre', 'quiz', {}); c.general = { bareme: 'perso', perso: '10/5' }; const e = c.epreuves[0]; M.avancer(c, e); e.places = { p0: 2, p1: 1, p2: 3, p3: 4 }; e.coef = 2; const g = M.general(c); assert.deepStrictEqual(g.map(l => l.total), [20, 10, 0, 0]); assert.strictEqual(g[0].id, 'p1'); });
test('501', () => { const o = { depart: 101, sortie: 'double' }; let r = M.F.x01([{ p: 60 }, { p: 1 }, { p: 40 }], o, 2); assert.strictEqual(r.r[0], 41, 'rester à 1 est refusé'); r = M.F.x01([{ p: 60 }, { p: 1 }, { p: 41 }], o, 1); assert.deepStrictEqual(r.s, [1, 0]); assert(r.fini); r = M.F.x01([{ p: 60 }, { p: 1 }, { p: 41, brule: true }], o, 1); assert.deepStrictEqual(r.s, [0, 0]); });
test('501 flèche par flèche', () => {
  const D = (...L) => L.map(([n, m]) => ({ n, m: m || 1 })), o = { depart: 101, sortie: 'double' };
  let r = M.F.x01(D([19], [6, 2]), o, 1); assert.deepStrictEqual(r.r, [70, 101]); assert.strictEqual(r.tour, 0); assert.strictEqual(r.cours.length, 2);
  r = M.F.x01(D([19], [6, 2], [0]), o, 1); assert.strictEqual(r.tour, 1); assert.strictEqual(r.dernier.p, 31); assert.strictEqual(r.moy[0], 31);
  const f = D([20, 3], [1], [0], [0], [0], [0]);
  r = M.F.x01([...f, ...D([20, 2])], o, 1); assert(r.fini); assert.deepStrictEqual(r.s, [1, 0]);
  r = M.F.x01([...f, ...D([10], [15, 2])], o, 1); assert(r.fini, 'fin en deux fléchettes');
  r = M.F.x01([...f, ...D([10], [10], [20])], o, 1); assert.strictEqual(r.r[0], 40, 'zéro sans double : tour annulé'); assert(r.dernier.brule); assert.strictEqual(r.tour, 1);
  r = M.F.x01([...f, ...D([13, 3])], o, 1); assert.strictEqual(r.r[0], 40, 'rester à 1 est refusé'); assert.strictEqual(r.tour, 1, 'le tour s’arrête aussitôt');
  r = M.F.x01(D([17, 3], [0], [0], [0], [0], [0], [25, 2]), o, 1); assert(r.fini, 'le plein centre est un double');
  assert(M.F.x01([...f, ...D([20], [20])], { depart: 101, sortie: 'libre' }, 1).fini);
  r = M.F.x01(D([20], [10, 2], [5]), { depart: 301, entree: 'double' }, 1); assert.strictEqual(r.r[0], 276, 'on compte à partir du double');
  r = M.F.x01([{ p: 60 }, ...D([20, 3], [20, 3], [20, 3])], { depart: 501 }, 1); assert.deepStrictEqual(r.r, [441, 321], 'une ancienne partie continue');
  r = M.F.x01([...D([20]), { passe: 1 }], { depart: 501 }, 1); assert.deepStrictEqual([r.r[0], r.tour], [481, 1]);
});
test('cricket', () => { const f = []; for (const n of [20, 19, 18]) f.push({ n, m: 3 }); let r = M.F.cricket(f, {}, 1); assert.strictEqual(r.tour, 1); f.push({ passe: 1 }, { n: 20, m: 2 }); assert.strictEqual(M.F.cricket(f, {}, 1).p[0], 40); assert.strictEqual(M.F.cricket(f, { coupe: true }, 1).p[1], 40); f.push({ n: 17, m: 3 }, { n: 16, m: 3 }, { passe: 1 }, { n: 15, m: 3 }, { n: 25, m: 2 }, { n: 25, m: 1 }); assert(M.F.cricket(f, {}, 1).fini); });
test('belote', () => { const o = { mode: 'classique', capot: 252, donnes: 12 }, s = d => M.F.belote([].concat(d), o).s; assert.deepStrictEqual(s({ e: 0, p: 100 }), [100, 62]); assert.deepStrictEqual(s({ e: 0, p: 70 }), [0, 162]); assert.deepStrictEqual(s({ e: 0, p: 72, belote: 0 }), [92, 90]); assert.deepStrictEqual(s({ e: 0, p: 60, belote: 0 }), [20, 162]); assert.deepStrictEqual(s({ e: 1, capot: 1, p: 0 }), [0, 252]); assert.deepStrictEqual(s([{ e: 0, p: 81 }, { e: 1, p: 100 }]), [62, 262]); });
test('coinche', () => { const o = { mode: 'coinche', compte: 'faits', arrondi: true }, s = (d, x) => M.F.belote([d], { ...o, ...x }).s; assert.deepStrictEqual(s({ e: 0, p: 95, c: 90 }), [190, 70]); assert.deepStrictEqual(s({ e: 0, p: 85, c: 90 }), [0, 250]); assert.deepStrictEqual(s({ e: 0, p: 85, c: 90, k: 2 }), [0, 340]); assert.deepStrictEqual(s({ e: 0, p: 95, c: 90, belote: 1 }, { compte: 'demandes' }), [90, 20]); assert.deepStrictEqual(s({ e: 0, c: 250, capot: 0 }), [500, 0]); });
test('tarot', () => {
  const T = (d, n) => M.F.tarot([].concat(d), { joueurs: n || 4 }), x = (d, n) => T(d, n).lignes[0].x;
  assert.deepStrictEqual(x({ e: 0, c: 2, b: 2, p: 49, pb: 0 }), [258, -86, -86, -86], 'garde, 2 bouts, 49 points, petit au bout : (25 + 8 + 10) × 2');
  assert.deepStrictEqual(x({ e: 1, c: 1, b: 1, p: 45 }), [31, -93, 31, 31], 'prise chutée de 6');
  assert.deepStrictEqual(x({ e: 0, c: 1, b: 2, p: 41 }), [75, -25, -25, -25], 'juste fait');
  assert.deepStrictEqual(x({ e: 0, c: 1, b: 0, p: 50, pg: 20 }), [-153, 51, 51, 51], 'la poignée va au camp qui gagne');
  assert.deepStrictEqual(x({ e: 0, c: 4, b: 1, p: 45, pb: 0 }), [-252, 84, 84, 84], 'chuté, mais petit au bout pour l’attaque : −(25 + 6) × 4 + 10 × 4');
  assert.deepStrictEqual(x({ e: 0, c: 6, b: 3, p: 36, pb: 1 }), [270, -90, -90, -90], 'petit au bout pour la défense');
  assert.deepStrictEqual(x({ e: 3, c: 2, b: 3, p: 91, ch: 'annonce' }), [-560, -560, -560, 1680], 'chelem annoncé : (25 + 55) × 2 + 400');
  assert.deepStrictEqual(x({ e: 0, c: 2, b: 3, p: 91, ch: 'fait' })[1], -360); assert.deepStrictEqual(x({ e: 0, c: 2, b: 3, p: 80, ch: 'chute' })[1], 62);
  assert.deepStrictEqual(x({ e: 2, c: 2, b: 2, p: 49 }, 3), [-66, -66, 132], 'à 3, le preneur marque deux fois');
  assert.deepStrictEqual(x({ e: 0, a: 3, c: 4, b: 3, p: 40 }, 5), [232, -116, -116, 116, -116], 'à 5, deux tiers pour le preneur, un tiers pour le partenaire');
  assert.deepStrictEqual(x({ e: 0, a: -1, c: 4, b: 3, p: 40 }, 5), [464, -116, -116, -116, -116], 'à 5, seul contre quatre'); assert.deepStrictEqual(x({ e: 0, a: 0, c: 1, b: 3, p: 36 }, 5)[0], 100);
  for (const n of [3, 4, 5]) for (let k = 0; k < 300; k++) { const d = { e: k % n, a: (k * 7) % (n + 1) - 1, c: [1, 2, 4, 6][k % 4], b: k % 4, p: (k * 13) % 92, pb: k % 3 - 1, pg: [0, 20, 30, 40][(k >> 2) % 4], ch: ['', '', 'fait', 'annonce', 'chute'][k % 5] }, r = T([d, d], n); assert.strictEqual(r.s.reduce((a, b) => a + b, 0), 0); assert.strictEqual(r.s.length, n); assert(r.s.every(Number.isInteger)); }
  const r = T([{ e: 9, c: 3, b: 7, p: 200, a: 'x', ch: 'constructor' }, {}]); assert(r.s.every(Number.isFinite)); assert.strictEqual(r.lignes[0].ch, '');
  assert(M.F.tarot([{}, {}], { joueurs: 4, donnes: 2 }).fini); assert(!T([{}]).fini);
});
test('import piégé', () => { const c = creer(4, 'petanque', 'doublette', {}); M.avancer(c, c.epreuves[0]); const d = JSON.parse(JSON.stringify(c)); d.participants[0].id = '"><img>'; assert.throws(() => M.assainir(d)); const f = JSON.parse(JSON.stringify(c)); f.epreuves[0].matchs[0].sa = '<b>'; f.epreuves[0].jeu = '__proto__'; assert.throws(() => M.assainir(f)); });
test('variantes', () => { for (const j in J.JEUX) for (const v in J.JEUX[j].variantes) { const e = M.nouvelleEpreuve(j, v); assert(M.F[M.feuilleDe(e)]); for (const n of [2, 5, 12]) { const c = creer(n, j, v, {}); Object.assign(c.epreuves[0].p, M.conseiller(c, c.epreuves[0], n)); const r = M.estimer(c, c.epreuves[0], n); assert(Number.isFinite(r.min)); } } });
test('estimation du nombre de matchs', () => { for (const n of [6, 8, 13, 16]) for (const p of [{ format: 'rondes' }, { format: 'poules', consolante: false }, { format: 'elimination', consolante: false }, { format: 'championnat' }]) { const c = creer(n, 'petanque', 'doublette', p), e = c.epreuves[0], x = M.estimer(c, e, n).matchs; jouer(c); assert.strictEqual(e.matchs.filter(m => !m.ex).length, x, n + JSON.stringify(p)); } });
test('égalité refusée en poule avec barrage', () => { const c = creer(4, 'belote', 'classique', { format: 'poules', typePoule: 'barrage' }), e = c.epreuves[0]; M.avancer(c, e); assert.throws(() => M.scorer(c, e, e.matchs[0].id, 81, 81)); });
test('coefficient 0', () => { const c = creer(4, 'autre', 'quiz', {}), e = c.epreuves[0]; M.avancer(c, e); e.places = { p0: 1, p1: 2, p2: 3, p3: 4 }; e.coef = 0; assert(M.general(c).every(l => l.total === 0)); });
test('entrée sur un double', () => { const o = { depart: 301, sortie: 'libre', entree: 'double' }; let r = M.F.x01([{ p: 0 }, { p: 40 }, { p: 1 }], o, 2); assert.deepStrictEqual(r.r, [301, 261]); assert.deepStrictEqual(r.ouvert, [false, true]); r = M.F.x01([{ p: 180 }, { p: 0 }, { p: 121 }], o, 2); assert.deepStrictEqual(r.ouvert, [false, false]); });
test('tailles d’équipe réelles', () => {
  const T = (...L) => J.taillesCommunes(L.map(([jeu, variante]) => ({ jeu, variante })));
  J.variantes('belote').forEach(([k]) => assert.deepStrictEqual(T(['belote', k]), k === 'deux' ? [1] : [2]));
  assert.deepStrictEqual(T(['petanque', 'triplette']), [3]); assert.deepStrictEqual(T(['petanque', 'provencal']), [2, 3]);
  assert.deepStrictEqual(T(['belote', 'coinche'], ['flechettes', '501']), [2]); assert.deepStrictEqual(T(['belote', 'coinche'], ['petanque', 'triplette']), []);
  assert.deepStrictEqual(T(['belote', 'coinche'], ['autre', 'tarot']), [2]); assert.deepStrictEqual(T(['autre', 'tarot']), [1]);
  Object.values(J.JEUX).forEach(j => { assert(j.sources.length); Object.values(j.variantes).forEach(v => assert(!v.equipes || v.equipes.includes(v.taille))); });
});
test('annonces des preneurs dedans et litige à la dernière donne', () => {
  const s = (d, o) => M.F.belote(d, o).s, B = { mode: 'classique', capot: 252, donnes: 12, annonces: true };
  assert.deepStrictEqual(s([{ e: 0, p: 50, belote: 0, an: [20, 50] }], B), [20, 232]);
  assert.deepStrictEqual(s([{ e: 0, p: 100, an: [20, 0] }], B), [120, 62]);
  assert.deepStrictEqual(s([{ e: 0, p: 85, c: 100, an: [50, 0] }], { mode: 'coinche', compte: 'faits', arrondi: true, annonces: true }), [0, 310]);
  assert.deepStrictEqual(s([{ e: 0, p: 81 }], { ...B, donnes: 1 }), [81, 81]);
});
console.log(ok + ' tests réussis');
