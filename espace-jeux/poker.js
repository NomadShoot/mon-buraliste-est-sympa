/* Horloge de poker « Monjbar Poker », version bar. Le calcul des blindes reprend l'appli d'origine. */
(function () {
const $ = i => document.getElementById(i), KEY = 'monjaux-poker-v2';
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => Math.round(n).toLocaleString('fr-FR'), plur = (n, s) => n + ' ' + s + (n > 1 ? 's' : '');
const B = window.Bar, uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const DEF = { nom: 'Monjbar Poker', joueurs: 10, tapis: 10000, heures: 3, duree: 20, jeton: 25, pauseTous: 4, pauseMin: 10, ante: 'none', anteDe: 4, recTapis: 10000, parTable: 9, lots: '', mise: 0, recPrix: 0, parts: '', pauses: true, jetons: null };
const PRE = [['Rapide', '2 h', { heures: 2, duree: 12, pauseTous: 5 }], ['Classique', '3 h', { heures: 3, duree: 20, pauseTous: 4 }], ['Long', '4 h 30', { heures: 4.5, duree: 30, pauseTous: 3 }]];
const MIN = { joueurs: 2, tapis: 100, heures: .5, duree: 1, jeton: 1, pauseTous: 1, pauseMin: 1, anteDe: 1, recTapis: 0, parTable: 2, mise: 0, recPrix: 0 }, MAX = { joueurs: 500, tapis: 1e7, heures: 24, duree: 240, pauseTous: 50, pauseMin: 240, anteDe: 99, recTapis: 1e7, parTable: 10, mise: 1e5, recPrix: 1e5, jeton: 1e4 };
let S, T = 'horloge', ac = null, wl = null, last = Date.now(), sauve = 0;

/* ---------- blindes ---------- */
function echelle(j) { const b = [1, 1.5, 2, 3, 4, 5, 6, 8], o = new Set(); for (let p = 0; p < 10; p++) for (const x of b) { const v = Math.round(x * 10 ** p); if (v >= 2 * j && (v / 2) % j === 0) o.add(v); } if (o.size < 40) for (let p = 0; p < 7; p++) for (const x of [1, 2, 3, 4, 5, 6, 8]) o.add(2 * j * x * 10 ** p); return [...o].sort((a, c) => a - c); }
const proche = (L, x) => L.reduce((b, v, i) => (Math.abs(Math.log(v / x)) < Math.abs(Math.log(L[b] / x)) ? i : b), 0);
function structure(c) {
  const L = echelle(c.jeton), total = Math.max(2, c.joueurs) * c.tapis, pz = c.pauses && c.pauseTous > 0, par = c.duree + (pz ? c.pauseMin / c.pauseTous : 0);
  const n = Math.max(4, Math.round(c.heures * 60 / par)), s0 = L[proche(L, c.tapis / 100)], r = (Math.max(s0 * 4, total / 15) / s0) ** (1 / (n - 1)), lv = []; let pj = -1;
  for (let i = 0; i < n + 6; i++) { let j = proche(L, s0 * r ** i); if (j <= pj) j = pj + 1; if (j >= L.length) break; pj = j; lv.push({ t: 'l', sb: L[j] / 2, bb: L[j], ante: 0, d: c.duree }); }
  const rond = x => { const o = []; for (let p = 0; p < 9; p++) for (const m of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 7.5, 8]) { const v = m * 10 ** p; if (v % c.jeton === 0 && v >= c.jeton) o.push(v); } return o.length > 9 ? o[proche(o, x)] : Math.max(1, Math.round(x / c.jeton)) * c.jeton; };
  lv.forEach((l, i) => { if (c.ante !== 'none' && i + 1 >= c.anteDe) l.ante = c.ante === 'bba' ? l.bb : rond(l.bb / 8); });
  const out = []; lv.forEach((l, i) => { out.push(l); if (pz && (i + 1) % c.pauseTous === 0 && i < lv.length - 1) out.push({ t: 'p', d: c.pauseMin }); });
  return out;
}
const neuf = c => { c = { ...DEF, ...c }; const n = structure(c); return { c, n, i: 0, reste: n[0].d * 6e4, tourne: false, vifs: c.joueurs, rec: 0, joue: 0, son: true, js: [], out: [], pret: false, id: uid(), lieu: B.dernier() }; };
/* Pauses mises ou retirées en gardant le niveau en cours et les blindes changées à la main. En cours de tournoi, seules les pauses à venir sont ajoutées. */
function poserPauses() {
  const l = ici(), reste = S.reste, N = S.n.filter(x => x.t === 'l'), k = Math.max(0, numero(S.i) - 1), enPause = l.t === 'p'; let n = 0; if (!N.length) return;
  const out = []; N.forEach((x, i) => { out.push(x); if (enPause && S.c.pauses && i === k) out.push(l); else if (S.c.pauses && i >= k && (i + 1) % S.c.pauseTous === 0 && i < N.length - 1) out.push({ t: 'p', d: S.c.pauseMin }); });
  S.n = out; if (enPause && S.c.pauses) { S.i = out.indexOf(l); return; }
  n = out.indexOf(N[Math.min(N.length - 1, enPause ? k + 1 : k)]); if (enPause) aller(n); else { S.i = n; S.reste = reste; }
}
const ici = () => S.n[S.i], numero = i => S.n.slice(0, i + 1).filter(l => l.t === 'l').length;
function virtuel() { const p = [...S.n].reverse().find(l => l.t === 'l') || { bb: 100, ante: 0 }; return { t: 'l', sb: p.bb, bb: p.bb * 2, ante: p.ante * 2, d: S.c.duree }; }
const apres = i => S.n.slice(i + 1).find(l => l.t === 'l') || virtuel();
function aller(i) { i = Math.max(0, i); while (i >= S.n.length) S.n.push(virtuel()); S.i = i; S.reste = ici().d * 6e4; }
function garder() { sauve = Date.now(); try { localStorage.setItem(KEY, JSON.stringify({ ...S, tourne: false })); } catch (e) {} }
const inscrits = () => (S.js.length ? S.js.length : S.c.joueurs), vifs = () => (S.js.length ? S.js.filter(j => !j.out).length : S.vifs);

/* ---------- son ---------- */
function audio() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch (e) {} }
function bip(f, d, w = 0, v = .3) { if (!S.son || !ac) return; try { const t = ac.currentTime + w, o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d + .05); } catch (e) {} }
function dire(t) { if (!S.son || !('speechSynthesis' in window)) return; try { const u = new SpeechSynthesisUtterance(t); u.lang = 'fr-FR'; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) {} }
function annonce() { const l = ici(); bip(784, .35); bip(1047, .35, .18); bip(1568, .7, .36); dire(l.t === 'p' ? 'Pause de ' + l.d + ' minutes' : 'Niveau ' + numero(S.i) + '. Blindes ' + l.sb + ', ' + l.bb + (l.ante ? '. Ante ' + l.ante : '')); }
async function eveil(on) { try { if (on && !wl && navigator.wakeLock) { wl = await navigator.wakeLock.request('screen'); wl.addEventListener('release', () => { wl = null; }); } else if (!on && wl) { await wl.release(); wl = null; } } catch (e) {} }

