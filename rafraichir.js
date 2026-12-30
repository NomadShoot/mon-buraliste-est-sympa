/* Tirer la page vers le bas pour la rafraîchir, comme dans une appli.
   Seulement quand le site est ouvert depuis l'écran d'accueil : Safari a déjà ce geste.
   Rien ne se recharge si une saisie n'est pas validée, si l'horloge du poker tourne,
   si une fenêtre est ouverte ou si le doigt part d'une liste qui défile. */
(function () {
  var appli = navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
  if (!appli || !('ontouchstart' in window)) return;

  var SEUIL = 105, y0 = null, x0 = 0, tire = 0, refus = '', pastille = null, charge = false;

  /* Champs touchés et pas encore validés : l'appli des concours redessine la page à chaque validation. */
  var saisies = new Set();
  document.addEventListener('input', function (e) { if (e.target && e.target.matches && e.target.matches('input,textarea,select')) saisies.add(e.target); }, true);
  window.addEventListener('hashchange', function () { saisies.clear(); });
  function saisieEnCours() {
    var oui = false;
    saisies.forEach(function (c) { if (!c.isConnected) saisies.delete(c); else if (c.type !== 'checkbox' && c.type !== 'radio' && c.tagName !== 'SELECT' && c.value) oui = true; });
    return oui;
  }
  function horlogeTourne() { var e = document.getElementById('etat'); return !!e && e.textContent === 'En cours'; }

  function defile(el) {
    for (; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
      if (el.scrollTop > 0) return true;
      if (el.matches('input,textarea,select,[contenteditable],.leaflet-container,.sug,canvas')) return true;
    }
    return false;
  }

  function montrer() {
    if (pastille) return pastille;
    var s = document.createElement('style');
    s.textContent = '#tirer{position:fixed;z-index:2147483000;left:50%;top:calc(env(safe-area-inset-top,0px) + 8px);transform:translate(-50%,-90px);display:flex;align-items:center;gap:8px;max-width:calc(100vw - 24px);padding:8px 14px 8px 10px;border-radius:99px;background:#fde9ac;color:#640d09;font:600 13.5px/1.2 "Work Sans",system-ui,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.3);pointer-events:none;white-space:nowrap}' +
      '#tirer svg{flex:none;width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round;transition:transform .15s}' +
      '#tirer.pret svg{transform:rotate(180deg)}#tirer.non{background:#fff;color:#4a2a22}#tirer.non svg{display:none}' +
      '#tirer.retour{transition:transform .2s}#tirer.charge svg{animation:tirer-tour .7s linear infinite}@keyframes tirer-tour{to{transform:rotate(360deg)}}';
    document.head.appendChild(s);
    pastille = document.createElement('div');
    pastille.id = 'tirer';
    pastille.setAttribute('role', 'status');
    pastille.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6"/></svg><span></span>';
    document.body.appendChild(pastille);
    return pastille;
  }
  function placer(px, texte, classe) {
    var p = montrer();
    p.className = classe || '';
    p.lastChild.textContent = texte;
    p.style.transform = 'translate(-50%,' + px + 'px)';
  }
  function ranger() { if (pastille) { pastille.classList.add('retour'); pastille.style.transform = 'translate(-50%,-90px)'; } }

  document.addEventListener('touchstart', function (e) {
    y0 = null; tire = 0; refus = '';
    if (charge || e.touches.length !== 1) return;
    if ((window.scrollY || document.documentElement.scrollTop) > 0) return;
    if (document.querySelector('dialog[open]') || document.documentElement.classList.contains('en-tv')) return;
    if (defile(e.target)) return;
    if (horlogeTourne()) refus = 'L’horloge tourne : arrêtez-la pour rafraîchir';
    else if (saisieEnCours()) refus = 'Saisie en cours : validez-la avant de rafraîchir';
    y0 = e.touches[0].clientY; x0 = e.touches[0].clientX;
  }, { passive: true });

  document.addEventListener('touchmove', function (e) {
    if (y0 === null) return;
    if (e.touches.length !== 1) { y0 = null; ranger(); return; }
    var dy = e.touches[0].clientY - y0, dx = Math.abs(e.touches[0].clientX - x0);
    if ((window.scrollY || document.documentElement.scrollTop) > 0 || (tire < 12 && dx > Math.abs(dy))) { y0 = null; ranger(); return; }
    tire = dy;
    if (dy < 24) { ranger(); return; }
    var px = Math.min(dy * .45, 64) - 44;
    if (refus) placer(Math.min(px, 6), refus, 'non');
    else if (dy >= SEUIL) placer(Math.min(px, 6), 'Relâchez pour rafraîchir', 'pret');
    else placer(Math.min(px, 6), 'Tirez pour rafraîchir', '');
  }, { passive: true });

  function fin() {
    if (y0 === null) return;
    var ok = tire >= SEUIL && !refus;
    y0 = null;
    if (!ok) { if (refus && tire >= 24) setTimeout(ranger, 1400); else ranger(); return; }
    charge = true;
    placer(6, 'Mise à jour…', 'charge');
    pastille.firstChild.innerHTML = '<path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v4h-4"/>';
    setTimeout(function () { location.reload(); }, 250);
  }
  document.addEventListener('touchend', fin, { passive: true });
  document.addEventListener('touchcancel', function () { y0 = null; ranger(); }, { passive: true });
})();
