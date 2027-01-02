/* Essai des amis et de « Qui est là ? », à la main : lancer d’abord « cd serveur-belote && npx wrangler dev --port 8787 --var DEV:1 », puis « node tests/amis-serveur.essai.js ». */
const assert = require('assert');
const id = () => Array.from({ length: 20 }, () => 'abcdefghij0123456789'[Math.random() * 20 | 0]).join('');
const p = async d => (await fetch('http://localhost:8787/amis', { method: 'POST', headers: { Origin: 'http://localhost:8123' }, body: JSON.stringify(d) })).json();
const nom = b => b + Math.floor(Math.random() * 1e6);
(async () => {
  const A = id(), B = id(), C = id(), D = id(), nA = nom('Ann'), nB = nom('Bob'), nC = nom('Clo');
  let a = await p({ id: A, op: 'entrer', nom: nA, vis: true, img: 3 });
  assert(/^[A-Z2-9]{12}$/.test(a.lien) && a.vis === true && a.img === 3, 'espace créé avec son lien');
  /* sans espace, on voit déjà qui est là, avec le pseudo entier */
  let d = await p({ id: D, op: '' }); assert(d.absent && d.gens.l.some(x => x.n === nA && x.i === 3), 'visible sans espace');
  /* un joueur invisible n'apparaît pas */
  await p({ id: B, op: 'entrer', nom: nB, vis: false }); d = await p({ id: D, op: '' }); assert(!d.gens.l.some(x => x.n === nB), 'invisible');
  /* la fiche par le lien montre le pseudo ; le lien rend amis d'un coup ; l'autre l'apprend */
  let f = await p({ id: B, op: 'fiche', lien: a.lien }); assert(f.fiche.n === nA && f.fiche.clair, 'fiche par le lien');
  let b = await p({ id: B, op: 'lier', nom: nB, lien: a.lien }); assert(b.note === 'amis' && b.amis.some(x => x.n === nA), 'amis par le lien');
  a = await p({ id: A, op: '', nom: nA }); assert(a.neuf && a.neuf[0] === nB && a.amis.some(x => x.n === nB), 'prévenu');
  a = await p({ id: A, op: '', nom: nA }); assert(!a.neuf, 'prévenu une seule fois');
  /* un ami invisible reste vu de ses amis, pas des autres */
  assert(a.amis.find(x => x.n === nB).la === true && !a.gens.l.some(x => x.n === nB), 'ami invisible en ligne');
  /* un nouveau lien périme l'ancien */
  const vieux = a.lien; a = await p({ id: A, op: 'lienNeuf', nom: nA }); assert(a.lien !== vieux, 'nouveau lien');
  await p({ id: C, op: 'entrer', nom: nC, vis: true }); let c = await p({ id: C, op: 'lier', nom: nC, lien: vieux }); assert(c.note === 'perime' && !c.amis.length, 'ancien lien refusé');
  /* demande par « + Ami » puis acceptation */
  c = await p({ id: C, op: 'demander', nom: nC, code: a.code }); assert(c.note === 'envoye' && c.gens.l.find(x => x.n === nA).env, 'demande envoyée');
  a = await p({ id: A, op: '', nom: nA }); assert(a.dem.some(x => x.n === nC) && a.gens.l.find(x => x.n === nC).dem, 'demande reçue');
  a = await p({ id: A, op: 'repondre', nom: nA, code: c.code, ok: true }); assert(a.note === 'amis');
  c = await p({ id: C, op: '', nom: nC }); assert(c.neuf && c.neuf[0] === nA && c.gens.l.find(x => x.n === nA).ami, 'acceptée');
  /* tout effacer : plus dans « Qui est là ? », lien mort */
  const l = c.lien; await p({ id: C, op: 'effacer' }); d = await p({ id: D, op: '' }); assert(!d.gens.l.some(x => x.n === nC), 'effacé');
  f = await p({ id: D, op: 'fiche', lien: l }); assert(f.erreur === 'inconnu', 'lien effacé');
  console.log('amis : tout est bon');
})().catch(e => { console.error('ÉCHEC', e.message); process.exit(1); });
