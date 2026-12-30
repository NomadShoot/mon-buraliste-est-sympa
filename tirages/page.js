import { JEUX, enRetard } from './jeux.js';
const SERVEUR = 'https://tirages-monjaux.clyra-nomads.workers.dev';
const $ = id => document.getElementById(id), T = window.Textes, Reglages = window.Reglages, ORDRE = Object.keys(JEUX);
const garder = (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch (e) {} };
const relire = k => { try { const v = localStorage.getItem(k); return v in JEUX ? v : ''; } catch (e) { return ''; } };
let donnees = null, prefere = relire('tirages-prefere'), filtre = '';

/* ---------- affichage ---------- */
const boules = (j, t) => `<ul class="boules">${t.c ? `<li class="chiffres">${T.joker(t.c)}</li>` : t.n.map(n => `<li>${n}</li>`).join('')}${(t.s || []).map(n => `<li class="plus" aria-label="${JEUX[j].sNom} ${n}">${n}</li>`).join('')}${t.l ? `<li class="plus" aria-label="Lettre ${t.l}">${t.l}</li>` : ''}</ul>`;
const infos = (j, t) => [t.s && (t.s.length > 1 ? `${JEUX[j].sNom} : <b>${t.s.join(' et ')}</b>` : `${JEUX[j].sNom} : <b>${t.s[0]}</b>`), t.l && `Lettre : <b>${t.l}</b>`, t.m && `Multiplicateur : <b>× ${t.m}</b>`, t.my && `My Million : <b>${t.my}</b>`, t.b && `Second tirage : <b>${t.b.join(' · ')}</b>`].filter(Boolean).join('<br>');
const tirage = (j, t) => `<p class="date">${T.jour(t.d)}${t.h ? ', ' + t.h.replace(':00', 'h') : ''}${t.x ? ` · <b>${t.x}</b>` : ''}</p>${boules(j, t)}${infos(j, t) ? `<p class="plusinfo">${infos(j, t)}</p>` : ''}`;
const ETOILE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.700 5.700 6.300.8-4.600 4.300 1.200 6.200L12 17l-5.600 3 1.200-6.200L3 9.500l6.300-.8z"/></svg>';
function carte(j) {
  const L = donnees.jeux[j], suite = L.slice(1), seul = filtre === j;
  return `<section class="carte"><div class="haut"><h2>${JEUX[j].nom}</h2><button type="button" class="pref" data-pref="${j}" aria-pressed="${prefere === j}">${ETOILE}${prefere === j ? 'Mon jeu' : 'Mettre en premier'}</button></div>
    ${tirage(j, L[0])}${enRetard(j, L[0]) ? '<p class="attente">Un tirage plus récent a eu lieu. Son résultat n’est pas encore arrivé ici : regardez sur fdj.fr ou demandez au comptoir.</p>' : ''}
    ${suite.length ? `<details${seul ? ' open' : ''}><summary>${suite.length > 1 ? `Les ${suite.length} tirages d’avant` : 'Le tirage d’avant'}</summary>${suite.map(t => `<div class="tirage">${tirage(j, t)}</div>`).join('')}</details>` : ''}</section>`;
}
function dessiner() {
  const la = ORDRE.filter(j => donnees && donnees.jeux[j] && donnees.jeux[j].length); if (prefere) la.sort((a, b) => (b === prefere) - (a === prefere));
  if (!la.length) { $('filtres').innerHTML = ''; $('liste').innerHTML = '<p class="vide">Les résultats ne sont pas disponibles pour le moment.<br>Demandez-les au comptoir, ou regardez sur fdj.fr.</p>'; return; }
  if (!la.includes(filtre)) filtre = '';
  $('filtres').innerHTML = [['', 'Tous'], ...la.map(j => [j, JEUX[j].nom])].map(([j, n]) => `<button type="button" data-jeu="${j}" aria-pressed="${filtre === j}">${n}</button>`).join('');
  $('liste').innerHTML = (filtre ? [filtre] : la).map(carte).join('');
  const f = (o, d) => new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', ...o }).format(d), mois = f({ month: 'long', year: 'numeric' }, Date.now());
  $('quand').textContent = `${mois[0].toUpperCase() + mois.slice(1)}, jeu par jeu. Mis à jour le ${f({ day: 'numeric', month: 'long' }, donnees.maj)} à ${f({ hour: '2-digit', minute: '2-digit' }, donnees.maj).replace(':', 'h')}.`;
}
const lireAdresse = () => { const h = location.hash.slice(1); filtre = h in JEUX ? h : ''; };
$('filtres').onclick = e => { const b = e.target.closest('button'); if (!b) return; filtre = b.dataset.jeu; history.replaceState(null, '', filtre ? '#' + filtre : location.pathname); dessiner(); $('filtres').querySelector('[aria-pressed=true]').focus({ preventScroll: true }); };
$('liste').onclick = e => { const b = e.target.closest('[data-pref]'); if (!b) return; const j = b.dataset.pref; prefere = prefere === j ? '' : j; garder('tirages-prefere', prefere); if (prefere && !abonne.length) cocher([prefere]); dessiner(); const n = $('liste').querySelector(`[data-pref="${j}"]`); if (n) n.focus({ preventScroll: true }); if (prefere && !filtre) scrollTo({ top: 0, behavior: 'smooth' }); };
addEventListener('hashchange', () => { lireAdresse(); dessiner(); });

