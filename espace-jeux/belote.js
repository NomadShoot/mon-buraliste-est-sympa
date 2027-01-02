/* La table de belote : un joueur (en bas) avec un partenaire et deux adversaires ordinateur.
   Les règles et les joueurs ordinateur sont dans belote-moteur.js. Tout reste sur l'appareil : rien n'est envoyé en ligne. */
(() => {
'use strict';
const B = window.Belote, D2 = window.BeloteDeux, $ = s => document.querySelector(s);
/* La belote à deux (belote-deux.js) : le joueur en bas, l'adversaire en face, à la place du partenaire. Les règles comptent les sièges 0 et 1 ; à l'écran ce sont les sièges 0 et 2. */
const X = e => !!e && e.jeu === 'deux', M = e => (X(e) ? D2 : B);
const CLE = 'monjaux-belote', COURRIEL = 'contact@monburalisteestsympa.fr';
/* Contre l'ordinateur, les trois autres joueurs changent de prénom à chaque nouvelle partie (pas pour une revanche). */
const PRENOMS = ['Marcel', 'Ginette', 'Lucien', 'Le Pélican', 'Simone', 'Raymond', 'Josiane', 'Gérard', 'Monique', 'Dédé', 'Paulette', 'Jeannot', 'Colette', 'Roger', 'Mireille', 'Fernand', 'Nicole', 'Gaston', 'Yvette', 'Bébert', 'Odette', 'Mimile', 'Huguette', 'Jojo', 'Lulu', 'Nénette', 'Riton', 'Mado', 'Tonton Pierrot', 'La Josette'];
const SOLO = ['Vous', 'Marcel', 'Le Pélican', 'Ginette'], POS = ['s', 'e', 'n', 'o'];
/* À plusieurs, les noms viennent du serveur : ORDI marque les places de l'ordinateur, LOIN un joueur dont la connexion est coupée. */
let NOMS = SOLO.slice(), ORDI = [0, 0, 0, 0], LOIN = [0, 0, 0, 0];
const nom = j => esc(NOMS[j]), sg = j => (X(cur()) ? j * 2 : j);
/* Images des joueurs : dix animaux dessinés pour le jeu (dossier avatars). Chacun choisit la sienne dans son espace joueur ; les robots en reçoivent une d'après leur prénom. */
const ANIMAUX = ['Le pélican', 'Le renard', 'Le coq', 'Le sanglier', 'Le hibou', 'La grenouille', 'Le blaireau', 'Le lapin', 'Le chat', 'Le canard'];
const imgOk = n => (n >= 0 && n < ANIMAUX.length ? n | 0 : 0);
const imgNom = n => { let h = 0; for (const c of String(n)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % ANIMAUX.length; };
const imgDe = j => { const x = L && L.d && L.d.noms && L.d.noms[j]; return j === 0 && !(L && L.d && !L.d.assis) ? imgOk(etat.img) : x && x.img >= 0 ? imgOk(x.img) : imgNom(NOMS[j]); };
/* À une même table, deux joueurs n'ont jamais la même image : celle d'un robot glisse vers la suivante libre. */
const imgsTable = () => { const pris = [], R = []; for (let j = 0; j < 4; j++) { let n = imgDe(j); const x = L && L.d && L.d.noms && L.d.noms[j]; if (!(x && x.img >= 0) && j) while (pris.includes(n)) n = (n + 1) % ANIMAUX.length; pris.push(n); R.push(n); } return R; };
const AV = (n, c) => `<span class="av${c || ''}" style="background-image:url(avatars/${n}.webp)"></span>`;
const choixImg = () => `<div><h3>Mon image</h3><div class="choixAv">${ANIMAUX.map((a, i) => `<button type="button" data-o="monImg" data-x="${i}" aria-label="${a}" aria-pressed="${imgOk(etat.img) === i}">${AV(i)}</button>`).join('')}</div><p class="soft petit">Elle s’affiche avec votre pseudo à la table.</p></div>`;
const centre = $('#centre'), zMain = $('#main'), zAct = $('#actions'), voile = $('#voile'), dlg = $('#dlg');
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const maj = t => t[0].toUpperCase() + t.slice(1), nb = n => String(n).replace(/\B(?=(\d{3})+$)/g, '\u202f');
const rouge = k => k === 'C' || k === 'K';
const sym = k => `<svg class="k ${rouge(k) ? 'rg' : 'nr'}" viewBox="0 0 24 24" aria-hidden="true"><use href="#k${k}"/></svg>`;
const rang = c => (c[1] === 'X' ? '10' : c[1]);
/* Les figures portent leur nom, comme sur un vrai jeu français. */
const FIGURES = { CR: 'Charles', KR: 'César', TR: 'Alexandre', PR: 'David', CD: 'Judith', KD: 'Rachel', TD: 'Argine', PD: 'Pallas', CV: 'Lahire', KV: 'Hector', TV: 'Lancelot', PV: 'Ogier' };
const G = [0, 1], H4 = [0, 1 / 3, 2 / 3, 1], H3 = [0, 0.5, 1];
const SEMIS = { A: [[0.5, 0.5]], 7: [...G.flatMap(x => H3.map(y => [x, y])), [0.5, 0.25]], 8: [...G.flatMap(x => H3.map(y => [x, y])), [0.5, 0.25], [0.5, 0.75]], 9: [...G.flatMap(x => H4.map(y => [x, y])), [0.5, 0.5]], X: [...G.flatMap(x => H4.map(y => [x, y])), [0.5, 1 / 6], [0.5, 5 / 6]] };
Object.keys(FIGURES).forEach(c => { new Image().src = 'cartes/' + c + '.webp'; });
function carte(c, cl, tag) {
  const fig = 'VDR'.includes(c[1]); tag = tag || 'div';
  const k = `<use href="#k${c[0]}"/></svg>`, ind = `<b${c[1] === 'X' ? ' class="dix"' : ''}>${rang(c)}</b><svg class="k" viewBox="0 0 24 24" aria-hidden="true">${k}`;
  const milieu = fig ? `<img class="f" src="cartes/${c}.webp" alt="" width="338" height="490" draggable="false">`
    : `<span class="p">${SEMIS[c[1]].map(([x, y]) => `<svg class="k${y > 0.5 ? ' inv' : ''}" style="left:${x * 100}%;top:${(y * 100).toFixed(1)}%" viewBox="0 0 24 24" aria-hidden="true">${k}`).join('')}</span>`;
  return `<${tag} ${tag === 'button' ? 'type="button"' : 'role="img"'} class="c ${rouge(c[0]) ? 'r' : 'n'}${fig ? ' fig' : ''}${c[1] === 'A' ? ' as' : ''} ${cl || ''}" data-c="${c}" aria-label="${B.nomCarte(c)}${fig ? ' (' + FIGURES[c] + ')' : ''}">${milieu}<span class="i">${ind}</span><span class="i bas">${ind}</span></${tag}>`;
}

/* ---------- ce qui est gardé sur l'appareil ---------- */
function charger() {
  let d = null; try { d = JSON.parse(localStorage.getItem(CLE)); } catch (x) {}
  if (!d || typeof d !== 'object' || d.v !== 1) d = { v: 1 };
  d.regl = Object.assign({ vite: false, fort: false, son: true, ann: false, jeu: 'belote', tapis: 'vert', dos: 'rouge' }, d.regl); d.stats = Object.assign({ d: 0, pr: 0, ok: 0, capP: 0, capC: 0, bel: 0, ded: 0, vu: '' }, d.stats); d.serie = d.serie && Array.isArray(d.serie.v) ? d.serie : { v: [0, 0] }; d.bilan = Object.assign({ g: 0, p: 0 }, d.bilan); d.hist = Array.isArray(d.hist) ? d.hist.slice(0, 40) : [];
  if (d.e && !(d.e.v === 1 && Array.isArray(d.e.scores) && typeof d.e.phase === 'string')) d.e = null;
  /* Un nouveau joueur reçoit un pseudo tiré au hasard, sur son appareil seulement : rien n'est envoyé tant qu'il ne crée pas son espace joueur. */
  if (!d.nom && !d.ami) { const M = ['Pelican', 'Renard', 'Hibou', 'Blaireau', 'Lapin', 'Canard', 'Sanglier', 'Coq', 'Grenouille', 'Chat', 'Atout', 'Valet', 'Capot', 'Belote', 'Rebelote', 'Trefle', 'Carreau', 'Pique', 'Coeur', 'Tierce', 'Manille', 'Zinc', 'Comptoir', 'Brienon', 'Armancon', 'Croissant', 'Baguette', 'Cornichon', 'Chouquette', 'Cacahuete']; d.nom = M[Math.floor(Math.random() * M.length)] + (100 + Math.floor(Math.random() * 900)); d.nomAuto = 1; try { localStorage.setItem(CLE, JSON.stringify(d)); } catch (x) {} }
  return d;
}
let etat = charger();
/* L : la table en ligne où l'on est assis, sinon null. cur() : la partie affichée, en ligne ou contre l'ordinateur. */
let L = null;
const cur = () => (L ? L.e : etat.e), serie = () => (L ? { v: L.d ? L.d.serie : [0, 0], fin: !!(L.d && L.d.belleJouee) } : etat.serie);
function sauver() { try { localStorage.setItem(CLE, JSON.stringify(etat)); } catch (x) {} }
const rng = Math.random;
/* Compteur anonyme des parties commencées, lu par visite.js */
const compteJeu = avec => (window.aCompter = window.aCompter || []).push([(K(cur()) ? 'coinche-' : 'belote-') + avec, 'partie']);
const ia = () => ({ fort: etat.regl.fort, mondes: etat.regl.fort ? 40 : 14, ms: etat.regl.fort ? 240 : 90, seuil: etat.regl.fort ? null : { moy: 28, fait: 0.66 } });

/* ---------- petits outils d'écran ---------- */
let tToast = 0;
/* Une fenêtre ouverte (dialog) passe au-dessus de toute la page : le message doit être posé dedans, sinon il reste caché derrière elle. */
function toast(t, ms) { const z = $('#toast'), ou = dlg.open ? dlg : document.body; if (z.parentNode !== ou) ou.appendChild(z); z.textContent = t; z.classList.add('on'); clearTimeout(tToast); tToast = setTimeout(() => z.classList.remove('on'), ms || 2600); }
const pause = ms => new Promise(r => setTimeout(r, etat.regl.vite ? ms * 0.45 : ms));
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
let jeton = 0, attente = null, neuve = false;
const manche = () => { const v = serie().v, e = cur(); return v[0] + v[1] === 0 ? '' : e && serie().fin ? 'La belle' : v[0] + v[1] === 1 && !(e && e.phase === 'finPartie') ? 'Revanche' : ''; };
function dScore() {
  const e = cur(), s = e ? e.scores : [0, 0], m = manche();
  const vu = dScore.vu || s; dScore.vu = s.slice();
  $('#score').innerHTML = `<span>${X(e) ? 'Vous' : 'Nous'}</span><span>${X(e) ? 'En face' : 'Eux'}</span><b class="${s[0] > vu[0] ? 'bouge' : ''}">${nb(s[0])}</b><b class="${s[1] > vu[1] ? 'bouge' : ''}">${nb(s[1])}</b><small>${m ? m + ' · ' : ''}Partie en ${nb(e ? e.cible : base())}${s[0] !== s[1] ? ' · écart ' + nb(Math.abs(s[0] - s[1])) : ''}</small>`;
}
/* Belote à deux : les quatre petits tas d'un joueur. Une carte visible, avec une carte cachée dessous tant qu'elle n'a pas été découverte. Les miens se jouent quand ma main est vide. */
function tasHtml(e, j) {
  const moi = j === 0, aMoi = moi && e.aQui === 0 && !!attente && attente.t === 'carte' && !e.mains[0].length, ok = aMoi ? D2.jouables(e, 0) : [];
  return `<span class="tasR${moi ? ' moi' : ''}${aMoi ? ' choix' : ''}" aria-label="${moi ? 'Vos tas' : 'Les tas de ' + nom(2)}">${e.tas[j].map(t => `<span class="tas1${t.c && t.v ? ' dessous' : ''}${t.v ? '' : ' vide'}">${t.c && t.v ? '<span class="c dosc" aria-hidden="true"></span>' : ''}${t.v ? carte(t.v, aMoi ? (ok.includes(t.v) ? 'ok' : 'non') : '', moi ? 'button' : 'div') : ''}</span>`).join('')}</span>`;
}
/* La dernière carte de la donne, celle qui part toute seule : à deux, il faut que la main et les tas n'en comptent plus qu'une. */
const seule = e => (X(e) ? (e.mains[0].length + e.tas[0].reduce((n, t) => n + (t.v ? 1 : 0) + (t.c ? 1 : 0), 0) === 1 ? D2.dispo(e, 0)[0] : '') : e.mains[0].length === 1 ? e.mains[0][0] : '');
function dSieges() {
  $('#tapis').classList.toggle('duo', X(cur()));
  const e = cur(), paroles = {};
  if (e && e.phase === 'encheres') e.paroles.forEach(x => { if (x.tour === e.tour) paroles[sg(x.j)] = K(e) ? motC(x.a, true) : x.a === 'passe' ? (x.tour === 1 ? 'Passe' : 'Deux') : 'Prend'; });
  const IM = imgsTable();
  for (let j = 0; j < 4; j++) {
    const z = $('#s' + j), b = z.querySelector('.bulle'), d2 = X(e), je = d2 ? j / 2 : j, tour = e && ((e.phase === 'encheres' && e.parle === je) || (e.phase === 'jeu' && e.aQui === je));
    z.style.display = d2 && (j & 1) ? 'none' : ''; if (d2 && (j & 1)) continue;
    z.classList.toggle('tour', !!tour); z.classList.toggle('loin', !!LOIN[j]);
    const n = e && e.mains ? e.mains[je].length : 0, jeu = e && (e.phase === 'encheres' || e.phase === 'jeu');
    const html = AV(IM[j]) + `<span class="nom">${jeu && e.donneur === je ? '<em title="Donneur" aria-label="Donneur">D</em>' : ''}<b>${j === 0 && NOMS[0] === 'Vous' && etat.nom ? esc(etat.nom) : nom(j)}</b>${L && L.d && L.d.voix && L.d.moi >= 0 && j && L.d.voix[(j + L.d.moi) % 4] ? MIC(L.d.voix[(j + L.d.moi) % 4] === 2) : ''}${jeu && e.preneur === je ? `<i title="A pris">${sym(e.atout)}</i>` : ''}</span>`
      + (j ? `<span class="dos" aria-label="${n} cartes">${'<u></u>'.repeat(n)}</span>${d2 && e.phase === 'jeu' ? `<span class="nbMain">${n ? n + ' en main' : 'main vide'}</span>` + tasHtml(e, 1) : ''}<span class="dit">${paroles[j] || (ORDI[j] ? 'ordinateur' : LOIN[j] ? 'absent' : '')}</span>` : `<span class="etat" id="etatj"></span>`);
    /* Ne redessiner que ce qui change : une image reposée clignote le temps d'être décodée (vu sur iPhone, l'animal disparaissait un instant à chaque carte jouée). L'image du joueur reste donc en place tant qu'elle est la même. */
    if (z._h !== html) {
      const av = z.querySelector('.av'), garde = av && z._im === IM[j] ? av : null; z._h = html; z._im = IM[j];
      [...z.children].forEach(x => { if (x !== b && x !== garde) x.remove(); });
      if (garde) garde.insertAdjacentHTML('afterend', html.slice(html.indexOf('</span>') + 7)); else z.insertAdjacentHTML('afterbegin', html);
    }
    if (!b) z.insertAdjacentHTML('beforeend', '<span class="bulle" aria-live="polite"></span>');
  }
  const a = $('#atout');
  /* Les points de la donne en cours, à chaque pli ramassé (à plusieurs : seulement si le serveur les envoie). Sur téléphone, à la belote, ils prennent la place de l'encart de l'atout : le symbole sur le pseudo du preneur suffit. */
  const pts = e && e.phase === 'jeu' && e.pts && !ECRAN && (!L || (L.d && L.d.compte)) ? `<span id="ptsDonne" aria-label="Points de cette donne"><b>${e.pts[0]}</b><i>à</i><b>${e.pts[1]}</b></span>` : '';
  a.innerHTML = e && e.phase === 'jeu' ? pts + `<span class="pastille${K(e) ? '' : ' simple'}"><i>${sym(e.atout)}</i><span>${K(e) ? (e.ench.v === 250 ? 'Capot' : e.ench.v) + ' à ' + B.NOMS[e.atout] + (e.ench.coef > 1 ? (e.ench.coef === 4 ? ', surcontré' : ', contré') : '') : 'Atout ' + B.NOMS[e.atout]}<small>${e.preneur === 0 && NOMS[0] === 'Vous' ? (K(e) ? 'Votre contrat' : 'Vous avez pris') : (K(e) ? 'Contrat de ' : 'Pris par ') + nom(sg(e.preneur))}</small></span></span>` : '';
  $('#bDernier').hidden = !(e && e.phase === 'jeu' && e.dernier); dPli(); outils();
}
/* La main, rangée : l'atout à gauche, puis les couleurs en alternant rouge et noir, de la plus forte à la plus faible. */
function trier(main, at) {
  const K = B.COULEURS.filter(k => main.some(c => c[0] === k)), ordre = [];
  if (K.includes(at)) ordre.push(at);
  while (ordre.length < K.length) { const r = K.filter(k => !ordre.includes(k)), d = ordre[ordre.length - 1]; ordre.push(r.find(k => d && rouge(k) !== rouge(d)) || r[0]); }
  return main.slice().sort((a, b) => ordre.indexOf(a[0]) - ordre.indexOf(b[0]) || B.force(b, at) - B.force(a, at));
}
/* Carte choisie d'avance : touchée avant son tour, elle part toute seule quand le tour arrive, si la règle la permet. */
const pre = '';
function dMain() {
  const e = cur(); if (!e || !e.mains || e.mains[0].some(c => !c)) { zMain.innerHTML = ''; return; } /* un spectateur ne reçoit aucune main */
  if (pre && (e.phase !== 'jeu' || !e.mains[0].includes(pre))) pre = '';
  const aMoi = e.phase === 'jeu' && e.aQui === 0 && !!attente, ok = aMoi ? (X(e) ? D2.jouables(e, 0) : B.jouables(e.mains[0], e.pli, e.atout, K(e))) : [];
  const at = e.phase === 'encheres' ? (K(e) ? (e.ench.a || '') : e.tour === 1 ? e.retourne[0] : '') : e.atout;
  zMain.classList.toggle('choix', aMoi); zMain.style.setProperty('--nc', Math.max(2, e.mains[0].length));
  const html = trier(e.mains[0], at).map((c, i) => carte(c, (aMoi ? (ok.includes(c) ? 'ok' : 'non') : '') + (c === pre ? ' pre' : '') + (neuve ? '' : ' fixe'), 'button').replace('<button', `<button style="--n:${i}${neuve ? '' : ';animation:none'}"`)).join('');
  /* Ne pas tout redessiner à chaque carte jouée : une image de carte reposée clignote en blanc le temps d'être décodée (vu sur iPhone). On garde les cartes déjà là, on retire celle qui est partie. */
  const gab = document.createElement('template'); gab.innerHTML = html; const neufs = [...gab.content.children], vieux = [...zMain.children], cle = x => x.dataset.c;
  const reste = vieux.filter(x => neufs.some(n => cle(n) === cle(x)));
  if (neufs.length && reste.length === neufs.length && reste.every((x, k) => cle(x) === cle(neufs[k]))) {
    for (const x of vieux) if (!reste.includes(x)) x.remove();
    reste.forEach((x, k) => { const n = neufs[k]; if (x.className !== n.className) x.className = n.className; const st = (n.getAttribute('style') || '').replace(/;?animation:none/, '') + ';animation:none'; if (x.getAttribute('style') !== st) x.setAttribute('style', st); for (const at2 of ['aria-label', 'aria-disabled', 'title']) { const v = n.getAttribute(at2); if (v === null) x.removeAttribute(at2); else if (x.getAttribute(at2) !== v) x.setAttribute(at2, v); } x.disabled = n.disabled; });
  } else zMain.innerHTML = html;
}
function poser(j, c, anime) { if (anime) son.carte(); centre.insertAdjacentHTML('beforeend', carte(c, 'p-' + POS[sg(j)] + (anime ? ' entre' : ''))); }
function dCentre() {
  const e = cur(); centre.className = 'centre'; centre.innerHTML = '';
  if (!e) return;
  if (e.phase === 'encheres' && K(e)) centre.innerHTML = `<div class="retourne"><p class="contrat">${e.ench.j < 0 ? 'Les enchères : de 80 à 160, ou capot' : `<b>${motC((e.ench.v === 250 ? 'capot' : e.ench.v) + ':' + e.ench.a, true)}</b> par ${nom(e.ench.j)}${e.ench.coef > 1 ? ', <b>contré</b> par ' + nom(e.ench.par) : ''}`}</p></div>`;
  else if (e.phase === 'encheres') centre.innerHTML = `<div class="retourne"><div><div class="c dosc" style="--w:var(--ct)" aria-hidden="true"></div>${carte(e.retourne, '').replace('class="c', 'style="--w:var(--ct)" class="c')}</div><p>${e.tour === 1 ? 'La retourne : ' + B.nomCarte(e.retourne).toLowerCase() : 'Deuxième tour : une autre couleur ?'}</p></div>`;
  else if (e.phase === 'jeu') e.pli.forEach(x => poser(x.j, x.c));
}
function dActions() {
  const e = cur(), z = $('#etatj'); let t = '', h = '';
  if (e && e.phase === 'encheres') {
    if (e.parle === 0 && attente && K(e)) {
      const p = B.permisC(e);
      h = '<button class="t passe" data-e="passe">Je passe</button>' + (p.contre ? '<button class="t" data-e="contre">Je contre</button>' : '') + (p.surcontre ? '<button class="t" data-e="surcontre">Je surcontre</button>' : '') + (p.min ? '<button class="t or" data-m="contrat">Annoncer</button>' : '');
      t = 'À vous de parler';
    } else if (e.parle === 0 && attente) {
      const k = e.retourne[0];
      h = e.tour === 1 ? `<button class="t passe" data-e="passe">Je passe</button><button class="t or" data-e="${k}">${sym(k)}Je prends à ${B.NOMS[k]}</button>`
        : B.COULEURS.filter(x => x !== k).map(x => `<button class="t" data-e="${x}" aria-label="Prendre à ${B.NOMS[x]}">${sym(x)}${maj(B.NOMS[x])}</button>`).join('') + '<button class="t passe" data-e="passe">Je passe</button>';
      t = e.tour === 1 ? 'À vous de parler' : 'À vous : une autre couleur ?';
    } else t = e.parle === 0 ? '' : NOMS[sg(e.parle)] + (ORDI[e.parle] || !L ? ' réfléchit…' : ' parle…');
  } else if (e && e.phase === 'jeu') t = e.aQui === 0 ? (!attente ? '' : e.pli.length ? 'À vous de jouer' : 'À vous d’entamer') : e.aQui > 0 && e.pli.length < 4 ? 'Au tour de ' + NOMS[sg(e.aQui)] : '';
  if (X(e) && e.phase === 'jeu') h = tasHtml(e, 0);
  zAct.classList.toggle('tas', X(e) && e.phase === 'jeu'); zAct.innerHTML = h;
  const ba = $('#bAide'); if (ba) ba.hidden = !(attente && attente.t !== 'suite' && aideOk() && !(L && L.d && !L.d.assis)); /* le conseil : une ampoule dans le bandeau, entre le score et le menu */
  if (z) z.innerHTML = (L && L.d && !L.d.assis ? 'Vous regardez la partie' : esc(t)) + (attente && attente.t !== 'suite' ? '<span id="chrono"></span>' + '' : L && t ? '<span id="chrono"></span>' : '') + (L && L.d && L.d.assis && e && e.mains ? ' <button type="button" class="aide ico" data-m="dire" aria-label="Envoyer une expression ou une émoticône"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 3C6.5 3 2 6.6 2 11c0 2.4 1.3 4.5 3.400 6L4.500 21l4.300-2.100c1 .300 2.100.400 3.200.400 5.500 0 10-3.600 10-8.300S17.500 3 12 3zm-4 9.300a1.300 1.300 0 1 1 0-2.600 1.300 1.300 0 0 1 0 2.600zm4 0a1.300 1.300 0 1 1 0-2.600 1.300 1.300 0 0 1 0 2.600zm4 0a1.300 1.300 0 1 1 0-2.600 1.300 1.300 0 0 1 0 2.600z"/></svg></button>' : '');
}
/* Le dernier pli, sur ordinateur : un petit encart dans le coin du tapis, qui reste ouvert pendant qu'on joue et suit chaque pli. */
const regarde = () => !!(L && (L.oeil || (L.d && L.d.phase === 'jeu' && !L.d.assis)));
const GRAND = window.matchMedia('(min-width:900px) and (min-height:560px)');
function dPli() {
  let z = $('#pli'); const e = cur(), d = e && e.phase === 'jeu' && e.dernier, mini = !GRAND.matches, on = !!(etat.regl.pli && d && !ECRAN);
  const b = $('#bDernier');
  if (b) { /* sur téléphone, le bouton du coin devient lui-même le dernier pli, en quatre étiquettes */
    /* sous chaque carte, l'initiale de celui qui l'a posée (deux lettres si deux joueurs ont la même) */
    const qui = j => (j === 0 && NOMS[0] === 'Vous' && etat.nom ? etat.nom : NOMS[sg(j)] || '').replace(/^(Le |La |Tonton )/, ''), ini = j => { const a = qui(j), un = a.slice(0, 1).toUpperCase(); return d.pli.some(x => x.j !== j && qui(x.j).slice(0, 1).toUpperCase() === un) ? un + a.slice(1, 2).toLowerCase() : un; };
    const m = on && mini, h = m ? d.pli.map(x => `<u><span class="${rouge(x.c[0]) ? 'r' : 'n'}${x.j === d.g ? ' g' : ''}"><b>${rang(x.c)}</b><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#k${x.c[0]}"/></svg></span><em>${esc(ini(x.j))}</em></u>`).join('') : 'Dernier pli';
    b.classList.toggle('minipli', m); b.setAttribute('aria-pressed', mini ? !!etat.regl.pli && !m : on); b.setAttribute('aria-label', m ? 'Le dernier pli, pour ' + nom(sg(d.g)) + ' : le masquer' : 'Voir le dernier pli'); if (b.dataset.h !== h) { b.dataset.h = h; b.innerHTML = h; }
  }
  if (!on || mini) { if (z) z.remove(); return; }
  if (!z) { z = document.createElement('aside'); z.id = 'pli'; z.className = 'encart'; z.setAttribute('aria-label', 'Le dernier pli'); $('#tapis').appendChild(z); }
  const h = `<h2>Dernier pli<button type="button" data-o="pliFermer" aria-label="Masquer le dernier pli">×</button></h2><div class="rang">${d.pli.map((x, k) => `<span class="un${x.j === d.g ? ' g' : ''}"><i>${k + 1}</i>${carte(x.c)}<small>${nom(sg(x.j))}</small></span>`).join('')}</div><p>Pli pour ${d.g === 0 && NOMS[0] === 'Vous' ? 'vous' : nom(sg(d.g))}</p>`;
  if (z.dataset.h !== h) { z.dataset.h = h; z.innerHTML = h; }
}
GRAND.addEventListener('change', () => dPli());
/* La donne suivante part toute seule : le compte à rebours s'affiche sur le bouton. */
let tSuite = 0;
function compteSuite(reste, fin) {
  clearInterval(tSuite); const a = attente;
  const pas = () => { if (attente !== a || voile.hidden) { clearInterval(tSuite); return; } const s = reste(), b = voile.querySelector('[data-v="suite"]'); if (b) b.textContent = 'Donne suivante' + (s > 0 ? ' · ' + s + ' s' : ''); if (s <= 0 && fin) { clearInterval(tSuite); fin(); } };
  pas(); tSuite = setInterval(pas, 500);
}
const base = () => (etat.regl.cible === 1001 ? 1001 : 501); /* d'origine, la partie est en 501 */
/* Le conseil : à plusieurs comme avant ; contre l'ordinateur, au niveau tranquille seulement, et si le joueur ne l'a pas coupé. */
const aideOk = () => !!L || (!etat.regl.fort && etat.regl.aide !== false);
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
  if (ECRAN || !jeu) { z.hidden = true; document.body.classList.remove('deroule'); return; }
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
function demander(t) { return new Promise(ok => { attente = { t, ok }; if (t === 'carte') dMain(); dActions(); }); }
/* Quand quelqu'un prend : la retourne part chez lui, puis la fin de la distribution arrive chez chacun, dans l'ordre du jeu, avec le bruit des cartes. */
async function suiteDonne(p, d, places) {
  const r = centre.querySelector('.retourne'), cs = r ? r.querySelectorAll('.c') : []; if (cs.length < 2 || !cs[0].animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const bo = centre.getBoundingClientRect(), V = { s: [0, bo.height * .62], n: [0, -bo.height * .62], e: [bo.width * .46, 0], o: [-bo.width * .46, 0] }, ms = etat.regl.vite ? 230 : 400, att = t => new Promise(z => setTimeout(z, t));
  const vol = (el, k) => el.animate([{ transform: 'translate(0,0)', opacity: 1 }, { transform: `translate(${V[k][0]}px,${V[k][1]}px) scale(.55)`, opacity: .15 }], { duration: ms, easing: 'ease-in', fill: 'forwards' }).finished.then(() => { el.style.visibility = 'hidden'; }, () => {});
  const dos = cs[0], txt = r.querySelector('p'); if (txt) txt.style.visibility = 'hidden';
  son.carte(); await vol(cs[1], POS[p]);
  dos.style.animation = 'none'; dos.parentNode.style.position = 'relative';
  for (let i = 1; i <= places.length; i++) {
    const c = dos.cloneNode(true); c.style.position = 'absolute'; c.style.left = dos.offsetLeft + 'px'; c.style.top = dos.offsetTop + 'px'; dos.parentNode.appendChild(c);
    son.carte(); vol(c, POS[places[(Math.max(0, places.indexOf(d)) + i) % places.length]]); await att(ms * .6);
  }
  dos.style.visibility = 'hidden'; await att(ms * .5);
}
async function tourner() {
  const moi = ++jeton, vif = () => moi === jeton, e = etat.e;
  attente = null; voile.hidden = true; toutDessiner();
  while (vif()) {
    if (e.phase === 'attente' || e.phase === 'passee') {
      if (e.phase === 'passee') { centre.innerHTML = '<div class="retourne"><p>Personne ne prend : on redonne.</p></div>'; await pause(1700); if (!vif()) return; }
      M(e).donner(e, rng); sauver(); son.donne(); neuve = true; toutDessiner(); neuve = false; await pause(800);
    } else if (e.phase === 'encheres') {
      const j = e.parle, tour = e.tour; dSieges(); dActions(); let a;
      if (j === 0) a = await demander('enchere'); else { await pause(950); if (!vif()) return; a = M(e).parler(e, j, rng, ia()); }
      if (!vif()) return; attente = null;
      M(e).encherir(e, a); sauver();
      if (K(e)) { if (j) { dire(j, motC(a), a === 'passe' ? 1100 : 1800); if (a !== 'passe') son.annonce(); } dCentre(); }
      else if (j) dire(sg(j), a === 'passe' ? (tour === 1 ? 'Je passe' : 'Deux') : tour === 1 ? 'Je prends !' : maj(B.NOMS[a]) + ' !', a === 'passe' ? 1100 : 1700);
      if (e.phase === 'jeu') { dSieges(); dActions(); await pause(K(e) ? 1100 : 700); if (!vif()) return; if (!K(e)) { await suiteDonne(sg(e.preneur), sg(e.donneur), X(e) ? [0, 2] : [0, 1, 2, 3]); if (!vif()) return; son.donne(); } neuve = !K(e); toutDessiner(); neuve = false; await pause(500); if (e.an) mesAnnonces(e.an.j[0]); }
      else if (e.tour !== tour) { dSieges(); dActions(); await pause(700); if (!vif()) return; dCentre(); }
    } else if (e.phase === 'jeu') {
      const j = e.aQui; dSieges(); dMain(); dActions(); let c;
      if (j === 0 && seule(e)) { await pause(650); if (!vif()) return; c = seule(e); } /* la dernière carte de la donne part toute seule */
      else if (j === 0) c = await demander('carte'); else { await pause(e.pli.length ? 700 : 900); if (!vif()) return; c = M(e).choisir(e, j, rng, ia()); }
      if (!vif()) return; attente = null;
      const ev = M(e).jouer(e, c); sauver();
      poser(j, c, true); dMain(); dSieges(); dActions();
      dits(ev);
      const p = ev.find(x => x.t === 'pli');
      if (p) {
        const g = centre.querySelector(`[data-c="${p.pli.find(x => x.j === p.g).c}"]`); if (g) g.classList.add('gagne');
        await pause(e.phase !== 'jeu' ? 2250 : 1250); if (!vif()) return; /* le dernier pli de la donne reste une seconde de plus */
        son.pli(); centre.classList.add('part', 'vers-' + POS[sg(p.g)]); await pause(430); if (!vif()) return;
        centre.className = 'centre'; centre.innerHTML = '';
      }
    } else if (e.phase === 'finDonne') {
      dScore(); dSieges(); dMain(); await bilan(); if (!vif()) return;
      e.phase = 'attente';
    } else if (e.phase === 'finPartie') { finPartie(); return; }
    else return;
  }
}
/* La coinche : ce qui se dit aux enchères. */
const K = e => !!e && e.jeu === 'coinche';
function motC(a, court) { if (a === 'passe') return court ? 'Passe' : 'Je passe'; if (a === 'contre') return court ? 'Contre' : 'Je contre !'; if (a === 'surcontre') return court ? 'Surcontre' : 'Je surcontre !'; const x = String(a).split(':'); return (x[0] === 'capot' || x[0] === '250' ? 'Capot' : x[0]) + ' ' + (court ? sym(x[1]) : B.NOMS[x[1]] + ' !'); }
/* Ce qui se dit en jouant : belote, rebelote, et les annonces quand la partie en compte. */
const H_SUITE = { 9: 'au neuf', X: 'au dix', V: 'au valet', D: 'à la dame', R: 'au roi', A: 'à l’as' }, H_CARRE = { V: 'de valets', 9: 'de neufs', A: 'd’as', X: 'de dix', R: 'de rois', D: 'de dames' };
const nomAnnonce = a => (a.k === 'carre' ? 'carré ' + H_CARRE[a.h] : a.k + ' ' + H_SUITE[a.h] + ' de ' + B.NOMS[a.s]);
function phraseAnnonces(an) {
  if (an.q < 0) return 'Annonces à égalité : aucune ne compte.';
  const P = {}; for (const a of an.liste) (P[a.j] = P[a.j] || []).push(nomAnnonce(a));
  return 'Annonces : ' + Object.keys(P).map(j => NOMS[j] + ', ' + P[j].join(' et ')).join(' ; ') + '. ' + an.pts[an.q] + ' points pour ' + (an.q === 0 ? 'nous' : 'eux') + '.';
}
function dits(ev) {
  const T = {}; let bruit = false;
  for (const x of ev) {
    if (x.t === 'annonce') (T[x.j] = T[x.j] || []).push(...x.noms);
    if (x.t === 'belote' || x.t === 'rebelote') (T[x.j] = T[x.j] || []).push(x.t === 'belote' ? 'Belote' : 'Rebelote');
    if (x.t === 'annonces') { toast(phraseAnnonces(x.an), 6000); bruit = true; }
  }
  for (const j in T) { dire(sg(+j), T[j].join(', ') + ' !', 2000); bruit = true; } if (bruit) son.annonce();
}
const mesAnnonces = A => { if (A && A.length) toast('Vous avez ' + A.map(a => (a.k === 'tierce' ? 'une ' : 'un ') + nomAnnonce(a)).join(' et ') + '. Ça s’annonce tout seul au premier pli.', 5000); };
function ouvrirVoile(html) { voile.innerHTML = `<div class="fiche">${html}</div>`; voile.hidden = false; voile.scrollTop = 0; const b = voile.querySelector('.or'); if (b) b.focus({ preventScroll: true }); amisBadge(); }

function tableCompte(e) {
  const r = e.res, d = e.donnes[e.donnes.length - 1], l = (t, a, b, cl) => `<tr class="${cl || ''}"><td>${t}</td><td>${a}</td><td>${b}</td></tr>`;
  return `<table class="compte"><thead><tr><th></th><th>${X(e) ? 'Vous' : 'Nous'}</th><th>${X(e) ? nom(2) : 'Eux'}</th></tr></thead><tbody>
    ${r.contrat ? l('Plis et dix de der, arrondis', r.plis[0], r.plis[1]) + l('Contrat ' + (r.contrat === 250 ? 'capot' : r.contrat) + (r.coef === 2 ? ', contré' : r.coef === 4 ? ', surcontré' : ''), e.preneur % 2 ? '' : r.issue === 'fait' ? 'réussi' : 'chuté', e.preneur % 2 ? (r.issue === 'fait' ? 'réussi' : 'chuté') : '') : l(r.capot >= 0 ? 'Capot (tous les plis)' : 'Plis et dix de der', r.plis[0], r.plis[1])}
    ${r.bel[0] + r.bel[1] ? l('Belote et rebelote', r.bel[0] || '–', r.bel[1] || '–') : ''}
    ${r.ann && r.ann[0] + r.ann[1] ? l('Annonces', r.ann[0] || '–', r.ann[1] || '–') : ''}
    ${r.verse ? l('Litige de la donne d’avant', d.m[0] > d.m[1] ? '+' + r.verse : '–', d.m[1] > d.m[0] ? '+' + r.verse : '–') : ''}
    ${l('Marqué', d.m[0], d.m[1], 'tot')}${l('La partie', nb(e.scores[0]), nb(e.scores[1]), 'partie')}</tbody></table>`;
}
/* Statistiques du joueur, gardées sur l'appareil : chaque donne finie est comptée une seule fois. */
function statDonne(e) {
  const r = e.res, S = etat.stats, vu = [e.cible, e.donnes.length, e.scores.join('-'), e.atout, e.preneur].join('|'); if (!r || S.vu === vu || (L && !L.d.assis)) return;
  S.vu = vu; S.d++; if (e.preneur === 0) { S.pr++; if (r.issue === 'fait') S.ok++; } if (r.issue === 'chute' && B.equipe(e.preneur) === 1) S.ded++;
  if (r.capot === 0) S.capP++; if (r.capot === 1) S.capC++; if (r.bel[0]) S.bel++; sauver();
}
const decor = () => { document.body.dataset.tapis = etat.regl.tapis; document.body.dataset.dos = etat.regl.dos; };
function phraseDonne(e) {
  statDonne(e); const r = e.res, nous = B.equipe(e.preneur) === 0, qui = e.preneur === 0 && !(L && !L.d.assis) ? (r.contrat ? 'Vous aviez annoncé ' : 'Vous aviez pris') : nom(sg(e.preneur)) + (r.contrat ? ' avait annoncé ' : ' avait pris');
  if (r.contrat) {
    const c = (r.contrat === 250 ? 'le capot' : r.contrat) + ' à ' + B.NOMS[e.atout] + (r.coef === 2 ? ', contré' : r.coef === 4 ? ', surcontré' : ''), f = r.issue === 'fait';
    return { titre: f ? (r.capot >= 0 ? 'Capot !' : nous ? 'Contrat réussi' : 'Ils réussissent leur contrat') : nous ? 'Contrat chuté' : 'Ils chutent !', qui: qui + c + '.',
      note: r.contrat === 250 ? `Capot demandé : ${500 * r.coef} points à l’équipe qui gagne.` : r.coef > 1 ? `Contrat ${r.coef === 2 ? 'contré' : 'surcontré'} : (160 + ${r.contrat}) × ${r.coef} pour l’équipe qui gagne.` : f ? (r.capot >= 0 ? `Capot : 250 et le contrat.` : `Les preneurs marquent leurs points et le contrat. Les points sont arrondis à la dizaine.`) : `Les preneurs ne marquent rien : la défense marque 160 et le contrat${r.bel[0] + r.bel[1] ? ', et la belote' : ''}.` };
  }
  if (X(e)) return { titre: r.issue === 'litige' ? 'Litige' : r.issue === 'fait' ? (r.capot >= 0 ? 'Capot !' : nous ? 'Contrat réussi' : nom(2) + ' réussit son contrat') : nous ? 'Vous êtes dedans' : nom(2) + ' est dedans !', qui: `${qui} à ${B.NOMS[e.atout]}.`,
    note: r.issue === 'chute' ? `Le preneur fait moins de points que l’autre joueur : celui-ci marque ${r.capot >= 0 ? 252 : 162}.` : r.issue === 'litige' ? `Égalité. L’autre joueur marque ses points ; les ${r.litige} points du preneur iront à celui qui gagnera la donne suivante.` : '' };
  const titre = r.issue === 'litige' ? 'Litige' : r.issue === 'fait' ? (r.capot >= 0 ? 'Capot !' : nous ? 'Contrat réussi' : 'Ils réussissent leur contrat') : nous ? 'Nous sommes dedans' : 'Ils sont dedans !';
  const note = r.issue === 'chute' ? `Les preneurs font moins de points que la défense : la défense marque ${r.capot >= 0 ? 252 : 162}${r.ann && r.ann[0] + r.ann[1] ? ', plus toutes les annonces' : ''}.`
    : r.issue === 'litige' ? `Égalité. La défense marque ses points ; les ${r.litige} points des preneurs iront à l’équipe qui gagnera la donne suivante.` : '';
  return { titre, qui: `${qui} à ${B.NOMS[e.atout]}.`, note };
}
function bilan() {
  const e = cur(), p = phraseDonne(e);
  ouvrirVoile(`<h2>${p.titre}</h2><p class="soft">${p.qui}</p>${tableCompte(e)}${p.note ? `<p class="soft">${p.note}</p>` : ''}<button type="button" class="b or" data-v="suite">Donne suivante</button>`);
  return new Promise(ok => { attente = { t: 'suite', ok }; const fin = Date.now() + 10000; let gel = 0; compteSuite(() => { if (dlg.open) { gel += 500; } return Math.ceil((fin + gel - Date.now()) / 1000); }, () => { voile.hidden = true; ok(); }); });
}
/* « Mes parties » : les 40 dernières, gardées sur l'appareil seulement. */
function noter(e, mode) { etat.hist.unshift({ t: Date.now(), m: mode, s: e.scores.slice(), c: e.cible, avec: X(e) ? '' : NOMS[2], contre: X(e) ? NOMS[2] : NOMS[1] + ' et ' + NOMS[3] }); etat.hist = etat.hist.slice(0, 40); sauver(); }
const quand = t => { const d = new Date(t); return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) + ', ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); };
function finPartie() {
  const e = cur(), g = e.gagnant, S = serie();
  if (L) { if (L.fete !== e.donnes.length) { L.fete = e.donnes.length; if (L.d.assis) { son[g === 0 ? 'gagne' : 'perdu'](); noter(e, L.d.pub ? 'rapide' : 'amis'); } if (g === 0 && L.d.assis) confettis(); } }
  else if (!e.compte) { e.compte = true; S.v[g]++; etat.bilan[g === 0 ? 'g' : 'p']++; noter(e, 'seul'); son[g === 0 ? 'gagne' : 'perdu'](); if (g === 0) confettis(); }
  const fini = S.fin || S.v[0] === 2 || S.v[1] === 2, belle = !fini && S.v[0] === 1 && S.v[1] === 1, p = phraseDonne(e);
  dScore();
  ouvrirVoile(`<h2>${g === 0 ? (L && !X(e) ? 'Votre équipe gagne la partie !' : 'Vous gagnez la partie !') : X(e) ? nom(2) + ' gagne la partie' : nom(1) + ' et ' + nom(3) + ' gagnent la partie'}</h2>
    <p><b>${nb(e.scores[0])} à ${nb(e.scores[1])}.</b> ${fini ? (S.v[0] > S.v[1] ? 'Vous gagnez ' : X(e) ? nom(2) + ' gagne ' : 'Ils gagnent ') + S.v[Math.max(S.v[0], S.v[1]) === S.v[0] ? 0 : 1] + ' partie' + (Math.max(...S.v) > 1 ? 's' : '') + ' à ' + Math.min(...S.v) + '.' : belle ? 'Une partie partout : la belle se joue en ' + nb(e.cible === 501 ? 1001 : 1501) + ' points.' : g === 0 ? (X(e) ? nom(2) + ' a droit à sa revanche.' : 'Ils ont droit à leur revanche.') : 'Vous avez droit à votre revanche.'}</p>
    <p class="soft">Dernière donne : ${p.titre.toLowerCase()}. ${p.qui}</p>${tableCompte(e)}
    <div class="pile">${fini ? '' : `<button type="button" class="b or" data-v="${belle ? 'belle' : 'revanche'}">${belle ? 'Jouer la belle' : 'Revanche'}</button>`}<button type="button" class="b ${fini ? 'or' : ''}" data-v="neuve">Nouvelle partie</button>${L ? '<button type="button" class="b" data-o="quitter">Quitter la table</button>' : '<a class="b" href="./">Retour à l’Espace jeux</a>'}</div>${L && L.d.assis && L.d.noms ? [1, 2, 3].filter(j => !L.d.noms[j].ordi && !(AM && AM.amis.some(a => a.n === L.d.noms[j].nom))).map(j => `<button type="button" class="raz" data-o="amiAjouter" data-x="${esc(L.d.noms[j].nom)}">Ajouter ${esc(L.d.noms[j].nom)} en ami</button>`).join('') : ''}`);
  if (L && !L.d.assis) voile.querySelectorAll('[data-v]').forEach(x => x.remove());
}
function robots(neufs) {
  if (neufs) { const a = PRENOMS.slice(); etat.robots = [0, 1, 2].map(() => a.splice(Math.floor(Math.random() * a.length), 1)[0]); } else if (!Array.isArray(etat.robots) || etat.robots.length !== 3) etat.robots = SOLO.slice(1);
  for (let k = 0; k < 3; k++) SOLO[k + 1] = String(etat.robots[k]).slice(0, 16); if (!L) NOMS = SOLO.slice();
}
function lancer(cible, garderSerie, deux) {
  if (deux === undefined) deux = X(etat.e); if (etat.regl.jeu === 'coinche') deux = false; /* revanche, belle, nouvelle partie : on reste dans le même jeu */
  if (!garderSerie) { etat.serie = { v: [0, 0] }; robots(true); }
  if (deux) { etat.e = D2.nouvelle({ cible, donneur: rng() < 0.5 ? 1 : 0 }); compteJeu('ordi'); sauver(); tourner(); return; }
  if (etat.regl.jeu === 'coinche') cible = 2000; /* mon choix pour la coinche : en points faits + contrat, 1 001 serait atteint en quatre donnes */
  etat.e = B.nouvelle({ cible, donneur: Math.floor(rng() * 4), ann: !!etat.regl.ann, jeu: etat.regl.jeu }); compteJeu('ordi'); sauver(); tourner();
}
/* ---------- l'écran du bar : belote.html#ecran sur une télé montre tout seul la table du moment ---------- */
const ECRAN = location.hash === '#ecran'; let tEcran = 0, qr = '';
async function ecranChercher() {
  clearTimeout(tEcran); if (!ECRAN) return;
  if (L && L.e && L.e.phase === 'finPartie') { if (!L.finVue) L.finVue = Date.now(); if (Date.now() - L.finVue > 25000) { quitter(true); revenir(); return; } }
  if (!L) {
    let d = null; try { const r = await fetch(HTTP + '/tables'); d = await r.json(); } catch (x) {}
    if (d && d.cours && d.cours.length && !L) { regarder(d.cours[0].oeil); }
    else if (!L) {
      const eq = (n, a, b) => [n[a], n[b]].map(x => (x ? esc(x) : 'ordinateur')).join(' et ');
      ouvrirVoile(`<img src="../pelican.webp" alt="" width="120" height="120"><h2>Belote en ligne du bar</h2><p>Aucune partie en cours. Lancez-en une depuis votre téléphone : elle s’affichera ici.</p>${qr ? `<div class="qr">${qr}</div><p class="soft">monburalisteestsympa.fr, Espace jeux, Belote</p>` : ''}
        ${d && d.faites && d.faites.length ? `<h3>Dernières parties</h3><ul class="tables">${d.faites.slice(0, 3).map(x => `<li><div><b>${eq(x.noms, 0, 2)}</b> ${nb(x.scores[0])}<br><b>${eq(x.noms, 1, 3)}</b> ${nb(x.scores[1])}</div></li>`).join('')}</ul>` : ''}`);
    }
  }
  tEcran = setTimeout(ecranChercher, 8000);
}
function ecranLancer() {
  document.body.classList.add('ecran'); const s = document.createElement('script'); s.src = 'qrcode.js';
  s.onload = () => { try { const q = qrcode(0, 'M'); q.addData('https://monburalisteestsympa.fr/espace-jeux/belote.html'); q.make(); qr = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); } catch (x) {} ecranChercher(); };
  s.onerror = ecranChercher; document.head.appendChild(s);
}
/* Qui regarde la table : une pastille discrète sur le tapis, que les joueurs et les spectateurs voient. */
const qui = d => (Array.isArray(d.regards) ? d.regards : Array(d.yeux || 0).fill('')).map(n => String(n || ''));
function quiDit(d) { const R = qui(d), N = R.filter(Boolean), a = R.length - N.length, L2 = N.map(esc).concat(a ? [a === 1 ? (N.length ? 'un visiteur' : 'Un visiteur') : a + ' visiteurs'] : []); return (L2.length > 1 ? L2.slice(0, -1).join(', ') + ' et ' + L2[L2.length - 1] : L2[0]) + (R.length > 1 ? ' regardent la partie.' : ' regarde la partie.'); }
function dYeux() {
  let b = $('#yeux'); const R = L && L.d && L.d.phase === 'jeu' && !ECRAN ? qui(L.d) : [];
  if (!R.length) { if (b) b.hidden = true; return; }
  if (!b) { b = document.createElement('button'); b.type = 'button'; b.id = 'yeux'; b.className = 'yeux'; b.dataset.m = 'yeux'; $('.coins .droite').prepend(b); }
  b.hidden = false; b.setAttribute('aria-label', R.length === 1 ? 'Un spectateur' : R.length + ' spectateurs'); const N = R.filter(Boolean);
  b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="2.8"/></svg><b>' + R.length + '</b>' + (Array.isArray(L.d.voix) && specV(L.d) ? MIC(!!etat.regl.sansSpec) : '') + '<span>' + (R.length === 1 ? esc(N[0] || 'spectateur') : N.length ? esc(N[0]) + ' +' + (R.length - 1) : 'spectateurs') + '</span>';
}
/* Redessine l'écran d'arrivée s'il est affiché (après un changement de pseudo). */
function accueilMaj() { if ($('.carteJ')) accueil(); }
function accueil() {
  dYeux();
  dScore(); dSieges(); dCentre(); dMain(); zAct.innerHTML = ''; if (ECRAN) { voile.hidden = true; ecranChercher(); return; }
  const C = etat.regl.jeu === 'coinche';
  /* En haut, l'espace du joueur : son image (un appui la change), son pseudo, son grade, et trois raccourcis. */
  const finie = !!etat.e && etat.e.phase === 'finPartie', moi = accueil.moi;
  ouvrirVoile(`<div class="carteJ"><button type="button" class="avB" data-m="image" aria-label="Changer mon image">${AV(imgOk(etat.img))}<i aria-hidden="true">✎</i></button>
      <div class="qui">${etat.nom ? `<b>${esc(etat.nom)}</b><button type="button" class="modP" data-m="pseudoM">Modifier mon pseudo</button>` : '<button type="button" class="lien" data-m="copains">Choisir mon pseudo</button>'}<span id="accGrade" class="soft petit">${moi ? `<span class="grade g${moi.gr}">${GR[moi.gr]}</span> ${nb(moi.p)} point${moi.p > 1 ? 's' : ''}` : etat.ami ? '' : 'Créez votre espace joueur pour retrouver vos amis.'}</span></div>
      <div class="racc"><button type="button" data-m="copains" id="bAmis">Amis</button><button type="button" data-m="trophees">Trophées</button><button type="button" data-m="classement">Classement</button></div></div>
    <div class="choix2"><button type="button" data-o="jeuSeul" data-x="belote" aria-pressed="${!C}">Belote</button><button type="button" data-o="jeuSeul" data-x="coinche" aria-pressed="${C}">Coinche</button></div>
    <div class="pile">${etat.table && Date.now() - etat.table.t < 1800000 ? `<button type="button" class="b pri" data-o="retable">Revenir à ma table ${esc(etat.table.code)}</button>` : ''}<button type="button" class="b or" ${etat.e ? 'data-v="reprendre"' : C ? 'data-v="neuve"' : 'data-m="robots"'}>${finie ? 'Partie finie : revanche ou nouvelle partie' : etat.e ? 'Reprendre ma partie avec les robots' : 'Jouer avec les robots'}</button>
    <button type="button" class="b or" data-m="salle">Entrer dans la salle</button><button type="button" class="b or" data-m="rejoindre">Jouer entre amis</button></div>
    <div class="liens"><button type="button" class="raz" data-m="tables">Regarder une partie</button><button type="button" class="raz" data-m="regles">Les règles</button></div>`);
  if (etat.ami && !ECRAN) fetch(HTTP + '/classement?id=' + monId()).then(x => x.json()).then(c => { const m = c && c.moi, z = $('#accGrade'); if (!m) return; accueil.moi = { gr: m.gr, p: m.p }; if (z) z.innerHTML = `<span class="grade g${m.gr}">${GR[m.gr]}</span> ${nb(m.p)} point${m.p > 1 ? 's' : ''}`; }).catch(() => {});
}

/* ---------- fenêtres ---------- */
const toastDehors = () => { const z = $('#toast'); if (z && z.parentNode !== document.body) document.body.appendChild(z); };
function ouvrir(titre, html) { toastDehors(); dlg.innerHTML = `<div class="dlg"><button type="button" class="croix" data-m="fermer" aria-label="Fermer">✕</button><h2>${titre}</h2>${html}</div>`; if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; }
const FEN = {
  fermer() { dlg.close(); },
  menu() {
    const e = cur(), r = etat.regl, b = etat.bilan;
    ouvrir('Belote', `<div class="pile">
      ${codeBoite()}
      ${e && e.dernier && e.phase === 'jeu' ? '<button type="button" class="b" data-m="dernier">Revoir le dernier pli</button>' : ''}
      <button type="button" class="b" data-m="feuille">La feuille de marque</button>
      <button type="button" class="b" data-m="valeurs">La valeur des cartes</button>
      <button type="button" class="b" data-m="regles">Les règles</button>
      <button type="button" class="b" data-m="copains">Mon espace joueur</button><button type="button" class="b" data-m="mesParties">Mes parties</button><button type="button" class="b" data-m="stats">Mes statistiques</button><button type="button" class="b" data-m="decor">Le tapis et les cartes</button>${L ? '' : '<button type="button" class="b" data-m="tables">Regarder une partie, voir les parties jouées</button>'}</div>
      ${L && L.d && qui(L.d).length ? `<p class="soft">${quiDit(L.d)}</p>` : ''}
      ${L && L.d && L.d.hote && !L.d.pub && L.d.vis !== undefined ? `<div><h3>Spectateurs</h3><div class="choix2"><button type="button" data-o="vis" data-x="0" aria-pressed="${!L.d.vis}">Non</button><button type="button" data-o="vis" data-x="1" aria-pressed="${!!L.d.vis}">Oui</button></div></div>` : ''}
      ${regarde() ? '' : `<div><h3>Vitesse du jeu</h3><div class="choix2"><button type="button" data-r="vite" data-x="0" aria-pressed="${!r.vite}">Normale</button><button type="button" data-r="vite" data-x="1" aria-pressed="${!!r.vite}">Rapide</button></div></div>`}
      <div><h3>Bruitages</h3><div class="choix2"><button type="button" data-r="son" data-x="1" aria-pressed="${!!r.son}">Activés</button><button type="button" data-r="son" data-x="0" aria-pressed="${!r.son}">Coupés</button></div></div>
      ${L || r.jeu === 'coinche' ? '' : `<div><h3>Partie contre l’ordinateur</h3><div class="choix2"><button type="button" data-o="cibleSeul" data-x="501" aria-pressed="${base() === 501}">En 501 points</button><button type="button" data-o="cibleSeul" data-x="1001" aria-pressed="${base() === 1001}">En 1 001 points</button></div>${etat.e && etat.e.cible !== base() && !serie().fin ? '<p class="soft petit">Ce choix comptera à la prochaine partie.</p>' : ''}</div>`}
      ${L ? '' : `<div><h3>Annonces : tierce, cinquante, cent, carré</h3><div class="choix2"><button type="button" data-r="ann" data-x="0" aria-pressed="${!r.ann}">Sans</button><button type="button" data-r="ann" data-x="1" aria-pressed="${!!r.ann}">Avec</button></div>${!!r.ann !== !!(etat.e && etat.e.ann) ? '<p class="soft petit">Ce choix comptera à la prochaine partie.</p>' : ''}</div>`}
      ${L ? '' : `<div><h3>Niveau des joueurs ordinateur</h3><div class="choix2"><button type="button" data-r="fort" data-x="0" aria-pressed="${!r.fort}">Tranquille</button><button type="button" data-r="fort" data-x="1" aria-pressed="${!!r.fort}">Fort</button></div>${r.fort ? '<p class="soft petit">Au niveau fort, on joue sans conseil.</p>' : ''}</div>${r.fort ? '' : `<div><h3>Conseils</h3><div class="choix2"><button type="button" data-r="aide" data-x="1" aria-pressed="${r.aide !== false}">Activés</button><button type="button" data-r="aide" data-x="0" aria-pressed="${r.aide === false}">Coupés</button></div></div>`}`}
      ${!L && b.g + b.p ? `<p class="soft">Sur cet appareil : ${b.g} partie${b.g > 1 ? 's' : ''} gagnée${b.g > 1 ? 's' : ''} sur ${b.g + b.p}.</p>` : ''}
      <div class="pile">${L ? (V.etat ? '<button type="button" class="b" data-o="voixQuitter">Quitter la conversation</button>' : '') + '<button type="button" class="b" data-o="quitter">Quitter la table</button>' : '<button type="button" class="b" data-m="amis">Jouer avec des amis</button><button type="button" class="b" data-o="hasard">Partie rapide, joueurs au hasard</button>'}<a class="b" href="./">Retour à l’Espace jeux</a><a class="b" href="../">Le site du bar</a></div>
      ${(L ? L.d && L.d.hote && !L.d.pub && L.d.phase === 'jeu' : e) ? '<button type="button" class="raz" data-m="neuve">Réinitialiser</button>' : ''}
      <a class="raz" href="mailto:${COURRIEL}?subject=${encodeURIComponent('Belote : une idée')}">Proposer une amélioration</a>`);
  },
  dernier() {
    const d = cur() && cur().dernier; if (!d) return;
    ouvrir('Le dernier pli', `<div class="pli4">${d.pli.map(x => `<div>${carte(x.c)}${x.j === d.g ? '<b>' + nom(sg(x.j)) + '</b>' : nom(sg(x.j))}</div>`).join('')}</div><p class="soft">Pli gagné par ${d.g === 0 && NOMS[0] === 'Vous' ? 'vous' : nom(sg(d.g))}. Les cartes sont dans l’ordre où elles ont été jouées.</p>${GRAND.matches ? '' : `<button type="button" class="b" data-o="pliPetit">${etat.regl.pli ? 'Ne plus l’afficher en petit sur le tapis' : 'Le garder affiché en petit sur le tapis'}</button>`}`);
  },
  feuille() {
    const e = cur(), S = serie();
    if (!e || !e.donnes.length) { ouvrir('La feuille de marque', '<p class="soft">Aucune donne n’est encore comptée.</p>'); return; }
    let a = 0, b = 0;
    ouvrir('La feuille de marque', `<table class="compte"><thead><tr><th>Donne</th><th>${X(e) ? 'Vous' : 'Nous'}</th><th>${X(e) ? nom(2) : 'Eux'}</th></tr></thead><tbody>${e.donnes.map((d, i) => { a += d.m[0]; b += d.m[1]; return `<tr><td>${i + 1}. ${nom(sg(d.p))} ${d.v ? (d.v === 250 ? 'capot' : d.v) + ' ' : ''}${sym(d.a)}${d.k > 1 ? ' contré' : ''}${d.i === 'chute' ? (d.v ? ' chuté' : ' dedans') : d.i === 'litige' ? ' litige' : d.c >= 0 ? ' capot' : ''}</td><td>${nb(a)}</td><td>${nb(b)}</td></tr>`; }).join('')}</tbody></table>
      <p class="soft">Partie en ${nb(e.cible)} points.${e.litige ? ' ' + e.litige + ' points en litige, pour l’équipe qui gagnera la prochaine donne.' : ''}${S.v[0] + S.v[1] ? ' Parties gagnées : nous ' + S.v[0] + ', eux ' + S.v[1] + '.' : ''}</p>`);
  },
  valeurs() {
    const t = (o, V) => `<table>${o.split('').reverse().map(r => `<tr><td>${B.NOMS_R[r]}</td><td>${V[r]}</td></tr>`).join('')}</table>`;
    ouvrir('La valeur des cartes', `<div class="valeurs"><div><h3>À l’atout</h3>${t(B.O_AT, B.V_AT)}</div><div><h3>Aux autres couleurs</h3>${t(B.O_HA, B.V_HA)}</div></div><p class="soft">De la plus forte à la plus faible. Le dernier pli vaut 10 points de plus : 162 points en tout. Roi et dame d’atout dans la même main : belote, 20 points.</p>`);
  },
  regles() {
    if (K(cur()) || (!cur() && etat.regl.jeu === 'coinche')) { ouvrir('Les règles de la coinche', `<p><b>Le but.</b> Comme à la belote, à 4, deux contre deux. Chacun reçoit ses 8 cartes d’un coup : il n’y a pas de carte retournée. La première équipe à 2 000 points gagne.</p>
      <p><b>Les enchères.</b> À votre tour, vous annoncez un contrat et sa couleur d’atout, de 80 à 160 points, de 10 en 10, ou le capot (tous les plis). Il faut monter sur le contrat d’avant, ou passer. Trois « Je passe » de suite ferment les enchères. Si personne n’annonce, on redonne.</p>
      <p><b>Contrer.</b> Si vous pensez que les adversaires ne feront pas leur contrat, vous pouvez contrer : la donne compte double. Leur équipe peut surcontrer : elle compte quatre fois.</p>
      <p><b>Jouer.</b> Comme à la belote, avec une différence : si un adversaire a coupé et que vous ne pouvez pas monter, vous jouez la carte que vous voulez.</p>
      <p><b>Compter.</b> Contrat réussi : les preneurs marquent leurs points et le contrat, la défense ses points, arrondis à la dizaine. La belote (20) aide à réussir. Contrat chuté : la défense marque 160 et le contrat. Contré : (160 + contrat) × 2 pour l’équipe qui gagne. Capot non demandé : 250 et le contrat ; capot demandé : 500.</p>
      <div class="pile"><button type="button" class="b" data-m="valeurs">La valeur des cartes</button><a class="b" href="./#/regles/belote">Toutes les règles</a></div>`); return; }
    ouvrir('Les règles', `<p><b>Le but.</b> Faire plus de points que l’autre équipe en gagnant des plis. La première équipe à 1 001 points gagne la partie.</p>
      <p><b>Prendre.</b> Chacun reçoit 5 cartes et une carte est retournée. À votre tour, vous prenez cette couleur comme atout, ou vous passez. Si personne ne prend, un deuxième tour permet de choisir une autre couleur. Celui qui prend doit faire plus de points que ses adversaires, sinon il est « dedans » et ils marquent tout.</p>
      <p><b>Jouer.</b> On doit fournir la couleur demandée. Si on n’en a pas, on coupe à l’atout, sauf si son partenaire tient le pli. À l’atout, on monte quand on peut. Les cartes permises se soulèvent toutes seules.</p>
      <p><b>Compter.</b> L’ordinateur s’en charge : dix de der, belote et rebelote, capot et litige.</p>
      ${cur() && cur().ann ? '<p><b>Les annonces.</b> Cette partie les compte. Tierce (3 cartes qui se suivent dans la même couleur) 20, cinquante (4 cartes) 50, cent (5 cartes) 100. Carré de valets 200, de neufs 150, d’as, de dix, de rois ou de dames 100. Chacun dit son annonce au premier pli. Seule l’équipe qui a la plus forte marque les siennes : à hauteur égale, celle d’atout gagne ; à égalité parfaite, aucune ne compte. Si les preneurs sont dedans, leurs annonces vont à la défense.</p>' : ''}
      <div class="pile"><button type="button" class="b" data-m="valeurs">La valeur des cartes</button><a class="b" href="./#/regles/belote">Toutes les règles de la belote</a></div>
      <p class="soft petit">Les figures sont celles du jeu français traditionnel, avec leurs noms : Rachel est la dame de carreau, Lancelot le valet de trèfle. Dessins de David Bellot (SVG-cards), sous licence libre LGPL.</p>`);
  },
  stats() {
    const S = etat.stats, h = etat.hist, g = h.filter(x => x.s[0] > x.s[1]).length, l = (a, b) => `<tr><td>${a}</td><td>${b}</td></tr>`;
    ouvrir('Mes statistiques', `<div class="valeurs" style="grid-template-columns:1fr"><table><tbody>
      ${l('Parties terminées', h.length)}${l('Parties gagnées', g + (h.length ? ' (' + Math.round(g * 100 / h.length) + ' %)' : ''))}
      ${l('Donnes jouées', nb(S.d))}${l('Fois où vous avez pris', S.pr)}${l('Contrats réussis', S.ok + (S.pr ? ' (' + Math.round(S.ok * 100 / S.pr) + ' %)' : ''))}
      ${l('Adversaires mis dedans', S.ded)}${l('Capots réussis', S.capP)}${l('Capots subis', S.capC)}${l('Belotes et rebelotes', S.bel)}</tbody></table></div>
      <p class="soft petit">Comptées sur cet appareil, contre l’ordinateur comme à plusieurs. Les parties portent sur vos 40 dernières. « Réinitialiser » remet tout à zéro.</p>
      <div class="pile"><button type="button" class="b" data-m="mesParties">Mes parties</button></div>`);
  },
  decor() {
    const r = etat.regl, T = [['vert', 'Vert'], ['bleu', 'Bleu'], ['bordeaux', 'Bordeaux'], ['gris', 'Ardoise']], D = [['rouge', 'Rouge'], ['bleu', 'Bleu'], ['vert', 'Vert'], ['noir', 'Noir']];
    const g = (k, A) => `<div class="choix2 choix4">${A.map(([v, t]) => `<button type="button" data-r="${k}" data-x="${v}" aria-pressed="${r[k] === v}"><i class="pastille-c ${k}-${v}"></i>${t}</button>`).join('')}</div>`;
    ouvrir('Le tapis et les cartes', `<div><h3>Couleur du tapis</h3>${g('tapis', T)}</div><div><h3>Dos des cartes</h3>${g('dos', D)}</div><div class="apercu"><div class="c dosc" aria-hidden="true"></div>${carte('KD')}${carte('PA')}</div>`);
  },
  mesParties() {
    const M = { seul: 'Contre l’ordinateur', amis: 'Entre amis', rapide: 'Partie rapide' }, h = etat.hist;
    ouvrir('Mes parties', (h.length ? `<table class="compte"><thead><tr><th>Partie</th><th>Nous</th><th>Eux</th></tr></thead><tbody>${h.map(x => `<tr><td><b>${x.s[0] > x.s[1] ? 'Gagnée' : 'Perdue'}</b> · ${M[x.m] || ''}<br><span class="soft petit">${quand(x.t)}${x.avec ? ' · avec ' + esc(x.avec) : ' · à deux, contre ' + esc(x.contre || '')}</span></td><td>${nb(x.s[0])}</td><td>${nb(x.s[1])}</td></tr>`).join('')}</tbody></table>` : '<p>Aucune partie terminée pour le moment.</p>')
      + '<p class="soft petit">Cette liste reste sur votre appareil. « Réinitialiser » l’efface.</p>');
  },
  async classement(quoi) {
    const T = 'Le classement en ligne'; quoi = quoi === 't' ? 't' : 'm';
    if (!FEN.clt || Date.now() - FEN.clt.t > 20000) { ouvrir(T, '<p class="soft">Un instant…</p>'); try { const r = await fetch(HTTP + '/classement?id=' + monId()), d = await r.json(); if (!r.ok || !d.m) throw 0; FEN.clt = { d, t: Date.now() }; } catch (x) { ouvrir(T, '<p>Le classement arrive bientôt : le serveur de jeu ne le donne pas encore.</p>'); return; } if (!dlg.open) return; }
    const d = FEN.clt.d, L2 = d[quoi], mois = new Date(d.mois + '-15').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }), med = ['', '🥇', '🥈', '🥉'];
    const puce = g => (g === undefined ? '' : ` <i class="grade g${g}">${GR[g]}</i>`), f = d.defi, moi = d.moi;
    const suite = moi && moi.seuils && moi.gr < 3 ? `encore ${nb(moi.seuils[moi.gr + 1] - moi.p)} point${moi.seuils[moi.gr + 1] - moi.p > 1 ? 's' : ''} pour devenir ${GR[moi.gr + 1]}` : 'le plus haut grade';
    ouvrir(T, `${f ? `<div class="defi${f.ok ? ' ok' : ''}"><span>Défi de la semaine</span><b>${esc(f.t)}</b><div class="barre"><u style="width:${Math.round(100 * f.n / f.but)}%"></u></div><small>${f.ok ? 'Réussi : ' + f.bonus + ' points gagnés. Un nouveau défi arrive lundi.' : f.n + ' sur ' + f.but + ' · ' + f.bonus + ' points à gagner, jusqu’à dimanche soir'}</small></div>` : ''}
      ${moi && moi.seuils ? `<p class="mongrade">Votre grade :${puce(moi.gr)} <span class="soft petit">${nb(moi.p)} point${moi.p > 1 ? 's' : ''} depuis le début, ${suite}.</span></p>` : ''}
      <div class="choix2"><button type="button" data-o="clt" data-x="m" aria-pressed="${quoi === 'm'}">${maj(mois)}</button><button type="button" data-o="clt" data-x="t" aria-pressed="${quoi === 't'}">Depuis le début</button></div>
      ${L2.length ? `<table class="compte clt"><thead><tr><th>Joueur</th><th>Parties</th><th>Gagnées</th><th>Points</th></tr></thead><tbody>${L2.map(x => `<tr class="${x.moi ? 'moi' : ''}"><td><span class="rang">${med[x.r] || x.r}</span> ${x.c && !x.moi ? `<button type="button" class="lienJ" data-o="fiche" data-x="${x.c}">${esc(x.n)}</button>` : esc(x.n)}${x.moi ? ' (vous)' : ''}${puce(x.gr)}</td><td>${x.j}</td><td>${x.g}</td><td><b>${nb(x.p)}</b></td></tr>`).join('')}</tbody></table>` : '<p class="soft">Personne n’est encore classé' + (quoi === 'm' ? ' ce mois-ci' : '') + '. Jouez une partie à plusieurs pour ouvrir le tableau.</p>'}
      <p class="soft petit">1 point par partie finie à plusieurs, 3 de plus pour une victoire, 10 parties comptées par jour, 5 points pour le défi de la semaine. Les grades suivent les points gagnés depuis le début : Apprenti, Habitué à 20 points, As du tapis à 60, Roi de la belote à 150. Les parties contre l’ordinateur ne comptent pas. Les pseudos sont masqués. Ce classement est à part de celui des parties jouées au bar.</p>`);
  },
  /* La salle : quatre tables ouvertes, comme au bar. On voit les places prises, on s'assoit sans code. */
  robots() { ouvrir('Jouer avec les robots', '<h3>À 4, deux contre deux</h3><div class="pile"><button type="button" class="b or" data-o="robotsEn" data-x="501">Table en 501 points</button><button type="button" class="b or" data-o="robotsEn" data-x="1001">Table en 1 001 points</button></div><h3>À 2, face à face</h3><p class="soft petit">Sans partenaire : 8 cartes en main et 4 petits tas devant chacun.</p><div class="pile"><button type="button" class="b or" data-o="robotsEn" data-x="501" data-d="1">1 contre 1 en 501 points</button><button type="button" class="b or" data-o="robotsEn" data-x="1001" data-d="1">1 contre 1 en 1 001 points</button></div><button type="button" class="raz" data-m="reglesDeux">Les règles de la belote à deux</button>'); },
  reglesDeux() { ouvrir('La belote à deux', `<p><b>Le but.</b> Face à face, sans partenaire. Le premier à 501 ou 1 001 points gagne.</p>
    <p><b>La donne.</b> Chacun reçoit 5 cartes, puis une carte est retournée. On parle comme à 4, en deux tours : celui qui prend ramasse la retourne. Chacun finit avec 8 cartes en main et 4 petits tas devant lui : une carte visible posée sur une carte cachée.</p>
    <p><b>Le jeu.</b> Comme à 4 : on fournit, on coupe, on monte à l’atout. On joue d’abord les cartes de sa main. Quand elle est vide, on joue les cartes visibles de ses tas : une carte jouée découvre celle du dessous. Il y a 16 plis.</p>
    <p><b>Le compte.</b> Comme à 4 : 162 points par donne, 10 de der, belote et rebelote 20. Le preneur doit faire plus de points que l’autre, sinon il est dedans. Le capot, ce sont les 16 plis : 252 points.</p>
    <p class="soft petit">Il n’existe pas de règlement officiel de la belote à deux : c’est la forme la plus proche du jeu à 4.</p>`); },
  /* Les tables de la salle portent un petit nom du bar plutôt qu'un numéro (son idée du 2 janv.). Pas de nom d'alcool ni de tabac. Le serveur ne connaît que les numéros. */
  nomT: n => 'Table ' + (['Apéro', 'Saucisson', 'Cacahuète', 'Café', 'Grenadine', 'Croissant', 'Diabolo', 'Cornichon', 'Rillettes', 'Baguette', 'Camembert', 'Comptoir', 'Terrasse', 'Zinc', 'Flipper', 'Baby-foot', 'Fléchettes', 'Pétanque', 'Tiercé', 'Quinté', 'Loto', 'Journal', 'Pélican', 'Armançon', 'Brienon', 'Dimanche', 'Marché', 'Jambon-beurre', 'Œuf dur', 'Chouquette', 'Tartine', 'Chocolat', 'Coinche', 'Surcoinche', 'Capot', 'Générale', 'Atout', 'Valet', 'Carreau', 'Trèfle'][n - 1] || n),
  async salle(vite) {
    if (!dlg.open || !$('#salle')) ouvrir('La salle', '<p class="soft">Un instant…</p>'); let d = vite === true ? FEN.salleD : null;
    if (!d) try { const r = await fetch(HTTP + '/tables?id=' + monId()); d = await r.json(); if (!r.ok || !d.salle) throw 0; } catch (x) { ouvrir('La salle', '<p>Le serveur de jeu ne répond pas. Réessayez dans un instant.</p>'); return; }
    if (!dlg.open) return; FEN.salleD = d;
    const place = (x, k) => (x.noms[k] && x.cs && x.cs[k] && x.moi !== k ? `<button type="button" class="sg p${k} pris" data-o="fiche" data-x="${x.cs[k]}">${esc(x.noms[k])}</button>` : `<span class="sg p${k}${x.noms[k] ? ' pris' : ''}${x.moi === k ? ' moi' : ''}">${x.noms[k] ? esc(x.noms[k]) : x.jeu ? 'robot' : 'libre'}</span>`), amisA = x => (x.am ? x.noms.filter((v, k) => v && x.am[k]) : []);
    /* Un tableau comme dans une salle de jeu en ligne : une ligne par table ; on en choisit une, et sa table s'affiche dessous avec ceux qui y sont assis. */
    const F = FEN.salleF || (FEN.salleF = { p: 0, q: -1, d: -1 }), nbj = x => x.noms.filter(Boolean).length, rang = x => (x.jeu ? 1 : nbj(x) ? 0 : 2);
    /* À l'arrivée, seulement les tables où quelqu'un est assis ; on touche 501 ou 1 001 pour voir toutes les tables de cette sorte (son accord du 2 janv.). */
    const vus = d.salle.filter(x => (F.d === 2 && x.k ? true : F.p ? x.cible === F.p : x.jeu || nbj(x) > 0) && (F.q < 0 || +x.q === F.q) && (F.d < 0 || (x.k ? 2 : +!!x.d) === F.d)).sort((a, b) => rang(a) - rang(b) || a.n - b.n);
    const sel = vus.find(x => x.n === FEN.salleN) || null; /* à l'arrivée, le tableau seul : on touche une ligne pour voir qui est assis */
    const np = x => (x.d ? 2 : 4), sorte = x => (x.k ? 'coinche, ' + (x.q ? 'sans robot' : 'avec robots') : x.d ? 'à 2, ' + (x.q ? 'sans robot' : 'avec robot') : 'à 4, ' + (x.q ? 'sans robot' : 'avec robots'));
    const ligne = x => `<button type="button" class="ligneT" data-o="salleChoisir" data-x="${x.n}" aria-pressed="${!!sel && x.n === sel.n}"><span><b>${FEN.nomT(x.n).slice(6)}</b>${amisA(x).length ? '<small class="amiLa">' + amisA(x).map(esc).join(', ') + (amisA(x).length > 1 ? ' sont là' : ' est là') + '</small>' : ''}${x.jeu ? '<small>en cours, ' + nb(x.scores[0]) + ' à ' + nb(x.scores[1]) + '</small>' : ''}</span><span>${nb(x.cible)}<small>${sorte(x)}</small></span><span>${x.jeu ? 'En cours' : (np(x) - nbj(x)) + ' / ' + np(x) + '<small>' + (np(x) - nbj(x) === 1 ? 'libre' : 'libres') + '</small>'}</span></button>`;
    const f = (k, v, t) => `<button type="button" data-o="salleFiltre" data-k="${k}" data-x="${v}" aria-pressed="${F[k] === v}">${t}</button>`;
    const n = sel ? nbj(sel) : 0, haut = $('#salle') ? dlg.scrollTop : 0;
    const detail = !sel ? '' : `<div class="salleV" id="salleV"><div class="tapisMini">${sel.d ? place(sel, 1).replace('p1', 'p2') + place(sel, 0) : [2, 1, 3, 0].map(k => place(sel, k)).join('')}<b>${FEN.nomT(sel.n)}<br>en ${nb(sel.cible)}<br>${sorte(sel)}</b></div>
      <p class="petit soft">${sel.jeu ? 'Partie en cours, en ' + nb(sel.cible) + ' points.' : n ? (n > 1 ? n + ' joueurs attendent.' : '1 joueur attend.') : 'Personne pour l’instant : asseyez-vous le premier.'} ${sel.jeu ? '' : sel.d ? (sel.q ? 'Face à face : la partie démarre quand les 2 places sont prises.' : 'Face à face : la partie démarre une demi-minute après le premier assis ; sans adversaire, un robot prend la place.') : sel.q ? 'La partie démarre quand les 4 places sont prises.' : 'La partie démarre une demi-minute après le premier assis, à 2 ou à 4 ; les robots prennent les places vides.'}</p>
      ${sel.jeu ? `<button type="button" class="b" data-o="regarder" data-x="${esc(sel.oeil)}">Regarder la ${FEN.nomT(sel.n).replace('Table', 'table')}</button>` : n >= np(sel) ? '<button type="button" class="b" disabled>Table complète</button>' : `<button type="button" class="b or" data-o="salleAsseoir" data-x="${sel.n}">S’asseoir à la ${FEN.nomT(sel.n).replace('Table', 'table')}</button>`}</div>`;
    ouvrir('La salle', `<div class="choix2 trois">${f('p', 0, 'Occupées')}${f('p', 501, '501')}${f('p', 1001, '1 001')}</div><div class="choix2 trois">${f('q', -1, 'Toutes')}${f('q', 0, 'Avec robots')}${f('q', 1, 'Sans robot')}</div><div class="choix2 quatre">${f('d', -1, 'Toutes')}${f('d', 0, 'À 4')}${f('d', 1, 'À 2')}${f('d', 2, 'Coinche')}</div>
      <div class="salleT" id="salle"><div class="ligneT tete" aria-hidden="true"><span>Table</span><span>Points</span><span>Places</span></div>${vus.map(x => ligne(x) + (sel && x.n === sel.n ? detail : '')).join('') || `<p class="soft" style="text-align:center;padding:14px 6px">${F.p ? 'Aucune table de cette sorte.' : 'Personne à table pour l’instant. Touchez <b>501</b> ou <b>1 001</b> pour choisir une table et vous asseoir le premier.'}</p>`}</div>
      <p class="soft petit">Ici, on se parle avec les expressions toutes prêtes. Les pseudos sont masqués, sauf ceux de vos amis.</p>
      <div class="pile"><button type="button" class="b" data-o="creer">Créer ma table privée, sur invitation</button></div>`);
    dlg.scrollTop = haut;
    if (FEN.salleVa) { FEN.salleVa = false; const v = $('#salleV'); if (v) v.scrollIntoView({ block: 'nearest' }); }
    clearTimeout(FEN.salleT); FEN.salleT = setTimeout(() => { if (dlg.open && $('#salle')) FEN.salle(); }, 5000);
  },
  async tables() {
    ouvrir('Les tables', '<p class="soft">Un instant…</p>'); let d;
    try { const r = await fetch(HTTP + '/tables'); d = await r.json(); if (!r.ok || !d.cours) throw 0; } catch (x) { ouvrir('Les tables', '<p>Le serveur de jeu ne répond pas. Réessayez dans un instant.</p>'); return; }
    if (!dlg.open) return;
    const eq = (n, a, b) => [n[a], n[b]].map(x => (x ? esc(x) : 'ordinateur')).join(' et ');
    const ligne = (x, fin) => `<li><div><b>${eq(x.noms, 0, 2)}</b> ${nb(x.scores[0])}<br><b>${eq(x.noms, 1, 3)}</b> ${nb(x.scores[1])}<br><span class="soft petit">${x.pub ? 'Partie rapide' : 'Entre amis'}${fin ? ' · ' + quand(x.t) : ' · en ' + nb(x.cible) + ' points'}</span></div>${fin ? '' : `<button type="button" class="b" data-o="regarder" data-x="${esc(x.oeil)}">Regarder</button>`}</li>`;
    ouvrir('Les tables', `<h3>En ce moment</h3>${d.cours.length ? `<ul class="tables">${d.cours.map(x => ligne(x)).join('')}</ul>` : '<p class="soft">Aucune table à regarder pour le moment. Les parties rapides y sont toujours ; une table entre amis y est si celui qui l’a créée le veut bien.</p>'}
      <h3>Dernières parties jouées</h3>${d.faites.length ? `<ul class="tables">${d.faites.map(x => ligne(x, true)).join('')}</ul>` : '<p class="soft">Pas encore de partie terminée.</p>'}
      <p class="soft petit">Les pseudos sont masqués : seules la première et la dernière lettre se voient. Un spectateur voit les cartes jouées, jamais les mains.</p>
      <div class="pile"><button type="button" class="b" data-m="tables">Actualiser</button><button type="button" class="b" data-m="classement">Le classement en ligne</button><button type="button" class="b" data-m="mesParties">Mes parties</button><a class="b" href="belote.html#ecran" target="_blank" rel="noopener">Écran du bar : la table du moment en grand</a></div>`);
  },
  voix() {
    ouvrir('Se parler pendant la partie', `<p>Activez votre micro pour parler avec les autres joueurs de la table. Vous entendrez ceux qui ont activé le leur.</p><p class="soft">La voix va directement d’un joueur à l’autre. Elle n’est ni enregistrée ni écoutée. Vous coupez votre micro quand vous voulez, avec le même bouton.</p><div class="pile"><button type="button" class="b or" data-o="voixEntrer">Activer mon micro</button><button type="button" class="b" data-m="fermer">Pas maintenant</button></div>`);
  },
  neuve() {
    ouvrir('Tout remettre à zéro ?', `<p>La partie en cours est abandonnée et les scores repartent de zéro${L ? ', pour toute la table' : ', avec le compte des parties gagnées'}. Une nouvelle partie commence.</p><div class="pile"><button type="button" class="b pri" data-m="oui-neuve">Oui, réinitialiser</button><button type="button" class="b" data-m="fermer">Non, je continue</button></div>`);
  },
  'oui-neuve'() { dlg.close(); if (L) envoyer({ a: 'raz' }); else { etat.bilan = { g: 0, p: 0 }; etat.hist = []; etat.stats = { d: 0, pr: 0, ok: 0, capP: 0, capC: 0, bel: 0, ded: 0, vu: '' }; voile.hidden = true; lancer(base()); } }
};

/* ---------- le conseil ---------- */
function conseil() {
  if (!aideOk()) return;
  const e = cur(); if (!attente || !e) return;
  if (attente.t === 'carte') {
    const c = X(e) ? D2.choisir(e, 0) : B.choisir(e, 0, rng, { mondes: 60, ms: 350 }); document.querySelectorAll('#main .conseil,#actions .conseil').forEach(x => x.classList.remove('conseil'));
    const b = document.querySelector(`#main [data-c="${c}"],#actions [data-c="${c}"]`); if (b) b.classList.add('conseil'); toast('Conseil : ' + B.nomCarte(c).toLowerCase());
  } else if (attente.t === 'enchere') {
    const a = X(e) ? D2.parler(e, 0) : B.parler(e, 0, rng, K(e) ? { mondes: 40 } : { mondes: 60, ms: 350 });
    if (K(e)) toast(a === 'passe' ? 'Conseil : passez.' : a === 'contre' ? 'Conseil : contrez, leur contrat paraît trop haut.' : 'Conseil : annoncez ' + motC(a).replace(' !', '') + '.');
    else toast(a === 'passe' ? 'Conseil : passez, la main est trop juste.' : 'Conseil : prenez à ' + B.NOMS[a] + '.');
  }
}

/* ---------- à plusieurs : une table sur le serveur, rejointe par un lien ou au hasard ---------- */
const LOCAL = location.hostname === 'localhost', HOTE = LOCAL ? 'localhost:8787' : 'belote-monjaux.clyra-nomads.workers.dev', HTTP = (LOCAL ? 'http://' : 'https://') + HOTE, WSS = (LOCAL ? 'ws://' : 'wss://') + HOTE;
/* Cinq expressions et cinq émoticônes, rien d'autre : pas de discussion libre. Une toutes les 4 secondes au plus (le serveur refuse le reste). */
const PHRASES = ['Bonjour !', 'Félicitations !', 'Super !', 'Pas de chance', 'Merci', '👍', '👏', '😂', '😮', '😢', 'Ça ragoune !', 'Accélère !']; /* les numéros ne bougent pas : 0 à 4, 10 et 11 sont des phrases, 5 à 9 des émoticônes */ let tDit = 0;
const monId = () => { if (!etat.id) { etat.id = Array.from(crypto.getRandomValues(new Uint8Array(20)), x => 'abcdefghijklmnopqrstuvwxyz0123456789'[x % 36]).join(''); sauver(); } return etat.id; };
const lien = code => location.origin + location.pathname + '#t=' + code;
const envoyer = o => { try { L.ws.send(JSON.stringify(o)); } catch (x) {} };
const nomSaisi = () => { const c = $('#nom'); if (c) { etat.nom = c.value.replace(/[<>&"'`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14); sauver(); } return etat.nom || ''; };
let tChrono = 0;
function chrono() {
  clearInterval(tChrono);
  const pas = () => { const z = $('#chrono') || $('#compte'), s = L ? Math.max(0, Math.ceil((L.fin - Date.now()) / 1000)) : 0; if (!L || !z || document.hidden) return; const txt = z.id === 'compte' ? String(s) : attente || (s > 0 && s <= 20 && !ORDI[(e => (e ? (e.phase === 'encheres' ? e.parle : e.aQui) : 0))(cur())]) ? ' · ' + s + ' s' : ''; if (z.textContent !== txt) z.textContent = txt; z.classList.toggle('presse', z.id === 'chrono' && s <= 10); };
  pas(); tChrono = setInterval(pas, 500);
}
function regarder(oeil) {
  oeil = String(oeil).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8); if (oeil.length !== 8) return;
  quitter(true); jeton++; attente = null; if (dlg.open) dlg.close();
  L = { code: '', oeil, e: null, d: null, file: Promise.resolve(), essais: 0, ferme: false, pose: '', fin: 0 };
  if (!ECRAN) history.replaceState(null, '', '#v=' + oeil); centre.innerHTML = ''; zMain.innerHTML = ''; zAct.innerHTML = '';
  ouvrirVoile('<h2>Un instant…</h2><p class="soft">On vous trouve une chaise près de la table.</p>'); brancher();
}
async function ouvrirTable(hasard) {
  if (hasard && !etat.nom) { FEN.pseudo(); return; }
  try { const r = await fetch(HTTP + (hasard ? '/hasard' : '/creer'), { method: 'POST' }), d = await r.json(); if (!r.ok || !d.code) throw 0; if (dlg.open) dlg.close(); rejoindre(d.code, true); }
  catch (x) { toast('Le serveur de jeu ne répond pas. Réessayez dans un instant.'); }
}
async function rejoindre(code, sur) {
  code = String(code).toUpperCase().replace(/[^A-Z0-9]/g, ''); if (code.length !== 6) { toast('Le code a 6 lettres ou chiffres.'); return; }
  if (!sur) { try { const r = await fetch(HTTP + '/t/' + code); if (r.status === 404) { history.replaceState(null, '', location.pathname); if (etat.table && etat.table.code === code) { etat.table = null; sauver(); } toast('Cette table n’existe plus.'); if (!L) revenir(); return; } } catch (x) { toast('Le serveur de jeu ne répond pas. Réessayez dans un instant.'); if (!L) revenir(); return; } }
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
    if (l.code && n % 3 === 0) fetch(HTTP + '/t/' + l.code).then(r => { if (r.status === 404 && L === l) { quitter(true); etat.table = null; sauver(); toast('Cette table n’existe plus.'); revenir(); } }).catch(() => {});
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
  { const b = $('#idT'); if (b) b.hidden = true; }
  if (!L) return; const l = L; voixQuitter(true); l.ferme = true; clearInterval(tChrono); clearTimeout(l.tRe); reseau(''); if (!silence && etat.table) { etat.table = null; sauver(); }
  try { if (!silence) l.ws.send(JSON.stringify({ a: 'lever' })); l.ws.close(); } catch (x) {}
  L = null; attente = null; $('#bVoix').hidden = true; NOMS = SOLO.slice(); ORDI = [0, 0, 0, 0]; LOIN = [0, 0, 0, 0]; if (!ECRAN) history.replaceState(null, '', location.pathname);
}
function revenir() { if (dlg.open) dlg.close(); voile.hidden = true; accueil(); }
/* Le code de la table entre amis, toujours au même endroit : au salon et dans le menu, avec de quoi le copier ou envoyer le lien. */
const codeBoite = () => { const c = L && L.d && !L.d.pub && !L.d.spec && (L.d.code || L.code); return c ? `<div class="codeT"><span>Code de la table</span><b>${esc(c)}</b><div class="choix2"><button type="button" data-o="copierCode">Copier le code</button><button type="button" data-o="inviter">Envoyer le lien</button></div><p class="soft petit">Vos amis tapent ce code dans « Jouer entre amis », ou ouvrent le lien.</p></div>` : ''; };
/* Pendant la partie, une petite mention « ID : CODE » en haut du tapis : un appui ouvre de quoi le copier ou l'envoyer. */
function idMaj() { const b = $('#idT'); if (!b) return; const d = L && L.d, c = d && !d.pub && !d.spec && d.phase === 'jeu' && (d.code || L.code); b.hidden = !c; if (c && b._c !== c) { b._c = c; b.textContent = 'ID : ' + c; b.setAttribute('aria-label', 'Code de la table : ' + c + '. Appuyer pour le partager'); } }
function inviter() {
  const u = lien(L.code), t = 'Viens jouer à la belote avec moi ! Table ' + L.code;
  if (navigator.share) navigator.share({ title: 'Belote', text: t, url: u }).catch(() => {});
  else if (navigator.clipboard) navigator.clipboard.writeText(u).then(() => toast('Lien copié : collez-le dans un message.'), () => toast(u));
  else toast(u);
}
/* La salle d'attente : qui est assis où, et le lien à envoyer. Dessinée une fois, puis seules les places changent (pour ne pas effacer le prénom en cours de frappe). */
/* Le tirage au sort des équipes : les prénoms roulent de place en place pendant deux secondes, puis se posent. Tous ceux de la table le voient. */
function tirage() {
  const l = L; l.tirFin = Date.now() + 2100;
  const t = setInterval(() => {
    if (L !== l || !$('#sPlaces')) { clearInterval(t); return; }
    if (Date.now() >= l.tirFin) { clearInterval(t); l.tirFin = 0; salon(); const z = $('#sPlaces'), p = l.d.places, n = k => (p[k] ? p[k].nom : 'un robot'); z.classList.remove('tireS'); void z.offsetWidth; z.classList.add('tireS'); son.annonce(); if (p.filter(Boolean).length > 1) toast(`Le sort a parlé : ${n(0)} et ${n(2)} contre ${n(1)} et ${n(3)}.`, 6000); return; }
    const noms = l.d.places.map(x => (x ? x.nom : '…')); for (let i = 3; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [noms[i], noms[j]] = [noms[j], noms[i]]; }
    [...document.querySelectorAll('#sPlaces .pl')].forEach((b, i) => { b.textContent = noms[i]; b.disabled = true; b.classList.remove('roule'); void b.offsetWidth; b.classList.add('roule'); }); son.carte();
  }, 130);
}
function salon() {
  const d = L.d, n = d.places.filter(Boolean).length, moi = d.places.findIndex(x => x && x.moi);
  dScore(); dSieges(); centre.innerHTML = ''; zMain.innerHTML = ''; zAct.innerHTML = '';
  if (!$('#salon')) ouvrirVoile(`<div id="salon" class="pile"><h2>${d.pub ? 'Partie rapide' : d.chez ? 'La table de ' + esc(d.chez) : 'Table ' + esc(d.code)}</h2><p class="soft" id="sExp"></p>
    ${d.pub ? '' : `${codeBoite()}`}
    <div id="sPlaces"></div><div id="sBas" class="pile"></div></div>`);
  const place = k => { const x = d.places[k]; return d.pub ? `<span class="pl${x ? (x.moi ? ' moi' : '') : ' vide'}">${x ? esc(x.nom) + (x.moi ? ' (vous)' : '') : 'On cherche…'}</span>` : `<button type="button" class="pl" data-o="asseoir" data-s="${k}" aria-pressed="${!!(x && x.moi)}" ${x && !x.moi ? 'disabled' : ''}>${x ? esc(x.nom) + (x.moi ? ' (vous)' : '') + (d.voix[k] ? MIC(d.voix[k] === 2) : '') : 'S’asseoir ici'}</button>`; };
  $('#sExp').innerHTML = d.duo && d.quatre ? 'On attend votre adversaire : la partie démarre dès qu’il s’assoit.<b id="compte" hidden></b>' : d.duo ? 'La partie commence dans <b id="compte"></b> secondes. Si personne ne s’assoit en face, un robot prend la place.' : d.quatre ? 'On attend que les 4 places soient prises : la partie démarre aussitôt.<b id="compte" hidden></b>' : d.pub ? 'La partie commence dans <b id="compte"></b> secondes, avec les joueurs arrivés. L’ordinateur prend les places vides.' : (d.chez ? 'Ici, on discute de vive voix entre amis, assis ou non, et on lance une partie quand on veut. ' : 'Envoyez le lien à vos amis, puis choisissez chacun une place. ') + 'Les partenaires sont dans la même équipe, face à face.';
  if (!d.pub && L.tirVu !== undefined && (d.tir || 0) !== L.tirVu) tirage(); L.tirVu = d.tir || 0;
  if (!(L.tirFin > Date.now())) $('#sPlaces').innerHTML = d.duo ? `<div class="equipe"><h3>Face à face</h3><div class="choix2">${place(0)}${place(1)}</div></div>` : `<div class="equipe"><h3>Équipe 1</h3><div class="choix2">${place(0)}${place(2)}</div></div><div class="equipe"><h3>Équipe 2</h3><div class="choix2">${place(1)}${place(3)}</div></div>`;
  const bon = n === 2 || n === 4;
  $('#sBas').innerHTML = (d.pub ? '' : `<p class="soft">${n === 3 ? 'On joue à 2 ou à 4, pas à 3 : il manque un joueur.' : n < 2 ? 'On joue à 2 ou à 4. À 2, deux robots prennent les autres places.' : n === 2 ? 'Vous êtes 2 : jouez tout de suite avec deux robots, ou attendez vos amis pour jouer à 4.' : 'La table est complète.'}</p>`
    + (R => (R.length ? `<p class="soft" id="sDebout"><b>Dans le salon, pas encore assis :</b> ${R.map((x, i) => (x ? esc(x) : 'un visiteur')).join(', ')}${specV(d) ? ' · ' + specV(d) + (specV(d) > 1 ? ' micros ouverts' : ' micro ouvert') : ''}</p>` : ''))(d.pub ? [] : qui(d)) + (d.hote && moi >= 0 && n > 1 && !d.duo ? '<button type="button" class="b" data-o="tirage">Tirer les équipes au sort</button>' : '') + voixSalon() + (moi < 0 ? '' : d.hote ? `<button type="button" class="b ${bon ? 'or' : ''}" data-o="lancer" ${bon ? '' : 'disabled'}>${n === 2 ? 'Jouer à 2, avec deux robots' : 'Lancer la partie'}</button>` : '<p><b>En attente du lancement de la partie…</b></p>'))
    + (d.pub || moi < 0 || d.vis === undefined ? '' : d.hote ? `<div><h3>Spectateurs</h3><div class="choix2"><button type="button" data-o="vis" data-x="0" aria-pressed="${!d.vis}">Non</button><button type="button" data-o="vis" data-x="1" aria-pressed="${!!d.vis}">Oui</button></div><p class="soft petit">Avec « Oui », la table apparaît dans la liste des tables et tout le monde peut la regarder. Les spectateurs voient vos prénoms et les cartes jouées, jamais les mains.</p></div>` : d.vis ? '<p class="soft petit">Cette table est ouverte aux spectateurs.</p>' : '')
    + (d.pub || moi < 0 || d.jeu === undefined ? '' : d.hote ? `<div><h3>Le jeu</h3><div class="choix2"><button type="button" data-o="jeu" data-x="belote" aria-pressed="${d.jeu !== 'coinche'}">Belote</button><button type="button" data-o="jeu" data-x="coinche" aria-pressed="${d.jeu === 'coinche'}">Coinche</button></div></div>` : d.jeu === 'coinche' ? '<p class="soft petit">On joue à la coinche.</p>' : '')
    + (d.pub || moi < 0 || d.ann === undefined || d.jeu === 'coinche' ? '' : d.hote ? `<div><h3>Annonces : tierce, cinquante, cent, carré</h3><div class="choix2"><button type="button" data-o="ann" data-x="0" aria-pressed="${!d.ann}">Sans</button><button type="button" data-o="ann" data-x="1" aria-pressed="${!!d.ann}">Avec</button></div></div>` : d.ann ? '<p class="soft petit">Partie avec annonces : tierce, cinquante, cent, carré.</p>' : '')
    + (d.fixe ? `<p><b>Table en ${nb(d.fixe)} points${d.duo ? ', face à face' : d.quatre ? ', à 4 joueurs : la partie démarre quand les 4 places sont prises' : ''}.</b></p>` : moi < 0 || d.places[moi].vote === undefined || d.jeu === 'coinche' ? '' : (v => `<div><h3>Partie en 501 ou en 1 001 points ? Votre vote</h3><div class="choix2"><button type="button" data-o="vote" data-x="501" aria-pressed="${d.places[moi].vote === 501}">501${v[0] ? ' · ' + v[0] + ' voix' : ''}</button><button type="button" data-o="vote" data-x="1001" aria-pressed="${d.places[moi].vote === 1001}">1 001${v[1] ? ' · ' + v[1] + ' voix' : ''}</button></div><p class="soft petit">Le plus de voix l’emporte. À égalité, tirage au sort. Si personne ne vote, la partie est en 501.</p></div>`)([501, 1001].map(c => d.places.filter(x => x && x.vote === c).length)))
    + '<button type="button" class="raz" data-o="quitter">Quitter la table</button>';
  L.fin = Date.now() + d.reste; chrono();
}
/* Un message du serveur : on montre ce qui vient de se passer (carte posée, pli ramassé), puis l'état d'arrivée. */
async function traiter(l, d) {
  if (L !== l) return;
  if (d.t === 'dit') { dire(d.j, PHRASES[d.n] || '', 2300); const b = $('#s' + d.j + ' .bulle'); if (b) b.classList.toggle('emo', d.n >= 5 && d.n < 10); return; }
  if (d.t === 'ailleurs') { toast('Cette table part à 2 : on vous cherche une autre table.'); l.ferme = true; L = null; ouvrirTable(true); return; }
  if (d.t === 'refus') { toast('On joue à 2 ou à 4, pas à 3 : cette place reste à l’ordinateur pour l’instant.'); return; }
  if (d.t === 'rtc') { voixRecu(d); return; }
  if (d.t === 'dehors') { quitter(false); revenir(); toast('L’hôte de la table vous a retiré des spectateurs.', 5000); return; }
  if (d.t === 'voixPleine') { voixQuitter(true); voixSuivre(); toast('Quatre spectateurs parlent déjà : attendez qu’une place se libère.'); return; }
  if (d.t !== 'etat') return;
  let nouvelle = false; const note = (t, ms) => { nouvelle = true; toast(t, ms); };
  if (l.d && l.d.assis && d.assis && l.d.phase === 'jeu' && d.phase === 'jeu' && l.d.moi === d.moi) for (let j = 1; j < 4; j++) { const a = l.d.noms[j], b = d.noms[j]; if (!a.ordi && b.ordi) note(a.nom + ' a quitté la table : l’ordinateur le remplace.', 4000); else if (!a.ordi && !b.ordi && a.la && !b.la) note(b.nom + ' a perdu la connexion : l’ordinateur joue pour lui en attendant.', 4000); else if (!a.ordi && !b.ordi && !a.la && b.la) note(b.nom + ' est de retour.'); else if (a.ordi && !b.ordi) note(b.nom + ' prend la place de l’ordinateur.'); }
  if (l.code && d.assis && !(d.e && d.e.phase === 'finPartie')) { if (!etat.table || etat.table.code !== l.code || Date.now() - etat.table.t > 60000) { etat.table = { code: l.code, t: Date.now() }; sauver(); } } else if (l.code && etat.table && etat.table.code === l.code && d.e && d.e.phase === 'finPartie') { etat.table = null; sauver(); }
  const avant = l.e, ev = d.ev || [], e = d.e || null, vif = () => L === l, s2 = j => (X(e) ? j * 2 : j); l.d = d; attente = null; if ($('#sonT') && dlg.open) FEN.son(); { const R = qui(d), av = l.regards || []; if (d.phase === 'jeu' && !nouvelle && l.regards) { const k = av.slice(), neufs = R.filter(n => { const i = k.indexOf(n); if (i < 0) return true; k.splice(i, 1); return false; }); if (neufs.length) toast(neufs.length === 1 ? (neufs[0] || 'Un visiteur') + ' regarde la partie.' : neufs.length + ' spectateurs de plus regardent la partie.'); } l.regards = R; const ns = Array.isArray(d.voix) ? d.voix.slice(4).filter(x => x).length : 0; if (d.assis && ns > (l.vspec || 0)) toast('Un spectateur a ouvert son micro. Pour ne pas l’entendre, touchez l’œil en haut du tapis.'); l.vspec = ns; } dYeux(); d.vocal = Array.isArray(d.voix); if (!d.vocal) { d.voix = [0, 0, 0, 0]; d.moi = -1; } voixSuivre();
  NOMS = d.noms.map((x, j) => (j === 0 && d.assis ? 'Vous' : x.nom)); ORDI = d.noms.map(x => (x.ordi ? 1 : 0)); LOIN = d.noms.map(x => (!x.ordi && !x.la ? 1 : 0));
  if (d.phase === 'salon' || !e) { l.e = null; salon(); return; }
  /* Partie neuve à plusieurs : seul le premier joueur assis la signale, pour ne la compter qu'une fois. */
  if (d.assis && (avant ? avant.phase === 'finPartie' && e.phase !== 'finPartie' : $('#salon')) && d.places.findIndex(Boolean) === d.places.findIndex(x => x && x.moi)) { l.e = e; compteJeu(d.pub ? 'hasard' : 'amis'); }
  if ($('#salon')) { voile.hidden = true; voile.innerHTML = ''; const g = d.tirage; if (g && !d.fixe && e.jeu !== 'coinche' && g.n[0] + g.n[1]) toast(g.sort ? 'Égalité, ' + g.n[0] + ' voix partout : le tirage au sort donne une partie en ' + nb(g.c) + ' points.' : 'Partie en ' + nb(g.c) + ' points : ' + Math.max(g.n[0], g.n[1]) + ' voix contre ' + Math.min(g.n[0], g.n[1]) + '.', 5000); }
  const c = ev.find(x => x.t === 'carte'), p = ev.find(x => x.t === 'pli');
  if (c && avant && avant.phase === 'jeu' && avant.mains) {
    l.e = e; if (l.pose === c.c) l.pose = ''; else poser(c.j, c.c, true);
    dMain(); dSieges(); dActions();
    dits(ev);
    if (p) {
      const g = centre.querySelector(`[data-c="${p.pli.find(x => x.j === p.g).c}"]`); if (g) g.classList.add('gagne');
      await pause(e.phase !== 'jeu' ? 2250 : 1250); if (!vif()) return; son.pli(); centre.classList.add('part', 'vers-' + POS[s2(p.g)]); await pause(430); if (!vif()) return; centre.className = 'centre'; centre.innerHTML = '';
    }
    dScore();
  } else {
    l.pose = ''; const x = ev.find(y => y.t === 'passe' || y.t === 'prise'), xc = K(e) && ev.find(y => y.t === 'passe' || y.t === 'enchere' || y.t === 'contre' || y.t === 'surcontre');
    if (xc) { if (xc.j !== 0 && avant && avant.mains) { dire(xc.j, motC(xc.t === 'enchere' ? (xc.v === 250 ? 'capot' : xc.v) + ':' + xc.atout : xc.t), xc.t === 'passe' ? 1100 : 1800); if (xc.t !== 'passe') son.annonce(); } }
    else if (x && x.j !== 0 && avant && avant.mains) { dire(s2(x.j), x.t === 'passe' ? (x.tour === 1 ? 'Je passe' : 'Deux') : x.tour === 1 ? 'Je prends !' : maj(B.NOMS[x.atout]) + ' !', x.t === 'passe' ? 1100 : 1700); if (x.t === 'prise') { await pause(1000); if (!vif()) return; } }
    const pr = !K(e) && ev.find(y => y.t === 'prise'); if (pr) { await suiteDonne(s2(pr.j), s2(e.donneur), X(e) ? [0, 2] : [0, 1, 2, 3]); if (!vif()) return; son.donne(); }
    l.e = e; if (ev.some(y => y.t === 'donne')) son.donne(); neuve = ev.some(y => y.t === 'donne' || (y.t === 'prise' && !K(e))); toutDessiner(); neuve = false; if (ev.some(y => y.t === 'prise')) mesAnnonces(e.anMoi);
  }
  armer(l);
}
/* Ce que le joueur peut faire maintenant */
function armer(l) {
  const e = l.e, d = l.d; l.fin = Date.now() + d.reste;
  if (e.phase === 'finPartie') { dMain(); dActions(); finPartie(); return; }
  if (e.phase === 'finDonne') {
    if (l.bilan !== e.donnes.length || voile.hidden) { l.bilan = e.donnes.length; const p = phraseDonne(e); ouvrirVoile(`<h2>${p.titre}</h2><p class="soft">${p.qui}</p>${tableCompte(e)}${p.note ? `<p class="soft">${p.note}</p>` : ''}${d.assis ? '<button type="button" class="b or" data-v="suite">Donne suivante</button>' : ''}`); }
    attente = { t: 'suite', ok: () => envoyer({ a: 'suite' }) }; dMain(); dActions(); if (d.assis) compteSuite(() => Math.ceil((l.fin - Date.now()) / 1000)); return;
  }
  if (!$('#prendre')) voile.hidden = true;
  if (d.assis && e.phase === 'encheres' && e.parle === 0) attente = { t: 'enchere', ok: x => { attente = null; dActions(); envoyer({ a: 'enchere', x }); } };
  else if (d.assis && e.phase === 'jeu' && e.aQui === 0 && e.pli.length < 4) attente = { son: l.tic !== (l.tic = e.nb * 10 + e.pli.length) && son.tour(), t: 'carte', ok: c => { attente = null; l.pose = c; poser(0, c, true); const b = document.querySelector(`#main [data-c="${c}"],#actions [data-c="${c}"]`); if (b) b.remove(); zMain.classList.remove('choix'); dActions(); envoyer({ a: 'carte', x: c }); } };
  if (attente && attente.t === 'carte' && e.mains[0].every(Boolean) && seule(e)) { const a = attente, c = seule(e); setTimeout(() => { if (attente === a && L === l) a.ok(c); }, 650); } /* la dernière carte de la donne part toute seule */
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
    const a = AM, etatDe = x => (/^T-/.test(x.table || '') ? 'À une table de tarot' : x.table ? 'À une table entre amis' : x.salle ? 'À la ' + FEN.nomT(x.salle).replace('Table', 'table') + (x.jeu ? ', en pleine partie' : '') : x.la ? 'En ligne' : 'Absent'), ici = maTable() || (L && L.d && L.d.assis && L.d.salle ? L.d.salle : 0);
    ouvrir(T, `<div id="amis" class="pile">
      <div class="moncode"><span>Mon pseudo<b>${esc(a.nom)}</b></span><span id="monGrade" class="soft petit"></span></div>
      ${a.unique === false ? '<p class="alerte">Un autre joueur porte déjà ce pseudo. Changez le vôtre ci-dessous pour que vos amis vous trouvent.</p>' : ''}
      ${a.dem.length ? `<div><h3>${a.dem.length > 1 ? 'Demandes reçues' : 'Demande reçue'}</h3><ul class="tables">${a.dem.map(x => `<li><div><b>${esc(x.n)}</b><br><span class="soft petit">veut être votre ami</span></div><span class="deux"><button type="button" class="b or" data-o="amiOui" data-x="${x.c}">Accepter</button><button type="button" class="b" data-o="amiNon" data-x="${x.c}">Refuser</button></span></li>`).join('')}</ul></div>` : ''}
      <div><h3>${a.amis.length ? 'Mes amis' : 'Pas encore d’ami'}</h3>${a.amis.length ? `<ul class="tables">${a.amis.map(x => `<li><div><button type="button" class="lienJ" data-o="fiche" data-x="${x.c}"><b><i class="pt${x.la ? ' la' : ''}"></i>${esc(x.n)}</b></button><br><span class="soft petit">${etatDe(x)}</span></div><span class="deux">${x.table && x.table !== maTable() ? `<button type="button" class="b or" data-o="amiTable" data-x="${x.table}">Rejoindre</button>` : x.salle && x.salle !== ici ? (x.jeu ? (x.oeil ? `<button type="button" class="b" data-o="regarder" data-x="${esc(x.oeil)}">Regarder</button>` : '') : x.plein ? '' : `<button type="button" class="b or" data-o="salleAsseoir" data-x="${x.salle}">Rejoindre</button>`) : x.la && ici && !x.table && !x.salle ? `<button type="button" class="b" data-o="amiInviter" data-x="${x.c}">Inviter</button>` : ''}<button type="button" class="b mince" data-o="amiRetirerDemande" data-x="${x.c}" data-n="${esc(x.n)}" aria-label="Retirer ${esc(x.n)} de mes amis">×</button></span></li>`).join('')}</ul>` : '<p class="soft">Tapez le pseudo d’un ami ci-dessous, ou envoyez-lui une invitation. Dès qu’il accepte, vous vous voyez en ligne.</p>'}</div>
      <form class="ajout" id="fAmi"><label class="champ"><span>Ajouter un ami : son pseudo</span><input type="text" id="pseudoAmi" maxlength="14" autocomplete="off" autocapitalize="words" spellcheck="false" placeholder="Son pseudo"></label><button class="b">Inviter</button></form>
      <button type="button" class="b" data-o="amiLien">Envoyer une invitation par message</button>
      ${a.env ? `<p class="soft petit">${a.env > 1 ? a.env + ' invitations envoyées attendent' : 'Une invitation envoyée attend'} une réponse.</p>` : ''}
      <p class="soft petit">Vos amis voient à quelle table vous êtes et peuvent vous y rejoindre. Assis à une table, vous pouvez inviter un ami en ligne : l’invitation s’affiche chez lui. Touchez un pseudo pour voir sa fiche.</p>
      ${choixImg()}
      <div id="trophees"></div>
      <div class="rang3"><button type="button" class="raz" data-m="pseudo2">Changer de pseudo</button><button type="button" class="raz" data-o="amiSecret">Relier un appareil</button><button type="button" class="raz" data-m="amiEffacer">Tout effacer</button></div></div>`);
    fetch(HTTP + '/classement?id=' + monId()).then(x => x.json()).then(c => { const z = $('#monGrade'), t = $('#trophees'), m = c && c.moi; if (!m) return; if (z) z.innerHTML = `<span class="grade g${m.gr}">${GR[m.gr]}</span> ${nb(m.p)} point${m.p > 1 ? 's' : ''}`;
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
  /* La fiche d'un joueur : grade, statistiques, trophées gagnés, et de quoi le demander en ami. Pas de message privé. */
  async fiche(c) {
    ouvrir('Fiche du joueur', '<p class="soft">Un instant…</p>'); let d = null;
    try { const r = await fetch(HTTP + '/amis', { method: 'POST', body: JSON.stringify({ id: monId(), op: 'fiche', code: c }) }); d = await r.json(); } catch (x) {}
    if (!dlg.open) return; const m = d && d.fiche; if (!m) { ouvrir('Fiche du joueur', '<p>Cette fiche n’est pas disponible pour l’instant.</p>'); return; }
    m.per = m.j - m.g; const eus = TROPHEES.map(x => [x, x[2].filter(p => (m[x[0]] || 0) >= p)]).filter(y => y[1].length), st = (t, v) => `<span><b>${nb(v)}</b>${t}</span>`;
    ouvrir('Fiche du joueur', `<div class="ficheJ pile"><div class="moncode"><span>${m.ami ? 'Votre ami' : m.moi ? 'Vous' : 'Joueur'}<b>${esc(m.n)}</b></span><span class="soft petit"><span class="grade g${m.gr}">${GR[m.gr]}</span> ${nb(m.p)} point${m.p > 1 ? 's' : ''}</span></div>
      <div class="stats">${st('parties', m.j)}${st('gagnées', m.g)}${st('% de victoires', m.j ? Math.round(100 * m.g / m.j) : 0)}${st('capots', m.cap)}${st('belotes', m.bel)}${st('fois dedans', m.ded)}</div>
      <div><h3>Trophées</h3>${eus.length ? `<ul class="tables">${eus.map(y => `<li><div><b>${y[0][1]}</b><br><span class="soft petit">palier ${nb(y[1][y[1].length - 1])} atteint</span></div></li>`).join('')}</ul>` : '<p class="soft petit">Pas encore de trophée : le premier se gagne à 100.</p>'}</div>
      ${m.moi ? '' : m.ami ? `<p class="soft">Vous êtes amis.</p><button type="button" class="b or" data-o="chez" data-x="${m.c}">Aller à sa table</button>` : m.env ? '<p class="soft">Demande d’ami envoyée : elle attend sa réponse.</p>' : !etat.ami ? '<button type="button" class="b or" data-m="copains">Créer mon espace joueur pour le demander en ami</button>' : m.dem ? `<button type="button" class="b or" data-o="amiOui" data-x="${m.c}">Accepter sa demande d’ami</button>` : `<button type="button" class="b or" data-o="ficheAmi" data-x="${m.c}">Demander en ami</button>`}
      ${m.ami || m.moi ? '' : '<p class="soft petit">Son pseudo reste masqué tant que vous n’êtes pas amis. Seules les parties à plusieurs comptent.</p>'}</div>`);
  },
  image() { ouvrir('Mon image', choixImg() + '<button type="button" class="b or" data-m="fermer">C’est bon</button>'); },
  trophees() { FEN.copains(); let n = 0; const t = setInterval(() => { const z = $('#trophees'); if (z && z.children.length) { z.scrollIntoView({ block: 'start' }); clearInterval(t); } else if (++n > 20) clearInterval(t); }, 200); },
  rejoindre() {
    ouvrir('Jouer entre amis', `<button type="button" class="b or" data-o="chez">Ouvrir ma table</button><p class="soft petit">Votre table à vous, toujours la même : vos amis y entrent d’un toucher, depuis « Amis », sans code. On y discute de vive voix, puis on joue quand on veut.</p><button type="button" class="b" data-o="creer">Créer une table et inviter par lien ou par code</button><form class="pile" id="fCode"><label class="champ"><span>Un ami vous a donné un code ? Tapez-le ici</span><input type="text" id="code" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABC234"></label><button class="b or">Rejoindre la table</button></form>
      <p class="soft">Ni amis ni code sous la main ? Jouez tout de suite avec des joueurs au hasard.</p><button type="button" class="b" data-o="hasard">Partie rapide, joueurs au hasard</button>`);
  },
  /* Les petits interrupteurs de la table : mon micro, ce que j'écoute, et pour l'hôte qui peut regarder. */
  code() { const h = codeBoite(); if (h) ouvrir('Inviter à cette table', h); },
  son() {
    if (!L || !L.d) return; const d = L.d, R = qui(d), vp = voixPossible(), sp = d.vocal && !d.pub && d.voix.length > 4, hote = d.hote && !d.pub && d.vis !== undefined;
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
  yeux() { if (!L || !L.d) return; const R = qui(L.d); ouvrir('Qui regarde ?', R.length ? `<ul class="tables">${specListe()}</ul><p class="soft petit">Un spectateur voit les cartes jouées, jamais les mains. Il ne peut pas jouer.${L.d.vocal && !L.d.pub && L.d.voix.length > 4 ? ' À cette table entre amis, ceux qui sont venus par le lien de la table peuvent parler s’ils ouvrent leur micro.' : ''}</p>${L.d.vocal && !L.d.pub && L.d.voix.length > 4 ? `<button type="button" class="b" data-o="specSon">${etat.regl.sansSpec ? 'Réentendre les spectateurs' : 'Couper la voix des spectateurs'}</button><p class="soft petit">${etat.regl.sansSpec ? 'Vous n’entendez plus les spectateurs. Les autres joueurs les entendent encore.' : 'Ce réglage ne vaut que pour vous.'}</p>` : ''}` : '<p class="soft">Personne ne regarde pour le moment.</p>'); },
  amis() {
    ouvrir('Jouer avec des amis', `<p>Créez une table, puis envoyez le lien à vos amis. On joue à 2 ou à 4 : à 2, l’ordinateur prend les deux autres places.</p>
      <button type="button" class="b or" data-o="creer">Créer une table</button>
      <form class="pile" id="fCode"><label class="champ"><span>Ou tapez le code reçu</span><input type="text" id="code" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABC234"></label><button class="b">Rejoindre la table</button></form>`);
  },
  pseudo() {
    ouvrir('Votre pseudo', `<p class="soft">Les autres joueurs le verront. Un prénom ou un surnom suffit.</p><form class="pile" id="fPseudo"><label class="champ"><span>Pseudo</span><input type="text" id="nom" maxlength="14" autocomplete="nickname" autocapitalize="words" value="${esc(etat.nom || '')}"></label><button class="b or">Trouver une table</button></form>`);
  },
  contrat() {
    const e = cur(); if (!K(e) || !attente || attente.t !== 'enchere') return; const p = B.permisC(e), V = B.CONTRATS.filter(v => p.min && v >= p.min); if (!V.length) return;
    if (!V.includes(+CK.v)) CK.v = V[0]; if (!B.COULEURS.includes(CK.a)) CK.a = '';
    const v = +CK.v, mot = v === 250 ? 'capot' : v;
    ouvrir('Votre contrat', `<div><h3>Combien de points ?</h3><div class="choix2 choix5">${V.map(x => `<button type="button" data-ck="v" data-x="${x}" aria-pressed="${x === v}">${x === 250 ? 'Capot' : x}</button>`).join('')}</div></div>
      <div><h3>À quel atout ?</h3><div class="choix2 choix4">${B.COULEURS.map(x => `<button type="button" data-ck="a" data-x="${x}" aria-pressed="${x === CK.a}" aria-label="${B.NOMS[x]}">${sym(x)}${maj(B.NOMS[x])}</button>`).join('')}</div></div>
      <button type="button" class="b or" ${CK.a ? `data-e="${mot}:${CK.a}"` : 'disabled'}>${CK.a ? 'Annoncer ' + (v === 250 ? 'le capot' : v) + ' à ' + B.NOMS[CK.a] : 'Choisissez l’atout'}</button>
      <p class="soft petit">${v === 250 ? 'Capot : votre équipe doit gagner les 8 plis.' : 'Votre équipe devra faire au moins ' + v + ' points, belote comprise.'}</p>`);
  },
  dire() { const sec = Math.ceil((tDit + 12000 - Date.now()) / 1000), bt = (p, i) => `<button type="button" data-p="${i}">${p}</button>`; ouvrir('Dire quelque chose', `<div class="dits">${PHRASES.slice(0, 5).map(bt).join('')}${PHRASES.slice(10).map((p, i) => bt(p, i + 10)).join('')}</div><div class="emos">${PHRASES.slice(5, 10).map((p, i) => bt(p, i + 5)).join('')}</div>${sec > 0 ? '<p class="soft petit">Un instant : une expression toutes les 4 secondes.</p>' : ''}`); },
  places() {
    const d = L && L.d; if (!d) return;
    ouvrir('La partie a commencé', `<div id="prendre" class="pile"><p>Vous pouvez regarder, ou prendre la place d’un ordinateur.</p><label class="champ"><span>Votre prénom</span><input type="text" id="nom" maxlength="14" autocomplete="given-name" value="${esc(etat.nom || '')}"></label>
      <div class="choix2">${d.places.map((x, k) => (x ? '' : `<button type="button" data-o="asseoir" data-s="${k}">Équipe ${k % 2 + 1}, place libre</button>`)).join('')}</div><button type="button" class="b" data-m="fermer">Regarder la partie</button></div>`);
  }
});
/* ---------- se parler de vive voix, à une table entre amis ----------
   La voix va directement d'un joueur à l'autre (WebRTC) ; le serveur de jeu ne fait que mettre en relation. Rien n'est enregistré. */
const CK = { v: 0, a: '' };
const MIC = m => `<svg class="mic${m ? ' muet' : ''}" viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11a6.500 6.500 0 0 0 13 0M12 17.500V21"/>${m ? '<path d="M4 4l16 16"/>' : ''}</svg>`;
const V = { etat: 0, flux: null, pcs: {} };
const GLACE = { iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }, { urls: 'stun:stun.l.google.com:19302' }] };
if (location.hostname === 'localhost') window.__belote = { V, get L() { return L; }, get PAR() { return PAR; } }; /* pour les essais */
const moiV = d => (d.moi >= 0 ? d.moi : d.poste >= 4 ? d.poste : -1), specV = d => d.voix.slice(4).filter(x => x).length;
const voixPossible = () => !!(L && L.d && L.d.vocal && !L.d.pub && (L.d.assis || (L.d.voix.length > 4 && !L.oeil && !L.d.spec)) && window.RTCPeerConnection && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
/* Qui parle ? On écoute le volume de chaque voix cinq fois par seconde et on entoure de vert celui qui parle. Rien n'est gardé. */
const PAR = { ctx: null, an: {}, t: 0 };
function parEcoute(k, flux) {
  try { const A = window.AudioContext || window.webkitAudioContext; if (!A || !flux) return; parStop(k, true); PAR.ctx = PAR.ctx || new A(); if (PAR.ctx.state !== 'running') PAR.ctx.resume();
    const s = PAR.ctx.createMediaStreamSource(flux), an = PAR.ctx.createAnalyser(); an.fftSize = 256; s.connect(an); PAR.an[k] = { s, an, buf: new Uint8Array(128), n: 0 }; if (!PAR.t) PAR.t = setInterval(parTic, 200); } catch (x) {}
}
function parStop(k, garde) { const p = PAR.an[k]; if (p) { try { p.s.disconnect(); } catch (x) {} delete PAR.an[k]; } if (!garde && !Object.keys(PAR.an).length && PAR.t) { clearInterval(PAR.t); PAR.t = 0; parTic(); } }
function parTic() {
  const d = L && L.d, me = d ? moiV(d) : -1, S = [0, 0, 0, 0]; let spec = 0;
  for (const k in PAR.an) { const p = PAR.an[k]; p.an.getByteTimeDomainData(p.buf); let q = 0; for (let i = 0; i < 128; i++) { const x = (p.buf[i] - 128) / 128; q += x * x; }
    p.n = Math.sqrt(q / 128) > 0.02 ? 3 : Math.max(0, p.n - 1); if (!p.n || !d) continue; /* le halo tient un peu plus d'une demi-seconde : il ne clignote pas entre deux mots */
    if (k === 'moi') { if (me >= 0 && me < 4) S[0] = 1; else spec = 1; } else if (+k >= 4) spec = 1; else S[me >= 0 && me < 4 ? (+k - me + 4) % 4 : +k] = 1; }
  for (let j = 0; j < 4; j++) { const z = $('#s' + j); if (z) z.classList.toggle('parleV', !!S[j]); const b = $('#sPlaces [data-s="' + (me >= 0 && me < 4 ? (j + me) % 4 : j) + '"]'); if (b) b.classList.toggle('parleV', !!S[j]); } const ds = $('#sDebout'); if (ds) ds.classList.toggle('parleV', !!spec); const y = $('#yeux'); if (y) y.classList.toggle('parleV', !!spec);
}
function voixFermer(k) { const p = V.pcs[k]; if (!p) return; parStop(k); delete V.pcs[k]; try { p.pc.close(); } catch (x) {} p.audio.srcObject = null; p.audio.remove(); }
function voixLien(k, appelle) {
  voixFermer(k);
  const pc = new RTCPeerConnection(GLACE), audio = document.createElement('audio'), p = V.pcs[k] = { pc, audio, file: [], pret: false };
  audio.autoplay = true; audio.playsInline = true; audio.hidden = true; audio.muted = k >= 4 ? !!etat.regl.sansSpec : !!etat.regl.sansTable; document.body.appendChild(audio);
  V.flux.getTracks().forEach(t => pc.addTrack(t, V.flux));
  pc.onicecandidate = e => { if (e.candidate) envoyer({ a: 'rtc', to: k, d: { c: e.candidate } }); };
  pc.ontrack = e => { parEcoute(k, e.streams[0]); audio.srcObject = e.streams[0]; const r = audio.play(); if (r && r.catch) r.catch(() => {}); };
  pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed' && V.pcs[k] === p) { voixFermer(k); const me = L && L.d ? moiV(L.d) : -1; if (!p.refait && me >= 0 && L.d.voix[k] && me < k) { voixLien(k, true).refait = true; } else if (me >= 0 && me < k) toast('La voix ne passe pas avec ' + (k < 4 && me < 4 ? NOMS[(k - me + 4) % 4] : k < 4 ? 'un joueur' : 'un spectateur') + '.'); } };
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
const voixGel = () => { const e = L && L.d && (L.d.e || L.e); return !!(e && L.d.phase === 'jeu' && e.phase === 'encheres'); }; /* l'état tout juste reçu : les micros rouvrent dès la fin des enchères */
function voixSuivre() {
  const d = L && L.d, b = $('#bVoix');
  if (V.flux) { const g = voixGel(), on = V.etat === 1 && !g; V.flux.getAudioTracks().forEach(t => { if (t.enabled !== on) t.enabled = on; }); if (V.etat === 1 && !g && V.gel) toast('Micros rouverts.', 2200); V.gel = g; }
  if (V.etat && !voixPossible()) voixQuitter(true);
  if (b) { b.hidden = !voixPossible() || d.phase !== 'jeu'; b.className = 'mini rond' + (V.etat === 1 && !voixGel() ? ' on' : V.etat ? ' muet' : ''); b.innerHTML = MIC(V.etat === 2 || (V.etat === 1 && voixGel())); b.setAttribute('aria-label', V.etat === 1 ? 'Micro ouvert : couper mon micro' : V.etat === 2 ? 'Micro coupé : rouvrir mon micro' : 'Se parler : activer mon micro'); }
  { let g = $('#gelV'); const on = !!(d && d.vocal && !d.pub && d.phase === 'jeu' && voixGel() && (V.etat || d.voix.some(x => x)));
    if (on && !g) { g = document.createElement('p'); g.id = 'gelV'; g.innerHTML = MIC(true) + '<span>Micros coupés pendant les enchères</span>'; $('#tapis').appendChild(g); } if (g) g.hidden = !on; }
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
  tirage() { envoyer({ a: 'tirage' }); },
  copierCode() { const c = L && (L.d && L.d.code || L.code); if (!c) return; if (navigator.clipboard) navigator.clipboard.writeText(c).then(() => toast('Code copié : ' + c), () => toast('Le code de la table : ' + c, 6000)); else toast('Le code de la table : ' + c, 6000); },
  sonMic() { if (!V.etat) { FEN.voix(); return; } voixMuet(); FEN.son(); },
  sonTable() { etat.regl.sansTable = !etat.regl.sansTable; sauver(); Object.keys(V.pcs).forEach(k => { if (+k < 4) V.pcs[k].audio.muted = !!etat.regl.sansTable; }); FEN.son(); },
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
    let r = null; try { const x = await fetch(HTTP + '/amis', { method: 'POST', body: JSON.stringify({ id: monId(), op: 'chez', code: d.x || '' }) }); r = await x.json(); } catch (e) {}
    if (!r || !r.chez) { toast(r && r.erreur === 'ami' ? 'Cette table est réservée à ses amis.' : r && r.erreur === 'espace' ? 'Créez d’abord votre espace joueur.' : 'Le serveur de jeu ne répond pas. Réessayez dans un instant.'); return; }
    if (dlg.open) dlg.close(); rejoindre(r.chez);
  },
  async ficheAmi(d) { await amisAppel('demander', { code: d.x }); FEN.fiche(d.x); },
  async amiInviter(d) { const t = maTable(), n = L && L.d && L.d.salle ? L.d.salle : 0; if (!t && !n) { toast('Asseyez-vous d’abord à une table.'); return; } await amisAppel('inviter', { code: d.x, salle: n }); },
  invOui(d) { if (dlg.open) dlg.close(); if (d.t) GESTES.amiTable({ x: d.t }); else if (d.n) GESTES.salleAsseoir({ x: d.n }); },
  async amiEffacerOui() { await amisAppel('effacer'); clearInterval(tAmis); etat.ami = false; etat.amiCode = ''; AM = null; sauver(); dlg.close(); amisBadge(); toast('C’est effacé.'); },
  pli() { etat.regl.pli = !etat.regl.pli; sauver(); dPli(); outils(); document.body.classList.remove('deroule'); if (!GRAND.matches) { if (etat.regl.pli) toast(cur() && cur().dernier ? 'Le dernier pli reste affiché en petit, en haut à droite. Touchez-le pour le masquer.' : 'Le dernier pli s’affichera en petit, en haut à droite.'); else toast('Dernier pli masqué.'); } }, pliPetit() { etat.regl.pli = !etat.regl.pli; sauver(); dPli(); outils(); if (dlg.open) dlg.close(); toast(etat.regl.pli ? 'Le dernier pli reste affiché en petit, en haut à droite.' : 'Dernier pli masqué.'); }, pliFermer() { etat.regl.pli = false; sauver(); dPli(); outils(); },
  vote(d) { envoyer({ a: 'vote', x: +d.x }); }, cibleSeul(d) { etat.regl.cible = +d.x === 501 ? 501 : 1001; sauver(); if (dlg.open) FEN.menu(); else accueil(); },
  bruit() { etat.regl.son = !etat.regl.son; sauver(); outils(); son.carte(); }, vitesse() { etat.regl.vite = !etat.regl.vite; sauver(); outils(); },
  specSon() { etat.regl.sansSpec = !etat.regl.sansSpec; sauver(); Object.keys(V.pcs).forEach(k => { if (+k >= 4) V.pcs[k].audio.muted = !!etat.regl.sansSpec; }); dYeux(); if ($('#sonT')) FEN.son(); else FEN.yeux(); toast(etat.regl.sansSpec ? 'Vous n’entendez plus les spectateurs.' : 'Vous entendez de nouveau les spectateurs.'); },
  micro() { FEN.son(); }, plein() { try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); } catch (x) {} },
  voixEntrer() { if (dlg.open) dlg.close(); voixEntrer(); }, voixMuet() { voixMuet(); if (dlg.open) FEN.menu(); }, voixQuitter() { voixQuitter(false); if (dlg.open) dlg.close(); },
  creer() { ouvrirTable(false); }, hasard() { ouvrirTable(true); }, inviter() { if (L) inviter(); },
  quitter() {
    if (L && L.d && L.d.assis && L.e && L.e.phase !== 'finPartie' && L.d.phase === 'jeu') { ouvrir('Quitter la partie ?', `<p>L’ordinateur prendra votre place jusqu’à la fin. ${L.d.pub ? '' : 'Vous pourrez revenir avec le lien de la table tant que la partie dure.'}</p><div class="pile"><button type="button" class="b or" data-m="fermer">Rester à la table</button><button type="button" class="b" data-o="quitterOui">Quitter la partie</button></div>`); return; }
    quitter(false); revenir();
  },
  quitterOui() { quitter(false); revenir(); },
  retable() { const c = etat.table && etat.table.code; if (c) rejoindre(c); },
  asseoir(d) { const n = nomSaisi(); if (!n) { toast('Écrivez d’abord votre prénom.'); const c = $('#nom'); if (c) c.focus(); return; } envoyer({ a: 'asseoir', s: +d.s, nom: n }); if (dlg.open) dlg.close(); },
  lancer() { envoyer({ a: 'lancer' }); },
  regarder(d) { regarder(d.x); },
  robotsEn(d) { etat.regl.cible = +d.x === 501 ? 501 : 1001; sauver(); if (dlg.open) dlg.close(); lancer(base(), false, d.d === '1'); },
  salleChoisir(d) { FEN.salleN = FEN.salleN === (d.x | 0) ? 0 : d.x | 0; FEN.salleVa = true; FEN.salle(true); },
  salleFiltre(d) { FEN.salleF[d.k === 'p' ? 'p' : d.k === 'd' ? 'd' : 'q'] = +d.x; FEN.salleN = 0; FEN.salle(true); },
  async salleAsseoir(d) {
    if (!etat.nom) { FEN.pseudo(); return; }
    try { const r = await fetch(HTTP + '/salle/' + (d.x | 0), { method: 'POST' }), x = await r.json(); if (x.code) { if (dlg.open) dlg.close(); rejoindre(x.code, true); return; } toast(x.erreur === 'partie' ? 'La partie vient de commencer à cette table.' : x.erreur === 'pleine' ? 'Cette table est complète.' : 'Le serveur de jeu ne répond pas. Réessayez dans un instant.'); FEN.salle(); }
    catch (x) { toast('Le serveur de jeu ne répond pas. Réessayez dans un instant.'); }
  },
  clt(d) { FEN.classement(d.x); },
  jeu(d) { envoyer({ a: 'jeu', x: d.x }); },
  jeuSeul(d) { if (etat.regl.jeu !== d.x) { const g = etat.autre || { e: null, serie: { v: [0, 0] } }; etat.autre = { e: etat.e, serie: etat.serie }; etat.e = g.e; etat.serie = g.serie; etat.regl.jeu = d.x; sauver(); } accueil(); },
  ann(d) { envoyer({ a: 'ann', x: d.x === '1' ? 1 : 0 }); },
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
  else if (ev.target.id === 'fPseudo') { if (!nomSaisi()) { toast('Écrivez un pseudo.'); return; } dlg.close(); ouvrirTable(true); }
});
addEventListener('hashchange', () => { const m = /^#t=([A-Za-z0-9]{6})$/.exec(location.hash); if (m && !(L && L.code === m[1].toUpperCase())) rejoindre(m[1]); });

/* ---------- les amis : sans compte. L'appareil a un code ami à donner ; le serveur garde le pseudo, le code, la liste d'amis et l'heure du dernier passage.
   Rien n'est envoyé tant que le joueur n'a pas activé « Mes amis ». ---------- */
let AM = null, tAmis = 0, vuAmis = 0;
/* Les trophées : une famille par chose comptée, des paliers à franchir. Seules les parties à plusieurs comptent, le serveur tient les compteurs. */
const TROPHEES = [
  ['j', 'Parties jouées', [100, 500, 1000, 5000, 10000]], ['g', 'Parties gagnées', [100, 500, 1000, 5000]],
  ['cap', 'Capots réussis', [100, 500, 1000]], ['bel', 'Belotes et rebelotes', [100, 500, 1000]],
  ['per', 'Parties perdues', [100, 500, 1000], 1], ['capc', 'Capots encaissés', [100, 500], 1], ['ded', 'Fois dedans', [100, 500], 1]];
const GR = ['Apprenti', 'Habitué', 'As du tapis', 'Roi de la belote'];
const ERR = { plein: 'Trop d’appareils sont déjà reliés à cet espace.', pris: 'Ce pseudo est déjà pris. Choisissez-en un autre.', court: 'Le pseudo doit avoir au moins 2 lettres ou chiffres.', faux: 'Pseudo ou code secret incorrect.' };
const NOTES = { tot: 'Un seul changement de pseudo par 24 heures : vous gardez l’actuel, réessayez demain.', invite: 'Invitation envoyée : elle s’affiche chez lui s’il a le jeu ouvert.', envoye: 'Demande envoyée. Il la verra en ouvrant la belote.', amis: 'C’est fait : vous êtes amis.', inconnu: 'Aucun joueur ne porte ce pseudo. Vérifiez comment il s’écrit.', deja: 'Vous êtes déjà amis.', soi: 'C’est vous !', pris: 'Ce pseudo est déjà pris : vous gardez le vôtre.', plein: 'La liste est pleine (50 amis au plus).' };
const maTable = () => (L && L.code && L.d && L.d.assis && !L.d.pub ? L.code : '');
async function amisAppel(op, x) {
  let d = null;
  try { const r = await fetch(HTTP + '/amis', { method: 'POST', body: JSON.stringify(Object.assign({ id: monId(), op: op || '', nom: etat.nom || '', table: maTable() }, x)) }); amisAppel.dit = false; if (r.status === 429) { amisAppel.dit = true; toast('Trop de demandes d’un coup. Réessayez dans une minute.'); return null; } if (!r.ok) return null; d = await r.json(); } catch (e) { amisAppel.dit = false; return null; }
  if (d && ERR[d.erreur]) { amisAppel.dit = true; toast(d.erreur === 'pris' && op === 'entrer' && !etat.ami ? 'Ce pseudo est déjà pris. Si c’est le vôtre, touchez « J’ai déjà un espace joueur sur un autre appareil ». Sinon, choisissez-en un autre.' : ERR[d.erreur], d.erreur === 'pris' ? 9000 : 4500); return null; }
  if (!d || d.erreur) return null;
  if (d.absent) { AM = null; if (etat.ami) { etat.ami = false; sauver(); } amisBadge(); return d; }
  const avant = AM; AM = d; vuAmis = Date.now(); if (!etat.ami) { etat.ami = true; sauver(); }
  if (d.inv && (d.inv.table || d.inv.salle)) { const i = d.inv, assis = L && L.d && L.d.assis && L.d.phase === 'jeu'; if (assis) toast(i.n + ' vous invite à sa table. Retrouvez-le par « Amis » après votre partie.', 6000); else { son.tour && son.tour(); ouvrir('Invitation', `<p><b>${esc(i.n)}</b> vous invite à sa table${/^T-/.test(i.table || '') ? ' de tarot' : ''}${i.salle ? ', la ' + FEN.nomT(i.salle).replace('Table', 'table') : ''}.</p><div class="pile"><button type="button" class="b or" data-o="invOui" data-t="${esc(i.table || '')}" data-n="${i.salle | 0}">Le rejoindre</button><button type="button" class="b" data-m="fermer">Pas maintenant</button></div>`); } }
  if (d.note === 'tot' && d.attente > 0) { const h = Math.ceil(d.attente / 3600000); toast(`Un seul changement de pseudo par 24 heures. Vous gardez « ${d.nom} » ; prochain changement possible dans ${h} heure${h > 1 ? 's' : ''}.`, 7000); }
  else if (d.note && NOTES[d.note]) toast(NOTES[d.note], 3500);
  else if (avant && !(dlg.open && $('#amis'))) { const n = d.dem.find(a => !avant.dem.some(b => b.c === a.c)), la = d.amis.find(a => a.la && avant.amis.some(b => b.c === a.c && !b.la)); if (n) toast(n.n + ' vous demande en ami. Ouvrez « Mon espace joueur ».', 5000); else if (la) toast(la.n + ' est en ligne.', 3500); }
  amisBadge(); return d;
}
function amisBadge() { const b = $('#bAmis'); if (!b) return; const n = AM ? AM.amis.filter(a => a.la).length : 0, q = AM ? AM.dem.length : 0; b.innerHTML = 'Amis' + (q ? `<i class="pastilleN">${q}</i>` : '') + (n ? `<small>${n} en ligne</small>` : ''); }
function amisVeille() {
  clearInterval(tAmis); if (!etat.ami || ECRAN) return;
  const pas = async () => { if (document.hidden) return; await amisAppel(); if (dlg.open && $('#amis') && !($('#codeAmi') && $('#codeAmi').value && document.activeElement === $('#codeAmi'))) FEN.copains(true); };
  pas(); tAmis = setInterval(pas, 20000); /* assez souvent pour qu'une invitation arrive vite */
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && etat.ami) amisAppel(); });
/* ---------- les gestes ---------- */
document.addEventListener('click', ev => {
  const t = ev.target.closest('button,a'); if (!t) return;
  if (t.id === 'bAide') { conseil(); return; }
  if (t.id === 'bMenu') { const z = $('#outils'); if (LARGE.matches || !z || z.hidden) { FEN.menu(); return; } z.style.top = Math.round($('.haut').getBoundingClientRect().bottom + 6) + 'px'; t.setAttribute('aria-expanded', document.body.classList.toggle('deroule')); return; }
  if (document.body.classList.contains('deroule')) { document.body.classList.remove('deroule'); $('#bMenu').setAttribute('aria-expanded', 'false'); }
  if (t.id === 'score') { FEN.feuille(); return; }
  if (t.id === 'bDernier') { GESTES.pli(); return; } /* un appui l'affiche en petit, il reste là jusqu'à l'appui suivant */
  if (t.id === 'bVoix') { FEN.son(); return; }
  if (t.id === 'idT') { FEN.code(); return; }
  const d = t.dataset;
  if (d.m && FEN[d.m]) { FEN[d.m](); return; }
  if (d.o && GESTES[d.o]) { GESTES[d.o](d); return; }
  if (d.p && L) { dlg.close(); if (Date.now() - tDit < 12000) { toast('Un instant : une expression toutes les 12 secondes.'); return; } tDit = Date.now(); envoyer({ a: 'dire', n: +d.p }); return; }
  if (d.r === 'tapis' || d.r === 'dos') { etat.regl[d.r] = d.x; sauver(); decor(); FEN.decor(); return; }
  if (d.r) { etat.regl[d.r] = d.x === '1'; sauver(); FEN.menu(); outils(); if (d.r === 'aide' || d.r === 'fort') dActions(); if (d.r === 'son') son.carte(); return; }
  if (d.ck) { CK[d.ck] = d.x; FEN.contrat(); return; }
  if (d.e && attente && attente.t === 'enchere') { if (dlg.open) dlg.close(); attente.ok(d.e); return; }
  if (d.v) {
    if (d.v === 'suite' && attente && attente.t === 'suite') { voile.hidden = true; attente.ok(); }
    else if (L) { if (d.v !== 'suite') envoyer({ a: 'rejouer', x: d.v === 'neuve' ? 'neuve' : 'suite' }); }
    else if (d.v === 'reprendre') tourner();
    else if (d.v === 'neuve') lancer(base());
    else if (d.v === 'revanche') lancer(etat.e && etat.e.cible === 501 ? 501 : base(), true);
    else if (d.v === 'belle') { etat.serie.fin = true; lancer(etat.e && etat.e.cible === 501 ? 1001 : 1501, true); }
    return;
  }
  if (d.c && t.closest('#main,#actions')) {
    const e = cur(); if (!e || e.phase !== 'jeu') return;
    if (!attente || attente.t !== 'carte') { return; } /* on ne choisit une carte qu'à son tour : plus de carte choisie d'avance, ni de carte qui part seule (demande du 1er janv. 2027, ça allait trop vite) */
    const r = X(e) ? D2.pourquoi(e, 0, d.c) : B.pourquoi(e.mains[0], e.pli, e.atout, d.c, K(e)); if (r) { toast(r); return; }
    attente.ok(d.c);
  }
});
dlg.addEventListener('click', ev => { if (ev.target === dlg) dlg.close(); });
dlg.addEventListener('close', toastDehors);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

decor(); if (etat.e) robots(false);
const ami = /^#ami=([A-Za-z0-9]{6})$/.exec(location.hash), table = /^#t=([A-Za-z0-9]{6})$/.exec(location.hash), oeil = /^#v=([A-Za-z0-9]{8})$/.exec(location.hash);
if (ECRAN) ecranLancer(); else if (table) { accueil(); rejoindre(table[1]); } else if (oeil) { accueil(); regarder(oeil[1]); } else accueil();
amisVeille();
/* Arrivée par le lien d'un ami, ou depuis l'accueil de l'Espace jeux. */
if (ami) { history.replaceState(null, '', location.pathname); const c = ami[1].toUpperCase(); if (etat.ami) amisAppel('demander', { code: c }).then(() => FEN.copains(true)); else { etat.amiCode = c; sauver(); FEN.copains(true); } }
else if (/^#s=\d{1,2}$/.test(location.hash)) { const n = location.hash.slice(3); history.replaceState(null, '', location.pathname); GESTES.salleAsseoir({ x: n }); } /* venu du tarot rejoindre un ami dans la salle */
else if (location.hash === '#amis') { history.replaceState(null, '', location.pathname); FEN.copains(true); }
})();
