/* L'écran d'arrivée connecté et les amis, pour la belote, la coinche et le tarot.
   Chargé après belote.js ou tarot.js : il se sert de leurs outils (etat, sauver, ouvrir, toast, FEN, GESTES, AM, amisAppel…), qui portent le même nom dans les deux.
   - À l'arrivée : les demandes d'amis, qui est là (tous les joueurs qui ont choisi d'être visibles), un bouton par personne.
   - Amis en un geste : un lien d'invitation (#inv=…) qui rend amis d'un toucher, un QR code, « + Ami » sur un joueur en ligne.
   - L'espace joueur se crée tout seul au premier geste en ligne. Relier ses appareils : un code à copier ici et à coller là-bas, un lien (#moi=…) ou un QR code. */
(() => {
  'use strict';
  const J = window.MonJeu; if (!J) return;
  const { sauver, $, esc, imgOk, ouvrir, toast, dlg, voile, FEN, GESTES, NOTES, ERR, HTTP, monId, maTable, amisVeille, rejoindre, regarder } = J;
  const TAROT = /tarot/.test(location.pathname), NOM_JEU = TAROT ? 'au tarot' : 'à la belote';
  const ua = navigator.userAgent || '', IOS = /iPhone|iPad|iPod/.test(ua);
  const DANS = /Snapchat/i.test(ua) ? 'Snapchat' : /Instagram/i.test(ua) ? 'Instagram' : /FBAN|FBAV|FB_IAB/.test(ua) ? 'Facebook' : /musical_ly|TikTok/i.test(ua) ? 'TikTok' : '';
  let SEULS = { n: 0, l: [] }; /* qui est là, lu sans espace joueur */
  const gens = () => (J.AM && J.AM.gens) || SEULS;
  const reglages = () => ({ vis: J.etat.vis === undefined ? undefined : !!J.etat.vis, img: imgOk(J.etat.img | 0) });
  const av = (n, c) => `<span class="av${c || ''}" style="background-image:url(avatars/${imgOk(n | 0)}.webp)"></span>`;
  const ICO = {
    robots: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="8" width="14" height="11" rx="3"/><path d="M12 8V4.500M9 13h.01M15 13h.01M9.500 16.500h5"/><circle cx="12" cy="3.500" r="1"/></svg>',
    salle: '<svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="9" rx="8" ry="3.500"/><path d="M12 12.500V20M8 20h8M4 9v2M20 9v2"/></svg>',
    rejoindre: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.200"/><circle cx="16.500" cy="9" r="2.600"/><path d="M3 19c.5-3.400 3-5 6-5s5.500 1.600 6 5M15.500 14.200c2.700 0 4.800 1.400 5.300 4.300"/></svg>',
  };

  /* ---------- le serveur ---------- */
  let COURRIER = false; /* le serveur sait-il envoyer un e-mail pour un mot de passe oublié ? */
  async function brut(op, x) {
    try {
      const r = await fetch(HTTP + '/amis', { method: 'POST', body: JSON.stringify(Object.assign({ id: monId(), op: op || '', nom: J.etat.nom || '', table: maTable() }, reglages(), x)) });
      if (r.status === 429) return { erreur: 'trop' };
      const R = await r.json(); if (R && R.courrier !== undefined) COURRIER = !!R.courrier; return R;
    } catch (e) { return null; }
  }
  /* Chaque passage dit aussi si le joueur veut être visible, et son image ; au retour, on redessine ce qui est affiché. */
  const appel0 = J.amisAppel;
  J.amisAppel = async function (op, x) {
    const d = await appel0(op, Object.assign(reglages(), x));
    if (d && d.courrier !== undefined) COURRIER = !!d.courrier;
    if (d && d.absent && d.gens) SEULS = d.gens;
    if (d && !d.absent && J.etat.vis === undefined && d.vis !== undefined) { J.etat.vis = d.vis ? 1 : 0; sauver(); } /* réglage déjà choisi sur un autre appareil */
    if (d && d.neuf && d.neuf.length) toast(d.neuf.join(', ') + (d.neuf.length > 1 ? ' ont accepté : vous êtes amis.' : ' a accepté : vous êtes amis.'), 5000);
    maj();
    return d;
  };
  NOTES.perime = 'Ce lien d’invitation ne marche plus. Demandez-en un nouveau à votre ami.';
  NOTES.envoye = 'Demande envoyée : il la voit tout de suite s’il est en ligne.';
  async function lire() { if (J.etat.ami) return; const d = await brut(''); if (d && d.gens) { SEULS = d.gens; maj(); } }
  setInterval(() => { if (!document.hidden && !J.etat.ami && $('#arrA')) lire(); }, 20000);

  /* L'espace joueur se crée tout seul, avec le pseudo du joueur. S'il est pris et qu'il avait été tiré au hasard, on en tire un autre. */
  const hasard = () => ['Pelican', 'Renard', 'Hibou', 'Blaireau', 'Lapin', 'Canard', 'Sanglier', 'Coq', 'Grenouille', 'Chat'][Math.floor(Math.random() * 10)] + (100 + Math.floor(Math.random() * 900));
  async function assurer() {
    if (J.etat.ami) { if (!J.AM) await J.amisAppel(); if (!J.AM) toast('Le serveur de jeu ne répond pas. Réessayez dans un instant.'); return !!J.AM; }
    if (!J.etat.nom) { J.etat.nom = hasard(); J.etat.nomAuto = 1; }
    for (let i = 0; i < 5; i++) {
      const d = await brut('entrer');
      if (!d) { toast('Le serveur de jeu ne répond pas. Réessayez dans un instant.'); return false; }
      if (d.erreur === 'pris' || d.erreur === 'court') {
        if (J.etat.nomAuto || d.erreur === 'court') { J.etat.nom = hasard(); J.etat.nomAuto = 1; continue; }
        ouvrir('Ce pseudo est déjà pris', `<p>Le pseudo <b>${esc(J.etat.nom)}</b> existe déjà. C’est vous, sur un autre appareil ou dans un autre navigateur ?</p><div class="pile"><button type="button" class="b or" data-m="connexion">Oui, me connecter</button><button type="button" class="b" data-m="pseudoM">Non, choisir un autre pseudo</button></div>`);
        return false;
      }
      if (d.erreur || d.absent) { toast(d.erreur === 'trop' ? 'Trop de demandes d’un coup. Réessayez dans une minute.' : 'Le serveur de jeu ne répond pas. Réessayez dans un instant.'); return false; }
      J.etat.ami = true; sauver(); J.AM = d; amisVeille(); if ($('.carteJ')) J.accueil(); return true;
    }
    return false;
  }

  /* ---------- une personne, une ligne, un bouton ---------- */
  const ouEst = x => {
    const t = x.table || '';
    if (/^T-S\d/.test(t)) return 'Tarot · ' + (TAROT ? FEN.nomT(+t.slice(3)).replace('Table ', '') : 'dans la salle');
    if (/^T-/.test(t) || (x.prive && x.tarot)) return 'Tarot · table entre amis';
    if (t || x.prive) return 'Belote · table entre amis';
    if (x.salle) return 'Belote · ' + (TAROT ? 'dans la salle' : FEN.nomT(x.salle).replace('Table ', '')) + (x.jeu ? ' · en partie' : x.plein ? ' · complet' : '');
    return x.la === false ? 'Absent' : 'En ligne';
  };
  const bt = (o, x, t, or) => `<button type="button" class="act${or ? ' or' : ''}" data-o="${o}" data-x="${esc(x)}">${t}</button>`;
  const maSalle = () => (!TAROT && J.L && J.L.d && J.L.d.assis && J.L.d.salle ? J.L.d.salle : 0);
  function action(x) {
    if (x.la === false) return '';
    /* Mon propre pseudo chez un autre : c'est moi sur un autre appareil, pas encore relié. */
    if (!J.AM && J.etat.pseudo && x.n === J.etat.pseudo) return bt('amiSecret', '', 'C’est moi', 1);
    const t = x.table || '';
    if (t && t !== maTable()) return bt('amiTable', t, 'Rejoindre', 1);
    if (x.salle && x.salle !== maSalle()) { if (x.jeu) return x.oeil ? bt('gensVoir', x.oeil, 'Regarder') : ''; if (!x.plein) return bt('gensSalle', x.salle, 'Rejoindre', 1); }
    if (x.ami) return t || x.salle ? '' : bt('amiInv', x.c, 'Inviter');
    if (x.dem) return bt('amiOui2', x.c, 'Accepter', 1);
    if (x.env) return '<button type="button" class="act" disabled>Demandé</button>';
    return bt('amiPlus', x.c, '+ Ami');
  }
  const ligne = x => `<li>${av(x.i, x.la === false ? ' abs' : '')}<button type="button" class="nomJ" data-o="fiche" data-x="${esc(x.c)}"><b>${esc(x.n)}${x.ami ? '<em>ami</em>' : ''}</b><span>${ouEst(x)}</span></button>${action(x)}</li>`;
  /* Tous ceux qui sont là : les joueurs visibles, plus mes amis en ligne restés invisibles. Les amis d'abord. */
  function presents() {
    const G = gens().l.slice(), vus = new Set(G.map(x => x.c));
    if (J.AM) for (const a of J.AM.amis) if (a.la && !vus.has(a.c)) G.push(Object.assign({ ami: true }, a));
    return G.sort((a, b) => (b.ami ? 1 : 0) - (a.ami ? 1 : 0) || a.n.localeCompare(b.n));
  }
  const demandes = () => (J.AM ? J.AM.dem : []).map(x => `<div class="alerteA">${av(x.i)}<p><b>${esc(x.n)}</b> veut être votre ami</p><div class="deuxB"><button type="button" class="oui" data-o="amiOui2" data-x="${x.c}">Accepter</button><button type="button" class="non" data-o="amiNon2" data-x="${x.c}">Refuser</button></div></div>`).join('');

  /* ---------- l'écran d'arrivée ---------- */
  function arrivee() {
    const f = voile.querySelector('.fiche'), cj = f && f.querySelector('.carteJ'); if (!cj || $('#arrA')) return;
    const ba = cj.querySelector('#bAmis'); if (ba) { ba.removeAttribute('id'); ba.dataset.m = 'compte'; ba.textContent = 'Mon compte'; ba.parentNode.appendChild(ba); }
    const g = cj.querySelector('#accGrade'); if (g && !J.etat.ami) g.textContent = '';
    cj.querySelector('.qui').insertAdjacentHTML('beforeend', '<button type="button" class="vis" id="visL" data-m="visible" hidden></button>');
    const pile = f.querySelector('.pile');
    if (pile) {
      pile.classList.add('jouer3');
      pile.querySelectorAll('.b.or').forEach(b => {
        const k = b.dataset.m === 'salle' ? 'salle' : b.dataset.m === 'rejoindre' ? 'rejoindre' : 'robots', t = b.textContent;
        const txt = k === 'salle' ? ['La salle', '<small id="tuileS">s’asseoir à une table</small>'] : k === 'rejoindre' ? ['Entre amis', '<small>ma table, un code</small>'] : /^Reprendre/.test(t) ? ['Reprendre', '<small>ma partie avec les robots</small>'] : /^Partie finie/.test(t) ? ['Revanche', '<small>ou nouvelle partie</small>'] : ['Avec les robots', '<small>seul, tout de suite</small>'];
        b.innerHTML = ICO[k] + '<span>' + txt[0] + '</span>' + txt[1];
      });
    }
    cj.insertAdjacentHTML('afterend', '<div id="arrA"></div>');
    dessiner(); if (!J.etat.ami) lire();
  }
  function dessiner() {
    const z = $('#arrA'); if (!z) return;
    const v = $('#visL'); if (v) { v.hidden = J.etat.vis === undefined; v.className = 'vis' + (J.etat.vis ? '' : ' non'); v.innerHTML = '<i></i>' + (J.etat.vis ? 'En ligne, visible des joueurs' : 'Invisible des autres joueurs'); }
    const P = presents(), G = gens(), nAmis = J.AM ? J.AM.amis.length : 0, ts = $('#tuileS');
    if (ts && !TAROT && G.occ !== undefined) ts.textContent = G.occ ? (G.occ > 1 ? G.occ + ' tables occupées' : '1 table occupée') : 's’asseoir à une table';
    let h = '';
    if (DANS && !sessionStorage.getItem('monjaux-dans')) h += `<div class="noteA"><p><b>Vous êtes dans ${DANS}.</b> Ici, le jeu ne retrouvera ni vos amis ni vos points la prochaine fois. ${IOS ? 'Ouvrez-le plutôt dans Safari.' : 'Ouvrez plutôt ce lien dans votre navigateur habituel.'}</p><div class="deuxB">${IOS ? '<button type="button" class="oui" data-o="dansSafari">Ouvrir dans Safari</button>' : '<button type="button" class="oui" data-o="dansCopier">Copier le lien</button>'}<button type="button" class="non" data-o="dansIci">Continuer ici</button></div></div>`;
    if (J.etat.vis === undefined) h += `<div class="noteA"><p><b>Nouveau : on se voit entre joueurs.</b> Les joueurs en ligne voient votre pseudo, votre image et la table où vous jouez, pour vous rejoindre ou vous ajouter en ami.</p><div class="deuxB"><button type="button" class="oui" data-o="visOui">Apparaître en ligne</button><button type="button" class="non" data-o="visNon">Rester invisible</button></div></div>`;
    if (J.etat.vis !== undefined && !sessionStorage.getItem('monjaux-cpt')) {
      if (!J.etat.ami || (J.etat.nomAuto && J.AM && J.AM.mdp === false)) h += '<div class="noteA"><p><b>Gardez vos points et vos amis.</b> Avec un compte, vous les retrouvez sur tous vos appareils. Sans compte, vous jouez quand même.</p><div class="deuxB"><button type="button" class="oui" data-m="inscription">Créer mon compte</button><button type="button" class="non" data-m="connexion">Se connecter</button></div></div>';
      else if (J.AM && J.AM.mdp === false) h += '<div class="noteA"><p><b>Ajoutez un mot de passe.</b> Vous retrouverez vos points et vos amis sur tous vos appareils, avec le même pseudo.</p><div class="deuxB"><button type="button" class="oui" data-m="inscription">Ajouter un mot de passe</button><button type="button" class="non" data-o="cptPlusTard">Plus tard</button></div></div>';
    }
    h += demandes();
    h += `<div class="quiLa"><h3>Qui est là ?${P.length ? `<small><i></i>${P.length} en ligne</small>` : ''}</h3>${P.length ? `<ul class="gens">${P.slice(0, 6).map(ligne).join('')}</ul>` : '<p class="vide">Personne d’autre en ligne pour l’instant. Invitez vos amis : un lien, et ils arrivent ici.</p>'}
      <div class="bas"><button type="button" class="inv" data-o="amiLien">Inviter un ami</button><button type="button" data-m="amis">${P.length > 6 ? 'Voir tout le monde' : nAmis ? 'Mes amis (' + nAmis + ')' : 'Mes amis'}</button></div></div>`;
    if (z._h !== h) { z._h = h; z.innerHTML = h; } /* on ne repose pas ce qui est déjà affiché : pas de clignotement */
  }
  /* Ce qui est à l'écran suit ce que le serveur vient de dire. */
  function maj() {
    dessiner();
    if (dlg.open && $('#amisE') && !(document.activeElement && document.activeElement.id === 'pseudoAmi2')) { const h = amisHtml(), z = $('#amisE'); if (z._h !== h) { z._h = h; z.innerHTML = h; } }
  }
  const accueil0 = J.accueil;
  J.accueil = function () { accueil0.apply(this, arguments); arrivee(); };
  /* Le score ne traîne pas derrière le menu d'arrivée. */
  new MutationObserver(() => document.body.classList.toggle('arrivee', !voile.hidden && !!voile.querySelector('.carteJ'))).observe(voile, { attributes: true, childList: true, subtree: true });

  /* ---------- la fenêtre « Mes amis » ---------- */
  function amisHtml() {
    const P = presents(), A = J.AM ? J.AM.amis : [], la = new Set(P.filter(x => x.ami).map(x => x.c));
    const amis = P.filter(x => x.ami).concat(A.filter(a => !la.has(a.c)).map(a => Object.assign({ ami: true }, a, { la: false }))), autres = P.filter(x => !x.ami);
    return `${demandes()}
      <div class="inv3"><button type="button" data-o="amiLien"><b>Envoyer un lien</b><small>Snap, SMS, WhatsApp</small></button><button type="button" data-o="amiQR"><b>QR code</b><small>à montrer au comptoir</small></button><button type="button" data-o="amiParPseudo"><b>Par pseudo</b><small>je tape son pseudo</small></button></div>
      <form class="ajout" id="fAmi2" hidden><label class="champ"><span>Son pseudo</span><input type="text" id="pseudoAmi2" maxlength="14" autocomplete="off" autocapitalize="words" spellcheck="false"></label><button class="b">Demander</button></form>
      <div><h3>${amis.length ? 'Mes amis' : 'Pas encore d’ami'}</h3>${amis.length ? `<ul class="gens">${amis.map(ligne).join('')}</ul>` : '<p class="soft">Envoyez un lien à un ami : il le touche, et vous êtes amis. Rien à taper.</p>'}</div>
      ${autres.length ? `<div><h3>Aussi en ligne</h3><ul class="gens">${autres.map(ligne).join('')}</ul></div>` : ''}
      ${J.AM && J.AM.env ? `<p class="soft petit">${J.AM.env > 1 ? J.AM.env + ' demandes envoyées attendent' : 'Une demande envoyée attend'} une réponse.</p>` : ''}
      <div class="rang3"><button type="button" class="raz" data-m="copains">Mon espace joueur</button>${amis.length ? '<button type="button" class="raz" data-m="amisGerer">Retirer un ami</button>' : ''}</div>`;
  }
  FEN.amis = function (frais) {
    const h = amisHtml(); ouvrir('Mes amis', `<div id="amisE" class="pile">${h}</div>`); $('#amisE')._h = h;
    if (frais !== true) { if (J.etat.ami) J.amisAppel(); else lire(); }
  };
  FEN.amisGerer = function () {
    const A = J.AM ? J.AM.amis : [];
    ouvrir('Retirer un ami', `<ul class="tables">${A.map(x => `<li><div><b>${esc(x.n)}</b></div><button type="button" class="b" data-o="amiRetirerDemande" data-x="${x.c}" data-n="${esc(x.n)}">Retirer</button></li>`).join('')}</ul><button type="button" class="b or" data-m="amis">Retour à mes amis</button>`);
  };
  FEN.visible = function () {
    ouvrir('Qui me voit ?', `<p>${J.etat.vis ? 'Vous apparaissez dans « Qui est là ? » : les joueurs en ligne voient votre pseudo, votre image et la table où vous jouez.' : 'Vous êtes invisible : seuls vos amis vous voient en ligne.'}</p><div class="pile">${J.etat.vis ? '<button type="button" class="b" data-o="visNon">Me rendre invisible</button>' : '<button type="button" class="b or" data-o="visOui">Apparaître en ligne</button>'}<button type="button" class="b" data-m="fermer">Fermer</button></div><p class="soft petit">Vos amis vous voient toujours. La voix reste entre amis.</p>`);
  };

  /* Relier ses appareils. Sur un même téléphone, Safari, Snapchat et l'icône de l'écran d'accueil ont chacun leur mémoire : un code à copier ici, à coller là-bas. */
  const lireCode = t => { const m = /([A-Za-z2-9]{6})-([A-Za-z0-9]{6,12})/.exec(String(t || '')); return m ? { c: m[1].toUpperCase(), s: m[2].toUpperCase() } : null; };
  function relierDemande(k) {
    if (!J.etat.ami) { GESTES.relierOui(k); return; }
    if (J.AM && J.AM.code === k.c) { toast('C’est le code de cet appareil : collez-le dans l’autre navigateur.', 5000); return; }
    ouvrir('Relier cet appareil', `<p>Retrouver ici votre autre espace joueur, avec ses amis, ses points et ses trophées ?</p><p class="soft petit">L’espace ouvert ici (${esc(J.etat.nom || '')}) est remplacé : ses points rejoignent l’autre, sa liste d’amis est effacée.</p><div class="pile"><button type="button" class="b or" data-o="relierOui" data-c="${k.c}" data-s="${k.s}">Oui, relier cet appareil</button><button type="button" class="b" data-m="relier">Non</button></div>`);
  }
  FEN.relier = async function () {
    let code = '';
    if (J.etat.ami) { ouvrir('Mes appareils', '<p class="soft">Un instant…</p>'); const d = await J.amisAppel('secret'); if (d && d.secret && d.code) code = d.code + '-' + d.secret; if (!dlg.open) return; }
    const donner = code ? `<div class="relierA"><h3>Emporter cet espace ailleurs</h3><p>Vos points et vos amis sont ici ? Copiez ce code, puis collez-le dans l’autre navigateur.</p><p class="codeL">${code}</p><button type="button" class="b or" data-o="relierCopier" data-x="${code}">Copier mon code</button><div class="rang3"><button type="button" class="raz" data-o="relierLien" data-x="${code}">Envoyer le lien</button><button type="button" class="raz" data-o="relierQR" data-x="${code}">QR code pour un autre téléphone</button></div></div>` : '';
    const prendre = `<div class="relierA"><h3>Retrouver ici mon espace</h3><p>Vos points sont dans un autre navigateur ? Là-bas, touchez « Mes appareils » puis « Copier mon code ». Revenez ici et collez-le.</p><form class="pile" id="fRelier"><div class="colle"><input type="text" id="codeR" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Mon code" aria-label="Mon code"><button type="button" class="b" data-o="relierColler">Coller</button></div><button class="b${code ? '' : ' or'}">Relier cet appareil</button></form></div>`;
    ouvrir('Mes appareils', `<p class="soft">Sur un même téléphone, Safari, Snapchat et l’icône de l’écran d’accueil ont chacun leur mémoire. Reliez-les pour avoir partout le même espace joueur.</p>${code ? donner + prendre : prendre}<p class="soft petit">Gardez votre code pour vous : il donne accès à votre espace. ${J.AM && J.AM.app > 1 ? J.AM.app + ' appareils sont reliés.' : ''}</p>`);
  };
  /* ---------- le compte : un pseudo et un mot de passe, les mêmes partout ---------- */
  const INV = 'monjaux-inv', garde = () => { try { return JSON.parse(sessionStorage.getItem(INV) || 'null'); } catch (e) { return null; } };
  const ERRC = { tot: 'Vous avez déjà changé de pseudo aujourd’hui. Gardez celui-ci, ou réessayez demain.', faux: 'Pseudo ou mot de passe incorrect.', bloque: 'Trop d’essais. Réessayez dans un quart d’heure.', trop: 'Trop d’essais. Réessayez dans une minute.', mdpCourt: 'Le mot de passe doit faire au moins 6 caractères.', pris: 'Ce pseudo est déjà pris. Si c’est le vôtre, touchez « Se connecter ».', court: 'Ce pseudo est trop court.', sansMdp: 'Ce pseudo n’a pas encore de mot de passe. Ouvrez le jeu là où vous avez vos points, puis « Mon compte », pour en ajouter un.', deja: 'Ce compte a déjà un mot de passe.' };
  const dire = r => toast(r ? ERRC[r.erreur] || 'Le serveur de jeu ne répond pas. Réessayez dans un instant.' : 'Le serveur de jeu ne répond pas. Réessayez dans un instant.', 6000);
  const cMdp = (id, t, ac) => `<label class="champ"><span>${t}</span><input type="password" id="${id}" class="mdpC" maxlength="72" autocomplete="${ac}" autocapitalize="none" spellcheck="false"></label>`;
  const VOIR = '<label class="voirM"><input type="checkbox" id="voirM"> Afficher le mot de passe</label>';
  const nomMoi = () => (J.etat.nomAuto ? '' : J.etat.nom || '');
  /* Le compte est ouvert ici : on range tout, et l'invitation d'un ami restée en attente revient. */
  function ouvert(r, mot) {
    J.AM = r; J.etat.ami = true; J.etat.nom = r.nom; J.etat.nomAuto = 0; if (r.img !== undefined) J.etat.img = imgOk(r.img | 0); if (r.vis !== undefined) J.etat.vis = r.vis ? 1 : 0; sauver(); amisVeille(); if (dlg.open) dlg.close(); J.accueil(); toast(mot, 5000);
    const v = garde(); if (v) invitation(v.j, v.t, v.c);
  }
  FEN.inscription = function () {
    if (J.etat.ami && !J.etat.nomAuto) { ouvrir('Ajouter un mot de passe', `<p>Avec un mot de passe, vous retrouvez vos points et vos amis sur tous vos appareils : même pseudo, même mot de passe.</p><form class="pile" id="fCompteC"><label class="champ"><span>Mon pseudo</span><input type="text" id="cNom" maxlength="14" autocomplete="username" autocapitalize="words" value="${esc(J.etat.nom || '')}"></label>${cMdp('cMdp', 'Mon mot de passe (6 caractères au moins)', 'new-password')}${VOIR}${COURRIER ? '<label class="champ"><span>Mon adresse e-mail (facultatif)</span><input type="email" id="cMel" maxlength="120" autocomplete="email" inputmode="email" autocapitalize="none"></label><p class="soft petit">Elle sert seulement à retrouver un mot de passe oublié.</p>' : ''}<button class="b or">Enregistrer</button></form>${COURRIER ? '' : '<p class="soft petit">Notez-le : un mot de passe oublié ne se retrouve pas tout seul.</p>'}`); return; }
    ouvrir('Créer mon compte', `<p>Un pseudo et un mot de passe, les mêmes sur votre téléphone, votre ordinateur et dans Snap. Vos points et vos amis vous suivent partout.</p><form class="pile" id="fCompteC"><label class="champ"><span>Mon pseudo</span><input type="text" id="cNom" maxlength="14" autocomplete="username" autocapitalize="words" value="${esc(nomMoi())}"></label>${cMdp('cMdp', 'Mon mot de passe (6 caractères au moins)', 'new-password')}${VOIR}${COURRIER ? '<label class="champ"><span>Mon adresse e-mail (facultatif)</span><input type="email" id="cMel" maxlength="120" autocomplete="email" inputmode="email" autocapitalize="none"></label><p class="soft petit">Elle sert seulement à retrouver un mot de passe oublié.</p>' : ''}<button class="b or">Créer mon compte</button></form><button type="button" class="raz" data-m="connexion">J’ai déjà un compte : me connecter</button>${COURRIER ? '' : '<p class="soft petit">Pas d’adresse e-mail à donner. Notez votre mot de passe : oublié, il ne se retrouve pas tout seul.</p>'}`);
  };
  FEN.connexion = function () {
    ouvrir('Se connecter', `<p>Entrez le pseudo et le mot de passe de votre compte : vos points et vos amis arrivent ici.</p>${J.etat.ami ? `<p class="soft petit">Ce qui est ouvert ici (${esc(J.etat.nom || '')}) est remplacé : ses points rejoignent votre compte, sa liste d’amis est effacée.</p>` : ''}<form class="pile" id="fCompteE"><label class="champ"><span>Mon pseudo</span><input type="text" id="eNom" maxlength="14" autocomplete="username" autocapitalize="words" value="${esc(nomMoi())}"></label>${cMdp('eMdp', 'Mon mot de passe', 'current-password')}${VOIR}<button class="b or">Se connecter</button></form>${COURRIER ? '<button type="button" class="raz" data-m="oubli">Mot de passe oublié ?</button>' : ''}${J.etat.ami && !J.etat.nomAuto ? '' : '<button type="button" class="raz" data-m="inscription">Pas encore de compte : en créer un</button>'}`);
  };
  FEN.compte = async function () {
    if (!J.etat.ami) { FEN.inscription(); return; }
    if (!J.AM) { ouvrir('Mon compte', '<p class="soft">Un instant…</p>'); await J.amisAppel(); if (!dlg.open) return; }
    if (!J.AM) { ouvrir('Mon compte', '<p>Le serveur de jeu ne répond pas. Réessayez dans un instant.</p>'); return; }
    if (!J.AM.mdp) { FEN.inscription(); return; }
    ouvrir('Mon compte', `<p>Vous êtes connecté : <b>${esc(J.AM.nom)}</b>.</p><p class="soft">Sur un autre appareil ou dans un autre navigateur, touchez « Se connecter » et entrez le même pseudo et le même mot de passe.</p>${COURRIER ? `<p class="soft">Adresse e-mail pour un mot de passe oublié : <b>${J.AM.mel ? esc(J.AM.mel) : 'aucune'}</b>.</p>` : ''}<div class="pile"><button type="button" class="b" data-m="mdpChanger">Changer mon mot de passe</button>${COURRIER ? `<button type="button" class="b" data-m="melChanger">${J.AM.mel ? 'Changer mon adresse e-mail' : 'Ajouter une adresse e-mail'}</button>` : ''}<button type="button" class="b" data-o="compteQuitter">Me déconnecter de cet appareil</button></div>`);
  };
  FEN.mdpChanger = function () { ouvrir('Changer mon mot de passe', `<form class="pile" id="fMdp"><input type="text" autocomplete="username" value="${esc(J.etat.nom || '')}" hidden>${cMdp('aMdp', 'Mon mot de passe actuel', 'current-password')}${cMdp('nMdp', 'Le nouveau (6 caractères au moins)', 'new-password')}${VOIR}<button class="b or">Changer</button></form>`); };
  FEN.melChanger = function () { ouvrir('Mon adresse e-mail', `<p>Elle sert seulement à vous envoyer un lien si vous oubliez votre mot de passe. Laissez la case vide pour la retirer.</p><form class="pile" id="fMel"><input type="text" autocomplete="username" value="${esc(J.etat.nom || '')}" hidden><label class="champ"><span>Mon adresse e-mail</span><input type="email" id="mMel" maxlength="120" autocomplete="email" inputmode="email" autocapitalize="none"></label>${cMdp('mMdp', 'Mon mot de passe, pour confirmer', 'current-password')}<button class="b or">Enregistrer</button></form>`); };
  FEN.oubli = function () { ouvrir('Mot de passe oublié', `<p>Écrivez votre pseudo. Si votre compte a une adresse e-mail, nous y envoyons un lien pour choisir un nouveau mot de passe.</p><form class="pile" id="fOubli"><label class="champ"><span>Mon pseudo</span><input type="text" id="oNom" maxlength="14" autocomplete="username" autocapitalize="words" value="${esc(nomMoi())}"></label><button class="b or">Recevoir le lien</button></form><p class="soft petit">Pas d’adresse sur votre compte ? Passez au bar ou écrivez-nous : contact@monburalisteestsympa.fr.</p>`); };
  const nouveauMdp = j => ouvrir('Nouveau mot de passe', `<p>Choisissez votre nouveau mot de passe. Vous serez connecté ici tout de suite après.</p><form class="pile" id="fNouv" data-j="${esc(j)}">${cMdp('vMdp', 'Mon nouveau mot de passe (6 caractères au moins)', 'new-password')}${VOIR}<button class="b or">Enregistrer</button></form>`);
  FEN.relier = FEN.compte; FEN.reprendre = FEN.connexion;
  document.addEventListener('change', ev => { if (ev.target.id === 'voirM') document.querySelectorAll('input.mdpC').forEach(i => { i.type = ev.target.checked ? 'text' : 'password'; }); });

  /* ---------- les gestes ---------- */
  const partager = (titre, texte, url, copie) => { if (navigator.share) navigator.share({ title: titre, text: texte, url }).catch(() => {}); else if (navigator.clipboard) navigator.clipboard.writeText(texte + ' ' + url).then(() => toast(copie), () => toast(url, 6000)); else toast(url, 6000); };
  const lienAmi = () => location.origin + location.pathname + '#inv=' + J.AM.lien;
  const qr = texte => new Promise(ok => { const f = () => { try { const q = qrcode(0, 'M'); q.addData(texte); q.make(); ok(q.createSvgTag({ cellSize: 4, margin: 8, scalable: true })); } catch (e) { ok(''); } }; if (window.qrcode) { f(); return; } const s = document.createElement('script'); s.src = 'qrcode.js'; s.onload = f; s.onerror = () => ok(''); document.head.appendChild(s); });
  Object.assign(GESTES, {
    async amiLien() { if (!(await assurer()) || !J.AM.lien) return; partager(TAROT ? 'Tarot' : 'Belote', `Viens jouer ${NOM_JEU} du bar avec moi ! Touche ce lien et on est amis :`, lienAmi(), 'Invitation copiée : collez-la dans un message.'); },
    async amiQR() {
      if (!(await assurer()) || !J.AM.lien) return; const s = await qr(lienAmi());
      ouvrir('Mon QR code', `<p>Votre ami le vise avec l’appareil photo de son téléphone : le jeu s’ouvre, et vous êtes amis.</p><div class="qrA">${s || '<p class="soft">Le QR code ne peut pas s’afficher ici. Envoyez plutôt le lien.</p>'}</div><div class="pile"><button type="button" class="b" data-o="amiLien">Envoyer plutôt le lien</button><button type="button" class="b or" data-m="amis">Retour à mes amis</button></div>`);
    },
    amiParPseudo() { const f = $('#fAmi2'); if (f) { f.hidden = false; $('#pseudoAmi2').focus(); } },
    async amiPlus(d) { if (await assurer()) await J.amisAppel('demander', { code: d.x }); },
    async amiOui2(d) { await J.amisAppel('repondre', { code: d.x, ok: true }); },
    async amiNon2(d) { await J.amisAppel('repondre', { code: d.x, ok: false }); },
    /* Inviter un ami en ligne : assis, l'invitation part ; sinon on ouvre sa table à soi, et elle part dès qu'on y est assis. */
    async amiInv(d) {
      if (maTable() || maSalle()) { GESTES.amiInviter(d); return; }
      toast('On ouvre votre table : l’invitation part dès que vous êtes assis.', 5000); await GESTES.chez({});
      let n = 0; const t = setInterval(() => { if (maTable()) { clearInterval(t); J.amisAppel('inviter', { code: d.x }); } else if (++n > 120) clearInterval(t); }, 500);
    },
    gensSalle(d) { if (TAROT) location.href = 'belote.html#s=' + (d.x | 0); else GESTES.salleAsseoir({ x: d.x }); },
    gensVoir(d) { if (TAROT) location.href = 'belote.html#v=' + encodeURIComponent(d.x); else { if (dlg.open) dlg.close(); regarder(d.x); } },
    async visOui() { J.etat.vis = 1; sauver(); if (dlg.open) dlg.close(); if (await assurer()) await J.amisAppel(); maj(); },
    async visNon() { J.etat.vis = 0; sauver(); if (dlg.open) dlg.close(); if (J.etat.ami) await J.amisAppel(); maj(); },
    dansSafari() { location.href = 'x-safari-' + location.href; },
    dansCopier() { if (navigator.clipboard) navigator.clipboard.writeText(location.href).then(() => toast('Lien copié : collez-le dans votre navigateur.'), () => toast(location.href, 6000)); else toast(location.href, 6000); },
    dansIci() { sessionStorage.setItem('monjaux-dans', '1'); maj(); },
    amiRetirerDemande(d) { ouvrir('Retirer cet ami ?', `<p><b>${esc(d.n || 'Cet ami')}</b> ne sera plus dans votre liste, et vous ne serez plus dans la sienne. Pour redevenir amis, il faudra refaire une demande.</p><div class="pile"><button type="button" class="b pri" data-o="amiRetirer" data-x="${esc(d.x)}">Oui, retirer</button><button type="button" class="b" data-m="amis">Non, je le garde</button></div>`); },
    async amiRetirer(d) { await J.amisAppel('retirer', { code: d.x }); FEN.amis(true); toast('Retiré de vos amis.'); },
    /* Venu par le lien d'un joueur : un toucher, et on est amis. */
    async invAmi(d) {
      sessionStorage.removeItem(INV);
      if (!(await assurer())) return;
      if (d.c) { const q = await J.amisAppel('demander', { code: d.c }); if (dlg.open) dlg.close(); FEN.amis(true); if (q && !q.erreur) toast(q.note === 'amis' || q.note === 'deja' ? 'Vous êtes amis avec ' + d.n + '.' : 'Demande envoyée à ' + d.n + '. Dès qu’il l’accepte, vous êtes amis.', 6000); return; }
      const r = await J.amisAppel('lier', { lien: d.x }); await J.amisAppel(); /* la liste à jour, même si un passage plus ancien est revenu entre-temps */
      if (dlg.open) dlg.close(); if (d.t) rejoindre(d.t); else if (r && J.AM) FEN.amis(true);
    },
    invSans(d) { sessionStorage.removeItem(INV); if (dlg.open) dlg.close(); if (d.t) rejoindre(d.t); },
    /* Relier ses appareils : un code à copier d'un côté, à coller de l'autre. */
    amiSecret() { FEN.connexion(); },
    cptPlusTard() { sessionStorage.setItem('monjaux-cpt', '1'); dessiner(); },
    compteQuitter() { ouvrir('Me déconnecter ?', `<p>Cet appareil oublie votre compte. Vos points et vos amis restent gardés : vous les retrouvez en vous reconnectant avec votre pseudo et votre mot de passe.</p><div class="pile"><button type="button" class="b pri" data-o="compteQuitterOui">Oui, me déconnecter</button><button type="button" class="b" data-m="compte">Non, rester connecté</button></div>`); },
    compteQuitterOui() { J.etat.id = ''; J.etat.ami = false; J.etat.nom = hasard(); J.etat.nomAuto = 1; J.AM = null; sauver(); if (dlg.open) dlg.close(); J.accueil(); toast('Vous êtes déconnecté de cet appareil.', 4500); },
    relierCopier(d) { const fin = () => toast('Code copié. Ouvrez le jeu dans l’autre navigateur, touchez « Mes appareils », puis « Coller ».', 7000); if (navigator.clipboard) navigator.clipboard.writeText(d.x).then(fin, () => toast('Appuyez longuement sur le code pour le copier.', 5000)); else toast('Appuyez longuement sur le code pour le copier.', 5000); },
    relierLien(d) { partager('Mon espace joueur', 'Mon espace joueur du bar, à ouvrir sur mon autre appareil (à garder pour moi) :', location.origin + location.pathname + '#moi=' + d.x, 'Lien copié : ouvrez-le sur l’autre appareil.'); },
    async relierQR(d) { const s = await qr(location.origin + location.pathname + '#moi=' + d.x); ouvrir('Relier un autre téléphone', `<p>Visez ce QR code avec l’appareil photo de l’autre téléphone ou de la tablette.</p><div class="qrA">${s}</div><p class="soft petit">Gardez-le pour vous : il donne accès à votre espace.</p><button type="button" class="b or" data-m="relier">Retour</button>`); },
    async relierColler() { const c = $('#codeR'); try { const t = await navigator.clipboard.readText(); if (c && t) c.value = t.trim().slice(0, 200); } catch (e) { toast('Appuyez longuement dans la case, puis « Coller ».', 5000); if (c) c.focus(); } },
    async relierOui(d) {
      const r = await brut('reprendre', d.c ? { code: d.c, secret: d.s } : { pseudo: d.p, secret: d.s });
      if (!r || r.erreur || r.absent) { toast(r && r.erreur === 'trop' ? 'Trop d’essais. Réessayez dans une minute.' : r && r.erreur === 'plein' ? ERR.plein : 'Ce code ne marche pas. Recopiez-le depuis « Mes appareils », là où vous avez vos points.', 6000); return; }
      J.AM = r; J.etat.ami = true; J.etat.nom = r.nom; J.etat.nomAuto = 0; if (r.img !== undefined) J.etat.img = imgOk(r.img | 0); if (r.vis !== undefined) J.etat.vis = r.vis ? 1 : 0; sauver(); amisVeille(); if (dlg.open) dlg.close(); J.accueil(); toast('Bon retour, ' + r.nom + ' ! Vos amis et vos points sont ici aussi.', 5000);
    },
  });
  document.addEventListener('submit', async ev => {
    const id = ev.target.id;
    if (id === 'fCompteC' || id === 'fCompteE' || id === 'fMdp' || id === 'fMel' || id === 'fOubli' || id === 'fNouv') {
      ev.preventDefault(); const bt = ev.target.querySelector('button.b'); if (bt.disabled) return; bt.disabled = true;
      try {
        if (id === 'fCompteC') {
          const nom = $('#cNom').value.trim(), mdp = $('#cMdp').value; if (nom.length < 2) { toast('Écrivez un pseudo.'); return; } if (mdp.length < 6) { dire({ erreur: 'mdpCourt' }); return; }
          const avait = J.etat.ami; const mel = $('#cMel') ? $('#cMel').value.trim() : ''; if (mel && !/^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$/.test(mel)) { toast('Cette adresse e-mail n’a pas l’air complète.', 5000); return; }
          const r = await brut('inscrire', mel ? { nom, mdp, mel } : { nom, mdp }); if (!r || r.erreur || r.absent) { dire(r); return; }
          ouvert(r, avait && !J.etat.nomAuto ? 'Mot de passe enregistré. Connectez-vous avec sur vos autres appareils.' : 'Bienvenue, ' + r.nom + ' ! Votre compte est créé.');
        } else if (id === 'fCompteE') {
          const pseudo = $('#eNom').value.trim(), mdp = $('#eMdp').value; if (!pseudo || !mdp) { toast('Écrivez votre pseudo et votre mot de passe.'); return; }
          const r = await brut('connecter', { pseudo, mdp }); if (!r || r.erreur || r.absent) { dire(r); return; }
          ouvert(r, 'Bon retour, ' + r.nom + ' ! Vos amis et vos points sont ici aussi.');
        } else if (id === 'fMel') {
          const r = await brut('mel', { mel: $('#mMel').value.trim(), mdp: $('#mMdp').value }); if (!r || r.erreur || r.absent) { toast(r && r.erreur === 'faux' ? 'Le mot de passe n’est pas le bon.' : r && r.erreur === 'mel' ? 'Cette adresse e-mail n’a pas l’air complète.' : ERRC[r && r.erreur] || 'Le serveur de jeu ne répond pas. Réessayez dans un instant.', 5000); return; }
          J.AM = r; FEN.compte(); toast(r.mel ? 'Adresse e-mail enregistrée.' : 'Adresse e-mail retirée.', 4500);
        } else if (id === 'fOubli') {
          const pseudo = $('#oNom').value.trim(); if (!pseudo) { toast('Écrivez votre pseudo.'); return; }
          const r = await brut('oubli', { pseudo }); if (!r || r.erreur) { dire(r); return; }
          ouvrir('Regardez vos e-mails', '<p>Si ce compte a une adresse e-mail, un message vient de partir. Ouvrez le lien qu’il contient dans les 30 minutes.</p><p class="soft petit">Rien reçu ? Regardez dans les courriers indésirables. Sans adresse sur le compte, passez au bar ou écrivez-nous : contact@monburalisteestsympa.fr.</p><div class="pile"><button type="button" class="b" data-m="fermer">D’accord</button></div>');
        } else if (id === 'fNouv') {
          const mdp = $('#vMdp').value; if (mdp.length < 6) { dire({ erreur: 'mdpCourt' }); return; }
          const r = await brut('renouveler', { jeton: ev.target.dataset.j, mdp }); if (!r || r.erreur || r.absent) { toast(r && r.erreur === 'perime' ? 'Ce lien ne marche plus. Redemandez-en un depuis « Mot de passe oublié ? ».' : ERRC[r && r.erreur] || 'Le serveur de jeu ne répond pas. Réessayez dans un instant.', 6000); return; }
          ouvert(r, 'Mot de passe changé. Bon retour, ' + r.nom + ' !');
        } else {
          const r = await brut('changer', { ancien: $('#aMdp').value, mdp: $('#nMdp').value }); if (!r || r.erreur || r.absent) { dire(r && r.erreur === 'faux' ? { erreur: '' } : r); if (r && r.erreur === 'faux') toast('Le mot de passe actuel n’est pas le bon.', 5000); return; }
          J.AM = r; if (dlg.open) dlg.close(); toast('Mot de passe changé.', 4500);
        }
      } finally { bt.disabled = false; }
      return;
    }
    if (ev.target.id === 'fRelier') { ev.preventDefault(); const k = lireCode($('#codeR').value); if (!k) { toast('Ce n’est pas un code : il ressemble à ABC234-XYZ2345678.', 5000); return; } relierDemande(k); return; }
    if (ev.target.id !== 'fAmi2') return; ev.preventDefault();
    const c = $('#pseudoAmi2').value.trim(); if (c.length < 2) { toast('Écrivez le pseudo de votre ami.'); return; }
    assurer().then(ok => { if (ok) J.amisAppel('demander', { pseudo: c }).then(() => FEN.amis(true)); });
  });

  /* ---------- arrivées par un lien ---------- */
  async function invitation(jeton, table, code) { /* code : ancien lien #ami=CODE, qui envoie une demande au lieu de rendre amis tout de suite */
    const d = await brut('fiche', code ? { code } : { lien: jeton }), m = d && d.fiche;
    if (!m) { toast(NOTES.perime, 5000); if (table) rejoindre(table); return; }
    if (m.moi || m.ami) { if (table) rejoindre(table); else toast(m.moi ? 'C’est votre propre lien : envoyez-le à un ami.' : 'Vous êtes déjà amis avec ' + m.n + '.', 4500); return; }
    ouvrir('Invitation', `<div class="invA">${av(m.i)}<p><b>${esc(m.n)}</b> vous invite à jouer ${NOM_JEU}${table ? ', à sa table' : ''}.</p></div>
      <p class="soft">En devenant amis, vous vous voyez en ligne et vous vous rejoignez d’un toucher. ${J.etat.ami ? '' : 'Votre pseudo ici : <b>' + esc(J.etat.nom || '') + '</b>, vous pourrez le changer.'}</p>
      <div class="pile"><button type="button" class="b or" data-o="invAmi" data-x="${esc(jeton || '')}" data-c="${esc(code || '')}" data-n="${esc(m.n)}" data-t="${esc(table || '')}">${table ? 'Devenir amis et rejoindre sa table' : 'Devenir amis'}</button><button type="button" class="b" data-o="invSans" data-t="${esc(table || '')}">${table ? 'Rejoindre sans devenir amis' : 'Non merci'}</button></div>
      ${J.etat.ami ? '' : '<button type="button" class="raz" data-m="connexion">J’ai déjà un compte : me connecter</button>'}`);
    sessionStorage.setItem(INV, JSON.stringify({ j: jeton || '', t: table || '', c: code || '' })); /* gardée le temps de se connecter ou de créer son compte */
  }
  const H = location.hash, inv = /^#(?:t=([A-Za-z0-9]{6})&)?inv=([A-Za-z0-9]{12})$/.exec(H), moi = /^#moi=/.test(H) ? lireCode(H.slice(5)) : null, oub = /^#mdp=([a-f0-9]{40})$/.exec(H);
  if (inv || moi || oub) history.replaceState(null, '', location.pathname);
  if ($('.carteJ')) arrivee();
  if (inv) invitation(inv[2].toUpperCase(), inv[1] ? inv[1].toUpperCase() : '');
  else if (window.AMI_LIEN) invitation('', '', window.AMI_LIEN);
  else if (oub) nouveauMdp(oub[1]);
  else if (moi) { if (J.etat.ami) relierDemande(moi); else ouvrir('Relier cet appareil', `<p>Retrouver ici votre espace joueur, avec vos amis, vos points et vos trophées ?</p><div class="pile"><button type="button" class="b or" data-o="relierOui" data-c="${moi.c}" data-s="${moi.s}">Oui, relier cet appareil</button><button type="button" class="b" data-m="fermer">Non</button></div>`); }
})();
