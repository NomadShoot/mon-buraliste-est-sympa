/* Feuilles de marque tactiles : pétanque, fléchettes, belote et compteur simple. */
(function (racine) {
const M = racine.Moteur;
const esc = t => String(t === undefined || t === null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/* « Nous gagnons », « Paul gagne », « Ana & Léa gagnent » */
const gagne = n => (n === 'Nous' ? 'Nous gagnons' : n === 'Eux' ? 'Ils gagnent' : n + (n.includes(' & ') ? ' gagnent' : ' gagne'));
/* cfg : { type, o, cible, noms:[a,b], f, couleur, max (points possibles dans une mène), change(f), fini(sa,sb) }, et pour une partie libre : { libre, apres(r) : [phrase, bouton ou null], suite(meme), neuve() } */
function ouvrir(boite, cfg) {
  let f = cfg.f || [], saisie = '', mult = 1, d = neuve();
  const o = cfg.o || {}, coinche = o.mode === 'coinche';
  function neuve() { return { e: null, p: null, c: 80, k: 1, belote: -1, capot: -1, an: [0, 0] }; }
  const calc = () => M.F[cfg.type](f, o, cfg.cible);
  const poser = x => { if (!calc().fini) { f = [...f, x]; cfg.change(f); } dessiner(); };
  const cote = (r, i, gros, sous, tour) => `<div class="cote${tour ? ' tour' : ''}"><div class="nom">${esc(cfg.noms[i])}</div><div class="gros">${gros}</div><div class="soft petit">${sous || '&nbsp;'}</div></div>`;
  const manches = r => (cfg.cible > 1 ? i => r.s[i] + (r.s[i] > 1 ? ' manches' : ' manche') + ' sur ' + cfg.cible : () => '');

  const vues = {
    menes(r) {
      return `<div class="cotes">${[0, 1].map(i => cote(r, i, r.s[i], cfg.cible ? 'en ' + cfg.cible : '')).join('')}</div>` + (r.fini ? '' : `<p class="soft">Qui a gagné la mène, et de combien de points ?</p><div class="cotes">${[0, 1].map(i => `<div class="touches">${Array.from({ length: cfg.max || 6 }, (_, k) => k + 1).map(n => `<button data-q="mene" data-e="${i}" data-n="${n}" aria-label="${n} pour ${esc(cfg.noms[i])}">+${n}</button>`).join('')}</div>`).join('')}</div>`) + histo(f.map((x, i) => `Mène ${i + 1} : ${x.p} pour ${esc(cfg.noms[x.e])}`));
    },
    plusun(r) {
      return `<div class="cotes">${[0, 1].map(i => cote(r, i, r.s[i], cfg.cible ? 'en ' + cfg.cible : '')).join('')}</div><div class="cotes">${[0, 1].map(i => `<div class="touches"><button data-q="mene" data-e="${i}" data-n="-1" aria-label="Moins 1 pour ${esc(cfg.noms[i])}">−1</button><button data-q="mene" data-e="${i}" data-n="1" aria-label="Plus 1 pour ${esc(cfg.noms[i])}">+1</button></div>`).join('')}</div>`;
    },
    x01(r) {
      const mn = manches(r), dr = r.dernier;
      return `<div class="cotes">${[0, 1].map(i => cote(r, i, r.r[i], mn(i) || 'moyenne ' + r.moy[i], !r.fini && r.tour === i)).join('')}</div>
      <p class="soft" aria-live="polite">${dr ? esc(cfg.noms[dr.e]) + (dr.manche ? ' gagne la manche !' : dr.brule ? ' : tour annulé, ce total ne compte pas.' : ' vient de marquer ' + dr.p + '.') : 'Tapez le total des 3 fléchettes.'}</p>${!r.fini && !r.ouvert[r.tour] ? `<p><b>${esc(cfg.noms[r.tour])}</b> doit entrer sur un double : comptez à partir de ce double, ou tapez 0 s’il n’y en a pas.</p>` : ''}` + (r.fini ? '' : `
      <div class="affi" aria-live="polite">${saisie || '<span class="soft">Total</span>'}</div>
      <div class="pav">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-q="ch" data-n="${n}">${n}</button>`).join('')}<button data-q="ef" aria-label="Effacer un chiffre">⌫</button><button data-q="ch" data-n="0">0</button><button class="ok" data-q="volee">Valider</button></div>
      <div class="touches">${[26, 41, 45, 60, 85, 100, 140, 180].map(n => `<button data-q="direct" data-n="${n}">${n}</button>`).join('')}</div>`);
    },
    cricket(r) {
      const mn = manches(r), mk = n => ['', '╱', '╳', '⊗'][n || 0];
      return `<div class="cotes">${[0, 1].map(i => cote(r, i, r.p[i], mn(i), !r.fini && r.tour === i)).join('')}</div>` + (r.fini ? '' : `
      <p><b>${esc(cfg.noms[r.tour])}</b>, fléchette ${r.darts + 1} sur 3</p>
      <div class="seg">${[[1, 'Simple'], [2, 'Double'], [3, 'Triple']].map(([n, t]) => `<button data-q="mult" data-n="${n}" aria-pressed="${mult === n}">${t}</button>`).join('')}</div>
      <table class="cri"><tbody>${r.N.map(n => `<tr><td class="mk">${mk(r.t[0][n])}</td><td><button class="b num" style="width:100%" data-q="cri" data-n="${n}">${n === 25 ? 'Centre' : n}</button></td><td class="mk">${mk(r.t[1][n])}</td></tr>`).join('')}</tbody></table>
      <div class="rang"><button class="b" data-q="rate">Fléchette ratée</button><button class="b" data-q="passe">Fin du tour</button></div>`);
    },
    belote(r) {
      const seg = (k, val, L) => `<div class="seg">${L.map(([v, t]) => `<button data-q="set" data-k="${k}" data-n="${v}" aria-pressed="${String(val) === String(v)}">${esc(t)}</button>`).join('')}</div>`;
      const [A, B] = cfg.noms, max = 162;
      return `<div class="cotes">${[0, 1].map(i => cote(r, i, r.s[i], '')).join('')}</div>
      <p class="soft">${o.donnes ? 'Donne ' + Math.min(f.length + (r.fini ? 0 : 1), o.donnes) + ' sur ' + o.donnes : 'Donne ' + (f.length + 1)}${o.objectif ? ', partie en ' + o.objectif + ' points' : ''}${r.litige ? '. Litige : ' + r.litige + ' points remis en jeu' : ''}</p>` + (r.fini ? '' : `
      <div class="carte pile">
        <div><b>Qui a pris ?</b>${seg('e', d.e, [[0, A], [1, B]])}</div>
        ${coinche ? `<div><b>Contrat</b>${seg('c', d.c, [80, 90, 100, 110, 120, 130, 140, 150, 160].map(n => [n, n]).concat([[250, 'Capot']]))}</div><div><b>Contré ?</b>${seg('k', d.k, [[1, 'Non'], [2, 'Coinché'], [4, 'Surcoinché']])}</div>` : ''}
        <div><b>Capot (tous les plis) ?</b>${seg('capot', d.capot, [[-1, 'Non'], [0, A], [1, B]])}</div>
        ${d.capot < 0 ? `<label><span class="lab">Points des preneurs, sur ${max}</span><div class="pas" style="max-width:260px"><button type="button" data-q="pp" data-n="-1" aria-label="Moins">−</button><input id="mqp" type="number" inputmode="numeric" min="0" max="${max}" value="${d.p === null ? '' : d.p}"><button type="button" data-q="pp" data-n="1" aria-label="Plus">+</button></div><small class="soft" id="mqa">${d.p === null ? '' : 'La défense a ' + (max - d.p)}</small></label>` : ''}
        <div><b>Belote et rebelote ?</b>${seg('belote', d.belote, [[-1, 'Non'], [0, A], [1, B]])}</div>
        ${o.annonces ? `<div class="cotes">${[0, 1].map(i => `<label><span class="lab">Annonces ${esc(cfg.noms[i])}</span><input type="text" inputmode="numeric" data-an="${i}" value="${d.an[i] || ''}" placeholder="0"></label>`).join('')}</div>` : ''}
        <p class="err" id="mqe"></p><button class="b pri" data-q="donne">Ajouter la donne</button>
      </div>`) + histo(r.lignes.map((l, i) => `Donne ${i + 1} : ${l.x[0]} à ${l.x[1]}${l.etat === 'fait' ? '' : ', ' + { chute: 'contrat chuté', dedans: 'preneurs dedans', litige: 'litige' }[l.etat]}`));
    }
  };
  const histo = L => (L.length ? `<details class="hist"><summary>Voir le détail</summary><ol reversed class="soft">${L.slice().reverse().map(x => `<li>${x}</li>`).join('')}</ol></details>` : '');
  function dessiner() {
    const r = calc(), g = r.s[0] > r.s[1] ? 0 : 1, ap = r.fini && cfg.libre && cfg.apres(r);
    boite.innerHTML = `<div class="mq" style="--jeu:${cfg.couleur}">${r.fini ? `<div class="suite fin"><div><b>${r.s[0] === r.s[1] ? 'Égalité' : esc(gagne(cfg.noms[g]))}</b><span>${r.s[0]} à ${r.s[1]}${ap && ap[0] ? '. ' + esc(ap[0]) : ''}</span></div>${ap ? `<div class="rang">${ap[1] ? `<button class="b" data-q="suite" data-n="1">${ap[1]}</button>` : ''}<button class="b ${ap[1] ? 'moins' : ''}" data-q="suite" data-n="0">Nouvelle partie</button></div>` : '<button class="b" data-q="fini">Enregistrer le score</button>'}</div>` : ''}${vues[cfg.type](r)}
    <div class="rang"><button class="b" data-q="annuler" ${f.length ? '' : 'disabled'}>Annuler le dernier coup</button>${r.fini || (cfg.libre && !f.length) ? '' : cfg.libre ? '<button class="b" data-q="neuve">Nouvelle partie</button>' : '<button class="b" data-q="fini">Arrêter là et enregistrer</button>'}</div></div>`;
  }
  boite.oninput = e => {
    if (e.target.id === 'mqp') { const v = parseInt(e.target.value, 10); d.p = Number.isFinite(v) ? Math.max(0, Math.min(162, v)) : null; boite.querySelector('#mqa').textContent = d.p === null ? '' : 'La défense a ' + (162 - d.p); }
    if (e.target.dataset.an) d.an[+e.target.dataset.an] = Math.max(0, parseInt(e.target.value, 10) || 0);
  };
  boite.onclick = e => {
    const b = e.target.closest('[data-q]'); if (!b) return;
    const n = Number(b.dataset.n), q = b.dataset.q;
    const volee = p => {
      if (p > 180) { saisie = ''; dessiner(); return; }
      const r = calc(); saisie = '';
      if (r.r[r.tour] === p && o.sortie !== 'libre') {
        boite.querySelector('.pav').outerHTML = `<div class="carte pile" id="mqd"><b>La dernière fléchette était bien ${o.sortie === 'double' ? 'dans un double' : 'dans un double ou un triple'} ?</b><div class="rang"><button class="b pri" data-q="sortie" data-n="${p}">Oui, gagné</button><button class="b" data-q="brule" data-n="${p}">Non</button></div></div>`;
        return;
      }
      poser({ p });
    };
    if (q === 'mene') poser({ e: +b.dataset.e, p: n });
    else if (q === 'ch') { if ((saisie + n).length < 4) saisie = String(+(saisie + n)); dessiner(); }
    else if (q === 'ef') { saisie = saisie.slice(0, -1); dessiner(); }
    else if (q === 'volee') { if (saisie !== '') volee(+saisie); }
    else if (q === 'direct') volee(n);
    else if (q === 'sortie') poser({ p: n });
    else if (q === 'brule') poser({ p: n, brule: true });
    else if (q === 'mult') { mult = n; dessiner(); }
    else if (q === 'cri') { const m = n === 25 ? Math.min(2, mult) : mult; mult = 1; poser({ n, m }); }
    else if (q === 'rate') { mult = 1; poser({ n: 0, m: 1 }); }
    else if (q === 'passe') { mult = 1; poser({ passe: 1 }); }
    else if (q === 'set') { d[b.dataset.k] = n; dessiner(); }
    else if (q === 'pp') { d.p = Math.max(0, Math.min(162, (d.p === null ? 81 : d.p) + n)); dessiner(); }
    else if (q === 'donne') { if (d.e === null) { boite.querySelector('#mqe').textContent = 'Indiquez qui a pris.'; return; } if (d.capot < 0 && d.p === null) { boite.querySelector('#mqe').textContent = 'Indiquez les points des preneurs.'; boite.querySelector('#mqp').focus(); return; } const x = d; d = neuve(); poser({ ...x, p: x.p || 0 }); }
    else if (q === 'annuler') { f = f.slice(0, -1); saisie = ''; cfg.change(f); dessiner(); }
    else if (q === 'fini') { const r = calc(); cfg.fini(r.s[0], r.s[1]); }
    else if (q === 'suite') cfg.suite(!!n);
    else if (q === 'neuve') cfg.neuve();
  };
  dessiner();
}
racine.Marque = { ouvrir, esc, gagne };
})(this);