/* Deux sources qui disent la même chose : le fichier du site, et le serveur, plus rapide. La plus récente gagne. */
const prendre = d => { if (d && d.jeux && Object.keys(d.jeux).length && (!donnees || d.maj > donnees.maj)) { donnees = d; dessiner(); } };
const lire = (u, o) => fetch(u, { ...o, signal: AbortSignal.timeout(12000) }).then(r => r.ok ? r.json() : null).then(prendre).catch(() => {});
let luLe = 0;
async function rafraichir() { if (Date.now() - luLe < 60000) return; luLe = Date.now(); await Promise.all([lire('tirages.json', { cache: 'no-cache' }), lire(SERVEUR + '/resultats')]); if (!donnees) { dessiner(); luLe = 0; } }
document.addEventListener('visibilitychange', () => { if (!document.hidden) rafraichir(); });

/* ---------- notifications ---------- */
const relireListe = k => { try { return (localStorage.getItem(k) || '').split(',').filter(j => j in JEUX); } catch (e) { return []; } };
let abonne = relireListe('tirages-alerte'), cle = '';
const dire = t => { $('etat').textContent = t; };
const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const possible = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const poster = d => fetch(SERVEUR + '/abonnement', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) }).then(async r => { if (!r.ok) throw new Error((await r.json()).erreur); });
const octets = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const cases = () => [...$('choix').querySelectorAll('[name=jeu]')], coches = () => cases().filter(c => c.checked).map(c => c.value);
const noms = L => L.length === ORDRE.length ? 'tous les jeux' : L.map(j => JEUX[j].nom).join(', ');
function boutons() {
  const L = coches(), tous = $('tous'); tous.checked = L.length === ORDRE.length; tous.indeterminate = L.length > 0 && !tous.checked;
  $('activer').textContent = abonne.length ? 'Enregistrer mon choix' : 'J’ai 18 ans ou plus : me prévenir';
  $('activer').disabled = !L.length; $('activer').hidden = abonne.length > 0 && L.join() === abonne.join(); $('arreter').hidden = !abonne.length;
}
function cocher(L) { cases().forEach(c => { c.checked = L.includes(c.value); }); if (cases().length) boutons(); }
async function alertes() {
  if (!possible) {
    if (!iphone) return; // téléphone ou navigateur sans notifications : on n'en parle pas
    $('formule').hidden = true; $('alerte').hidden = false;
    dire('Sur iPhone : touchez le bouton Partager de Safari, puis « Sur l’écran d’accueil ». Ouvrez ensuite la page avec cette nouvelle icône, et revenez ici cocher vos jeux.'); return;
  }
  try { cle = (await (await fetch(SERVEUR + '/cle')).json()).cle; } catch (e) { return; }
  const reg = await navigator.serviceWorker.getRegistration('./'), s = reg && await reg.pushManager.getSubscription();
  if (abonne.length && (!s || Notification.permission !== 'granted')) { abonne = []; garder('tirages-alerte', ''); }
  if (abonne.length) dire(`Vous serez prévenu pour : ${noms(abonne)}.`);
  $('choix').insertAdjacentHTML('beforeend', '<label class="tous"><input type="checkbox" id="tous">Tous les jeux</label>' + ORDRE.map(j => `<label><input type="checkbox" name="jeu" value="${j}">${JEUX[j].nom}</label>`).join(''));
  cocher(abonne.length ? abonne : prefere ? [prefere] : []); $('alerte').hidden = false;
}
$('choix').onchange = e => { if (e.target.id === 'tous') cocher(e.target.checked ? ORDRE : []); else boutons(); };
$('activer').onclick = async () => {
  const L = coches(), b = $('activer'); if (!L.length) return; b.disabled = true; dire('');
  try {
    /* La permission se demande tout de suite après le toucher, sinon l'iPhone la refuse. */
    if (await Notification.requestPermission() !== 'granted') { dire('Les notifications sont bloquées. Autorisez-les pour cette page dans les réglages du téléphone, puis réessayez.'); return; }
    await navigator.serviceWorker.register('sw.js', { scope: './' }); const reg = await navigator.serviceWorker.ready;
    const s = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: octets(cle) });
    await Reglages.ecrire({ serveur: SERVEUR, jeux: L, vus: T.reperes(donnees ? donnees.jeux : {}) });
    await poster({ adresse: s.endpoint, jeux: L });
    abonne = L; garder('tirages-alerte', L.join());
    dire(`C’est noté. Vous serez prévenu pour : ${noms(L)}.`);
  } catch (e) { dire('L’inscription n’a pas marché. Réessayez dans un instant.'); }
  finally { boutons(); }
};
$('arreter').onclick = async () => {
  const reg = await navigator.serviceWorker.getRegistration('./'), s = reg && await reg.pushManager.getSubscription();
  if (s) { poster({ adresse: s.endpoint, jeux: [] }).catch(() => {}); await s.unsubscribe().catch(() => {}); }
  abonne = []; garder('tirages-alerte', ''); dire('C’est arrêté. Vous ne serez plus prévenu.'); boutons();
};
lireAdresse(); rafraichir(); alertes();
