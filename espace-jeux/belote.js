/* La table de belote : un joueur (en bas) avec un partenaire et deux adversaires ordinateur.
   Les règles et les joueurs ordinateur sont dans belote-moteur.js. Tout reste sur l'appareil : rien n'est envoyé en ligne. */
(() => {
'use strict';
const B = window.Belote, $ = s => document.querySelector(s);
const CLE = 'monjaux-belote', COURRIEL = 'contact@monburalisteestsympa.fr';
const NOMS = ['Vous', 'Marcel', 'Le Pélican', 'Ginette'], POS = ['s', 'e', 'n', 'o'];
const centre = $('#centre'), zMain = $('#main'), zAct = $('#actions'), voile = $('#voile'), dlg = $('#dlg');
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const maj = t => t[0].toUpperCase() + t.slice(1), nb = n => String(n).replace(/\B(?=(\d{3})+$)/g, '\u202f');
const rouge = k => k === 'C' || k === 'K';
const sym = k => `<svg class="k ${rouge(k) ? 'rg' : 'nr'}" viewBox="0 0 24 24" aria-hidden="true"><use href="#k${k}"/></svg>`;
const rang = c => (c[1] === 'X' ? '10' : c[1]);
function carte(c, cl, tag) {
  const fig = 'VDR'.includes(c[1]); tag = tag || 'div';
  return `<${tag} ${tag === 'button' ? 'type="button"' : 'role="img"'} class="c ${rouge(c[0]) ? 'r' : 'n'}${fig ? ' fig' : ''}${c[1] === 'A' ? ' as' : ''} ${cl || ''}" data-c="${c}" aria-label="${B.nomCarte(c)}"><span class="i"><b>${rang(c)}</b><svg class="k" viewBox="0 0 24 24" aria-hidden="true"><use href="#k${c[0]}"/></svg></span><span class="g">${fig ? `<b>${c[1]}</b>` : ''}<svg class="k" viewBox="0 0 24 24" aria-hidden="true"><use href="#k${c[0]}"/></svg></span></${tag}>`;
}

/* ---------- ce qui est gardé sur l'appareil ---------- */
function charger() {
  let d = null; try { d = JSON.parse(localStorage.getItem(CLE)); } catch (x) {}
  if (!d || typeof d !== 'object' || d.v !== 1) d = { v: 1 };
  d.regl = Object.assign({ vite: false, fort: true }, d.regl); d.serie = d.serie && Array.isArray(d.serie.v) ? d.serie : { v: [0, 0] }; d.bilan = Object.assign({ g: 0, p: 0 }, d.bilan);
  if (d.e && !(d.e.v === 1 && Array.isArray(d.e.scores) && typeof d.e.phase === 'string')) d.e = null;
  return d;
}
let etat = charger();
function sauver() { try { localStorage.setItem(CLE, JSON.stringify(etat)); } catch (x) {} }
const rng = Math.random;
const ia = () => ({ fort: etat.regl.fort, mondes: etat.regl.fort ? 40 : 14, ms: etat.regl.fort ? 240 : 90, seuil: etat.regl.fort ? null : { moy: 28, fait: 0.66 } });

/* ---------- petits outils d'écran ---------- */
let tToast = 0;
function toast(t) { const z = $('#toast'); z.textContent = t; z.classList.add('on'); clearTimeout(tToast); tToast = setTimeout(() => z.classList.remove('on'), 2600); }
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

/* ---------- dessiner la table ---------- */
let jeton = 0, attente = null, paroles = {}, neuve = false;
const manche = () => (etat.serie.v[0] + etat.serie.v[1] === 0 ? '' : etat.serie.v[0] === 1 && etat.serie.v[1] === 1 ? 'La belle' : 'Revanche');
function dScore() {
  const e = etat.e, s = e ? e.scores : [0, 0], m = manche();
  $('#score').innerHTML = `<span>Nous</span><span>Eux</span><b>${nb(s[0])}</b><b>${nb(s[1])}</b><small>${m ? m + ' · ' : ''}Partie en ${nb(e ? e.cible : 1001)}</small>`;
}
function dSieges() {
  const e = etat.e;
  for (let j = 0; j < 4; j++) {
    const z = $('#s' + j), b = z.querySelector('.bulle'), tour = e && ((e.phase === 'encheres' && e.parle === j) || (e.phase === 'jeu' && e.aQui === j));
    z.classList.toggle('tour', !!tour);
    const n = e && e.mains ? e.mains[j].length : 0, jeu = e && (e.phase === 'encheres' || e.phase === 'jeu');
    const html = `<span class="nom">${jeu && e.donneur === j ? '<em title="Donneur" aria-label="Donneur">D</em>' : ''}${NOMS[j]}${jeu && e.preneur === j ? `<i title="A pris">${sym(e.atout)}</i>` : ''}</span>`
      + (j ? `<span class="dos" aria-label="${n} cartes">${'<u></u>'.repeat(n)}</span><span class="dit">${paroles[j] || ''}</span>` : `<span class="etat" id="etatj"></span>`);
    [...z.children].forEach(x => { if (x !== b) x.remove(); });
    z.insertAdjacentHTML('afterbegin', html);
    if (!b) z.insertAdjacentHTML('beforeend', '<span class="bulle" aria-live="polite"></span>');
  }
  const a = $('#atout');
  a.innerHTML = e && e.phase === 'jeu' ? `<span class="pastille"><i>${sym(e.atout)}</i><span>Atout ${B.NOMS[e.atout]}<small>${e.preneur === 0 ? 'Vous avez pris' : 'Pris par ' + NOMS[e.preneur]}</small></span></span>` : '';
  $('#bDernier').hidden = !(e && e.phase === 'jeu' && e.dernier);
}
/* La main, rangée : l'atout à gauche, puis les couleurs en alternant rouge et noir, de la plus forte à la plus faible. */
function trier(main, at) {
  const K = B.COULEURS.filter(k => main.some(c => c[0] === k)), ordre = [];
  if (K.includes(at)) ordre.push(at);
  while (ordre.length < K.length) { const r = K.filter(k => !ordre.includes(k)), d = ordre[ordre.length - 1]; ordre.push(r.find(k => d && rouge(k) !== rouge(d)) || r[0]); }
  return main.slice().sort((a, b) => ordre.indexOf(a[0]) - ordre.indexOf(b[0]) || B.force(b, at) - B.force(a, at));
}
function dMain() {
  const e = etat.e; if (!e || !e.mains) { zMain.innerHTML = ''; return; }
  const aMoi = e.phase === 'jeu' && e.aQui === 0, ok = aMoi ? B.jouables(e.mains[0], e.pli, e.atout) : [];
  const at = e.phase === 'encheres' ? (e.tour === 1 ? e.retourne[0] : '') : e.atout;
  zMain.classList.toggle('choix', aMoi); zMain.style.setProperty('--nc', Math.max(2, e.mains[0].length));
  zMain.innerHTML = trier(e.mains[0], at).map((c, i) => carte(c, (aMoi ? (ok.includes(c) ? 'ok' : 'non') : '') + (neuve ? '' : ' fixe'), 'button').replace('<button', `<button style="--n:${i}${neuve ? '' : ';animation:none'}"`)).join('');
}
function poser(j, c, anime) { centre.insertAdjacentHTML('beforeend', carte(c, 'p-' + POS[j] + (anime ? ' entre' : ''))); }
function dCentre() {
  const e = etat.e; centre.className = 'centre'; centre.innerHTML = '';
  if (!e) return;
  if (e.phase === 'encheres') centre.innerHTML = `<div class="retourne"><div><div class="c dosc" style="--w:var(--ct)" aria-hidden="true"></div>${carte(e.retourne, '').replace('class="c', 'style="--w:var(--ct)" class="c')}</div><p>${e.tour === 1 ? 'La retourne : ' + B.nomCarte(e.retourne).toLowerCase() : 'Deuxième tour : une autre couleur ?'}</p></div>`;
  else if (e.phase === 'jeu') e.pli.forEach(x => poser(x.j, x.c));
}
function dActions() {
  const e = etat.e, z = $('#etatj'); let t = '', h = '';
  if (e && e.phase === 'encheres') {
    if (e.parle === 0) {
      const k = e.retourne[0];
      h = e.tour === 1 ? `<button class="t passe" data-e="passe">Je passe</button><button class="t or" data-e="${k}">${sym(k)}Je prends à ${B.NOMS[k]}</button>`
        : B.COULEURS.filter(x => x !== k).map(x => `<button class="t" data-e="${x}" aria-label="Prendre à ${B.NOMS[x]}">${sym(x)}${maj(B.NOMS[x])}</button>`).join('') + '<button class="t passe" data-e="passe">Je passe</button>';
      t = e.tour === 1 ? 'À vous de parler' : 'À vous : une autre couleur ?';
    } else t = NOMS[e.parle] + ' réfléchit…';
  } else if (e && e.phase === 'jeu') t = e.aQui === 0 ? (e.pli.length ? 'À vous de jouer' : 'À vous d’entamer') : e.aQui > 0 && e.pli.length < 4 ? 'Au tour de ' + NOMS[e.aQui] : '';
  zAct.innerHTML = h;
  if (z) z.innerHTML = esc(t) + (attente && attente.t !== 'suite' ? ' <button type="button" class="aide" id="bAide">Un conseil ?</button>' : '');
}
function toutDessiner() { dScore(); dSieges(); dCentre(); dMain(); dActions(); }

/* ---------- le déroulement ---------- */
function demander(t) { return new Promise(ok => { attente = { t, ok }; dActions(); }); }
async function tourner() {
  const moi = ++jeton, vif = () => moi === jeton, e = etat.e;
  attente = null; voile.hidden = true; toutDessiner();
  while (vif()) {
    if (e.phase === 'attente' || e.phase === 'passee') {
      if (e.phase === 'passee') { centre.innerHTML = '<div class="retourne"><p>Personne ne prend : on redonne.</p></div>'; await pause(1700); if (!vif()) return; }
      B.donner(e, rng); paroles = {}; sauver(); neuve = true; toutDessiner(); neuve = false; await pause(800);
    } else if (e.phase === 'encheres') {
      const j = e.parle, tour = e.tour; dSieges(); dActions(); let a;
      if (j === 0) a = await demander('enchere'); else { await pause(950); if (!vif()) return; a = B.parler(e, j, rng, ia()); }
      if (!vif()) return; attente = null;
      B.encherir(e, a); sauver();
      paroles[j] = a === 'passe' ? (tour === 1 ? 'Passe' : 'Deux') : 'Prend';
      if (j) dire(j, a === 'passe' ? (tour === 1 ? 'Je passe' : 'Deux') : tour === 1 ? 'Je prends !' : maj(B.NOMS[a]) + ' !', a === 'passe' ? 1100 : 1700);
      if (e.phase === 'jeu') { paroles = {}; dSieges(); dActions(); await pause(1100); if (!vif()) return; neuve = true; toutDessiner(); neuve = false; await pause(500); }
      else if (e.tour !== tour) { dSieges(); dActions(); await pause(700); if (!vif()) return; paroles = {}; dCentre(); }
    } else if (e.phase === 'jeu') {
      const j = e.aQui; dSieges(); dMain(); dActions(); let c;
      if (j === 0) c = await demander('carte'); else { await pause(e.pli.length ? 700 : 900); if (!vif()) return; c = B.choisir(e, j, rng, ia()); }
      if (!vif()) return; attente = null;
      const ev = B.jouer(e, c); sauver();
      poser(j, c, true); dMain(); dSieges(); dActions();
      for (const x of ev) if (x.t === 'belote' || x.t === 'rebelote') dire(j, x.t === 'belote' ? 'Belote !' : 'Rebelote !', 1700);
      const p = ev.find(x => x.t === 'pli');
      if (p) {
        const g = centre.querySelector(`[data-c="${p.pli.find(x => x.j === p.g).c}"]`); if (g) g.classList.add('gagne');
        await pause(1250); if (!vif()) return;
        centre.classList.add('part', 'vers-' + POS[p.g]); await pause(430); if (!vif()) return;
        centre.className = 'centre'; centre.innerHTML = '';
      }
    } else if (e.phase === 'finDonne') {
      dScore(); dSieges(); dMain(); await bilan(); if (!vif()) return;
      e.phase = 'attente';
    } else if (e.phase === 'finPartie') { finPartie(); return; }
    else return;
  }
}
function ouvrirVoile(html) { voile.innerHTML = `<div class="fiche">${html}</div>`; voile.hidden = false; voile.scrollTop = 0; const b = voile.querySelector('.or'); if (b) b.focus({ preventScroll: true }); }

function tableCompte(e) {
  const r = e.res, d = e.donnes[e.donnes.length - 1], l = (t, a, b, cl) => `<tr class="${cl || ''}"><td>${t}</td><td>${a}</td><td>${b}</td></tr>`;
  return `<table class="compte"><thead><tr><th></th><th>Nous</th><th>Eux</th></tr></thead><tbody>
    ${l(r.capot >= 0 ? 'Capot (tous les plis)' : 'Plis et dix de der', r.plis[0], r.plis[1])}
    ${r.bel[0] + r.bel[1] ? l('Belote et rebelote', r.bel[0] || '–', r.bel[1] || '–') : ''}
    ${r.verse ? l('Litige de la donne d’avant', d.m[0] > d.m[1] ? '+' + r.verse : '–', d.m[1] > d.m[0] ? '+' + r.verse : '–') : ''}
    ${l('Marqué', d.m[0], d.m[1], 'tot')}${l('La partie', nb(e.scores[0]), nb(e.scores[1]), 'partie')}</tbody></table>`;
}
function phraseDonne(e) {
  const r = e.res, nous = B.equipe(e.preneur) === 0, qui = e.preneur === 0 ? 'Vous aviez pris' : NOMS[e.preneur] + ' avait pris';
  const titre = r.issue === 'litige' ? 'Litige' : r.issue === 'fait' ? (r.capot >= 0 ? 'Capot !' : nous ? 'Contrat réussi' : 'Ils réussissent leur contrat') : nous ? 'Nous sommes dedans' : 'Ils sont dedans !';
  const note = r.issue === 'chute' ? `Les preneurs font moins de points que la défense : la défense marque ${r.capot >= 0 ? 252 : 162}.`
    : r.issue === 'litige' ? `Égalité. La défense marque ses points ; les ${r.litige} points des preneurs iront à l’équipe qui gagnera la donne suivante.` : '';
  return { titre, qui: `${qui} à ${B.NOMS[e.atout]}.`, note };
}
function bilan() {
  const e = etat.e, p = phraseDonne(e);
  ouvrirVoile(`<h2>${p.titre}</h2><p class="soft">${p.qui}</p>${tableCompte(e)}${p.note ? `<p class="soft">${p.note}</p>` : ''}<button type="button" class="b or" data-v="suite">Donne suivante</button>`);
  return new Promise(ok => { attente = { t: 'suite', ok }; });
}
function finPartie() {
  const e = etat.e, g = e.gagnant, S = etat.serie;
  if (!e.compte) { e.compte = true; S.v[g]++; etat.bilan[g === 0 ? 'g' : 'p']++; sauver(); if (g === 0) confettis(); }
  const fini = S.fin || S.v[0] === 2 || S.v[1] === 2, belle = !fini && S.v[0] === 1 && S.v[1] === 1, p = phraseDonne(e);
  dScore();
  ouvrirVoile(`<h2>${g === 0 ? 'Vous gagnez la partie !' : 'Marcel et Ginette gagnent la partie'}</h2>
    <p><b>${nb(e.scores[0])} à ${nb(e.scores[1])}.</b> ${fini ? (S.v[0] > S.v[1] ? 'Vous gagnez ' : 'Ils gagnent ') + S.v[Math.max(S.v[0], S.v[1]) === S.v[0] ? 0 : 1] + ' partie' + (Math.max(...S.v) > 1 ? 's' : '') + ' à ' + Math.min(...S.v) + '.' : belle ? 'Une partie partout : la belle se joue en 1 500 points.' : g === 0 ? 'Ils ont droit à leur revanche.' : 'Vous avez droit à votre revanche.'}</p>
    <p class="soft">Dernière donne : ${p.titre.toLowerCase()}. ${p.qui}</p>${tableCompte(e)}
    <div class="pile">${fini ? '' : `<button type="button" class="b or" data-v="${belle ? 'belle' : 'revanche'}">${belle ? 'Jouer la belle' : 'Revanche'}</button>`}<button type="button" class="b ${fini ? 'or' : ''}" data-v="neuve">Nouvelle partie</button><a class="b" href="./">Retour à l’Espace jeux</a></div>`);
}
function lancer(cible, garderSerie) {
  if (!garderSerie) etat.serie = { v: [0, 0] };
  etat.e = B.nouvelle({ cible, donneur: Math.floor(rng() * 4) }); sauver(); tourner();
}
function accueil() {
  dScore(); dSieges(); dCentre(); dMain(); zAct.innerHTML = '';
  ouvrirVoile(`<img src="../pelican.webp" alt="" width="120" height="120"><h2>Belote</h2>
    <p>À 4, deux contre deux. Vous jouez avec <b>Le Pélican</b>, en face de vous, contre <b>Marcel</b> et <b>Ginette</b>.</p>
    <p class="soft">Partie en 1 001 points, avec les règles officielles. L’ordinateur distribue et compte tout. Les cartes que vous pouvez jouer se soulèvent, et un conseil est toujours disponible.</p>
    <button type="button" class="b or" data-v="neuve">Jouer</button><button type="button" class="raz" data-m="regles">Les règles en deux minutes</button>`);
}

/* ---------- fenêtres ---------- */
function ouvrir(titre, html) { dlg.innerHTML = `<div class="dlg"><button type="button" class="croix" data-m="fermer" aria-label="Fermer">✕</button><h2>${titre}</h2>${html}</div>`; if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; }
const FEN = {
  fermer() { dlg.close(); },
  menu() {
    const e = etat.e, r = etat.regl, b = etat.bilan;
    ouvrir('Belote', `<div class="pile">
      ${e && e.dernier && e.phase === 'jeu' ? '<button type="button" class="b" data-m="dernier">Revoir le dernier pli</button>' : ''}
      <button type="button" class="b" data-m="feuille">La feuille de marque</button>
      <button type="button" class="b" data-m="valeurs">La valeur des cartes</button>
      <button type="button" class="b" data-m="regles">Les règles</button></div>
      <div><h3>Vitesse du jeu</h3><div class="choix2"><button type="button" data-r="vite" data-x="0" aria-pressed="${!r.vite}">Normale</button><button type="button" data-r="vite" data-x="1" aria-pressed="${!!r.vite}">Rapide</button></div></div>
      <div><h3>Niveau des joueurs ordinateur</h3><div class="choix2"><button type="button" data-r="fort" data-x="0" aria-pressed="${!r.fort}">Tranquille</button><button type="button" data-r="fort" data-x="1" aria-pressed="${!!r.fort}">Fort</button></div></div>
      ${b.g + b.p ? `<p class="soft">Sur cet appareil : ${b.g} partie${b.g > 1 ? 's' : ''} gagnée${b.g > 1 ? 's' : ''} sur ${b.g + b.p}.</p>` : ''}
      <div class="pile">${e ? '<button type="button" class="b" data-m="neuve">Recommencer une partie</button>' : ''}<a class="b" href="./">Retour à l’Espace jeux</a><a class="b" href="../">Le site du bar</a></div>
      <a class="raz" href="mailto:${COURRIEL}?subject=${encodeURIComponent('Belote : une idée')}">Proposer une amélioration</a>`);
  },
  dernier() {
    const d = etat.e && etat.e.dernier; if (!d) return;
    ouvrir('Le dernier pli', `<div class="pli4">${d.pli.map(x => `<div>${carte(x.c)}${x.j === d.g ? '<b>' + NOMS[x.j] + '</b>' : NOMS[x.j]}</div>`).join('')}</div><p class="soft">Pli gagné par ${d.g === 0 ? 'vous' : NOMS[d.g]}. Les cartes sont dans l’ordre où elles ont été jouées.</p>`);
  },
  feuille() {
    const e = etat.e, S = etat.serie;
    if (!e || !e.donnes.length) { ouvrir('La feuille de marque', '<p class="soft">Aucune donne n’est encore comptée.</p>'); return; }
    let a = 0, b = 0;
    ouvrir('La feuille de marque', `<table class="compte"><thead><tr><th>Donne</th><th>Nous</th><th>Eux</th></tr></thead><tbody>${e.donnes.map((d, i) => { a += d.m[0]; b += d.m[1]; return `<tr><td>${i + 1}. ${NOMS[d.p]} ${sym(d.a)}${d.i === 'chute' ? ' dedans' : d.i === 'litige' ? ' litige' : d.c >= 0 ? ' capot' : ''}</td><td>${nb(a)}</td><td>${nb(b)}</td></tr>`; }).join('')}</tbody></table>
      <p class="soft">Partie en ${nb(e.cible)} points.${e.litige ? ' ' + e.litige + ' points en litige, pour l’équipe qui gagnera la prochaine donne.' : ''}${S.v[0] + S.v[1] ? ' Parties gagnées : nous ' + S.v[0] + ', eux ' + S.v[1] + '.' : ''}</p>`);
  },
  valeurs() {
    const t = (o, V) => `<table>${o.split('').reverse().map(r => `<tr><td>${B.NOMS_R[r]}</td><td>${V[r]}</td></tr>`).join('')}</table>`;
    ouvrir('La valeur des cartes', `<div class="valeurs"><div><h3>À l’atout</h3>${t(B.O_AT, B.V_AT)}</div><div><h3>Aux autres couleurs</h3>${t(B.O_HA, B.V_HA)}</div></div><p class="soft">De la plus forte à la plus faible. Le dernier pli vaut 10 points de plus : 162 points en tout. Roi et dame d’atout dans la même main : belote, 20 points.</p>`);
  },
  regles() {
    ouvrir('Les règles', `<p><b>Le but.</b> Faire plus de points que l’autre équipe en gagnant des plis. La première équipe à 1 001 points gagne la partie.</p>
      <p><b>Prendre.</b> Chacun reçoit 5 cartes et une carte est retournée. À votre tour, vous prenez cette couleur comme atout, ou vous passez. Si personne ne prend, un deuxième tour permet de choisir une autre couleur. Celui qui prend doit faire plus de points que ses adversaires, sinon il est « dedans » et ils marquent tout.</p>
      <p><b>Jouer.</b> On doit fournir la couleur demandée. Si on n’en a pas, on coupe à l’atout, sauf si son partenaire tient le pli. À l’atout, on monte quand on peut. Les cartes permises se soulèvent toutes seules.</p>
      <p><b>Compter.</b> L’ordinateur s’en charge : dix de der, belote et rebelote, capot et litige.</p>
      <div class="pile"><button type="button" class="b" data-m="valeurs">La valeur des cartes</button><a class="b" href="./#/regles/belote">Toutes les règles de la belote</a></div>`);
  },
  neuve() {
    ouvrir('Recommencer ?', `<p>La partie en cours sera abandonnée et les scores remis à zéro.</p><div class="pile"><button type="button" class="b pri" data-m="oui-neuve">Oui, nouvelle partie</button><button type="button" class="b" data-m="fermer">Non, je continue</button></div>`);
  },
  'oui-neuve'() { dlg.close(); lancer(1001); }
};

/* ---------- le conseil ---------- */
function conseil() {
  const e = etat.e; if (!attente || !e) return;
  if (attente.t === 'carte') {
    const c = B.choisir(e, 0, rng, { mondes: 60, ms: 350 }); zMain.querySelectorAll('.conseil').forEach(x => x.classList.remove('conseil'));
    const b = zMain.querySelector(`[data-c="${c}"]`); if (b) b.classList.add('conseil'); toast('Conseil : ' + B.nomCarte(c).toLowerCase());
  } else if (attente.t === 'enchere') {
    const a = B.parler(e, 0, rng, { mondes: 60, ms: 350 });
    toast(a === 'passe' ? 'Conseil : passez, la main est trop juste.' : 'Conseil : prenez à ' + B.NOMS[a] + '.');
  }
}

/* ---------- les gestes ---------- */
document.addEventListener('click', ev => {
  const t = ev.target.closest('button,a'); if (!t) return;
  if (t.id === 'bAide') { conseil(); return; }
  if (t.id === 'bMenu') { FEN.menu(); return; }
  if (t.id === 'score') { FEN.feuille(); return; }
  if (t.id === 'bDernier') { FEN.dernier(); return; }
  const d = t.dataset;
  if (d.m && FEN[d.m]) { FEN[d.m](); return; }
  if (d.r) { etat.regl[d.r] = d.x === '1'; sauver(); FEN.menu(); return; }
  if (d.e && attente && attente.t === 'enchere') { attente.ok(d.e); return; }
  if (d.v) {
    if (d.v === 'suite' && attente && attente.t === 'suite') { voile.hidden = true; attente.ok(); }
    else if (d.v === 'neuve') lancer(1001);
    else if (d.v === 'revanche') lancer(1001, true);
    else if (d.v === 'belle') { etat.serie.fin = true; lancer(1500, true); }
    return;
  }
  if (d.c && t.closest('#main')) {
    const e = etat.e; if (!e || e.phase !== 'jeu') return;
    if (!attente || attente.t !== 'carte') { if (e.aQui !== 0) toast('Ce n’est pas encore à vous.'); return; }
    const r = B.pourquoi(e.mains[0], e.pli, e.atout, d.c); if (r) { toast(r); return; }
    attente.ok(d.c);
  }
});
dlg.addEventListener('click', ev => { if (ev.target === dlg) dlg.close(); });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

if (etat.e) tourner(); else accueil();
})();
