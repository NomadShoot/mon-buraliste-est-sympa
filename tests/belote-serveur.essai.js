/* Essai du serveur de belote, à la main : lancer d’abord « cd serveur-belote && npx wrangler dev --port 8787 --var DEV:1 », puis « node tests/belote-serveur.essai.js ».
   Deux joueurs simulés et deux ordinateurs jouent une partie entière (environ 4 minutes). Chacun ne doit voir que sa main. */
const B = require(__dirname + '/../espace-jeux/belote-moteur.js');
const H = 'localhost:8787', O = { headers: { Origin: 'http://localhost:8123' } };
const id = () => Array.from({ length: 20 }, () => 'abcdefghij0123456789'[Math.random() * 20 | 0]).join('');
function joueur(code, nom, siege, log) {
  const me = { id: id(), nom, n: 0, fin: null, vues: [] };
  const ws = new WebSocket(`ws://${H}/t/${code}?id=${me.id}&nom=${nom}`, O); me.ws = ws;
  const env = o => ws.send(JSON.stringify(o));
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.t !== 'etat') return; me.d = d; me.n++;
    if (d.phase === 'salon') { if (siege !== undefined && !d.assis && !d.pub) env({ a: 'asseoir', s: siege, nom }); return; }
    const e = d.e; if (!e) return;
    if (e.mains) { if (e.mains.slice(1).some(M => M.some(c => c))) throw new Error('main adverse visible'); }
    if (!d.assis) return;
    if (e.phase === 'encheres' && e.parle === 0) setTimeout(() => env({ a: 'enchere', x: Math.random() < .3 ? (e.tour === 1 ? e.retourne[0] : B.COULEURS.find(c => c !== e.retourne[0])) : 'passe' }), 5);
    else if (e.phase === 'jeu' && e.aQui === 0 && e.pli.length < 4) { const L = B.jouables(e.mains[0], e.pli, e.atout); setTimeout(() => env({ a: 'carte', x: L[Math.random() * L.length | 0] }), 5); }
    else if (e.phase === 'finDonne' && log) { console.log(nom, 'donne', e.donnes.length, e.scores, e.res.issue); env({ a: 'suite' }); }
    else if (e.phase === 'finPartie' && !me.fin) { me.fin = e.scores; }
  };
  ws.onerror = e => console.log(nom, 'erreur', e.message); me.env = env; return me;
}
(async () => {
  const t0 = Date.now();
  const { code } = await (await fetch(`http://${H}/creer`, { method: 'POST', ...O })).json(); console.log('table', code);
  console.log('inconnue', (await fetch(`http://${H}/t/ZZZZZZ`, O)).status, 'existe', await (await fetch(`http://${H}/t/${code}`, O)).json(), 'sans origine', (await fetch(`http://${H}/t/${code}`)).status);
  const a = joueur(code, 'Paul', 0, true); await new Promise(r => setTimeout(r, 300)); const b = joueur(code, 'Léa<b>', 2); const c = joueur(code, 'Voyeur');
  await new Promise(r => setTimeout(r, 500)); console.log('places', JSON.stringify(a.d.places), 'hôte', a.d.hote, b.d.hote);
  b.env({ a: 'lancer' }); await new Promise(r => setTimeout(r, 200)); console.log('lancé par un autre que l’hôte ?', a.d.phase);
  a.env({ a: 'lancer' });
  while (!a.fin && Date.now() - t0 < 560000) await new Promise(r => setTimeout(r, 1000));
  console.log('fin', a.fin, b.fin, 'noms vus par Léa', JSON.stringify(b.d.noms), 'série', a.d.serie, b.d.serie, ((Date.now() - t0) / 1000 | 0) + ' s');
  process.exit(0);
})();
