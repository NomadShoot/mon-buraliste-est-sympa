/* Feuilles de marque tactiles : pétanque, fléchettes, belote et compteur simple. */
(function (racine) {
const M = racine.Moteur;
const esc = t => String(t === undefined || t === null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/* « Nous gagnons », « Paul gagne », « Ana & Léa gagnent » */
const gagne = n => (n === 'Nous' ? 'Nous gagnons' : n === 'Eux' ? 'Ils gagnent' : n + (/ & | et |^les /i.test(n) ? ' gagnent' : ' gagne'));
/* Les totaux restent sous le bandeau quand les grands chiffres sortent de l'écran. C'est une copie : la lecture vocale garde les grands. */
function fixer(boite, couleur, ecart) {
  let b = boite.barreFixe; if (!b || !b.isConnected) { b = boite.barreFixe = document.createElement('div'); b.className = 'fixe'; b.setAttribute('aria-hidden', 'true'); boite.after(b); const suivre = () => { if (!b.isConnected) { removeEventListener('scroll', suivre); removeEventListener('resize', suivre); return; } montrer(); }; addEventListener('scroll', suivre, { passive: true }); addEventListener('resize', suivre); }
  const montrer = () => { const c = boite.querySelector('.cotes'), h = document.querySelector('.barre').getBoundingClientRect().bottom; b.style.top = Math.max(0, h) + 'px'; b.classList.toggle('vu', !!c && c.getBoundingClientRect().bottom < h + 24); };
  const C = [...boite.querySelectorAll('.cote')]; b.style.setProperty('--jeu', couleur); b.classList.toggle('multi', C.length > 2); b.innerHTML = `<div style="grid-template-columns:repeat(${C.length},minmax(0,1fr))">` + C.map(c => `<span class="${c.classList.contains('tour') ? 'tour' : ''}"><i>${c.querySelector('.nom').innerHTML}</i><b>${c.querySelector('.gros').innerHTML}</b></span>`).join('') + '</div>' + (ecart ? `<small>Écart : ${ecart} point${ecart > 1 ? 's' : ''}</small>` : ''); montrer();
}
/* cfg : { type, o, cible, noms:[a,b], f, couleur, max (points possibles dans une mène), change(f), fini(sa,sb) }, et pour une partie libre : { libre, apres(r) : [phrase, bouton ou null], suite(meme), neuve() } */
function ouvrir(boite, cfg) {
  let f = cfg.f || [], mult = 1, d = neuve();
  const o = cfg.o || {}, coinche = o.mode === 'coinche';
  function neuve() { return { e: null, pa: null, c: 80, k: 1, belote: -1, capot: -1, an: [0, 0] }; }
  const ptsDe = i => (d.pa === null ? '' : i ? 162 - d.pa : d.pa); /* pa : points de la première équipe, sur 162 */
  const calc = () => M.F[cfg.type](f, o, cfg.cible);
  let etaitFini = null;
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
      const mn = manches(r), dr = r.dernier, L = r.cours, t = L.reduce((a, c) => a + c.pts, 0), dit = c => (!c.n ? 'raté' : c.n === 25 ? (c.m === 2 ? 'plein centre' : 'centre') : ['', 'double ', 'triple '][c.m - 1] + c.n);
      const detail = dr && dr.L && dr.L.length ? ' (' + dr.L.map(dit).join(', ') + ')' : '', qui = dr && esc(cfg.noms[dr.e]);
      const mot = !dr ? '' : dr.manche ? `${qui} gagne la manche${detail} !` : dr.brule ? `${qui} : tour annulé${detail}. ${r.r[dr.e] <= 180 && o.sortie !== 'libre' ? 'Il faut finir juste, sur un ' + (o.sortie === 'double' ? 'double.' : 'double ou un triple.') : 'Il faut finir juste à zéro.'}` : `${qui} vient de marquer ${dr.p}${detail}.`;
      return `<div class="cotes">${[0, 1].map(i => cote(r, i, r.r[i], mn(i) || 'moyenne ' + r.moy[i], !r.fini && r.tour === i)).join('')}</div>${mot ? `<p class="soft" aria-live="polite">${mot}</p>` : ''}` + (r.fini ? '' : `${r.ouvert[r.tour] ? '' : `<p><b>${esc(cfg.noms[r.tour])}</b> doit toucher un double pour commencer à marquer.</p>`}
      <div class="volee" aria-live="polite">${[0, 1, 2].map(i => `<div class="${i === L.length ? 'la' : ''}"><small>Flèche ${i + 1}</small><b>${L[i] ? dit(L[i]) : '&nbsp;'}</b></div>`).join('')}<div class="tot"><small>Total</small><b>${t}</b></div></div>
      <div class="seg trois">${[[1, 'Simple'], [2, 'Double'], [3, 'Triple']].map(([n, x]) => `<button data-q="mult" data-n="${n}" aria-pressed="${mult === n}">${x}</button>`).join('')}</div>
      <div class="cible">${Array.from({ length: 20 }, (_, k) => k + 1).map(n => `<button data-q="fl" data-n="${n}" aria-label="${dit({ n, m: mult })}">${n}${mult > 1 ? `<small>${n * mult}</small>` : ''}</button>`).join('')}</div>
      <div class="cible bas3"><button data-q="fl" data-n="25" data-m="1">Centre<small>25</small></button><button data-q="fl" data-n="25" data-m="2">Plein centre<small>50</small></button><button data-q="fl" data-n="0" data-m="1">Raté<small>0</small></button></div>`);
    },
    cricket(r) {
      const mn = manches(r), mk = n => ['', '╱', '╳', '⊗'][n || 0];
      return `<div class="cotes">${[0, 1].map(i => cote(r, i, r.p[i], mn(i), !r.fini && r.tour === i)).join('')}</div>` + (r.fini ? '' : `
      <p><b>${esc(cfg.noms[r.tour])}</b>, fléchette ${r.darts + 1} sur 3</p>
      <div class="seg trois">${[[1, 'Simple'], [2, 'Double'], [3, 'Triple']].map(([n, t]) => `<button data-q="mult" data-n="${n}" aria-pressed="${mult === n}">${t}</button>`).join('')}</div>
      <table class="cri"><tbody>${r.N.map(n => `<tr><td class="mk">${mk(r.t[0][n])}</td><td><button class="b num" style="width:100%" data-q="cri" data-n="${n}">${n === 25 ? 'Centre' : n}</button></td><td class="mk">${mk(r.t[1][n])}</td></tr>`).join('')}</tbody></table>
      <div class="rang"><button class="b" data-q="rate">Fléchette ratée</button><button class="b" data-q="passe">Fin du tour</button></div>`);
    },
    belote(r) {
      const seg = (k, val, L) => `<div class="seg" style="--n:${Math.min(5, L.length)}">${L.map(([v, t]) => `<button data-q="set" data-k="${k}" data-n="${v}" aria-pressed="${String(val) === String(v)}"><span>${esc(t)}</span></button>`).join('')}</div>`;
      const [A, B] = cfg.noms, max = 162;
      return `<div class="cotes">${[0, 1].map(i => cote(r, i, r.s[i], '')).join('')}</div>
      <div class="ligne-d"><p class="soft">${o.donnes ? 'Donne ' + Math.min(f.length + (r.fini ? 0 : 1), o.donnes) + ' sur ' + o.donnes : 'Donne ' + (f.length + 1)}${o.objectif ? ', partie en ' + o.objectif + ' points' : ''}${r.litige ? '. Litige : ' + r.litige + ' points remis en jeu' : ''}${r.s[0] !== r.s[1] ? '. Écart : ' + Math.abs(r.s[0] - r.s[1]) + ' point' + (Math.abs(r.s[0] - r.s[1]) > 1 ? 's' : '') : ''}</p><button class="b mini" data-a="cartes" data-x="${coinche ? 'coinche' : 'belote'}">Valeur des cartes</button></div>` + (r.fini ? '' : `
      <div class="carte pile">
        <div><b>Qui a pris ?</b>${seg('e', d.e, [[0, A], [1, B]])}</div>
        ${coinche ? `<div><b>Contrat</b>${seg('c', d.c, [80, 90, 100, 110, 120, 130, 140, 150, 160].map(n => [n, n]).concat([[250, 'Capot']]))}</div><div><b>Contré ?</b>${seg('k', d.k, [[1, 'Non'], [2, 'Coinché'], [4, 'Surcoinché']])}</div>` : ''}
        <div><b>Capot (tous les plis) ?</b>${seg('capot', d.capot, [[-1, 'Non'], [0, A], [1, B]])}</div>
        ${d.capot < 0 ? `<div role="group" aria-label="Points de la donne"><b>Points de la donne</b><div class="cotes">${[0, 1].map(i => `<label><span class="lab">${esc(cfg.noms[i])}</span><input type="text" inputmode="numeric" maxlength="3" autocomplete="off" data-pt="${i}" value="${ptsDe(i)}"></label>`).join('')}</div><small class="soft">Notez une seule équipe, celle que vous voulez : l’autre se remplit toute seule. Le total fait ${max}.</small></div>` : ''}
        <div><b>Belote et rebelote ?</b>${seg('belote', d.belote, [[-1, 'Non'], [0, A], [1, B]])}</div>
        ${o.annonces ? `<div class="cotes">${[0, 1].map(i => `<label><span class="lab">Annonces ${esc(cfg.noms[i])}</span><input type="text" inputmode="numeric" data-an="${i}" value="${d.an[i] || ''}" placeholder="0"></label>`).join('')}</div>` : ''}
        <p class="err" id="mqe"></p><button class="b pri" data-q="donne">Ajouter la donne</button>
      </div>`) + tableau(r);
    }
  };
  /* Belote : une ligne par donne, la dernière en haut, avec les points marqués et le total à ce moment */
  const tableau = r => {
    if (!r.lignes.length) return ''; const t = [0, 0], N = cfg.noms;
    const L = r.lignes.map((l, i) => {
      const x = f[i], e = +x.e ? 1 : 0, cap = x.capot === undefined ? -1 : +x.capot, bel = x.belote === undefined ? -1 : +x.belote, p = +x.p || 0, D = []; t[0] += l.x[0]; t[1] += l.x[1];
      if (coinche) D.push((+x.c >= 250 ? 'capot demandé' : 'contrat ' + (+x.c || 80)) + (+x.k === 4 ? ', surcoinché' : +x.k === 2 ? ', coinché' : ''));
      if (cap >= 0) D.push('capot pour ' + esc(N[cap])); else D.push(`cartes ${e ? 162 - p : p}&nbsp;à&nbsp;${e ? p : 162 - p}`);
      if (bel >= 0) D.push('belote pour ' + esc(N[bel])); if (o.annonces && x.an) [0, 1].forEach(k => { if (+x.an[k]) D.push('annonces ' + esc(N[k]) + ' ' + +x.an[k]); });
      if (l.etat !== 'fait') D.push(`<b>${{ chute: 'contrat chuté', dedans: 'dedans', litige: 'litige' }[l.etat]}</b>`);
      return `<tr><td>${i + 1}</td><td><b>${esc(N[e])}</b><small>${D.join(', ')}</small></td>${[0, 1].map(k => `<td><b>${l.x[k]}</b><small>${t[k]}</small></td>`).join('')}</tr>`;
    });
    return `<section class="carte pile dn"><h2>Donne par donne</h2><table><thead><tr><th scope="col"><abbr title="Donne">N°</abbr></th><th scope="col">Preneur</th>${N.map(n => `<th scope="col">${esc(n)}</th>`).join('')}</tr><tr class="tt"><th scope="row" colspan="2">Total</th><td>${r.s[0]}</td><td>${r.s[1]}</td></tr></thead><tbody>${L.reverse().join('')}</tbody></table><p class="soft petit">La dernière donne est en haut. En gras, les points de la donne. En dessous, le total à ce moment.</p></section>`;
  };
  const histo = L => (L.length ? `<details class="hist"><summary>Voir le détail</summary><ol reversed class="soft">${L.slice().reverse().map(x => `<li>${x}</li>`).join('')}</ol></details>` : '');
  function dessiner() {
    const r = calc(), g = r.s[0] > r.s[1] ? 0 : 1, ap = r.fini && cfg.libre && cfg.apres(r);
    if (r.fini && etaitFini === false && r.s[0] !== r.s[1]) confettis(); etaitFini = !!r.fini;
    boite.innerHTML = `<div class="mq" style="--jeu:${cfg.couleur}">${r.fini ? `<div class="suite fin"><div><b>${r.s[0] === r.s[1] ? 'Égalité' : esc(gagne(cfg.noms[g]))}</b><span>${r.s[0]} à ${r.s[1]}${ap && ap[0] ? '. ' + esc(ap[0]) : ''}</span></div>${ap ? `<div class="rang">${ap[1] ? `<button class="b" data-q="suite" data-n="1">${ap[1]}</button>` : ''}<button class="b ${ap[1] ? 'moins' : ''}" data-q="suite" data-n="0">Nouvelle partie</button></div>` : '<button class="b" data-q="fini">Enregistrer le score</button>'}</div>` : ''}${vues[cfg.type](r)}
    <div class="rang"><button class="b" data-q="annuler" ${f.length ? '' : 'disabled'}>Annuler le dernier coup</button>${r.fini || (cfg.libre && !f.length) ? '' : cfg.libre ? '<button class="b" data-q="neuve">Nouvelle partie</button>' : '<button class="b" data-q="fini">Arrêter là et enregistrer</button>'}</div></div>`;
    fixer(boite, cfg.couleur, cfg.type === 'belote' ? Math.abs(r.s[0] - r.s[1]) : 0);
  }
  boite.oninput = e => {
    if (e.target.dataset.pt) { const i = +e.target.dataset.pt, v = parseInt(e.target.value.replace(/\D/g, ''), 10), n = Number.isFinite(v) ? Math.min(162, v) : null; d.pa = n === null ? null : i ? 162 - n : n; if (e.target.value !== String(n === null ? '' : n)) e.target.value = n === null ? '' : n; boite.querySelector(`[data-pt="${1 - i}"]`).value = ptsDe(1 - i); }
    if (e.target.dataset.an) d.an[+e.target.dataset.an] = Math.max(0, parseInt(e.target.value, 10) || 0);
  };
  boite.onclick = e => {
    const b = e.target.closest('[data-q]'); if (!b) return;
    const n = Number(b.dataset.n), q = b.dataset.q;
    if (q === 'mene') poser({ e: +b.dataset.e, p: n });
    else if (q === 'fl') { const m = b.dataset.m ? +b.dataset.m : mult; mult = 1; poser({ n, m }); }
    else if (q === 'mult') { mult = n; dessiner(); }
    else if (q === 'cri') { const m = n === 25 ? Math.min(2, mult) : mult; mult = 1; poser({ n, m }); }
    else if (q === 'rate') { mult = 1; poser({ n: 0, m: 1 }); }
    else if (q === 'passe') { mult = 1; poser({ passe: 1 }); }
    else if (q === 'set') { d[b.dataset.k] = n; dessiner(); }
    else if (q === 'donne') { if (d.e === null) { boite.querySelector('#mqe').textContent = 'Indiquez qui a pris.'; return; } if (d.capot < 0 && d.pa === null) { boite.querySelector('#mqe').textContent = 'Indiquez les points d’une des deux équipes.'; boite.querySelector('[data-pt]').focus(); return; } const { pa, ...x } = d; d = neuve(); poser({ ...x, p: x.capot < 0 ? (x.e ? 162 - pa : pa) : 0 }); }
    else if (q === 'annuler') { f = f.slice(0, -1); mult = 1; cfg.change(f); dessiner(); }
    else if (q === 'fini') { const r = calc(); cfg.fini(r.s[0], r.s[1]); }
    else if (q === 'suite') cfg.suite(!!n);
    else if (q === 'neuve') cfg.neuve();
  };
  /* Changer les noms sans perdre la donne ou le tour en train d'être saisi */
  boite.renommer = N => { if (N.join('\n') !== cfg.noms.join('\n')) { cfg.noms = N; dessiner(); } };
  dessiner();
}
/* Tarot : chacun pour soi, de 3 à 5 joueurs. cfg : { n, noms, f, couleur, change(f), neuve() } */
/* Des confettis quand une partie est gagnée. Rien si le téléphone demande moins d'animations. */
function confettis() {
  if (typeof document === 'undefined' || document.getElementById('confettis') || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
  const c = document.createElement('canvas'), x = c.getContext('2d'); if (!x) return;
  const k = Math.min(window.devicePixelRatio || 1, 2), W = innerWidth, H = innerHeight, T = ['#c91a1a', '#f0c465', '#fde9ac', '#7a0104', '#2f8f60', '#ffffff', '#e8791a'];
  c.id = 'confettis'; c.setAttribute('aria-hidden', 'true'); c.width = W * k; c.height = H * k; c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9999';
  document.body.appendChild(c); x.scale(k, k);
  const P = Array.from({ length: Math.min(170, Math.round(W / 3) + 50) }, (_, i) => { const g = i % 2, a = (g ? Math.PI * .62 : Math.PI * .38) + (Math.random() - .5) * .9, v = 9 + Math.random() * 11 * Math.min(1.5, H / 700);
    return { x: g ? W + 8 : -8, y: H * .62, vx: Math.cos(a) * v * (W < 500 ? .55 : 1), vy: -Math.sin(a) * v, w: 6 + Math.random() * 6, h: 4 + Math.random() * 5, r: Math.random() * 6, vr: (Math.random() - .5) * .5, c: T[i % T.length], o: Math.random() * 6 }; });
  const t0 = performance.now(), D = 3200; let av = t0;
  (function pas(t) {
    const d = Math.min(2.5, (t - av) / 16.7); av = t; const e = t - t0; x.clearRect(0, 0, W, H);
    for (const p of P) { p.vy += .32 * d; p.vx *= Math.pow(.985, d); p.x += p.vx * d + Math.sin(e / 260 + p.o) * .8; p.y += p.vy * d; p.r += p.vr * d;
      x.save(); x.globalAlpha = Math.max(0, Math.min(1, (D - e) / 700)); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c; x.fillRect(-p.w / 2, -p.h / 2 * Math.cos(e / 140 + p.o), p.w, p.h * Math.cos(e / 140 + p.o)); x.restore(); }
    if (e < D) requestAnimationFrame(pas); else c.remove();
  })(t0);
}
function tarot(boite, cfg) {
  let f = cfg.f || [], d = neuve(), chelem = false;
  const n = cfg.n, o = { joueurs: n }, calc = L => M.F.tarot(L, o);
  function neuve() { return { e: null, a: null, c: null, b: null, pa: null, pb: -1, pg: 0, ch: '' }; }
  const nom = i => cfg.noms[i] || 'Joueur ' + (i + 1), sg = x => (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x), tot = x => (x < 0 ? '−' : '') + Math.abs(x);
  const CT = { 1: 'Prise', 2: 'Garde', 4: 'Garde sans', 6: 'Garde contre' }, PG = { 3: [13, 15, 18], 4: [10, 13, 15], 5: [8, 10, 13] }[n];
  const seg = (k, val, L, cols) => `<div class="seg" style="--n:${cols || L.length}">${L.map(([v, t]) => `<button data-q="set" data-k="${k}" data-n="${v}" aria-pressed="${String(val) === String(v)}"><span>${t}</span></button>`).join('')}</div>`;
  const ptsDe = i => (d.pa === null ? '' : i ? 91 - d.pa : d.pa);
  const manque = () => (d.e === null ? 'Indiquez qui a pris.' : n === 5 && d.a === null ? 'Indiquez avec qui joue le preneur, ou « Seul ».' : d.c === null ? 'Indiquez le contrat.' : d.b === null ? 'Indiquez le nombre de bouts.' : d.pa === null ? 'Indiquez les points d’un des deux camps.' : '');
  const donne = () => ({ e: d.e, ...(n === 5 ? { a: d.a } : {}), c: d.c, b: d.b, p: d.pa, ...(d.pb >= 0 ? { pb: d.pb } : {}), ...(d.pg ? { pg: d.pg } : {}), ...(d.ch ? { ch: d.ch } : {}) });
  const issue = l => (l.fait ? (l.ecart ? 'réussie de ' + l.ecart : 'réussie juste') : 'chutée de ' + -l.ecart);
  /* Avant d'ajouter la donne, on montre ce qu'elle va donner */
  const apercu = () => { if (manque()) return ''; const l = calc([donne()]).lignes[0]; return `<b>${CT[l.c]} ${issue(l)}.</b> ${esc(nom(l.e))} ${sg(l.x[l.e])}${l.a >= 0 ? ', ' + esc(nom(l.a)) + ' ' + sg(l.x[l.a]) : ''}, ${l.a >= 0 || n > 2 ? 'les autres' : 'l’autre'} ${sg(-l.v)} chacun.`; };
  const tableau = r => {
    if (!f.length) return ''; const t = Array(n).fill(0);
    const L = r.lignes.map((l, i) => {
      const D = [CT[l.c].toLowerCase() + (n === 5 ? (l.a >= 0 ? ' avec ' + esc(nom(l.a)) : ', seul') : ''), l.b + (l.b > 1 ? ' bouts' : ' bout'), l.p + (l.p > 1 ? ' points' : ' point')];
      if (l.pb >= 0) D.push('petit au bout pour ' + (l.pb ? 'la défense' : 'l’attaque')); if (l.pg) D.push('poignée ' + { 20: 'simple', 30: 'double', 40: 'triple' }[l.pg]); if (l.ch) D.push({ fait: 'chelem', annonce: 'chelem annoncé', chute: 'chelem annoncé et raté' }[l.ch]);
      l.x.forEach((y, k) => { t[k] += y; });
      return `<tr class="lg"><td colspan="${n}"><b>${i + 1}. ${esc(nom(l.e))}</b> <small>${D.join(', ')} : <b>${issue(l)}</b></small></td></tr><tr class="pt">${l.x.map((y, k) => `<td class="${y > 0 ? 'pos' : 'neg'}"><b>${sg(y)}</b><small>${tot(t[k])}</small></td>`).join('')}</tr>`;
    });
    return `<section class="carte pile dt"><h2>Donne par donne</h2><table><thead><tr>${cfg.noms.map((_, i) => `<th scope="col">${esc(nom(i))}</th>`).join('')}</tr><tr class="tt">${r.s.map(x => `<td>${tot(x)}</td>`).join('')}</tr></thead><tbody>${L.reverse().join('')}</tbody></table><p class="soft petit">La dernière donne est en haut. En gras, les points de la donne. En dessous, le total à ce moment.</p></section>`;
  };
  function dessiner() {
    const r = calc(f), max = Math.max(...r.s), J = cfg.noms.map((_, i) => [i, esc(nom(i))]), il = d.b === null ? 0 : [56, 51, 41, 36][d.b];
    boite.innerHTML = `<div class="mq tq" style="--jeu:${cfg.couleur}">
      <div class="cotes" style="--n:${n}">${r.s.map((x, i) => `<div class="cote${f.length && x === max ? ' tete' : ''}"><div class="nom">${esc(nom(i))}</div><div class="gros">${tot(x)}</div></div>`).join('')}</div>
      <div class="ligne-d"><p class="soft">Donne ${f.length + 1}</p><button class="b mini" data-a="cartes" data-x="tarot">Valeur des cartes</button></div>
      <div class="carte pile">
        <div><b>Qui a pris ?</b>${seg('e', d.e, J, n === 4 ? 2 : 3)}</div>
        ${n === 5 && d.e !== null ? `<div><b>Avec qui ? Le roi appelé</b>${seg('a', d.a, J.filter(([i]) => i !== d.e).concat([[-1, 'Seul']]), 3)}</div>` : ''}
        <div><b>Contrat</b>${seg('c', d.c, [1, 2, 4, 6].map(c => [c, CT[c]]), 4)}</div>
        <div><b>Bouts ${n === 5 ? 'de l’attaque' : 'du preneur'}</b>${seg('b', d.b, [0, 1, 2, 3].map(b => [b, b]), 4)}<small class="soft" id="tqb">${il ? 'Il faut ' + il + ' points.' : 'Le 21, le petit et l’excuse.'}</small></div>
        <div role="group" aria-label="Points de la donne"><b>Points de la donne</b><div class="cotes">${['L’attaque', 'La défense'].map((t, i) => `<label><span class="lab">${t}</span><input type="text" inputmode="numeric" maxlength="2" autocomplete="off" data-pt="${i}" value="${ptsDe(i)}"></label>`).join('')}</div><small class="soft">Notez un seul camp : l’autre se remplit tout seul. Le total fait 91.${n === 4 ? '' : ' Un demi-point s’arrondit pour le camp qui gagne.'}</small></div>
        <div><b>Petit au bout ?</b>${seg('pb', d.pb, [[-1, 'Non'], [0, 'L’attaque'], [1, 'La défense']])}</div>
        <div><b>Poignée ?</b>${seg('pg', d.pg, [[0, 'Non'], [20, 'Simple'], [30, 'Double'], [40, 'Triple']], 4)}<small class="soft">${PG[0]}, ${PG[1]} ou ${PG[2]} atouts montrés avant de jouer.</small></div>
        ${chelem || d.ch ? `<div><b>Chelem ?</b>${seg('ch', d.ch, [['', 'Non'], ['fait', 'Réussi'], ['annonce', 'Annoncé, réussi'], ['chute', 'Annoncé, raté']], 2)}<small class="soft">Tous les plis pour le preneur. Réussi sans l’annoncer : 200. Annoncé et réussi : 400. Annoncé et raté : 200 de moins.</small></div>` : '<div><button class="lot" data-q="chelem">Un chelem ? C’est par ici</button></div>'}
        <p class="apercu" id="tqa" aria-live="polite">${apercu()}</p><p class="err" id="mqe"></p><button class="b pri" data-q="donne">Ajouter la donne</button>
      </div>${tableau(r)}
      <div class="rang"><button class="b" data-q="annuler" ${f.length ? '' : 'disabled'}>Annuler la dernière donne</button>${f.length ? '<button class="b" data-q="neuve">Nouvelle partie</button>' : ''}</div></div>`;
    fixer(boite, cfg.couleur);
  }
  boite.oninput = e => {
    const t = e.target; if (!t.dataset.pt) return;
    const i = +t.dataset.pt, v = parseInt(t.value.replace(/\D/g, ''), 10), p = Number.isFinite(v) ? Math.min(91, v) : null; d.pa = p === null ? null : i ? 91 - p : p;
    if (t.value !== String(p === null ? '' : p)) t.value = p === null ? '' : p; boite.querySelector(`[data-pt="${1 - i}"]`).value = ptsDe(1 - i); boite.querySelector('#tqa').innerHTML = apercu();
  };
  boite.onclick = e => {
    const b = e.target.closest('[data-q]'); if (!b) return; const q = b.dataset.q;
    if (q === 'set') { const k = b.dataset.k; d[k] = k === 'ch' ? b.dataset.n : Number(b.dataset.n); if (k === 'e' && d.a === d.e) d.a = null; dessiner(); }
    else if (q === 'chelem') { chelem = true; dessiner(); }
    else if (q === 'donne') { const m = manque(); if (m) { boite.querySelector('#mqe').textContent = m; if (d.e !== null && d.c !== null && d.b !== null && d.pa === null) boite.querySelector('[data-pt]').focus(); return; } f = [...f, donne()]; d = neuve(); chelem = false; cfg.change(f); dessiner(); boite.querySelector('.cotes').scrollIntoView({ block: 'nearest' }); }
    else if (q === 'annuler') { f = f.slice(0, -1); cfg.change(f); dessiner(); }
    else if (q === 'neuve') cfg.neuve();
  };
  boite.renommer = N => { if (N.join('\n') !== cfg.noms.join('\n')) { cfg.noms = N; dessiner(); } };
  dessiner();
}
racine.Marque = { ouvrir, tarot, esc, gagne, confettis };
})(this);