/* ---------- horloge ---------- */
function mmss(ms) { const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = String(s % 60).padStart(2, '0'); return h ? h + ':' + String(m).padStart(2, '0') + ':' + x : m + ':' + x; }
function pauseDans() { if (ici().t === 'p') return 'En pause'; let t = S.reste; for (let k = S.i + 1; k < S.n.length; k++) { if (S.n[k].t === 'p') return mmss(t); t += S.n[k].d * 6e4; } return 'Aucune'; }
const fini = () => vifs() <= 1 && inscrits() > 1;
function dHorloge() {
  const l = ici(), h = $('horloge'), t = mmss(S.reste);
  h.classList.toggle('pause', l.t === 'p'); h.classList.toggle('arret', !S.tourne); h.classList.toggle('fin', l.t === 'l' && S.reste <= 6e4);
  $('temps').textContent = t; $('temps').classList.toggle('long', t.length > 5); $('prog').style.width = Math.max(0, Math.min(100, 100 * (1 - S.reste / (l.d * 6e4)))) + '%';
  $('etat').textContent = fini() ? 'Terminé' : S.tourne ? 'En cours' : S.joue ? 'Arrêté' : 'Prêt'; $('bGo').textContent = S.tourne ? 'Arrêter' : S.joue ? 'Reprendre' : 'Lancer';
  $('iP').textContent = pauseDans(); const m = Math.floor(S.joue / 6e4); $('iE').textContent = Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0');
}
function parts(n) { const s = String(S.c.parts || '').split(/[^\d.]+/).map(Number).filter(x => x > 0); if (s.length) return s; return n <= 4 ? [100] : n <= 7 ? [65, 35] : n <= 12 ? [50, 30, 20] : n <= 20 ? [45, 27, 17, 11] : [38, 24, 16, 12, 10]; }
function lots() {
  const L = S.c.lots.split('\n').filter(x => x.trim()), tot = inscrits() * S.c.mise + S.rec * S.c.recPrix;
  if (L.length) return '<span class="k">Les lots</span><ol class="lots">' + L.slice(0, 8).map((x, i) => `<li><span>${i ? i + 1 + 'e' : '1er'}</span><span>${esc(x)}</span></li>`).join('') + '</ol>';
  if (tot) { const p = parts(inscrits()), s = p.reduce((a, b) => a + b, 0), m = p.map(x => Math.round(tot * x / s)); m[0] += tot - m.reduce((a, b) => a + b, 0); return `<span class="k">Cagnotte entre amis : ${fmt(tot)} €</span><ol class="lots">${m.map((x, i) => `<li><span>${i ? i + 1 + 'e' : '1er'}</span><span>${fmt(x)} €</span></li>`).join('')}</ol>`; }
  return '<span class="k">Tournoi gratuit, pour le plaisir</span>';
}
function dTout() {
  const c = S.c, l = ici(), p = l.t === 'p', q = p ? apres(S.i) : l, nx = S.n[S.i + 1] || virtuel();
  $('titre').textContent = c.nom; $('niv').textContent = p ? 'Pause' : 'Niveau ' + numero(S.i); $('blab').textContent = p ? 'Reprise à' : 'Blindes';
  $('blindes').textContent = fmt(q.sb) + ' / ' + fmt(q.bb); $('ante').textContent = q.ante ? 'Ante ' + fmt(q.ante) : '';
  $('suivant').innerHTML = 'Ensuite : <b>' + (nx.t === 'p' ? 'pause de ' + nx.d + ' min' : fmt(nx.sb) + ' / ' + fmt(nx.bb)) + '</b>';
  $('iJ').innerHTML = vifs() + ' <small>sur ' + inscrits() + '</small>'; $('bElim').disabled = vifs() <= 1;
  const jet = inscrits() * c.tapis + S.rec * c.recTapis, moy = jet / Math.max(1, vifs()); $('iT').textContent = fmt(moy); $('iTb').textContent = plur(Math.round(moy / q.bb), 'grosse') + (Math.round(moy / q.bb) > 1 ? ' blindes' : ' blinde');
  $('iR').textContent = S.rec; $('iLots').innerHTML = lots();
  $('bande').innerHTML = S.n.map((v, i) => `<button class="nv ${v.t === 'p' ? 'p' : ''} ${i === S.i ? 'ici' : i < S.i ? 'passe' : ''}" data-n="${i}"><span>${v.t === 'p' ? 'Pause' : 'Niveau ' + numero(i)}</span><b>${v.t === 'p' ? v.d + ' min' : fmt(v.sb) + ' / ' + fmt(v.bb)}</b></button>`).join('');
  const x = $('bande').children[Math.max(0, S.i - 1)]; if (x) $('bande').scrollLeft = x.offsetLeft - $('bande').offsetLeft;
  $('bSon').textContent = S.son ? 'Son activé' : 'Son coupé'; $('bSon').setAttribute('aria-pressed', S.son);
  dHorloge();
}
/* Tournoi fini avec des noms : le vainqueur entre au tableau du lieu. Si on remet un joueur en jeu, le résultat est retiré. */
function noter() {
  if (!S.js.length || !S.lieu) return; const g = fini() && S.js.find(j => !j.out);
  if (g && !S.fin) { S.fin = Date.now(); garder(); } else if (!g) S.fin = 0;
  B.noterPartie(S.id, S.lieu, g ? { nom: S.c.nom, t: S.fin, jeu: 'poker', a: [g.nom], b: S.js.filter(j => j !== g).map(j => j.nom), r: 'a', gain: true } : null);
}
const change = () => { dTout(); noter(); garder(); if (T === 'joueurs') dJoueurs(); };
function basculer() { audio(); if (fini() && !S.tourne) return; S.tourne = !S.tourne; last = Date.now(); if (S.tourne && !S.joue) annonce(); eveil(S.tourne); change(); }
function gagne() { if (!fini()) return; S.tourne = false; eveil(false); audio(); bip(784, .3); bip(1047, .8, .3); const g = S.js.find(j => !j.out); dire('Tournoi terminé. Bravo ' + (g ? 'à ' + g.nom : 'au vainqueur')); }
function elim(id) { if (vifs() <= 1) return; if (id) { const j = S.js.find(x => x.id === id); j.out = vifs(); } else S.vifs--; gagne(); change(); }

