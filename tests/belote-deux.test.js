/* Lancer : node tests/belote-deux.test.js */
const assert = require('assert'), B = require('../espace-jeux/belote-moteur.js'), D = require('../espace-jeux/belote-deux.js');
let ok = 0; const test = (n, f) => { try { f(); ok++; } catch (e) { console.error('ÉCHEC ' + n + '\n', e.stack); process.exitCode = 1; } };
const donne = g => { const rng = B.hasard(g), e = D.nouvelle({ cible: 501 }); for (;;) { D.donner(e, rng); while (e.phase === 'encheres') D.encherir(e, D.parler(e, e.parle)); if (e.phase === 'jeu') return { e, rng }; } };

test('la donne : 5 cartes chacun, une retourne, l’adversaire du donneur parle', () => { const e = D.donner(D.nouvelle(), B.hasard(1)); assert.deepStrictEqual(e.mains.map(m => m.length), [5, 5]); assert.strictEqual(e.talon.length, 21); assert.strictEqual(e.parle, 1); });
test('après la prise : 8 cartes en main, 4 tas de 2 chacun, les 32 cartes sont là', () => {
  const e = D.donner(D.nouvelle(), B.hasard(2)); D.encherir(e, e.retourne[0]);
  assert.deepStrictEqual(e.mains.map(m => m.length), [8, 8]); assert.deepStrictEqual(e.tas.map(T => T.length), [4, 4]);
  const tout = e.mains.flat().concat(e.tas.flat().flatMap(t => [t.v, t.c])); assert.strictEqual(new Set(tout).size, 32); assert(e.mains[e.preneur].includes(e.retourne)); assert.strictEqual(e.aQui, 1);
});
test('quatre passes : on redonne, l’autre distribue', () => { const e = D.donner(D.nouvelle(), B.hasard(3)); for (let i = 0; i < 4; i++) D.encherir(e, 'passe'); assert.strictEqual(e.phase, 'passee'); assert.strictEqual(e.donneur, 1); });
test('second tour : pas la couleur de la retourne', () => { const e = D.donner(D.nouvelle(), B.hasard(4)); D.encherir(e, 'passe'); D.encherir(e, 'passe'); assert.throws(() => D.encherir(e, e.retourne[0])); });
test('on joue sa main d’abord, puis les cartes visibles des tas', () => {
  const { e } = donne(5); const j = e.aQui; assert(D.dispo(e, j).every(c => e.mains[j].includes(c)));
  e.mains[j] = []; assert.deepStrictEqual(D.dispo(e, j), e.tas[j].map(t => t.v));
});
test('une carte visible jouée découvre celle du dessous', () => {
  const { e } = donne(6); const j = e.aQui; e.mains[j] = []; e.pli = []; const t = e.tas[j][0], dessous = t.c, c = D.jouables(e, j).includes(t.v) ? t.v : null; if (!c) return;
  const ev = D.jouer(e, c); assert.strictEqual(t.v, dessous); assert.strictEqual(t.c, ''); assert(ev.some(x => x.t === 'decouvre' && x.c === dessous));
});
test('cent donnes entières : 16 plis, 162 points, règles respectées, compte juste', () => {
  for (let g = 1; g <= 100; g++) {
    const { e } = donne(100 + g); let plis = 0;
    while (e.phase === 'jeu') { const j = e.aQui, L = D.jouables(e, j); assert(L.length, 'toujours une carte à jouer'); const c = D.choisir(e, j); assert(L.includes(c), 'l’ordinateur joue une carte permise'); if (D.jouer(e, c).some(x => x.t === 'pli')) plis++; }
    assert.strictEqual(plis, 16); assert.strictEqual(e.pts[0] + e.pts[1], 162); assert.strictEqual(e.joues.length, 32); assert.strictEqual(new Set(e.joues).size, 32);
    const r = e.res, P = e.preneur; if (r.capot < 0 && r.issue === 'chute') assert.strictEqual(r.marque[1 - P], 162 + r.bel[1 - P]); if (r.capot >= 0) assert.strictEqual(r.marque[r.capot], 252 + r.bel[r.capot]);
  }
});
test('une partie entière va jusqu’à la cible', () => {
  const rng = B.hasard(77), e = D.nouvelle({ cible: 501 }); let n = 0;
  while (e.phase !== 'finPartie' && n++ < 200) { D.donner(e, rng); while (e.phase === 'encheres') D.encherir(e, D.parler(e, e.parle)); while (e.phase === 'jeu') D.jouer(e, D.choisir(e, e.aQui)); }
  assert.strictEqual(e.phase, 'finPartie'); assert(Math.max(...e.scores) >= 501);
});
test('la vue d’un joueur ne montre ni la main d’en face ni les cartes cachées', () => {
  const { e } = donne(9), v = D.vue(e, 0); assert(v.mains[1].every(c => c === '')); assert.deepStrictEqual(v.mains[0], e.mains[0]); assert(v.tas.flat().every(t => t.c === '?' || t.c === '')); assert.strictEqual(v.talon, undefined);
});
console.log(ok + ' tests réussis');
