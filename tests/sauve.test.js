const assert = require('assert'), S = require('../espace-jeux/sauve.js'); let ok = 0; const test = (n, f) => { try { f(); ok++; } catch (e) { console.error('ÉCHEC ' + n); throw e; } };
const n = Date.now();
test('code', () => { assert.strictEqual(S.lireCode('abcd-efgh jklm npqr'), 'ABCDEFGHJKLMNPQR'); assert.strictEqual(S.lireCode('ABCD'), null); assert.strictEqual(S.lireCode('ABCD-EFGH-JKLM-NPQ1'), null); assert.strictEqual(S.beau('ABCDEFGHJKLMNPQR'), 'ABCD-EFGH-JKLM-NPQR'); });
test('le plus récent gagne, dans les deux sens', () => {
  const a = { i: { 'k:x': [n, 'a'], 'k:y': [n - 5, 'vieux'] }, e: { bar: { 'r|1': { maj: 1, data: 1 }, 'r|2': { maj: 5, data: 5 } } } }, b = { i: { 'k:y': [n, null], 'k:z': [n, 'z'] }, e: { bar: { 'r|2': { maj: 9, data: 9 } }, ailleurs: { 'j|a': { maj: 1, data: 0 } } } };
  const f = S.fusion(a, b), g = S.fusion(b, a); assert.deepStrictEqual(f.i, { 'k:x': [n, 'a'], 'k:y': [n, null], 'k:z': [n, 'z'] }); assert.strictEqual(f.e.bar['r|2'].data, 9); assert(!f.e.ailleurs); for (const k in f.i) assert.deepStrictEqual(g.i[k], f.i[k]); assert.deepStrictEqual(g.e.bar['r|2'], f.e.bar['r|2']);
});
test('seulement Monjbar', () => { assert(S.duBar('{"lieu":"bar"}') && !S.duBar('{"lieu":"np"}') && !S.duBar('x') && !S.duBar('null')); });
test('poker : le temps qui passe ne compte pas', () => { const k = 'k:monjaux-poker-v2', p = o => JSON.stringify({ i: 1, reste: 5, joue: 9, js: [], c: {}, ...o }); assert.strictEqual(S.trace(k, p()), S.trace(k, p({ reste: 1, joue: 99 }))); assert.notStrictEqual(S.trace(k, p()), S.trace(k, p({ i: 2 }))); assert(S.vierge(k, p({ joue: 0 })) && !S.vierge(k, p())); });
test('ancienne adresse : même liste hors connexion', () => {
  const lire = d => [...require('fs').readFileSync(__dirname + '/../' + d + '/sw.js', 'utf8').match(/BASE = \[(.*?)\];/)[1].matchAll(/'([^']+)'/g)].map(x => x[1]), A = lire('concours');
  lire('espace-jeux').filter(x => x !== './').forEach(x => assert(A.includes(x.startsWith('../') ? x : '../espace-jeux/' + x), x));
});
console.log(ok + ' tests réussis');
