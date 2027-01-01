/* Sur l'accueil de l'Espace jeux : qui, parmi mes amis de la belote, est en ligne.
   Ne fait rien tant que le joueur n'a pas activé « Mes amis » dans la belote. Même serveur et mêmes données que belote.js. */
(() => {
  'use strict';
  let e; try { e = JSON.parse(localStorage.getItem('monjaux-belote') || 'null'); } catch (x) { return; }
  if (!e || !e.ami || !/^[a-z0-9]{16,40}$/.test(e.id || '')) return;
  const LOCAL = location.hostname === 'localhost', HTTP = LOCAL ? 'http://localhost:8787' : 'https://belote-monjaux.clyra-nomads.workers.dev';
  const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let A = null;
  const poser = () => {
    const a = document.querySelector('a.conc[href="belote.html"]'), z = document.getElementById('amisLa');
    if (!a || !A) { if (z && !a) z.remove(); return; }
    const la = A.amis.filter(x => x.la), n = la.length, q = A.dem.length;
    const t = (q ? `<b class="nb">${q}</b> ${q > 1 ? 'demandes d’ami' : 'demande d’ami'}${n ? ' · ' : ''}` : '') + (n ? `<i></i>${esc(la.slice(0, 3).map(x => x.n).join(', '))}${n > 3 ? ' et ' + (n - 3) + ' de plus' : ''} ${n > 1 ? 'sont en ligne' : 'est en ligne'}` : q ? '' : A.amis.length ? 'Aucun ami en ligne pour l’instant' : 'Mes amis : donnez votre code');
    const h = `<span>${t}</span><b>Mes amis</b>`;
    if (z && z.dataset.h === h && z.previousElementSibling === a) return;
    const x = z || document.createElement('a'); x.id = 'amisLa'; x.href = 'belote.html#amis'; x.dataset.h = h; x.innerHTML = h; a.after(x);
  };
  const lire = async () => {
    if (document.hidden) return;
    try { const r = await fetch(HTTP + '/amis', { method: 'POST', body: JSON.stringify({ id: e.id, op: '', nom: e.nom || '' }) }); if (!r.ok) return; const d = await r.json(); if (d && !d.absent && !d.erreur) { A = d; poser(); } } catch (x) {}
  };
  const st = document.createElement('style');
  st.textContent = '#amisLa{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:8px 0 0;padding:10px 14px;border-radius:14px;background:#fff;box-shadow:inset 0 0 0 1.5px #e6dcd0;color:#27100c;text-decoration:none;font-size:14px;line-height:1.3}#amisLa span{min-width:0}#amisLa i{display:inline-block;width:9px;height:9px;border-radius:50%;background:#25a866;box-shadow:0 0 0 3px rgba(37,168,102,.22);margin-right:8px}#amisLa>b{flex:none;color:#7a0104;font-size:13.5px;text-decoration:underline;text-underline-offset:3px}#amisLa .nb{display:inline-grid;place-items:center;min-width:20px;height:20px;padding:0 6px;border-radius:10px;background:#7a0104;color:#fff;font-size:12px}';
  document.head.appendChild(st);
  new MutationObserver(poser).observe(document.body, { childList: true, subtree: true });
  lire(); setInterval(lire, 45000); document.addEventListener('visibilitychange', lire);
})();