/* ---------- joueurs et tables ---------- */
function dJoueurs() {
  const el = $('t-joueurs'), L = S.js.slice().sort((a, b) => (a.out || 0) - (b.out || 0) || 0), t = {}; S.js.filter(j => j.table && !j.out).forEach(j => (t[j.table] = t[j.table] || []).push(j));
  const nt = Object.keys(t).length;
  el.innerHTML = `<h2>${S.js.length ? plur(S.js.length, 'joueur') + ', ' + vifs() + ' en jeu' : 'Les joueurs'}</h2>${S.js.length ? '' : `<p class="mut">Tapez les prénoms pour tirer les tables et garder le classement. Sans noms, l’horloge compte ${S.c.joueurs} joueurs.</p>`}
  <form class="ajout" id="fj"><input id="nj" data-joueur maxlength="40" autocomplete="off" placeholder="Prénom du joueur" aria-label="Prénom du joueur"><button class="b pri">Ajouter</button></form>
  <div class="rang"><label class="rang">Où joue-t-on ?<select id="plieu" style="width:auto;max-width:100%">${listeLieux(S.lieu, S.lieu)}</select></label>${S.lieu === 'bar' ? '' : '<button type="button" class="b" data-j="ici">Je suis au bar</button>'}<a href="./#/tableau">Voir le tableau</a></div>
  ${S.js.length ? `<ol class="js">${L.map(j => `<li class="${j.out ? 'out' : ''}"><b>${esc(j.nom)}<small>${j.out ? j.out + 'e place' : fini() ? 'Vainqueur' : j.table ? 'Table ' + j.table + ', siège ' + j.siege : 'En jeu'}</small></b>${j.out ? `<button class="b" data-j="retour" data-id="${j.id}">Remettre</button>` : S.joue || S.tourne ? `<button class="b" data-j="elim" data-id="${j.id}" ${vifs() <= 1 ? 'disabled' : ''}>Éliminé</button>` : `<button class="b" data-j="oter" data-id="${j.id}" aria-label="Retirer ${esc(j.nom)}">✕</button>`}</li>`).join('')}</ol>
  <div class="bloc"><h3>Les tables</h3><div class="rang"><button class="b pri" data-j="tables">${nt ? 'Refaire le tirage des tables' : 'Tirer les tables et les sièges'}</button><span class="mut">${S.c.parTable} joueurs par table au maximum</span></div>${nt ? `<div class="tables">${Object.keys(t).map(k => `<div><b>Table ${k}</b><ol>${t[k].sort((a, b) => a.siege - b.siege).map(j => `<li value="${j.siege}">${esc(j.nom)}</li>`).join('')}</ol></div>`).join('')}</div>` : ''}${nt > 1 && Math.ceil(vifs() / S.c.parTable) < nt ? '<p>Une table peut être fermée : refaites le tirage.</p>' : ''}</div>` : ''}`;
}
function tables() { const v = S.js.filter(j => !j.out), n = Math.ceil(v.length / S.c.parTable); for (let i = v.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [v[i], v[k]] = [v[k], v[i]]; } v.forEach((j, i) => { j.table = i % n + 1; j.siege = Math.floor(i / n) + 1; }); }

