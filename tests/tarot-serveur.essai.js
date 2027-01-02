/* Essai du serveur de tarot avec des joueurs simulés. Il faut un serveur local :
   cd serveur-belote && npx wrangler dev --port 8787 --var DEV:1    puis : node tests/tarot-serveur.essai.js
   Chaque message reçu est vérifié : aucune main d'autrui, ni chien caché, ni écart, ni partenaire secret. */
const T = require('../espace-jeux/tarot-moteur.js'), H = 'http://localhost:8787', assert = require('assert');
const ids = n => Array.from({ length: n }, (_, k) => 'essai' + Date.now().toString(36) + 'joueur' + k + Math.random().toString(36).slice(2, 8)), post = p => fetch(H + p, { method: 'POST', headers: { Origin: 'http://localhost:8123' } }).then(r => r.json()), lire = p => fetch(H + p, { headers: { Origin: 'http://localhost:8123' } }).then(r => r.json());
let secrets = 0, messages = 0;
function verifier(d) {
  messages++; const e = d.e; if (!e || !e.mains) return; const fini = ['finDonne', 'finPartie'].includes(e.phase);
  e.mains.forEach((M, k) => { if (k || !d.assis) { if (!(e.phase === 'passee' && e.sec === k)) assert(M.every(c => c === ''), 'main visible'); } });
  if (!e.montre && !fini) assert(e.chien.every(c => c === ''), 'chien visible');
  if (!fini && !(d.assis && e.preneur === 0)) assert(e.ecart.every(c => c === ''), 'écart visible');
  if (e.assoc >= 0 && !e.su) { assert(d.assis && e.assoc === 0, 'partenaire visible'); secrets++; }
  assert(!('tasA' in e) && !('vides' in e), 'détails du serveur');
}
function joueur(code, id, nom, chemin) {
  const ws = new WebSocket('ws://localhost:8787/tarot' + (chemin || '/t/') + code + '?id=' + id + '&nom=' + nom + '&img=2', { headers: { Origin: 'http://localhost:8123' } }), J = { ws, d: null, ecoute: [], fini: false, dire: o => ws.send(JSON.stringify(o)) };
  ws.onmessage = m => { if (m.data === 'pong') return; const d = JSON.parse(m.data); if (d.t !== 'etat') return; try { verifier(d); } catch (x) { console.error(nom, x.message); process.exit(1); } J.d = d; J.ecoute.splice(0).forEach(f => f()); if (J.auto) J.auto(d); };
  J.ouvert = new Promise((ok, non) => { ws.onopen = ok; ws.onerror = () => non(new Error('connexion')); }); J.jusqua = async (f, ms) => { const fin = Date.now() + (ms || 20000); while (!(J.d && f(J.d))) { if (Date.now() > fin) throw new Error(nom + ' attend pour rien : ' + f); await new Promise(ok => { J.ecoute.push(ok); setTimeout(ok, 500); }); } return J.d; };
  J.auto = d => { const e = d.e; if (!e || !d.assis) return;
    if (e.phase === 'encheres' && e.parle === 0) J.dire({ a: 'enchere', x: String(T.parler(e, 0)) }); else if (e.phase === 'appel' && e.preneur === 0) J.dire({ a: 'appel', x: T.choisirAppel(e) });
    else if (e.phase === 'ecart' && e.preneur === 0) J.dire({ a: 'ecart', x: T.choisirEcart(e) }); else if (e.phase === 'jeu' && e.aQui === 0) J.dire({ a: 'carte', x: T.permis(e, 0)[0], po: true }); else if (e.phase === 'finDonne') J.dire({ a: 'suite' }); };
  return J;
}
async function amis(n) {
  const { code } = await post('/tarot/creer?n=' + n), I = ids(n), J = []; assert(/^[A-Z2-9]{6}$/.test(code));
  for (let k = 0; k < n; k++) { const j = joueur(code, I[k], 'Ami' + k); await j.ouvert; await j.jusqua(d => d.t === 'etat'); j.dire({ a: 'asseoir', s: k, nom: 'Ami' + k }); await j.jusqua(d => d.assis); J.push(j); }
  J[1].dire({ a: 'reg', n: 3 }); J[0].dire({ a: 'vis', x: 1 }); await J[0].jusqua(d => d.vis); assert.strictEqual(J[0].d.n, n, 'seul l’hôte règle'); J[0].dire({ a: 'lancer' }); await J[0].jusqua(d => d.e);
  const t = await lire('/tarot/tables?id=' + I[0]), x = t.cours.find(y => y.n === n && y.noms[0] === 'A****0'); assert(x, 'table regardable'); const s = joueur(x.oeil, ids(1)[0], 'Curieux', '/v/'); await s.ouvert; await s.jusqua(d => d.e); assert(!s.d.assis && s.d.code === '' && s.d.spec);
  await Promise.all(J.map(j => j.jusqua(d => d.e && d.e.phase === 'finPartie', 55000))); const e = J[0].d.e; assert.strictEqual(e.donnes.length, n); assert.strictEqual(e.scores.reduce((a, b) => a + b, 0), 0);
  J.forEach((j, k) => assert.deepStrictEqual(j.d.e.scores, e.scores.map((_, i) => e.scores[(i + k) % n]), 'scores tournés'));
  await new Promise(ok => setTimeout(ok, 400)); const c = await lire('/tarot/classement?id=' + I[0]); assert(c.moi.j === 1 && c.moi.p >= 1, 'classement'); J.concat(s).forEach(j => j.ws.close()); console.log('ok : entre amis à ' + n + ', scores ' + e.scores.join(' '));
}
async function salle() {
  const n = 9 + Math.floor(Math.random() * 4), [a, b] = ids(2), r = await post('/tarot/salle/' + n); assert(r.code, JSON.stringify(r)); const A = joueur(r.code, a, 'Anne'); await A.ouvert; await A.jusqua(d => d.assis); const B = joueur((await post('/tarot/salle/' + n)).code, b, 'Bob'); await B.ouvert; await B.jusqua(d => d.assis);
  const t = (await lire('/tarot/tables?id=' + a)).salle[n - 1]; assert(t.noms.includes('Anne') && t.noms.includes('B****b') && t.nj === 4, JSON.stringify(t)); await A.jusqua(d => d.e, 40000); assert.strictEqual(A.d.noms.filter(x => x.ordi).length, 2); await A.jusqua(d => d.e && d.e.nb >= 2, 50000); A.ws.close(); B.ws.close(); console.log('ok : salle, deux joueurs et deux robots');
}
Promise.all([amis(3), amis(4), amis(5), salle()]).then(() => { console.log(messages + ' messages vérifiés, partenaire secret vu de lui seul ' + secrets + ' fois'); process.exit(0); }).catch(x => { console.error('RATÉ', x.message); process.exit(1); });
