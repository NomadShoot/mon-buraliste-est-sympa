/* Le hall commun à la belote, à la coinche et au tarot (demande du 2 janv. 2027 : s'inspirer du rangement d'une appli de belote, « des lignes les unes au-dessus des autres »).
   Chargé après amis.js. Il range ce qui existe : l'écran Jouer en lignes, et une barre en bas à cinq onglets (Jouer, Amis, Classement, Nouvelles, Moi).
   Un onglet ouvre la fenêtre qui existe déjà, affichée en pleine page avec la barre dessous. Rien n'est envoyé au serveur ici. */
(() => {
  'use strict';
  const J = window.MonJeu; if (!J) return;
  const { $, esc, imgOk, ouvrir, dlg, voile, FEN } = J;
  const TAROT = /tarot/.test(location.pathname), SEUILS = [0, 20, 60, 150], GR = ['Apprenti', 'Habitué', 'As du tapis', TAROT ? 'Roi du tarot' : 'Roi de la belote'];
  const S = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const ONGLETS = [
    ['jouer', 'Jouer', S('<rect x="4" y="5" width="10" height="14" rx="2" transform="rotate(-8 9 12)"/><rect x="10" y="5" width="10" height="14" rx="2" transform="rotate(8 15 12)"/>')],
    ['amis', 'Amis', S('<circle cx="9" cy="8" r="3.200"/><circle cx="16.500" cy="9" r="2.600"/><path d="M3 19c.5-3.400 3-5 6-5s5.500 1.600 6 5M15.500 14.200c2.700 0 4.800 1.400 5.300 4.300"/>')],
    ['classement', 'Classement', S('<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4c0 3 1.500 4.500 3.500 4.500M17 6h3c0 3-1.500 4.500-3.500 4.500M12 14v4M8 20h8"/>')],
    ['nouvelles', 'Nouvelles', S('<rect x="3" y="5.500" width="18" height="13" rx="2.500"/><path d="m4 7.500 8 6 8-6"/>')],
    ['moi', 'Moi', S('<circle cx="12" cy="8.500" r="3.700"/><path d="M4.500 20c.8-4 3.800-6 7.500-6s6.700 2 7.500 6"/>')],
  ];
  /* Les nouveautés du jeu, la plus récente en premier. Le numéro sert à la pastille « non lu ». */
  const NOUV = [
    [9, '2 janv.', 'Un compte, tout simplement', 'Un pseudo et un mot de passe : les mêmes sur le téléphone, l’ordinateur et dans Snap. Vos points et vos amis vous suivent. Dans « Moi », puis « Mon compte ».'],
    [8, '2 janv.', 'Vos statistiques et la coupe du mois', 'Dans « Moi », vos parties et vos victoires par jeu. Dans « Classement », la coupe du mois et le tableau entre amis.'],
    [7, '2 janv.', 'Un seul hall pour les trois jeux', 'Jouer, Amis, Classement, Nouvelles et Moi : tout est rangé dans la barre du bas.'],
    [5, '2 janv.', 'On se voit entre joueurs', '« Qui est là ? » montre les joueurs en ligne. Un lien ou un QR code, et vous êtes amis.'],
    [4, '2 janv.', 'Le tarot est arrivé', 'À 3, 4 ou 5, avec les robots, dans la salle ou entre amis.'],
    [3, '2 janv.', 'La coinche dans la salle', 'Huit tables de coinche en 2 000 points, avec ou sans robots.'],
    [2, '2 janv.', 'La belote à deux', 'Face à face, 8 cartes en main et des petits tas devant soi.'],
    [1, '2 janv.', 'La voix entre amis', 'À une table entre amis, on se parle. Les micros se coupent pendant les enchères.'],
  ];
  const CONSEILS = TAROT ? [
    'En défense, évitez de jouer atout sans raison : vous aidez le preneur à chasser le petit.',
    'Comptez les atouts tombés : il y en a 21, plus l’excuse.',
    'Le petit se sauve sur un pli maître de votre camp, jamais tôt en défense face au preneur.',
    'Avec une main longue dans une couleur, ouvrez-la : vous ferez couper le preneur.',
    'Gardez l’excuse pour un pli que vous ne pouvez pas gagner, mais pas pour le dernier.',
  ] : [
    'Ne coupez pas le pli de votre partenaire quand il est maître : gardez vos atouts.',
    'Comptez les atouts tombés : il y en a huit, et le valet vaut 20.',
    'Quand vous avez pris, faites tomber les atouts adverses avant de jouer vos as.',
    'Un 10 sans l’as est fragile : ne le jouez pas en premier dans sa couleur.',
    'Le dernier pli vaut 10 points : gardez une carte maîtresse pour la fin.',
    'Si votre partenaire a pris, jouez-lui atout dès que vous avez la main.',
  ];
  let onglet = '', ANN = [];
  const nb = n => Number(n || 0).toLocaleString('fr-FR'), pl = (n, m) => n + ' ' + m + (n > 1 ? 's' : '');
  /* Le classement d'un jeu (b : belote et coinche, t : tarot), gardé 20 secondes. */
  const CL = {};
  async function cl(jeu) {
    const c = CL[jeu]; if (c && Date.now() - c.t < 20000) return c.d;
    try { const r = await fetch(J.HTTP + (jeu === 't' ? '/tarot' : '') + '/classement?id=' + J.monId()), d = await r.json(); if (!r.ok || !d.m) return null; CL[jeu] = { d, t: Date.now() }; return d; } catch (x) { return null; }
  }
  const ICI = TAROT ? 't' : 'b', MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const nomMois = cle => MOIS[+String(cle).slice(5, 7) - 1] || '', de = m => (/^[aeiouéèêh]/.test(m) ? 'd’' : 'de ') + m;
  /* Jours qui restent dans le mois, à l'heure de Paris. */
  function reste(cle) {
    const [a, m] = String(cle).split('-').map(Number), fin = new Date(Date.UTC(a, m, 0)).getUTCDate(), j = +new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris', day: '2-digit' }).format(new Date());
    const n = fin - j; return n <= 0 ? 'dernier jour' : 'fin dans ' + pl(n, 'jour');
  }
  const rang = r => (r === 1 ? '1er' : r + 'e');
  /* Les annonces du bar : un petit fichier du site, que le bar fait changer quand il veut. Une annonce périmée (« fin ») ne s'affiche plus. */
  const annonces = () => { const j = new Date().toISOString().slice(0, 10); return ANN.filter(a => a && a.t && (!a.fin || a.fin >= j)); };
  fetch('annonces.json', { cache: 'no-cache' }).then(r => r.json()).then(d => { if (Array.isArray(d)) { ANN = d; majBarre(); } }).catch(() => {});
  const luA = () => +(localStorage.getItem('monjaux-ann') || 0);
  const lu = () => { const v = localStorage.getItem('monjaux-nouv'); return v === null ? NOUV[0][0] - 1 : +v; }; /* à la première visite, seule la dernière nouveauté est « non lue » */
  const dem = () => (J.AM && J.AM.dem ? J.AM.dem : []);
  const pastilles = () => ({ amis: dem().length, nouvelles: NOUV.filter(n => n[0] > lu()).length + annonces().filter(a => (a.id | 0) > luA()).length });
  const barre = a => { const p = pastilles(); return ONGLETS.map(o => `<button type="button" data-h="${o[0]}"${o[0] === a ? ' aria-current="page"' : ''}><i>${o[2]}${p[o[0]] ? `<b>${p[o[0]]}</b>` : ''}</i>${o[1]}</button>`).join(''); };
  const av = n => `<span class="av" style="background-image:url(avatars/${imgOk(n | 0)}.webp)"></span>`;

  /* ---------- la barre, sous l'écran d'arrivée et dans les fenêtres ouvertes par un onglet ---------- */
  const nav = document.createElement('nav'); nav.id = 'hBar'; nav.className = 'hBar'; nav.setAttribute('aria-label', 'Le hall des jeux'); document.body.appendChild(nav);
  function majBarre() {
    const h = barre(onglet && dlg.open ? onglet : 'jouer'); if (nav._h !== h) { nav._h = h; nav.innerHTML = h; }
    const z = dlg.querySelector('.hBar'); if (z) { const k = barre(onglet); if (z._h !== k) { z._h = k; z.innerHTML = k; } }
  }
  /* Une fenêtre ouverte par un onglet s'affiche en pleine page, avec la barre dessous. */
  new MutationObserver(() => {
    if (!onglet || !dlg.open || dlg.querySelector('.hBar')) return;
    dlg.classList.add('page'); const z = document.createElement('nav'); z.className = 'hBar'; z.setAttribute('aria-label', 'Le hall des jeux'); dlg.appendChild(z); majBarre();
  }).observe(dlg, { childList: true });
  dlg.addEventListener('close', () => { onglet = ''; dlg.classList.remove('page'); majBarre(); });
  document.addEventListener('click', ev => {
    const t = ev.target.closest('[data-h]'); if (!t) return;
    const h = t.dataset.h;
    if (h === 'jouer') { if (dlg.open) dlg.close(); return; }
    onglet = h; FEN[h === 'nouvelles' ? 'nouvelles' : h === 'moi' ? 'moi' : h]();
  });

  /* ---------- l'écran Jouer ---------- */
  function progres() {
    const z = $('#hProg'), m = J.accueil.moi; if (!z) return;
    if (!m) { z.hidden = true; return; }
    const g = m.gr, fin = g >= 3, a = SEUILS[g], b = fin ? a : SEUILS[g + 1], pc = fin ? 100 : Math.max(4, Math.min(100, Math.round((m.p - a) * 100 / (b - a))));
    const h = `<span class="prog"><i style="width:${pc}%"></i></span><small>${fin ? 'Le plus haut grade' : `encore ${b - m.p} point${b - m.p > 1 ? 's' : ''} pour « ${GR[g + 1]} »`}</small>`;
    z.hidden = false; if (z._h !== h) { z._h = h; z.innerHTML = h; }
  }
  function lignes() {
    const z = $('#hAmis'); if (!z) return;
    const n = J.AM && J.AM.amis ? J.AM.amis.filter(a => a.la).length : 0;
    z.textContent = n ? (n > 1 ? n + ' amis en ligne' : '1 ami en ligne') : '';
  }
  async function coupe() {
    const d = await cl(ICI), z = $('#hCoupe'); if (!d || !z) return;
    const m = d.moim, h = `<span><b>Coupe ${de(nomMois(d.mois))}</b><small>${m && m.r ? 'Vous êtes ' + rang(m.r) + ' · ' : 'Une partie à plusieurs pour y entrer · '}${reste(d.mois)}</small></span><i aria-hidden="true">›</i>`;
    z.hidden = false; if (z._h !== h) { z._h = h; z.innerHTML = h; }
  }
  function hall() {
    const f = voile.querySelector('.fiche'), cj = f && f.querySelector('.carteJ'); if (!cj || f.classList.contains('hall')) return;
    f.classList.add('hall');
    cj.querySelector('.qui').insertAdjacentHTML('beforeend', '<span id="hProg" class="hProg" hidden></span>');
    const ent = f.querySelector('.jouer3 [data-m="rejoindre"] small'); if (ent) ent.innerHTML = 'ma table, un lien, la voix<em id="hAmis"></em>';
    const pj = f.querySelector('.jouer3'); if (pj) { pj.insertAdjacentHTML('afterend', '<button type="button" class="hCoupe" id="hCoupe" data-h="classement" hidden></button>'); coupe(); }
    const l = f.querySelector('.liens'); if (l) l.insertAdjacentHTML('beforeend', '<a class="raz" href="./">Compter les points</a>');
    progres(); lignes(); majBarre();
    const g = $('#accGrade'); if (g) new MutationObserver(progres).observe(g, { childList: true, subtree: true });
    const a = $('#arrA'); if (a) new MutationObserver(suivre).observe(a, { childList: true, subtree: true });
  }
  /* Ce que le serveur vient de dire : pastilles, amis en ligne, et la page Nouvelles si elle est ouverte. */
  function suivre() { lignes(); majBarre(); const z = $('#nouvE'); if (z && dlg.open) { const h = nouvHtml(); if (z._h !== h) { z._h = h; z.innerHTML = h; } } }
  const accueil0 = J.accueil;
  J.accueil = function () { accueil0.apply(this, arguments); hall(); };

  /* ---------- Nouvelles ---------- */
  function nouvHtml() {
    const D = dem(), jour = Math.floor(Date.now() / 864e5), A = annonces();
    return `<div><h3>Pour vous</h3>${D.length ? `<ul class="hL">${D.map(x => `<li>${av(x.i)}<p><b>${esc(x.n)}</b> veut être votre ami</p><span class="deux"><button type="button" class="oui" data-o="amiOui2" data-x="${esc(x.c)}">Accepter</button><button type="button" data-o="amiNon2" data-x="${esc(x.c)}">Refuser</button></span></li>`).join('')}</ul>` : '<p class="soft">Rien de neuf pour l’instant. Les demandes d’amis arrivent ici.</p>'}</div>
      ${A.length ? `<div><h3>Au bar</h3><ul class="hN bar">${A.map(a => `<li><b>${esc(a.t)}</b><small>${esc(a.d || '')}</small><p>${esc(a.x || '')}</p></li>`).join('')}</ul></div>` : ''}
      <div class="hConseil"><h3>Le conseil du jour</h3><p>${CONSEILS[jour % CONSEILS.length]}</p></div>
      <div><h3>Les nouveautés du jeu</h3><ul class="hN">${NOUV.map(n => `<li${n[0] > nouvHtml.vu ? ' class="neuf"' : ''}><b>${n[2]}</b><small>${n[1]}</small><p>${n[3]}</p></li>`).join('')}</ul></div>`;
  }
  FEN.nouvelles = function () {
    nouvHtml.vu = lu(); ouvrir('Nouvelles', `<div id="nouvE" class="hPage">${nouvHtml()}</div>`);
    localStorage.setItem('monjaux-nouv', NOUV[0][0]); const A = annonces(); if (A.length) localStorage.setItem('monjaux-ann', Math.max.apply(null, A.map(a => a.id | 0))); majBarre();
  };

  /* ---------- Moi ---------- */
  let quand = 't';
  const pc = (g, j) => (j ? Math.round(100 * g / j) + ' %' : '–');
  function statsHtml(B, T) {
    const b = B && (quand === 'm' ? B.moim : B.moi), t = T && (quand === 'm' ? T.moim : T.moi), v = (b && b.v) || {}, c = v.c || [0, 0], d = v.d || [0, 0];
    const bj = b ? Math.max(0, b.j - c[0] - d[0]) : 0, bg = b ? Math.max(0, b.g - c[1] - d[1]) : 0, K = [['Belote', bj, bg], ['Coinche', c[0], c[1]], ['À deux', d[0], d[1]], ['Tarot', t ? t.j : 0, t ? t.g : 0]];
    const tj = K.reduce((a, x) => a + x[1], 0), tg = K.reduce((a, x) => a + x[2], 0), pref = tj ? K.slice().sort((x, y) => y[1] - x[1])[0][0] : '–', s = Math.max(B && B.moi ? B.moi.s || 0 : 0, T && T.moi ? T.moi.s || 0 : 0), sm = Math.max(B && B.moi ? B.moi.sm || 0 : 0, T && T.moi ? T.moi.sm || 0 : 0);
    return `<div class="choix2"><button type="button" data-hq="m" aria-pressed="${quand === 'm'}">Ce mois-ci</button><button type="button" data-hq="t" aria-pressed="${quand === 't'}">Depuis le début</button></div>
      <div class="hTuiles"><span><b>${nb(tj)}</b><small>parties à plusieurs</small></span><span><b>${pc(tg, tj)}</b><small>de victoires</small></span><span><b>${pref}</b><small>jeu préféré</small></span><span><b>${s}</b><small>victoires de suite</small></span><span><b>${sm}</b><small>meilleure série</small></span><span><b>${B && B.moim && B.moim.r ? rang(B.moim.r) : '–'}</b><small>à la belote ce mois-ci</small></span></div>
      <table class="hStats"><thead><tr><th></th>${K.map(x => `<th>${x[0]}</th>`).join('')}</tr></thead><tbody><tr><td>Parties</td>${K.map(x => `<td><b>${nb(x[1])}</b></td>`).join('')}</tr><tr><td>Victoires</td>${K.map(x => `<td><b>${nb(x[2])}</b></td>`).join('')}</tr><tr><td>Réussite</td>${K.map(x => `<td><b>${pc(x[2], x[1])}</b></td>`).join('')}</tr></tbody></table>
      <p class="soft petit">Seules les parties finies à plusieurs comptent, pas celles contre les robots. Les séries de victoires se comptent depuis le 2 janvier 2027.</p>`;
  }
  FEN.moi = async function (garde) {
    const e = J.etat, L = (k, t, s) => `<button type="button" class="hLi" data-m="${k}"><span><b>${t}</b><small>${s}</small></span><i aria-hidden="true">›</i></button>`;
    const page = (B, T) => { const m = (TAROT ? T : B) && (TAROT ? T : B).moi; return `<div class="hPage">
      <div class="hMoi"><button type="button" class="avB" data-m="image" aria-label="Changer mon image">${av(e.img)}</button><div><b>${esc(e.nom || 'Joueur')}</b>${m && m.seuils ? `<span class="grade g${m.gr}">${GR[m.gr]}</span> <small>${pl(m.p, 'point')} ${TAROT ? 'au tarot' : 'à la belote'}</small>` : '<small>Jouez une partie à plusieurs pour gagner vos premiers points.</small>'}</div></div>
      <div id="hStatsZ">${B || T ? statsHtml(B, T) : '<p class="soft">Un instant…</p>'}</div>
      <div class="hLs">${L('trophees', 'Mes trophées', 'Par paliers : parties, victoires, capots…')}${L('image', 'Mon image', 'Dix animaux au choix')}${L('pseudoM', 'Mon pseudo', 'Un changement par 24 heures')}${L('compte', 'Mon compte', 'Pseudo et mot de passe, les mêmes partout')}${L('visible', 'Apparaître en ligne', e.vis ? 'Oui : les joueurs me voient' : 'Non : je suis invisible')}${L('menu', 'Réglages du jeu', 'Bruitages, vitesse, tapis, règles')}</div></div>`; };
    if (garde !== true) ouvrir('Moi', page(CL.b && CL.b.d, CL.t && CL.t.d));
    const [B, T] = await Promise.all([cl('b'), cl('t')]); FEN.moi.d = [B, T];
    const z = $('#hStatsZ'); if (z && dlg.open) z.innerHTML = B || T ? statsHtml(B, T) : '<p class="soft">Les statistiques ne répondent pas pour l’instant.</p>';
  };

  /* ---------- Classement : la coupe du mois, entre amis, depuis le début ; belote et coinche, ou tarot ---------- */
  let vue = 'm', jeuC = ICI;
  FEN.classement = async function (x) {
    if (x === 'm' || x === 't' || x === 'am') vue = x;
    const T = 'Classement', GRJ = ['Apprenti', 'Habitué', 'As du tapis', jeuC === 't' ? 'Roi du tarot' : 'Roi de la belote'];
    if (!CL[jeuC] || Date.now() - CL[jeuC].t > 20000) ouvrir(T, '<p class="soft">Un instant…</p>');
    const d = await cl(jeuC); if (!d) { ouvrir(T, '<p>Le classement ne répond pas pour l’instant. Réessayez dans un instant.</p>'); return; } if (!dlg.open && !onglet) return;
    const amis = vue === 'am', Lg = amis ? (d.am || []) : d[vue], med = ['', '🥇', '🥈', '🥉'], f = d.defi, moi = d.moi, mois = nomMois(d.mois);
    const puce = g => (g === undefined ? '' : ` <i class="grade g${g}">${GRJ[g]}</i>`);
    const lignes = Lg.length ? `<table class="compte clt"><thead><tr><th>Joueur</th><th>Parties</th><th>Gagnées</th><th>Points</th></tr></thead><tbody>${Lg.map(l => `<tr class="${l.moi ? 'moi' : ''}"><td><span class="rang">${med[l.r] || l.r}</span> ${l.c && !l.moi ? `<button type="button" class="lienJ" data-o="fiche" data-x="${l.c}">${esc(l.n)}</button>` : esc(l.n)}${l.moi ? ' (vous)' : ''}${puce(l.gr)}</td><td>${l.j}</td><td>${l.g}</td><td><b>${nb(l.p)}</b></td></tr>`).join('')}</tbody></table>${amis && Lg.length < 2 ? '<p class="soft">Vous êtes seul ici pour l’instant. Vos amis apparaissent dès qu’ils finissent une partie à plusieurs ce mois-ci.</p>' : ''}`
      : `<p class="soft">${amis ? 'Ni vous ni vos amis n’êtes encore classés ce mois-ci.' : 'Personne n’est encore classé' + (vue === 'm' ? ' ce mois-ci' : '') + '.'} Jouez une partie à plusieurs pour ouvrir le tableau.</p>`;
    const P = d.pal;
    ouvrir(T, `<div class="hPage">
      <div class="choix2"><button type="button" data-hj="b" aria-pressed="${jeuC === 'b'}">Belote et coinche</button><button type="button" data-hj="t" aria-pressed="${jeuC === 't'}">Tarot</button></div>
      <div class="choix2 trois"><button type="button" data-hc="m" aria-pressed="${vue === 'm'}">Ce mois-ci</button><button type="button" data-hc="am" aria-pressed="${amis}">Mes amis</button><button type="button" data-hc="t" aria-pressed="${vue === 't'}">Depuis le début</button></div>
      <div>${vue === 't' ? '<h3>Depuis le début</h3>' : `<h3 class="hTitreC">${amis ? 'Entre amis, ' + mois : 'Coupe ' + de(mois)}<small>${reste(d.mois)}</small></h3>`}${lignes}</div>
      ${f ? `<div class="defi${f.ok ? ' ok' : ''}"><span>Défi de la semaine</span><b>${esc(f.t)}</b><div class="barre"><u style="width:${Math.round(100 * f.n / f.but)}%"></u></div><small>${f.ok ? 'Réussi : ' + f.bonus + ' points gagnés. Un nouveau défi arrive lundi.' : f.n + ' sur ' + f.but + ' · ' + f.bonus + ' points à gagner, jusqu’à dimanche soir'}</small></div>` : ''}
      ${P && P.l && P.l.length ? `<div><h3>Palmarès</h3><p class="hPal"><b>${nomMois(P.mois).replace(/^./, c => c.toUpperCase())}</b> ${P.l.map(l => `<span>${med[l.r]} ${esc(l.n)}</span>`).join('')}</p></div>` : ''}
      <p class="soft petit">La coupe repart de zéro le 1er de chaque mois. 1 point par partie finie à plusieurs, 3 de plus pour une victoire, 10 parties comptées par jour, 5 points pour le défi de la semaine. ${moi && moi.seuils ? 'Votre grade' + (jeuC === 't' ? ' au tarot' : ' à la belote') + ' : ' + GRJ[moi.gr] + ', ' + pl(moi.p, 'point') + ' depuis le début. ' : ''}Les parties contre les robots ne comptent pas. Les pseudos sont masqués, sauf le vôtre et ceux de vos amis. Ce classement est à part de celui des parties jouées au bar.</p></div>`);
  };
  document.addEventListener('click', ev => {
    const t = ev.target.closest('[data-hc],[data-hj],[data-hq]'); if (!t) return; const d = t.dataset;
    if (d.hq) { quand = d.hq; const z = $('#hStatsZ'), D = FEN.moi.d; if (z && D) z.innerHTML = statsHtml(D[0], D[1]); return; }
    if (d.hj) jeuC = d.hj; FEN.classement(d.hc);
  });

  if (voile.querySelector('.carteJ')) hall();
  majBarre();
})();