/* ---------- jetons ---------- */
const COUL = ['#8b8f96', '#c4282b', '#1d6b46', '#1f2430', '#6b3fa0', '#c07017', '#22558f'];
const PALETTE = [['Blanc', '#f4f1ea'], ['Gris', '#8b8f96'], ['Rouge', '#c4282b'], ['Rose', '#e58aa8'], ['Orange', '#c07017'], ['Jaune', '#eec33d'], ['Vert', '#1d6b46'], ['Bleu', '#22558f'], ['Bleu clair', '#6fb3dc'], ['Violet', '#6b3fa0'], ['Marron', '#6b4226'], ['Noir', '#1f2430']];
const nomCoul = h => (PALETTE.find(p => p[1] === h) || ['Autre couleur'])[0];
const clair = h => { const n = parseInt(h.slice(1), 16); return (n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11 > 150; };
const court = v => (v >= 1000 && v % 100 === 0 ? String(v / 1000).replace('.', ',') + 'k' : String(v));
const rond = (v, c) => `<span class="jt${clair(c) ? ' cl' : ''}${court(v).length > 3 ? ' lg' : ''}" style="background:${c}">${court(v)}</span>`;
/* Les jetons choisis à la main, sinon quatre jetons conseillés selon le tapis */
function mesJetons(c) {
  if (c.jetons) return c.jetons;
  const V = [1, 5, 25, 100, 500, 1000, 5000, 25000].filter(v => v >= c.jeton && v <= c.tapis / 2).slice(0, 4); if (!V.length) V.push(c.jeton);
  return V.map((v, i) => ({ v, c: COUL[i] }));
}
/* Combien de chaque : environ huit des petits, en tombant juste pour le jeton suivant, puis le reste en gros. */
function jetons(c) {
  const J = mesJetons(c), V = J.map(j => j.v), q = V.map(() => 0); let r = c.tapis, m = V.filter(v => v <= c.tapis / 2).length || 1;
  for (let i = 0; i < m - 1; i++) { let b = 0; for (let n = 1; n <= 60 && n * V[i] <= r; n++) if ((r - n * V[i]) % V[i + 1] === 0 && (!b || Math.abs(n - 8) <= Math.abs(b - 8))) b = n; if (!b) b = Math.min(8, Math.floor(r / V[i])); q[i] = b; r -= b * V[i]; }
  for (let i = m - 1; i >= 0; i--) { const k = Math.floor(r / V[i]); q[i] += k; r -= k * V[i]; }
  return { J, V, q, r };
}
function dJetons() {
  const c = S.c, x = jetons(c), n = inscrits();
  $('t-jetons').innerHTML = `<h2>Un tapis de ${fmt(c.tapis)} par joueur</h2><div class="bloc"><p>Donnez à chaque joueur :</p>${x.J.map((j, i) => `<div class="jl">${rond(j.v, j.c)}<span>${x.q[i] ? `<b>${plur(x.q[i], 'jeton')} de ${fmt(j.v)}</b><small class="mut">prévoir ${fmt(x.q[i] * n)} en tout pour ${n} joueurs</small>` : `<b>Jeton de ${fmt(j.v)}</b><small class="mut">à garder pour la suite du tournoi</small>`}</span></div>`).join('')}${x.r ? `<p class="mut">Il manque ${fmt(x.r)} pour tomber juste. Choisissez un tapis multiple de ${fmt(x.V[0])}.</p>` : ''}</div><div class="rang"><button class="b" data-j="regler">Changer les jetons</button></div><p class="mut">${c.jetons ? '' : 'Les couleurs sont données en exemple. '}Quand un petit jeton ne sert plus aux blindes, échangez-le pendant une pause.</p>`;
}
$('t-jetons').addEventListener('click', e => { if (e.target.closest('[data-j=regler]')) { onglet('reglages'); $('rj').scrollIntoView({ block: 'center' }); } });
/* Toute modification part des jetons affichés. Les blindes suivent le plus petit jeton. */
function changerJetons(f) { const c = S.c, L = mesJetons(c).map(j => ({ ...j })); f(L); L.sort((x, y) => x.v - y.v); c.jetons = L; dReglages.err = ''; petitJeton(L[0].v); }
function petitJeton(v) { v = Math.min(MAX.jeton, v); if (v !== S.c.jeton) { S.c.jeton = v; recalc(); } }
function bJetons() {
  const L = mesJetons(S.c), meme = new Set(L.map(j => j.c)).size < L.length;
  return `<div class="bloc" id="rj"><h3>Les jetons</h3><p class="mut">Touchez un jeton pour changer sa couleur. Écrivez sa valeur à côté.</p><ul class="jr">${L.map((j, i) => `<li><button type="button" data-jc="${i}" aria-label="Couleur du jeton de ${j.v} : ${nomCoul(j.c)}">${rond(j.v, j.c)}</button><input type="number" inputmode="numeric" min="1" max="1000000" data-jv="${i}" value="${j.v}" aria-label="Valeur du jeton ${nomCoul(j.c).toLowerCase()}"><button type="button" class="b" data-jx="${i}" ${L.length < 2 ? 'disabled' : ''} aria-label="Retirer le jeton de ${j.v}">✕</button></li>`).join('')}</ul><p class="errj" role="alert">${dReglages.err || (meme ? 'Deux jetons ont la même couleur.' : '')}</p><div class="rang">${L.length < 8 ? '<button type="button" class="b" data-r="jplus">Ajouter un jeton</button>' : ''}${S.c.jetons ? '<button type="button" class="b" data-r="jauto">Jetons conseillés</button>' : ''}</div><p class="mut">Les blindes sont calculées avec le plus petit jeton.</p></div>`;
}
function dlgCouleur(i) {
  const j = mesJetons(S.c)[i]; dlg.onclose = null;
  dlg.innerHTML = `<div class="p"><h2>Couleur du jeton de ${fmt(j.v)}</h2><div class="pal">${PALETTE.map(([n, h]) => `<button data-d="${h}" aria-pressed="${h === j.c}"><span class="jt${clair(h) ? ' cl' : ''}" style="background:${h}"></span>${n}</button>`).join('')}</div><label class="rang">Une autre couleur<input type="color" id="jcol" value="${j.c}"></label><button class="b" data-d="">Fermer</button></div>`;
  const poser = h => { changerJetons(L => { L[i].c = h; }); change(); dReglages(); };
  dlg.querySelector('#jcol').onchange = e => { dlg.close(); poser(e.target.value); };
  dlg.onclick = e => { const b = e.target.closest('[data-d]'); if (!b) return; dlg.close(); if (b.dataset.d) poser(b.dataset.d); }; dlg.showModal();
}

/* ---------- le lieu : retenu avec chaque tournoi, et reproposé au suivant ---------- */
const listeLieux = (choisi, garde) => B.possibles(garde).map(l => `<option value="${esc(l.id)}" ${l.id === choisi ? 'selected' : ''}>${esc(l.nom)}</option>`).join('') + '<option value="+">+ Ajouter un lieu</option>';
const lieuProche = () => (B.possibles().some(l => l.id === S.lieu) ? S.lieu : B.dernier());
function poserLieu(id) { S.lieu = id; B.choisir(id); change(); if (T === 'reglages') dReglages(); }
function dlgLieu() {
  dlg.onclose = null; dlg.innerHTML = '<form class="p"><h2>Où joue-t-on ?</h2><label>Type de lieu<select id="nt">' + Object.entries(B.TYPES).map(([k, t]) => `<option value="${k}" ${k === 'domicile' ? 'selected' : ''}>${t}</option>`).join('') + '</select></label><label>Nom, si vous voulez<input id="nl" maxlength="40" autocomplete="off" placeholder="Karim, le boulodrome…"></label><p class="mut">Les autres ne voient pas ce nom, sauf si vous choisissez de le montrer.</p><p class="errj" role="alert"></p><button class="b pri">Enregistrer</button><button type="button" class="b" data-d="">Revenir</button></form>';
  dlg.onclick = e => { if (e.target.closest('[data-d]')) dlg.close(); };
  dlg.firstChild.onsubmit = e => { e.preventDefault(); const v = $('nl').value.trim(), dire = t => { dlg.querySelector('.errj').textContent = t; }; if (/^mon ?jbar$/i.test(v)) return dire('Monjbar se choisit depuis le bar, avec votre position.'); const k = $('nt').value, id = B.ajouterLieu(B.nomLieu(k, v), null, k); dlg.close(); poserLieu(id); };
  dlg.showModal(); $('nl').focus();
}
function derniers() {
  const L = []; B.lieux().forEach(l => { const E = B.entrees(l.id); for (const k in E) { const d = k[0] === 'r' && E[k].data, p = d && (d.parties || [])[0]; if (!p || p.j !== 'poker') continue; const g = E['j|' + B.suivre(E, p.a[0])]; L.push({ t: p.t, nom: d.nom, lieu: l.id === 'np' ? 'lieu non précisé' : l.nom, g: g && g.data ? g.data.nom : '' }); } });
  return L.sort((x, y) => y.t - x.t).slice(0, 8);
}

/* ---------- réglages ---------- */
const num = (k, l, a) => `<label>${l}<input type="number" inputmode="decimal" data-c="${k}" min="${MIN[k]}" max="${MAX[k]}" value="${S.c[k]}">${a ? `<small class="mut">${a}</small>` : ''}</label>`;
function dReglages() {
  const c = S.c;
  $('t-reglages').innerHTML = `<h2>Réglages du tournoi</h2>${S.joue ? '<p class="mut">Le tournoi a commencé. Changer la durée ou le tapis recalcule les blindes.</p>' : ''}
  <div class="bloc"><div class="form"><label>Nom du tournoi<input data-c="nom" maxlength="60" value="${esc(c.nom)}"></label>${S.js.length ? '' : num('joueurs', 'Nombre de joueurs')}${num('tapis', 'Jetons au départ')}<label>Où joue-t-on ?<select data-lieu>${listeLieux(S.lieu, S.lieu)}</select></label></div><h3>Combien de temps ?</h3><div class="choix">${PRE.map(([n, t, p], i) => `<button class="ch" data-pre="${i}" aria-pressed="${c.heures === p.heures && c.duree === p.duree}"><b>${n}</b><span>${t}, blindes toutes les ${p.duree} min</span></button>`).join('')}</div><label class="oui"><input type="checkbox" data-pauses ${c.pauses ? 'checked' : ''}><span>Faire des pauses</span></label>${c.pauses ? `<div class="form">${num('pauseTous', 'Une pause tous les … niveaux')}${num('pauseMin', 'Durée des pauses (min)')}</div>` : ''}<label>Les lots, un par ligne<textarea data-c="lots" rows="3" maxlength="600" style="display:block;width:100%;margin-top:4px;border-radius:10px;border:1px solid var(--line);background:#2a0403;color:inherit;font:inherit;padding:10px 12px">${esc(c.lots)}</textarea></label></div>
  ${bJetons()}
  <details class="bloc" ${dReglages.o ? 'open' : ''} id="tr"><summary>Tous les réglages</summary><div class="form">${num('heures', 'Durée visée (heures)')}${num('duree', 'Durée d’un niveau (min)')}${c.jetons ? '' : `<label>Plus petit jeton<select data-c="jeton">${[...new Set([1, 5, 10, 25, 50, 100, c.jeton])].sort((x, y) => x - y).map(v => `<option ${v === c.jeton ? 'selected' : ''}>${v}</option>`).join('')}</select></label>`}<label>Ante<select data-c="ante">${[['none', 'Sans ante'], ['classic', 'Ante classique'], ['bba', 'Ante de grosse blinde']].map(([k, t]) => `<option value="${k}" ${k === c.ante ? 'selected' : ''}>${t}</option>`).join('')}</select></label>${num('anteDe', 'Ante à partir du niveau')}${num('recTapis', 'Jetons d’une recave')}${num('parTable', 'Joueurs par table')}</div>
  <h3>Chaque niveau, à la main</h3><div class="tw"><table><thead><tr><th>Niveau</th><th>Petite</th><th>Grosse</th><th>Ante</th><th>Minutes</th><th></th></tr></thead><tbody>${S.n.map((l, i) => `<tr><td>${l.t === 'p' ? 'Pause' : numero(i)}</td>${['sb', 'bb', 'ante', 'd'].map(k => (l.t === 'p' && k !== 'd' ? '<td></td>' : `<td><input type="number" min="0" data-l="${i}" data-k="${k}" value="${l[k]}" aria-label="${{ sb: 'Petite blinde', bb: 'Grosse blinde', ante: 'Ante', d: 'Minutes' }[k]}"></td>`)).join('')}<td><button class="b" data-sup="${i}" aria-label="Supprimer">✕</button></td></tr>`).join('')}</tbody></table></div><div class="rang"><button class="b" data-r="niv">Ajouter un niveau</button><button class="b" data-r="pause">Ajouter une pause</button><button class="b" data-r="calc">Recalculer les blindes</button></div>
  <h3>Partie privée entre amis</h3><p class="mut">Dans un bar ou un lieu public, un tournoi avec mise, recave payante ou consommation obligatoire est un jeu d’argent interdit. Laissez 0 : le tournoi doit rester gratuit.</p><div class="form">${num('mise', 'Mise par joueur (€)')}${num('recPrix', 'Prix d’une recave (€)')}<label>Répartition (%)<input data-c="parts" maxlength="60" value="${esc(c.parts)}" placeholder="Automatique, ou 50/30/20"></label></div></details>
  ${(D => (D.length ? `<div class="bloc"><h3>Les derniers tournois</h3><ul class="dern">${D.map(x => `<li><b>${esc(x.nom)}</b><small class="mut">${new Date(x.t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}, ${esc(x.lieu)}${x.g ? '. Gagné par ' + esc(x.g) : ''}</small></li>`).join('')}</ul></div>` : ''))(derniers())}
  ${window.Sauve && !Sauve.etat().non ? '<p class="mut">Vos tournois sont sauvegardés. <a href="./#/secours">Voir mon code de secours</a></p>' : ''}
  <div class="rang"><button class="b pri" data-r="horloge">Voir l’horloge</button><button class="b" data-r="neuf">Nouveau tournoi</button></div>`;
}
function regler(t) {
  const k = t.dataset.c, c = S.c; let v = t.value;
  if (!['nom', 'lots', 'parts', 'ante'].includes(k)) { v = parseFloat(v); if (!isFinite(v)) { t.value = c[k]; return; } v = Math.max(MIN[k], Math.min(MAX[k], v)); if (k !== 'heures') v = Math.round(v); }
  if (k === 'nom') v = v.trim() || DEF.nom;
  if (k === 'joueurs') S.vifs = S.joue ? Math.max(1, Math.min(v, S.vifs + v - c.joueurs)) : v;
  c[k] = v; if (k === 'pauseTous' || k === 'pauseMin') poserPauses(); else if (['heures', 'duree', 'jeton', 'ante', 'anteDe', 'tapis'].includes(k) || (k === 'joueurs' && !S.joue)) recalc();
  change();
}
/* On reste au même numéro de niveau, même si le nombre de pauses change */
function recalc() { const k = numero(S.i), p = ici().t === 'p'; S.n = structure({ ...S.c, joueurs: inscrits() }); let i = S.n.findIndex((l, x) => l.t === 'l' && numero(x) === k); if (i < 0) i = S.n.length - 1; if (p && S.n[i + 1] && S.n[i + 1].t === 'p') i++; S.i = i; S.reste = S.joue ? Math.min(S.reste, ici().d * 6e4) : ici().d * 6e4; }

/* ---------- aide ---------- */
const MAINS = [['Quinte flush royale', 'Du dix à l’as, même couleur', 'AH KH QH JH TH'], ['Quinte flush', 'Cinq cartes qui se suivent, même couleur', '9S 8S 7S 6S 5S'], ['Carré', 'Quatre cartes identiques', 'QS QH QD QC 4s'], ['Full', 'Un brelan et une paire', 'KS KH KD 8C 8S'], ['Couleur', 'Cinq cartes de la même couleur', 'AD JD 8D 6D 2D'], ['Quinte', 'Cinq cartes qui se suivent', '8S 7H 6D 5C 4S'], ['Brelan', 'Trois cartes identiques', 'JS JH JD 7c 2s'], ['Double paire', 'Deux paires', 'AS AH 9D 9C 5s'], ['Paire', 'Deux cartes identiques', 'TS TH 8d 6c 3s'], ['Carte haute', 'Rien de tout cela : la plus forte carte compte', 'AS jh 8d 6c 3s']];
const carte = x => { const s = x[1].toUpperCase(), v = { A: 'A', K: 'R', Q: 'D', J: 'V', T: '10' }[x[0].toUpperCase()] || x[0]; return `<span class="carte ${/[HD]/.test(s) ? 'r' : ''} ${x[1] !== s ? 'x' : ''}">${v}${{ S: '♠', H: '♥', D: '♦', C: '♣' }[s]}</span>`; };
$('t-aide').innerHTML = `<h2>Le poker en deux minutes</h2><div class="bloc"><p>Chaque joueur reçoit 2 cartes cachées. On pose 5 cartes au milieu : 3 d’abord (le flop), puis 1 (le turn), puis 1 (la river). La meilleure main de 5 cartes gagne.</p><p>À chaque étape, on peut se coucher, suivre la mise ou relancer. Si tout le monde se couche, le dernier joueur remporte le coup sans montrer ses cartes.</p><p><b>Les blindes</b> sont les mises obligatoires des deux joueurs à gauche du donneur. Elles montent à chaque niveau. L’horloge annonce le changement à voix haute. À deux joueurs, c’est le donneur qui pose la petite blinde.</p><p><b>Relancer</b>, c’est ajouter au moins autant que la dernière mise ou relance. <b>À tapis</b>, on montre ses cartes dès que les mises sont finies.</p><p><b>L’ante</b> est une petite mise en plus, posée par chacun ou par la grosse blinde pour toute la table. <b>La recave</b> permet à un joueur éliminé de reprendre des jetons au début du tournoi.</p></div><h2>Les mains, de la plus forte à la plus faible</h2><ol class="mains">${MAINS.map(([n, t, c]) => `<li><span class="cartes" aria-hidden="true">${c.split(' ').map(carte).join('')}</span><span><b>${n}</b><br><span class="mut">${t}</span></span></li>`).join('')}</ol><p class="mut">Règles vérifiées le 30 décembre 2026 dans les <a href="https://www.pokertda.com/view-poker-tda-rules/" target="_blank" rel="noopener">règles de tournoi TDA 2026</a> (en anglais).</p><p class="mut">Tournoi réservé aux majeurs. Jouer comporte des risques : endettement, dépendance… Appelez le 09 74 75 13 13 (appel non surtaxé).</p>`;

/* ---------- navigation ---------- */
function onglet(t) { T = t; document.querySelectorAll('[data-t]').forEach(b => b.setAttribute('aria-selected', b.dataset.t === t)); ['horloge', 'joueurs', 'jetons', 'reglages', 'aide'].forEach(k => { $('t-' + k).hidden = k !== t; }); if (t === 'joueurs') dJoueurs(); else if (t === 'jetons') dJetons(); else if (t === 'reglages') dReglages(); else if (t === 'horloge') dTout(); }
const dlg = $('dlg');
function accueil() {
  const ch = { j: S.c.joueurs, p: 1, l: lieuProche() };
  const des = () => { dlg.innerHTML = `<div class="p"><h2>Nouveau tournoi</h2><p><b>Combien de joueurs ?</b></p><div class="rang"><button class="b" data-d="j-">−</button><span class="v" style="min-width:2.2em;text-align:center">${ch.j}</span><button class="b" data-d="j+">+</button></div><p><b>Combien de temps ?</b></p><div class="choix">${PRE.map(([n, t], i) => `<button class="ch" data-d="p${i}" aria-pressed="${ch.p === i}"><b>${n}</b><span>${t} environ</span></button>`).join('')}</div><label><b>Où joue-t-on ?</b><select id="alieu">${B.possibles().map(l => `<option value="${esc(l.id)}" ${l.id === ch.l ? 'selected' : ''}>${esc(l.nom)}</option>`).join('')}</select></label><button class="b pri" data-d="ok" style="min-height:58px;font-size:20px">C’est parti</button><p class="mut">Les blindes sont calculées toutes seules. Tout se change ensuite dans Réglages.</p></div>`; };
  dlg.onclick = e => { const b = e.target.closest('[data-d]'); if (!b) return; const d = b.dataset.d; ch.l = $('alieu').value; if (d === 'ok') { const c = { ...S.c, ...PRE[ch.p][2], joueurs: ch.j }; const son = S.son; S = neuf(c); S.son = son; S.lieu = ch.l; B.choisir(ch.l); S.pret = true; dlg.close(); onglet('horloge'); garder(); return; } if (d === 'j-') ch.j = Math.max(2, ch.j - 1); else if (d === 'j+') ch.j = Math.min(500, ch.j + 1); else ch.p = +d[1]; des(); const f = dlg.querySelector(`[data-d="${d}"]`); if (f) f.focus(); };
  dlg.onclose = () => { if (!S.pret) { S.pret = true; garder(); } }; des(); dlg.showModal();
}
function demander(t, oui) { dlg.onclose = null; dlg.innerHTML = `<div class="p"><h2>${t}</h2><div class="rang"><button class="b pri" data-d="oui">Oui</button><button class="b" data-d="non">Non, revenir</button></div></div>`; dlg.onclick = e => { const b = e.target.closest('[data-d]'); if (!b) return; dlg.close(); if (b.dataset.d === 'oui') oui(); }; dlg.showModal(); }
document.querySelector('.ongl').onclick = e => { const b = e.target.closest('[data-t]'); if (b) { if (b.dataset.t !== 'aide') history.replaceState(null, '', location.pathname); onglet(b.dataset.t); } };
$('bGo').onclick = basculer;
$('bPrec').onclick = () => { audio(); aller(S.i - 1); annonce(); change(); }; $('bSuiv').onclick = () => { audio(); aller(S.i + 1); annonce(); change(); };
$('bPlus').onclick = () => { S.reste += 6e4; change(); }; $('bMoins').onclick = () => { S.reste = Math.max(1000, S.reste - 6e4); change(); };
$('bRp').onclick = () => { S.rec++; change(); }; $('bRm').onclick = () => { S.rec = Math.max(0, S.rec - 1); change(); };
$('bElim').onclick = () => {
  if (S.js.length) { dlg.onclose = null; dlg.innerHTML = `<div class="p"><h2>Qui est éliminé ?</h2><div class="rang">${S.js.filter(j => !j.out).map(j => `<button class="b" data-d="${j.id}">${esc(j.nom)}</button>`).join('')}</div><button class="b" data-d="">Personne, revenir</button></div>`; dlg.onclick = e => { const b = e.target.closest('[data-d]'); if (!b) return; dlg.close(); if (b.dataset.d) elim(b.dataset.d); }; dlg.showModal(); }
  else demander('Il reste ' + (S.vifs - 1) + (S.vifs > 2 ? ' joueurs ?' : ' joueur ?'), () => elim());
};
$('bSon').onclick = () => { S.son = !S.son; audio(); if (S.son) bip(1047, .2); change(); };
$('bPlein').onclick = () => { try { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}); } catch (e) {} };
$('bande').onclick = e => { const b = e.target.closest('[data-n]'); if (b && +b.dataset.n !== S.i) demander('Aller à ce niveau ?', () => { aller(+b.dataset.n); audio(); annonce(); change(); }); };
$('t-joueurs').addEventListener('submit', e => { e.preventDefault(); const v = $('nj').value.trim(); if (!v) return; if (S.js.length < 500 && !S.js.some(j => B.cleNom(j.nom) === B.cleNom(v))) { S.js.push({ id: uid(), nom: v }); S.js.forEach(j => { if (j.out) j.out++; }); if (!S.joue) recalc(); change(); } $('nj').value = ''; $('nj').focus(); });
$('t-joueurs').addEventListener('click', e => { const b = e.target.closest('[data-j]'); if (!b) return; const id = b.dataset.id, a = b.dataset.j, j = S.js.find(x => x.id === id);
  if (a === 'ici') { b.disabled = true; b.textContent = 'Recherche…'; B.situer().then(r => { if (r.lieu) { S.lieu = r.lieu.id; change(); } else { b.textContent = 'Vous n’êtes pas au bar'; } }, x => { b.textContent = x.message; }); return; }
  if (a === 'elim') return elim(id); if (a === 'tables') tables(); else if (a === 'oter') { S.js = S.js.filter(x => x !== j); if (!S.js.length) S.vifs = S.c.joueurs; if (!S.joue) recalc(); } else if (a === 'retour') { const p = j.out; delete j.out; S.js.forEach(x => { if (x.out && x.out < p) x.out++; }); } change(); });
