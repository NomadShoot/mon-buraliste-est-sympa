/* Essai des statistiques par jeu, du classement entre amis et de la série de victoires, à la main :
   « cd serveur-belote && npx wrangler dev --port 8787 --var DEV:1 », puis « node tests/stats-serveur.essai.js ». */
const assert = require('assert');
const id = () => Array.from({ length: 20 }, () => 'abcdefghij0123456789'[Math.random() * 20 | 0]).join('');
const H = { Origin: 'http://localhost:8123' }, U = 'http://localhost:8787';
const p = async (u, d) => (await fetch(U + u, { method: 'POST', headers: H, body: JSON.stringify(d) })).json();
const g = async u => (await fetch(U + u, { headers: H })).json();
const nom = b => b + Math.floor(Math.random() * 1e6);
(async () => {
  const A = id(), B = id(), C = id(), nA = nom('Ann'), nB = nom('Bob'), nC = nom('Clo');
  const a = await p('/amis', { id: A, op: 'entrer', nom: nA, vis: true }); await p('/amis', { id: B, op: 'entrer', nom: nB }); await p('/amis', { id: B, op: 'lier', nom: nB, lien: a.lien }); await p('/amis', { id: C, op: 'entrer', nom: nC });
  const fin = (v, gA) => p('/dev/suivi', { fin: true, noms: [], scores: [0, 0], cible: 501, joueurs: [{ id: A, nom: nA, g: gA, v }, { id: B, nom: nB, g: !gA, v }, { id: C, nom: nC, g: !gA, v }] });
  await fin('b', true); await fin('c', true); await fin('d', false); await fin(undefined, true);
  const c = await g('/classement?id=' + A), m = c.moi;
  assert.deepStrictEqual(m.v, { b: [2, 2], c: [1, 1], d: [1, 0] }, 'parties et victoires par jeu');
  assert(m.j === 4 && m.g === 3 && m.s === 1 && m.sm === 2, 'série en cours 1, meilleure 2');
  assert(c.moim && c.moim.j === 4 && c.moim.v.c[0] === 1 && c.moim.r >= 1, 'mes chiffres du mois');
  /* entre amis : Ann et Bob, en clair, pas Clo */
  for (const k of ['am', 'at']) { if (process.env.V) console.log(k, c[k], c.m); const N = c[k].map(x => x.n); assert(N.includes(nA) && N.includes(nB) && !N.includes(nC), k); assert(c[k].find(x => x.n === nA).moi === true); assert(c[k][0].r === 1); }
  /* Clo, sans ami, ne voit qu'elle-même entre amis, et les autres masqués au tableau général */
  const cc = await g('/classement?id=' + C); assert(cc.am.length === 1 && cc.am[0].n === nC); assert(!cc.m.some(x => x.n === nA), 'pseudos masqués');
  assert('pal' in c, 'palmarès présent (vide le premier mois)');
  /* le tarot donne les mêmes champs */
  const t = await g('/tarot/classement?id=' + A); assert(Array.isArray(t.am) && Array.isArray(t.at) && 'pal' in t && t.moi.s === 0, 'tarot');
  console.log('statistiques, entre amis, série : tout passe');
})().catch(e => { console.error(e); process.exit(1); });
