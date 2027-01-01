/* Lancer : node tests/belote.test.js */
const assert = require('assert'), B = require('../espace-jeux/belote-moteur.js');
let ok = 0; const test = (n, f) => { try { f(); ok++; } catch (e) { console.error('ÉCHEC ' + n + '\n', e.stack); process.exitCode = 1; } };
const pli = (...c) => c.map((x, j) => ({ j, c: x }));

test('valeurs : 152 points dans le jeu, 162 avec le dix de der', () => { for (const at of B.COULEURS) assert.strictEqual(B.PAQUET.reduce((s, c) => s + B.valeur(c, at), 0), 152); });
test('ordre des cartes', () => { assert(B.force('PV', 'P') > B.force('P9', 'P')); assert(B.force('P9', 'P') > B.force('PA', 'P')); assert(B.force('CA', 'P') > B.force('CX', 'P')); assert(B.force('CX', 'P') > B.force('CR', 'P')); assert(B.force('P7', 'P') > B.force('CA', 'P')); });
test('qui tient le pli', () => {
  assert.strictEqual(B.maitre(pli('CA', 'CX', 'P7', 'CR'), 'P'), 2, 'le petit atout coupe');
  assert.strictEqual(B.maitre(pli('CR', 'KA', 'CX', 'TA'), 'P'), 2, 'une autre couleur ne prend pas');
  assert.strictEqual(B.maitre(pli('P9', 'PA', 'PV', 'PX'), 'P'), 2, 'valet puis neuf à l’atout');
});
test('fournir la couleur demandée', () => assert.deepStrictEqual(B.jouables(['C7', 'CA', 'P9', 'K8'], pli('CR'), 'P'), ['C7', 'CA']));
test('couper quand on n’a pas la couleur', () => assert.deepStrictEqual(B.jouables(['T7', 'P9', 'P8', 'K8'], pli('CR'), 'P'), ['P9', 'P8']));
test('surcouper un adversaire, sinon pisser', () => {
  assert.deepStrictEqual(B.jouables(['T7', 'PV', 'P8'], pli('CR', 'PX'), 'P').sort(), ['PV'], 'l’adversaire juste avant a coupé : il faut monter');
  assert.deepStrictEqual(B.jouables(['T7', 'PD', 'P8'], pli('CR', 'PX'), 'P').sort(), ['P8', 'PD'], 'impossible de monter : un atout plus faible');
});
test('partenaire maître : on joue ce qu’on veut', () => {
  assert.strictEqual(B.jouables(['T7', 'PV', 'P8'], pli('CA', 'C7'), 'P').length, 3, 'il tient avec l’as');
  assert.strictEqual(B.jouables(['T7', 'P7', 'K8'], pli('CR', 'P9', 'C8'), 'P').length, 3, 'il tient en coupant');
  assert.deepStrictEqual(B.jouables(['T7', 'PV', 'P8'], pli('CA', 'C7', 'PX'), 'P'), ['PV'], 'l’adversaire a coupé son as : il faut surcouper');
});
test('à l’atout, monter si on peut', () => {
  assert.deepStrictEqual(B.jouables(['PV', 'P7', 'CA'], pli('P9'), 'P'), ['PV']);
  assert.deepStrictEqual(B.jouables(['PX', 'P7', 'CA'], pli('P9'), 'P').sort(), ['P7', 'PX']);
  assert.deepStrictEqual(B.jouables(['PA', 'P7'], pli('PX', 'PV'), 'P').sort(), ['P7', 'PA'], 'même sur le valet du partenaire, rien de plus haut : on fournit');
  assert.strictEqual(B.jouables(['CA', 'K7'], pli('P9'), 'P').length, 2);
});
test('raisons du refus', () => { assert(/fournir du cœur/.test(B.pourquoi(['C7', 'P9'], pli('CR'), 'P', 'P9'))); assert(/couper/.test(B.pourquoi(['T7', 'P9'], pli('CR'), 'P', 'T7'))); assert.strictEqual(B.pourquoi(['C7', 'P9'], pli('CR'), 'P', 'C7'), ''); });