$('t-joueurs').addEventListener('change', e => { if (e.target.id === 'plieu') { if (e.target.value === '+') { e.target.value = S.lieu; dlgLieu(); } else poserLieu(e.target.value); } });
$('t-joueurs').addEventListener('joueur', e => e.target.form.requestSubmit());
$('t-reglages').addEventListener('change', e => { const t = e.target; if ('lieu' in t.dataset) { if (t.value === '+') { t.value = S.lieu; dlgLieu(); } else poserLieu(t.value); return; }
  if ('pauses' in t.dataset) { S.c.pauses = t.checked; poserPauses(); change(); } else if (t.dataset.jv) { const i = +t.dataset.jv, v = Math.round(parseFloat(t.value)), L = mesJetons(S.c); if (!(v >= 1 && v <= 1e6)) dReglages.err = 'Écrivez une valeur entre 1 et 1 000 000.'; else if (L.some((j, k) => k !== i && j.v === v)) dReglages.err = 'Un autre jeton vaut déjà ' + fmt(v) + '.'; else { changerJetons(M => { M[i].v = v; }); change(); } } else if (t.dataset.c) regler(t); else if (t.dataset.l) { const v = Math.round(parseFloat(t.value)), k = t.dataset.k; if (isFinite(v) && v >= (k === 'ante' ? 0 : 1)) { const i = +t.dataset.l; S.n[i][k] = v; if (i === S.i && k === 'd') S.reste = S.joue ? Math.min(S.reste, v * 6e4) : v * 6e4; change(); } } dReglages.o = $('tr').open; setTimeout(() => { if (T !== 'reglages') return; const a = document.activeElement, s = a && a.dataset ? (a.dataset.c ? `[data-c="${a.dataset.c}"]` : 'pauses' in a.dataset ? '[data-pauses]' : a.dataset.jv ? `[data-jv="${a.dataset.jv}"]` : a.dataset.l ? `[data-l="${a.dataset.l}"][data-k="${a.dataset.k}"]` : null) : null; dReglages(); if (s) { const f = $('t-reglages').querySelector(s); if (f) f.focus({ preventScroll: true }); } }); });
