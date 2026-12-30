const assert = require('assert'), M = require('../espace-jeux/moteur.js'), B = require('../espace-jeux/bar.js');
let ok = 0; const test = (n, f) => { try { f(); ok++; } catch (e) { console.error('ÉCHEC ' + n); throw e; } };
const J = o => { const E = {}; for (const k in o) E['j|' + k] = { data: o[k] }; return E; };
const range = (E, id, d) => { const { noms, ...r } = d; for (const j in noms) if (!E['j|' + j]) E['j|' + j] = { data: { nom: noms[j] } }; E['r|' + id] = { data: r }; return E; };
const partie = (E, id, a, b, r, t, jeu) => range(E, id, B.dePartie(E, { nom: 'x', t, jeu: jeu || 'belote', a, b, r }));
const nomme = (E, f) => Object.fromEntries(B.tableau(E, f).map(x => [x.nom, x]));

test('lieux', () => {
  assert.deepStrictEqual([B.nomLieu('domicile', 'Karim'), B.nomLieu('domicile', 'Ana'), B.nomLieu('domicile', ''), B.nomLieu('salle', 'Brienon'), B.nomLieu('bar', 'Le Central'), B.nomLieu('bar', 'Café du Port'), B.nomLieu('autre', 'le boulodrome')], ['Domicile de Karim', 'Domicile d’Ana', 'Domicile', 'Salle des fêtes de Brienon', 'Bar Le Central', 'Café du Port', 'le boulodrome']);
  const l = { id: 'labc', nom: 'Domicile de Karim' };
  assert.deepStrictEqual([B.nomPublic(l), B.nomPublic({ ...l, vu: 'type' }), B.nomPublic({ ...l, vu: 'nom' }), B.nomPublic({ id: 'np', nom: 'Non précisé', vu: 'nom' }), B.nomPublic({ id: 'bar', nom: 'Monjbar' })], ['Lieu non précisé', 'Domicile', 'Domicile de Karim', 'Lieu non précisé', 'Monjbar']);
  const p = B.publique({ id: 'c1', nom: 'x', lieu: 'labc' }, l); assert(!('lieu' in p) && p.ou === 'Lieu non précisé'); assert(!/Karim|labc/.test(JSON.stringify(B.publique({ id: 'c1', lieu: 'labc' }, { ...l, code: 'ABC234' }))));
});
test('pseudos masqués', () => {
  assert.deepStrictEqual(['Nomads', 'Al', 'É', 'Zoé', 'Paul B.', '李', 'N****s'].map(B.masque), ['N****s', 'A****', 'É****', 'Z****é', 'P****B', '李****', 'N****s']);
  const E = {}; partie(E, 'p1', ['Nomads'], ['Nicolas'], 'a', 1e12); partie(E, 'p2', ['Nomads'], ['Karim'], 'a', 1e12 + 1); const T = B.tableau(B.voiler(E));
  assert.deepStrictEqual(T.map(x => [x.nom, x.v, x.j]).sort(), [['K****m', 0, 1], ['N****s 2', 2, 2], ['N****s', 0, 1]]); assert(!/Nomads|Nicolas|Karim/.test(JSON.stringify(Object.values(B.voiler(E)).map(x => x.data.nom))));
});
test('vue d’un invité', () => {
  const V = { 'j|mA': { data: { nom: 'N****s' } }, 'j|mB': { data: { nom: 'K****m' } }, 'r|p1': { data: { nom: '', t: 1e12, parties: [{ t: 1e12, j: 'belote', v: '', a: ['mA'], b: ['mB'], r: 'a' }], gains: [] } } }, E = {};
  partie(E, 'p2', ['Nomads'], ['Léa'], 'a', 1e12 + 1); E['r|p2'].sale = 1; const T = nomme(B.vueInvite(V, E, { jnomads: 'mA' }));
  assert.deepStrictEqual([T.Nomads.v, T.Nomads.j, T['K****m'].j, T['Léa'].j], [2, 2, 1, 1]);
});
test('noms', () => { assert.strictEqual(B.cleNom('Zoé'), B.cleNom(' zoe ')); assert.notStrictEqual(B.cleNom('Paul B.'), B.cleNom('Paul')); assert(/^[a-z0-9]{2,40}$/.test(B.cleNom('李'))); assert.deepStrictEqual(B.couper('Paul et Léa'), ['Paul', 'Léa']); assert.deepStrictEqual(B.couper('Juliette'), ['Juliette']); });
test('séries', () => { const E = {}; ['a', 'a', 'b', 'a', 'a', 'a'].forEach((r, i) => partie(E, 'p' + i, ['Nomads', 'Léa'], ['Karim', 'Zoé'], r, 1e12 + i)); const T = nomme(E); assert.deepStrictEqual([T.Nomads.v, T.Nomads.j, T.Nomads.serie, T.Nomads.record, T.Nomads.rang], [5, 6, 3, 3, 1]); assert.deepStrictEqual([T.Karim.v, T.Karim.serie, T.Karim.record], [1, 0, 1]); });
test('un nul arrête la série', () => { const E = {}; partie(E, 'p1', ['A'], ['B'], 'a', 1e12); partie(E, 'p2', ['A'], ['B'], 'n', 1e12 + 1); const T = nomme(E); assert.deepStrictEqual([T.A.serie, T.A.record, T.A.n], [0, 1, 1]); });
test('jeu et période', () => { const E = {}, d = new Date(2026, 11, 15); partie(E, 'p1', ['A'], ['B'], 'a', d.getTime()); partie(E, 'p2', ['B'], ['A'], 'a', new Date(2026, 10, 30, 23).getTime(), 'petanque'); assert.strictEqual(nomme(E, { jeu: 'petanque' }).B.v, 1); assert.deepStrictEqual(B.joueurDuMois(E, d).map(x => x.nom), ['A']); });
test('renommé, réuni, effacé', () => {
  const E = {}; partie(E, 'p1', ['Paul'], ['Léa'], 'a', 1e12); E['j|jpaul'].data.nom = 'Paul B.'; assert.strictEqual(B.resoudre(E, 'paul b'), 'jpaul');
  partie(E, 'p2', ['Paulo'], ['Léa'], 'a', 1e12 + 1); E['j|jpaulo'].data.vers = 'jpaul'; const T = nomme(E); assert.strictEqual(T['Paul B.'].v, 2); assert(!T.Paulo); assert.strictEqual(B.resoudre(E, 'Paulo'), 'jpaul');
  E['j|jpaul'].data = null; assert(!B.tableau(E).some(x => /Paul/.test(x.nom)));
});
const concours = (n, jeu, v, mode, taille, membres) => { const c = M.nouveauConcours('T'); c.mode = mode; c.taille = taille; c.participants = Array.from({ length: n }, (_, i) => ({ id: 'p' + i, nom: membres ? membres(i).join(' & ') : 'N' + i, ...(membres ? { membres: membres(i) } : {}) })); const e = M.nouvelleEpreuve(jeu, v); c.epreuves = [e]; return c; };
const finir = c => { const e = c.epreuves[0]; for (let i = 0; i < 200; i++) { const s = M.etape(c, e); if (s === 'fini') return; if (s === 'scores') { const m = e.matchs.find(x => !x.ok && x.a && x.b); M.scorer(c, e, m.id, 900 + (parseInt(m.a[0].slice(1), 10) === 0 ? 500 : 0), 910 + (parseInt(m.b[0].slice(1), 10) === 0 ? 500 : 0)); } else M.avancer(c, e); } assert.fail(); };
test('concours de belote par équipes', () => {
  const c = concours(8, 'belote', 'classique', 'equipes', 2, i => ['G' + i, 'D' + i]); const p = M.proposer(c, c.epreuves[0], 16)[0]; assert.strictEqual(p.cle, 'equipes'); assert.strictEqual(p.lieux, 4); Object.assign(c.epreuves[0].p, p.p); finir(c);
  const E = {}, d = B.deConcours(c, E); range(E, c.id, d); const T = nomme(E); assert.strictEqual(T.G0.v, 4); assert.strictEqual(T.D0.v, 4); assert.strictEqual(T.G0.c, 1); assert.strictEqual(T.G1.c, 0); assert.strictEqual(Object.keys(T).length, 16);
  range(E, c.id, B.deConcours(c, E)); assert.strictEqual(nomme(E).G0.v, 4, 'réenregistrer ne double pas');
  const f = M.assainir(JSON.parse(JSON.stringify(c))); assert.deepStrictEqual(B.deConcours(f, E), B.deConcours(c, E));
});
test('noms provisoires et exempts ignorés', () => { const c = concours(3, 'petanque', 'tete', 'equipes', 1); c.participants[2].nom = 'Joueur 3'; Object.assign(c.epreuves[0].p, { format: 'rondes', rondes: 2 }); finir(c); const E = range({}, c.id, B.deConcours(c, {})); assert.deepStrictEqual(Object.keys(nomme(E)).sort(), ['N0', 'N1']); });
test('propositions selon le nombre', () => { for (const [j, v] of [['belote', 'classique'], ['belote', 'coinche'], ['petanque', 'triplette'], ['flechettes', '501']]) for (let n = 2; n <= 64; n++) { const e = M.nouvelleEpreuve(j, v), c = { ...M.nouveauConcours(''), taille: e.taille, epreuves: [e] }; const L = M.proposer(c, e, n); assert.strictEqual(L.length > 0, n >= 2 * e.taille); L.forEach(p => { const k = concours(p.mode === 'tournante' ? n : n / e.taille, j, v, p.mode, e.taille); Object.assign(k.epreuves[0].p, p.p); k.epreuves[0].p.nul = false; assert(Number.isInteger(k.participants.length), n + p.cle); if (n <= 24) { finir(k); const t = k.epreuves[0].matchs.filter(m => m.tour === 1 && !m.ex && m.ph === 'R').length; if (t) assert.strictEqual(t, p.lieux, 'tables ' + n + p.cle); assert.strictEqual(k.epreuves[0].matchs.filter(m => !m.ex && m.ph !== 'B').length, p.cle === 'rapide' ? k.epreuves[0].matchs.filter(m => !m.ex && m.ph !== 'B').length : p.matchs, 'matchs ' + n + p.cle); } }); } });
test('propositions de noms', () => { const L = [{ nom: 'Nomads', j: 9 }, { nom: 'Noémie', j: 1 }, { nom: 'Jean-Noël', j: 20 }, { nom: 'Karim', j: 3 }]; assert.deepStrictEqual(B.proposer(L, 'no').map(x => x.nom), ['Nomads', 'Noémie', 'Jean-Noël']); assert.strictEqual(B.proposer(L, 'noemie')[0].nom, 'Noémie'); });
test('données reçues piégées', () => { assert.deepStrictEqual(B.assainir('j', { nom: 'A', vers: '"><b>' }), { nom: 'A' }); assert.deepStrictEqual(B.assainir('j', { nom: 'A' }), { nom: 'A' }); const r = B.assainir('r', { parties: [{ t: 'x', a: ['<b>', 'jpaul'], b: null, r: 'z' }], gains: 3 }); assert.deepStrictEqual(r.parties, [{ t: 0, j: '', v: '', a: ['jpaul'], b: [], r: 'n' }]); assert.deepStrictEqual(B.assainir('r', { parties: [null, 3], gains: [null] }).parties, []); const E = { 'j|a1': { data: { nom: 'A', vers: 'b1' } }, 'j|b1': { data: { nom: 'B', vers: 'a1' } } }; B.suivre(E, 'a1'); });
test('distance', () => { const bar = [47.9897971, 3.6163151]; assert(B.distance(bar, [47.9907, 3.6163151]) < 105); assert(B.distance(bar, [47.98, 3.61]) > 1000); });
test('Pélicoins : 1 par partie, 3 de plus par victoire, rien pour un concours gagné', () => { const E = {}; partie(E, 'p1', ['A', 'B'], ['C', 'D'], 'a', 1e12); partie(E, 'p2', ['A', 'C'], ['B', 'D'], 'n', 1e12 + 1); const T = nomme(E); assert.deepStrictEqual([T.A.p, T.B.p, T.C.p, T.D.p], [5, 5, 2, 2]); E['r|g'] = { data: { t: 1e12, parties: [], gains: [{ j: 'belote', a: ['ja'] }] } }; assert.strictEqual(nomme(E).A.p, 5); });
test('le mois repart de zéro, les anciens gagnants restent', () => {
  const E = {}, j = (a, m, d) => new Date(a, m, d, 12).getTime(); partie(E, 'p1', ['A'], ['B'], 'a', j(2026, 10, 30)); partie(E, 'p2', ['B'], ['A'], 'a', j(2026, 11, 1)); partie(E, 'p3', ['B'], ['A'], 'a', j(2026, 11, 31));
  const d = new Date(2027, 0, 1); assert.strictEqual(B.tableau(E, { depuis: B.mois(d) }).length, 0); assert.deepStrictEqual(B.palmares(E, d).map(x => [new Date(x.t).getMonth(), x.L[0].nom, x.L[0].p]), [[11, 'B', 8], [10, 'A', 4]]); assert.deepStrictEqual([nomme(E).A.p, nomme(E).B.p], [6, 9]);
});
test('la récompense ne compte pas comme une partie', () => { const E = { 'r|recompense': { data: B.assainir('r', { nom: 'Un mug', t: 0, parties: [], gains: [] }) } }; assert.strictEqual(B.recompense(E), 'Un mug'); assert.deepStrictEqual([B.tableau(E).length, B.palmares(E, new Date()).length], [0, 0]); });
console.log(ok + ' tests réussis');
