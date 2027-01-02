/* La table de tarot : à 3, 4 ou 5, contre l'ordinateur ou à plusieurs. Même maison que la belote : même espace joueur, mêmes amis, même serveur.
   Les règles et les joueurs ordinateur sont dans tarot-moteur.js. Contre l'ordinateur, rien n'est envoyé en ligne. */
(() => {
'use strict';
const T = window.Tarot, $ = s => document.querySelector(s);
/* La partie de tarot a sa propre mémoire ; l'identité du joueur (pseudo, image, amis) est celle de la belote, gardée avec elle. */
const CLE = 'monjaux-tarot', CLEJ = 'monjaux-belote', COMMUN = ['id', 'nom', 'img', 'ami', 'amiCode', 'nomAuto', 'nomLe'], COURRIEL = 'contact@monburalisteestsympa.fr';
const PRENOMS = ['Marcel', 'Ginette', 'Lucien', 'Le Pélican', 'Simone', 'Raymond', 'Josiane', 'Gérard', 'Monique', 'Dédé', 'Paulette', 'Jeannot', 'Colette', 'Roger', 'Mireille', 'Fernand', 'Nicole', 'Gaston', 'Yvette', 'Bébert', 'Odette', 'Mimile', 'Huguette', 'Jojo', 'Lulu', 'Nénette', 'Riton', 'Mado', 'Tonton Pierrot', 'La Josette'];
const SOLO = ['Vous', 'Marcel', 'Le Pélican', 'Ginette', 'Lucien'], PLACES = { 3: ['s', 'ne', 'no'], 4: ['s', 'e', 'n', 'o'], 5: ['s', 'e', 'ne', 'no', 'o'] };
/* À plusieurs, les noms viennent du serveur : ORDI marque les places de l'ordinateur, LOIN un joueur dont la connexion est coupée. */
let NOMS = SOLO.slice(), ORDI = [0, 0, 0, 0, 0], LOIN = [0, 0, 0, 0, 0];
const nom = j => esc(NOMS[j]);
/* Images des joueurs : dix animaux dessinés pour le jeu (dossier avatars). Chacun choisit la sienne dans son espace joueur ; les robots en reçoivent une d'après leur prénom. */
const ANIMAUX = ['Le pélican', 'Le renard', 'Le coq', 'Le sanglier', 'Le hibou', 'La grenouille', 'Le blaireau', 'Le lapin', 'Le chat', 'Le canard'];
const imgOk = n => (n >= 0 && n < ANIMAUX.length ? n | 0 : 0);
const imgNom = n => { let h = 0; for (const c of String(n)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % ANIMAUX.length; };
const imgDe = j => { const x = L && L.d && L.d.noms && L.d.noms[j]; return j === 0 && !(L && L.d && !L.d.assis) ? imgOk(etat.img) : x && x.img >= 0 ? imgOk(x.img) : imgNom(NOMS[j]); };
/* À une même table, deux joueurs n'ont jamais la même image : celle d'un robot glisse vers la suivante libre. */
const imgsTable = () => { const pris = [], R = []; for (let j = 0; j < nJ(); j++) { let n = imgDe(j); const x = L && L.d && L.d.noms && L.d.noms[j]; if (!(x && x.img >= 0) && j) while (pris.includes(n)) n = (n + 1) % ANIMAUX.length; pris.push(n); R.push(n); } return R; };
const AV = (n, c) => `<span class="av${c || ''}" style="background-image:url(avatars/${n}.webp)"></span>`;
const choixImg = () => `<div><h3>Mon image</h3><div class="choixAv">${ANIMAUX.map((a, i) => `<button type="button" data-o="monImg" data-x="${i}" aria-label="${a}" aria-pressed="${imgOk(etat.img) === i}">${AV(i)}</button>`).join('')}</div><p class="soft petit">Elle s’affiche avec votre pseudo à la table.</p></div>`;
const centre = $('#centre'), zMain = $('#main'), zAct = $('#actions'), voile = $('#voile'), dlg = $('#dlg');
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const maj = t => t[0].toUpperCase() + t.slice(1), nb = n => String(n).replace(/\B(?=(\d{3})+$)/g, '\u202f');
const rouge = k => k === 'C' || k === 'K';
const sym = k => `<svg class="k ${rouge(k) ? 'rg' : 'nr'}" viewBox="0 0 24 24" aria-hidden="true"><use href="#k${k}"/></svg>`;
const sg = n => (n > 0 ? '+' : n < 0 ? '−' : '') + nb(Math.abs(n)); /* un score avec son signe */
/* ---------- les cartes : atouts et figures du « tarot nouveau » de 1898, domaine public (dossier cartes-tarot) ; points et chiffres dessinés ici ---------- */
const LETTRES_T = { 11: 'V', 12: 'C', 13: 'D', 14: 'R' };
const G = [0, 1], H4 = [0, 1 / 3, 2 / 3, 1], H3 = [0, 0.5, 1], g2 = H => G.flatMap(x => H.map(y => [x, y]));
const SEMIS = { 1: [[0.5, 0.5]], 2: [[0.5, 0], [0.5, 1]], 3: [[0.5, 0], [0.5, 0.5], [0.5, 1]], 4: g2([0, 1]), 5: [...g2([0, 1]), [0.5, 0.5]], 6: g2(H3), 7: [...g2(H3), [0.5, 0.25]], 8: [...g2(H3), [0.5, 0.25], [0.5, 0.75]], 9: [...g2(H4), [0.5, 0.5]], 10: [...g2(H4), [0.5, 1 / 6], [0.5, 5 / 6]] };
const rang = c => { const r = T.rang(c); return c === 'EX' ? '★' : T.atout(c) ? String(r) : LETTRES_T[r] || String(r); };
const estAt = c => T.atout(c) || c === 'EX';
function carte(c, cl, tag) {
  tag = tag || 'div'; const at = estAt(c), fig = !at && T.rang(c) > 10, r = rang(c), k = at ? '' : `<use href="#k${c[0]}"/></svg>`;
  const ind = `<b${r.length > 1 ? ' class="dix"' : ''}>${r}</b>${at ? '' : `<svg class="k" viewBox="0 0 24 24" aria-hidden="true">${k}`}`;
  const milieu = at || fig ? `<img class="f" src="cartes-tarot/${c}.webp" alt="" draggable="false">`
    : `<span class="p">${SEMIS[T.rang(c)].map(([x, y]) => `<svg class="k${y > 0.5 ? ' inv' : ''}" style="left:${x * 100}%;top:${(y * 100).toFixed(1)}%" viewBox="0 0 24 24" aria-hidden="true">${k}`).join('')}</span>`;
  return `<${tag} ${tag === 'button' ? 'type="button"' : 'role="img"'} class="c ${at ? 'at' + (c === 'EX' ? ' ex' : '') + (T.bout(c) ? ' bout' : '') : (rouge(c[0]) ? 'r' : 'n') + (fig ? ' fig' : '') + (T.rang(c) === 1 ? ' as' : '')} ${cl || ''}" data-c="${c}" aria-label="${T.nomCarte(c)}">${milieu}<span class="i">${ind}</span>${at ? `<span class="i dr">${ind}</span>` : ''}<span class="i bas">${ind}</span></${tag}>`;
}
const motCarte = c => T.nomCarte(c).replace(/^./, x => x.toLowerCase());
const leRoi = c => ({ 14: 'le roi', 13: 'la dame', 12: 'le cavalier', 11: 'le valet' }[T.rang(c)] + ' de ' + T.NOMS[c[0]]);

/* ---------- ce qui est gardé sur l'appareil ---------- */
const lireCle = k => { try { const d = JSON.parse(localStorage.getItem(k)); return d && typeof d === 'object' && d.v === 1 ? d : null; } catch (x) { return null; } };
const STATS0 = () => ({ d: 0, pr: 0, ok: 0, ga: 0, pb: 0, po: 0, ch: 0, best: 0, vu: '' });
function charger() {
  const d = lireCle(CLE) || { v: 1 }, b = lireCle(CLEJ) || {}, r = b.regl || {};
  d.regl = Object.assign({ vite: !!r.vite, fort: false, aide: true, son: r.son !== false, tapis: r.tapis || 'vert', dos: r.dos || 'rouge', n: 4, tours: 1 }, d.regl); d.stats = Object.assign(STATS0(), d.stats); d.hist = Array.isArray(d.hist) ? d.hist.slice(0, 40) : [];
  if (d.e && !(d.e.v === 1 && d.e.jeu === 'tarot' && Array.isArray(d.e.scores) && typeof d.e.phase === 'string')) d.e = null;
  for (const k of COMMUN) d[k] = b[k];
  /* Un nouveau joueur reçoit un pseudo tiré au hasard, sur son appareil seulement, le même à la belote. */
  if (!d.nom && !d.ami) { const M = ['Pelican', 'Renard', 'Hibou', 'Blaireau', 'Lapin', 'Canard', 'Sanglier', 'Coq', 'Grenouille', 'Chat', 'Atout', 'Valet', 'Capot', 'Belote', 'Rebelote', 'Trefle', 'Carreau', 'Pique', 'Coeur', 'Tierce', 'Manille', 'Zinc', 'Comptoir', 'Brienon', 'Armancon', 'Croissant', 'Baguette', 'Cornichon', 'Chouquette', 'Cacahuete']; d.nom = M[Math.floor(Math.random() * M.length)] + (100 + Math.floor(Math.random() * 900)); d.nomAuto = 1; try { localStorage.setItem(CLEJ, JSON.stringify(Object.assign({ v: 1 }, b, { nom: d.nom, nomAuto: 1 }))); } catch (x) {} }
  return d;
}
let etat = charger(), connu = {}; const retenir = () => { for (const k of COMMUN) connu[k] = etat[k]; }; retenir();
/* L : la table en ligne où l'on est assis, sinon null. cur() : la partie affichée, en ligne ou contre l'ordinateur. */
let L = null;
const cur = () => (L ? L.e : etat.e), nJ = () => { const e = cur(); return e ? e.n : L && L.d ? L.d.n : etat.regl.n; }, pos = j => PLACES[nJ()][j];
function sauver() {
  try { const d = Object.assign({}, etat); for (const k of COMMUN) delete d[k]; localStorage.setItem(CLE, JSON.stringify(d)); } catch (x) {}
  /* L'identité commune : on n'écrit que ce qui a changé ici, sur la version la plus fraîche, et jamais par-dessus un appareil déjà connu. */
  if (COMMUN.some(k => etat[k] !== connu[k])) try { const b = lireCle(CLEJ) || { v: 1 }; if (b.id) etat.id = b.id; for (const k of COMMUN) if (etat[k] !== connu[k]) b[k] = etat[k]; localStorage.setItem(CLEJ, JSON.stringify(b)); retenir(); } catch (x) {}
}
addEventListener('pageshow', ev => { if (ev.persisted) { const b = lireCle(CLEJ); if (b) { for (const k of COMMUN) etat[k] = b[k]; retenir(); } } });
const rng = Math.random;
/* Compteur anonyme des parties commencées, lu par visite.js */
const compteJeu = avec => (window.aCompter = window.aCompter || []).push(['tarot-' + avec, 'partie']);
const ia = () => (etat.regl.fort ? { mondes: 60, ms: 220 } : { mondes: 4, ms: 60 });

/* ---------- petits outils d'écran ---------- */
let tToast = 0;
/* Une fenêtre ouverte (dialog) passe au-dessus de toute la page : le message doit être posé dedans, sinon il reste caché derrière elle. */
function toast(t, ms) { const z = $('#toast'), ou = dlg.open ? dlg : document.body; if (z.parentNode !== ou) ou.appendChild(z); z.textContent = t; z.classList.add('on'); clearTimeout(tToast); tToast = setTimeout(() => z.classList.remove('on'), ms || 2600); }
const pause = ms => new Promise(r => setTimeout(r, etat.regl.vite ? ms * 0.5 : ms));
const tBulle = {};
function dire(j, t, ms) { const b = $('#s' + j + ' .bulle'); if (!b) return; b.textContent = t; b.classList.add('on'); clearTimeout(tBulle[j]); tBulle[j] = setTimeout(() => b.classList.remove('on'), ms || 1500); }
function confettis() {
  if (document.getElementById('confettis') || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = document.createElement('canvas'), x = c.getContext('2d'); if (!x) return;
  const k = Math.min(devicePixelRatio || 1, 2), W = innerWidth, H = innerHeight, T = ['#c91a1a', '#f0c465', '#fde9ac', '#7a0104', '#2f8f60', '#ffffff', '#e8791a'];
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

/* ---------- bruitages : fabriqués sur place, aucun fichier ; « Bruitages » dans le menu les coupe ---------- */
let ac = null;
const son = (() => {
  const ctx = () => { if (!etat.regl.son) return null; try { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; ac = ac || new A(); if (ac.state !== 'running') ac.resume().catch(() => {}); /* 'suspended' avant le premier appui ; sur iPhone, 'interrupted' après un appel, une mise en veille ou un passage par une autre appli */ return ac.state === 'running' ? ac : null; } catch (x) { return null; } };
  let tampon = null;
  const bruit = (a, t, dur, f0, f1, vol, q) => {
    if (!tampon) { tampon = a.createBuffer(1, a.sampleRate, a.sampleRate); const d = tampon.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = tampon; f.type = 'bandpass'; f.Q.value = q || 0.8;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.012, dur / 4)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(a.destination); s.start(t, Math.random() * 0.5, dur + 0.05);
  };
  const note = (a, t, dur, f, vol, forme) => {
    const o = a.createOscillator(), g = a.createGain(); o.type = forme || 'sine'; o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.03);
  };
  const jouer = f => (...x) => { const a = ctx(); if (a) try { f(a, a.currentTime + 0.01, ...x); } catch (e) {} };
  return {
    reveil: () => { ctx(); },
    carte: jouer((a, t) => { bruit(a, t, 0.07, 2600, 900, 0.5, 0.7); note(a, t, 0.09, 150, 0.32); note(a, t, 0.05, 95, 0.2); }),
    pli: jouer((a, t) => { bruit(a, t, 0.28, 700, 2800, 0.22, 0.9); bruit(a, t + 0.2, 0.09, 1800, 900, 0.25, 0.8); }),
    donne: jouer((a, t) => { for (let i = 0; i < 5; i++) bruit(a, t + i * 0.085, 0.06, 3000, 1300, 0.26, 0.8); }),
    annonce: jouer((a, t) => { note(a, t, 0.16, 660, 0.14, 'triangle'); note(a, t + 0.13, 0.26, 880, 0.14, 'triangle'); }),
    tour: jouer((a, t) => { note(a, t, 0.12, 587, 0.1, 'triangle'); }),
    gagne: jouer((a, t) => { [523, 659, 784, 1047].forEach((f, i) => note(a, t + i * 0.13, i === 3 ? 0.5 : 0.2, f, 0.15, 'triangle')); }),
    perdu: jouer((a, t) => { [392, 330, 262].forEach((f, i) => note(a, t + i * 0.2, i === 2 ? 0.5 : 0.26, f, 0.12, 'triangle')); })
  };
})();
['pointerdown', 'touchend', 'click', 'keydown'].forEach(x => document.addEventListener(x, son.reveil, { passive: true }));
document.addEventListener('visibilitychange', () => { if (!document.hidden) son.reveil(); }); /* l'iPhone ne réveille le son que sur un vrai appui : un spectateur ne joue aucune carte */

/* ---------- dessiner la table ---------- */
const NOM_C = { 0: 'Passe', 1: 'Petite', 2: 'Garde', 4: 'Garde sans', 6: 'Garde contre' }, UNE_C = { 1: 'une petite', 2: 'une garde', 4: 'une garde sans', 6: 'une garde contre' };
const POI = ['Poignée', 'Double poignée', 'Triple poignée'];
const vousJoue = () => NOMS[0] === 'Vous';
let jeton = 0, attente = null, neuve = false, ec = [], chelem = false; /* ec : les cartes choisies pour l'écart */
const court = (j, n) => { const a = j === 0 && vousJoue() ? 'Vous' : NOMS[j].replace(/^(Le |La |Tonton )/, ''); return esc(a.length > n ? a.slice(0, n - 1) + '.' : a); };
function dScore() {
  const e = cur(), z = $('#score'), n = nJ(), S = e ? e.scores : Array(n).fill(0), vu = dScore.vu && dScore.vu.length === n ? dScore.vu : S; dScore.vu = S.slice(); z.style.setProperty('--nj', n); z.classList.toggle('cinq', n > 3);
  const h = S.map((s, j) => `<span class="j${e && e.phase !== 'attente' && e.preneur === j && ['jeu', 'ecart', 'appel'].includes(e.phase) ? ' pr' : ''}"><u>${court(j, n > 4 ? 6 : n > 3 ? 7 : 9)}</u><b class="${s !== vu[j] ? 'bouge' : ''}${s < 0 ? ' neg' : ''}">${s < 0 ? '−' : ''}${nb(Math.abs(s))}</b></span>`).join('') + `<small>${e ? 'Donne ' + Math.min(e.nd, e.donnes.length + (['finDonne', 'finPartie'].includes(e.phase) ? 0 : 1)) + ' sur ' + e.nd : 'Tarot à ' + n}</small>`;
  if (z.dataset.h !== h) { z.dataset.h = h; z.innerHTML = h; }
}
function dSieges() {
  const e = cur(), n = nJ(), IM = imgsTable(), paroles = {}; $('#tapis').dataset.n = n;
  if (e && e.phase === 'encheres') e.paroles.forEach(x => { paroles[x.j] = NOM_C[x.c]; });
  const actif = e ? (e.phase === 'encheres' ? e.parle : e.phase === 'appel' || e.phase === 'ecart' ? e.preneur : e.phase === 'jeu' ? e.aQui : -1) : -1, joue = e && ['encheres', 'appel', 'ecart', 'jeu'].includes(e.phase), pris = e && ['appel', 'ecart', 'jeu'].includes(e.phase);
  for (let j = 0; j < 5; j++) {
    const z = $('#s' + j), b = z.querySelector('.bulle'); z.hidden = j >= n; if (j >= n) continue; const cl = 'siege ' + pos(j) + (actif === j ? ' tour' : '') + (LOIN[j] ? ' loin' : ''); if (z.className !== cl) z.className = cl;
    const role = pris && e.preneur === j ? NOM_C[e.contrat] : pris && e.assoc === j && e.appel && (e.su || (j === 0 && vousJoue())) ? 'Avec' : '', po = pris && e.poi.some(x => x.j === j) ? 'Poignée' : '';
    const mic = L && L.d && L.d.voix && L.d.moi >= 0 && j ? L.d.voix[(j + L.d.moi) % n] : 0;
    const html = AV(IM[j]) + `<span class="nom">${joue && e.donneur === j ? '<em title="Donneur" aria-label="Donneur">D</em>' : ''}<b>${j === 0 && vousJoue() && etat.nom ? esc(etat.nom) : nom(j)}</b>${mic ? MIC(mic === 2) : ''}</span>`
      + (role || po ? `<span class="roles">${role ? `<span class="role${role === 'Avec' ? ' avec' : ''}">${role === 'Avec' ? 'Partenaire' : role}</span>` : ''}${po ? `<span class="role po">${po}</span>` : ''}</span>` : j ? `<span class="dit">${paroles[j] || (ORDI[j] && !pris ? 'ordinateur' : LOIN[j] ? 'absent' : '')}</span>` : '')
      + (j ? '' : '<span class="etat" id="etatj"></span>');
    /* Ne redessiner que ce qui change : une image reposée clignote le temps d'être décodée. */
    if (z._h !== html) {
      const av = z.querySelector('.av'), garde = av && z._im === IM[j] ? av : null; z._h = html; z._im = IM[j]; [...z.children].forEach(x => { if (x !== b && x !== garde) x.remove(); });
      if (garde) garde.insertAdjacentHTML('afterend', html.slice(html.indexOf('</span>') + 7)); else z.insertAdjacentHTML('afterbegin', html);
    }
    if (!b) z.insertAdjacentHTML('beforeend', '<span class="bulle" aria-live="polite"></span>');
  }
  $('#atout').innerHTML = pris ? `<span class="pastille">${e.appel ? `<i>${sym(e.appel[0])}</i>` : ''}<span>${NOM_C[e.contrat]}${e.chelem ? ', chelem' : ''}<small>${e.appel ? { 14: 'Roi', 13: 'Dame', 12: 'Cavalier', 11: 'Valet' }[T.rang(e.appel)] + ' de ' + T.NOMS[e.appel[0]] + ' appelé' + (T.rang(e.appel) === 13 ? 'e' : '') : e.preneur === 0 && vousJoue() ? 'Vous avez pris' : 'Par ' + nom(e.preneur)}</small></span></span>` : '';
  $('#bDernier').hidden = !(e && e.phase === 'jeu' && e.dernier); dPli(); outils();
}
/* La main, rangée : l'Excuse et les atouts à gauche, puis pique, cœur, trèfle, carreau, de la plus forte à la plus faible. */
function trier(M) {
  const K = ['P', 'C', 'T', 'K'].filter(k => M.some(c => c[0] === k && c !== 'EX')); if (K.length === 3 && rouge(K[0]) === rouge(K[1])) K.splice(1, 0, K.pop()); else if (K.length === 3 && rouge(K[1]) === rouge(K[2])) K.unshift(K.pop());
  const o = c => (c === 'EX' ? -2 : T.atout(c) ? -1 : K.indexOf(c[0])); return M.slice().sort((a, b) => o(a) - o(b) || T.rang(b) - T.rang(a));
}
const nbEcart = e => (e.contrat > 2 ? 0 : T.TABLE[e.n].chien);
const aEcarter = e => !!(e && e.phase === 'ecart' && e.preneur === 0 && attente && attente.t === 'ecart');
function dMain() {
  const e = cur(); if (!e || !e.mains || e.mains[0].some(c => !c)) { zMain.innerHTML = ''; zMain.style.setProperty('--nr', 1); return; } /* un spectateur ne reçoit aucune main */
  const aMoi = e.phase === 'jeu' && e.aQui === 0 && !!attente, moiE = aEcarter(e) && nbEcart(e) > 0, main = trier(e.mains[0]).filter(c => !(moiE && ec.includes(c))), n = main.length;
  let ok = aMoi ? T.permis(e, 0) : []; if (moiE) { const x = T.ecartables(e.mains[0], nbEcart(e)); ok = x.L.concat(x.A); }
  const large = (zMain.clientWidth || innerWidth) >= 700, R = large ? (n > 24 ? 2 : 1) : n <= 9 ? 1 : n <= 20 ? 2 : 3, km = Math.ceil(n / R), choix = aMoi || moiE;
  zMain.classList.toggle('choix', choix); zMain.style.setProperty('--nr', R); zMain.style.setProperty('--km', Math.max(2, km));
  const rangs = []; for (let r = 0, i = 0; r < R; r++) { const k = Math.floor(n / R) + (r < n % R ? 1 : 0); for (let c = 0; c < k; c++, i++) rangs.push([r, c, k]); }
  const neufs = main.map((c, i) => ({ c, cl: (choix ? (ok.includes(c) ? 'ok' : 'non') : '') + (moiE && e.chien.includes(c) ? ' chien' : ''), st: `--r:${rangs[i][0]};--c:${rangs[i][1]};--k:${rangs[i][2]};--n:${i}` }));
  /* Les cartes déjà là restent en place et glissent : une image reposée clignote. */
  const vieux = new Map([...zMain.children].map(x => [x.dataset.c, x])); if (neuve) { zMain.innerHTML = ''; vieux.clear(); }
  let avant = null; for (const x of neufs) {
    let b = vieux.get(x.c); if (b) vieux.delete(x.c); else { const g = document.createElement('template'); g.innerHTML = carte(x.c, '', 'button'); b = g.content.firstChild; b._b = b.className; if (!neuve) b.style.animation = 'none'; }
    const fixe = b.style.animation === 'none' || !neuve; b.setAttribute('style', x.st + (fixe ? ';animation:none' : '')); const cn = b._b + ' ' + x.cl; if (b.className !== cn) b.className = cn;
    const suit = avant ? avant.nextSibling : zMain.firstChild; if (suit !== b) zMain.insertBefore(b, suit); avant = b;
  }
  vieux.forEach(x => x.remove());
}
function poser(j, c, anime) { if (anime) son.carte(); centre.insertAdjacentHTML('beforeend', carte(c, 'p-' + pos(j) + (anime ? ' entre' : ''))); }
const pileDos = n => `<div class="chien dosv">${'<div class="c dosc" aria-hidden="true"></div>'.repeat(n)}</div>`;
function dCentre() {
  const e = cur(); centre.className = 'centre'; let h = '';
  if (e && e.phase === 'encheres') h = `<div class="retourne">${pileDos(e.chien.length)}<p class="contrat">${e.contrat ? `<b>${maj(UNE_C[e.contrat])}</b> par ${nom(e.preneur)}` : 'Le chien. Qui prend ?'}</p></div>`;
  else if (e && e.phase === 'appel') h = `<div class="retourne">${pileDos(e.chien.length)}<p class="contrat">${e.preneur === 0 && vousJoue() ? 'Quel roi appelez-vous ?' : nom(e.preneur) + ' appelle un roi…'}</p></div>`;
  else if (e && e.phase === 'ecart') {
    const n = nbEcart(e);
    if (aEcarter(e) && n) h = `<div class="retourne"><div class="chien ecart">${Array.from({ length: n }, (_, i) => (ec[i] ? carte(ec[i], 'pose', 'button') : '<span class="creux"></span>')).join('')}</div></div>`;
    else if (e.montre) h = `<div class="retourne"><div class="chien">${trier(e.chien).map(c => carte(c)).join('')}</div><p class="contrat">${e.preneur === 0 && vousJoue() ? 'Le chien' : 'Le chien, pour ' + nom(e.preneur)}</p></div>`;
    else h = `<div class="retourne">${pileDos(e.chien.length)}<p class="contrat"><b>${NOM_C[e.contrat]}</b> : le chien reste caché</p></div>`;
  } else if (e && e.phase === 'passee') h = e.sec >= 0 ? `<div class="retourne"><div class="chien">${carte('A01')}</div><p class="contrat">${e.sec === 0 && vousJoue() ? 'Vous avez' : nom(e.sec) + ' a'} le Petit sec : on redonne.</p></div>` : '<div class="retourne"><p class="contrat">Personne ne prend : on redonne.</p></div>';
  centre.innerHTML = h; if (e && e.phase === 'jeu') e.pli.forEach(x => poser(x.j, x.c));
}
const BULLE_I = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 3C6.5 3 2 6.6 2 11c0 2.4 1.3 4.5 3.400 6L4.500 21l4.300-2.100c1 .300 2.100.400 3.200.400 5.500 0 10-3.600 10-8.300S17.500 3 12 3zm-4 9.300a1.300 1.300 0 1 1 0-2.600 1.300 1.300 0 0 1 0 2.600zm4 0a1.300 1.300 0 1 1 0-2.600 1.300 1.300 0 0 1 0 2.600zm4 0a1.300 1.300 0 1 1 0-2.600 1.300 1.300 0 0 1 0 2.600z"/></svg>';
function dActions() {
  const e = cur(), z = $('#etatj'), a = attente && attente.t; let t = '', h = ''; const lent = j => NOMS[j] + (ORDI[j] || !L ? ' réfléchit…' : ' réfléchit…');
  if (e && e.phase === 'encheres') {
    if (a === 'enchere') { h = '<button class="t passe" data-e="passe">Passe</button>' + T.permisE(e).map(c => `<button class="t${c === 2 ? ' or' : ''}" data-e="${c}">${NOM_C[c]}</button>`).join(''); t = 'À vous de parler'; } else if (e.parle > 0) t = lent(e.parle);
  } else if (e && e.phase === 'appel') {
    if (a === 'appel') { const A = T.appelables(e.mains[0]), r = T.rang(A[0]); h = A.filter(c => T.rang(c) === r).map(c => `<button class="t" data-e="${c}" aria-label="Appeler ${leRoi(c)}">${sym(c[0])}${{ 14: 'Roi', 13: 'Dame', 12: 'Cavalier', 11: 'Valet' }[r]}</button>`).join(''); t = 'Celui qui l’a joue avec vous'; } else if (e.preneur > 0) t = lent(e.preneur);
  } else if (e && e.phase === 'ecart') {
    if (a === 'ecart') { const n = nbEcart(e); h = `<button class="t${chelem ? ' mis' : ''}" data-e="chelem" aria-pressed="${chelem}">${chelem ? 'Chelem annoncé' : 'Annoncer le chelem'}</button><button class="t or" data-e="ecart" ${ec.length === n ? '' : 'disabled'}>${n ? 'Écarter' + (ec.length < n ? ' ' + ec.length + ' / ' + n : '') : 'Commencer'}</button>`; t = n ? 'Touchez les cartes à écarter' : 'À vous'; } else if (e.preneur > 0) t = NOMS[e.preneur] + (e.contrat > 2 ? ' se prépare…' : ' fait son écart…');
  } else if (e && e.phase === 'jeu') t = e.aQui === 0 ? (!attente ? '' : e.pli.length ? 'À vous de jouer' : 'À vous d’entamer') : 'Au tour de ' + NOMS[e.aQui];
  if (zAct.dataset.h !== h) { zAct.dataset.h = h; zAct.innerHTML = h; }
  const ba = $('#bAide'); if (ba) ba.hidden = !(attente && a !== 'suite' && aideOk());
  if (z) { const x = (L && L.d && !L.d.assis ? 'Vous regardez la partie' : esc(t)) + (t ? '<span id="chrono"></span>' : '') + (L && L.d && L.d.assis && e && e.mains ? ` <button type="button" class="aide ico" data-m="dire" aria-label="Envoyer une expression ou une émoticône">${BULLE_I}</button>` : ''); if (z._t !== x) { z._t = x; z.innerHTML = x; } }
}
/* Le dernier pli, sur ordinateur : un petit encart dans le coin du tapis, qui reste ouvert pendant qu'on joue et suit chaque pli. */
const regarde = () => !!(L && (L.oeil || (L.d && L.d.phase === 'jeu' && !L.d.assis)));
const GRAND = window.matchMedia('(min-width:900px) and (min-height:560px)');
function dPli() {
  let z = $('#pli'); const e = cur(), d = e && e.phase === 'jeu' && e.dernier, mini = !GRAND.matches, on = !!(etat.regl.pli && d);
  const b = $('#bDernier');
  if (b) { /* sur téléphone, le bouton du coin devient lui-même le dernier pli, en quatre étiquettes */
    /* sous chaque carte, l'initiale de celui qui l'a posée (deux lettres si deux joueurs ont la même) */
    const qui = j => (j === 0 && NOMS[0] === 'Vous' && etat.nom ? etat.nom : NOMS[j] || '').replace(/^(Le |La |Tonton )/, ''), ini = j => { const a = qui(j), un = a.slice(0, 1).toUpperCase(); return d.pli.some(x => x.j !== j && qui(x.j).slice(0, 1).toUpperCase() === un) ? un + a.slice(1, 2).toLowerCase() : un; };
    const m = on && mini, h = m ? d.pli.map(x => `<u><span class="${estAt(x.c) ? 'a' : rouge(x.c[0]) ? 'r' : 'n'}${x.j === d.g ? ' g' : ''}"><b>${rang(x.c)}</b>${estAt(x.c) ? '' : `<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#k${x.c[0]}"/></svg>`}</span><em>${esc(ini(x.j))}</em></u>`).join('') : 'Dernier pli';
    b.classList.toggle('minipli', m); b.setAttribute('aria-pressed', mini ? !!etat.regl.pli && !m : on); b.setAttribute('aria-label', m ? 'Le dernier pli, pour ' + nom(d.g) + ' : le masquer' : 'Voir le dernier pli'); if (b.dataset.h !== h) { b.dataset.h = h; b.innerHTML = h; }
  }
  if (!on || mini) { if (z) z.remove(); return; }
  if (!z) { z = document.createElement('aside'); z.id = 'pli'; z.className = 'encart'; z.setAttribute('aria-label', 'Le dernier pli'); $('#tapis').appendChild(z); }
  const h = `<h2>Dernier pli<button type="button" data-o="pliFermer" aria-label="Masquer le dernier pli">×</button></h2><div class="rang">${d.pli.map((x, k) => `<span class="un${x.j === d.g ? ' g' : ''}"><i>${k + 1}</i>${carte(x.c)}<small>${nom(x.j)}</small></span>`).join('')}</div><p>Pli pour ${d.g === 0 && NOMS[0] === 'Vous' ? 'vous' : nom(d.g)}</p>`;
  if (z.dataset.h !== h) { z.dataset.h = h; z.innerHTML = h; }
}
GRAND.addEventListener('change', () => dPli());
/* La donne suivante part toute seule : le compte à rebours s'affiche sur le bouton. */
let tSuite = 0;
const aideOk = () => !L && !etat.regl.fort && etat.regl.aide !== false;
function toutDessiner() { dScore(); dSieges(); dCentre(); dMain(); dActions(); }
/* ---------- sur ordinateur : les raccourcis à droite du tapis (la feuille de style les cache sur petit écran) ---------- */
const IC = {
  pli: '<rect x="3.500" y="6" width="9" height="13" rx="1.800" transform="rotate(-10 8 12.500)"/><rect x="11.500" y="5" width="9" height="13" rx="1.800" transform="rotate(10 16 11.500)"/>',
  son: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/><path d="M15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>',
  muet: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/><path d="m15.500 9.500 5 5m0-5-5 5"/>',
  feuille: '<rect x="5" y="3.500" width="14" height="17" rx="2"/><path d="M8.500 8.500h7M8.500 12h7M8.500 15.500h4"/>',
  valeurs: '<rect x="6" y="3.500" width="12" height="17" rx="2"/><path d="M12 9.200c-1.700-2-4-.2-2.600 1.700L12 13.800l2.600-2.900c1.400-1.900-.9-3.700-2.600-1.700z"/>',
  regles: '<path d="M12 6.500C10 5 7 4.800 4 5.500v13c3-.7 6-.5 8 1 2-1.500 5-1.700 8-1v-13c-3-.700-6-.500-8 1zM12 6.500v13"/>',
  vite: '<path d="m4 6 7 6-7 6zM13 6l7 6-7 6z"/>',
  decor: '<path d="M12 3.500a8.500 8.500 0 1 0 0 17c1.600 0 2-1.200 1.300-2.200-.9-1.300 0-2.800 1.600-2.800h2.100a3.500 3.500 0 0 0 3.500-3.500c0-4.700-3.800-8.500-8.500-8.500z"/><circle cx="8" cy="11" r=".8"/><circle cx="11.500" cy="7.500" r=".8"/><circle cx="16" cy="9.500" r=".8"/>',
  plein: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  inviter: '<circle cx="9.500" cy="8" r="3.500"/><path d="M3 20c.5-4 3-6 6.500-6s6 2 6.500 6M18.500 7v6M15.500 10h6"/>',
  raz: '<path d="M4.500 12a7.500 7.500 0 1 0 2.300-5.400M4.500 4.500v4h4"/>',
  sortir: '<path d="M14 4.500h4.500v15H14M10.500 8 6 12l4.500 4M6 12h9"/>',
  dire: '<path d="M4.500 5.500h15v10h-8l-4 3.500v-3.500h-3z"/>',
  plus: '<circle cx="6" cy="12" r=".9"/><circle cx="12" cy="12" r=".9"/><circle cx="18" cy="12" r=".9"/>'
};
function outils() {
  const z = $('#outils'); if (!z) return;
  const e = cur(), d = L && L.d, jeu = !!(e && (L ? d && d.phase === 'jeu' : true)), r = etat.regl;
  if (!jeu) { z.hidden = true; document.body.classList.remove('deroule'); return; }
  const b = (g, i, t, o) => `<button type="button" ${g}${o && o.off ? ' disabled' : ''}${o && o.cl ? ' class="' + o.cl + '"' : ''}${o && o.p !== undefined ? ' aria-pressed="' + o.p + '"' : ''} title="${(o && o.aide) || t}"><svg viewBox="0 0 24 24" aria-hidden="true">${IC[i]}</svg><span>${t}</span></button>`;
  const mic = voixPossible() ? `<button type="button" data-o="micro" class="${V.etat === 1 ? 'on' : V.etat === 2 ? 'muet' : ''}" title="${V.etat === 1 ? 'Couper mon micro' : V.etat === 2 ? 'Rouvrir mon micro' : 'Activer mon micro pour se parler'}">${MIC(V.etat === 2)}<span>${V.etat === 1 ? 'Micro ouvert' : V.etat === 2 ? 'Micro coupé' : 'Activer le micro'}</span></button>` : '';
  const raz = L ? d.hote && !d.pub : true;
  const h = '<h2>Raccourcis</h2>'
    + b('data-o="pli"', 'pli', 'Dernier pli', { p: !!r.pli, aide: r.pli ? 'Masquer le dernier pli' : 'Afficher le dernier pli' })
    + b('data-m="feuille"', 'feuille', 'Feuille de marque')
    + b('data-m="valeurs"', 'valeurs', 'Valeur des cartes')
    + b('data-m="regles"', 'regles', 'Les règles')
    + '<hr>'
    + b('data-o="bruit"', r.son ? 'son' : 'muet', r.son ? 'Son activé' : 'Son coupé', { cl: r.son ? '' : 'muet', aide: r.son ? 'Couper les bruitages' : 'Remettre les bruitages' })
    + mic
    + (regarde() ? '' : b('data-o="vitesse"', 'vite', r.vite ? 'Jeu rapide' : 'Jeu normal', { p: !!r.vite, aide: 'Changer la vitesse du jeu' }))
    + b('data-m="decor"', 'decor', 'Tapis et cartes')
    + (document.documentElement.requestFullscreen ? b('data-o="plein"', 'plein', document.fullscreenElement ? 'Quitter le plein écran' : 'Plein écran') : '')
    + '<hr>'
    + (L && d && d.assis ? b('data-m="dire"', 'dire', 'Dire un mot', { aide: 'Envoyer une expression ou une émoticône' }) : '')
    + (L && d && !d.pub && d.assis ? b('data-o="inviter"', 'inviter', 'Inviter des amis') : '')
    + (raz && !(L && !d.assis) ? b('data-m="neuve"', 'raz', 'Réinitialiser', { aide: 'Tout remettre à zéro' }) : '')
    + (L ? b('data-o="quitter"', 'sortir', 'Quitter la table') : '')
    + b('data-m="menu"', 'plus', 'Tous les réglages', { cl: 'plus' });
  z.hidden = false; if (z.dataset.h !== h) { z.dataset.h = h; z.innerHTML = h; }
}
document.addEventListener('fullscreenchange', () => outils());
/* Sur téléphone, la même liste se déroule sous le bouton du menu ; un toucher ailleurs la referme. */
const LARGE = window.matchMedia('(min-width:1080px) and (min-height:560px)');
document.addEventListener('pointerdown', ev => { if (document.body.classList.contains('deroule') && !ev.target.closest('#outils,#bMenu')) { document.body.classList.remove('deroule'); $('#bMenu').setAttribute('aria-expanded', 'false'); } });
LARGE.addEventListener('change', () => document.body.classList.remove('deroule'));

/* ---------- le déroulement ---------- */
function demander(t) { return new Promise(ok => { attente = { t, ok }; if (t === 'ecart') { ec = []; chelem = false; dCentre(); } if (t !== 'enchere' && t !== 'appel') dMain(); dActions(); }); }
/* Montrer ce qui vient de se passer : les mêmes images contre l'ordinateur et à plusieurs. « e » est déjà l'état d'arrivée. */
async function scene(e, ev, vif, pose) {
  const a = k => ev.find(x => x.t === k), pa = a('parole'), pr = a('prise'), ap = a('appel'), ch = a('chien'), je = a('jeu'), po = a('poignee'), c = a('carte'), p = a('pli');
  const qui = j => (j === 0 && vousJoue() ? 'Vous' : NOMS[j]), ou = j => j === 0 && vousJoue();
  if (a('donne')) { ec = []; chelem = false; son.donne(); neuve = true; toutDessiner(); neuve = false; await pause(a('petitSec') ? 3600 : 900); if (!vif()) return; }
  if (pa) { if (pa.j || !vousJoue()) dire(pa.j, pa.c ? NOM_C[pa.c] + ' !' : 'Je passe', pa.c ? 1700 : 1100); if (pa.c) son.annonce(); dSieges(); dCentre(); dActions(); }
  if (a('personne')) { await pause(700); if (!vif()) return; toutDessiner(); await pause(1900); if (!vif()) return; }
  if (pr) { dScore(); dSieges(); dActions(); await pause(1400); if (!vif()) return; dCentre(); }
  if (ap) { const t = ou(ap.j) ? 'Vous appelez ' : qui(ap.j) + ' appelle ', moi = e.mains && e.mains[0].includes(ap.c); son.annonce(); dSieges(); centre.innerHTML = `<div class="retourne"><div class="chien">${carte(ap.c)}</div><p class="contrat">${esc(t)}<b>${leRoi(ap.c)}</b></p></div>`; if (moi && ap.j !== 0 && vousJoue()) toast('Vous avez ' + leRoi(ap.c) + ' : vous jouez avec le preneur, sans le dire.', 5000); await pause(2300); if (!vif()) return; }
  if (ch) { son.donne(); toutDessiner(); if (e.appel && e.chien.includes(e.appel)) toast('La carte appelée est au chien : ' + (ou(e.preneur) ? 'vous jouez' : NOMS[e.preneur] + ' joue') + ' seul contre quatre.', 5000); await pause(ou(e.preneur) ? 1900 : 3200); if (!vif()) return; }
  if (je) { if (je.atouts.length) toast((ou(je.j) ? 'Vous écartez ' : NOMS[je.j] + ' écarte ') + (je.atouts.length > 1 ? 'les atouts ' : 'l’atout ') + je.atouts.map(x => T.rang(x)).join(', ') + ', faute d’autre choix.', 5000); if (je.chelem) { dire(je.j, 'Chelem !', 2400); son.annonce(); } toutDessiner(); await pause(500); if (!vif()) return; }
  if (po) { son.annonce(); dSieges(); const z = document.createElement('div'); z.className = 'poiV'; z.innerHTML = `<div><h2>${POI[po.k]}</h2><p>${ou(po.j) ? 'Vous montrez' : nom(po.j) + ' montre'} ${po.cartes.length} atouts</p><div class="poiC">${trier(po.cartes).map(x => carte(x)).join('')}</div></div>`; $('#tapis').appendChild(z); await pause(3000); z.remove(); if (!vif()) return; }
  if (c) {
    if (!pose) poser(c.j, c.c, true); dMain(); dSieges(); dActions();
    if (c.c === e.appel && e.assoc >= 0 && c.j === e.assoc) { dire(c.j, 'Me voilà !', 1800); toast((ou(c.j) ? 'Tout le monde le sait : vous jouez' : NOMS[c.j] + ' joue') + ' avec ' + (ou(e.preneur) ? 'vous.' : NOMS[e.preneur] + '.'), 3800); }
    if (p) {
      const g = centre.querySelector(`[data-c="${p.pli.find(x => x.j === p.g).c}"]`); if (g) g.classList.add('gagne');
      await pause(e.phase !== 'jeu' ? 2400 : 1500); if (!vif()) return; son.pli(); centre.classList.add('part', 'vers-' + pos(p.g)); await pause(430); if (!vif()) return; centre.className = 'centre'; centre.innerHTML = '';
    }
    if (e.phase !== 'jeu') dScore();
  }
}
const seule = e => (e.mains[0].length === 1 ? e.mains[0][0] : '');
async function tourner() {
  const moi = ++jeton, vif = () => moi === jeton, e = etat.e; attente = null; voile.hidden = true; toutDessiner();
  while (vif()) {
    let ev;
    if (e.phase === 'attente' || e.phase === 'passee') ev = T.donner(e, rng);
    else if (e.phase === 'finDonne') { dScore(); dSieges(); dMain(); await bilan(); if (!vif()) return; e.phase = 'attente'; continue; }
    else if (e.phase === 'finPartie') { finPartie(); return; }
    else if (e.phase === 'encheres') { const j = e.parle; let x; dSieges(); dActions(); if (j === 0) x = await demander('enchere'); else { await pause(900); if (!vif()) return; x = T.parler(e, j); } if (!vif()) return; attente = null; ev = T.encherir(e, String(x)); }
    else if (e.phase === 'appel') { const j = e.preneur; let c; dSieges(); dCentre(); dActions(); if (j === 0) c = await demander('appel'); else { await pause(1200); if (!vif()) return; c = T.choisirAppel(e); } if (!vif()) return; attente = null; ev = T.appeler(e, c); }
    else if (e.phase === 'ecart') { const j = e.preneur; let r; dActions(); if (j === 0) r = await demander('ecart'); else { await pause(1300); if (!vif()) return; r = { x: T.choisirEcart(e), ch: T.tenterChelem(e) }; } if (!vif()) return; attente = null; ev = T.ecarter(e, r.x, r.ch); }
    else if (e.phase === 'jeu') {
      const j = e.aQui; let r; dSieges(); dMain(); dActions();
      if (j === 0 && seule(e)) { await pause(650); r = { c: seule(e) }; } else if (j === 0) r = await demander('carte'); else { await pause(e.pli.length ? 620 : 850); if (!vif()) return; r = { c: T.choisir(e, j, rng, ia()), po: T.montrerPoignee(e, j) }; }
      if (!vif()) return; attente = null; ev = T.jouer(e, r.c, !!r.po);
    } else return;
    sauver(); await scene(e, ev, vif);
  }
}
function ouvrirVoile(html) { voile.innerHTML = `<div class="fiche">${html}</div>`; voile.hidden = false; voile.scrollTop = 0; const b = voile.querySelector('.or'); if (b) b.focus({ preventScroll: true }); amisBadge(); }

/* ---------- le compte d'une donne ---------- */
function phraseDonne(e) {
  statDonne(e); const r = e.res, d = e.donnes[e.donnes.length - 1], moi = d.p === 0 && vousJoue(), p = moi ? 'Vous aviez pris ' : nom(d.p) + ' avait pris ', f = d.a >= 0 ? (d.a === 0 && vousJoue() ? ', avec vous' : ', avec ' + nom(d.a)) : e.n === 5 ? ', seul contre quatre' : '';
  return { titre: r.ch >= 200 ? 'Chelem !' : maj(NOM_C[d.c]) + (r.fait ? ' réussie' + (r.ecart ? ' de ' + r.ecart : ' juste') : ' chutée de ' + Math.abs(r.ecart)), qui: p + UNE_C[d.c] + f + '.' };
}
function tableCompte(e) {
  const r = e.res, s = r.fait ? 1 : -1, l = (t, a, cl) => `<tr class="${cl || ''}"><td>${t}</td><td>${a}</td></tr>`, j = e.scores;
  return `<table class="compte"><tbody>${l(`${r.bouts ? r.bouts + ' bout' + (r.bouts > 1 ? 's' : '') : 'Aucun bout'} : il fallait ${r.but} points`, r.pts + ' faits')}${l(`(25 + ${Math.abs(r.ecart)}) × ${r.c}`, sg(s * (25 + Math.abs(r.ecart)) * r.c))}
    ${r.pg ? l('Poignée, pour le camp qui gagne', sg(s * r.pg)) : ''}${r.pb ? l('Petit au bout' + (r.pb > 0 ? '' : ', pour la défense'), sg(r.pb * 10 * r.c)) : ''}${r.ch ? l(r.ch > 0 ? 'Chelem' : 'Chelem manqué ou subi', sg(r.ch)) : ''}${l('La donne', sg(r.v), 'tot')}</tbody></table>
    <table class="compte joueurs"><thead><tr><th>Joueur</th><th>Cette donne</th><th>Partie</th></tr></thead><tbody>${j.map((t, k) => [t, k]).sort((a, b) => b[0] - a[0]).map(([t, k]) => `<tr class="${k === 0 && vousJoue() ? 'moi' : ''}"><td>${nom(k)}${k === e.donnes[e.donnes.length - 1].p ? ' <span class="role">Preneur</span>' : k === e.donnes[e.donnes.length - 1].a ? ' <span class="role avec">Partenaire</span>' : ''}</td><td>${sg(r.x[k])}</td><td><b>${t < 0 ? '−' : ''}${nb(Math.abs(t))}</b></td></tr>`).join('')}</tbody></table>`;
}
/* Statistiques du joueur, gardées sur l'appareil : chaque donne finie est comptée une seule fois. */
function statDonne(e) {
  const r = e.res, S = etat.stats, d = e.donnes[e.donnes.length - 1], vu = [e.n, e.donnes.length, e.scores.join('_'), d.pts].join('|'); if (!r || S.vu === vu || (L && !L.d.assis)) return;
  S.vu = vu; S.d++; if (d.p === 0) { S.pr++; if (r.fait) { S.ok++; if (d.c >= 2) S.ga++; if (r.ch > 0) S.ch++; } } if (r.pb && (r.pb > 0) === (d.p === 0 || d.a === 0)) S.pb++; if (e.poi && e.poi.some(p => p.j === 0)) S.po++; S.best = Math.max(S.best, r.x[0]); sauver();
}
const decor = () => { document.body.dataset.tapis = etat.regl.tapis; document.body.dataset.dos = etat.regl.dos; };
const bilanHtml = (e, bouton) => { const p = phraseDonne(e); return `<h2>${p.titre}</h2><p class="soft">${p.qui}</p>${tableCompte(e)}${bouton ? '<button type="button" class="b or" data-v="suite">Donne suivante</button>' : ''}`; };
function compteSuite(reste, fin) {
  clearInterval(tSuite); const a = attente;
  const pas = () => { if (attente !== a || voile.hidden) { clearInterval(tSuite); return; } const s = reste(), b = voile.querySelector('[data-v="suite"]'); if (b) b.textContent = 'Donne suivante' + (s > 0 ? ' · ' + s + ' s' : ''); if (s <= 0 && fin) { clearInterval(tSuite); fin(); } };
  pas(); tSuite = setInterval(pas, 500);
}
function bilan() {
  const e = cur(); ouvrirVoile(bilanHtml(e, true));
  return new Promise(ok => { attente = { t: 'suite', ok }; const fin = Date.now() + 14000; let gel = 0; compteSuite(() => { if (dlg.open) gel += 500; return Math.ceil((fin + gel - Date.now()) / 1000); }, () => { voile.hidden = true; ok(); }); });
}
/* « Mes parties » : les 40 dernières, gardées sur l'appareil seulement. */
function noter(e, mode) { etat.hist.unshift({ t: Date.now(), m: mode, s: e.scores.slice(), noms: NOMS.slice(1, e.n), r: T.rangs(e.scores)[0], nd: e.nd }); etat.hist = etat.hist.slice(0, 40); sauver(); }
const quand = t => { const d = new Date(t); return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) + ', ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); };
function finPartie() {
  const e = cur(), R = T.rangs(e.scores), g = R[0] === 1, prem = R.map((x, k) => [x, k]).filter(x => x[0] === 1).map(x => x[1]), moi = vousJoue();
  if (L) { if (L.fete !== e.donnes.length) { L.fete = e.donnes.length; if (L.d.assis) { son[g ? 'gagne' : 'perdu'](); noter(e, L.d.pub ? 'salle' : 'amis'); if (g) confettis(); } } }
  else if (!e.compte) { e.compte = true; noter(e, 'seul'); son[g ? 'gagne' : 'perdu'](); if (g) confettis(); }
  dScore(); const p = phraseDonne(e), med = ['', '🥇', '🥈', '🥉'];
  ouvrirVoile(`<h2>${g && moi ? (prem.length > 1 ? 'Vous gagnez, à égalité !' : 'Vous gagnez la partie !') : prem.map(k => nom(k)).join(' et ') + (prem.length > 1 ? ' gagnent' : ' gagne') + ' la partie'}</h2>
    <ol class="podium">${R.map((x, k) => [x, k]).sort((a, b) => a[0] - b[0]).map(([x, k]) => `<li class="${k === 0 && moi ? 'moi' : ''}"><i>${med[x] || x}</i>${AV(imgsTable()[k])}<b>${k === 0 && moi && etat.nom ? esc(etat.nom) : nom(k)}</b><em>${e.scores[k] < 0 ? '−' : ''}${nb(Math.abs(e.scores[k]))}</em></li>`).join('')}</ol>
    <p class="soft">Dernière donne : ${p.titre.replace(/^./, x => x.toLowerCase())}. ${p.qui}</p>
    <div class="pile"><button type="button" class="b or" data-v="rejouer">Revanche</button><button type="button" class="b" data-m="feuille">La feuille de marque</button>${L ? '<button type="button" class="b" data-o="quitter">Quitter la table</button>' : '<button type="button" class="b" data-o="accueil">Changer de partie</button><a class="b" href="./">Retour à l’Espace jeux</a>'}</div>${L && L.d.assis && L.d.noms ? L.d.noms.slice(1).filter(x => !x.ordi && !(AM && AM.amis.some(a => a.n === x.nom))).map(x => `<button type="button" class="raz" data-o="amiAjouter" data-x="${esc(x.nom)}">Ajouter ${esc(x.nom)} en ami</button>`).join('') : ''}`);
  if (L && !L.d.assis) voile.querySelectorAll('[data-v]').forEach(x => x.remove());
}
function robots(neufs) {
  if (neufs || !Array.isArray(etat.robots) || etat.robots.length !== 4) { const a = PRENOMS.slice(); etat.robots = [0, 1, 2, 3].map(() => a.splice(Math.floor(Math.random() * a.length), 1)[0]); }
  for (let k = 0; k < 4; k++) SOLO[k + 1] = String(etat.robots[k]).slice(0, 16); if (!L) { NOMS = SOLO.slice(); ORDI = [0, 1, 1, 1, 1]; }
}
function lancer(memes) { robots(!memes); etat.e = T.nouvelle({ n: etat.regl.n, tours: etat.regl.tours, donneur: Math.floor(rng() * etat.regl.n) }); compteJeu('ordi'); sauver(); tourner(); }
/* Qui regarde la table : une pastille discrète sur le tapis, que les joueurs et les spectateurs voient. */
const qui = d => (Array.isArray(d.regards) ? d.regards : Array(d.yeux || 0).fill('')).map(n => String(n || ''));
function quiDit(d) { const R = qui(d), N = R.filter(Boolean), a = R.length - N.length, L2 = N.map(esc).concat(a ? [a === 1 ? (N.length ? 'un visiteur' : 'Un visiteur') : a + ' visiteurs'] : []); return (L2.length > 1 ? L2.slice(0, -1).join(', ') + ' et ' + L2[L2.length - 1] : L2[0]) + (R.length > 1 ? ' regardent la partie.' : ' regarde la partie.'); }
function dYeux() {
  let b = $('#yeux'); const R = L && L.d && L.d.phase === 'jeu' ? qui(L.d) : [];
  if (!R.length) { if (b) b.hidden = true; return; }
  if (!b) { b = document.createElement('button'); b.type = 'button'; b.id = 'yeux'; b.className = 'yeux'; b.dataset.m = 'yeux'; $('.coins .droite').prepend(b); }
  b.hidden = false; b.setAttribute('aria-label', R.length === 1 ? 'Un spectateur' : R.length + ' spectateurs'); const N = R.filter(Boolean);
  b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="2.8"/></svg><b>' + R.length + '</b>' + (Array.isArray(L.d.voix) && specV(L.d) ? MIC(!!etat.regl.sansSpec) : '') + '<span>' + (R.length === 1 ? esc(N[0] || 'spectateur') : N.length ? esc(N[0]) + ' +' + (R.length - 1) : 'spectateurs') + '</span>';
}
function accueilMaj() { if ($('.carteJ')) accueil(); }
function accueil() {
  dYeux(); dScore(); dSieges(); dCentre(); dMain(); dActions(); zAct.innerHTML = ''; zAct.dataset.h = '';
  const finie = !!etat.e && etat.e.phase === 'finPartie', moi = accueil.moi;
  ouvrirVoile(`<div class="carteJ"><button type="button" class="avB" data-m="image" aria-label="Changer mon image">${AV(imgOk(etat.img))}<i aria-hidden="true">✎</i></button>
      <div class="qui">${etat.nom ? `<b>${esc(etat.nom)}</b><button type="button" class="modP" data-m="pseudoM">Modifier mon pseudo</button>` : '<button type="button" class="lien" data-m="copains">Choisir mon pseudo</button>'}<span id="accGrade" class="soft petit">${moi ? `<span class="grade g${moi.gr}">${GR[moi.gr]}</span> ${nb(moi.p)} point${moi.p > 1 ? 's' : ''}` : etat.ami ? '' : 'Créez votre espace joueur pour retrouver vos amis.'}</span></div>
      <div class="racc"><button type="button" data-m="copains" id="bAmis">Amis</button><button type="button" data-m="trophees">Trophées</button><button type="button" data-m="classement">Classement</button></div></div>
    <div class="choix2 trois jeux"><a href="belote.html">Belote</a><a href="belote.html">Coinche</a><span aria-current="page">Tarot</span></div>
    <div class="pile">${etat.table && Date.now() - etat.table.t < 1800000 ? `<button type="button" class="b pri" data-o="retable">Revenir à ma table ${esc(etat.table.code)}</button>` : ''}<button type="button" class="b or" ${etat.e ? 'data-v="reprendre"' : 'data-m="robots"'}>${finie ? 'Partie finie : revanche ou nouvelle partie' : etat.e ? 'Reprendre ma partie avec les robots' : 'Jouer avec les robots'}</button>
    <button type="button" class="b or" data-m="salle">Entrer dans la salle</button><button type="button" class="b or" data-m="rejoindre">Jouer entre amis</button></div>
    <div class="liens"><button type="button" class="raz" data-m="tables">Regarder une partie</button><button type="button" class="raz" data-m="regles">Les règles</button></div>`);
  if (etat.ami) fetch(HTTPT + '/classement?id=' + monId()).then(x => x.json()).then(c => { const m = c && c.moi, z = $('#accGrade'); if (!m) return; accueil.moi = { gr: m.gr, p: m.p }; if (z) z.innerHTML = `<span class="grade g${m.gr}">${GR[m.gr]}</span> ${nb(m.p)} point${m.p > 1 ? 's' : ''}`; }).catch(() => {});
}

/* ---------- fenêtres ---------- */
const toastDehors = () => { const z = $('#toast'); if (z && z.parentNode !== document.body) document.body.appendChild(z); };
function ouvrir(titre, html) { toastDehors(); dlg.innerHTML = `<div class="dlg"><button type="button" class="croix" data-m="fermer" aria-label="Fermer">✕</button><h2>${titre}</h2>${html}</div>`; if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; }
const deuxB = (t, k, a, b, v) => `<div><h3>${t}</h3><div class="choix2"><button type="button" data-r="${k}" data-x="${a[1]}" aria-pressed="${!v === (a[1] === 0)}">${a[0]}</button><button type="button" data-r="${k}" data-x="${b[1]}" aria-pressed="${!v === (b[1] === 0)}">${b[0]}</button></div></div>`;
const FEN = {
  fermer() { dlg.close(); },
  menu() {
    const e = cur(), r = etat.regl;
    ouvrir('Tarot', `${codeBoite()}<div class="pile">
      ${e && e.dernier && e.phase === 'jeu' ? '<button type="button" class="b" data-m="dernier">Revoir le dernier pli</button>' : ''}
      <button type="button" class="b" data-m="feuille">La feuille de marque</button><button type="button" class="b" data-m="valeurs">La valeur des cartes</button><button type="button" class="b" data-m="regles">Les règles</button>
      <button type="button" class="b" data-m="copains">Mon espace joueur</button><button type="button" class="b" data-m="mesParties">Mes parties</button><button type="button" class="b" data-m="stats">Mes statistiques</button><button type="button" class="b" data-m="decor">Le tapis et les cartes</button>${L ? '' : '<button type="button" class="b" data-m="tables">Regarder une partie, voir les parties jouées</button>'}</div>
      ${L && L.d && qui(L.d).length ? `<p class="soft">${quiDit(L.d)}</p>` : ''}
      ${L && L.d && L.d.hote && !L.d.pub ? `<div><h3>Spectateurs</h3><div class="choix2"><button type="button" data-o="vis" data-x="0" aria-pressed="${!L.d.vis}">Non</button><button type="button" data-o="vis" data-x="1" aria-pressed="${!!L.d.vis}">Oui</button></div></div>` : ''}
      ${regarde() ? '' : deuxB('Vitesse du jeu', 'vite', ['Normale', 0], ['Rapide', 1], r.vite)}${deuxB('Bruitages', 'son', ['Activés', 1], ['Coupés', 0], r.son)}
      ${L ? '' : deuxB('Niveau des joueurs ordinateur', 'fort', ['Tranquille', 0], ['Fort', 1], r.fort) + (r.fort ? '<p class="soft petit">Au niveau fort, on joue sans conseil.</p>' : deuxB('Conseils', 'aide', ['Activés', 1], ['Coupés', 0], r.aide !== false))}
      <div class="pile">${L ? (V.etat ? '<button type="button" class="b" data-o="voixQuitter">Quitter la conversation</button>' : '') + '<button type="button" class="b" data-o="quitter">Quitter la table</button>' : '<button type="button" class="b" data-m="robots">Nouvelle partie avec les robots</button><button type="button" class="b" data-o="accueil">Mes amis, la salle : revenir à l’arrivée</button>'}<a class="b" href="belote.html">La belote et la coinche</a><a class="b" href="./">Retour à l’Espace jeux</a></div>
      ${(L ? L.d && L.d.hote && !L.d.pub && L.d.phase === 'jeu' : e) ? '<button type="button" class="raz" data-m="neuve">Réinitialiser</button>' : ''}
      <a class="raz" href="mailto:${COURRIEL}?subject=${encodeURIComponent('Tarot : une idée')}">Proposer une amélioration</a>`);
  },
  dernier() {
    const d = cur() && cur().dernier; if (!d) return;
    ouvrir('Le dernier pli', `<div class="pli4" style="--np:${d.pli.length}">${d.pli.map(x => `<div>${carte(x.c)}${x.j === d.g ? '<b>' + nom(x.j) + '</b>' : nom(x.j)}</div>`).join('')}</div><p class="soft">Pli gagné par ${d.g === 0 && vousJoue() ? 'vous' : nom(d.g)}. Les cartes sont dans l’ordre où elles ont été jouées.</p>`);
  },
  feuille() {
    const e = cur(); if (!e || !e.donnes.length) { ouvrir('La feuille de marque', '<p class="soft">Aucune donne n’est encore comptée.</p>'); return; }
    const S = Array(e.n).fill(0), c2 = { 1: 'P', 2: 'G', 4: 'GS', 6: 'GC' };
    ouvrir('La feuille de marque', `<table class="compte feuilleT"><thead><tr><th>Donne</th>${S.map((_, j) => `<th>${court(j, e.n > 4 ? 6 : 8)}</th>`).join('')}</tr></thead><tbody>${e.donnes.map((d, i) => `<tr><td>${i + 1}. ${c2[d.c]} ${d.fait ? '✓' : '✗'}</td>${d.x.map((x, j) => { S[j] += x; return `<td class="${j === d.p ? 'pr' : ''}">${S[j] < 0 ? '−' : ''}${Math.abs(S[j])}</td>`; }).join('')}</tr>`).join('')}</tbody></table>
      <p class="soft petit">P : petite, G : garde, GS : garde sans, GC : garde contre. ✓ réussie, ✗ chutée. Le preneur est en gras. Partie en ${e.nd} donnes.</p>`);
  },
  valeurs() {
    const t = L => `<table>${L.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</table>`;
    ouvrir('La valeur des cartes', `<div class="valeurs"><div><h3>Les cartes</h3>${t([['Bout', '4,5'], ['Roi', '4,5'], ['Dame', '3,5'], ['Cavalier', '2,5'], ['Valet', '1,5'], ['Les autres', '0,5']])}</div><div><h3>Il faut au preneur</h3>${t([['Sans bout', '56'], ['1 bout', '51'], ['2 bouts', '41'], ['3 bouts', '36']])}</div></div><div class="bouts">${['A01', 'A21', 'EX'].map(c => carte(c)).join('')}</div><p class="soft">Les trois bouts : le 1 d’atout (le Petit), le 21 et l’Excuse. Il y a 91 points dans le jeu. Ordre des couleurs, de la plus forte à la plus faible : roi, dame, cavalier, valet, puis 10 à 1.</p>`);
  },
  regles() {
    ouvrir('Les règles du tarot', `<p><b>Le but.</b> Un joueur, le preneur, joue contre tous les autres. Il doit faire un nombre de points qui dépend de ses bouts : 56 sans bout, 51 avec un, 41 avec deux, 36 avec les trois.</p>
      <p><b>Le jeu.</b> 78 cartes : 21 atouts, l’Excuse, et quatre couleurs de 14 cartes, avec un cavalier entre le valet et la dame. À 3, chacun reçoit 24 cartes ; à 4, 18 ; à 5, 15. Le reste forme le chien.</p>
      <p><b>Les enchères.</b> Chacun parle une fois : passe, petite, garde, garde sans, garde contre. Il faut monter. Avec une petite ou une garde, le preneur montre le chien, le prend et écarte autant de cartes, sans roi ni bout. Garde sans : le chien reste caché mais compte pour lui. Garde contre : il compte pour la défense.</p>
      <p><b>À 5.</b> Le preneur appelle un roi. Celui qui l’a joue avec lui, en secret, jusqu’à ce que la carte paraisse. Personne ne peut commencer le premier pli dans la couleur appelée, sauf avec la carte appelée.</p>
      <p><b>Jouer.</b> On fournit la couleur demandée. Si on n’en a pas, on coupe à l’atout, et on monte sur l’atout déjà posé quand on peut. Sans couleur ni atout, on joue ce qu’on veut. L’Excuse se joue quand on veut : elle ne prend pas le pli, mais on la garde. Les cartes permises se soulèvent toutes seules.</p>
      <p><b>Compter.</b> 25 points, plus l’écart avec le contrat, multipliés par 1 (petite), 2 (garde), 4 (garde sans) ou 6 (garde contre). Chaque défenseur les gagne ou les perd ; le preneur les compte contre chacun. À 5, le preneur compte double et son partenaire simple.</p>
      <p><b>Les primes.</b> Petit au bout (le 1 d’atout dans le dernier pli) : 10 points, multipliés comme le contrat. Poignée, 20, 30 ou 40 points selon le nombre d’atouts montrés, pour le camp qui gagne la donne. Chelem (tous les plis) : 400 annoncé, 200 sinon, 200 de moins s’il est annoncé et manqué.</p>
      <p><b>Le Petit sec.</b> Celui qui n’a que le Petit comme atout, sans l’Excuse, annule la donne. Si personne ne prend, on redonne.</p>
      <p><b>La partie.</b> Chacun donne une, deux ou trois fois. Le plus haut score gagne.</p>
      <button type="button" class="b" data-m="valeurs">La valeur des cartes</button>
      <p class="soft petit">Règlement de la Fédération française de tarot. Cartes : « tarot nouveau » de Grimaud, 1898, domaine public. Source : gallica.bnf.fr, Bibliothèque nationale de France.</p>`);
  },
  stats() {
    const S = etat.stats, h = etat.hist, g = h.filter(x => x.r === 1).length, pc = (a, b) => a + (b ? ' (' + Math.round(a * 100 / b) + ' %)' : ''), l = (a, b) => `<tr><td>${a}</td><td>${b}</td></tr>`;
    ouvrir('Mes statistiques', `<div class="valeurs" style="grid-template-columns:1fr"><table><tbody>${l('Parties terminées (40 dernières)', h.length)}${l('Parties gagnées', pc(g, h.length))}${l('Donnes jouées', nb(S.d))}${l('Fois preneur', nb(S.pr))}${l('Contrats réussis', pc(S.ok, S.pr))}${l('Gardes réussies', nb(S.ga))}${l('Petits au bout', nb(S.pb))}${l('Poignées montrées', nb(S.po))}${l('Chelems', nb(S.ch))}${l('Meilleure donne', sg(S.best) || '0')}</tbody></table></div><p class="soft petit">Comptées sur cet appareil, contre l’ordinateur comme à plusieurs.</p>`);
  },
  mesParties() { const h = etat.hist; ouvrir('Mes parties', h.length ? `<ul class="tables">${h.map(x => `<li><div><b>${x.r === 1 ? 'Gagnée' : x.r + 'e sur ' + x.s.length}</b>, ${sg(x.s[0]) || '0'} en ${x.nd} donnes<br><span class="soft petit">${quand(x.t)} · ${{ seul: 'contre les robots', amis: 'entre amis', salle: 'dans la salle' }[x.m] || ''} · avec ${x.noms.map(esc).join(', ')}</span></div></li>`).join('')}</ul>` : '<p class="soft">Pas encore de partie terminée.</p>'); },
  decor() { const r = etat.regl, L1 = (k, V2) => V2.map(x => `<button type="button" data-r="${k}" data-x="${x[0]}" aria-pressed="${r[k] === x[0]}"><i class="pastille-c ${k}-${x[0]}"></i>${x[1]}</button>`).join(''); ouvrir('Le tapis et les cartes', `<div class="apercu">${carte('A21')}<div class="c dosc"></div>${carte('C14')}</div><div><h3>Le tapis</h3><div class="choix2 choix4">${L1('tapis', [['vert', 'Vert'], ['bleu', 'Bleu'], ['bordeaux', 'Bordeaux'], ['gris', 'Gris']])}</div></div><div><h3>Le dos des cartes</h3><div class="choix2 choix4">${L1('dos', [['rouge', 'Bordeaux'], ['bleu', 'Bleu'], ['vert', 'Vert'], ['noir', 'Noir']])}</div></div>`); },
  async classement(quoi) {
    const T = 'Le classement du tarot'; quoi = quoi === 't' ? 't' : 'm';
    if (!FEN.clt || Date.now() - FEN.clt.t > 20000) { ouvrir(T, '<p class="soft">Un instant…</p>'); try { const r = await fetch(HTTPT + '/classement?id=' + monId()), d = await r.json(); if (!r.ok || !d.m) throw 0; FEN.clt = { d, t: Date.now() }; } catch (x) { ouvrir(T, '<p>Le classement arrive bientôt : le serveur de jeu ne le donne pas encore.</p>'); return; } if (!dlg.open) return; }
    const d = FEN.clt.d, L2 = d[quoi], mois = new Date(d.mois + '-15').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }), med = ['', '🥇', '🥈', '🥉'];
    const puce = g => (g === undefined ? '' : ` <i class="grade g${g}">${GR[g]}</i>`), f = d.defi, moi = d.moi;
    const suite = moi && moi.seuils && moi.gr < 3 ? `encore ${nb(moi.seuils[moi.gr + 1] - moi.p)} point${moi.seuils[moi.gr + 1] - moi.p > 1 ? 's' : ''} pour devenir ${GR[moi.gr + 1]}` : 'le plus haut grade';
    ouvrir(T, `${f ? `<div class="defi${f.ok ? ' ok' : ''}"><span>Défi de la semaine</span><b>${esc(f.t)}</b><div class="barre"><u style="width:${Math.round(100 * f.n / f.but)}%"></u></div><small>${f.ok ? 'Réussi : ' + f.bonus + ' points gagnés. Un nouveau défi arrive lundi.' : f.n + ' sur ' + f.but + ' · ' + f.bonus + ' points à gagner, jusqu’à dimanche soir'}</small></div>` : ''}
      ${moi && moi.seuils ? `<p class="mongrade">Votre grade :${puce(moi.gr)} <span class="soft petit">${nb(moi.p)} point${moi.p > 1 ? 's' : ''} depuis le début, ${suite}.</span></p>` : ''}
      <div class="choix2"><button type="button" data-o="clt" data-x="m" aria-pressed="${quoi === 'm'}">${maj(mois)}</button><button type="button" data-o="clt" data-x="t" aria-pressed="${quoi === 't'}">Depuis le début</button></div>
      ${L2.length ? `<table class="compte clt"><thead><tr><th>Joueur</th><th>Parties</th><th>Gagnées</th><th>Points</th></tr></thead><tbody>${L2.map(x => `<tr class="${x.moi ? 'moi' : ''}"><td><span class="rang">${med[x.r] || x.r}</span> ${x.c && !x.moi ? `<button type="button" class="lienJ" data-o="fiche" data-x="${x.c}">${esc(x.n)}</button>` : esc(x.n)}${x.moi ? ' (vous)' : ''}${puce(x.gr)}</td><td>${x.j}</td><td>${x.g}</td><td><b>${nb(x.p)}</b></td></tr>`).join('')}</tbody></table>` : '<p class="soft">Personne n’est encore classé' + (quoi === 'm' ? ' ce mois-ci' : '') + '. Jouez une partie à plusieurs pour ouvrir le tableau.</p>'}
      <p class="soft petit">1 point par partie finie à plusieurs, 3 de plus pour une victoire, 10 parties comptées par jour, 5 points pour le défi de la semaine. Les grades suivent les points gagnés depuis le début : Apprenti, Habitué à 20 points, As du tapis à 60, Roi du tarot à 150. Les parties contre l’ordinateur ne comptent pas. Les pseudos sont masqués. Le tarot a son classement à lui, à part de la belote.</p>`);
  },
  /* Avec les robots : combien de joueurs, combien de donnes. */
  robots() {
    const r = etat.regl, b = (k, v, t) => `<button type="button" data-o="solo" data-k="${k}" data-x="${v}" aria-pressed="${r[k] === v}">${t}</button>`;
    ouvrir('Jouer avec les robots', `<div><h3>Combien de joueurs ?</h3><div class="choix2 trois">${[3, 4, 5].map(v => b('n', v, 'À ' + v)).join('')}</div><p class="soft petit">${{ 3: '24 cartes chacun. Seul contre deux.', 4: '18 cartes chacun. Le jeu classique, seul contre trois.', 5: '15 cartes chacun. Le preneur appelle un roi : deux contre trois.' }[r.n]}</p></div>
      <div><h3>Longueur de la partie</h3><div class="choix2 trois">${[1, 2, 3].map(v => b('tours', v, v * r.n + ' donnes')).join('')}</div></div>
      ${deuxB('Niveau des robots', 'fortR', ['Tranquille', 0], ['Fort', 1], r.fort)}
      ${etat.e && etat.e.phase !== 'finPartie' ? '<p class="soft petit">La partie en cours sera remplacée.</p>' : ''}<button type="button" class="b or" data-o="jouerSolo">Commencer</button><button type="button" class="raz" data-m="regles">Les règles du tarot</button>`);
  },
  /* La salle : vingt-quatre tables ouvertes. Leurs noms viennent du jeu et du village. */
  nomT: n => 'Table ' + (['Excuse', 'Petit', 'Vingt-et-un', 'Cavalier', 'Chien', 'Poignée', 'Chelem', 'Garde', 'Roi', 'Dame', 'Valet', 'Écart', 'Bouquet', 'Pique', 'Cœur', 'Carreau', 'Trèfle', 'Atout', 'Couronne', 'Lanterne', 'Tonneau', 'Moulin', 'Clocher', 'Lavoir'][n - 1] || n),
  async salle(vite) {
    if (!dlg.open || !$('#salle')) ouvrir('La salle de tarot', '<p class="soft">Un instant…</p>'); let d = vite === true ? FEN.salleD : null;
    if (!d) try { const r = await fetch(HTTPT + '/tables?id=' + monId()); d = await r.json(); if (!r.ok || !d.salle) throw 0; } catch (x) { ouvrir('La salle de tarot', '<p>Le serveur de jeu ne répond pas. Réessayez dans un instant.</p>'); return; }
    if (!dlg.open) return; FEN.salleD = d;
    const F = FEN.salleF || (FEN.salleF = { n: 0, q: -1 }), nbj = x => x.noms.filter(Boolean).length, ordre = x => (x.jeu ? 1 : nbj(x) ? 0 : 2);
    const vus = d.salle.filter(x => (F.n ? x.nj === F.n : x.jeu || nbj(x) > 0) && (F.q < 0 || +x.q === F.q)).sort((a, b) => ordre(a) - ordre(b) || a.n - b.n), sel = vus.find(x => x.n === FEN.salleN) || null, sorte = x => (x.q ? 'sans robot' : 'avec robots');
    const amisA = x => (x.am ? x.noms.filter((v, k) => v && x.am[k]) : []);
    const ligne = x => `<button type="button" class="ligneT" data-o="salleChoisir" data-x="${x.n}" aria-pressed="${!!sel && x.n === sel.n}"><span><b>${FEN.nomT(x.n).slice(6)}</b>${amisA(x).length ? '<small class="amiLa">' + amisA(x).map(esc).join(', ') + (amisA(x).length > 1 ? ' sont là' : ' est là') + '</small>' : ''}${x.jeu ? '<small>donne ' + Math.min(x.donne, x.nd) + ' sur ' + x.nd + '</small>' : ''}</span><span>À ${x.nj}<small>${sorte(x)}</small></span><span>${x.jeu ? 'En cours' : (x.nj - nbj(x)) + ' / ' + x.nj + '<small>' + (x.nj - nbj(x) === 1 ? 'libre' : 'libres') + '</small>'}</span></button>`;
    const f = (k, v, t) => `<button type="button" data-o="salleFiltre" data-k="${k}" data-x="${v}" aria-pressed="${F[k] === v}">${t}</button>`, haut = $('#salle') ? dlg.scrollTop : 0, n = sel ? nbj(sel) : 0;
    const detail = !sel ? '' : `<div class="salleV" id="salleV"><div class="tapisMini">${sel.noms.map((v, k) => v && sel.cs && sel.cs[k] && sel.moi !== k ? `<button type="button" class="sg q-${PLACES[sel.nj][k]} pris" data-o="fiche" data-x="${sel.cs[k]}">${esc(v)}</button>` : `<span class="sg q-${PLACES[sel.nj][k]}${v ? ' pris' : ''}${sel.moi === k ? ' moi' : ''}">${v ? esc(v) : sel.jeu ? 'robot' : 'libre'}</span>`).join('')}<b>${FEN.nomT(sel.n)}<br>à ${sel.nj} joueurs<br>${sorte(sel)}</b></div>
      <p class="petit soft">${sel.jeu ? 'Partie en cours.' : n ? (n > 1 ? n + ' joueurs attendent.' : '1 joueur attend.') : 'Personne pour l’instant : asseyez-vous le premier.'} ${sel.jeu ? '' : sel.q ? 'La partie démarre quand les ' + sel.nj + ' places sont prises.' : 'La partie démarre une demi-minute après le premier assis ; les robots prennent les places vides.'} ${sel.nj} donnes : chacun donne une fois.</p>
      ${sel.jeu ? `<button type="button" class="b" data-o="regarder" data-x="${esc(sel.oeil)}">Regarder la partie</button>` : n >= sel.nj ? '<button type="button" class="b" disabled>Table complète</button>' : `<button type="button" class="b or" data-o="salleAsseoir" data-x="${sel.n}">S’asseoir à la ${FEN.nomT(sel.n).replace('Table', 'table')}</button>`}</div>`;
    ouvrir('La salle de tarot', `<div class="choix2 trois choix4">${f('n', 0, 'Occupées')}${f('n', 3, 'À 3')}${f('n', 4, 'À 4')}${f('n', 5, 'À 5')}</div><div class="choix2 trois">${f('q', -1, 'Toutes')}${f('q', 0, 'Avec robots')}${f('q', 1, 'Sans robot')}</div>
      <div class="salleT" id="salle"><div class="ligneT tete" aria-hidden="true"><span>Table</span><span>Jeu</span><span>Places</span></div>${vus.map(x => ligne(x) + (sel && x.n === sel.n ? detail : '')).join('') || '<p class="soft" style="text-align:center;padding:14px 6px">Personne à table pour l’instant. Touchez <b>À 3</b>, <b>À 4</b> ou <b>À 5</b> pour choisir une table et vous asseoir le premier.</p>'}</div>
      <p class="soft petit">Ici, on se parle avec les expressions toutes prêtes. Les pseudos sont masqués, sauf ceux de vos amis.</p><button type="button" class="b" data-o="creer">Créer ma table privée, sur invitation</button>`);
    dlg.scrollTop = haut; if (FEN.salleVa) { FEN.salleVa = false; const v = $('#salleV'); if (v) v.scrollIntoView({ block: 'nearest' }); }
    clearTimeout(FEN.salleT); FEN.salleT = setTimeout(() => { if (dlg.open && $('#salle')) FEN.salle(); }, 5000);
  },
  async tables() {
    ouvrir('Les tables de tarot', '<p class="soft">Un instant…</p>'); let d; try { const r = await fetch(HTTPT + '/tables'); d = await r.json(); if (!r.ok || !d.cours) throw 0; } catch (x) { ouvrir('Les tables de tarot', '<p>Le serveur de jeu ne répond pas. Réessayez dans un instant.</p>'); return; } if (!dlg.open) return;
    const ligne = (x, fin) => `<li><div>${x.noms.map((n, k) => `<b>${n ? esc(n) : 'robot'}</b> ${sg(x.scores[k] || 0) || '0'}`).join('<br>')}<br><span class="soft petit">${x.pub ? 'Dans la salle' : 'Entre amis'}${fin ? ' · ' + quand(x.t) : ' · donne ' + x.donne + ' sur ' + x.nd}</span></div>${fin ? '' : `<button type="button" class="b" data-o="regarder" data-x="${esc(x.oeil)}">Regarder</button>`}</li>`;
    ouvrir('Les tables de tarot', `<h3>En ce moment</h3>${d.cours.length ? `<ul class="tables">${d.cours.map(x => ligne(x)).join('')}</ul>` : '<p class="soft">Aucune table à regarder pour le moment. Les parties de la salle y sont toujours ; une table entre amis y est si celui qui l’a créée le veut bien.</p>'}<h3>Dernières parties jouées</h3>${d.faites.length ? `<ul class="tables">${d.faites.slice(0, 20).map(x => ligne(x, true)).join('')}</ul>` : '<p class="soft">Pas encore de partie terminée.</p>'}<p class="soft petit">Les pseudos sont masqués. Un spectateur voit les cartes jouées, jamais les mains.</p><button type="button" class="b" data-m="tables">Actualiser</button>`);
  },
  poignee(c) {
    const p = T.poignee(cur(), 0); ouvrir(POI[p.k] + ' !', `<p>Vous avez ${p.cartes.length} atouts à montrer. ${T.PRIMES[p.k]} points iront au camp qui gagne la donne, le vôtre ou l’autre.</p><div class="poiC">${trier(p.cartes).map(x => carte(x)).join('')}</div><div class="pile"><button type="button" class="b or" data-o="poiOui" data-x="${c}">Montrer ma poignée</button><button type="button" class="b" data-o="poiNon" data-x="${c}">Jouer sans la montrer</button></div>`);
  },
  voix() {
    ouvrir('Se parler pendant la partie', `<p>Activez votre micro pour parler avec les autres joueurs de la table. Vous entendrez ceux qui ont activé le leur.</p><p class="soft">La voix va directement d’un joueur à l’autre. Elle n’est ni enregistrée ni écoutée. Vous coupez votre micro quand vous voulez, avec le même bouton.</p><div class="pile"><button type="button" class="b or" data-o="voixEntrer">Activer mon micro</button><button type="button" class="b" data-m="fermer">Pas maintenant</button></div>`);
  },
  neuve() { ouvrir('Tout remettre à zéro ?', `<p>La partie en cours est abandonnée et les scores repartent de zéro${L ? ', pour toute la table' : ''}. Une nouvelle partie commence.</p><div class="pile"><button type="button" class="b pri" data-m="oui-neuve">Oui, recommencer</button><button type="button" class="b" data-m="fermer">Non, je continue</button></div>`); },
  'oui-neuve'() { dlg.close(); if (L) envoyer({ a: 'raz' }); else { voile.hidden = true; lancer(true); } }
};

/* ---------- le conseil, contre l'ordinateur au niveau tranquille ---------- */
function conseil() {
  const e = cur(), a = attente && attente.t; if (!aideOk() || !e || !a) return;
  if (a === 'carte') { const c = T.choisir(e, 0, rng, { mondes: 50, ms: 350 }); document.querySelectorAll('#main .conseil').forEach(x => x.classList.remove('conseil')); const b = document.querySelector(`#main [data-c="${c}"]`); if (b) b.classList.add('conseil'); toast('Conseil : ' + motCarte(c)); }
  else if (a === 'enchere') { const x = String(T.parler(e, 0)); toast(x === 'passe' || x === '0' ? 'Conseil : passez, la main est trop juste.' : 'Conseil : ' + UNE_C[x] + '.'); }
  else if (a === 'appel') toast('Conseil : appelez ' + leRoi(T.choisirAppel(e)) + '.');
  else if (a === 'ecart') { if (!nbEcart(e)) { toast(T.tenterChelem(e) ? 'Conseil : le chelem est jouable.' : 'Conseil : n’annoncez pas le chelem.'); return; } ec = T.choisirEcart(e).slice(); dCentre(); dMain(); dActions(); toast('Conseil : voici un écart.', 1800); }
}

/* ---------- à plusieurs : une table sur le serveur, rejointe par un lien, un code ou dans la salle ---------- */
const LOCAL = location.hostname === 'localhost', HOTE = LOCAL ? 'localhost:8787' : 'belote-monjaux.clyra-nomads.workers.dev', HTTP = (LOCAL ? 'http://' : 'https://') + HOTE, HTTPT = HTTP + '/tarot', WSS = (LOCAL ? 'ws://' : 'wss://') + HOTE + '/tarot';
/* Cinq expressions et cinq émoticônes, rien d'autre : pas de discussion libre. Une toutes les 12 secondes au plus (le serveur refuse le reste). */
const PHRASES = ['Bonjour !', 'Félicitations !', 'Super !', 'Pas de chance', 'Merci', '👍', '👏', '😂', '😮', '😢', 'Ça ragoune !', 'Accélère !']; let tDit = 0;
const monId = () => { if (!etat.id) { etat.id = Array.from(crypto.getRandomValues(new Uint8Array(20)), x => 'abcdefghijklmnopqrstuvwxyz0123456789'[x % 36]).join(''); sauver(); } return etat.id; };
const lien = code => location.origin + location.pathname + '#t=' + code;
const envoyer = o => { try { L.ws.send(JSON.stringify(o)); } catch (x) {} };
const nomSaisi = () => { const c = $('#nom'); if (c) { etat.nom = c.value.replace(/[<>&"'`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14); sauver(); } return etat.nom || ''; };
let tChrono = 0;
function chrono() {
  clearInterval(tChrono); const aQui = e => (e ? (e.phase === 'encheres' ? e.parle : e.phase === 'appel' || e.phase === 'ecart' ? e.preneur : e.aQui) : 0);
  const pas = () => { const z = $('#compte') || $('#chrono'), s = L ? Math.max(0, Math.ceil((L.fin - Date.now()) / 1000)) : 0; if (!L || !z || document.hidden) return; const txt = z.id === 'compte' ? String(s) : attente || (s > 0 && s <= 20 && !ORDI[aQui(cur())]) ? ' · ' + s + ' s' : ''; if (z.textContent !== txt) z.textContent = txt; z.classList.toggle('presse', z.id === 'chrono' && s <= 10); };
  pas(); tChrono = setInterval(pas, 500);
}
function regarder(oeil) {
  oeil = String(oeil).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8); if (oeil.length !== 8) return;
  quitter(true); jeton++; attente = null; if (dlg.open) dlg.close();
  L = { code: '', oeil, e: null, d: null, file: Promise.resolve(), essais: 0, ferme: false, pose: '', fin: 0 };
  history.replaceState(null, '', '#v=' + oeil); centre.innerHTML = ''; zMain.innerHTML = ''; zAct.innerHTML = '';
  ouvrirVoile('<h2>Un instant…</h2><p class="soft">On vous trouve une chaise près de la table.</p>'); brancher();
}
async function ouvrirTable(nj) {
  if (nj && !etat.nom) { FEN.pseudo(nj); return; }
  try { const r = await fetch(HTTPT + (nj ? '/hasard/' + nj : '/creer?n=4'), { method: 'POST' }), d = await r.json(); if (!r.ok || !d.code) throw 0; if (dlg.open) dlg.close(); rejoindre(d.code, true); }
  catch (x) { toast('Le serveur de jeu ne répond pas. Réessayez dans un instant.'); }
}
async function rejoindre(code, sur) {
  code = String(code).toUpperCase().replace(/[^A-Z0-9]/g, ''); if (code.length !== 6) { toast('Le code a 6 lettres ou chiffres.'); return; }
  if (!sur) { try { const r = await fetch(HTTPT + '/t/' + code); if (r.status === 404) { history.replaceState(null, '', location.pathname); if (etat.table && etat.table.code === code) { etat.table = null; sauver(); } toast('Cette table n’existe plus.'); if (!L) revenir(); return; } } catch (x) { toast('Le serveur de jeu ne répond pas. Réessayez dans un instant.'); if (!L) revenir(); return; } }
  quitter(true); jeton++; attente = null; if (dlg.open) dlg.close();
  L = { code, e: null, d: null, file: Promise.resolve(), essais: 0, ferme: false, pose: '', fin: 0 };
  history.replaceState(null, '', '#t=' + code); centre.innerHTML = ''; zMain.innerHTML = ''; zAct.innerHTML = '';
  ouvrirVoile('<h2>Un instant…</h2><p class="soft">On vous installe à la table.</p>'); brancher();
}
function brancher() {
  const l = L, ws = new WebSocket(`${WSS}${l.oeil ? '/v/' + l.oeil : '/t/' + l.code}?id=${monId()}&nom=${encodeURIComponent(etat.nom || '')}&img=${imgOk(etat.img)}`); l.ws = ws;
  ws.onopen = () => { l.essais = 0; l.vie = Date.now(); Object.keys(V.pcs).forEach(voixFermer); try { ws.send('ping'); } catch (x) {} };
  ws.onmessage = m => { if (L !== l) return; l.vie = Date.now(); if (m.data === 'pong') { l.bat = true; return; } if (l.perdu) { l.perdu = 0; reseau(''); if (l.d && l.d.assis) toast('Vous êtes de retour à la table.'); } let d; try { d = JSON.parse(m.data); } catch (x) { return; } l.file = l.file.then(() => traiter(l, d)).catch(x => { if (LOCAL) console.error('traiter', x && x.stack); }); };
  ws.onclose = () => {
    if (L !== l || l.ferme || l.ws !== ws) return; const n = ++l.essais; if (l.d && !l.perdu) l.perdu = Date.now();
    /* Tunnel, ascenseur, téléphone en veille : on réessaie pendant dix minutes, la place reste gardée et l'ordinateur joue en attendant. */
    if ((l.d && Date.now() - l.perdu > 600000) || (!l.d && n > 2)) { reseau(''); quitter(true); toast(l.d ? 'La connexion est perdue.' : l.oeil ? 'Cette partie est terminée.' : 'Impossible de rejoindre cette table.'); revenir(); return; }
    if (l.d) reseau(l.d.assis && l.e ? 'Connexion perdue. On vous reconnecte… L’ordinateur joue pour vous en attendant, votre place est gardée.' : 'Connexion perdue. On vous reconnecte…');
    if (l.code && n % 3 === 0) fetch(HTTPT + '/t/' + l.code).then(r => { if (r.status === 404 && L === l) { quitter(true); etat.table = null; sauver(); toast('Cette table n’existe plus.'); revenir(); } }).catch(() => {});
    clearTimeout(l.tRe); l.tRe = setTimeout(() => { if (L === l && !l.ferme) brancher(); }, Math.min(5000, 600 * n));
  };
}
/* Le bandeau « connexion perdue », et tout ce qui relance la connexion sans attendre : le réseau qui revient, la page qui revient devant, une connexion muette depuis 25 secondes. */
function reseau(t) { let z = $('#reseau'); if (!t) { if (z) z.remove(); return; } if (!z) { z = document.createElement('div'); z.id = 'reseau'; z.setAttribute('role', 'status'); document.body.appendChild(z); } z.textContent = t; }
function relancer() { const l = L; if (!l || l.ferme || !l.ws) return; if (l.ws.readyState === 1 || l.ws.readyState === 0) return; clearTimeout(l.tRe); brancher(); }
function couper(l) { const ws = l.ws, f = ws.onclose; ws.onclose = null; try { ws.close(); } catch (x) {} if (f) f(); }
addEventListener('online', relancer); addEventListener('pageshow', relancer);
document.addEventListener('visibilitychange', () => { if (document.hidden) return; const l = L; if (l && l.ws && l.ws.readyState === 1 && l.bat && Date.now() - l.vie > 15000) couper(l); else relancer(); });
addEventListener('offline', () => { const l = L; if (l && l.d && l.ws && l.ws.readyState === 1) couper(l); });
setInterval(() => { const l = L; if (!l || l.ferme || !l.ws || l.ws.readyState !== 1) return; if (l.bat && Date.now() - l.vie > 25000) { couper(l); return; } try { l.ws.send('ping'); } catch (x) {} }, 10000);
function quitter(silence) {
  if (!L) return; const l = L; voixQuitter(true); l.ferme = true; clearInterval(tChrono); clearTimeout(l.tRe); reseau(''); if (!silence && etat.table) { etat.table = null; sauver(); }
  try { if (!silence) l.ws.send(JSON.stringify({ a: 'lever' })); l.ws.close(); } catch (x) {}
  L = null; attente = null; $('#bVoix').hidden = true; $('#idT').hidden = true; NOMS = SOLO.slice(); ORDI = [0, 1, 1, 1, 1]; LOIN = [0, 0, 0, 0, 0]; history.replaceState(null, '', location.pathname);
}
function revenir() { if (dlg.open) dlg.close(); voile.hidden = true; accueil(); }
function inviter() {
  const u = lien(L.code), t = 'Viens jouer au tarot avec moi ! Table ' + L.code;
  if (navigator.share) navigator.share({ title: 'Tarot', text: t, url: u }).catch(() => {});
  else if (navigator.clipboard) navigator.clipboard.writeText(u).then(() => toast('Lien copié : collez-le dans un message.'), () => toast(u));
  else toast(u);
}
/* Le code de la table entre amis, toujours au même endroit : au salon et dans le menu, avec de quoi le copier ou envoyer le lien. */
const codeBoite = () => { const c = L && L.d && !L.d.pub && !L.d.spec && (L.d.code || L.code); return c ? `<div class="codeT"><span>Code de la table</span><b>${esc(c)}</b><div class="choix2"><button type="button" data-o="copierCode">Copier le code</button><button type="button" data-o="inviter">Envoyer le lien</button></div><p class="soft petit">Vos amis tapent ce code dans « Jouer entre amis », ou ouvrent le lien.</p></div>` : ''; };
/* Pendant la partie, une petite mention « ID : CODE » en haut du tapis : un appui ouvre de quoi le copier ou l'envoyer. */
function idMaj() { const b = $('#idT'); if (!b) return; const d = L && L.d, c = d && !d.pub && !d.spec && d.phase === 'jeu' && (d.code || L.code); b.hidden = !c; if (c && b._c !== c) { b._c = c; b.textContent = 'ID : ' + c; b.setAttribute('aria-label', 'Code de la table : ' + c + '. Appuyer pour le partager'); } }
/* La salle d'attente : qui est assis où, et le lien à envoyer. Dessinée une fois, puis seules les places changent (pour ne pas effacer le prénom en cours de frappe). */
function salon() {
  const d = L.d, n = d.places.filter(Boolean).length, moi = d.places.findIndex(x => x && x.moi);
  dScore(); dSieges(); centre.innerHTML = ''; zMain.innerHTML = ''; zAct.innerHTML = ''; zAct.dataset.h = '';
  if (!$('#salon')) ouvrirVoile(`<div id="salon" class="pile"><h2>${d.pub ? FEN.nomT(d.salle) : d.chez ? 'La table de ' + esc(d.chez) : 'Table ' + esc(d.code)}</h2><p class="soft" id="sExp"></p>
    ${d.pub ? '' : `${codeBoite()}`}
    <div id="sPlaces"></div><div id="sBas" class="pile"></div></div>`);
  const place = k => { const x = d.places[k]; return d.pub ? `<span class="pl${x ? (x.moi ? ' moi' : '') : ' vide'}">${x ? esc(x.nom) + (x.moi ? ' (vous)' : '') : 'Libre'}</span>` : `<button type="button" class="pl" data-o="asseoir" data-s="${k}" aria-pressed="${!!(x && x.moi)}" ${x && !x.moi ? 'disabled' : ''}>${x ? esc(x.nom) + (x.moi ? ' (vous)' : '') + (d.voix[k] ? MIC(d.voix[k] === 2) : '') : 'S’asseoir ici'}</button>`; };
  const h1 = d.pub ? (d.plein ? 'On attend que les ' + d.n + ' places soient prises : la partie démarre aussitôt.<b id="compte" hidden></b>' : 'La partie commence dans <b id="compte"></b> secondes. Les robots prennent les places vides.') : d.chez ? 'Ici, on discute de vive voix entre amis, assis ou non, et on lance une partie quand on veut.' : 'Envoyez le lien à vos amis, puis choisissez chacun une place.';
  const z = $('#sExp'); if (z.dataset.h !== h1) { z.dataset.h = h1; z.innerHTML = h1; }
  $('#sPlaces').innerHTML = `<div class="choix2">${d.places.map((_, k) => place(k)).join('')}</div>`;
  const op = (k, v, t, on) => `<button type="button" data-o="reg" data-k="${k}" data-x="${v}" aria-pressed="${on}">${t}</button>`;
  $('#sBas').innerHTML = (d.pub ? `<p class="soft petit">Tarot à ${d.n}, ${d.n * d.tours} donnes.</p>` : (R => (R.length ? `<p class="soft" id="sDebout"><b>Dans le salon, pas encore assis :</b> ${R.map(x => (x ? esc(x) : 'un visiteur')).join(', ')}${specV(d) ? ' · ' + specV(d) + (specV(d) > 1 ? ' micros ouverts' : ' micro ouvert') : ''}</p>` : ''))(qui(d)) + voixSalon()
    + (d.hote ? `<div><h3>Combien de joueurs ?</h3><div class="choix2 trois">${[3, 4, 5].map(v => op('n', v, 'À ' + v, d.n === v)).join('')}</div></div><div><h3>Longueur de la partie</h3><div class="choix2 trois">${[1, 2, 3].map(v => op('tours', v, v * d.n + ' donnes', d.tours === v)).join('')}</div></div>` : `<p class="soft petit">Tarot à ${d.n}, ${d.n * d.tours} donnes.</p>`)
    + `<p class="soft">${n < 2 ? 'Il faut être au moins 2. Les robots prennent les places vides.' : n < d.n ? `Vous êtes ${n} : ${d.n - n > 1 ? d.n - n + ' robots complètent' : 'un robot complète'} la table, ou attendez vos amis.` : 'La table est complète.'}</p>`
    + (moi < 0 ? '' : d.hote ? `<button type="button" class="b ${n > 1 ? 'or' : ''}" data-o="lancer" ${n > 1 ? '' : 'disabled'}>Lancer la partie</button>` : '<p><b>En attente du lancement de la partie…</b></p>')
    + (moi < 0 ? '' : d.hote ? `<div><h3>Spectateurs</h3><div class="choix2"><button type="button" data-o="vis" data-x="0" aria-pressed="${!d.vis}">Non</button><button type="button" data-o="vis" data-x="1" aria-pressed="${!!d.vis}">Oui</button></div><p class="soft petit">Avec « Oui », tout le monde peut regarder la table. Les spectateurs voient vos prénoms et les cartes jouées, jamais les mains.</p></div>` : d.vis ? '<p class="soft petit">Cette table est ouverte aux spectateurs.</p>' : ''))
    + '<button type="button" class="raz" data-o="quitter">Quitter la table</button>';
  L.fin = Date.now() + d.reste; chrono();
}
/* Un message du serveur : on montre ce qui vient de se passer, puis l'état d'arrivée. */
async function traiter(l, d) {
  if (L !== l) return;
  if (d.t === 'dit') { dire(d.j, PHRASES[d.n] || '', 2300); const b = $('#s' + d.j + ' .bulle'); if (b) b.classList.toggle('emo', d.n >= 5 && d.n < 10); return; }
  if (d.t === 'refus') { toast('Il y a déjà plus de joueurs assis que de places à cette table.'); return; }
  if (d.t === 'rtc') { voixRecu(d); return; }
  if (d.t === 'dehors') { quitter(false); revenir(); toast('L’hôte de la table vous a retiré des spectateurs.', 5000); return; }
  if (d.t === 'voixPleine') { voixQuitter(true); voixSuivre(); toast('Quatre spectateurs parlent déjà : attendez qu’une place se libère.'); return; }
  if (d.t !== 'etat') return;
  let nouvelle = false; const note = (t, ms) => { nouvelle = true; toast(t, ms); };
  if (l.d && l.d.assis && d.assis && l.d.phase === 'jeu' && d.phase === 'jeu' && l.d.moi === d.moi && l.d.n === d.n) for (let j = 1; j < d.n; j++) { const a = l.d.noms[j], b = d.noms[j]; if (!a.ordi && b.ordi) note(a.nom + ' a quitté la table : l’ordinateur prend sa place.', 4000); else if (!a.ordi && !b.ordi && a.la && !b.la) note(b.nom + ' a perdu la connexion : l’ordinateur joue en attendant.', 4000); else if (!a.ordi && !b.ordi && !a.la && b.la) note(b.nom + ' est de retour.'); else if (a.ordi && !b.ordi) note(b.nom + ' prend la place de l’ordinateur.'); }
  const finie = d.e && d.e.phase === 'finPartie';
  if (l.code && d.assis && !finie) { if (!etat.table || etat.table.code !== l.code || Date.now() - etat.table.t > 60000) { etat.table = { code: l.code, t: Date.now() }; sauver(); } } else if (l.code && etat.table && etat.table.code === l.code && finie) { etat.table = null; sauver(); }
  const avant = l.e, ev = d.ev || [], e = d.e || null, vif = () => L === l; l.d = d; attente = null; if ($('#sonT') && dlg.open) FEN.son();
  { const R = qui(d), av = l.regards || []; if (d.phase === 'jeu' && !nouvelle && l.regards) { const k = av.slice(), neufs = R.filter(n => { const i = k.indexOf(n); if (i < 0) return true; k.splice(i, 1); return false; }); if (neufs.length) toast(neufs.length === 1 ? (neufs[0] || 'Un visiteur') + ' regarde la partie.' : neufs.length + ' spectateurs de plus regardent la partie.'); } l.regards = R; const ns = d.voix.slice(5).filter(x => x).length; if (d.assis && d.phase === 'jeu' && ns > (l.vspec || 0)) toast('Un spectateur a ouvert son micro. Pour ne pas l’entendre, touchez l’œil en haut du tapis.'); l.vspec = ns; }
  d.vocal = true; dYeux(); voixSuivre();
  NOMS = d.noms.map((x, j) => (j === 0 && d.assis ? 'Vous' : x.nom)); ORDI = d.noms.map(x => (x.ordi ? 1 : 0)); LOIN = d.noms.map(x => (!x.ordi && !x.la ? 1 : 0));
  if (d.phase === 'salon' || !e) { l.e = null; salon(); return; }
  /* Partie neuve à plusieurs : seul le premier joueur assis la signale, pour ne la compter qu'une fois. */
  if (d.assis && (avant ? avant.phase === 'finPartie' && !finie : $('#salon')) && d.places.findIndex(Boolean) === d.places.findIndex(x => x && x.moi)) compteJeu(d.pub ? 'salle' : 'amis');
  if ($('#salon')) { voile.hidden = true; voile.innerHTML = ''; }
  const jeEcarte = avant && avant.phase === 'ecart' && e.phase === 'ecart' && e.preneur === 0 && ec.length && ev.length === 0;
  l.e = e; if (e.phase !== 'finDonne' && e.phase !== 'finPartie') voile.hidden = true;
  const c = ev.find(x => x.t === 'carte'), pose = !!c && l.pose === c.c; l.pose = '';
  if (!avant || !ev.length) { if (jeEcarte) { dSieges(); } else toutDessiner(); } else { await scene(e, ev, vif, pose); if (!vif()) return; if (!ev.some(x => x.t === 'pli') && e.phase === 'jeu' && centre.querySelectorAll('.c').length !== e.pli.length) dCentre(); dSieges(); dScore(); if (e.phase !== 'jeu' && e.phase !== 'finDonne' && e.phase !== 'finPartie') dCentre(); }
  armer(l, jeEcarte);
}
/* Ce que le joueur peut faire maintenant */
function armer(l, garderEcart) {
  const e = l.e, d = l.d; l.fin = Date.now() + d.reste; const envoi = (t, o) => { attente = { t, ok: x => { attente = null; envoyer(o(x)); dActions(); } }; };
  if (e.phase === 'finPartie') { dMain(); dActions(); finPartie(); return; }
  if (e.phase === 'finDonne') {
    if (l.bilan !== e.donnes.length || voile.hidden) { l.bilan = e.donnes.length; ouvrirVoile(bilanHtml(e, d.assis)); }
    attente = { t: 'suite', ok: () => envoyer({ a: 'suite' }) }; dMain(); dActions(); if (d.assis) compteSuite(() => Math.ceil((l.fin - Date.now()) / 1000)); return;
  }
  if (!$('#prendre')) voile.hidden = true;
  if (d.assis) {
    if (e.phase === 'encheres' && e.parle === 0) envoi('enchere', x => ({ a: 'enchere', x }));
    else if (e.phase === 'appel' && e.preneur === 0) envoi('appel', x => ({ a: 'appel', x }));
    else if (e.phase === 'ecart' && e.preneur === 0) { envoi('ecart', r => ({ a: 'ecart', x: r.x, ch: r.ch })); if (!garderEcart) { ec = []; chelem = false; } dCentre(); }
    else if (e.phase === 'jeu' && e.aQui === 0 && e.pli.length < e.n) {
      attente = { t: 'carte', ok: r => { attente = null; l.pose = r.c; if (!r.po) poser(0, r.c, true); else l.pose = ''; const b = document.querySelector(`#main [data-c="${r.c}"]`); if (b) b.remove(); zMain.classList.remove('choix'); dActions(); envoyer({ a: 'carte', x: r.c, po: !!r.po }); } };
      if (seule(e)) { const a = attente, c = seule(e); setTimeout(() => { if (attente === a && L === l) a.ok({ c }); }, 650); }
    }
    const tic = [e.phase, e.donnes.length, e.nb, e.pli.length].join(); if (attente && l.tic !== tic) { l.tic = tic; son.tour(); }
  }
  if (!d.assis && !d.pub && !d.spec && !l.vuPlaces && d.noms.some(x => x.ordi)) { l.vuPlaces = true; FEN.places(); }
  dMain(); dActions(); chrono();
}
Object.assign(FEN, {
  copains(frais) {
    const T = 'Mon espace joueur';
    if (!etat.ami || !AM) {
      if (etat.ami) { ouvrir(T, '<p class="soft">Un instant…</p>'); amisAppel().then(d => { if (!dlg.open) return; if (AM || !etat.ami) FEN.copains(true); else ouvrir(T, '<p>Le serveur de jeu ne répond pas. Réessayez dans un instant.</p>'); }); return; }
      ouvrir(T, `<p>Choisissez votre pseudo : il est à vous seul. Vos amis vous ajoutent en le tapant, vous voient en ligne et vous rejoignent d’un toucher.</p>
        <form class="pile" id="fAmis"><label class="champ"><span>Mon pseudo</span><input type="text" id="nom" maxlength="14" autocomplete="nickname" autocapitalize="words" value="${esc(etat.nom || '')}"></label><button class="b or">Créer mon espace joueur</button></form>
        <button type="button" class="raz" data-m="reprendre">J’ai déjà un espace joueur sur un autre appareil</button>
        ${choixImg()}
        <p class="soft petit">Pas de mot de passe, pas d’adresse e-mail. Le site garde votre pseudo, votre liste d’amis et l’heure de votre dernier passage. Un bouton efface tout, quand vous voulez.</p>`); return;
    }
    /* La liste affichée peut dater : on la relit en l'ouvrant. */
    if (frais !== true) { const v = JSON.stringify(AM); amisAppel().then(() => { if (dlg.open && $('#amis') && AM && JSON.stringify(AM) !== v && !($('#pseudoAmi') && $('#pseudoAmi').value && document.activeElement === $('#pseudoAmi'))) FEN.copains(true); }); }
    const a = AM, etatDe = x => (/^T-S/.test(x.table) && x.table.length < 6 ? 'Au tarot, à la ' + FEN.nomT(+x.table.slice(3)).replace('Table', 'table') : x.table ? (x.table.startsWith('T-') ? 'À une table de tarot' : 'À une table de belote') : x.salle ? 'Dans la salle de belote' + (x.jeu ? ', en pleine partie' : '') : x.la ? 'En ligne' : 'Absent');
    ouvrir(T, `<div id="amis" class="pile">
      <div class="moncode"><span>Mon pseudo<b>${esc(a.nom)}</b></span><span id="monGrade" class="soft petit"></span></div>
      ${a.unique === false ? '<p class="alerte">Un autre joueur porte déjà ce pseudo. Changez le vôtre ci-dessous pour que vos amis vous trouvent.</p>' : ''}
      ${a.dem.length ? `<div><h3>${a.dem.length > 1 ? 'Demandes reçues' : 'Demande reçue'}</h3><ul class="tables">${a.dem.map(x => `<li><div><b>${esc(x.n)}</b><br><span class="soft petit">veut être votre ami</span></div><span class="deux"><button type="button" class="b or" data-o="amiOui" data-x="${x.c}">Accepter</button><button type="button" class="b" data-o="amiNon" data-x="${x.c}">Refuser</button></span></li>`).join('')}</ul></div>` : ''}
      <div><h3>${a.amis.length ? 'Mes amis' : 'Pas encore d’ami'}</h3>${a.amis.length ? `<ul class="tables">${a.amis.map(x => `<li><div><button type="button" class="lienJ" data-o="fiche" data-x="${x.c}"><b><i class="pt${x.la ? ' la' : ''}"></i>${esc(x.n)}</b></button><br><span class="soft petit">${etatDe(x)}</span></div><span class="deux">${x.table && x.table !== maTable() ? `<button type="button" class="b or" data-o="amiTable" data-x="${x.table}">Rejoindre</button>` : x.salle && !x.jeu && !x.plein && !maTable() ? `<button type="button" class="b or" data-o="amiBelote" data-x="${x.salle}">Rejoindre</button>` : x.la && maTable() && !x.table && !x.salle ? `<button type="button" class="b" data-o="amiInviter" data-x="${x.c}">Inviter</button>` : ''}<button type="button" class="b mince" data-o="amiRetirerDemande" data-x="${x.c}" data-n="${esc(x.n)}" aria-label="Retirer ${esc(x.n)} de mes amis">×</button></span></li>`).join('')}</ul>` : '<p class="soft">Tapez le pseudo d’un ami ci-dessous, ou envoyez-lui une invitation. Dès qu’il accepte, vous vous voyez en ligne.</p>'}</div>
      <form class="ajout" id="fAmi"><label class="champ"><span>Ajouter un ami : son pseudo</span><input type="text" id="pseudoAmi" maxlength="14" autocomplete="off" autocapitalize="words" spellcheck="false" placeholder="Son pseudo"></label><button class="b">Inviter</button></form>
      <button type="button" class="b" data-o="amiLien">Envoyer une invitation par message</button>
      ${a.env ? `<p class="soft petit">${a.env > 1 ? a.env + ' invitations envoyées attendent' : 'Une invitation envoyée attend'} une réponse.</p>` : ''}
      <p class="soft petit">Vos amis voient à quelle table vous êtes et peuvent vous y rejoindre. Assis à une table, vous pouvez inviter un ami en ligne : l’invitation s’affiche chez lui. Touchez un pseudo pour voir sa fiche.</p>
      ${choixImg()}
      <div id="trophees"></div>
      <div class="rang3"><button type="button" class="raz" data-m="pseudo2">Changer de pseudo</button><button type="button" class="raz" data-o="amiSecret">Relier un appareil</button><button type="button" class="raz" data-m="amiEffacer">Tout effacer</button></div></div>`);
    fetch(HTTPT + '/classement?id=' + monId()).then(x => x.json()).then(c => { const z = $('#monGrade'), t = $('#trophees'), m = c && c.moi; if (!m) return; if (z) z.innerHTML = `<span class="grade g${m.gr}">${GR[m.gr]}</span> ${nb(m.p)} point${m.p > 1 ? 's' : ''}`;
      if (t && m.j !== undefined) { m.per = m.j - m.g; const pal = n => (n >= 1000 ? nb(n) : String(n)), F = x => { const v = m[x[0]] || 0, ok = x[2].filter(p => v >= p).length, suiv = x[2][ok]; return `<li class="${ok ? 'ok' : ''}${x[3] ? ' bof' : ''}"><div><b>${x[1]}</b><em>${nb(v)}</em></div><div class="pal">${x[2].map(p => `<i class="${v >= p ? 'on' : ''}">${pal(p)}</i>`).join('')}</div><span>${suiv ? 'Prochain trophée à ' + nb(suiv) : 'Tous les trophées gagnés !'}</span></li>`; };
        const tot = TROPHEES.reduce((a, x) => a + x[2].length, 0), eus = TROPHEES.reduce((a, x) => a + x[2].filter(p => (m[x[0]] || 0) >= p).length, 0);
        t.innerHTML = `<h3>Mes trophées <span class="soft petit">${eus} sur ${tot}</span></h3><p class="soft petit">${m.j ? 'Victoires : ' + Math.round(100 * m.g / m.j) + ' % (' + nb(m.g) + ' gagnée' + (m.g > 1 ? 's' : '') + ', ' + nb(m.per) + ' perdue' + (m.per > 1 ? 's' : '') + ').' : 'Le premier trophée se gagne à 100.'} Seules les parties à plusieurs comptent.</p><ul class="trophees">${TROPHEES.filter(x => !x[3]).map(F).join('')}</ul><h3 class="bofs">Les trophées dont on se passerait</h3><ul class="trophees">${TROPHEES.filter(x => x[3]).map(F).join('')}</ul>`; } }).catch(() => {});
  },
  reprendre() { ouvrir('Relier cet appareil', `<p>Sur l’appareil où vous avez déjà votre espace, ouvrez « Mon espace joueur », puis « Relier un appareil » : il affiche votre code secret.</p><form class="pile" id="fReprendre"><label class="champ"><span>Mon pseudo</span><input type="text" id="rPseudo" maxlength="14" autocomplete="nickname"></label><label class="champ"><span>Le code secret</span><input type="text" id="rSecret" maxlength="10" autocomplete="off" autocapitalize="characters" spellcheck="false"></label><button class="b or">Relier cet appareil</button></form><button type="button" class="raz" data-m="copains">Retour</button>`); },
  /* « Modifier mon pseudo » : avec un espace joueur, le serveur vérifie qu'il est libre ; sans, il ne change que sur cet appareil. Un changement par 24 heures, le premier étant libre. */
  pseudoM() {
    if (etat.ami) { if (AM) FEN.pseudo2(); else amisAppel().then(() => (AM ? FEN.pseudo2() : toast('Le serveur de jeu ne répond pas. Réessayez dans un instant.'))); return; }
    const reste = etat.nomLe ? 86400000 - (Date.now() - etat.nomLe) : 0;
    if (reste > 0) { const h = Math.ceil(reste / 3600000); ouvrir('Modifier mon pseudo', `<p>Vous avez changé de pseudo il y a moins de 24 heures.</p><p class="soft">Prochain changement possible dans ${h} heure${h > 1 ? 's' : ''}.</p>`); return; }
    ouvrir('Modifier mon pseudo', `<form class="pile" id="fPseudoL"><label class="champ"><span>Mon pseudo</span><input type="text" id="nomL" maxlength="14" autocomplete="nickname" autocapitalize="words" value="${esc(etat.nom || '')}"></label><p class="avertP"><b>Attention :</b> après ce changement, vous ne pourrez plus modifier votre pseudo pendant 24 heures.</p><button class="b or">Enregistrer</button></form>${etat.nomAuto ? '<p class="soft petit">Ce pseudo a été tiré au hasard à votre arrivée.</p>' : ''}`);
  },
  pseudo2() { ouvrir('Changer de pseudo', `<form class="pile" id="fPseudo2"><label class="champ"><span>Mon nouveau pseudo</span><input type="text" id="nom" maxlength="14" autocomplete="nickname" autocapitalize="words" value="${esc(AM ? AM.nom : '')}"></label><p class="avertP"><b>Attention :</b> après ce changement, vous ne pourrez plus modifier votre pseudo pendant 24 heures.</p><button class="b or">Enregistrer</button></form><p class="soft petit">Vos amis vous verront sous ce nouveau pseudo. S’il est déjà pris, vous gardez l’ancien.</p><button type="button" class="raz" data-m="copains">Retour</button>`); },
  amiEffacer() { ouvrir('Tout effacer ?', '<p>Votre pseudo et votre liste d’amis sont effacés du site. Vos amis ne vous verront plus, et votre pseudo redevient libre.</p><div class="pile"><button type="button" class="b pri" data-o="amiEffacerOui">Oui, tout effacer</button><button type="button" class="b" data-m="copains">Non, je garde</button></div>'); },
  /* La fiche d'un joueur, au tarot : grade, statistiques, trophées gagnés, et de quoi le demander en ami. Pas de message privé. */
  async fiche(c) {
    ouvrir('Fiche du joueur', '<p class="soft">Un instant…</p>'); let d = null;
    try { const [r, s] = await Promise.all([fetch(HTTP + '/amis', { method: 'POST', body: JSON.stringify({ id: monId(), op: 'fiche', code: c }) }).then(x => x.json()), fetch(HTTPT + '/fiche?c=' + encodeURIComponent(c)).then(x => x.json())]); if (r.fiche && s.gr !== undefined) { d = r; for (const k of ['gr', 'p', 'j', 'g', 'ct', 'cu', 'ga', 'gs', 'pb', 'po', 'cm']) d.fiche[k] = s[k] || 0; } } catch (x) {}
    if (!dlg.open) return; const m = d && d.fiche; if (!m) { ouvrir('Fiche du joueur', '<p>Cette fiche n’est pas disponible pour l’instant.</p>'); return; }
    m.per = m.j - m.g; const eus = TROPHEES.map(x => [x, x[2].filter(p => (m[x[0]] || 0) >= p)]).filter(y => y[1].length), st = (t, v) => `<span><b>${nb(v)}</b>${t}</span>`;
    ouvrir('Fiche du joueur', `<div class="ficheJ pile"><div class="moncode"><span>${m.ami ? 'Votre ami' : m.moi ? 'Vous' : 'Joueur'}<b>${esc(m.n)}</b></span><span class="soft petit"><span class="grade g${m.gr}">${GR[m.gr]}</span> ${nb(m.p)} point${m.p > 1 ? 's' : ''}</span></div>
      <div class="stats">${st('parties', m.j)}${st('gagnées', m.g)}${st('% de victoires', m.j ? Math.round(100 * m.g / m.j) : 0)}${st('contrats réussis', m.ct)}${st('petits au bout', m.pb)}${st('poignées', m.po)}</div>
      <div><h3>Trophées</h3>${eus.length ? `<ul class="tables">${eus.map(y => `<li><div><b>${y[0][1]}</b><br><span class="soft petit">palier ${nb(y[1][y[1].length - 1])} atteint</span></div></li>`).join('')}</ul>` : '<p class="soft petit">Pas encore de trophée : le premier se gagne à 100 parties, ou dès un chelem.</p>'}</div>
      ${m.moi ? '' : m.ami ? '<p class="soft">Vous êtes amis.</p><button type="button" class="b or" data-o="chez" data-x="' + m.c + '">Aller à sa table</button>' : m.env ? '<p class="soft">Demande d’ami envoyée : elle attend sa réponse.</p>' : !etat.ami ? '<button type="button" class="b or" data-m="copains">Créer mon espace joueur pour le demander en ami</button>' : m.dem ? `<button type="button" class="b or" data-o="amiOui" data-x="${m.c}">Accepter sa demande d’ami</button>` : `<button type="button" class="b or" data-o="ficheAmi" data-x="${m.c}">Demander en ami</button>`}
      ${m.ami || m.moi ? '' : '<p class="soft petit">Son pseudo reste masqué tant que vous n’êtes pas amis. Seules les parties de tarot à plusieurs comptent.</p>'}</div>`);
  },
  /* Les petits interrupteurs de la table : mon micro, ce que j'écoute, et pour l'hôte qui peut regarder. */
  son() {
    if (!L || !L.d) return; const d = L.d, R = qui(d), vp = voixPossible(), sp = d.vocal && !d.pub && d.voix.length > 5, hote = d.hote && !d.pub && d.vis !== undefined;
    const I = (o, on, t, s) => `<button type="button" class="inter" role="switch" aria-checked="${!!on}" data-o="${o}"><span><b>${t}</b>${s ? `<small>${s}</small>` : ''}</span><i></i></button>`;
    ouvrir('Le son à la table', `<div id="sonT" class="pile">
      ${vp ? I('sonMic', V.etat === 1, 'Mon micro', V.etat === 1 && voixGel() ? 'Coupé d’office pendant les enchères' : V.etat === 1 ? 'Les autres vous entendent' : V.etat === 2 ? 'Coupé : vous entendez toujours les autres' : 'Activez-le pour parler avec la table') : ''}
      ${vp && V.etat ? I('sonTable', !etat.regl.sansTable, 'Écouter la table', 'Ce réglage ne vaut que pour vous') : ''}
      ${vp && V.etat && sp ? I('specSon', !etat.regl.sansSpec, 'Écouter les spectateurs', 'Ceux qui sont venus par le lien de la table') : ''}
      ${hote ? I('sonVis', d.vis, 'Accepter les spectateurs', d.vis ? 'La table est dans la liste « Regarder une partie »' : 'Personne ne peut venir regarder par la liste') : ''}
      ${R.length ? `<h3>Qui regarde ?</h3><ul class="tables">${specListe()}</ul>` : ''}
      ${vp && V.etat ? '<button type="button" class="lienJ" data-o="voixQuitter">Quitter la conversation</button>' : ''}
      ${!vp && !hote && !R.length ? '<p class="soft">La voix n’existe qu’aux tables entre amis. Ici, on se parle avec les expressions.</p>' : ''}</div>`);
  },
  code() { const h = codeBoite(); if (h) ouvrir('Inviter à cette table', h); },
  image() { ouvrir('Mon image', choixImg() + '<button type="button" class="b or" data-m="fermer">C’est bon</button>'); },
  trophees() { FEN.copains(); let n = 0; const t = setInterval(() => { const z = $('#trophees'); if (z && z.children.length) { z.scrollIntoView({ block: 'start' }); clearInterval(t); } else if (++n > 20) clearInterval(t); }, 200); },
  rejoindre() {
    ouvrir('Jouer entre amis', `<button type="button" class="b or" data-o="chez">Ouvrir ma table</button><p class="soft petit">Votre table de tarot à vous, toujours la même : vos amis y entrent d’un toucher, depuis « Amis », sans code. On y discute de vive voix, puis on joue quand on veut.</p><button type="button" class="b" data-o="creer">Créer une table et inviter par lien ou par code</button><form class="pile" id="fCode"><label class="champ"><span>Un ami vous a donné un code ? Tapez-le ici</span><input type="text" id="code" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABC234"></label><button class="b or">Rejoindre la table</button></form>
      <p class="soft">Ni amis ni code sous la main ? Jouez tout de suite avec ceux qui attendent dans la salle.</p><div class="choix2 trois">${[3, 4, 5].map(n => `<button type="button" data-o="hasard" data-x="${n}">À ${n}</button>`).join('')}</div>`);
  },
  yeux() { if (!L || !L.d) return; const R = qui(L.d); ouvrir('Qui regarde ?', R.length ? `<ul class="tables">${specListe()}</ul><p class="soft petit">Un spectateur voit les cartes jouées, jamais les mains. Il ne peut pas jouer.${L.d.vocal && !L.d.pub && L.d.voix.length > 5 ? ' À cette table entre amis, ceux qui sont venus par le lien de la table peuvent parler s’ils ouvrent leur micro.' : ''}</p>${L.d.vocal && !L.d.pub && L.d.voix.length > 5 ? `<button type="button" class="b" data-o="specSon">${etat.regl.sansSpec ? 'Réentendre les spectateurs' : 'Couper la voix des spectateurs'}</button><p class="soft petit">${etat.regl.sansSpec ? 'Vous n’entendez plus les spectateurs. Les autres joueurs les entendent encore.' : 'Ce réglage ne vaut que pour vous.'}</p>` : ''}` : '<p class="soft">Personne ne regarde pour le moment.</p>'); },
  pseudo(nj) { FEN.nj = nj; ouvrir('Votre pseudo', `<p class="soft">Les autres joueurs le verront. Un prénom ou un surnom suffit.</p><form class="pile" id="fPseudo"><label class="champ"><span>Pseudo</span><input type="text" id="nom" maxlength="14" autocomplete="nickname" autocapitalize="words" value="${esc(etat.nom || '')}"></label><button class="b or">M’asseoir</button></form>`); },
  dire() { const sec = Math.ceil((tDit + 12000 - Date.now()) / 1000), bt = (p, i) => `<button type="button" data-p="${i}">${p}</button>`; ouvrir('Dire quelque chose', `<div class="dits">${[0, 1, 2, 3, 4, 10, 11].map(i => bt(PHRASES[i], i)).join('')}</div><div class="emos">${PHRASES.slice(5, 10).map((p, i) => bt(p, i + 5)).join('')}</div>${sec > 0 ? '<p class="soft petit">Un instant : une expression toutes les 12 secondes.</p>' : ''}`); },
  places() {
    const d = L && L.d; if (!d) return;
    ouvrir('La partie a commencé', `<div id="prendre" class="pile"><p>Vous pouvez regarder, ou prendre la place d’un robot.</p>
      <div class="choix2">${d.places.map((x, k) => (x ? '' : `<button type="button" data-o="asseoir" data-s="${k}">Place ${k + 1}, libre</button>`)).join('')}</div><button type="button" class="b" data-m="fermer">Regarder la partie</button></div>`);
  }
});
/* ---------- se parler de vive voix, à une table entre amis ----------
   La voix va directement d'un joueur à l'autre (WebRTC) ; le serveur de jeu ne fait que mettre en relation. Rien n'est enregistré. */
const MIC = m => `<svg class="mic${m ? ' muet' : ''}" viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11a6.500 6.500 0 0 0 13 0M12 17.500V21"/>${m ? '<path d="M4 4l16 16"/>' : ''}</svg>`;
const V = { etat: 0, flux: null, pcs: {} };
const GLACE = { iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }, { urls: 'stun:stun.l.google.com:19302' }] };
const moiV = d => (d.moi >= 0 ? d.moi : d.poste >= 5 ? d.poste : -1), specV = d => d.voix.slice(5).filter(x => x).length;
const voixPossible = () => !!(L && L.d && L.d.vocal && !L.d.pub && (L.d.assis || (L.d.voix.length > 5 && !L.oeil && !L.d.spec)) && window.RTCPeerConnection && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
/* Qui parle ? On écoute le volume de chaque voix cinq fois par seconde et on entoure de vert celui qui parle. Rien n'est gardé. */
const PAR = { ctx: null, an: {}, t: 0 };
function parEcoute(k, flux) {
  try { const A = window.AudioContext || window.webkitAudioContext; if (!A || !flux) return; parStop(k, true); PAR.ctx = PAR.ctx || new A(); if (PAR.ctx.state !== 'running') PAR.ctx.resume();
    const s = PAR.ctx.createMediaStreamSource(flux), an = PAR.ctx.createAnalyser(); an.fftSize = 256; s.connect(an); PAR.an[k] = { s, an, buf: new Uint8Array(128), n: 0 }; if (!PAR.t) PAR.t = setInterval(parTic, 200); } catch (x) {}
}
function parStop(k, garde) { const p = PAR.an[k]; if (p) { try { p.s.disconnect(); } catch (x) {} delete PAR.an[k]; } if (!garde && !Object.keys(PAR.an).length && PAR.t) { clearInterval(PAR.t); PAR.t = 0; parTic(); } }
function parTic() {
  const d = L && L.d, me = d ? moiV(d) : -1, n = d ? d.n : 4, S = Array(n).fill(0); let spec = 0;
  for (const k in PAR.an) { const p = PAR.an[k]; p.an.getByteTimeDomainData(p.buf); let q = 0; for (let i = 0; i < 128; i++) { const x = (p.buf[i] - 128) / 128; q += x * x; }
    p.n = Math.sqrt(q / 128) > 0.02 ? 3 : Math.max(0, p.n - 1); if (!p.n || !d) continue; /* le halo tient un peu plus d'une demi-seconde : il ne clignote pas entre deux mots */
    if (k === 'moi') { if (me >= 0 && me < 5) S[0] = 1; else spec = 1; } else if (+k >= 5) spec = 1; else S[me >= 0 && me < 5 ? (+k - me + n) % n : +k] = 1; }
  for (let j = 0; j < n; j++) { const z = $('#s' + j); if (z) z.classList.toggle('parleV', !!S[j]); const b = $('#sPlaces [data-s="' + (me >= 0 && me < 5 ? (j + me) % n : j) + '"]'); if (b) b.classList.toggle('parleV', !!S[j]); } const ds = $('#sDebout'); if (ds) ds.classList.toggle('parleV', !!spec); const y = $('#yeux'); if (y) y.classList.toggle('parleV', !!spec);
}
function voixFermer(k) { const p = V.pcs[k]; if (!p) return; parStop(k); delete V.pcs[k]; try { p.pc.close(); } catch (x) {} p.audio.srcObject = null; p.audio.remove(); }
function voixLien(k, appelle) {
  voixFermer(k);
  const pc = new RTCPeerConnection(GLACE), audio = document.createElement('audio'), p = V.pcs[k] = { pc, audio, file: [], pret: false };
  audio.autoplay = true; audio.playsInline = true; audio.hidden = true; audio.muted = k >= 5 ? !!etat.regl.sansSpec : !!etat.regl.sansTable; document.body.appendChild(audio);
  V.flux.getTracks().forEach(t => pc.addTrack(t, V.flux));
  pc.onicecandidate = e => { if (e.candidate) envoyer({ a: 'rtc', to: k, d: { c: e.candidate } }); };
  pc.ontrack = e => { parEcoute(k, e.streams[0]); audio.srcObject = e.streams[0]; const r = audio.play(); if (r && r.catch) r.catch(() => {}); };
  pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed' && V.pcs[k] === p) { voixFermer(k); const me = L && L.d ? moiV(L.d) : -1; if (!p.refait && me >= 0 && L.d.voix[k] && me < k) { voixLien(k, true).refait = true; } else if (me >= 0 && me < k) toast('La voix ne passe pas avec ' + (k < 5 && me < 5 ? NOMS[(k - me + L.d.n) % L.d.n] : k < 5 ? 'un joueur' : 'un spectateur') + '.'); } };
  if (appelle) pc.createOffer().then(o => pc.setLocalDescription(o)).then(() => envoyer({ a: 'rtc', to: k, d: { s: pc.localDescription } })).catch(() => {});
  return p;
}
async function voixRecu(m) {
  if (!V.etat || !m.d) return; const k = m.de; let p = V.pcs[k];
  try {
    if (m.d.s && m.d.s.type === 'offer') { p = voixLien(k, false); await p.pc.setRemoteDescription(m.d.s); p.pret = true; await p.pc.setLocalDescription(await p.pc.createAnswer()); envoyer({ a: 'rtc', to: k, d: { s: p.pc.localDescription } }); }
    else if (m.d.s && p) { await p.pc.setRemoteDescription(m.d.s); p.pret = true; }
    else if (m.d.c && p) { if (!p.pret) { p.file.push(m.d.c); return; } await p.pc.addIceCandidate(m.d.c); }
    if (p && p.pret) while (p.file.length) await p.pc.addIceCandidate(p.file.shift());
  } catch (x) {}
}
/* À chaque nouvelle de la table : qui a ouvert son micro ? Le plus petit numéro de place appelle l'autre. */
/* Pendant les enchères, personne ne parle : les micros sont coupés d'office, puis rouverts comme ils étaient. */
const voixGel = () => { const e = L && L.d && (L.d.e || L.e); return !!(e && L.d.phase === 'jeu' && e.phase === 'encheres'); };
function voixSuivre() {
  const d = L && L.d, b = $('#bVoix');
  if (V.flux) { const g = voixGel(), on = V.etat === 1 && !g; V.flux.getAudioTracks().forEach(t => { if (t.enabled !== on) t.enabled = on; }); if (V.etat === 1 && !g && V.gel) toast('Micros rouverts.', 2200); V.gel = g; }
  if (V.etat && !voixPossible()) voixQuitter(true);
  if (b) { b.hidden = !voixPossible() || d.phase !== 'jeu'; b.className = 'mini rond' + (V.etat === 1 && !voixGel() ? ' on' : V.etat ? ' muet' : ''); b.innerHTML = MIC(V.etat === 2 || (V.etat === 1 && voixGel())); b.setAttribute('aria-label', V.etat === 1 ? 'Micro ouvert : couper mon micro' : V.etat === 2 ? 'Micro coupé : rouvrir mon micro' : 'Se parler : activer mon micro'); }
  { let g = $('#gelV'); const on = !!(d && d.vocal && !d.pub && d.phase === 'jeu' && voixGel() && (V.etat || d.voix.some(x => x)));
    if (on && !g) { g = document.createElement('p'); g.id = 'gelV'; g.innerHTML = MIC(true) + '<span>Micros coupés<em> pendant les enchères</em></span>'; $('#tapis').appendChild(g); } if (g) g.hidden = !on; }
  idMaj(); outils();
  if (!d || !V.etat) return;
  const me = moiV(d); if (V.moi !== undefined && V.moi !== me && V.moi >= 0 && me >= 0) Object.keys(V.pcs).forEach(voixFermer); /* j'ai changé de place (assis, levé) : les liaisons se refont sous mon nouveau numéro */
  V.moi = me; if ((me < 0 ? 0 : d.voix[me]) !== V.etat) envoyer({ a: 'voix', x: V.etat });
  for (let k = 0; k < d.voix.length; k++) { if (k === me) continue; if (me >= 0 && d.voix[k] && !V.pcs[k] && me < k && d.voix[me]) voixLien(k, true); if (!d.voix[k] && V.pcs[k]) voixFermer(k); }
}
async function voixEntrer() {
  if (!voixPossible()) { toast('La voix ne marche pas sur ce navigateur.'); return; }
  try { V.flux = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
  catch (x) { toast('Le micro est refusé. Autorisez-le dans les réglages du navigateur.'); return; }
  if (!voixPossible()) { V.flux.getTracks().forEach(t => t.stop()); V.flux = null; return; }
  V.etat = 1; parEcoute('moi', V.flux); envoyer({ a: 'voix', x: 1 }); toast('Micro ouvert. Les autres doivent activer le leur pour vous entendre.'); voixSuivre(); if ($('#salon')) salon();
}
function voixMuet() { if (!V.etat) return; V.etat = V.etat === 1 ? 2 : 1; V.flux.getAudioTracks().forEach(t => { t.enabled = V.etat === 1 && !voixGel(); }); envoyer({ a: 'voix', x: V.etat }); toast(V.etat === 1 ? 'Micro ouvert' : 'Micro coupé : vous entendez toujours les autres'); voixSuivre(); if ($('#salon')) salon(); }
function voixQuitter(silence) {
  if (!V.etat) return; V.etat = 0; V.moi = undefined; parStop('moi'); Object.keys(V.pcs).forEach(voixFermer); if (V.flux) V.flux.getTracks().forEach(t => t.stop()); V.flux = null;
  if (!silence && L) { envoyer({ a: 'voix', x: 0 }); voixSuivre(); if ($('#salon')) salon(); }
}
const voixSalon = () => (!voixPossible() ? '' : V.etat ? `<div class="choix2"><button type="button" data-o="voixMuet" aria-pressed="${V.etat === 2}">${V.etat === 2 ? 'Micro coupé' : 'Couper mon micro'}</button><button type="button" data-o="voixQuitter">Quitter la conversation</button></div>` : `<button type="button" class="b" data-o="voixEntrer">${MIC()}Se parler : activer mon micro</button>`);

const specListe = () => { const d = L.d, h = d.hote && !d.pub; return qui(d).map((n, i) => `<li><b>${n ? esc(n) : 'Un visiteur sans pseudo'}</b>${h ? `<button type="button" class="lienJ" data-o="dehors" data-x="${i}">Retirer</button>` : ''}</li>`).join(''); };
const GESTES = {
  async amiSecret() { const d = await amisAppel('secret'); if (!d || !d.secret) { toast('Le serveur de jeu ne répond pas.'); return; } ouvrir('Relier un appareil', `<p>Un autre téléphone, un ordinateur, ou le même téléphone ouvert depuis Snapchat ou Safari : chacun est relié une seule fois. Sur l’autre appareil, ouvrez la belote ou le tarot, « Mon espace joueur », puis « J’ai déjà un espace joueur ». Tapez votre pseudo et ce code secret :</p><div class="moncode"><span>Code secret<b>${esc(d.secret)}</b></span></div><p class="soft petit">Gardez-le pour vous et notez-le : il donne accès à votre espace. Les parties à plusieurs, les points, le grade, les trophées et les amis sont alors les mêmes partout. ${AM && AM.app > 1 ? AM.app + ' appareils sont reliés.' : ''}</p><button type="button" class="b" data-m="copains">Retour</button>`); },
  monImg(d) { etat.img = imgOk(+d.x); sauver(); document.querySelectorAll('.choixAv button').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.x === etat.img))); const a = document.querySelector('.avB .av'); if (a) a.style.backgroundImage = `url(avatars/${etat.img}.webp)`; },
  amiAjouter(d) { if (!etat.ami) { toast('Créez d’abord votre espace joueur, puis invitez-le par son pseudo.', 4500); FEN.copains(); return; } amisAppel('demander', { pseudo: d.x }); const b = document.querySelector(`[data-o=amiAjouter][data-x="${CSS.escape(d.x)}"]`); if (b) b.remove(); },
  amiLien() { if (!AM) return; const u = location.origin + location.pathname + '#ami=' + AM.code, t = 'Rejoins-moi au tarot du bar ! Mon pseudo : ' + AM.nom; if (navigator.share) navigator.share({ title: 'Tarot', text: t, url: u }).catch(() => {}); else if (navigator.clipboard) navigator.clipboard.writeText(t + ' ' + u).then(() => toast('Invitation copiée : collez-la dans un message.'), () => toast(u, 6000)); else toast(u, 6000); },
  async amiOui(d) { await amisAppel('repondre', { code: d.x, ok: true }); FEN.copains(true); }, async amiNon(d) { await amisAppel('repondre', { code: d.x, ok: false }); FEN.copains(true); },
  amiRetirerDemande(d) { ouvrir('Retirer cet ami ?', `<p><b>${esc(d.n || 'Cet ami')}</b> ne sera plus dans votre liste, et vous ne serez plus dans la sienne. Pour redevenir amis, il faudra refaire une demande.</p><div class="pile"><button type="button" class="b pri" data-o="amiRetirer" data-x="${esc(d.x)}">Oui, retirer</button><button type="button" class="b" data-m="copains">Non, je le garde</button></div>`); },
  async amiRetirer(d) { await amisAppel('retirer', { code: d.x }); FEN.copains(true); toast('Retiré de vos amis.'); },
  async amiEffacerOui() { await amisAppel('effacer'); clearInterval(tAmis); etat.ami = false; etat.amiCode = ''; AM = null; sauver(); dlg.close(); amisBadge(); toast('C’est effacé.'); },
  amiTable(d) { const c = String(d.x); if (!c.startsWith('T-')) { location.href = 'belote.html#t=' + c; return; } if (/^T-S\d{1,2}$/.test(c)) { GESTES.salleAsseoir({ x: c.slice(3), ami: 1 }); return; } if (dlg.open) dlg.close(); rejoindre(c.slice(2)); },
  amiBelote(d) { location.href = 'belote.html#s=' + (d.x | 0); }, fiche(d) { FEN.fiche(d.x); },
  async ficheAmi(d) { await amisAppel('demander', { code: d.x }); FEN.fiche(d.x); },
  async amiInviter(d) { if (!maTable()) { toast('Asseyez-vous d’abord à une table.'); return; } await amisAppel('inviter', { code: d.x }); },
  invOui(d) { if (dlg.open) dlg.close(); if (d.t) GESTES.amiTable({ x: d.t }); else if (d.n) GESTES.amiBelote({ x: d.n }); },
  pli() { etat.regl.pli = !etat.regl.pli; sauver(); dPli(); outils(); document.body.classList.remove('deroule'); if (!GRAND.matches) toast(etat.regl.pli ? 'Le dernier pli reste affiché en petit, en haut à droite.' : 'Dernier pli masqué.'); }, pliFermer() { etat.regl.pli = false; sauver(); dPli(); outils(); },
  bruit() { etat.regl.son = !etat.regl.son; sauver(); outils(); son.carte(); }, vitesse() { etat.regl.vite = !etat.regl.vite; sauver(); outils(); },
  solo(d) { etat.regl[d.k] = +d.x; sauver(); FEN.robots(); },
  jouerSolo() { dlg.close(); voile.hidden = true; lancer(); },
  poiOui(d) { dlg.close(); if (attente && attente.t === 'carte') attente.ok({ c: d.x, po: true }); }, poiNon(d) { dlg.close(); if (attente && attente.t === 'carte') attente.ok({ c: d.x }); },
  accueil() { if (dlg.open) dlg.close(); jeton++; attente = null; accueil(); },
  reg(d) { envoyer({ a: 'reg', [d.k]: +d.x }); },
  sonMic() { if (!V.etat) { FEN.voix(); return; } voixMuet(); FEN.son(); },
  sonTable() { etat.regl.sansTable = !etat.regl.sansTable; sauver(); Object.keys(V.pcs).forEach(k => { if (+k < 5) V.pcs[k].audio.muted = !!etat.regl.sansTable; }); FEN.son(); },
  sonVis() { envoyer({ a: 'vis', x: L.d.vis ? 0 : 1 }); },
  dehors(d) { envoyer({ a: 'dehors', x: +d.x }); toast('Ce spectateur ne regarde plus la table.'); },
  async amiSecret() { const d = await amisAppel('secret'); if (!d || !d.secret) { toast('Le serveur de jeu ne répond pas.'); return; } ouvrir('Relier un appareil', `<p>Un autre téléphone, un ordinateur, ou le même téléphone ouvert depuis Snapchat ou Safari : chacun est relié une seule fois. Sur l’autre appareil, ouvrez la belote, « Mon espace joueur », puis « J’ai déjà un espace joueur ». Tapez votre pseudo et ce code secret :</p><div class="moncode"><span>Code secret<b>${esc(d.secret)}</b></span></div><p class="soft petit">Gardez-le pour vous et notez-le : il donne accès à votre espace. Les parties à plusieurs, les points, le grade, les trophées et les amis sont alors les mêmes partout. ${AM && AM.app > 1 ? AM.app + ' appareils sont reliés.' : ''}</p><button type="button" class="b" data-m="copains">Retour</button>`); },
  monImg(d) { etat.img = imgOk(+d.x); sauver(); document.querySelectorAll('.choixAv button').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.x === etat.img))); const a = document.querySelector('.avB .av'); if (a) a.style.backgroundImage = `url(avatars/${etat.img}.webp)`; },
  amiAjouter(d) { if (!etat.ami) { toast('Créez d’abord votre espace joueur, puis invitez-le par son pseudo.', 4500); FEN.copains(); return; } amisAppel('demander', { pseudo: d.x }); const b = document.querySelector(`[data-o=amiAjouter][data-x="${CSS.escape(d.x)}"]`); if (b) b.remove(); },
  amiLien() { if (!AM) return; const u = location.origin + location.pathname + '#ami=' + AM.code, t = 'Rejoins-moi à la belote du bar ! Mon pseudo : ' + AM.nom; if (navigator.share) navigator.share({ title: 'Belote', text: t, url: u }).catch(() => {}); else if (navigator.clipboard) navigator.clipboard.writeText(t + ' ' + u).then(() => toast('Invitation copiée : collez-la dans un message.'), () => toast(u, 6000)); else toast(u, 6000); },
  async amiOui(d) { await amisAppel('repondre', { code: d.x, ok: true }); FEN.copains(true); }, async amiNon(d) { await amisAppel('repondre', { code: d.x, ok: false }); FEN.copains(true); },
  amiRetirerDemande(d) { ouvrir('Retirer cet ami ?', `<p><b>${esc(d.n || 'Cet ami')}</b> ne sera plus dans votre liste, et vous ne serez plus dans la sienne. Pour redevenir amis, il faudra refaire une demande.</p><div class="pile"><button type="button" class="b pri" data-o="amiRetirer" data-x="${esc(d.x)}">Oui, retirer</button><button type="button" class="b" data-m="copains">Non, je le garde</button></div>`); },
  async amiRetirer(d) { await amisAppel('retirer', { code: d.x }); FEN.copains(true); toast('Retiré de vos amis.'); },
  amiTable(d) { if (/^T-/.test(d.x)) { location.href = 'tarot.html#t=' + encodeURIComponent(d.x.slice(2)); return; } /* un ami à une table de tarot : c'est l'écran du tarot qui l'ouvre */ dlg.close(); rejoindre(d.x); },
  fiche(d) { FEN.fiche(d.x); },
  /* Ma table « chez moi », ou celle d'un ami : le serveur en donne le code, toujours le même. */
  async chez(d) {
    if (!etat.ami) { FEN.copains(); toast('Créez d’abord votre espace joueur : votre table y est attachée.', 5000); return; }
    let r = null; try { const x = await fetch(HTTP + '/amis', { method: 'POST', body: JSON.stringify({ id: monId(), op: 'chez', jeu: 'tarot', code: d.x || '' }) }); r = await x.json(); } catch (e) {}
    if (!r || !r.chez) { toast(r && r.erreur === 'ami' ? 'Cette table est réservée à ses amis.' : r && r.erreur === 'espace' ? 'Créez d’abord votre espace joueur.' : 'Le serveur de jeu ne répond pas. Réessayez dans un instant.'); return; }
    if (dlg.open) dlg.close(); rejoindre(r.chez);
  },
  specSon() { etat.regl.sansSpec = !etat.regl.sansSpec; sauver(); Object.keys(V.pcs).forEach(k => { if (+k >= 5) V.pcs[k].audio.muted = !!etat.regl.sansSpec; }); dYeux(); if ($('#sonT')) FEN.son(); else FEN.yeux(); toast(etat.regl.sansSpec ? 'Vous n’entendez plus les spectateurs.' : 'Vous entendez de nouveau les spectateurs.'); },
  micro() { FEN.son(); }, plein() { try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); } catch (x) {} },
  voixEntrer() { if (dlg.open) dlg.close(); voixEntrer(); }, voixMuet() { voixMuet(); if (dlg.open) FEN.menu(); }, voixQuitter() { voixQuitter(false); if (dlg.open) dlg.close(); },
  copierCode() { const c = L && (L.d && L.d.code || L.code); if (!c) return; if (navigator.clipboard) navigator.clipboard.writeText(c).then(() => toast('Code copié : ' + c), () => toast('Le code de la table : ' + c, 6000)); else toast('Le code de la table : ' + c, 6000); },
  creer() { ouvrirTable(0); }, hasard(d) { ouvrirTable(+d.x); }, inviter() { if (L) inviter(); },
  quitter() {
    if (L && L.d && L.d.assis && L.e && L.e.phase !== 'finPartie' && L.d.phase === 'jeu') { ouvrir('Quitter la partie ?', `<p>L’ordinateur prendra votre place jusqu’à la fin. ${L.d.pub ? '' : 'Vous pourrez revenir avec le lien de la table tant que la partie dure.'}</p><div class="pile"><button type="button" class="b or" data-m="fermer">Rester à la table</button><button type="button" class="b" data-o="quitterOui">Quitter la partie</button></div>`); return; }
    quitter(false); revenir();
  },
  quitterOui() { quitter(false); revenir(); },
  retable() { const c = etat.table && etat.table.code; if (c) rejoindre(c); },
  asseoir(d) { const n = nomSaisi(); if (!n) { toast('Écrivez d’abord votre prénom.'); const c = $('#nom'); if (c) c.focus(); return; } envoyer({ a: 'asseoir', s: +d.s, nom: n }); if (dlg.open) dlg.close(); },
  lancer() { envoyer({ a: 'lancer' }); }, regarder(d) { regarder(d.x); },
  salleChoisir(d) { FEN.salleN = FEN.salleN === (d.x | 0) ? 0 : d.x | 0; FEN.salleVa = true; FEN.salle(true); },
  salleFiltre(d) { FEN.salleF[d.k === 'n' ? 'n' : 'q'] = +d.x; FEN.salleN = 0; FEN.salle(true); },
  async salleAsseoir(d) {
    if (!etat.nom) { FEN.pseudo(-d.x); return; }
    try { const r = await fetch(HTTPT + '/salle/' + (d.x | 0), { method: 'POST' }), x = await r.json(); if (x.code) { if (dlg.open) dlg.close(); rejoindre(x.code, true); return; } if (d.ami && x.erreur === 'partie' && x.oeil) { toast('La partie est en cours : vous la regardez.', 3500); regarder(x.oeil); return; } toast(x.erreur === 'partie' ? 'La partie vient de commencer à cette table.' : x.erreur === 'pleine' ? 'Cette table est complète.' : 'Le serveur de jeu ne répond pas. Réessayez dans un instant.'); FEN.salle(); }
    catch (x) { toast('Le serveur de jeu ne répond pas. Réessayez dans un instant.'); }
  },
  clt(d) { FEN.classement(d.x); },
  vis(d) { envoyer({ a: 'vis', x: d.x === '1' ? 1 : 0 }); if (dlg.open) { dlg.close(); toast(d.x === '1' ? 'La table est ouverte aux spectateurs.' : 'La table n’est plus dans la liste.'); } }
};
document.addEventListener('submit', ev => {
  ev.preventDefault();
  if (ev.target.id === 'fCode') rejoindre($('#code').value);
  else if (ev.target.id === 'fAmis') { if (!nomSaisi()) { toast('Écrivez un pseudo.'); return; } amisAppel('entrer').then(async d => { if (!d || !AM) { if (!amisAppel.dit) toast('Le serveur de jeu ne répond pas. Réessayez dans un instant.', 4500); return; } amisVeille(); if (etat.amiCode) { const c = etat.amiCode; etat.amiCode = ''; sauver(); await amisAppel('demander', { code: c }); } FEN.copains(true); }); }
  else if (ev.target.id === 'fAmi') { const c = $('#pseudoAmi').value.trim(); if (c.length < 2) { toast('Écrivez le pseudo de votre ami.'); return; } amisAppel('demander', { pseudo: c }).then(() => FEN.copains(true)); }
  else if (ev.target.id === 'fReprendre') { fetch(HTTP + '/amis', { method: 'POST', body: JSON.stringify({ id: monId(), op: 'reprendre', pseudo: $('#rPseudo').value.trim(), secret: $('#rSecret').value.toUpperCase().replace(/[^A-Z0-9]/g, '') }) }).then(x => (x.status === 429 ? { erreur: 'trop' } : x.json())).then(d => { if (!d || d.erreur || d.absent) { toast(d && d.erreur === 'trop' ? 'Trop d’essais. Réessayez dans une minute.' : d && d.erreur === 'plein' ? ERR.plein : ERR.faux, 4500); return; } AM = d; etat.ami = true; etat.nom = d.nom; sauver(); amisVeille(); amisBadge(); FEN.copains(true); toast('Bon retour, ' + d.nom + ' !'); }).catch(() => toast('Le serveur de jeu ne répond pas.')); }
  else if (ev.target.id === 'fPseudo2') { if (!nomSaisi()) { toast('Écrivez un pseudo.'); return; } amisAppel('entrer').then(d => { if (AM) { if (d && !d.note && etat.nomAuto) etat.nomAuto = 0; etat.nom = AM.nom; sauver(); } if (d && d.note === 'tot') { dlg.close(); accueilMaj(); return; } FEN.copains(true); accueilMaj(); }); }
  else if (ev.target.id === 'fPseudoL') { const n = $('#nomL').value.replace(/[<>&"'`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14); if (n.replace(/[^\p{L}\p{N}]/gu, '').length < 2) { toast('Le pseudo doit avoir au moins 2 lettres ou chiffres.'); return; } if (n !== etat.nom) { etat.nom = n; etat.nomAuto = 0; etat.nomLe = Date.now(); sauver(); toast('C’est noté : vous êtes ' + n + '.'); } dlg.close(); accueilMaj(); }
  else if (ev.target.id === 'fPseudo') { if (!nomSaisi()) { toast('Écrivez un pseudo.'); return; } dlg.close(); const n = FEN.nj || 4; if (n < 0) GESTES.salleAsseoir({ x: -n }); else ouvrirTable(n); }
});
addEventListener('hashchange', () => { const s = /^#t=S(\d{1,2})$/i.exec(location.hash); if (s) { GESTES.amiTable({ x: 'T-S' + s[1] }); return; } const m = /^#t=([A-Za-z0-9]{6})$/.exec(location.hash); if (m && !(L && L.code === m[1].toUpperCase())) rejoindre(m[1]); });
/* ---------- les amis : sans compte. L'appareil a un code ami à donner ; le serveur garde le pseudo, le code, la liste d'amis et l'heure du dernier passage.
   Rien n'est envoyé tant que le joueur n'a pas activé « Mes amis ». ---------- */
let AM = null, tAmis = 0, vuAmis = 0;
/* Les trophées : une famille par chose comptée, des paliers à franchir. Seules les parties à plusieurs comptent, le serveur tient les compteurs. */
const TROPHEES = [
  ['j', 'Parties jouées', [100, 500, 1000, 5000, 10000]], ['g', 'Parties gagnées', [100, 500, 1000, 5000]],
  ['ct', 'Contrats réussis', [100, 500, 1000, 5000]], ['ga', 'Gardes réussies', [100, 500, 1000]], ['gs', 'Gardes sans ou contre réussies', [100, 500]], ['pb', 'Petits au bout', [100, 500]], ['po', 'Poignées montrées', [100, 500]], ['cm', 'Chelems', [1, 10, 100]],
  ['per', 'Parties perdues', [100, 500, 1000], 1], ['cu', 'Contrats chutés', [100, 500], 1]];
const GR = ['Apprenti', 'Habitué', 'As du tapis', 'Roi du tarot'];
const ERR = { plein: 'Trop d’appareils sont déjà reliés à cet espace.', pris: 'Ce pseudo est déjà pris. Choisissez-en un autre.', court: 'Le pseudo doit avoir au moins 2 lettres ou chiffres.', faux: 'Pseudo ou code secret incorrect.' };
const NOTES = { tot: 'Un seul changement de pseudo par 24 heures : vous gardez l’actuel, réessayez demain.', invite: 'Invitation envoyée : elle s’affiche chez lui s’il a le jeu ouvert.', envoye: 'Demande envoyée. Il la verra en ouvrant la belote ou le tarot.', amis: 'C’est fait : vous êtes amis.', inconnu: 'Aucun joueur ne porte ce pseudo. Vérifiez comment il s’écrit.', deja: 'Vous êtes déjà amis.', soi: 'C’est vous !', pris: 'Ce pseudo est déjà pris : vous gardez le vôtre.', plein: 'La liste est pleine (50 amis au plus).' };
const maTable = () => (L && L.code && L.d && L.d.assis ? (L.d.pub ? (L.d.salle ? 'T-S' + L.d.salle : '') : 'T-' + L.code) : ''); /* ce que voient mes amis : T-CODE, table privée ; T-S12, table 12 de la salle */
async function amisAppel(op, x) {
  let d = null;
  try { const r = await fetch(HTTP + '/amis', { method: 'POST', body: JSON.stringify(Object.assign({ id: monId(), op: op || '', nom: etat.nom || '', table: maTable() }, x)) }); amisAppel.dit = false; if (r.status === 429) { amisAppel.dit = true; toast('Trop de demandes d’un coup. Réessayez dans une minute.'); return null; } if (!r.ok) return null; d = await r.json(); } catch (e) { amisAppel.dit = false; return null; }
  if (d && ERR[d.erreur]) { amisAppel.dit = true; toast(d.erreur === 'pris' && op === 'entrer' && !etat.ami ? 'Ce pseudo est déjà pris. Si c’est le vôtre, touchez « J’ai déjà un espace joueur sur un autre appareil ». Sinon, choisissez-en un autre.' : ERR[d.erreur], d.erreur === 'pris' ? 9000 : 4500); return null; }
  if (!d || d.erreur) return null;
  if (d.absent) { AM = null; if (etat.ami) { etat.ami = false; sauver(); } amisBadge(); return d; }
  const avant = AM; AM = d; vuAmis = Date.now(); if (!etat.ami) { etat.ami = true; sauver(); }
  if (d.inv && (d.inv.table || d.inv.salle)) { const i = d.inv, tar = /^T-/.test(i.table || ''); if (L && L.d && L.d.assis && L.d.phase === 'jeu') toast(i.n + ' vous invite à sa table. Retrouvez-le par « Amis » après votre partie.', 6000); else { son.tour && son.tour(); ouvrir('Invitation', `<p><b>${esc(i.n)}</b> vous invite à sa table ${tar ? 'de tarot' : 'de belote'}.</p><div class="pile"><button type="button" class="b or" data-o="invOui" data-t="${esc(i.table || '')}" data-n="${i.salle | 0}">Le rejoindre</button><button type="button" class="b" data-m="fermer">Pas maintenant</button></div>`); } }
  if (d.note === 'tot' && d.attente > 0) { const h = Math.ceil(d.attente / 3600000); toast(`Un seul changement de pseudo par 24 heures. Vous gardez « ${d.nom} » ; prochain changement possible dans ${h} heure${h > 1 ? 's' : ''}.`, 7000); }
  else if (d.note && NOTES[d.note]) toast(NOTES[d.note], 3500);
  else if (avant && !(dlg.open && $('#amis'))) { const n = d.dem.find(a => !avant.dem.some(b => b.c === a.c)), la = d.amis.find(a => a.la && avant.amis.some(b => b.c === a.c && !b.la)); if (n) toast(n.n + ' vous demande en ami. Ouvrez « Mon espace joueur ».', 5000); else if (la) toast(la.n + ' est en ligne.', 3500); }
  amisBadge(); return d;
}
function amisBadge() { const b = $('#bAmis'); if (!b) return; const n = AM ? AM.amis.filter(a => a.la).length : 0, q = AM ? AM.dem.length : 0; b.innerHTML = 'Amis' + (q ? `<i class="pastilleN">${q}</i>` : '') + (n ? `<small>${n} en ligne</small>` : ''); }
function amisVeille() {
  clearInterval(tAmis); if (!etat.ami) return;
  const pas = async () => { if (document.hidden) return; await amisAppel(); if (dlg.open && $('#amis') && !($('#codeAmi') && $('#codeAmi').value && document.activeElement === $('#codeAmi'))) FEN.copains(true); };
  pas(); tAmis = setInterval(pas, 20000); /* assez souvent pour qu'une invitation arrive vite */
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && etat.ami) amisAppel(); });
/* ---------- les gestes ---------- */
document.addEventListener('click', ev => {
  const t = ev.target.closest('button,a'); if (!t) return;
  if (t.id === 'idT') { FEN.code(); return; }
  if (t.id === 'bAide') { conseil(); return; }
  if (t.id === 'bMenu') { const z = $('#outils'); if (LARGE.matches || !z || z.hidden) { FEN.menu(); return; } z.style.top = Math.round($('.haut').getBoundingClientRect().bottom + 6) + 'px'; t.setAttribute('aria-expanded', document.body.classList.toggle('deroule')); return; }
  if (document.body.classList.contains('deroule')) { document.body.classList.remove('deroule'); $('#bMenu').setAttribute('aria-expanded', 'false'); }
  if (t.id === 'score') { FEN.feuille(); return; }
  if (t.id === 'bDernier') { GESTES.pli(); return; }
  if (t.id === 'bVoix') { FEN.son(); return; }
  const d = t.dataset;
  if (d.m && FEN[d.m]) { FEN[d.m](); return; }
  if (d.o && GESTES[d.o]) { GESTES[d.o](d); return; }
  if (d.p && L) { dlg.close(); if (Date.now() - tDit < 12000) { toast('Un instant : une expression toutes les 12 secondes.'); return; } tDit = Date.now(); envoyer({ a: 'dire', n: +d.p }); return; }
  if (d.r === 'tapis' || d.r === 'dos') { etat.regl[d.r] = d.x; sauver(); decor(); FEN.decor(); return; }
  if (d.r === 'fortR') { etat.regl.fort = d.x === '1'; sauver(); FEN.robots(); return; }
  if (d.r) { etat.regl[d.r] = d.x === '1'; sauver(); FEN.menu(); outils(); if (d.r === 'aide' || d.r === 'fort') dActions(); if (d.r === 'son') son.carte(); return; }
  if (d.e && attente) {
    if (d.e === 'chelem') { chelem = !chelem; dActions(); if (chelem) toast('Chelem : vous vous engagez à gagner tous les plis. 400 points si c’est réussi, 200 de moins sinon.', 5000); return; }
    if (d.e === 'ecart') { const e = cur(); if (attente.t === 'ecart' && ec.length === nbEcart(e)) { const x = ec.slice(), ch = chelem; attente.ok({ x, ch }); } return; }
    if (attente.t === 'enchere' || attente.t === 'appel') attente.ok(d.e); return;
  }
  if (d.v) {
    if (d.v === 'suite' && attente && attente.t === 'suite') { voile.hidden = true; attente.ok(); }
    else if (L) { if (d.v !== 'suite') envoyer({ a: 'rejouer' }); } else if (d.v === 'reprendre') tourner(); else if (d.v === 'rejouer') { voile.hidden = true; lancer(true); } return;
  }
  if (d.c && t.closest('#main,#centre')) {
    const e = cur(); if (!e) return;
    if (aEcarter(e)) {
      const n = nbEcart(e); if (ec.includes(d.c)) ec = ec.filter(x => x !== d.c);
      else { const r = T.pourquoiEcart(e.mains[0], n, d.c); if (r) { toast(r); return; } if (ec.length >= n) { toast('Votre écart est complet. Touchez une carte écartée pour la reprendre.'); return; } const x = T.ecartables(e.mains[0], n); if (T.atout(d.c) && ec.filter(T.atout).length >= x.na) { toast('Écartez d’abord vos autres cartes : ' + x.na + ' atout' + (x.na > 1 ? 's' : '') + ' au plus.'); return; } ec.push(d.c); }
      son.carte(); dCentre(); dMain(); dActions(); return;
    }
    if (e.phase !== 'jeu' || !attente || attente.t !== 'carte' || !t.closest('#main')) return;
    const r = T.pourquoi(e, 0, d.c); if (r) { toast(r); return; }
    if (T.poignee(e, 0)) { FEN.poignee(d.c); return; } attente.ok({ c: d.c });
  }
});
dlg.addEventListener('click', ev => { if (ev.target === dlg) dlg.close(); });
dlg.addEventListener('close', toastDehors);
addEventListener('resize', () => { clearTimeout(addEventListener.t); addEventListener.t = setTimeout(dMain, 120); });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
if (LOCAL) window.__tarot = { V, T, get L() { return L; }, get etat() { return etat; }, get attente() { return attente; } }; /* pour les essais */

decor(); robots(false);
const ami = /^#ami=([A-Za-z0-9]{6})$/.exec(location.hash), table = /^#t=([A-Za-z0-9]{6})$/.exec(location.hash), oeil = /^#v=([A-Za-z0-9]{8})$/.exec(location.hash);
const place = /^#t=S(\d{1,2})$/i.exec(location.hash); /* un ami assis dans la salle : on va à sa table */
accueil(); if (place) { history.replaceState(null, '', location.pathname); GESTES.amiTable({ x: 'T-S' + place[1] }); } else if (table) rejoindre(table[1]); else if (oeil) regarder(oeil[1]);
amisVeille();
if (ami) { history.replaceState(null, '', location.pathname); const c = ami[1].toUpperCase(); if (etat.ami) amisAppel('demander', { code: c }).then(() => FEN.copains(true)); else { etat.amiCode = c; sauver(); FEN.copains(true); } }
else if (location.hash === '#amis') { history.replaceState(null, '', location.pathname); FEN.copains(true); }
})();
