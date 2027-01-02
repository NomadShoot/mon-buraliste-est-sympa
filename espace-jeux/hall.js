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
  let onglet = '';
  const lu = () => { const v = localStorage.getItem('monjaux-nouv'); return v === null ? NOUV[0][0] - 1 : +v; }; /* à la première visite, seule la dernière nouveauté est « non lue » */
  const dem = () => (J.AM && J.AM.dem ? J.AM.dem : []);
  const pastilles = () => ({ amis: dem().length, nouvelles: NOUV.filter(n => n[0] > lu()).length });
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
  function hall() {
    const f = voile.querySelector('.fiche'), cj = f && f.querySelector('.carteJ'); if (!cj || f.classList.contains('hall')) return;
    f.classList.add('hall');
    cj.querySelector('.qui').insertAdjacentHTML('beforeend', '<span id="hProg" class="hProg" hidden></span>');
    const ent = f.querySelector('.jouer3 [data-m="rejoindre"] small'); if (ent) ent.innerHTML = 'ma table, un lien, la voix<em id="hAmis"></em>';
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
    const D = dem(), jour = Math.floor(Date.now() / 864e5);
    return `<div><h3>Pour vous</h3>${D.length ? `<ul class="hL">${D.map(x => `<li>${av(x.i)}<p><b>${esc(x.n)}</b> veut être votre ami</p><span class="deux"><button type="button" class="oui" data-o="amiOui2" data-x="${esc(x.c)}">Accepter</button><button type="button" data-o="amiNon2" data-x="${esc(x.c)}">Refuser</button></span></li>`).join('')}</ul>` : '<p class="soft">Rien de neuf pour l’instant. Les demandes d’amis arrivent ici.</p>'}</div>
      <div class="hConseil"><h3>Le conseil du jour</h3><p>${CONSEILS[jour % CONSEILS.length]}</p></div>
      <div><h3>Les nouveautés du jeu</h3><ul class="hN">${NOUV.map(n => `<li${n[0] > nouvHtml.vu ? ' class="neuf"' : ''}><b>${n[2]}</b><small>${n[1]}</small><p>${n[3]}</p></li>`).join('')}</ul></div>`;
  }
  FEN.nouvelles = function () {
    nouvHtml.vu = lu(); ouvrir('Nouvelles', `<div id="nouvE" class="hPage">${nouvHtml()}</div>`);
    localStorage.setItem('monjaux-nouv', NOUV[0][0]); majBarre();
  };

  /* ---------- Moi ---------- */
  FEN.moi = function () {
    const e = J.etat, m = J.accueil.moi, L = (k, t, s) => `<button type="button" class="hLi" data-m="${k}"><span><b>${t}</b><small>${s}</small></span><i aria-hidden="true">›</i></button>`;
    ouvrir('Moi', `<div class="hPage">
      <div class="hMoi"><button type="button" class="avB" data-m="image" aria-label="Changer mon image">${av(e.img)}</button><div><b>${esc(e.nom || 'Joueur')}</b>${m ? `<span class="grade g${m.gr}">${GR[m.gr]}</span> <small>${m.p} point${m.p > 1 ? 's' : ''}</small>` : '<small>Jouez une partie à plusieurs pour gagner vos premiers points.</small>'}</div></div>
      <div class="hLs">${L('trophees', 'Mes trophées et mes chiffres', 'Parties, victoires, capots, grade')}${L('image', 'Mon image', 'Dix animaux au choix')}${L('pseudoM', 'Mon pseudo', 'Un changement par 24 heures')}${L('compte', 'Mon compte', 'Pseudo et mot de passe, les mêmes partout')}${L('visible', 'Apparaître en ligne', e.vis ? 'Oui : les joueurs me voient' : 'Non : je suis invisible')}${L('menu', 'Réglages du jeu', 'Bruitages, vitesse, tapis, règles')}</div></div>`);
  };

  if (voile.querySelector('.carteJ')) hall();
  majBarre();
})();