test('compte : contrat réussi', () => { const r = B.compter([100, 62], [5, 3], 0, -1, 0); assert.strictEqual(r.issue, 'fait'); assert.deepStrictEqual(r.marque, [100, 62]); });
test('compte : dedans, la défense marque 162 et la belote reste', () => { const r = B.compter([70, 92], [3, 5], 0, 2, 0); assert.strictEqual(r.issue, 'chute'); assert.deepStrictEqual(r.marque, [20, 162]); });
test('compte : la belote sauve le contrat', () => { const r = B.compter([72, 90], [3, 5], 0, 0, 0); assert.strictEqual(r.issue, 'fait'); assert.deepStrictEqual(r.marque, [92, 90]); });
test('compte : la belote de la défense fait chuter', () => { const r = B.compter([85, 77], [4, 4], 0, 1, 0); assert.strictEqual(r.issue, 'chute'); assert.deepStrictEqual(r.marque, [0, 182]); });
test('compte : capot 252', () => { assert.deepStrictEqual(B.compter([162, 0], [8, 0], 0, 0, 0).marque, [272, 0]); assert.deepStrictEqual(B.compter([0, 162], [0, 8], 0, -1, 0).marque, [0, 252]); });
test('compte : litige 81-81 puis reversé', () => {
  const r = B.compter([81, 81], [4, 4], 1, -1, 0); assert.strictEqual(r.issue, 'litige'); assert.deepStrictEqual(r.marque, [81, 0]); assert.strictEqual(r.litige, 81);
  assert.deepStrictEqual(B.compter([100, 62], [5, 3], 1, -1, 81).marque, [243, 0], 'chute : la défense prend le litige');
  assert.deepStrictEqual(B.compter([60, 102], [3, 5], 1, -1, 81).marque, [60, 183], 'réussi : le preneur prend le litige');
  const l = B.compter([91, 71], [4, 4], 0, 1, 0); assert.strictEqual(l.issue, 'litige'); assert.deepStrictEqual(l.marque, [0, 91]); assert.strictEqual(l.litige, 91);
});

test('distribution : 5 cartes, une retourne, puis 8 cartes', () => {
  const rng = B.hasard(7), e = B.nouvelle({ donneur: 2 }); B.donner(e, rng);
  assert(e.mains.every(m => m.length === 5)); assert.strictEqual(e.talon.length, 11); assert.strictEqual(e.parle, 3, 'à droite du donneur');
  B.encherir(e, 'passe'); B.encherir(e, e.retourne[0]);
  assert.strictEqual(e.preneur, 0); assert(e.mains.every(m => m.length === 8)); assert(e.mains[0].includes(e.retourne)); assert.strictEqual(e.aQui, 3, 'l’entame est à droite du donneur');
  assert.strictEqual(new Set(e.mains.flat()).size, 32);
});
test('enchères : deux tours, puis on redonne', () => {
  const rng = B.hasard(3), e = B.nouvelle({ donneur: 0 }); B.donner(e, rng);
  assert.throws(() => B.encherir(e, B.COULEURS.find(c => c !== e.retourne[0])), 'au premier tour, seulement la retourne');
  for (let i = 0; i < 4; i++) B.encherir(e, 'passe'); assert.strictEqual(e.tour, 2); assert.strictEqual(e.parle, 1);
  assert.throws(() => B.encherir(e, e.retourne[0]), 'au second tour, une autre couleur');
  for (let i = 0; i < 4; i++) B.encherir(e, 'passe'); assert.strictEqual(e.phase, 'passee'); assert.strictEqual(e.donneur, 1);
});

