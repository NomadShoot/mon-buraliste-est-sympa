/* Lancer : node tests/tarot.test.js */
const assert = require('assert'), T = require('../espace-jeux/tarot-moteur.js'), { F } = require('../espace-jeux/moteur.js');
let ok = 0; const test = (n, f) => { try { f(); ok++; } catch (e) { console.error('ÉCHEC ' + n + '\n', e.stack); process.exitCode = 1; } };
const hasard = g => { let a = g >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const pli = (...c) => c.map((x, j) => ({ j, c: x })), tri = L => L.slice().sort();
/* Une table prête à jouer, avec des mains choisies : on saute la donne et les enchères. */
function prete(o) { const e = T.nouvelle({ n: o.n || 4, tours: 1, donneur: (o.n || 4) - 1 }); let s = 1; do { T.donner(e, hasard(s++)); } while (e.phase !== 'encheres'); Object.assign(e, { phase: 'jeu', preneur: 0, contrat: 1, aQui: 0, ecart: [], chien: [], donneur: e.n - 1 }, o); return e; }

test('78 cartes, 91 points', () => { assert.strictEqual(T.JEU.length, 78); assert.strictEqual(new Set(T.JEU).size, 78); assert.strictEqual(T.somme(T.JEU), 182); });
test('donne à 3, 4 et 5', () => { for (const n of [3, 4, 5]) { const e = T.nouvelle({ n }); T.donner(e, hasard(5)); assert(e.mains.every(M => M.length === T.TABLE[n].main)); assert.strictEqual(e.chien.length, T.TABLE[n].chien); assert.strictEqual(new Set(e.mains.flat().concat(e.chien)).size, 78); } });
test('fournir, couper, monter, pisser, se défausser', () => {
  assert.deepStrictEqual(tri(T.jouables(['C02', 'C14', 'A05', 'EX'], pli('C10'))), ['C02', 'C14', 'EX']);
  assert.deepStrictEqual(tri(T.jouables(['P02', 'A05', 'A12'], pli('C10'))), ['A05', 'A12']);
  assert.deepStrictEqual(tri(T.jouables(['P02', 'A05', 'A12'], pli('C10', 'A07'))), ['A12'], 'surcouper');
  assert.deepStrictEqual(tri(T.jouables(['P02', 'A05', 'A03', 'EX'], pli('C10', 'A07'))), ['A03', 'A05', 'EX'], 'pisser');
  assert.deepStrictEqual(tri(T.jouables(['P02', 'K05'], pli('C10', 'A07'))), ['K05', 'P02']);
  assert.deepStrictEqual(tri(T.jouables(['A09', 'A15', 'P01'], pli('A10'))), ['A15']);
});
test('l’Excuse entamée : la carte suivante fixe la couleur', () => { assert.strictEqual(T.jouables(['C02', 'P03'], pli('EX')).length, 2); assert.deepStrictEqual(T.jouables(['C02', 'P03'], pli('EX', 'P10')), ['P03']); assert.strictEqual(T.gagnant(pli('EX', 'P10', 'C14', 'P02')), 1); });
test('qui gagne le pli', () => { assert.strictEqual(T.gagnant(pli('C10', 'C14', 'P14', 'C01')), 1); assert.strictEqual(T.gagnant(pli('C10', 'A02', 'C14', 'A01')), 1); });
test('petit sec : la donne est annulée', () => {
  const J = T.JEU.filter(c => c !== 'A01'), M = J.filter(c => c[0] === 'P' || c[0] === 'C').slice(0, 17).concat('A01'), e = T.nouvelle({ n: 4, donneur: 1 });
  const ev = T.donner(e, null, M.concat(J.filter(c => !M.includes(c)))); assert.strictEqual(e.phase, 'passee'); assert.strictEqual(ev[1].t, 'petitSec'); assert.strictEqual(e.sec, 0);
  T.donner(e, hasard(1)); assert.strictEqual(e.donneur, 2, 'le voisin de droite redonne'); assert.strictEqual(e.donnes.length, 0);
});
test('un seul tour d’enchères, en montant', () => {
  const e = prete({}); e.phase = 'encheres'; e.paroles = []; e.contrat = 0; e.preneur = -1; e.parle = 0;
  T.encherir(e, '1'); assert.throws(() => T.encherir(e, '1')); T.encherir(e, '2'); T.encherir(e, 'passe'); T.encherir(e, 'passe'); assert.strictEqual(e.preneur, 1); assert.strictEqual(e.contrat, 2); assert.strictEqual(e.phase, 'ecart');
});
test('l’écart : ni roi ni bout, atout seulement par force', () => {
  const M = ['P14', 'EX', 'A21', 'A05', 'P13', 'P02', 'C03', 'C04', 'K05', 'K06', 'T07'];
  assert(/roi/.test(T.pourquoiEcart(M, 6, 'P14'))); assert(/bout/.test(T.pourquoiEcart(M, 6, 'A21'))); assert(/atout/.test(T.pourquoiEcart(M, 6, 'A05'))); assert.strictEqual(T.pourquoiEcart(M, 6, 'P13'), '');
  const x = T.ecartables(['A05', 'A06', 'A01', 'P14', 'P02'], 2); assert.strictEqual(x.na, 1); assert.deepStrictEqual(x.A, ['A05', 'A06']);
});
test('à 5, appeler un roi, ou une dame avec les quatre rois', () => {
  assert.deepStrictEqual(T.appelables(['P14']), ['P14', 'C14', 'K14', 'T14']); assert.deepStrictEqual(T.appelables(['P14', 'C14', 'K14', 'T14']).slice(0, 4), ['P13', 'C13', 'K13', 'T13']);
  const e = prete({ n: 5, appel: 'C14', nb: 0 }); e.mains[0] = ['C02', 'C14', 'P03']; assert.deepStrictEqual(T.permis(e, 0), ['C14', 'P03']); assert(/appelée/.test(T.pourquoi(e, 0, 'C02')));
});
test('l’Excuse reste à son camp contre une petite carte, mais change de camp au dernier pli', () => {
  const e = prete({ nb: 0 }); e.mains = [['P14', 'P02'], ['EX', 'C02'], ['P01', 'C03'], ['P03', 'C14']]; T.jouer(e, 'P14'); T.jouer(e, 'EX'); T.jouer(e, 'P01'); T.jouer(e, 'P03'); assert.deepStrictEqual(e.exc, { a: false, ech: true });
  const f = prete({ nb: 17, plisA: 5 }); f.mains = [['P14'], ['EX'], ['P01'], ['P03']]; f.tasA = T.JEU.slice(0, 5); T.jouer(f, 'P14'); T.jouer(f, 'EX'); T.jouer(f, 'P01'); T.jouer(f, 'P03'); assert.deepStrictEqual(f.exc, { a: true, ech: false });
});
test('le demi-point va au camp gagnant, le petit au bout et la poignée suivent le règlement', () => {
  const M = (pts, b, c, pb, pg) => F.tarot([{ e: 0, c, b, p: pts, pb: pb > 0 ? 0 : pb < 0 ? 1 : undefined, pg }], { joueurs: 4 }).lignes[0].v;
  assert.strictEqual(M(49, 2, 2, 1, 20), 106); assert.strictEqual(M(45, 2, 4, -1, 0), 76); assert.strictEqual(M(34, 2, 1, 1, 20), -42); /* exemples du règlement */
  const e = prete({ n: 3, nb: 23, plisA: 9 }); e.mains = [['P02'], ['P03'], ['P14']]; e.tasA = ['A21', 'A01', 'P13', 'C13', 'K13', 'T13', 'C14', 'K14', 'T14', 'P12', 'C12']; /* 81 demi-points, deux bouts : 40,5 */
  T.jouer(e, 'P02'); T.jouer(e, 'P03'); T.jouer(e, 'P14'); assert.strictEqual(T.somme(e.tasA), 83); assert.strictEqual(e.res.pts, 42); assert(e.res.fait);
});
/* Des parties entières jouées au hasard, puis recomptées par la feuille de marque du site */
test('parties au hasard : les comptes tombent juste', () => {
  const R = hasard(77); let chelems = 0, donnes = 0;
  for (let g = 0; g < 240; g++) {
    const n = 3 + g % 3, e = T.nouvelle({ n, tours: 1, donneur: 0 }); let garde = 0;
    while (e.phase !== 'finPartie' && garde++ < 4000) {
      if (['attente', 'passee', 'finDonne'].includes(e.phase)) T.donner(e, R);
      else if (e.phase === 'encheres') { const P = T.permisE(e); T.encherir(e, R() < 0.5 ? 'passe' : String(P[R() * P.length | 0])); }
      else if (e.phase === 'appel') { const L = T.appelables(e.mains[e.preneur]); T.appeler(e, L[R() * L.length | 0]); }
      else if (e.phase === 'ecart') T.ecarter(e, T.choisirEcart(e), R() < 0.1);
      else { const L = T.permis(e, e.aQui); T.jouer(e, L[R() * L.length | 0], R() < 0.5); if (e.res && e.phase !== 'jeu') {
        donnes++; const r = e.res, d = e.donnes[e.donnes.length - 1]; if (r.plisA === T.TABLE[n].main || !r.plisA) chelems++;
        assert.strictEqual(r.x.reduce((a, b) => a + b, 0), 0); assert.strictEqual(r.v, d.v);
        if (r.plisA) { const l = F.tarot([{ e: d.p, a: d.a, c: d.c, b: d.b, p: d.pts, pb: d.pb > 0 ? 0 : d.pb < 0 ? 1 : undefined, pg: 0, ch: d.ch === 400 ? 'annonce' : d.ch === 200 ? 'fait' : d.ch === -200 ? 'chute' : '' }], { joueurs: n }).lignes[0]; assert.strictEqual(l.v + (r.fait ? 1 : -1) * d.pg, d.v); }
        const tot = T.somme(e.tasA) + T.somme(e.tasD) + (e.exc ? 9 : 0); assert.strictEqual(tot, 182, 'toutes les cartes sont comptées'); } }
    }
    assert.strictEqual(e.phase, 'finPartie'); assert.strictEqual(e.donnes.length, n); assert.strictEqual(e.scores.reduce((a, b) => a + b, 0), 0);
  }
  assert(donnes > 900);
});
test('les robots jouent des parties entières sans faute', () => {
  const R = hasard(9); for (const n of [3, 4, 5]) { const e = T.nouvelle({ n, tours: 1 }); while (e.phase !== 'finPartie') {
    if (['attente', 'passee', 'finDonne'].includes(e.phase)) T.donner(e, R); else if (e.phase === 'encheres') T.encherir(e, T.parler(e, e.parle)); else if (e.phase === 'appel') T.appeler(e, T.choisirAppel(e));
    else if (e.phase === 'ecart') T.ecarter(e, T.choisirEcart(e), T.tenterChelem(e)); else T.jouer(e, T.choisir(e, e.aQui, R, { mondes: 3 }), T.montrerPoignee(e, e.aQui)); } assert.strictEqual(e.donnes.length, n); }
});
console.log(ok + ' tests réussis');