$('t-reglages').addEventListener('click', e => { const p = e.target.closest('[data-pre]'), s = e.target.closest('[data-sup]'), r = e.target.closest('[data-r]'), jc = e.target.closest('[data-jc]'), jx = e.target.closest('[data-jx]'); if (jc) { dReglages.o = $('tr').open; return dlgCouleur(+jc.dataset.jc); } if (!p && !s && !r && !jx) return; dReglages.o = $('tr').open;
  if (jx) changerJetons(L => { L.splice(+jx.dataset.jx, 1); }); else if (p) { Object.assign(S.c, PRE[+p.dataset.pre][2]); recalc(); } else if (s) { if (S.n.length < 2) return; const i = +s.dataset.sup; S.n.splice(i, 1); if (!S.n.some(l => l.t === 'p')) S.c.pauses = false; if (i < S.i) S.i--; else if (i === S.i) aller(Math.min(S.i, S.n.length - 1)); }
  else if (r.dataset.r === 'horloge') return onglet('horloge'); else if (r.dataset.r === 'neuf') return S.joue ? demander('Effacer le tournoi en cours ?', () => { eveil(false); accueil(); }) : accueil(); else if (r.dataset.r === 'niv') S.n.push(virtuel()); else if (r.dataset.r === 'pause') { S.n.push({ t: 'p', d: S.c.pauseMin }); S.c.pauses = true; } else if (r.dataset.r === 'jplus') changerJetons(L => { const m = L[L.length - 1].v, v = [1, 5, 25, 100, 500, 1000, 5000, 25000, 100000, 500000].find(x => x > m) || Math.min(1e6, m * 2), c = PALETTE.find(q => !L.some(j => j.c === q[1])); if (!L.some(j => j.v === v)) L.push({ v, c: (c || PALETTE[0])[1] }); }); else if (r.dataset.r === 'jauto') { S.c.jetons = null; dReglages.err = ''; petitJeton(25); } else recalc();
  change(); dReglages(); });