/* Des parties entières entre joueurs ordinateur : aucune carte interdite, 162 ou 252 points par donne, la partie se termine. */
const partie = (graine, o, fortes) => {
  const rng = B.hasard(graine), e = B.nouvelle({ cible: 1001, donneur: graine % 4 }); let donnes = 0, belotes = 0;
  for (let g = 0; g < 400 && e.phase !== 'finPartie'; g++) {
    B.donner(e, rng); const avant = e.scores.slice(), lit = e.litige;
    while (e.phase === 'encheres') B.encherir(e, B.parler(e, e.parle, rng, o));
    if (e.phase === 'passee') continue;
    assert(e.mains.every(m => m.length === 8)); const bel = e.belote;
    while (e.phase === 'jeu') { const j = e.aQui, c = B.choisir(e, j, rng, Object.assign({}, o, { fort: fortes.includes(B.equipe(j)) })); assert(B.jouables(e.mains[j], e.pli, e.atout).includes(c), 'carte interdite'); B.jouer(e, c); }
    const r = e.res, t = r.plis[0] + r.plis[1]; donnes++; if (bel >= 0) { belotes++; assert.strictEqual(r.bel[B.equipe(bel)], 20); }
    assert(t === 162 || t === 252, 'total ' + t); assert.strictEqual(e.nb[0] + e.nb[1], 8);
    assert.strictEqual(e.scores[0] + e.scores[1] + e.litige, avant[0] + avant[1] + lit + r.tot[0] + r.tot[1], 'les comptes ne tombent pas juste');
  }
  assert.strictEqual(e.phase, 'finPartie'); assert(Math.max(...e.scores) >= 1001); assert.strictEqual(e.gagnant, e.scores[0] > e.scores[1] ? 0 : 1);
  return { e, donnes };
};
test('parties entières, jeu simple', () => { for (let g = 1; g <= 12; g++) partie(g, { mondes: 8, ms: 1e6 }, []); });
test('parties entières, jeu fort', () => { for (let g = 1; g <= 3; g++) partie(100 + g, { mondes: 10, ms: 1e6 }, [0, 1]); });
test('un monde possible respecte ce qu’on sait', () => {
  const rng = B.hasard(11), e = B.nouvelle({}); B.donner(e, rng); B.encherir(e, e.retourne[0]);
  for (let n = 0; n < 14; n++) B.jouer(e, B.simple(e, e.aQui));
  for (let j = 0; j < 4; j++) for (let k = 0; k < 30; k++) {
    const m = B.monde(e, j, rng); assert.deepStrictEqual(m.mains[j], e.mains[j]); assert.strictEqual(new Set(m.mains.flat().concat(e.joues)).size, 32);
    m.mains.forEach((x, q) => { assert.strictEqual(x.length, e.mains[q].length); if (q !== j) x.forEach(c => assert(!e.ch[q][c[0]], 'carte d’une couleur que le joueur n’a plus')); });
  }
});
/* Les annonces : règlement FF Belote, chapitre VII. */
test('annonces : tierce, cinquante, cent, carrés', () => {
  const A = (m, at) => B.annoncesMain(m.split(' '), at || 'P').map(x => x.k + x.h + (x.s || '') + ':' + x.pts).join(' ');
  assert.strictEqual(A('C7 C8 C9 PA KX TV TD T7'), 'tierce9C:20');
  assert.strictEqual(A('CX CV CD CR PA KX T8 T7'), 'cinquanteRC:50');
  assert.strictEqual(A('C9 CX CV CD CR PA T8 T7'), 'centRC:100');
  assert.strictEqual(A('PV CV KV TV PA KX T8 T7'), 'carreV:200');
  assert.strictEqual(A('P9 C9 K9 T9 PA KX T8 T7'), 'carre9:150');
  assert.strictEqual(A('P7 C7 K7 T7 P8 C8 K8 T8'), '', 'les carrés de 7 et de 8 ne valent rien');
  assert.strictEqual(A('C7 C8 C9 CX CV CD CR CA'), 'centAC:100 tierce9C:20', 'huit cartes : un cent et une tierce, aucune carte comptée deux fois');
  assert.strictEqual(A('PV CV KV TV PD PR PA K7'), 'carreV:200 tierceAP:20');
  assert.strictEqual(A('PV CV KV TV PX P9 PD K7'), 'carreV:200', 'le valet ne sert pas deux fois');
  assert.strictEqual(A('C7 C8 C9 KX KV KD PA T7'), 'tierceDK:20 tierce9C:20');
});
test('annonces : le meilleur camp marque tout, l’égalité annule', () => {
  const M = L => L.map(m => m.split(' '));
  let r = B.annoncer(M(['C7 C8 C9 PA KX TV TD T7', 'KV KD KR P7 P8 TA TX T9', 'PX PV PD CA CX CV K7 K8', 'PR P9 CD CR K9 KA T8 TR']), 'P');
  assert.strictEqual(r.q, 1); assert.deepStrictEqual(r.pts, [0, 20], 'la tierce au roi bat la tierce au neuf, et la tierce battue ne compte pas');
  r = B.annoncer(M(['C7 C8 C9 PA KX TV TD T7', 'K7 K8 K9 P7 P8 TA TX TR', 'PX PV PR CA CX CV KV KD', 'PD P9 CD CR KR KA T8 T9']), 'T');
  assert.strictEqual(r.q, -2); assert.deepStrictEqual(r.pts, [0, 0], 'deux tierces au neuf hors atout : égalité');
  r = B.annoncer(M(['C7 C8 C9 PA KX TV TD T7', 'K7 K8 K9 P7 P8 TA TX TR', 'PX PV PR CA CX CV KV KD', 'PD P9 CD CR KR KA T8 T9']), 'K');
  assert.strictEqual(r.q, 1, 'à hauteur égale, l’annonce d’atout gagne');
  r = B.annoncer(M(['PA CA KA TA P7 P8 K7 K8', 'C9 CX CV CD CR T7 T8 T9', 'PX PV PD PR KV KD KR TV', 'P9 C7 C8 K9 KX TX TD TR']), 'P');
  assert.strictEqual(r.q, 0, 'un carré de 100 est plus fort qu’un cent'); assert.deepStrictEqual(r.pts, [170, 0], 'le partenaire marque aussi son cinquante et sa tierce');
});
test('annonces : le compte', () => {
  assert.deepStrictEqual(B.compter([70, 92], [3, 5], 0, -1, 0, [50, 0]).marque, [120, 92], 'les annonces comptent pour réussir le contrat');
  assert.deepStrictEqual(B.compter([90, 72], [5, 3], 0, -1, 0, [0, 20]).marque, [0, 182], 'dedans : 162 et les annonces');
  assert.deepStrictEqual(B.compter([70, 92], [3, 5], 0, 0, 0, [20, 0]).marque, [110, 92]);
  assert.deepStrictEqual(B.compter([60, 102], [3, 5], 0, 0, 0, [20, 0]).marque, [20, 182], 'dedans : la défense prend les annonces des preneurs, pas leur belote');
  assert.deepStrictEqual(B.compter([162, 0], [8, 0], 0, -1, 0, [0, 100]).marque, [352, 0], 'capot : 252 et les annonces des deux camps');
});
test('annonces : une partie entière, dites au premier pli, montrées au deuxième', () => {
  let dites = 0, vues = 0;
  for (let g = 1; g <= 60; g++) {
    const e = B.nouvelle({ cible: 1e9, ann: true }); B.donner(e, B.hasard(g)); const rng = B.hasard(g);
    while (e.phase === 'encheres') B.encherir(e, B.parler(e, e.parle, rng, { mondes: 4, ms: 1e6 })); if (e.phase === 'passee') continue;
    const att = e.an.j.filter(L => L.length).length; let d = 0, v = 0;
    while (e.phase === 'jeu') { const n = e.joues.length; for (const x of B.jouer(e, B.simple(e, e.aQui))) { if (x.t === 'annonce') { assert(n < 4); d++; } if (x.t === 'annonces') { assert.strictEqual(n, 4); v++; } } }
    assert.strictEqual(d, att); assert.strictEqual(v, e.an.q === -1 ? 0 : 1); dites += d; vues += v;
    assert.deepStrictEqual(e.res.ann, e.an.pts); const s = e.res.marque[0] + e.res.marque[1]; assert(s >= 162 || e.res.issue === 'litige');
  }
  assert(dites > 10 && vues > 10);
  const e = B.nouvelle({}); B.donner(e, B.hasard(3)); while (e.phase === 'encheres') B.encherir(e, e.tour === 1 ? e.retourne[0] : 'passe'); assert.strictEqual(e.an, null, 'sans annonces par défaut');
});
/* La coinche : règlement FF Belote de la belote contrée. */
test('coinche : les enchères', () => {
  const e = B.nouvelle({ jeu: 'coinche', donneur: 3 }); B.donner(e, B.hasard(5));
  assert.deepStrictEqual(e.mains.map(m => m.length), [8, 8, 8, 8]); assert.strictEqual(e.parle, 0);
  assert.deepStrictEqual(B.permisC(e), { min: 80, contre: false, surcontre: false });
  assert.throws(() => B.encherir(e, '70:P')); assert.throws(() => B.encherir(e, '85:P')); assert.throws(() => B.encherir(e, 'contre'));
  B.encherir(e, '90:C'); assert.deepStrictEqual(B.permisC(e), { min: 100, contre: true, surcontre: false });
  assert.throws(() => B.encherir(e, '90:P'), 'il faut monter');
  B.encherir(e, 'passe'); assert.strictEqual(B.permisC(e).contre, false, 'on ne contre pas son partenaire');
  B.encherir(e, '120:T'); B.encherir(e, 'contre'); assert.deepStrictEqual(B.permisC(e), { min: 0, contre: false, surcontre: true });
  assert.throws(() => B.encherir(e, '130:P'), 'après un contre, plus de contrat');
  B.encherir(e, 'passe'); assert.strictEqual(B.permisC(e).surcontre, false); B.encherir(e, 'passe'); assert.strictEqual(e.phase, 'encheres');
  B.encherir(e, 'surcontre'); assert.strictEqual(e.phase, 'jeu'); assert.strictEqual(e.preneur, 2); assert.strictEqual(e.atout, 'T'); assert.strictEqual(e.ench.coef, 4); assert.strictEqual(e.aQui, 0);
  const f = B.nouvelle({ jeu: 'coinche' }); B.donner(f, B.hasard(6)); B.encherir(f, '160:P'); assert.strictEqual(B.permisC(f).min, 250); B.encherir(f, 'capot:K'); assert.strictEqual(B.permisC(f).min, 0);
  B.encherir(f, 'passe'); B.encherir(f, 'passe'); B.encherir(f, 'passe'); assert.strictEqual(f.phase, 'jeu', 'trois passes ferment les enchères');
  const g = B.nouvelle({ jeu: 'coinche', donneur: 1 }); B.donner(g, B.hasard(7)); for (let k = 0; k < 4; k++) B.encherir(g, 'passe'); assert.strictEqual(g.phase, 'passee'); assert.strictEqual(g.donneur, 2);
});
test('coinche : le compte en points faits + contrat', () => {
  const C = (pts, nb, v, coef, bel) => B.compterC(pts, nb, { v, a: 'P', j: 0, coef: coef || 1 }, bel === undefined ? -1 : bel).marque;
  assert.deepStrictEqual(C([110, 52], [5, 3], 80), [190, 50], 'réussi : points faits + contrat');
  assert.deepStrictEqual(C([89, 73], [5, 3], 90), [0, 250], '89 pour 90 demandés : chuté, l’arrondi ne sauve pas');
  assert.deepStrictEqual(C([72, 90], [4, 4], 90, 1, 0), [180, 90], 'la belote permet de réaliser le contrat');
  assert.deepStrictEqual(C([60, 102], [3, 5], 100, 1, 0), [0, 280], 'chuté : la belote va à la défense');
  assert.deepStrictEqual(C([120, 42], [6, 2], 100, 2), [520, 0], 'contré et réussi : (160 + 100) × 2');
  assert.deepStrictEqual(C([70, 92], [3, 5], 100, 2), [0, 520]); assert.deepStrictEqual(C([70, 92], [3, 5], 100, 4), [0, 1040]);
  assert.deepStrictEqual(C([162, 0], [8, 0], 100), [350, 0], 'capot non demandé : 250 + le contrat');
  assert.deepStrictEqual(C([162, 0], [8, 0], 250), [500, 0]); assert.deepStrictEqual(C([150, 12], [7, 1], 250), [0, 500]); assert.deepStrictEqual(C([150, 12], [7, 1], 250, 2), [0, 1000]);
  assert.deepStrictEqual(C([162, 0], [8, 0], 250, 4, 3), [2000, 20], 'l’équipe capot garde sa belote');
});
test('coinche : on n’est pas obligé de sous-couper un adversaire', () => {
  const pli = [{ j: 1, c: 'KA' }, { j: 2, c: 'P9' }], main = ['P7', 'P8', 'CA', 'TX'];
  assert.deepStrictEqual(B.jouables(main, pli, 'P').sort(), ['P7', 'P8'], 'belote : il faut mettre un atout, même plus petit');
  assert.deepStrictEqual(B.jouables(main, pli, 'P', true).sort(), ['CA', 'P7', 'P8', 'TX'], 'contrée : on joue ce qu’on veut');
  assert.deepStrictEqual(B.jouables(['PV', 'P8', 'CA'], pli, 'P', true), ['PV'], 'mais on monte si on peut');
  assert.deepStrictEqual(B.jouables(main, [{ j: 1, c: 'KA' }], 'P', true).sort(), ['P7', 'P8'], 'personne n’a coupé : il faut couper');
});
test('coinche : des donnes entières', () => {
  for (let g = 1; g <= 25; g++) {
    const e = B.nouvelle({ cible: 1e9, jeu: 'coinche', donneur: g % 4 }); B.donner(e, B.hasard(g)); const rng = B.hasard(g);
    while (e.phase === 'encheres') B.encherir(e, B.parler(e, e.parle, rng, { mondes: 4 })); if (e.phase === 'passee') continue;
    while (e.phase === 'jeu') B.jouer(e, B.choisir(e, e.aQui, rng, { mondes: 3, ms: 1e6 }));
    const r = e.res; assert.strictEqual(e.pts[0] + e.pts[1], 162); assert(r.marque[0] % 10 === 0 && r.marque[1] % 10 === 0); assert(r.issue === 'fait' || r.marque[B.equipe(e.preneur)] === 0);
  }
});
/* Les mêmes donnes jouées deux fois, en changeant l'équipe qui joue fort : le hasard des cartes s'annule. */
test('le jeu fort bat le jeu simple', () => {
  let a = 0, b = 0;
  for (let g = 1; g <= 40; g++) for (const fort of [0, 1]) {
    const e = B.nouvelle({ cible: 1e9, donneur: g % 4 }); B.donner(e, B.hasard(g)); const rng = B.hasard(1000 + g);
    while (e.phase === 'encheres') B.encherir(e, B.parler(e, e.parle, rng, { mondes: 10, ms: 1e6 })); if (e.phase === 'passee') continue;
    while (e.phase === 'jeu') B.jouer(e, B.choisir(e, e.aQui, rng, { fort: B.equipe(e.aQui) === fort, mondes: 16, ms: 1e6 })); a += e.res.marque[fort]; b += e.res.marque[1 - fort];
  }
  assert(a > b * 1.03, 'fort ' + a + ', simple ' + b); console.log('jeu fort ' + a + ', jeu simple ' + b);
});
console.log(ok + ' tests réussis');