document.addEventListener('keydown', e => { if (dlg.open || T !== 'horloge' || /INPUT|SELECT|TEXTAREA|BUTTON/.test(e.target.tagName)) return; if (e.code === 'Space') { e.preventDefault(); basculer(); } else if (e.key === 'ArrowRight') $('bSuiv').click(); else if (e.key === 'ArrowLeft') $('bPrec').click(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S.tourne) eveil(true); });
/* Sortir de la page arrête l'horloge et garde tout, à la seconde près. Si elle tourne, on prévient d'abord. */
window.addEventListener('pagehide', () => { if (S.tourne) { battre(); S.tourne = false; dTout(); } garder(); });
document.addEventListener('click', e => { const a = e.target.closest('a[href]'); if (!a || !S.tourne || a.target || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); demander('Quitter le poker ? L’horloge s’arrête, et vous la reprendrez au même endroit.', () => { location.href = a.href; }); });
function battre() {
  const n = Date.now(), dt = Math.min(n - last, 216e5); last = n; if (!S.tourne) return;
  const av = S.reste; S.reste -= dt; S.joue += dt;
  if (ici().t === 'l' && av > 6e4 && S.reste <= 6e4 && S.reste > 0) { bip(660, .22); bip(660, .22, .3); dire('Dernière minute'); }
  const a = Math.ceil(S.reste / 1000); if (a !== Math.ceil(av / 1000) && a > 0 && a <= 5) bip(1200, .07, 0, .1);
  let m = false; while (S.reste <= 0) { const o = -S.reste; aller(S.i + 1); S.reste -= o; m = true; }
  if (m) { annonce(); dTout(); } else dHorloge();
  if (n - sauve > 2000) garder();
}
let st = null; try { st = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
S = st && st.c && Array.isArray(st.n) && st.n.length ? { ...neuf({}), ...st, c: { ...DEF, ...st.c } } : neuf({}); if (!(S.c.pauseTous > 0)) { S.c.pauses = false; S.c.pauseTous = DEF.pauseTous; } if (!B.lieu(S.lieu)) S.lieu = B.dernier(); B.demarrer(); S.i = Math.min(Math.max(0, S.i | 0), S.n.length - 1);
dTout(); onglet(location.hash === '#aide' ? 'aide' : 'horloge'); setInterval(battre, 250);
if (!S.pret && location.hash !== '#aide') accueil();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
