/* Écrans de l'appli concours. Tout est enregistré sur l'appareil (localStorage) ; bar.js s'occupe des joueurs, des lieux et du réseau. */
(function () {
const M = window.Moteur, J = window.Jeux, esc = window.Marque.esc, B = window.Bar;
const $ = s => document.querySelector(s), vue = $('#vue'), dlg = $('#dlg');
const plur = (n, s, p) => n + ' ' + (n > 1 ? p || s + 's' : s);
const min2 = n => String(n).padStart(2, '0');

const IC = window.Dessins;
const ico = j => `<svg viewBox="0 0 52 52" aria-hidden="true">${IC[j]}</svg>`;
/* Petits dessins au trait pour les boutons */
const TR = {
  ecran: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>', inviter: '<circle cx="9" cy="8" r="3.500"/><path d="M3 20c0-3.500 2.700-6 6-6s6 2.500 6 6M18 8v6M15 11h6"/>',
  plus: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.500"/>', lieu: '<path d="M12 21s7-6.200 7-11.500A7 7 0 0 0 5 9.500C5 14.800 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>',
  carte: '<path d="m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14"/>', retour: '<path d="m14 6-6 6 6 6"/>', suite: '<path d="m9 6 6 6-6 6"/>',
  tableau: '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H4c0 3 1.500 4.500 4 5M16 6h4c0 3-1.500 4.500-4 5M12 13v4M8 20h8"/>'
};
const trait = k => `<svg class="tr" viewBox="0 0 24 24" aria-hidden="true">${TR[k]}</svg>`;
/* Le haut de chaque page : titre, phrase courte et boutons avec leur dessin */
const entete = (titre, o = {}) => `<header class="tetiere">${o.retour ? `<a class="retour" href="${o.retour[0]}">${trait('retour')}${o.retour[1]}</a>` : ''}<div class="th"><div>${o.sur ? `<p class="sur">${o.sur}</p>` : ''}<h1>${titre}</h1>${o.sous ? `<p ${o.idSous ? `id="${o.idSous}"` : ''} class="sous">${o.sous}</p>` : ''}</div>${o.outils && o.outils.length ? `<div class="outils non-imp">${o.outils.map(([k, t, a]) => (a[0] === '#' ? `<a class="outil" href="${a}">${trait(k)}<span>${t}</span></a>` : `<button class="outil" data-a="${a}">${trait(k)}<span>${t}</span></button>`)).join('')}</div>` : ''}</div>${o.bas || ''}</header>`;
const vide = (dessin, titre, texte, boutons) => `<section class="carte vide">${dessin}<h2>${titre}</h2><p class="soft">${texte}</p>${boutons ? `<div class="pile">${boutons}</div>` : ''}</section>`;
const TEINTES = ['#8a1c1c', '#1d6b46', '#a85d0c', '#2d5f8a', '#6b3f8a', '#8a3f5f', '#4d6b1d'];
const rond = nom => { let h = 0; for (const x of nom) h = (h * 31 + x.codePointAt(0)) % 9973; return `<span class="rond" style="--c:${TEINTES[h % TEINTES.length]}" aria-hidden="true">${esc([...nom.trim()].slice(0, 1).join('').toUpperCase())}</span>`; };
/* Une médaille aux trois premiers, sauf quand trop de monde est à égalité */
const rang = (n, L) => `<span class="rg ${L && L.filter(l => l.rang === n).length > 2 ? '' : 'r' + n}">${n}</span>`;
const couleur = e => J.JEUX[e.jeu].couleur;

/* ---------- enregistrement ---------- */
const PRE = 'monjaux-concours:';
/* L'adresse à partager, même quand l'appli est ouverte depuis une ancienne icône (/concours/) */
const CHEMIN = location.pathname.replace(/\/concours\/.*$/, '/espace-jeux/');
let vus = {}, annul = [], refus = false;
function lireTout() { const L = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(PRE)) try { L.push(JSON.parse(localStorage.getItem(k))); } catch (e) {} } } catch (e) {} return L.sort((a, b) => b.cree - a.cree); }
function lire(id) { try { const s = localStorage.getItem(PRE + id); if (s) return JSON.parse(s); } catch (e) {} return vus[id] || null; }
function garder(c) { vus[c.id] = c; try { localStorage.setItem(PRE + c.id, JSON.stringify(c)); } catch (e) { if (!refus) { refus = true; toast('Enregistrement impossible sur cet appareil. Gardez cette page ouverte.'); } } B.noterConcours(c); B.modifie(c.id); }
/* Toute modification passe par ici : on garde l'état précédent pour pouvoir annuler. */
function changer(c, f, msg) {
  const avant = JSON.stringify(c);
  try { f(c); } catch (e) { const d = JSON.parse(avant); Object.keys(c).forEach(k => delete c[k]); Object.assign(c, d); throw e; }
  annul.push(avant); if (annul.length > 30) annul.shift();
  garder(c); if (msg) toast(msg, true);
}
let tt = 0;
function toast(t, avecAnnuler) {
  const b = $('#toast'); b.innerHTML = `<span>${esc(t)}</span>${avecAnnuler ? '<button data-a="annuler">Annuler</button>' : ''}`; b.classList.add('on');
  clearTimeout(tt); tt = setTimeout(() => b.classList.remove('on'), avecAnnuler ? 6000 : 4500);
}
/* Répond false, true, ou 'plus' si la case proposée est cochée.
   Une autre fenêtre vient souvent d'être fermée : son événement « close » arrive après l'ouverture de celle-ci, il faut l'ignorer. */
async function confirmer(titre, texte, oui, danger, option) {
  return new Promise(res => {
    dlg.innerHTML = `<form method="dialog" class="dlg"><h2>${esc(titre)}</h2><p>${esc(texte)}</p>${option ? `<label class="oui"><input type="checkbox" id="cplus"><span>${esc(option)}</span></label>` : ''}<div class="rang"><button class="b ${danger ? 'danger' : 'pri'}" value="oui">${esc(oui)}</button><button class="b" value="">Non, revenir</button></div></form>`;
    dlg.onclose = () => { if (dlg.open) return; dlg.onclose = null; const x = $('#cplus'); res(dlg.returnValue === 'oui' && (x && x.checked ? 'plus' : true)); }; dlg.returnValue = ''; dlg.showModal();
  });
}

/* ---------- petits morceaux ---------- */
const nomDe = (c, i) => { const p = c.participants.find(x => x.id === i); return p ? p.nom : '?'; };
const noms = (c, q) => (q === null ? 'À venir' : !q.length ? 'Exempt' : q.map(i => nomDe(c, i)).join(' & '));
const gens = c => (M.estTournante(c) || c.taille === 1 ? 'joueur' : 'équipe');
const genre = c => (gens(c) === 'joueur' ? { un: 'un joueur', ins: 'inscrits' } : { un: 'une équipe', ins: 'inscrites' });
const hm = m => (m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + (m % 60 ? min2(m % 60) : '')).trim();
const dateFr = d => { const x = new Date(d + 'T12:00'); return isNaN(x) ? '' : x.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }); };
const pas = (attr, v, min, max, lab) => `<div class="pas"><button type="button" data-pas="-1" aria-label="Moins">−</button><input type="number" inputmode="numeric" ${attr} min="${min}" max="${max}" value="${esc(v)}" aria-label="${esc(lab)}"><button type="button" data-pas="1" aria-label="Plus">+</button></div>`;
function champ(def, val, attr, e, fige) {
  const j = J.JEUX[e.jeu], l = def.l.replace('{lieux}', j.lieux).replace('{points}', j.points), dis = fige ? 'disabled' : '';
  if (def.t === 'b') return `<label class="oui"><input type="checkbox" ${attr} ${val ? 'checked' : ''} ${dis}><span>${esc(l)}${def.aide ? `<small>${esc(def.aide)}</small>` : ''}</span></label>`;
  const c = def.t === 'c' ? `<select ${attr} ${dis}>${def.c.map(([v, t]) => `<option value="${esc(v)}" ${String(v) === String(val) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>` : fige ? `<b>${esc(val)}</b>` : pas(attr, val, def.min, def.max, l);
  return `<label><span class="lab">${esc(l)}</span>${c}${def.aide ? `<small>${esc(def.aide)}</small>` : ''}</label>`;
}
const ctx = c => ({ tournante: M.estTournante(c) });
function champsEpreuve(c, e, i, groupe) {
  return J.CHAMPS.filter(f => (!groupe || f.g === groupe) && (!f.si || f.si(e.p, ctx(c), e))).map(f => champ(f, e.p[f.k], `data-ch="p.${f.k}" data-i="${i}"`, e, e.lance && f.v)).join('');
}
const champsOptions = (e, i) => J.OPTIONS.filter(f => f.k in e.o && (!f.si || f.si(e.o))).map(f => champ(f, e.o[f.k], `data-ch="o.${f.k}" data-i="${i}"`, e)).join('');
/* Applique la valeur d'un champ de réglage à une épreuve */
function poserChamp(e, el) {
  const [g, k] = el.dataset.ch.split('.');
  if (g === 'e') { e[k] = el.type === 'number' ? Math.max(0, Number(el.value) || 0) : el.value; return true; }
  const def = (g === 'p' ? J.CHAMPS : J.OPTIONS).find(f => f.k === k); let v;
  if (def.t === 'b') v = el.checked; else if (def.t === 'c') v = def.num ? Number(el.value) : el.value;
  else { v = Math.round(Number(el.value)); if (el.value === '' || !Number.isFinite(v)) return false; v = Math.max(def.min, Math.min(def.max, v)); }
  e[g][k] = v; return true;
}
const estime = (c, e, n) => { const r = M.estimer(c, e, n); return e.p.format === 'place' || n < 2 ? '' : `${plur(r.matchs, 'match', 'matchs')}, ${r.parEquipe} par ${gens(c)}, environ ${hm(r.min)}`; };

/* ---------- accueil ---------- */
function vAccueil() {
  const L = lireTout().map(c => { const f = c.epreuves.every(e => M.etape(c, e) === 'fini'); return { c, e: f ? 'Terminé' : c.epreuves.some(e => e.lance) ? 'En cours' : 'Inscriptions' }; });
  const liste = L => `<ul class="liste">${L.map(({ c, e }) => `<li><a class="conc" href="#/c/${esc(c.id)}">${ico(c.epreuves[0] ? c.epreuves[0].jeu : 'autre')}<span><b>${esc(c.nom)}</b><small>${plur(M.actifs(c).length, gens(c))}</small></span><span class="puce ${e === 'En cours' ? 'vert' : ''}">${e}</span></a></li>`).join('')}</ul>`;
  /* Un concours commencé reste en haut, pour le reprendre d'un geste */
  const vifs = L.filter(x => x.e === 'En cours'), reste = L.filter(x => x.e !== 'En cours');
  vue.innerHTML = `<header class="tetiere accueil"><img src="../logo.webp" alt="" width="240" height="228"><div><h1>Espace jeux</h1><p class="sous">Choisissez un jeu, l’appli compte les points. À Monjbar, on gagne des Pélicoins.</p></div></header>
  ${vifs.length ? `<section class="pile"><h2>À reprendre</h2>${liste(vifs)}</section>` : ''}
  <section><a class="conc grand" href="belote.html">${ico('belote')}<span><b>Jouer à la belote</b><small>Contre l’ordinateur, entre amis ou au hasard.</small></span>${trait('suite')}</a></section>
  <section><a class="conc grand" href="tarot.html">${ico('tarot')}<span><b>Jouer au tarot</b><small>À 3, 4 ou 5 : contre l’ordinateur ou entre amis.</small></span>${trait('suite')}</a></section>
  <section class="pile"><h2>On joue à quoi ?</h2><div class="jeux duo">
    ${[['petanque', 'doublette', 'Pétanque', 'Mène par mène'], ['belote', 'classique', 'Belote', 'Donne par donne'], ['belote', 'coinche', 'Coinche', 'Avec les contrats'], ['flechettes', '501', '501', 'Le compte à rebours'], ['flechettes', '301', '301', 'Pour débuter'], ['tarot', '', 'Tarot', 'À 3, 4 ou 5 joueurs'], ['flechettes', '501', '501', 'Le compte à rebours'], ['flechettes', '301', '301', 'Pour débuter'], ['flechettes', 'cricket', 'Cricket', 'Du 15 au 20 et le centre']].map(([j, v, n, t]) => `<a class="jeu" style="--jeu:${J.JEUX[j].couleur}" href="#/marque/${j}${j === 'petanque' || !v ? '' : '/' + v}">${ico(j)}<b>${n}</b><span>${t}</span></a>`).join('')}
    <a class="jeu" style="--jeu:#7a0104" href="poker.html">${ico('poker')}<b>Poker</b><span>Horloge, blindes et tables</span></a></div></section>
  <section><a class="conc grand" href="#/tableau">${ico('autre')}<span><b>Le tableau de Monjbar</b><small>Les Pélicoins gagnés au bar.</small></span>${trait('suite')}</a></section>
  <section class="pile" id="concours"><div class="rang entre"><h2>Concours</h2><a class="b" href="#/nouveau">Faire un concours</a></div>
  ${reste.length ? liste(reste) : ''}
  <form class="carte pile" data-f="suivre"><h3>Suivre un concours</h3><p class="soft">Tapez le code donné par le master.</p><div class="ajout"><input type="text" class="code" id="code" maxlength="300" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABC234" aria-label="Code du concours"><button class="b pri">Suivre</button></div></form></section>
  ${blocSauve()}
  <section class="rang"><button class="b lien" data-a="importer">Ouvrir un fichier de concours</button><input type="file" id="fic" accept=".json,application/json" hidden></section>
  <p class="soft petit">Un prénom ou un surnom suffit. Les autres ne voient vos parties que si vous les invitez, et les pseudos sont masqués dans le tableau de Monjbar. <a href="../mentions-legales.html">Mentions légales</a> · <a href="../confidentialite.html">Confidentialité</a></p>`;
}

/* ---------- sauvegarde et code de secours ---------- */
const S = window.Sauve;
function blocSauve() {
  if (!S.possible()) return ''; const s = S.etat(), rendre = '<button class="b" data-a="retrouver">Retrouver mes parties</button>';
  if (s.non) return `<section class="carte pile" id="sauve"><h2>Sauvegarde arrêtée</h2><p class="soft">Toutes vos parties sont seulement sur ce téléphone.</p><div class="rang"><button class="b" data-a="sauve-oui">Reprendre la sauvegarde</button>${rendre}</div></section>`;
  if (!s.code) return `<section class="carte pile" id="sauve"><h2>Vos parties restent sur ce téléphone</h2><p class="soft">Rien n’est envoyé en ligne. Seules les parties jouées à Monjbar sont sauvegardées, pour les retrouver sur un autre téléphone.</p><div class="rang">${rendre}</div></section>`;
  return `<section class="carte pile" id="sauve"><h2>${s.vu ? 'Vos parties de Monjbar sont sauvegardées' : 'Notez votre code de secours'}</h2><p class="soft">${s.vu ? direSauve(s) : 'Il sert à retrouver vos parties de Monjbar si vous changez de téléphone.'} Les parties jouées ailleurs restent sur ce téléphone.</p><div class="rang"><button class="b ${s.vu ? '' : 'pri'}" data-a="secours">Voir mon code</button>${rendre}</div></section>`;
}
const direSauve = s => (s.err ? (s.le ? 'Dernière sauvegarde ' + quand(s.le) + '. ' : '') + 'La suite partira dès que possible.' : s.le ? 'Dernière sauvegarde ' + quand(s.le) + '.' : 'La sauvegarde est en route.');
const quand = t => (new Date(t).toDateString() === new Date().toDateString() ? 'à ' : 'le ' + new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }) + ' à ') + new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
function dlgSecours() {
  const s = S.etat(); if (!s.code) { toast('Le code arrive après la première partie à Monjbar.'); return; }
  dlg.innerHTML = `<div class="dlg"><h2>Votre code de secours</h2><input type="text" class="secours" readonly value="${esc(s.code)}" aria-label="Code de secours"><p>Sur un autre téléphone, touchez « Retrouver mes parties » et tapez ce code. Les deux téléphones restent ensuite à jour ensemble.</p><p><b>Notez-le et gardez-le pour vous.</b> Avec ce code, on voit et on change vos parties de Monjbar. Si vous perdez le code et le téléphone, personne ne pourra les récupérer.</p><p class="soft petit">${direSauve(s)} Tout est chiffré sur votre téléphone : le serveur ne peut pas lire les noms. Les parties jouées ailleurs n’y sont pas.${(B.lieu('bar') || {}).role === 'master' ? ' La gestion de Monjbar n’en fait pas partie : il faut toujours le lien et le mot de passe.' : ''}</p><p class="err" id="serr"></p><button class="b pri xl" data-a="copie-lien">Copier le code</button><button class="b danger" data-a="sauve-non">Arrêter et effacer la sauvegarde</button><button class="b lien" data-a="fermer">Fermer</button></div>`;
  if (!dlg.open) dlg.showModal(); S.vu();
}
function dlgRetrouver() { dlg.innerHTML = '<form class="dlg" data-f="retrouver"><h2>Retrouver mes parties</h2><p>Tapez le code de secours de votre autre téléphone. Il rend les parties jouées à Monjbar. Les parties déjà ici sont gardées.</p><input type="text" class="secours" id="cs" maxlength="40" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" placeholder="ABCD-EFGH-JKLM-NPQR" aria-label="Code de secours"><p class="err" role="alert" id="serr"></p><button class="b pri xl">Retrouver</button><button type="button" class="b lien" data-a="fermer">Fermer</button></form>'; dlg.showModal(); $('#cs').focus(); }

/* ---------- création ---------- */
let D = null;
const neuf = () => { const c = M.nouveauConcours(''); c.nom = ''; c.lieu = B.dernier(); return { n: 1, c, tirage: false, seuls: [], simul: false, touche: {}, err: '', nb: 0, prop: '' }; };
const seule = c => c.taille === 1;
function conseil(i) { const e = D.c.epreuves[i]; Object.assign(e.p, M.conseiller(D.c, e, Math.max(2, M.actifs(D.c).length))); }
/* Après un changement de jeu : une taille d'équipe qui existe partout. S'il n'y en a pas, chacun joue pour soi avec des partenaires qui changent. */
function tailleAuto() {
  const c = D.c, P = J.taillesCommunes(c.epreuves), d = c.epreuves.filter(e => auto(e).format !== 'place'), voulue = Math.max(1, ...d.map(e => e.taille));
  if (!c.epreuves.length) return;
  if (!P.length) { poserTaille(voulue); if (!M.estTournante(c)) A.mode('tournante'); D.force = true; return; }
  const k = P.includes(voulue) ? voulue : P[0];
  if (D.force) { c.taille = k; A.mode('equipes'); D.force = false; }
  poserTaille(k); d.forEach(e => { if (e.taille > k) e.taille = k; }); if (k === 1) chacunSeul();
}
function chacunSeul() { const c = D.c; if (D.tirage) c.participants = D.seuls; D.tirage = false; c.mode = 'equipes'; }
/* Arrivée par le bouton + : le jeu touché est déjà choisi. Les noms d'un brouillon en cours sont gardés. */
function depart(jeu, variante) {
  if (!D || !(D.seuls.length || D.c.participants.length)) D = neuf();
  D.n = 1; D.err = ''; history.replaceState(null, '', '#/nouveau'); avant = location.hash;
  if (!J.JEUX[jeu]) { D.c.epreuves = []; return; }
  D.c.epreuves = []; const e = ajouterEpreuve(D.c, jeu);
  if (Object.hasOwn(J.JEUX[jeu].variantes, variante)) { if (e.variante !== variante) D.c.epreuves[0] = M.nouvelleEpreuve(jeu, variante); D.n = 2; }
  tailleAuto();
}
/* On ne propose que les tailles d'équipe qui existent dans les jeux choisis */
function quiJoue(c) {
  const P = J.taillesCommunes(c.epreuves), duel = c.epreuves.filter(e => auto(e).format !== 'place');
  if (P.length > 1) return `<div class="seg egal" role="group" aria-label="Joueurs par équipe">${P.map(n => `<button data-a="taille" data-x="${n}" aria-pressed="${c.taille === n}">${duel.length ? n + ' contre ' + n : n > 1 ? 'Équipes de ' + n : 'Seul'}</button>`).join('')}</div>`;
  if (!P.length) return `<p class="soft">Chacun s’inscrit seul. L’appli forme les équipes à chaque partie : ${duel.map(e => `${esc(M.nomEpreuve(e))} à ${e.taille} contre ${e.taille}`).join(', ')}.</p>`;
  return `<p class="soft">${!duel.length ? 'Chacun joue pour soi.' : P[0] === 1 ? 'On joue à 1 contre 1.' : `On joue à ${P[0]} contre ${P[0]}, donc à ${2 * P[0]} par ${J.JEUX[duel[0].jeu].lieu.toLowerCase()}.`}</p>`;
}
function vNouveau() {
  if (!D) D = neuf();
  const c = D.c, tete = entete('Nouveau concours', { retour: ['#/', 'Accueil'], bas: `<ol class="etapes">${['Les jeux', 'Les inscrits', 'La formule'].map((t, i) => `<li class="${D.n === i + 1 ? 'on' : D.n > i + 1 ? 'fait' : ''}" ${D.n === i + 1 ? 'aria-current="step"' : ''}><i>${D.n > i + 1 ? '✓' : i + 1}</i>${t}</li>`).join('')}</ol>` });
  const pied = (t, ok) => `<div class="pile pied"><p class="err" role="alert">${esc(D.err)}</p><div class="rang">${D.n > 1 ? '<button class="b" data-a="prec">Retour</button>' : ''}${ok || `<button class="b pri xl" data-a="suiv">${t}</button>`}</div></div>`;
  if (D.n === 1) {
    vue.innerHTML = tete + `<section class="pile"><h2>À quoi joue-t-on ?</h2><p class="soft">Un seul jeu, ou plusieurs pour un concours jumelé avec un classement général.</p><div class="jeux duo">${Object.keys(J.JEUX).map(k => `<button class="jeu" style="--jeu:${J.JEUX[k].couleur}" data-a="jeu" data-x="${k}" aria-pressed="${c.epreuves.some(e => e.jeu === k)}">${ico(k)}<b>${J.JEUX[k].nom}</b><span>${{ petanque: 'Doublette, triplette, provençal…', belote: 'Classique, coinche, à annonces…', flechettes: '301, 501, cricket, killer…', tarot: 'Chacun pour soi, par tables de 4', autre: 'Baby-foot, billard, quiz…' }[k]}</span></button>`).join('')}</div></section>
    ${c.epreuves.length > 1 ? `<p class="carte"><b>Concours jumelé.</b> Les mêmes ${M.estTournante(c) ? 'joueurs font' : 'équipes font'} les ${c.epreuves.length} épreuves, et l’appli additionne tout.${D.force ? ' Ces jeux ne se jouent pas avec le même nombre de partenaires : chacun joue donc pour soi, et l’appli forme les équipes à chaque partie.' : ''}</p>` : ''}
    ${c.epreuves.map((e, i) => `<section class="pile" ${i ? '' : 'id="variantes"'} style="--jeu:${couleur(e)}"><div class="rang"><h2>${esc(J.JEUX[e.jeu].nom)}, quelle variante ?</h2>${c.epreuves.length > 1 ? `<button class="b lien pousse" data-a="oter" data-x="${i}">Retirer</button>` : ''}</div><div class="choix">${J.variantes(e.jeu).map(([k, v]) => `<button class="ch" data-a="variante" data-i="${i}" data-x="${k}" aria-pressed="${e.variante === k}"><b>${esc(v.nom)}</b><span>${esc(v.aide)}</span></button>`).join('')}</div>${c.epreuves.findLastIndex(x => x.jeu === e.jeu) === i ? `<div><button class="b lien" data-a="doubler" data-x="${e.jeu}">Ajouter une autre épreuve : ${esc(J.JEUX[e.jeu].nom.toLowerCase())}</button></div>` : ''}</section>`).join('')}` + pied('Continuer');
  } else if (D.n === 2) {
    const L = D.tirage ? D.seuls : c.participants, solo = D.tirage || M.estTournante(c) || seule(c), qui = solo ? 'joueur' : 'équipe', nb = combien(), props = propositions(nb), manque = Math.floor((solo ? nb : nb / c.taille) - L.length);
    const modes = seule(c) || D.force ? '' : `<div class="choix">${[['equipes', 'Les équipes sont déjà faites', `Vous tapez les ${c.taille} noms de chaque équipe.`], ['tirage', 'Tirer les équipes au sort', 'Vous tapez les joueurs, l’appli forme les équipes.'], ['tournante', 'Changer d’équipe à chaque partie', 'La mêlée : chacun joue pour soi, avec des partenaires différents.']].map(([k, t, a]) => `<button class="ch" data-a="mode" data-x="${k}" aria-pressed="${(D.tirage ? 'tirage' : c.mode) === k}"><b>${t}</b><span>${a}</span></button>`).join('')}</div>`;
    const ref = c.epreuves.find(e => e.p.format !== 'place'), choisie = propChoisie(props), trop = !seule(c) && !D.force && nb % c.taille, plus = c.taille - nb % c.taille;
    vue.innerHTML = tete + `<section class="pile"><h2>Qui joue ?</h2>${quiJoue(c)}</section>
    ${ref ? `<section class="pile"><h2>Vous êtes combien ?</h2><div class="rang">${pas('id="nb"', nb || '', 0, 400, 'Nombre de joueurs')}<span>${nb > 1 ? 'joueurs' : 'joueur'}</span></div>
      ${props.length ? `<p class="soft">L’appli organise le concours pour ${nb} joueurs. Choisissez la formule, tout reste modifiable ensuite.</p><div class="choix">${props.map((p, i) => `<button class="ch" data-a="prop" data-x="${p.cle}" aria-pressed="${p === choisie}"><b>${p.titre}</b><span>${texteProp(c, ref, p)}</span>${i ? '' : '<span class="puce">Conseillé</span>'}</button>`).join('')}</div>` : nb ? `<p class="soft">Il faut au moins ${2 * c.taille} joueurs.</p>` : ''}
      ${trop && nb > c.taille ? `<p class="soft">Avec ${plur(plus, 'joueur')} de plus, vous pourriez faire ${(nb + plus) / c.taille} équipes fixes.</p>` : ''}</section>` : ''}
    <section class="pile"><h2>${plur(L.length, qui)}${manque > 0 ? ` sur ${L.length + manque}` : ''}</h2>${modes}
      ${formAjout(solo ? 1 : c.taille, 'ajout')}
      ${listeNoms(L, true)}
      ${manque > 0 ? `<div class="rang"><button class="b" data-a="numeros" data-x="${L.length + manque}">Compléter avec ${plur(manque, 'nom')} provisoire${manque > 1 ? 's' : ''}</button></div>` : ''}
      ${D.tirage ? `<div class="rang"><button class="b" data-a="tirer" ${D.seuls.length < c.taille * 2 ? 'disabled' : ''}>${c.participants.length ? 'Refaire le tirage' : 'Tirer les équipes au sort'}</button></div>${c.participants.length ? `<div class="carte"><b>${plur(c.participants.length, 'équipe')}</b><ol>${c.participants.map(p => `<li>${esc(p.nom)}</li>`).join('')}</ol></div>` : ''}` : ''}
      <details><summary>Coller une liste</summary><div class="pile"><label><span class="lab">${solo ? 'Un nom par ligne' : 'Une équipe par ligne, comme Paul et Léa'}</span><textarea id="coller" rows="4"></textarea></label><div class="rang"><button class="b" data-a="coller">Ajouter la liste</button></div></div></details>
    </section>` + pied('Continuer');
  } else {
    const n = M.actifs(c).length;
    vue.innerHTML = tete + `<section class="carte pile"><div class="champs"><label><span class="lab">Nom du concours</span><input type="text" maxlength="80" data-c="nom" value="${esc(c.nom)}"></label><label><span class="lab">Date</span><input type="date" data-c="date" value="${esc(c.date)}"></label></div>${champLieu(c)}</section>
    ${c.epreuves.map((e, i) => { const con = M.conseiller(c, e, n).format; return `<section class="pile carte" style="--jeu:${couleur(e)}"><div class="rang"><h2>${esc(M.nomEpreuve(e))}</h2><span class="puce jeu-c">${esc(M.nomVariante(e))}</span></div><div class="choix">${formats(c, e).map(k => `<button class="ch" data-a="format" data-i="${i}" data-x="${k}" aria-pressed="${e.p.format === k}"><b>${J.FORMATS[k].nom}</b><span>${J.FORMATS[k].aide}</span>${k === con ? '<span class="puce">Conseillé</span>' : ''}</button>`).join('')}</div><div class="champs">${champsEpreuve(c, e, i, 's')}</div>${estime(c, e, n) ? `<p><b>Au programme :</b> ${estime(c, e, n)}.</p>` : ''}${reglages(c, e, i)}</section>`; }).join('')}
    ${c.epreuves.length > 1 ? `<section class="pile carte"><h2>Le jumelage</h2><div class="choix">${[['', 'Une épreuve après l’autre', 'On finit la première, puis on lance la suivante.'], ['1', 'Toutes en même temps', 'L’appli répartit les équipes entre les jeux, sans jamais appeler la même deux fois.']].map(([k, t, a]) => `<button class="ch" data-a="simul" data-x="${k}" aria-pressed="${!!k === D.simul}"><b>${t}</b><span>${a}</span></button>`).join('')}</div>${generalChamps(c)}</section>` : ''}` + pied('', `<button class="b pri xl" data-a="creer" data-x="1">Lancer le tirage</button><button class="b lien" data-a="creer">Enregistrer, lancer plus tard</button>`);
  }
}
/* Nombre de joueurs : celui qu'on a indiqué, ou les noms déjà tapés */
const inscritsJ = () => { const c = D.c; return D.tirage ? D.seuls.length : M.estTournante(c) || seule(c) ? c.participants.length : c.participants.reduce((t, p) => t + (p.membres && p.membres.length ? p.membres.length : c.taille), 0); };
const combien = () => Math.max(D.nb, inscritsJ());
const refProp = () => D.c.epreuves.find(e => e.p.format !== 'place' && J.JEUX[e.jeu].variantes[e.variante].format !== 'place');
const propositions = nb => { const e = refProp(); return e ? M.proposer(D.c, e, nb).filter(p => !D.force || p.mode === 'tournante') : []; };
const propChoisie = L => { const m = L.filter(p => p.mode === D.c.mode); return m.find(p => p.cle === D.prop) || m[0]; };
function texteProp(c, e, p) {
  const j = J.JEUX[e.jeu], l = p.lieux > 1 ? j.lieux : j.lieu.toLowerCase();
  return `${p.equipes && c.taille > 1 ? p.equipes + ' équipes, ' : ''}${p.lieux} ${l}, ${p.parEquipe} partie${+p.parEquipe === 1 || /1$/.test(p.parEquipe) ? '' : 's'} par ${p.equipes && c.taille > 1 ? 'équipe' : 'joueur'}, environ ${hm(p.min)}.${p.repos ? ` ${p.repos} ${p.equipes && c.taille > 1 ? 'équipe' : p.repos > 1 ? 'joueurs' : 'joueur'} au repos à chaque tour, jamais ${p.repos > 1 ? 'les mêmes' : 'le même'}.`.replace('équipe au repos à chaque tour, jamais le même', 'équipe au repos à chaque tour, jamais la même') : ''}`;
}
/* Ajout d'un joueur, ou d'une équipe avec le nom de chacun */
const formAjout = (k, f) => (k === 1 ? `<form class="ajout" data-f="${f}"><input type="text" id="aj" data-joueur maxlength="40" autocomplete="off" enterkeyhint="done" placeholder="Prénom ou surnom" aria-label="Nom du joueur"><button class="b pri">Ajouter</button></form>`
  : `<form class="carte pile" data-f="${f}"><div class="champs">${Array.from({ length: k }, (_, i) => `<label><span class="lab">Joueur ${i + 1}</span><input type="text" ${i ? '' : 'id="aj"'} data-eq="${i}" data-joueur maxlength="40" autocomplete="off" enterkeyhint="${i === k - 1 ? 'done' : 'next'}" placeholder="Prénom ou surnom"></label>`).join('')}<label><span class="lab">Nom d’équipe</span><input type="text" id="eqn" maxlength="60" autocomplete="off" placeholder="Facultatif"></label></div><div class="rang"><button class="b pri">Ajouter l’équipe</button></div></form>`);
/* Lit le formulaire d'ajout : renvoie un inscrit, ou explique ce qui manque */
function lireAjout() {
  const L = [...vue.querySelectorAll('[data-eq]')]; if (!L.length) { const v = B.propre($('#aj').value); return v ? { nom: v } : null; }
  const n = L.map(i => B.propre(i.value)).filter(Boolean), eq = $('#eqn').value.trim();
  if (!n.length) { if (eq) return { nom: eq, membres: [] }; return null; }
  if (new Set(n.map(B.cleNom)).size < n.length) throw new Error('Deux fois le même nom dans l’équipe. Ajoutez une initiale ou un surnom.');
  if (n.length < L.length) throw new Error(`Il manque ${plur(L.length - n.length, 'joueur')} dans cette équipe.`);
  return { nom: eq || n.join(' & '), membres: n };
}
const dejaPris = (T, c, x) => { const S = new Set(T.flatMap(p => B.membresDe(c, p).map(B.cleNom))); return (x.membres && x.membres.length ? x.membres : [x.nom]).find(n => S.has(B.cleNom(n))) || (T.some(p => B.plat(p.nom) === B.plat(x.nom)) ? x.nom : null); };
/* Un concours se joue à Monjbar, et peut compter au tableau, ou ailleurs : dans ce cas il reste sur le téléphone. */
function champLieu(c) {
  return `<section class="pile">${c.lieu === 'bar' ? `<label class="oui"><input type="checkbox" data-suivi ${c.suivi === false ? '' : 'checked'}><span>Compter dans le tableau de Monjbar</span></label>` : '<div class="rang"><button type="button" class="b" data-a="ici">Je suis à Monjbar</button></div><p class="soft petit">À Monjbar, les résultats rapportent des Pélicoins. Ailleurs, le concours reste sur ce téléphone.</p>'}</section>`;
}
const formats = (c, e) => (J.JEUX[e.jeu].variantes[e.variante].format === 'place' ? ['place'] : M.estTournante(c) && e.taille > 1 ? ['rondes', 'place'] : ['rondes', 'poules', 'elimination', 'championnat', 'place']);
const ouverts = new Set();
function reglages(c, e, i) {
  const a = champsEpreuve(c, e, i, 'a'), o = champsOptions(e, i);
  return `<details data-o="${e.id}" ${ouverts.has(e.id) ? 'open' : ''}><summary>Tous les réglages</summary><div class="pile"><div class="champs"><label><span class="lab">Nom de l’épreuve</span><input type="text" maxlength="60" data-ch="e.nom" data-i="${i}" value="${esc(e.nom)}" placeholder="${esc(M.nomEpreuve({ ...e, nom: '' }))}"></label>${M.estTournante(c) && !e.lance && e.p.format !== 'place' && J.tailles(e).length > 1 ? `<label><span class="lab">Joueurs par équipe</span>${pas(`data-ch="e.taille" data-i="${i}"`, e.taille, Math.min(...J.tailles(e)), Math.max(...J.tailles(e)), 'Joueurs par équipe')}</label>` : ''}${a}</div>${o ? `<h3>Règles du jeu</h3><div class="champs">${o}</div>` : ''}</div></details>`;
}
function generalChamps(c) {
  return `<div class="champs"><label><span class="lab">Comment compter le général ?</span><select data-g="bareme">${[['place', 'Selon la place dans chaque épreuve'], ['victoires', 'Selon le nombre de victoires'], ['perso', 'Avec mon barème']].map(([k, t]) => `<option value="${k}" ${c.general.bareme === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>${c.general.bareme === 'perso' ? `<label><span class="lab">Points du 1er, 2e, 3e…</span><input type="text" data-g="perso" maxlength="200" value="${esc(c.general.perso)}"></label>` : ''}${c.epreuves.map((e, i) => `<label><span class="lab">Coefficient ${esc(M.nomEpreuve(e))}</span>${pas(`data-ch="e.coef" data-i="${i}"`, e.coef, 0, 100, 'Coefficient')}</label>`).join('')}</div>${c.general.bareme === 'place' ? `<p class="soft petit">Avec ${plur(c.participants.length, gens(c))} : la première marque ${c.participants.length} points, la dernière 1 point.</p>` : ''}`;
}
function listeNoms(L, edit) {
  return `<ol class="noms">${L.map((p, i) => `<li class="${p.out ? 'out' : ''}"><span class="n">${i + 1}</span><input type="text" maxlength="80" autocomplete="off" data-nom="${esc(p.id)}" value="${esc(p.nom)}" aria-label="Nom ${i + 1}"><button class="ic ${p.tete ? 'on' : ''}" data-a="tete" data-x="${esc(p.id)}" aria-pressed="${!!p.tete}" title="Tête de série : séparée des autres au tirage" aria-label="Tête de série">${p.tete ? '★' : '☆'}</button>${p.out ? `<button class="ic" data-a="revient" data-x="${esc(p.id)}" title="Réintégrer" aria-label="Réintégrer">↩</button>` : `<button class="ic" data-a="retirer" data-x="${esc(p.id)}" title="Retirer" aria-label="Retirer">✕</button>`}</li>`).join('')}</ol>`;
}
const nouvPart = (n, m) => ({ id: M.uid(), nom: n.trim().slice(0, 80), ...(m ? { membres: m } : {}) });
function ajouterNoms(L) {
  const t = D.tirage ? D.seuls : D.c.participants, cx = D.tirage ? { mode: 'equipes', taille: 1 } : D.c, k = [];
  L.map(x => (typeof x === 'string' ? { nom: x.trim() } : x)).filter(x => x.nom).forEach(x => {
    if (typeof x.membres === 'undefined' && !D.tirage && !M.estTournante(D.c) && !seule(D.c)) { const m = B.couper(x.nom); if (m.length === D.c.taille) x.membres = m; }
    const d = dejaPris(t, cx, x); if (d) k.push(d); else if (t.length < 400) t.push(nouvPart(x.nom, x.membres));
  });
  D.err = k.length ? 'Déjà dans la liste : ' + k.slice(0, 5).join(', ') + '. Pour une autre personne, ajoutez une initiale ou un surnom.' : '';
}
function tirerEquipes() {
  const t = D.c.taille, s = M.melanger(D.seuls), n = Math.floor(s.length / t), eq = Array.from({ length: n }, () => []);
  s.forEach((p, i) => eq[i % n].push(p.nom));
  D.c.participants = eq.map(q => nouvPart(q.join(' & '), q));
}

/* ---------- concours ---------- */
let onglet = 'matchs', epi = 0, ro = null, suivi = null;
const courant = () => { const h = location.hash.split('/'); return ro || (h[1] === 'c' ? lire(h[2]) : null); };
function vConcours(c) {
  if (epi !== 'g') { if (!c.epreuves[epi]) epi = 0; } else if (c.epreuves.length < 2) epi = 0;
  const e = epi === 'g' ? null : c.epreuves[epi];
  const L = e ? [['matchs', e.p.format === 'place' ? 'Résultats' : 'Matchs'], ...(e.p.format === 'place' ? [] : [['classement', 'Classement']]), ['inscrits', gens(c) === 'joueur' ? 'Joueurs' : 'Équipes'], ...(ro ? [] : [['reglages', 'Réglages']])] : [];
  if (e && !L.some(x => x[0] === onglet)) onglet = 'matchs';
  vue.innerHTML = `<div class="pile" style="--jeu:${e ? couleur(e) : '#7a0104'}">
    ${entete(esc(c.nom), { retour: ['#/', 'Accueil'], sous: `${esc(dateFr(c.date))}<br>${plur(M.actifs(c).length, gens(c))}${ro ? (c.ou ? '<br>' + esc(c.ou) : '') : c.lieu === 'bar' ? ', Monjbar' : ''}`, outils: suivi ? [['ecran', 'Grand écran', '#/s/' + suivi.code + '/tv']] : ro ? [['plus', 'Garder sur cet appareil', 'copier-ro']] : [['ecran', 'Grand écran', '#/tv/' + esc(c.id)], ['inviter', B.direct(c.id) ? 'Code ' + esc(B.direct(c.id).code || '…') : 'Inviter', 'partager'], ['plus', 'Plus', 'plus']] })}
    ${suivi ? `<p class="carte direct"><span id="dirt">${direTemps()}</span> Seul le master inscrit les scores.</p>` : ro ? '<p class="carte">Résultats envoyés par l’organisateur, à l’heure de l’envoi. Demandez-lui un nouveau lien pour voir la suite.</p>' : ''}
    ${c.epreuves.length > 1 ? `<div class="ongl ep" role="tablist" aria-label="Épreuves">${c.epreuves.map((x, i) => `<button role="tab" style="--jeu:${couleur(x)}" data-a="ep" data-x="${i}" aria-selected="${epi === i}">${esc(M.nomEpreuve(x))}</button>`).join('')}<button role="tab" data-a="ep" data-x="g" aria-selected="${epi === 'g'}">Général</button></div>` : ''}
    ${e ? `${suite(c, e)}<div class="ongl" role="tablist">${L.map(([k, t]) => `<button role="tab" data-a="onglet" data-x="${k}" aria-selected="${onglet === k}">${t}</button>`).join('')}</div>${{ matchs: tMatchs, classement: tClassement, inscrits: tInscrits, reglages: tReglages }[onglet](c, e)}` : tGeneral(c)}
  </div>`;
}
function suite(c, e) {
  const s = M.etape(c, e), n = M.actifs(c).length, r = M.reste(e), dispo = e.matchs.filter(m => m.lieu).length, j = J.JEUX[e.jeu];
  const bloc = (t, d, b, x, cls) => `<section class="suite ${cls || ''}"><div><b>${t}</b><span>${d}</span></div>${b && !ro ? `<button class="b" data-a="${x || 'avancer'}">${b}</button>` : ''}</section>`;
  if (s === 'attente') return bloc(n < 2 ? 'Ajoutez les inscrits' : 'Prêt à démarrer', esc(J.FORMATS[e.p.format].nom) + (estime(c, e, n) ? ' : ' + estime(c, e, n) : '') + '.', n < 2 ? '' : e.p.format === 'place' ? 'Démarrer' : 'Lancer le tirage');
  if (s === 'scores') return bloc(`Il reste ${plur(r, 'score')} à noter`, dispo ? `${ro ? '' : 'Touchez un match terminé pour noter son score. '}${plur(dispo, 'match', 'matchs')} en cours.` : `Les ${gens(c)}s jouent une autre épreuve, leurs matchs arrivent ensuite.`) + chrono(e);
  if (s === 'ronde') return bloc(`Partie ${M.rondeActuelle(e)} sur ${e.p.rondes} terminée`, 'Tous les scores sont notés.', `Tirer la partie ${M.rondeActuelle(e) + 1}`);
  if (s === 'finale') return bloc(e.p.format === 'poules' ? 'Les poules sont terminées' : 'Place aux finales', 'Les qualifiés sont connus.', 'Lancer les finales');
  if (s === 'places') return bloc('Notez les résultats', 'Indiquez la place ou le score de chacun ci-dessous.');
  const L = M.classementFinal(c, e), g = L.filter(l => l.rang === 1).map(l => esc(nomDe(c, l.id))).join(' et ');
  const suiv = c.epreuves.findIndex(x => !x.lance);
  return bloc(`Bravo ${g} !`, suiv >= 0 ? `Épreuve terminée. Prochaine : ${esc(M.nomEpreuve(c.epreuves[suiv]).toLowerCase())}.` : c.epreuves.length > 1 ? 'Épreuve terminée, le classement général est à jour.' : 'Le concours est terminé.', suiv >= 0 ? 'Épreuve suivante' : c.epreuves.length > 1 ? 'Voir le général' : 'Voir le classement', suiv >= 0 ? 'ep-suiv' : c.epreuves.length > 1 ? 'ep-gen' : 'voir-cl', 'fin') + podium(c, L);
}
function podium(c, L) {
  const p = [2, 1, 3].map(r => [r, L.filter(l => l.rang === r).map(l => esc(nomDe(c, l.id)))]);
  return L.length < 3 ? '' : `<div class="podium">${p.map(([r, q]) => `<div class="p${r}"><b>${r}</b>${q.length > 3 ? plur(q.length, 'ex æquo', 'ex æquo') : q.join('<br>') || '–'}</div>`).join('')}</div>`;
}
const chronoTxt = e => { const x = e.chrono; const ms = !x ? e.p.chrono * 60000 : x.fin ? x.fin - Date.now() : x.reste; const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + min2(s % 60); };
const chrono = e => (e.p.chrono && !ro ? `<div class="carte rang non-imp"><b>Chrono de la partie</b><span class="gros-chrono" data-chr style="font:400 32px var(--tit)">${chronoTxt(e)}</span><button class="b" data-a="chrono">${e.chrono && e.chrono.fin ? 'Pause' : 'Démarrer'}</button><button class="b" data-a="chrono0">Remettre à ${e.p.chrono} min</button></div>` : '');
function carteMatch(c, e, m, titre) {
  const j = J.JEUX[e.jeu], g = M.gagnant(m), ex = m.ex, pret = m.a && m.b;
  if (ex) { const q = m.a.length ? m.a : m.b; return q.length ? `<div class="m"><div class="ou"><span>${titre || 'Exempt'}</span></div><div class="c">${esc(noms(c, q))}</div><div class="soft petit">${m.ph === 'R' ? `Ne joue pas cette fois, victoire ${e.p.exA} à ${e.p.exB}` : 'Passe directement au tour suivant'}</div></div>` : ''; }
  const cote = (q, s) => `<div class="c ${q === null ? 'v' : m.ok && g ? (g === q ? 'g' : 'p') : ''}"><span>${esc(noms(c, q))}</span><i>${m.ok ? s : ''}</i></div>`;
  const ou = m.ok ? 'Terminé' : m.lieu ? `<em>${j.lieu} ${m.lieu}</em>` : pret ? 'En attente' : 'À venir';
  const corps = `<div class="ou"><span>${titre || ''}</span><span>${ou}</span></div>${cote(m.a, m.sa)}${cote(m.b, m.sb)}`;
  return pret && !ro ? `<button class="m ${m.lieu ? 'jeu-m' : ''}" data-a="score" data-x="${esc(m.id)}">${corps}${m.ok ? '' : '<span class="dire">Noter le score</span>'}</button>` : `<div class="m">${corps}</div>`;
}
function tMatchs(c, e) {
  if (!e.lance) return `<section class="pile"><p>Le tirage se fait quand vous êtes prêts. Avant, vérifiez les inscrits et les réglages.</p></section>`;
  if (e.p.format === 'place') return tPlaces(c, e);
  const out = [], bloc = (t, h) => out.push(`<section class="pile"><h2>${t}</h2>${h}</section>`);
  const grille = (ms, f) => `<div class="matchs">${ms.slice().sort((x, y) => (x.ex - y.ex) || (x.ok - y.ok) || ((x.lieu || 999) - (y.lieu || 999))).map(m => carteMatch(c, e, m, f && f(m))).join('')}</div>`;
  const arbre = ph => { const T = M.nbTours(e, ph), col = []; for (let t = 1; t <= T; t++) { const ms = e.matchs.filter(m => m.ph === ph && m.tour === t), p = ms.filter(m => !m.petite), q = ms.find(m => m.petite); col.push(`<div class="col"><h3>${M.nomTour(e, p[0])}</h3><div class="pil">${p.map(m => carteMatch(c, e, m)).join('')}</div>${q ? `<h3 style="margin-top:14px">3e place</h3>${carteMatch(c, e, q)}` : ''}</div>`); } return `<div class="arbre" tabindex="0" aria-label="Tableau">${col.join('')}</div>`; };
  if (M.aTableau(e)) { bloc(e.matchs.some(m => m.ph === 'B') ? 'Tableau principal' : 'Tableau final', arbre('A')); if (e.matchs.some(m => m.ph === 'B')) bloc('Consolante', arbre('B')); }
  for (let t = M.rondeActuelle(e); t > 0; t--) { const ms = e.matchs.filter(m => m.ph === 'R' && m.tour === t); bloc(`Partie ${t}`, grille(ms)); }
  if (e.matchs.some(m => m.ph === 'P')) M.poules(e).forEach((p, i, L) => bloc(L.length > 1 ? 'Poule ' + String.fromCharCode(65 + p.g) : 'Tous les matchs', (L.length > 1 ? tableClassement(c, e, p.lignes, e.p.typePoule === 'barrage' ? 2 : e.p.qualifies) : '') + grille(p.matchs, m => m.nom || (L.length > 1 ? '' : 'Tour ' + m.tour))));
  if (!ro) out.push('<div class="rang non-imp"><button class="b lien" data-a="reculer">Revenir d’une étape</button></div>');
  return out.join('');
}
function tPlaces(c, e) {
  return `<section class="pile">${ro ? '' : `<div class="seg"><button data-a="sens" data-x="" aria-pressed="${!e.sensPoints}">Je note les places</button><button data-a="sens" data-x="1" aria-pressed="${!!e.sensPoints}">Je note les scores</button></div><p class="soft">${e.sensPoints ? 'Le plus grand score gagne.' : '1 pour le premier, 2 pour le deuxième, et ainsi de suite.'}</p><ol class="noms">${M.actifs(c).map(p => `<li><span style="flex:1;font-weight:600">${esc(p.nom)}</span><input type="number" inputmode="numeric" style="width:90px;flex:none;border:2px solid var(--line);border-radius:8px;text-align:center;background:#fff" data-place="${esc(p.id)}" value="${e.places[p.id] === undefined ? '' : esc(e.places[p.id])}" aria-label="${e.sensPoints ? 'Score' : 'Place'} de ${esc(p.nom)}"></li>`).join('')}</ol>`}<div id="plc">${tableRangs(c, M.classementFinal(c, e), e.sensPoints ? 'Score' : '', l => l.place)}</div>${ro ? '' : '<div class="rang"><button class="b lien" data-a="reculer">Tout effacer et recommencer</button></div>'}</section>`;
}
const tableRangs = (c, L, t, f) => (L.length ? `<div class="tab"><table><thead><tr><th>Place</th><th>Nom</th>${t ? `<th>${t}</th>` : ''}</tr></thead><tbody>${L.map(l => `<tr><td>${rang(l.rang, L)}</td><td>${esc(nomDe(c, l.id))}</td>${t ? `<td class="fort">${f(l)}</td>` : ''}</tr>`).join('')}</tbody></table></div>` : '');
function tableClassement(c, e, L, q) {
  const pts = e.p.classement === 'points', nul = e.p.nul;
  return `<div class="tab"><table><thead><tr><th>Place</th><th>${gens(c) === 'joueur' ? 'Joueur' : 'Équipe'}</th>${pts ? '<th>Points</th>' : ''}<th>Gagnés</th>${nul ? '<th class="opt">Nuls</th>' : ''}<th class="opt">Joués</th>${pts ? '' : '<th class="opt">Pour</th>'}<th class="opt">Contre</th><th>Écart</th></tr></thead><tbody>${L.map(l => `<tr class="${q && l.rang <= q ? 'q' : ''}"><td>${rang(l.rang, L)}</td><td>${esc(nomDe(c, l.id))}</td>${pts ? `<td class="fort">${l.pour}</td>` : ''}<td class="${pts ? '' : 'fort'}">${l.v}</td>${nul ? `<td class="opt">${l.n}</td>` : ''}<td class="opt">${l.j}</td>${pts ? '' : `<td class="opt">${l.pour}</td>`}<td class="opt">${l.contre}</td><td>${l.diff > 0 ? '+' : ''}${l.diff}</td></tr>`).join('')}</tbody></table></div>`;
}
function tClassement(c, e) {
  if (!e.lance) return '<p>Le classement apparaîtra après le premier score.</p>';
  if (M.aTableau(e)) return `<section class="pile"><h2>${M.etape(c, e) === 'fini' ? 'Classement final' : 'Classement provisoire'}</h2>${tableRangs(c, M.classementFinal(c, e), 'Victoires', l => l.v)}</section>`;
  const q = e.p.finale > 1 && e.p.format !== 'poules' ? e.p.finale : 0;
  const reg = e.p.classement === 'points' ? 'On classe sur le total des points, puis sur les victoires.' : 'On classe sur les victoires, puis ' + { diff: 'sur la différence de points.', confrontation: 'sur le match entre les ex æquo.', buchholz: 'sur la force des adversaires rencontrés.' }[e.p.departage];
  return `<section class="pile">${e.p.format === 'poules' ? M.poules(e).map(p => `<h2>Poule ${String.fromCharCode(65 + p.g)}</h2>${tableClassement(c, e, p.lignes, e.p.typePoule === 'barrage' ? 2 : e.p.qualifies)}`).join('') : tableClassement(c, e, M.classementFinal(c, e), q)}<p class="soft">${reg}${q || e.p.format === 'poules' ? ' En vert, les qualifiés.' : ''}</p></section>`;
}
function tGeneral(c) {
  const L = M.general(c), ep = c.epreuves, joue = ep.some(e => e.lance), fini = ep.every(e => M.etape(c, e) === 'fini');
  return `${fini ? `<section class="suite fin"><div><b>Bravo ${L.filter(l => l.rang === 1).map(l => esc(nomDe(c, l.id))).join(' et ')} !</b><span>Le concours jumelé est terminé.</span></div></section>${podium(c, L)}` : ''}<section class="pile"><h2>Classement général${fini ? '' : ' provisoire'}</h2>${joue ? `<div class="tab"><table><thead><tr><th>Place</th><th>Nom</th><th>Total</th>${ep.map(e => `<th>${esc(M.nomEpreuve(e))}${e.coef !== 1 ? ' ×' + esc(e.coef) : ''}</th>`).join('')}</tr></thead><tbody>${L.map(l => `<tr><td>${rang(l.rang, L)}</td><td>${esc(nomDe(c, l.id))}</td><td class="fort">${l.total}</td>${ep.map(e => `<td>${l.par[e.id] === undefined ? '–' : l.par[e.id]}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '<p>Lancez une première épreuve pour voir le classement.</p>'}</section>${ro ? '' : `<details class="carte non-imp" data-o="gen" ${ouverts.has('gen') ? 'open' : ''}><summary>Changer la façon de compter</summary>${generalChamps(c)}</details>`}`;
}
function tInscrits(c, e) {
  const lance = c.epreuves.some(x => x.lance);
  if (ro) return `<ul class="joueurs">${c.participants.map(p => `<li><div class="ligne">${rond(p.nom)}<span><b>${esc(p.nom)}</b></span></div></li>`).join('')}</ul>`;
  return `<section class="pile"><h2>${plur(M.actifs(c).length, gens(c))}</h2>${lance ? `<p class="soft">${e.p.format === 'rondes' ? 'Un retardataire ajouté maintenant jouera à partir de la prochaine partie.' : 'Un retardataire ajouté maintenant jouera à la prochaine épreuve.'} Un forfait garde ses résultats mais n’est plus tiré au sort.</p>` : ''}${formAjout(gens(c) === 'joueur' ? 1 : c.taille, 'inscrire')}${listeNoms(c.participants)}</section>`;
}
function tReglages(c, e) {
  const i = c.epreuves.indexOf(e);
  return `<section class="pile carte"><div class="champs"><label><span class="lab">Nom du concours</span><input type="text" maxlength="80" data-c="nom" value="${esc(c.nom)}"></label><label><span class="lab">Date</span><input type="date" data-c="date" value="${esc(c.date)}"></label></div>${champLieu(c)}<label><span class="lab">Les lots, affichés sur le grand écran</span><textarea data-c="lots" rows="3" maxlength="1000" placeholder="1er : un jambon">${esc(c.lots)}</textarea></label></section>
  <section class="pile carte"><h2>${esc(M.nomEpreuve(e))}</h2>${e.lance ? '<p class="soft">Le tirage est fait. Pour changer de formule, revenez en arrière depuis l’onglet Matchs.</p>' : `<div class="choix">${formats(c, e).map(k => `<button class="ch" data-a="format" data-i="${i}" data-x="${k}" aria-pressed="${e.p.format === k}"><b>${J.FORMATS[k].nom}</b><span>${J.FORMATS[k].aide}</span></button>`).join('')}</div>`}<div class="champs">${champsEpreuve(c, e, i, 's')}</div>${reglages(c, e, i)}</section>
  <section class="pile"><h2>Ajouter une épreuve</h2><p class="soft">Pour jumeler le concours avec un autre jeu, même en cours de route.</p><div class="rang">${Object.keys(J.JEUX).filter(k => seJoue(c, k)).map(k => `<button class="b" data-a="ajout-ep" data-x="${k}">${J.JEUX[k].nom}</button>`).join('')}</div>${c.epreuves.length > 1 && !e.lance ? `<div><button class="b danger" data-a="oter-ep">Retirer « ${esc(M.nomEpreuve(e))} »</button></div>` : ''}</section>`;
}

/* ---------- score ---------- */
function dlgScore(c, e, m) {
  const ini = m.ok ? [m.sa, m.sb] : ['', ''], j = J.JEUX[e.jeu], cb = e.p.cible;
  dlg.innerHTML = `<form class="dlg" data-f="score" data-x="${esc(m.id)}" style="--jeu:${couleur(e)}"><h2>${m.ok ? 'Corriger le score' : 'Noter le score'}</h2><div class="duel">${['a', 'b'].map((k, i) => `<div><div class="nom">${esc(noms(c, m[k]))}</div>${pas(`id="s${k}"`, ini[i], 0, 99999, 'Score de ' + noms(c, m[k]))}${cb && cb <= 1000 ? `<div class="rap"><button type="button" data-a="rap" data-x="s${k}">Gagne ${cb > 100 ? '' : 'à ' + cb}</button></div>` : ''}</div>`).join('')}</div><p class="err" role="alert" id="serr"></p><button class="b pri xl">Enregistrer</button><div class="rang"><a class="b" href="#/m/${esc(c.id)}/${esc(e.id)}/${esc(m.id)}">Compter les points en direct</a>${m.ok ? '<button type="button" class="b danger" data-a="effacer">Effacer ce score</button>' : ''}<button type="button" class="b lien pousse" data-a="fermer">Fermer</button></div></form>`;
  dlg.showModal(); const x = $('#sa'); if (matchMedia('(pointer:fine)').matches) { x.focus(); x.select(); }
}
function vMarque(c, e, m) {
  vue.innerHTML = `${entete(esc(M.nomVariante(e)), { retour: ['#/c/' + esc(c.id), 'Retour aux matchs'], sous: m.lieu ? J.JEUX[e.jeu].lieu + ' ' + m.lieu : '' })}<div id="mq"></div>`;
  const k = PRE.replace('concours', 'marque') + m.id; let f = m.f || []; try { f = JSON.parse(localStorage.getItem(k)) || f; } catch (x) {}
  window.Marque.ouvrir($('#mq'), { type: M.feuilleDe(e), o: e.o, cible: e.p.cible, noms: [noms(c, m.a), noms(c, m.b)], max: maxMene(e), couleur: couleur(e), f, change: x => { try { localStorage.setItem(k, JSON.stringify(x)); } catch (y) {} f = x; },
    fini: (a, b) => { const d = lire(c.id), ed = d.epreuves.find(x => x.id === e.id); try { changer(d, () => M.scorer(d, ed, m.id, a, b, f), 'Score enregistré : ' + a + ' à ' + b); try { localStorage.removeItem(k); } catch (y) {} epi = d.epreuves.indexOf(ed); onglet = 'matchs'; location.hash = '#/c/' + c.id; } catch (x) { toast(x.message); } } });
}
/* Une partie sans concours. Ailleurs qu'à Monjbar, on compte et c'est tout : ni nom, ni lieu. À Monjbar, les noms font entrer la partie au tableau.
   Les parties finies s'ajoutent à une petite liste (fil), gardée sur ce téléphone. Celles d'une même rencontre portent le même numéro m : partie, revanche, belle. */
let libre = null;
/* Compteur anonyme : le nom du jeu, et « ouvert », « partie » (premier coup marqué) ou « concours ». Une fois par partie tant que la page reste ouverte. */
const comptes = new Set(), compteJeu = (jeu, quoi, id) => { const k = jeu + quoi + (id || ''); if (comptes.has(k)) return; comptes.add(k); (window.aCompter = window.aCompter || []).push([jeu, quoi]); }; // lu par visite.js
const nomCompte = (jeu, v) => (jeu === 'autre' ? { babyfootc: 'babyfoot' }[v] || v : jeu === 'belote' && (v === 'coinche' || v === 'moderne') ? 'coinche' : jeu);
/* Une mène vaut au plus le nombre de boules d'une équipe : 3 en tête-à-tête, 6 en doublette et en triplette */
const maxMene = e => (e.jeu === 'petanque' && e.taille === 1 ? 3 : 6);
/* À la pétanque, on choisit en haut de la partie si on joue seul, à deux ou à trois. Le dernier choix revient la fois suivante. */
const FORMES = { petanque: [['tete', '1 contre 1', '3 boules chacun'], ['doublette', '2 contre 2', '3 boules chacun'], ['triplette', '3 contre 3', '2 boules chacun']] }, cleForme = j => 'monjaux-forme:' + j;
const lireK = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (x) { return d; } }, ecrire = (k, x) => { try { localStorage.setItem(k, JSON.stringify(x)); } catch (y) {} };
function vLibre(jeu, v) {
  if (jeu === 'tarot') return vTarot(v);
  const F = Object.prototype.hasOwnProperty.call(FORMES, jeu) ? FORMES[jeu] : null;
  if (F && !v) { let d = ''; try { d = localStorage.getItem(cleForme(jeu)); } catch (x) {} location.replace('#/marque/' + jeu + '/' + (F.some(x => x[0] === d) ? d : 'doublette')); return; }
  if (F && F.some(x => x[0] === v)) try { localStorage.setItem(cleForme(jeu), v); } catch (x) {}
  const js = Object.prototype.hasOwnProperty.call(J.JEUX, jeu) && J.JEUX[jeu]; if (!js || !Object.prototype.hasOwnProperty.call(js.variantes, v)) { location.hash = '#/'; return; }
  compteJeu(nomCompte(jeu, v), 'ouvert');
  const e = M.nouvelleEpreuve(jeu, v), k = 'monjaux-libre:' + jeu + v, kf = 'monjaux-fil:' + jeu + v, n = js.variantes[v].taille, s = lireK(k, {});
  let fil = lireK(kf, []); if (!Array.isArray(fil)) fil = [];
  const eq = i => Array.from({ length: n }, (_, m) => (s.eq && s.eq[i] && s.eq[i][m]) || '');
  /* La belote hors concours (choix du patron, 1er janv. 2027) : partie en 1 001 points, sans limite de donnes ; la belle en 1 501.
     Un téléphone qui avait gardé l'ancien réglage (12 donnes) passe au nouveau une fois, puis garde ce qu'on y règle. */
  const B1001 = jeu === 'belote' && (v === 'classique' || v === 'annonces'), so = B1001 && !s.v2 && s.o && s.o.donnes === 12 && !s.o.objectif ? { ...s.o, donnes: 0, objectif: 1001 } : s.o;
  libre = { eq: [eq(0), eq(1)], f: s.f || [], o: { ...e.o, ...(B1001 ? { donnes: 0, objectif: 1001 } : {}), ...so }, cible: s.cible || e.p.cible, id: s.id || M.uid(), m: s.m || M.uid(), lieu: B.dernier(), belle: s.belle ? 1 : 0, v2: 1 };
  const oJeu = () => B1001 && libre.belle && libre.o.objectif === 1001 ? { ...libre.o, objectif: 1501 } : libre.o;
  const bar = libre.lieu === 'bar', sauver = () => ecrire(k, libre), calc = () => M.F[M.feuilleDe(e)](libre.f, oJeu(), libre.cible);
  /* Hors de Monjbar : un nom par équipe, si on veut. Il reste sur ce téléphone, dans une clé que la sauvegarde ne lit pas. */
  const kn = 'monjaux-noms:' + jeu + n; let T = lireK(kn, []); T = [0, 1].map(i => B.propre(Array.isArray(T) ? T[i] : ''));
  /* à 2 contre 2, hors du bar : un nom par équipe, ou les quatre prénoms, au choix */
  const kj = kn + ':j'; let PJ = lireK(kj, {}); PJ = { m: jeu === 'belote' && n === 2 && PJ.m ? 1 : 0, j: [0, 1, 2, 3].map(i => B.propre(Array.isArray(PJ.j) ? PJ.j[i] : '')) };
  const brut = i => bar ? libre.eq[i].map(B.propre).filter(Boolean).join(' & ') : PJ.m ? PJ.j.slice(i * 2, i * 2 + 2).filter(Boolean).join(' & ') : T[i];
  const nom = i => brut(i) || (n > 1 ? ['Nous', 'Eux'] : ['Joueur 1', 'Joueur 2'])[i];
  const champsNoms = () => PJ.m ? [0, 1].map(i => `<div><span class="lab">Équipe ${i + 1}</span>${[0, 1].map(m => `<input type="text" maxlength="40" autocomplete="off" enterkeyhint="done" data-p="${i * 2 + m}" aria-label="Équipe ${i + 1}, joueur ${m + 1}" value="${esc(PJ.j[i * 2 + m])}" placeholder="Prénom">`).join('')}</div>`).join('')
    : [0, 1].map(i => `<label><span class="lab">${n > 1 ? 'Équipe' : 'Joueur'} ${i + 1}</span><input type="text" maxlength="40" autocomplete="off" enterkeyhint="done" data-t="${i}" value="${esc(T[i])}" placeholder="${n > 1 ? 'Nom' : 'Prénom'}"></label>`).join('');
  const gagnees = m => { const L = fil.filter(x => x.m === m && !x.arret); return [0, 1].map(i => L.filter(x => x.g === i).length); }, dite = w => (w[0] === 1 && w[1] === 1 ? 'Une partie partout' : `${nom(0)} ${w[0]}, ${nom(1)} ${w[1]}`);
  /* La partie finie entre dans la liste ; si on annule le dernier coup, elle en sort. Une partie arrêtée en route garde son score, sans gagnant. */
  const noterFil = arret => {
    const r = calc(), i = fil.findIndex(x => x.id === libre.id), t = i < 0 ? Date.now() : fil[i].t; if (i >= 0) fil.splice(i, 1);
    if (r.fini || arret) fil.push({ id: libre.id, m: libre.m, t, s: [r.s[0], r.s[1]], g: r.s[0] > r.s[1] ? 0 : r.s[1] > r.s[0] ? 1 : -1, ...(r.fini ? {} : { arret: 1 }), ...(brut(0) || brut(1) ? { n: [nom(0), nom(1)] } : {}) }); else if (i < 0) return;
    fil = fil.slice(-40); ecrire(kf, fil);
  };
  const compter = () => {
    if (!bar) return false;
    const r = calc(), a = libre.eq[0], b = libre.eq[1], tous = [...a, ...b].map(B.propre).filter(Boolean), deux = new Set(tous.map(B.cleNom)).size < tous.length; if (r.fini && deux) toast('Le même nom est écrit deux fois : la partie ne compte pas dans le tableau.');
    if (!r.fini || deux) { B.noter(libre.id, 'bar', null); return false; }
    return B.noterPartie(libre.id, 'bar', { nom: js.nom, t: (fil.find(x => x.id === libre.id) || { t: Date.now() }).t, jeu, variante: v, a, b, r: r.s[0] > r.s[1] ? 'a' : r.s[1] > r.s[0] ? 'b' : 'n' });
  };
  const suite = meme => { const w = gagnees(libre.m); libre.belle = meme && w[0] && w[1] ? 1 : 0; if (!meme) libre.m = M.uid(); libre.id = M.uid(); libre.f = []; sauver(); feuille(); $('#manche').scrollIntoView({ block: 'nearest' }); };
  const apres = () => { const w = gagnees(libre.m), max = Math.max(...w); return max > 1 ? [`Rencontre gagnée 2 parties à ${Math.min(...w)}`, null] : w[0] && w[1] ? ['Une partie partout', B1001 && libre.o.objectif === 1001 ? 'La belle, en 1 501 points' : 'La belle'] : ['', 'Revanche']; };
  const dFil = () => {
    const w = gagnees(libre.m), joue = fil.some(x => x.m === libre.m && x.id !== libre.id && !x.arret), fini = calc().fini; $('#manche').innerHTML = joue && !fini ? `<p class="manche"><b>${w[0] && w[1] ? 'La belle' : 'Revanche'}</b> ${esc(dite(w))}</p>` : '';
    $('#fil').innerHTML = fil.length ? `<section class="carte pile"><div class="rang entre"><h2>Parties jouées</h2><button class="b lien" data-a="fil-vider">Effacer</button></div><ol class="fil">${fil.map((x, i) => { const N = x.n || (n > 1 ? ['Nous', 'Eux'] : ['Joueur 1', 'Joueur 2']); return `<li><span>Partie ${i + 1}</span><b class="${x.g === 0 && !x.arret ? 'g' : ''}">${esc(N[0])} ${x.s[0]}</b><b class="${x.g === 1 && !x.arret ? 'g' : ''}">${esc(N[1])} ${x.s[1]}</b>${x.arret ? '<small>arrêtée</small>' : ''}</li>`; }).reverse().join('')}</ol></section>` : '';
  };
  const feuille = () => { window.Marque.ouvrir($('#mq'), { type: M.feuilleDe(e), o: oJeu(), cible: libre.cible, noms: [nom(0), nom(1)], max: maxMene(e), couleur: couleur(e), f: libre.f, libre: true, apres, suite, change: f => { if (!libre.f.length && f.length) compteJeu(nomCompte(jeu, v), 'partie', libre.id); libre.f = f; sauver(); noterFil(); dFil(); if (compter()) toast('Partie ajoutée au tableau de Monjbar.'); },
    neuve: async () => { const r = calc(); if (await confirmer('Nouvelle partie ?', `Celle-ci s’arrête là. Son score, ${r.s[0]} à ${r.s[1]}, est gardé dans la liste.`, 'Oui, nouvelle partie')) { noterFil(true); suite(false); } } }); dFil(); };
  const ed = () => ({ ...e, o: libre.o, p: { ...e.p, cible: libre.cible } });
  const champN = (i, m) => `<input type="text" data-joueur maxlength="40" autocomplete="off" data-l="${i}" data-m="${m}" value="${esc(libre.eq[i][m])}" placeholder="Joueur ${(libre.eq[i].length > 1 ? m : i) + 1}" aria-label="Joueur ${m + 1}, ${i ? 'deuxième' : 'première'} équipe">`;
  vue.innerHTML = `${entete(esc(js.nom), { retour: ['#/', 'Accueil'], sous: F && F.some(x => x[0] === v) ? '' : B1001 ? (v === 'annonces' ? 'Belote à annonces. ' : '') + 'Partie en 1 001 points, la belle en 1 501.' : esc(M.nomVariante(e)) + '. ' + esc(js.variantes[v].aide) + '.' })}
  ${F ? `<nav class="formes" aria-label="Combien êtes-vous ?">${F.map(([x, t, b]) => `<a href="#/marque/${jeu}/${x}" ${x === v ? 'aria-current="true"' : ''}><b>${esc(js.variantes[x].nom)}</b><span>${t}</span><small>${b}</small></a>`).join('')}</nav>` : ''}
  ${bar ? `<section class="carte pile" id="lj"><div class="rang entre"><h2>Qui joue à Monjbar ?</h2><button class="raz" data-raz>Réinitialiser</button></div><div class="duel noms-l">${[0, 1].map(i => `<div>${n > 1 ? `<b>${i ? 'Équipe 2' : 'Équipe 1'}</b>` : ''}${libre.eq[i].map((_, m) => champN(i, m)).join('')}</div>`).join('')}</div><p class="soft petit">Avec les noms, la partie rapporte des Pélicoins. <button class="b lien" data-a="hors-bar">Jouer sans les noms</button></p></section>` : ''}
  ${bar ? '' : `<section class="carte pile quij" id="qj"><div class="rang entre"><h2>Qui joue ?</h2><button class="raz" data-raz>Réinitialiser</button></div>${jeu === 'belote' && n === 2 ? `<div class="seg" style="--n:2" role="group" aria-label="Comment écrire les noms">${['Un nom par équipe', 'Les 4 prénoms'].map((t, i) => `<button data-mo="${i}" aria-pressed="${PJ.m === i}"><span>${t}</span></button>`).join('')}</div>` : ''}<div class="noms-t" id="nt">${champsNoms()}</div><p class="soft petit">Si vous voulez. Les noms restent sur ce téléphone.</p></section>`}
  <div id="manche"></div><div id="mq"></div><div id="fil"></div>
  <details class="carte"><summary>Règles de la partie</summary><div class="pile"><div class="champs">${jeu !== 'belote' ? champ(J.CHAMPS.find(x => x.k === 'cible'), libre.cible, 'data-ch="p.cible"', e) : ''}${champsOptions(ed(), 0)}</div><div><a class="b lien" href="#/regles/${esc(jeu)}">Lire les règles du jeu</a></div></div></details>
  ${bar ? '' : '<div class="rang"><button class="b lien" data-a="ici">Vous êtes à Monjbar ? Gagnez des Pélicoins</button></div>'}`;
  if (bar) $('#lj').onchange = x => { const t = x.target; x.stopPropagation(); if (!t.dataset.l) return; libre.eq[+t.dataset.l][+t.dataset.m] = B.propre(t.value); sauver(); noterFil(); compter(); $('#mq').renommer([nom(0), nom(1)]); dFil(); };
  else { $('#nt').oninput = x => { const d = x.target.dataset; if (d.p) { PJ.j[+d.p] = B.propre(x.target.value); ecrire(kj, PJ); } else { T[+d.t] = B.propre(x.target.value); ecrire(kn, T); } $('#mq').renommer([nom(0), nom(1)]); };
    $('#qj').onclick = x => { const t = x.target.closest('[data-mo]'); if (!t || PJ.m === +t.dataset.mo) return; PJ.m = +t.dataset.mo; ecrire(kj, PJ); $('#qj').querySelectorAll('[data-mo]').forEach(b => b.setAttribute('aria-pressed', b === t)); $('#nt').innerHTML = champsNoms(); $('#mq').renommer([nom(0), nom(1)]); noterFil(); dFil(); }; $('#nt').onchange = x => { x.stopPropagation(); noterFil(); dFil(); }; $('#nt').onkeydown = x => { if (x.key === 'Enter') x.target.blur(); }; }
  vue.querySelector('details:last-of-type').onchange = x => { const t = x.target; x.stopPropagation(); if (t.dataset.ch) { const y = ed(); if (poserChamp(y, t)) { libre.cible = y.p.cible; libre.o = y.o; } } sauver(); noterFil(); compter(); feuille(); };
  /* Réinitialiser : vide les noms, pas les scores */
  (bar ? $('#lj') : $('#qj')).addEventListener('click', x => { if (!x.target.closest('[data-raz]')) return;
    if (bar) { if (calc().fini) { toast('La partie est finie : lancez d’abord une nouvelle partie.'); return; } libre.eq = libre.eq.map(e => e.map(() => '')); sauver(); noterFil(); compter(); }
    else { T = ['', '']; PJ.j = ['', '', '', '']; ecrire(kn, T); ecrire(kj, PJ); noterFil(); }
    vLibre(jeu, v); });
  vLibre.lieu = id => { libre.lieu = id; B.choisir(id); sauver(); vLibre(jeu, v); };
  vLibre.vider = () => { fil = fil.filter(x => x.id === libre.id); ecrire(kf, fil); dFil(); };
  feuille();
}

/* Le tarot : chacun pour soi, à 3, 4 ou 5. On écrit les prénoms si on veut, partout. À Monjbar, avec tous les prénoms et au moins un tour de donne, la partie entre au tableau : celui qui est en tête la gagne. */
function vTarot(v) {
  const kc = cleForme('tarot'), N = ['3', '4', '5'];
  if (!N.includes(v)) { let d = ''; try { d = localStorage.getItem(kc); } catch (x) {} location.replace('#/marque/tarot/' + (N.includes(d) ? d : '4')); return; }
  try { localStorage.setItem(kc, v); } catch (x) {}
  compteJeu('tarot', 'ouvert');
  const n = +v, js = J.JEUX.tarot, k = 'monjaux-libre:tarot' + v, kf = 'monjaux-fil:tarot' + v, s = lireK(k, {});
  let fil = lireK(kf, []); if (!Array.isArray(fil)) fil = [];
  libre = { noms: Array.from({ length: n }, (_, i) => B.propre(Array.isArray(s.noms) ? s.noms[i] : '')), f: Array.isArray(s.f) ? s.f : [], id: s.id || M.uid(), t: s.t || 0, lieu: B.dernier() };
  const bar = libre.lieu === 'bar', sauver = () => ecrire(k, libre), nom = i => libre.noms[i] || 'Joueur ' + (i + 1), calc = () => M.F.tarot(libre.f, { joueurs: n });
  const compter = () => {
    if (!bar) return false;
    const r = calc(), L = libre.noms.map(B.propre), max = Math.max(...r.s), g = r.s.indexOf(max), seul = r.s.filter(x => x === max).length === 1;
    if (L.some(x => !x) || new Set(L.map(B.cleNom)).size < n || libre.f.length < n) { B.noter(libre.id, 'bar', null); return false; }
    return B.noterPartie(libre.id, 'bar', { nom: js.nom, t: libre.t || Date.now(), jeu: 'tarot', variante: v, a: [L[g]], b: L.filter((_, i) => i !== g), r: seul ? 'a' : 'n' });
  };
  const etat = () => { const p = $('#tqe'); if (!p) return; const L = libre.noms.map(B.propre), m = n - libre.f.length; p.textContent = L.some(x => !x) ? 'Avec tous les prénoms, la partie rapporte des Pélicoins.' : new Set(L.map(B.cleNom)).size < n ? 'Le même prénom est écrit deux fois : la partie ne compte pas dans le tableau.' : m > 0 ? `Encore ${m > 1 ? m + ' donnes' : 'une donne'} et la partie entre au tableau de Monjbar.` : 'La partie est au tableau de Monjbar. Celui qui est en tête la gagne.'; };
  const dFil = () => { $('#fil').innerHTML = fil.length ? `<section class="carte pile"><div class="rang entre"><h2>Parties jouées</h2><button class="b lien" data-a="fil-vider">Effacer</button></div><ol class="fil">${fil.map((x, i) => { const max = Math.max(...x.s); return `<li><span>Partie ${i + 1}</span>${x.s.map((p, j) => [p, j]).sort((a, b) => b[0] - a[0]).map(([p, j]) => `<b class="${p === max ? 'g' : ''}">${esc(x.n[j])} ${p < 0 ? '−' : ''}${Math.abs(p)}</b>`).join('')}</li>`; }).reverse().join('')}</ol></section>` : ''; };
  const feuille = () => window.Marque.tarot($('#mq'), { n, noms: libre.noms.slice(), f: libre.f, couleur: js.couleur,
    change: f => { if (!libre.f.length && f.length) { libre.t = Date.now(); compteJeu('tarot', 'partie', libre.id); } libre.f = f; sauver(); const c = compter(); etat(); if (c && f.length === n) toast('Partie ajoutée au tableau de Monjbar.'); },
    neuve: async () => { if (!await confirmer('Nouvelle partie ?', 'Celle-ci s’arrête là. Ses scores sont gardés dans la liste, et les prénoms restent.', 'Oui, nouvelle partie')) return; const sc = calc().s, mx = Math.max(...sc); if (libre.f.length && sc.filter(x => x === mx).length === 1) window.Marque.confettis(); fil.push({ t: libre.t || Date.now(), n: libre.noms.map((_, i) => nom(i)), s: sc }); fil = fil.slice(-40); ecrire(kf, fil); libre.id = M.uid(); libre.f = []; libre.t = 0; sauver(); feuille(); dFil(); etat(); window.scrollTo(0, 0); } });
  vue.innerHTML = `${entete(esc(js.nom), { retour: ['#/', 'Accueil'] })}
  <nav class="formes" aria-label="Combien êtes-vous ?">${[['3', '24 cartes chacun'], ['4', '18 cartes chacun'], ['5', 'On appelle un roi']].map(([x, t]) => `<a href="#/marque/tarot/${x}" ${x === v ? 'aria-current="true"' : ''}><b>À ${x}</b><span>${t}</span></a>`).join('')}</nav>
  <section class="carte pile quij" id="lj"><div class="rang entre"><h2>${bar ? 'Qui joue à Monjbar ?' : 'Qui joue ?'}</h2><button class="raz" data-raz>Réinitialiser</button></div><div class="noms-t">${libre.noms.map((x, i) => `<label><span class="lab">Joueur ${i + 1}</span><input type="text" ${bar ? 'data-joueur' : ''} maxlength="40" autocomplete="off" enterkeyhint="done" data-t="${i}" value="${esc(x)}" placeholder="Prénom"></label>`).join('')}</div>${bar ? '<p class="soft petit"><span id="tqe"></span> <button class="b lien" data-a="hors-bar">Jouer sans les noms</button></p>' : '<p class="soft petit">Si vous voulez. Les prénoms restent sur ce téléphone.</p>'}</section>
  <div id="mq"></div><div id="fil"></div>
  <div class="rang"><a class="b lien" href="#/regles/tarot">Lire les règles du tarot</a>${bar ? '' : '<button class="b lien" data-a="ici">Vous êtes à Monjbar ? Gagnez des Pélicoins</button>'}</div>`;
  const poser = x => { const t = x.target; if (!t.dataset.t) return false; libre.noms[+t.dataset.t] = B.propre(t.value); sauver(); $('#mq').renommer(libre.noms.slice()); return true; };
  $('#lj').oninput = x => { if (!bar) poser(x); }; $('#lj').onchange = x => { x.stopPropagation(); if (poser(x)) { compter(); etat(); } }; $('#lj').onkeydown = x => { if (x.key === 'Enter' && x.target.dataset.t) x.target.blur(); };
  $('#lj').addEventListener('click', x => { if (!x.target.closest('[data-raz]')) return; libre.noms = libre.noms.map(() => ''); sauver(); compter(); vTarot(v); });
  vLibre.lieu = id => { libre.lieu = id; B.choisir(id); sauver(); vTarot(v); };
  vLibre.vider = () => { fil = []; ecrire(kf, fil); dFil(); };
  feuille(); dFil(); etat();
}

/* Proposer une amélioration : on écrit, puis l'appli de mail s'ouvre avec le message prêt. Rien n'est envoyé ni gardé par le site. */
const COURRIEL = 'contact@monburalisteestsympa.fr';
function dlgIdee() {
  dlg.innerHTML = `<form method="dialog" class="dlg"><h2>Proposer une amélioration</h2><p class="soft">Une idée, un jeu qui manque, quelque chose qui marche mal ? Écrivez-le ici.</p><label><span class="lab">Votre message</span><textarea id="idee" rows="5" maxlength="1500"></textarea></label><p class="soft petit">Votre appli de mail s’ouvre avec le message prêt pour ${COURRIEL}. Il reste à appuyer sur Envoyer.</p><div class="rang"><button class="b pri" value="oui">Préparer le mail</button><button class="b" value="">Fermer</button></div></form>`;
  dlg.onclose = () => { if (dlg.open) return; dlg.onclose = null; const t = ($('#idee') || {}).value || ''; if (dlg.returnValue === 'oui' && t.trim()) { const l = document.createElement('a'); l.href = 'mailto:' + COURRIEL + '?subject=' + encodeURIComponent('Espace jeux : une idée') + '&body=' + encodeURIComponent(t.trim()); document.body.appendChild(l); l.click(); l.remove(); } };
  dlg.returnValue = ''; dlg.showModal();
}
/* le lien discret, en bas de chaque page (sauf quand une barre d'action occupe le bas) */
new MutationObserver(() => { if (vue.querySelector('.idee') || vue.querySelector('.pied') || !vue.children.length) return; const p = document.createElement('p'); p.className = 'idee'; p.innerHTML = '<button class="raz" data-a="idee">Proposer une amélioration</button>'; vue.appendChild(p); }).observe(vue, { childList: true });

/* ---------- suivre avec un code ---------- */
const heure = t => new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
const direTemps = () => (suivi.err ? 'Connexion perdue. Derniers scores reçus à ' + heure(suivi.recu) + '.' : 'En direct. Mis à jour à ' + heure(suivi.recu) + '.');
async function vSuivi(code, tele) {
  code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); const s = suivi = { code, tele }; vue.innerHTML = '<p>Un instant…</p>';
  try { await relever(s); } catch (e) { if (suivi !== s) return; suivi = null; vue.innerHTML = `${entete(e.reseau ? 'Pas de connexion' : 'Code introuvable', { retour: ['#/', 'Accueil'] })}<p>${esc(e.message)}</p><form class="ajout" data-f="suivre"><input type="text" class="code" id="code" maxlength="300" autocomplete="off" autocapitalize="characters" value="${esc(code)}" aria-label="Code"><button class="b pri">Suivre</button></form>`; return; }
  if (suivi !== s) return;
  s.h = setInterval(() => { if (!document.hidden) actualiser(s); }, 15000);
}
async function relever(s) {
  const r = await B.voir(s.code, s.maj); if (suivi !== s) return; const premier = s.maj === undefined; s.recu = Date.now(); s.maj = r.maj; s.err = false;
  if (!r.meme) {
    if (r.g === 'c') { ro = M.assainir(r.data); vus[ro.id] = ro; if (premier) { epi = ro.epreuves.length > 1 ? 'g' : 0; const i = ro.epreuves.findIndex(e => e.lance && M.etape(ro, e) !== 'fini'); if (i >= 0) epi = i; onglet = 'matchs'; } }
    else { s.lieu = { nom: r.nom, ro: true }; s.E = {}; r.entrees.forEach(e => { s.E[e.g + '|' + e.id] = { data: B.assainir(e.g, e.data) }; }); s.E = B.voiler(s.E); }
    if (s.tele) { if (premier) ouvrirTV(() => (ro ? { nom: ro.nom, sous: sousTV(ro), P: pagesTV(ro, s.code) } : pagesTableau(s.E, s.lieu.nom, s.code)), '#/s/' + s.code); else if (tv) dessineTV(); }
    else if (!dlg.open && !(document.activeElement && document.activeElement.tagName === 'SELECT')) { const x = scrollY; if (ro) vConcours(ro); else vTableau(); scrollTo(0, premier ? 0 : x); }
  }
  const d = $('#dirt'); if (d) d.textContent = direTemps();
}
const actualiser = s => relever(s).catch(e => { if (suivi !== s) return; s.err = true; const d = $('#dirt'); if (d) d.textContent = e.statut === 404 ? 'Le master a arrêté le suivi ou supprimé le concours.' : direTemps(); if (e.statut === 404) clearInterval(s.h); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && suivi && suivi.h) actualiser(suivi); });
const adresse = code => location.origin + CHEMIN + '#/s/' + code, court = () => (location.host + CHEMIN).replace(/^www\.|\/$/g, '').replace(/\/index\.html$/, '');
const blocCode = (code, url) => `<div class="codes"><div><p>Sur <b>${esc(court())}</b>, taper le code</p><p class="grand-code">${esc(code)}</p></div><div class="qr">${B.qr(url)}</div></div><input type="text" readonly value="${esc(url)}" aria-label="Lien"><div class="rang"><button class="b pri" data-a="envoyer-lien">Envoyer le lien</button><button class="b" data-a="copie-lien">Copier</button></div>`;

/* ---------- le tableau de Monjbar ---------- */
const T = { lieu: 'bar', jeu: '', per: 'mois', tri: 'p' };
const jeuNom = j => ({ poker: 'Poker', general: 'Concours jumelés' }[j] || (J.JEUX[j] ? J.JEUX[j].nom : j)), pc = x => Math.round(x * 100) + ' %';
/* Deux tableaux : celui du mois, qui repart de zéro le 1er, et celui depuis le début. Un mois passé s'ouvre par ses gagnants. */
const PER = { mois: 'Ce mois-ci', tout: 'Depuis le début' };
const nomMois = t => new Date(+t).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }), peli = n => plur(n, 'Pélicoin');
const periode = k => (k === 'mois' ? { depuis: B.mois(new Date()) } : k === 'tout' ? {} : { depuis: +k, jusqua: B.mois(new Date(+k), 1) });
const jeuxDe = E => { const S = new Set(); for (const k in E) if (k[0] === 'r' && E[k].data) E[k].data.parties.forEach(p => S.add(p.j)); return [...S]; };
const etatT = () => { if (suivi) return { E: suivi.E, l: suivi.lieu, ro: true }; const l = B.lieu('bar'); return { E: B.vue('bar'), l, ro: l.role !== 'master' }; };
const TRI = { p: ['Pélicoins', l => l.p, 'Pélicoin'], v: ['Victoires', l => l.v, 'victoire'], taux: ['Réussite', l => pc(l.taux), ''], c: ['Concours gagnés', l => l.c, 'concours'], serie: ['Série en cours', l => l.serie, 'de suite'], record: ['Plus longue série', l => l.record, 'de suite'] };
/* Les trois premiers sur un podium, les autres en liste. On touche un nom pour voir sa fiche. */
function rangsT(L) {
  const [, val, mot] = TRI[T.tri], u = l => (mot === 'victoire' ? (l.v > 1 ? 'victoires' : 'victoire') : mot === 'Pélicoin' ? (l.p > 1 ? 'Pélicoins' : 'Pélicoin') : mot);
  const det = l => [T.tri === 'v' ? '' : plur(l.v, 'victoire'), plur(l.j, 'partie'), T.tri === 'taux' ? '' : T.tri === 'p' ? '' : peli(l.p), l.serie > 1 && T.tri !== 'serie' ? l.serie + ' de suite' : '', l.c && T.tri !== 'c' ? plur(l.c, 'concours gagné', 'concours gagnés') : ''].filter(Boolean).slice(0, 3).join(', ');
  const haut = L.length > 2 ? L.slice(0, 3) : [];
  return (haut.length ? `<ol class="marches">${haut.map((l, i) => `<li class="p${i + 1}"><button class="nomj" data-a="fiche" data-x="${esc(l.id)}">${rond(l.nom)}<b>${esc(l.nom)}</b><span class="bloc"><i>${l.rang}</i><strong>${val(l)}</strong><small>${u(l)}</small></span></button></li>`).join('')}</ol>` : '')
    + (L.length > haut.length ? `<ol class="joueurs">${L.slice(haut.length).map(l => `<li><button class="ligne nomj" data-a="fiche" data-x="${esc(l.id)}">${rang(l.rang, L)}${rond(l.nom)}<span><b>${esc(l.nom)}</b><small>${det(l)}</small></span><strong>${val(l)}</strong></button></li>`).join('')}</ol>` : '');
}
function vTableau() {
  const { E, l, ro: lecture } = etatT(), jeux = jeuxDe(E); if (T.jeu && !jeux.includes(T.jeu)) T.jeu = '';
  const L = B.tableau(E, { ...periode(T.per), jeu: T.jeu, tri: T.tri }), dm = B.joueurDuMois(E, new Date(), T.jeu), lot = B.recompense(E), passes = B.palmares(E, new Date()), ici = T.per === 'mois', dehors = !suivi && !l.cle;
  const puces = (k, O, t) => `<div class="puces${k === 'per' ? ' une' : ''}" role="group" aria-label="${t}">${O.map(([v, n]) => `<button data-a="t" data-x="${k}:${esc(v)}" aria-pressed="${v === T[k]}">${esc(n)}</button>`).join('')}</div>`;
  const outils = suivi ? [['ecran', 'Grand écran', '#/s/' + suivi.code + '/tv']] : [...(dehors ? [] : [['ecran', 'Grand écran', '#/tableau-tv/bar'], ['inviter', 'Inviter', 'lieu-code'], ...(lecture ? [] : [['lieu', 'Gérer', 'lieu-plus']])])];
  vue.innerHTML = entete(esc(l.nom), { sur: 'Le tableau des joueurs', sous: suivi ? direTemps() : '', idSous: 'dirt', outils })
  + (dehors ? vide(trait('lieu'), 'Rendez-vous au bar', 'Ce tableau s’ouvre quand votre téléphone est au bar, ou avec son code.', '<button class="b pri xl" data-a="ici">Je suis au bar : utiliser ma position</button>')
  : `${!suivi && l.id === 'bar' && l.role === 'master' && l.mdp === false ? '<section class="suite non-imp"><div><b>Protégez ce tableau</b><span>Pour l’instant, le lien de gestion suffit pour entrer. Choisissez un mot de passe : ce lien ne marchera plus.</span></div><button class="b" data-a="mdp">Choisir un mot de passe</button></section>' : ''}<section class="pile filtres non-imp">${puces('per', Object.entries(PER), 'Période')}${jeux.length > 1 ? puces('jeu', [['', 'Tous les jeux'], ...jeux.map(j => [j, jeuNom(j)])], 'Jeu') : ''}</section>
  ${T.per !== 'mois' && T.per !== 'tout' ? `<div class="rang"><h2>${esc(nomMois(T.per))}</h2></div>` : ''}
  ${ici ? `<section class="suite mois">${ico('autre')}<div><span>${dm.length ? 'En tête ce mois-ci' : 'À gagner ce mois-ci'}${dm.length && T.jeu ? ', ' + esc(jeuNom(T.jeu).toLowerCase()) : ''}</span><b>${dm.length ? dm.slice(0, 3).map(y => esc(y.nom)).join(' et ') : esc(lot || 'Une place à prendre')}</b>${dm.length && lot ? `<span>À gagner : ${esc(lot)}</span>` : ''}${lecture ? '' : `<button class="lot non-imp" data-a="lot">${lot ? 'Changer la récompense' : 'Choisir la récompense'}</button>`}</div></section>` : ''}
  ${L.length ? rangsT(L) + `<label class="tri non-imp"><span>Classer selon</span><select data-t="tri">${Object.entries(TRI).map(([k, [t]]) => `<option value="${k}" ${k === T.tri ? 'selected' : ''}>${t}</option>`).join('')}</select></label><p class="soft petit">Une partie jouée rapporte 1 Pélicoin, une victoire 3 de plus. En équipe, chacun les reçoit. ${ici ? 'Le tableau du mois repart de zéro le 1er. ' : ''}Touchez un nom pour voir le détail.</p>${lecture ? `<p class="soft petit">Les pseudos sont masqués.${suivi ? '' : ' Ceux que vous avez notés sur ce téléphone restent lisibles pour vous.'}</p>` : l.role === 'master' ? '<p class="soft petit">Vous seul lisez les pseudos en entier. Les autres voient par exemple « N****s », et le grand écran aussi.</p>' : ''}<p class="soft petit" ${T.tri === 'serie' || T.tri === 'record' || T.tri === 'taux' ? '' : 'hidden'}>Une série compte les victoires d’affilée ; un match nul ou une défaite l’arrête.${T.tri === 'taux' ? ' Il faut 5 parties pour être classé devant.' : ''}</p>`
    : vide(ico('autre'), jeux.length ? 'Rien sur cette période' : 'La première place est libre', jeux.length ? 'Le tableau est reparti de zéro. La prochaine partie rapporte les premiers Pélicoins.' : 'Le tableau se remplit tout seul avec les concours et les parties où les noms sont écrits.', suivi ? '' : '<a class="b pri xl" href="#/nouveau">Créer un concours</a><a class="b" href="#/">Compter une partie</a>')}
  ${passes.length ? `<section class="pile"><h2>Les gagnants des mois passés</h2><ol class="joueurs">${passes.slice(0, 24).map(x => `<li><button class="ligne nomj" data-a="t" data-x="per:${x.t}" aria-pressed="${String(x.t) === T.per}">${rond(x.L[0].nom)}<span><b>${x.L.slice(0, 3).map(y => esc(y.nom)).join(' et ')}</b><small>${esc(nomMois(x.t))}</small></span><strong>${x.L[0].p}</strong></button></li>`).join('')}</ol></section>` : ''}`);
}
const LOTS = ['Un t-shirt de la boutique', 'Un mug de la boutique', 'Un café offert', 'Sa photo au bar'];
function dlgLot() {
  const x = B.recompense(etatT().E);
  dlg.innerHTML = `<form class="dlg" data-f="lot"><h2>La récompense du mois</h2><p class="soft">Pour le premier du tableau à la fin du mois.</p><div class="puces">${LOTS.map(t => `<button type="button" data-a="lot-pris" data-x="${t}">${t}</button>`).join('')}</div><label><span class="lab">Ou ce que vous voulez</span><input type="text" id="lot" maxlength="80" value="${esc(x)}"></label><p class="soft petit">Un objet, un café, un honneur. Pas d’argent, pas d’alcool, pas de tabac. Les Pélicoins ne s’achètent pas et ne s’échangent pas.</p><button class="b pri">Enregistrer</button>${x ? '<button type="button" class="b lien" data-a="lot-pris" data-x="">Sans récompense</button>' : ''}<button type="button" class="b lien" data-a="fermer">Fermer</button></form>`;
  dlg.showModal();
}
function fiche(id) {
  const { E, l, ro: lecture } = etatT(), tot = B.tableau(E, {}).find(x => x.id === id); if (!tot) return;
  const par = jeuxDe(E).map(j => [j, B.tableau(E, { jeu: j }).find(x => x.id === id)]).filter(x => x[1]), autres = B.tableau(E, {}).filter(x => x.id !== id).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  dlg.innerHTML = `<div class="dlg" data-id="${esc(id)}"><div class="qui">${rond(tot.nom)}<div><h2>${esc(tot.nom)}</h2><p>${peli((B.tableau(E, periode('mois')).find(x => x.id === id) || { p: 0 }).p)} ce mois-ci, ${tot.p} depuis le début</p></div></div><dl class="chiffres">${[['Victoires', tot.v], ['Parties', tot.j], ['Réussite', pc(tot.taux)], ['Série en cours', tot.serie], ['Record de série', tot.record], ['Concours gagnés', tot.c]].map(([t, v]) => `<div><dt>${t}</dt><dd>${v}</dd></div>`).join('')}</dl>
  ${par.length ? `<ul class="parjeu">${par.map(([j, x]) => `<li><b>${esc(jeuNom(j))}</b><span>${plur(x.v, 'victoire')} en ${plur(x.j, 'partie')}${x.c ? ', ' + plur(x.c, 'concours', 'concours') : ''}</span></li>`).join('')}</ul>` : ''}
  ${lecture ? '' : `<details><summary>Modifier ce joueur</summary><div class="pile"><label><span class="lab">Nom affiché</span><input type="text" id="fn" maxlength="40" value="${esc(tot.nom)}"></label><div class="rang"><button class="b" data-a="j-nom">Renommer</button></div>${autres.length ? `<label><span class="lab">C’est la même personne que</span><select id="fv"><option value="">Choisir</option>${autres.map(x => `<option value="${esc(x.id)}">${esc(x.nom)}</option>`).join('')}</select></label><div class="rang"><button class="b" data-a="j-reunir">Réunir les deux</button></div>` : ''}<div class="rang"><button class="b danger" data-a="j-effacer">Effacer ce joueur</button></div><p class="err" id="serr"></p></div></details>`}<button class="b lien" data-a="fermer">Fermer</button></div>`;
  dlg.showModal();
}
function pagesTableau(E, nom, code) {
  const P = [], page = (t, L, f) => { for (let i = 0; i < Math.min(L.length, 40); i += 20) { const q = L.slice(i, i + 20); P.push({ t, h: `<div class="g" style="--col:${q.length > 10 ? 2 : 1};--f:${q.length > 6 ? '3.3' : '5'}">${q.map(l => `<div class="l ${l.rang === 1 ? 'un' : ''}"><b>${l.rang}</b><span>${esc(l.nom)}</span><b>${f(l)}</b></div>`).join('')}</div>` }); } };
  const v = l => peli(l.p), lot = B.recompense(E), dm = B.joueurDuMois(E, new Date());
  if (dm.length) P.push({ h: `<div class="vedette"><p>En tête ce mois-ci</p><h2>${dm.slice(0, 3).map(x => esc(x.nom)).join(' et ')}</h2><p>${peli(dm[0].p)}</p>${lot ? `<p>À gagner : ${esc(lot)}</p>` : ''}</div>` });
  page('Ce mois-ci', B.tableau(E, periode('mois')), v); jeuxDe(E).forEach(j => page(jeuNom(j) + ', ce mois-ci', B.tableau(E, { ...periode('mois'), jeu: j }), v)); page('Depuis le début', B.tableau(E, {}), v);
  if (!P.length) P.push({ h: '<div class="vedette"><p>Le tableau est encore vide.</p><p>Jouez une partie pour l’ouvrir.</p></div>' }); if (code) P.push(pageCode(code, 'Voir le tableau sur son téléphone'));
  return { nom, sous: 'Le tableau des joueurs', P };
}
const pageCode = (code, t) => ({ t, h: `<div class="tvcode"><div class="qr">${B.qr(adresse(code))}</div><div><p>Scannez, ou allez sur</p><p><b>${esc(court())}</b></p><p>et tapez le code</p><p class="grand-code">${esc(code)}</p></div></div>` });

/* ---------- règles ---------- */
/* Fiche des valeurs : deux colonnes à la belote, quatre à la coinche. Chaque colonne fait 152, et 162 avec le dernier pli. */
const CARTES = [['As', 11, 11, 19, 6], ['Dix', 10, 10, 10, 5], ['Roi', 4, 4, 4, 3], ['Dame', 3, 3, 3, 2], ['Valet', 20, 2, 2, 13], ['Neuf', 14, 0, 0, 9], ['Huit', 0, 0, 0, 0], ['Sept', 0, 0, 0, 0]];
function dlgCartes(mode) {
  if (mode === 'tarot') {
    const L = (T, R) => `<h3>${T}</h3><dl class="vals">${R.map(([x, y]) => `<div><dt>${x}</dt><dd>${y}</dd></div>`).join('')}</dl>`;
    dlg.innerHTML = `<div class="dlg"><h2>Valeur des cartes</h2><dl class="vals">${[['Bout : le 21, le petit, l’excuse', '4,5'], ['Roi', '4,5'], ['Dame', '3,5'], ['Cavalier', '2,5'], ['Valet', '1,5'], ['Toute autre carte', '0,5']].map(([x, y]) => `<div><dt>${x}</dt><dd>${y}</dd></div>`).join('')}</dl>
    <p class="soft petit">On compte les cartes deux par deux. Une petite carte avec un roi ou un bout fait 5, avec une dame 4, avec un cavalier 3, avec un valet 2. Deux petites cartes font 1. Le jeu entier fait 91.</p>
    ${L('Points à faire par le preneur', [['Sans bout', 56], ['Avec 1 bout', 51], ['Avec 2 bouts', 41], ['Avec 3 bouts', 36]])}
    ${L('La marque : 25 + l’écart, multipliés', [['Prise, ou petite', '× 1'], ['Garde', '× 2'], ['Garde sans le chien', '× 4'], ['Garde contre le chien', '× 6']])}
    ${L('Les primes', [['Petit au bout, multiplié comme le contrat', 10], ['Poignée simple', 20], ['Poignée double', 30], ['Poignée triple', 40], ['Chelem réussi sans l’annoncer', 200], ['Chelem annoncé et réussi', 400], ['Chelem annoncé et raté', '−200']])}
    ${L('Atouts pour une poignée simple, double, triple', [['À 3 joueurs', '13, 15, 18'], ['À 4 joueurs', '10, 13, 15'], ['À 5 joueurs', '8, 10, 13']])}
    <p class="soft petit">La poignée va au camp qui gagne la donne. Le petit au bout va au camp qui le fait, même s’il perd.</p></div>`;
    if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; return;
  }
  const co = mode === 'coinche', n = co ? 4 : 2, T = ['Atout', co ? 'Hors atout' : 'Autres couleurs', 'Sans atout', 'Tout atout'].slice(0, n), ligne = L => `<dl class="vals">${L.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;
  dlg.innerHTML = `<div class="dlg"><h2>Valeur des cartes</h2><div class="seg egal" role="group" aria-label="Quel jeu ?">${[['belote', 'Belote'], ['coinche', 'Coinche']].map(([k, t]) => `<button data-a="cartes" data-x="${k}" aria-pressed="${k === (co ? 'coinche' : 'belote')}" style="--jeu:var(--bd2)">${t}</button>`).join('')}</div>
  <table class="vc"><thead><tr><th scope="col">Carte</th>${T.map(t => `<th scope="col">${t}</th>`).join('')}</tr></thead><tbody>${CARTES.map(c => `<tr><th scope="row">${c[0]}</th>${c.slice(1, n + 1).map(v => `<td class="${v > 11 ? 'fort' : v ? '' : 'nul'}">${v}</td>`).join('')}</tr>`).join('')}</tbody></table>
  <p class="soft petit">À l’atout, le valet est le plus fort, puis le neuf, l’as et le dix. ${co ? 'À tout-atout, certaines tables comptent le valet 14 et la dame 1.' : 'Ailleurs, c’est l’as, puis le dix.'}</p>
  <h3>En plus des cartes</h3>${ligne([['Dernier pli (dix de der)', 10], ['Total d’une donne', 162], ['Capot, tous les plis', '252'], ['Belote et rebelote, roi et dame d’atout', 20]])}${co ? '<p class="soft petit">À sans-atout, il n’y a pas de belote.</p>' : ''}
  <h3>Avec annonces</h3>${ligne([['Tierce, 3 cartes qui se suivent', 20], ['Cinquante, 4 cartes qui se suivent', 50], ['Cent, 5 cartes qui se suivent', 100], ['Carré de valets', 200], ['Carré de neufs', 150], ['Carré d’as, de dix, de rois ou de dames', 100]])}
  <p class="soft petit">Les suites se font dans une même couleur. ${co ? 'À sans-atout, le carré d’as vaut 200, celui de dix 150, les autres 100. La règle officielle de la coinche se joue sans annonces : mettez-vous d’accord avant de commencer.' : 'Sans annonces, ces points ne comptent pas. Seule la belote reste.'}</p></div>`;
  if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0;
}
function vRegles(ouvre) {
  vue.innerHTML = `${entete('Les règles, simplement', { sous: 'Touchez un jeu pour lire ses règles.' })}<div class="regles">${Object.keys(J.JEUX).map(k => `<details class="carte" ${ouvre === k ? 'open' : ''}><summary>${ico(k)}<span>${J.JEUX[k].nom}</span></summary><dl>${J.JEUX[k].regles.map(([t, d]) => `<div><dt>${esc(t)}</dt><dd>${esc(d)}</dd></div>`).join('')}</dl>${k === 'belote' || k === 'tarot' ? `<div><button class="b" data-a="cartes" data-x="${k}">Valeur des cartes</button></div>` : ''}<div class="src"><p class="soft petit">Règles vérifiées le ${new Date(J.VERIFIE + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })} dans ces textes :</p><ul>${J.JEUX[k].sources.map(([n, u]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a></li>`).join('')}</ul></div></details>`).join('')}
  <details class="carte"><summary>${ico('autre')}<span>Les formules de concours</span></summary><dl>${Object.values(J.FORMATS).map(f => `<div><dt>${f.nom}</dt><dd>${f.aide}</dd></div>`).join('')}<div><dt>Mêlée</dt><dd>On change de partenaire à chaque partie. Chacun est classé sur ses propres résultats.</dd></div><div><dt>Consolante</dt><dd>Un deuxième tableau pour ceux qui perdent au début. Personne ne rentre chez soi après un seul match.</dd></div><div><dt>Exempt</dt><dd>Quand le nombre est impair, quelqu’un ne joue pas et marque une victoire, ou un score moyen à la belote. L’appli évite que ce soit deux fois le même.</dd></div><div><dt>Concours jumelé</dt><dd>Plusieurs jeux, les mêmes équipes et un seul classement général. Par exemple pétanque et belote.</dd></div></dl></details></div><div class="rang"><a class="b pri" href="#/nouveau">Créer un concours</a><a class="b" href="poker.html#aide">Règles du poker</a></div>`;
}

/* ---------- grand écran ---------- */
let tv = null;
function vTV(id) {
  if (!lire(id)) { location.hash = '#/'; return; }
  ouvrirTV(() => { const c = lire(id), d = B.direct(id); return { nom: c.nom, sous: sousTV(c), P: pagesTV(c, d && d.code) }; }, '#/c/' + id, () => lire(id));
}
const mqTel = window.matchMedia('(max-width:640px)');
function ouvrirTV(pages, retour, conc) {
  finTV();
  const d = document.createElement('div'); d.className = 'tv'; document.body.append(d); document.documentElement.classList.add('en-tv'); teinte('#5c0708');
  tv = { d, i: 0, t: Date.now(), pause: false, pages, retour, conc: conc || (() => ro), h: setInterval(tick, 1000) };
  function tick() { if (!tv.pause && Date.now() - tv.t > 12000) { if (!mqTel.matches) tv.i++; tv.t = Date.now(); dessineTV(); } if (tv.conc()) d.querySelectorAll('.chr').forEach(ch => { const e = tv.conc().epreuves[+ch.dataset.i]; if (e) ch.textContent = chronoTxt(e); }); }
  dessineTV(); window.scrollTo(0, 0); try { navigator.wakeLock && navigator.wakeLock.request('screen').then(w => { if (tv) tv.w = w; else w.release(); }).catch(() => {}); } catch (e) {}
}
const teinte = x => { const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = x; };
mqTel.addEventListener('change', () => { if (tv) dessineTV(); });
const sousTV = c => { const n = c.epreuves.reduce((s, e) => s + e.matchs.filter(m => m.ok && !m.ex).length, 0); return plur(M.actifs(c).length, gens(c)) + (n ? ', ' + n + (n > 1 ? ' parties jouées' : ' partie jouée') : ''); };
function pagesTV(c, code) {
  const P = [], coupe = (L, n) => { const r = []; for (let i = 0; i < L.length; i += n) r.push(L.slice(i, i + n)); return r; };
  c.epreuves.forEach((e, i) => {
    if (!e.lance) return;
    const s = M.etape(c, e), j = J.JEUX[e.jeu], nom = esc(M.nomEpreuve(e));
    if (s !== 'fini' && e.p.format !== 'place') {
      const L = e.matchs.filter(m => m.lieu).sort((x, y) => x.lieu - y.lieu), A = e.matchs.filter(m => !m.ok && !m.lieu && m.a && m.b);
      coupe(L, 12).forEach(q => P.push({ i, sur: nom, t: 'À vous de jouer', h: `<div class="g" style="--col:${q.length > 4 ? 2 : 1};--f:${q.length > 8 ? '2.9' : q.length > 4 ? '3.6' : '5'}">${q.map(m => `<div class="t"><div class="no"><small>${j.lieu}</small>${m.lieu}</div><span>${esc(noms(c, m.a))}</span><i>contre</i><span>${esc(noms(c, m.b))}</span></div>`).join('')}</div>` }));
      if (A.length) P.push({ i, sur: nom, t: 'Ensuite', h: `<div class="g" style="--col:${A.length > 6 ? 2 : 1};--f:3.2">${A.slice(0, 16).map(m => `<div class="l"><b>•</b><span>${esc(noms(c, m.a))} contre ${esc(noms(c, m.b))}</span></div>`).join('')}</div>` });
      if (M.aTableau(e)) { const F = e.matchs.filter(m => m.ph === 'A' && m.ok && !m.ex).slice(-8); if (F.length) P.push({ i, sur: nom, t: 'Résultats des finales', h: `<div class="g" style="--col:1;--f:3.6">${F.map(m => `<div class="l"><b></b><span>${esc(noms(c, m.a))} contre ${esc(noms(c, m.b))}</span><b>${m.sa} à ${m.sb}</b></div>`).join('')}</div>` }); }
    }
    const pl = (L, t, f) => coupe(L, 20).forEach(q => P.push({ i, sur: nom, t, h: `<div class="g" style="--col:${q.length > 10 ? 2 : 1};--f:${q.length > 6 ? '3.3' : '5'}">${q.map(l => `<div class="l ${l.rang === 1 ? 'un' : ''}"><b>${l.rang}</b><span>${esc(nomDe(c, l.id))}</span><b>${f(l)}</b></div>`).join('')}</div>` }));
    const val = l => (e.p.format === 'place' ? (e.sensPoints ? l.place : '') : e.p.classement === 'points' && !M.aTableau(e) ? l.pour : plur(l.v, 'victoire'));
    if (e.p.format === 'poules' && !M.aTableau(e)) M.poules(e).forEach(p => pl(p.lignes, 'Poule ' + String.fromCharCode(65 + p.g), val));
    else if (e.matchs.some(m => m.ok && !m.ex) || Object.keys(e.places).length) pl(M.classementFinal(c, e), s === 'fini' ? 'Classement final' : 'Classement', val);
  });
  if (c.epreuves.length > 1 && P.length) coupe(M.general(c), 20).forEach(q => P.push({ t: 'Classement général', h: `<div class="g" style="--col:${q.length > 10 ? 2 : 1};--f:${q.length > 6 ? '3.3' : '5'}">${q.map(l => `<div class="l ${l.rang === 1 ? 'un' : ''}"><b>${l.rang}</b><span>${esc(nomDe(c, l.id))}</span><b>${l.total} pts</b></div>`).join('')}</div>` }));
  if (c.lots.trim()) P.push({ t: 'Les lots', h: `<div class="g" style="--col:1;--f:5">${c.lots.split('\n').filter(x => x.trim()).slice(0, 9).map(x => `<div class="l" style="grid-template-columns:minmax(0,1fr)"><span>${esc(x)}</span></div>`).join('')}</div>` });
  if (!P.length) P.push({ t: 'Les inscrits', h: `<div class="g" style="--col:3;--f:3.2">${M.actifs(c).slice(0, 42).map((p, i) => `<div class="l"><b>${i + 1}</b><span>${esc(p.nom)}</span></div>`).join('')}</div>` });
  if (code) P.push(pageCode(code, 'Suivre sur son téléphone'));
  return P;
}
const chronoTV = (c, i) => { const e = c && c.epreuves[i]; return e && e.p.chrono && e.chrono ? `<span class="chr" data-i="${i}">${chronoTxt(e)}</span>` : ''; };
const titreTV = (p, sur) => (p.t ? `<h2>${sur && p.sur ? `<small>${p.sur}</small>` : ''}${p.t}</h2>` : '');
/* Sur une télé, une page à la fois qui tourne. Sur un téléphone, tout est à la suite et on fait défiler. */
function dessineTV() {
  const { nom, sous, P } = tv.pages(), c = tv.conc(), tel = mqTel.matches; tv.i = (tv.i + P.length) % P.length;
  const plein = document.documentElement.requestFullscreen ? '<button class="pousse" data-a="tv-plein">Plein écran</button>' : '<span class="pousse"></span>', plusieurs = c && c.epreuves.length > 1;
  let corps, chr = '', avant = '', vu = {};
  if (tel) corps = P.map(p => { const k = (p.sur || '') + '|' + p.t, t = p.t && k === avant ? '' : titreTV(p, plusieurs); avant = k; const h = p.i !== undefined && !vu[p.i] ? chronoTV(c, p.i) : ''; vu[p.i] = 1; return `<section>${h ? `<p class="chrono-tel">Temps restant ${h}</p>` : ''}${t}${p.h}</section>`; }).join('');
  else { const p = P[tv.i]; corps = `<section>${titreTV(p, true)}${p.h}</section>`; chr = p.i === undefined ? '' : chronoTV(c, p.i); }
  const h = `<header><img src="../logo.webp" alt=""><div><h1>${esc(nom)}</h1>${sous ? `<p>${esc(sous)}</p>` : ''}</div>${chr}</header><div class="corps">${corps}</div><footer>${!tel && P.length > 1 ? `<button data-a="tv" data-x="-1" aria-label="Page précédente">◀\uFE0E</button><button data-a="tv-pause">${tv.pause ? 'Reprendre' : 'Pause'}</button><button data-a="tv" data-x="1" aria-label="Page suivante">▶\uFE0E</button><span>${tv.i + 1} sur ${P.length}</span>` : ''}${tel ? '' : plein}<button data-a="tv-fin">${tel ? 'Fermer le grand écran' : 'Quitter'}</button></footer>`;
  if (h !== tv.vu) { tv.d.innerHTML = h; tv.vu = h; }
}
function finTV() { if (!tv) return; clearInterval(tv.h); if (tv.w) tv.w.release().catch(() => {}); tv.d.remove(); tv = null; document.documentElement.classList.remove('en-tv'); teinte('#7a0104'); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); }

/* ---------- partage et sauvegarde ---------- */
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const deb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), x => x.charCodeAt(0));
const flux = async (u, T) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(T)).arrayBuffer());
const alleger = c => { const d = JSON.parse(JSON.stringify(c)); d.epreuves.forEach(e => e.matchs.forEach(m => { delete m.f; })); return d; };
async function lien(c) {
  const u = new TextEncoder().encode(JSON.stringify(alleger(ro === c ? c : B.publique(c))));
  const z = window.CompressionStream ? 'z' + b64(await flux(u, new CompressionStream('deflate-raw'))) : 'j' + b64(u);
  return location.origin + CHEMIN + '#/voir/' + z;
}
async function vVoir(z) {
  try {
    if (z.length > 400000) throw 0;
    let u = deb64(z.slice(1)); if (z[0] === 'z') u = await flux(u, new DecompressionStream('deflate-raw'));
    if (u.length > 5e6) throw 0;
    ro = M.assainir(JSON.parse(new TextDecoder().decode(u))); epi = ro.epreuves.length > 1 ? 'g' : 0; onglet = 'matchs'; vConcours(ro);
  } catch (e) { vue.innerHTML = '<h1>Ce lien ne marche pas</h1><p>Il est peut-être incomplet. Demandez à l’organisateur de le renvoyer.</p><p><a class="b" href="#/">Accueil</a></p>'; }
}
const texte = c => { const L = c.epreuves.length > 1 ? M.general(c) : M.classementFinal(c, c.epreuves[0]); return c.nom + '\n' + (c.epreuves.some(e => e.lance) ? L.slice(0, 10).map(l => l.rang + '. ' + nomDe(c, l.id)).join('\n') : plur(c.participants.length, gens(c)) + ' ' + genre(c).ins); };
function partager(c) {
  const d = B.direct(c.id);
  dlg.innerHTML = `<div class="dlg"><h2>Inviter à suivre</h2>${d && d.code ? `<p>Les autres voient les scores en direct sur leur téléphone. Vous êtes le master : vous seul les inscrivez.</p>${blocCode(d.code, adresse(d.code))}${d.sale ? '<p class="soft petit">Les derniers scores partiront dès que la connexion revient.</p>' : ''}<div class="rang"><button class="b" data-a="copie-texte">Copier le classement</button><button class="b danger" data-a="arreter">Arrêter le suivi</button></div>` : `<p>L’appli crée un code. Avec ce code, chacun suit les scores en direct sur son téléphone, sans rien pouvoir changer. Les noms des inscrits seront visibles par ceux qui ont le code.</p><p class="err" id="serr"></p><button class="b pri xl" data-a="inviter">Créer le code</button><div class="rang"><button class="b" data-a="copie-texte">Copier le classement</button><button class="b" data-a="fige">Envoyer une copie figée</button></div>`}<button class="b lien" data-a="fermer">Fermer</button></div>`;
  if (!dlg.open) dlg.showModal();
}
async function fige(c) { const url = await lien(c); dlg.innerHTML = `<div class="dlg"><h2>Copie figée</h2><p>Ce lien montre le concours tel qu’il est maintenant. Il marche sans code, mais ne se met pas à jour.</p><input type="text" readonly value="${esc(url)}" aria-label="Lien"><div class="rang"><button class="b pri" data-a="envoyer-lien">Envoyer</button><button class="b" data-a="copie-lien">Copier</button><button class="b lien pousse" data-a="fermer">Fermer</button></div></div>`; }
function dlgLieuCode() {
  const l = B.lieu('bar'); dlg.innerHTML = `<div class="dlg"><h2>Inviter à voir le tableau</h2>${l.code ? `<p>Avec ce code, on voit le tableau de Monjbar sans pouvoir le changer. Les pseudos sont masqués.</p>${blocCode(l.code, adresse(l.code))}` : '<p>Pas encore de code. Réessayez avec une connexion internet.</p>'}<button class="b lien" data-a="fermer">Fermer</button></div>`; if (!dlg.open) dlg.showModal();
}
function dlgLieuPlus() {
  const l = B.lieu('bar');
  dlg.innerHTML = `<div class="dlg"><h2>${esc(l.nom)}</h2><p>${l.mdp ? 'Tableau protégé par mot de passe. ' + plur(l.appareils || 1, 'appareil connecté', 'appareils connectés') + '.' : 'Ce tableau n’a pas encore de mot de passe.'}</p>${l.mdp && l.appareils > 1 ? '<button class="b" data-a="seul">Déconnecter les autres appareils</button>' : ''}<button class="b" data-a="mdp">${l.mdp ? 'Changer le mot de passe' : 'Choisir un mot de passe'}</button><button class="b" data-a="lieu-neuf">Changer le code d’invitation</button>${l.mdp ? '<button class="b danger" data-a="sortir">Me déconnecter de cet appareil</button>' : ''}<p class="err" id="serr"></p><button class="b lien" data-a="fermer">Fermer</button></div>`; dlg.showModal();
}
/* Mot de passe du patron. Le champ « username » sert au trousseau du téléphone, qui propose de le retenir. */
const champMdp = (id, t, auto) => `<label><span class="lab">${t}</span><input type="password" id="${id}" autocomplete="${auto}" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="100" required></label>`;
const qui = '<input type="text" name="username" autocomplete="username" value="Patron Monjbar" readonly hidden>', montrer = '<label class="oui"><input type="checkbox" data-montrer><span>Montrer ce que je tape</span></label>';
function dlgPatron() {
  dlg.innerHTML = `<form class="dlg" data-f="patron"><h2>Monjbar</h2>${qui}${champMdp('m1', 'Mot de passe', 'current-password')}${montrer}<p class="err" role="alert" id="serr"></p><button class="b pri">Entrer</button><button type="button" class="b lien" data-a="fermer">Fermer</button></form>`; dlg.showModal(); $('#m1').focus();
}
function dlgMdp() {
  const l = B.lieu('bar');
  dlg.innerHTML = `<form class="dlg" data-f="mdp"><h2>${l.mdp ? 'Changer le mot de passe' : 'Choisir un mot de passe'}</h2><p class="soft">Au moins 10 caractères, par exemple trois mots sans rapport. Gardez-le dans le trousseau de votre téléphone. ${l.mdp ? 'Les autres appareils seront déconnectés.' : 'L’ancien lien de gestion ne marchera plus.'}</p>${qui}${l.mdp ? champMdp('m0', 'Mot de passe actuel', 'current-password') : ''}${champMdp('m1', 'Nouveau mot de passe', 'new-password')}${champMdp('m2', 'Le même, encore une fois', 'new-password')}${montrer}<p class="err" role="alert" id="serr"></p><button class="b pri">Enregistrer</button><button type="button" class="b lien" data-a="fermer">Fermer</button></form>`; dlg.showModal(); dlg.querySelector('input[type=password]').focus();
}
async function envoiMdp(f, form) {
  const b = form.querySelector('.b.pri'), v = i => { const x = $('#' + i); return x ? x.value : ''; }, dire = t => { $('#serr').textContent = t; }; if (b.disabled) return;
  if (f === 'mdp') { const x = B.faible(v('m1')); if (x) return dire(x); if (v('m1') !== v('m2')) return dire('Les deux mots de passe ne sont pas pareils.'); }
  b.disabled = true; dire('');
  try { if (f === 'mdp') await B.choisirMdp(v('m1'), v('m0')); else await B.entrerPatron(v('m1')); if (form.isConnected) dlg.close(); T.lieu = 'bar'; vTableau(); toast(f === 'mdp' ? 'Mot de passe enregistré.' : 'Vous gérez Monjbar sur cet appareil.'); }
  catch (e) { if (form.isConnected) { b.disabled = false; dire(e.message); } else toast(e.message); }
}
async function copier(t) { try { await navigator.clipboard.writeText(t); toast('Copié.'); } catch (e) { const i = dlg.querySelector('input[readonly]'); if (i) { i.focus(); i.select(); } toast('Copie bloquée, sélectionnez le lien à la main.'); } }
function telecharger(c) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(alleger(ro === c ? c : B.publique(c)))], { type: 'application/json' })); a.download = c.nom.replace(/[^\p{L}\p{N}]+/gu, '-') + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }

/* ---------- actions ---------- */
const auto = e => { const v = J.JEUX[e.jeu].variantes[e.variante]; return v; };
/* Dans un concours déjà créé avec des équipes fixes, la variante doit se jouer avec cette taille d'équipe */
function vaAvec(c, jeu, k) { return (D && c === D.c) || M.estTournante(c) || J.JEUX[jeu].variantes[k].format === 'place' || J.tailles({ jeu, variante: k }).includes(c.taille); }
const seJoue = (c, jeu) => J.variantes(jeu).some(([k]) => vaAvec(c, jeu, k));
function ajouterEpreuve(c, jeu) { const pris = c.epreuves.filter(e => e.jeu === jeu).map(e => e.variante), v = J.variantes(jeu).map(([k]) => k); const pref = jeu === 'flechettes' ? ['501s', ...v] : v; const va = pref.filter(k => vaAvec(c, jeu, k)), L = va.length ? va : pref; const e = M.nouvelleEpreuve(jeu, L.find(k => !pris.includes(k)) || L[0]); c.epreuves.push(e); return e; }
const A = {
  jeu(x) { const c = D.c; if (c.epreuves.some(e => e.jeu === x)) c.epreuves = c.epreuves.filter(e => e.jeu !== x); else ajouterEpreuve(c, x); tailleAuto(); },
  doubler(x) { ajouterEpreuve(D.c, x); tailleAuto(); },
  oter(x) { D.c.epreuves.splice(+x, 1); tailleAuto(); },
  variante(x, b) { const i = +b.dataset.i, v = M.nouvelleEpreuve(D.c.epreuves[i].jeu, x); D.c.epreuves[i] = v; tailleAuto(); },
  prop(x) { const p = propositions(combien()).find(y => y.cle === x); D.prop = x; D.nb = combien(); if (p.mode === 'tournante') A.mode('tournante'); else if (M.estTournante(D.c)) A.mode('equipes'); },
  taille(x) { const c = D.c; poserTaille(+x); c.epreuves.forEach(e => { if (J.tailles(e).includes(+x)) e.taille = +x; }); if (+x === 1) chacunSeul(); else if (D.tirage) c.participants = []; },
  mode(x) { const c = D.c, av = D.tirage ? 'tirage' : c.mode; if (av === 'equipes' && x !== av) c.participants = gensDe(c).map(n => nouvPart(n)); else if (av === 'tournante' && x === 'equipes') c.participants = enEquipes(c.participants.map(p => p.nom), c.taille); if (x === 'tirage' && !D.tirage) { D.seuls = c.participants; c.participants = []; D.tirage = true; c.mode = 'equipes'; } else if (x !== 'tirage') { if (D.tirage && x !== 'equipes') c.participants = D.seuls; D.tirage = false; c.mode = x; } },
  tirer() { tirerEquipes(); },
  coller() { D.nb = 0; ajouterNoms($('#coller').value.split(/\n|;/)); if (D.tirage) D.c.participants = []; },
  numeros(x) { const j = D.tirage || M.estTournante(D.c) || seule(D.c), t = D.tirage ? D.seuls : D.c.participants; for (let i = t.length + 1; i <= +x; i++) t.push(nouvPart((j ? 'Joueur ' : 'Équipe ') + i, j ? undefined : [])); if (D.tirage) D.c.participants = []; },
  suiv() {
    const c = D.c; D.err = '';
    if (D.n === 1 && !c.epreuves.length) { D.err = 'Choisissez au moins un jeu.'; return; }
    if (D.n === 2) {
      if (D.tirage && !c.participants.length && D.seuls.length >= c.taille * 2) tirerEquipes();
      const seul = !D.tirage && !M.estTournante(c) && c.participants.find(p => p.membres && p.membres.length && p.membres.length < c.taille);
      if (seul) { D.err = `Équipe incomplète : ${seul.nom}. Écrivez tous ses joueurs dans la liste, comme « ${seul.nom} et Paul », ou retirez-la.`; return; }
      const n = c.participants.length, m = Math.max(...c.epreuves.map(e => M.minimum(c, e)));
      if (n < m) { D.err = `Il faut au moins ${m} ${gens(c)}s. Vous pourrez encore en ajouter ensuite.`; return; }
      const nj = inscritsJ(), ch = (propChoisie(propositions(nj)) || {}).cle;
      c.epreuves.forEach((e, i) => { if (!D.touche[e.id]) { const L = e.p.format === 'place' ? [] : M.proposer(c, e, nj), p = L.find(y => y.cle === ch) || L.find(y => y.mode === c.mode); if (p) { Object.assign(e.p, p.p); } else conseil(i); } if (!formats(c, e).includes(e.p.format)) conseil(i); });
      if (!c.nom) c.nom = 'Concours ' + c.epreuves.map(e => M.nomEpreuve(e).toLowerCase()).join(' + ');
    }
    D.n++; scrollTo(0, 0);
  },
  prec() { D.n--; D.err = ''; scrollTo(0, 0); },
  format(x, b) { const c = courant(), t = c || D.c, e = t.epreuves[+b.dataset.i]; const f = () => { const r = M.conseiller(t, e, M.actifs(t).length); e.p.finale = 0; if (r.format === x) Object.assign(e.p, r); e.p.format = x; }; if (c) changer(c, f); else { f(); D.touche[e.id] = 1; } },
  simul(x) { D.simul = !!x; },
  creer(x) { const c = D.c; c.nom = c.nom.trim() || 'Concours'; try { if (x) (D.simul ? c.epreuves : c.epreuves.slice(0, 1)).forEach(e => M.lancer(c, e)); } catch (e) { D.err = e.message; return; } B.choisir(c.lieu); garder(c); c.epreuves.forEach(e => compteJeu(nomCompte(e.jeu, e.variante), 'concours', c.id)); D = null; epi = 0; onglet = 'matchs'; annul = []; location.hash = '#/c/' + c.id; return false; },
  tete(x) { const c = courant(), f = L => { const p = L.find(q => q.id === x); if (p) p.tete = !p.tete; }; if (c) changer(c, () => f(c.participants)); else f(D.tirage ? D.seuls : D.c.participants); },
  retirer(x) {
    const c = courant();
    if (!c) { if (D.tirage) { D.seuls = D.seuls.filter(p => p.id !== x); D.c.participants = []; } else D.c.participants = D.c.participants.filter(p => p.id !== x); return; }
    const joue = c.epreuves.some(e => e.lance);
    changer(c, () => { if (joue) c.participants.find(p => p.id === x).out = true; else c.participants = c.participants.filter(p => p.id !== x); }, joue ? 'Forfait noté.' : 'Retiré.');
  },
  revient(x) { const c = courant(); changer(c, () => { delete c.participants.find(p => p.id === x).out; }); },
  ep(x) { epi = x === 'g' ? 'g' : +x; onglet = 'matchs'; }, onglet(x) { onglet = x; },
  'ep-suiv'() { epi = courant().epreuves.findIndex(e => !e.lance); onglet = 'matchs'; }, 'ep-gen'() { epi = 'g'; }, 'voir-cl'() { onglet = courant().epreuves[epi].p.format === 'place' ? 'matchs' : 'classement'; },
  avancer() { const c = courant(), e = c.epreuves[epi]; changer(c, () => { M.avancer(c, e); e.chrono = null; }, { attente: 'Tirage fait.', ronde: 'Partie tirée.', finale: 'Finales lancées.' }[M.etape(c, e)]); onglet = 'matchs'; },
  async reculer() { const c = courant(), e = c.epreuves[epi]; if (await confirmer('Revenir d’une étape ?', M.aTableau(e) && e.p.format !== 'elimination' ? 'Les finales et leurs scores seront effacés.' : M.rondeActuelle(e) > 1 ? 'La dernière partie et ses scores seront effacés.' : 'Le tirage et tous les scores de cette épreuve seront effacés.', 'Oui, effacer', true)) changer(c, () => M.reculer(c, e), 'Étape effacée.'); },
  score(x) { const c = courant(), e = c.epreuves[epi]; dlgScore(c, e, e.matchs.find(m => m.id === x)); return false; },
  rap(x) { $('#' + x).value = courant().epreuves[epi].p.cible; const o = $(x === 'sa' ? '#sb' : '#sa'); if (o.value === '' || +o.value >= courant().epreuves[epi].p.cible) o.value = 0; o.focus(); o.select(); return false; },
  effacer() { const c = courant(), e = c.epreuves[epi], id = dlg.querySelector('form').dataset.x; try { changer(c, () => M.effacer(c, e, id), 'Score effacé.'); dlg.close(); } catch (x) { $('#serr').textContent = x.message; return false; } },
  fermer() { dlg.close(); return false; },
  annuler() { const s = annul.pop(); if (!s) return false; const c = JSON.parse(s); garder(c); $('#toast').classList.remove('on'); },
  sens(x) { const c = courant(), e = c.epreuves[epi]; changer(c, () => { e.sensPoints = !!x; }); },
  chrono() { const c = courant(), e = c.epreuves[epi], x = e.chrono; e.chrono = x && x.fin ? { fin: null, reste: Math.max(0, x.fin - Date.now()) } : { fin: Date.now() + (x && x.reste ? x.reste : e.p.chrono * 60000) }; garder(c); try { son = son || new (window.AudioContext || window.webkitAudioContext)(); son.resume(); } catch (z) {} },
  chrono0() { const c = courant(); c.epreuves[epi].chrono = null; garder(c); },
  'ajout-ep'(x) { const c = courant(); changer(c, () => { const e = ajouterEpreuve(c, x); Object.assign(e.p, M.conseiller(c, e, M.actifs(c).length)); if (!formats(c, e).includes(e.p.format)) e.p.format = 'rondes'; }, 'Épreuve ajoutée.'); epi = c.epreuves.length - 1; },
  'oter-ep'() { const c = courant(); changer(c, () => c.epreuves.splice(epi, 1), 'Épreuve retirée.'); epi = 0; },
  partager() { partager(courant()); return false; },
  fige() { return fige(courant()).then(() => false); }, async 'envoyer-lien'() { const url = dlg.querySelector('input[readonly]').value; if (navigator.share) { try { await navigator.share({ title: document.title, url }); return false; } catch (e) { if (e.name === 'AbortError') return false; } } await copier(url); return false; },
  async inviter(x, b) { const c = courant(); b.disabled = true; try { await B.inviter(c.id); partager(c); } catch (e) { b.disabled = false; $('#serr').textContent = e.message; return false; } },
  async arreter() { const c = courant(); dlg.close(); if (await confirmer('Arrêter le suivi ?', 'Le code ne marchera plus. Le concours reste sur cet appareil.', 'Oui, arrêter', true)) { await B.arreter(c.id); toast('Suivi arrêté.'); } },
  async ici(x, b) { b.disabled = true; b.textContent = 'Recherche de votre position…'; try { const r = await B.situer(), h = location.hash.split('/')[1]; const l = r.lieu; if (!l) toast('Vous n’êtes pas à Monjbar. Comptez vos points ici, tout reste sur ce téléphone.'); else { B.choisir('bar'); toast('Vous jouez à Monjbar.'); if (h === 'marque') { vLibre.lieu(l.id); return false; } if (h === 'tableau') { T.lieu = l.id; vTableau(); return false; } const c = courant(); if (c) changer(c, () => { c.lieu = l.id; }); else if (D) D.c.lieu = l.id; } } catch (e) { toast(e.message); } if (location.hash.split('/')[1] === 'marque') { b.disabled = false; b.textContent = 'Vous êtes à Monjbar ? Gagnez des Pélicoins'; return false; } if (/^#\/tableau/.test(location.hash)) { vTableau(); return false; } },
  t(x) { const i = x.indexOf(':'), k = x.slice(0, i), v = x.slice(i + 1); T[k] = v; vTableau(); if (k === 'per' && +v) scrollTo(0, 0); return false; },
  secours() { dlgSecours(); return false; }, retrouver() { dlgRetrouver(); return false; }, async 'sauve-oui'(x, b) { b.disabled = true; await S.reprendre().catch(() => {}); },
  async 'sauve-non'() { dlg.close(); if (await confirmer('Arrêter la sauvegarde ?', 'Le code ne marchera plus. Vos parties de Monjbar restent sur ce téléphone, mais elles seront perdues avec lui.', 'Oui, arrêter', true)) { try { await S.arreter(); } catch (e) { toast(e.message); } } },
  'hors-bar'() { vLibre.lieu(''); return false; }, async 'fil-vider'() { if (await confirmer('Effacer la liste ?', 'Les scores des parties déjà jouées à ce jeu seront perdus.', 'Oui, effacer', true)) vLibre.vider(); return false; },
  fiche(x) { fiche(x); return false; }, lot() { dlgLot(); return false; }, 'lot-pris'(x) { if (x) { $('#lot').value = x; return false; } B.poserRecompense(T.lieu, ''); dlg.close(); vTableau(); return false; }, 'lieu-code'() { dlgLieuCode(); return false; }, 'lieu-plus'() { dlgLieuPlus(); return false; },
  mdp() { dlg.close(); dlgMdp(); return false; },
  async seul() { try { await B.seulAppareil(); dlg.close(); toast('Les autres appareils sont déconnectés.'); vTableau(); } catch (e) { $('#serr').textContent = e.message; } return false; },
  async sortir() { dlg.close(); if (await confirmer('Vous déconnecter ?', 'Il faudra le mot de passe pour gérer Monjbar sur cet appareil.', 'Oui, me déconnecter')) { try { await B.sortirPatron(); } catch (e) { toast(e.message); } } vTableau(); return false; },
  async 'lieu-neuf'() { try { await B.nouveauCode(T.lieu); dlg.close(); dlgLieuCode(); } catch (e) { $('#serr').textContent = e.message; } return false; },
  'j-nom'() { try { B.renommer(T.lieu, dlg.firstChild.dataset.id, $('#fn').value); dlg.close(); vTableau(); } catch (e) { $('#serr').textContent = e.message; } return false; },
  'j-reunir'() { const v = $('#fv').value; if (!v) { $('#serr').textContent = 'Choisissez l’autre joueur.'; return false; } B.reunir(T.lieu, dlg.firstChild.dataset.id, v); dlg.close(); vTableau(); return false; },
  async 'j-effacer'() { const id = dlg.firstChild.dataset.id; dlg.close(); if (await confirmer('Effacer ce joueur ?', 'Son nom et ses résultats disparaissent du tableau. On ne peut pas revenir en arrière.', 'Oui, effacer', true)) B.effacer(T.lieu, id); vTableau(); return false; },
  async 'copie-lien'() { await copier(dlg.querySelector('input[readonly]').value); return false; }, async 'copie-texte'() { await copier(texte(courant())); return false; },
  cartes(x) { dlgCartes(x); return false; },
  idee() { dlgIdee(); return false; },
  plus() { dlg.innerHTML = '<div class="dlg"><h2>Ce concours</h2><button class="b" data-a="imprimer">Imprimer cette page</button><button class="b" data-a="sauver">Télécharger une sauvegarde</button><button class="b" data-a="dupliquer">Refaire avec les mêmes inscrits</button><button class="b danger" data-a="supprimer">Supprimer le concours</button><button class="b lien" data-a="fermer">Fermer</button></div>'; dlg.showModal(); return false; },
  imprimer() { dlg.close(); setTimeout(() => print(), 100); return false; },
  sauver() { telecharger(courant()); dlg.close(); return false; },
  dupliquer() { const c = JSON.parse(JSON.stringify(courant())); c.id = M.uid(); c.cree = Date.now(); c.date = new Date().toISOString().slice(0, 10); c.nom += ' (nouveau)'; c.participants.forEach(p => delete p.out); c.epreuves.forEach(e => { e.lance = false; e.matchs = []; e.places = {}; e.chrono = null; }); garder(c); dlg.close(); epi = 0; location.hash = '#/c/' + c.id; return false; },
  async supprimer() {
    const c = courant(), r = (B.entrees(c.lieu)['r|' + c.id.slice(0, 40)] || {}).data, compte = r && (r.parties.length || r.gains.length); dlg.close();
    const ok = await confirmer('Supprimer « ' + c.nom + ' » ?', 'Le concours et ses scores seront perdus. Téléchargez une sauvegarde avant si vous avez un doute.', 'Oui, supprimer', true, compte ? 'Retirer aussi ses victoires du tableau des joueurs' : '');
    if (!ok) return false;
    if (ok === 'plus') B.noter(c.id, null, null);
    B.supprimerDirect(c.id);
    try { localStorage.removeItem(PRE + c.id); c.epreuves.forEach(e => e.matchs.forEach(m => localStorage.removeItem(PRE.replace('concours', 'marque') + m.id))); } catch (e) {}
    delete vus[c.id]; annul = []; toast('Concours supprimé.'); location.replace('#/'); return false;
  },
  importer() { $('#fic').click(); return false; },
  'copier-ro'() { const c = ro; ro = null; delete c.ou; const d = lire(c.id); if (d) { c.id = M.uid(); c.nom += ' (copie)'; } c.suivi = false; garder(c); location.hash = '#/c/' + c.id; return false; },
  tv(x) { tv.i += +x; tv.t = Date.now(); dessineTV(); return false; }, 'tv-pause'() { tv.pause = !tv.pause; dessineTV(); return false; }, 'tv-plein'() { document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(() => {}); return false; }, 'tv-fin'() { location.hash = tv.retour; return false; }
};
let son = null;
const D_tir = () => !!(D && D.tirage && !courant());
/* En changeant de façon de jouer, on garde les noms déjà tapés. */
const gensDe = c => c.participants.flatMap(p => (p.membres ? p.membres : B.membresDe(c, p)));
const enEquipes = (L, k) => Array.from({ length: Math.ceil(L.length / k) }, (_, i) => { const q = L.slice(i * k, i * k + k); return nouvPart(q.join(' & '), k > 1 ? q : undefined); });
function poserTaille(k) { const c = D.c; if (c.taille === k) return; if (D.tirage) c.participants = []; else if (!M.estTournante(c)) { const L = gensDe(c); c.participants = enEquipes(L, k); } c.taille = k; D.prop = ''; }
function redessiner(garderFocus) {
  const f = garderFocus && document.activeElement, cle = f && f.dataset && (f.dataset.ch ? `[data-ch="${f.dataset.ch}"][data-i="${f.dataset.i}"]` : f.dataset.g ? `[data-g="${f.dataset.g}"]` : null);
  const h = location.hash.split('/');
  if (h[1] === 'nouveau') vNouveau(); else if ((h[1] === 'voir' || h[1] === 's') && ro) vConcours(ro); else if (h[1] === 'c') { const c = lire(h[2]); if (c) vConcours(c); else location.hash = '#/'; } else if (!h[1]) vAccueil();
  if (cle) { const n = vue.querySelector(cle); if (n) n.focus({ preventScroll: true }); }
}
document.addEventListener('click', async ev => {
  const p = ev.target.closest('[data-pas]');
  if (p) { ev.preventDefault(); const i = p.parentElement.querySelector('input'), d = i.value === '' ? 0 : Number(i.value); const st = +i.max >= 1000 && !i.id && (+i.value >= 100 || i.dataset.ch === 'o.objectif') ? 50 : 1; i.value = Math.max(+i.min, Math.min(+i.max, d + st * p.dataset.pas)); i.dispatchEvent(new Event('change', { bubbles: true })); return; }
  const b = ev.target.closest('[data-a]'); if (!b || b.disabled) return;
  const f = A[b.dataset.a]; if (!f) return;
  try { const r = await f(b.dataset.x, b); if (r !== false) redessiner(); } catch (e) { toast(e.message); }
});
/* Un lien de l'appli collé à la place du code s'ouvre ici même : une appli posée sur l'écran d'accueil n'a pas de barre d'adresse. */
function lienColle(t) { const m = /#\/(lieu\/[a-z0-9]{2,40}\/[\w-]{20,100}|s\/[a-z0-9]{6})(?![\w-])/i.exec(t); if (!m) return false; if (location.hash === '#/' + m[1]) route(); else location.hash = '#/' + m[1]; return true; }
document.addEventListener('paste', ev => { if (ev.target.id === 'code' && lienColle(ev.clipboardData ? ev.clipboardData.getData('text') : '')) ev.preventDefault(); });
document.addEventListener('submit', ev => {
  const f = ev.target.dataset.f; if (!f) return; ev.preventDefault();
  if (f === 'patron' || f === 'mdp') { envoiMdp(f, ev.target); return; }
  if (f === 'retrouver') { const b = ev.target.querySelector('.pri'); b.disabled = true; b.textContent = 'Recherche…'; $('#serr').textContent = ''; S.retrouver($('#cs').value).then(() => { dlg.close(); route(); toast('Vos parties sont revenues.'); }, e => { b.disabled = false; b.textContent = 'Retrouver'; $('#serr').textContent = e.message; }); return; }
  if (f === 'lot') { B.poserRecompense(T.lieu, $('#lot').value); dlg.close(); vTableau(); return; }
  if (f === 'suivre') { if (lienColle($('#code').value)) return; const v = $('#code').value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (v.length !== 6) { toast('Le code a 6 lettres ou chiffres.'); return; } if (location.hash === '#/s/' + v) route(); else location.hash = '#/s/' + v; }
  else if (f === 'ajout' || f === 'inscrire') {
    let x; try { x = lireAjout(); } catch (e) { toast(e.message); return; }
    if (!x) return;
    if (f === 'ajout') { ajouterNoms([x]); if (D.tirage) D.c.participants = []; vNouveau(); }
    else { const c = courant(), d = dejaPris(c.participants, c, x); if (d) { toast(d + ' est déjà inscrit. Pour une autre personne, ajoutez une initiale.'); return; } changer(c, () => c.participants.push(nouvPart(x.nom, x.membres))); redessiner(); }
    $('#aj').focus();
  }
  else if (f === 'score') { const c = courant(), e = c.epreuves[epi], v = id => ($(id).value === '' ? NaN : Math.round(Number($(id).value))); try { changer(c, () => M.scorer(c, e, ev.target.dataset.x, v('#sa'), v('#sb')), 'Score enregistré.'); try { localStorage.removeItem(PRE.replace('concours', 'marque') + ev.target.dataset.x); } catch (y) {} dlg.close(); redessiner(); } catch (x) { $('#serr').textContent = x.message; } }
});
vue.addEventListener('keydown', ev => { const t = ev.target; if (ev.key !== 'Enter' || ev.defaultPrevented || !t.dataset || t.dataset.eq === undefined) return; const n = vue.querySelector(`[data-eq="${+t.dataset.eq + 1}"]`); if (n && t.value.trim()) { ev.preventDefault(); n.focus(); } });
vue.addEventListener('joueur', ev => { const t = ev.target, n = t.dataset.eq !== undefined && vue.querySelector(`[data-eq="${+t.dataset.eq + 1}"]`); if (n) n.focus(); else if (t.form && t.form.dataset.f === 'ajout' && t.dataset.eq === undefined) t.form.requestSubmit(); });
vue.addEventListener('change', async ev => {
  const t = ev.target, d = t.dataset, c = courant(), k = c || (D && D.c);
  if (t.id === 'fic') { try { const x = M.assainir(JSON.parse(await t.files[0].text())); if (lire(x.id)) x.id = M.uid(); garder(x); location.hash = '#/c/' + x.id; } catch (e) { toast('Ce fichier n’est pas une sauvegarde de concours.'); } return; }
  const faire = f => { if (c) changer(c, f); else f(); };
  if (t.id === 'nb') { D.nb = Math.max(0, Math.min(400, Math.round(+t.value) || 0)); vNouveau(); return; }
  if (d.t) { T[d.t] = t.value; vTableau(); return; }
  if ('suivi' in d) { faire(() => { if (t.checked) delete k.suivi; else k.suivi = false; }); return; }
  if (d.ch) { const e = k.epreuves[+d.i]; if (d.ch === 'e.taille') { const P = J.tailles(e); t.value = Math.max(Math.min(...P), Math.min(Math.max(...P), +t.value || 1)); } faire(() => { poserChamp(e, t); if (c) M.maj(c); else D.touche[e.id] = 1; }); redessiner(true); }
  else if (d.c) { faire(() => { k[d.c] = d.c === 'nom' ? t.value.trim() || 'Concours' : t.value; }); if (c) redessiner(); }
  else if (d.g) { faire(() => { k.general[d.g] = t.value; }); redessiner(true); }
  else if (d.nom) { const L = c ? c.participants : D.tirage ? D.seuls : D.c.participants, p = L.find(x => x.id === d.nom); if (p && t.value.trim()) { faire(() => { const m = B.couper(t.value), cx = c || D.c; if (gens(cx) === 'équipe' && !D_tir() && m.length === cx.taille && (!p.membres || !p.membres.length || p.membres.join(' & ') === p.nom)) p.membres = m; p.nom = t.value.trim(); }); if (!c && D.tirage) D.c.participants = []; } else if (p) t.value = p.nom; }
  else if (d.place) { const e = c.epreuves[epi], v = Number(t.value); faire(() => { if (t.value === '' || !Number.isFinite(v)) delete e.places[d.place]; else e.places[d.place] = v; }); const y = [...vue.querySelectorAll('[data-place]')].map(x => x.dataset.place), sx = y.indexOf(document.activeElement && document.activeElement.dataset.place); redessiner(); if (sx >= 0) { const z = vue.querySelectorAll('[data-place]')[sx]; z.focus(); z.select(); } }
});
vue.addEventListener('toggle', ev => { const o = ev.target.dataset && ev.target.dataset.o; if (o) ev.target.open ? ouverts.add(o) : ouverts.delete(o); }, true);
window.addEventListener('storage', ev => { if (!ev.key || !ev.key.startsWith(PRE)) return; if (tv) dessineTV(); else if (!dlg.open && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) redessiner(); });
document.addEventListener('keydown', ev => { if (!tv) return; if (ev.key === 'ArrowRight') A.tv(1); else if (ev.key === 'ArrowLeft') A.tv(-1); else if (ev.key === 'Escape') A['tv-fin'](); });
let sonne = {};
setInterval(() => {
  if (tv) return; const c = courant(); if (!c || ro) return;
  c.epreuves.forEach((e, i) => { if (!e.chrono || !e.chrono.fin) return; const el = i === epi && vue.querySelector('[data-chr]'); if (el) el.textContent = chronoTxt(e); const k = e.id + e.chrono.fin; if (Date.now() >= e.chrono.fin && Date.now() - e.chrono.fin < 5000 && !sonne[k]) { sonne[k] = 1; toast(M.nomEpreuve(e) + ' : temps écoulé. Finissez ' + (e.jeu === 'petanque' ? 'la mène en cours.' : e.jeu === 'belote' ? 'la donne en cours.' : 'le tour en cours.')); if (son) [0, .4, .8].forEach(d => { const o = son.createOscillator(), g = son.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(.3, son.currentTime + d); g.gain.exponentialRampToValueAtTime(.001, son.currentTime + d + .35); o.connect(g).connect(son.destination); o.start(son.currentTime + d); o.stop(son.currentTime + d + .36); }); } });
}, 500);

function route() {
  finTV(); if (dlg.open) dlg.close(); ro = null; if (suivi) { clearInterval(suivi.h); suivi = null; } $('#toast').classList.contains('on') || 0;
  const h = location.hash.split('/'), r = h[1] || ''; document.body.dataset.r = r;
  document.querySelectorAll('[data-n]').forEach(a => { if ((a.dataset.n || '') === ({ c: '', m: '', s: '', voir: '', marque: '' }[r] ?? r)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  if (r === 'nouveau') { if (h[2]) depart(h[2], h[3]); vNouveau(); const v = h[2] && D.n === 1 && D.c.epreuves.length && $('#variantes'); if (v) { v.scrollIntoView(); return; } } else if (r === 'c') { const c = lire(h[2]); if (!c) { location.hash = '#/'; return; } vConcours(c); }
  else if (r === 'secours') { history.replaceState(null, '', '#/'); vAccueil(); dlgSecours(); }
  else if (r === 'tv') vTV(h[2]); else if (r === 's') vSuivi(h[2], h[3] === 'tv'); else if (r === 'tableau') { vTableau(); } else if (r === 'tableau-tv') { const id = 'bar'; ouvrirTV(() => pagesTableau(B.voiler(B.vue(id)), B.lieu(id).nom, B.lieu(id).code), '#/tableau', () => null); } else if (r === 'carte') { location.replace('#/tableau'); return; } else if (r === 'lieu') vActiver(h[2], h[3]); else if (r === 'regles') vRegles(h[2]); else if (r === 'marque') vLibre(h[2], h[3]); else if (r === 'voir') vVoir(h[2] || '');
  else if (r === 'm') { const c = lire(h[2]), e = c && c.epreuves.find(x => x.id === h[3]), m = e && e.matchs.find(x => x.id === h[4]); if (m && m.a && m.b && !m.ex) vMarque(c, e, m); else { location.hash = '#/'; return; } }
  else vAccueil();
  scrollTo(0, 0);
}
async function vActiver(id, cle) {
  history.replaceState(null, '', location.pathname + '#/tableau'); vue.innerHTML = '<p>Un instant…</p>';
  if (id === 'bar' && (B.lieu('bar') || {}).role === 'master' && B.lieu('bar').mdp) { T.lieu = 'bar'; vTableau(); return; }
  try { const l = await B.activer(String(id), String(cle)); T.lieu = l.id; vTableau(); if (id === 'bar' && l.mdp === false) dlgMdp(); else toast('Vous gérez maintenant le tableau « ' + l.nom + ' » sur cet appareil.'); } catch (e) { if (id === 'bar' && e.statut === 403) { T.lieu = 'bar'; vTableau(); dlgPatron(); return; } vue.innerHTML = `<h1>Lien d’accès refusé</h1><p>${esc(e.message)}</p><div class="rang"><a class="b" href="#/">Accueil</a></div>`; }
}
document.addEventListener('change', e => { if ('montrer' in e.target.dataset) e.target.form.querySelectorAll('#m0,#m1,#m2').forEach(i => { i.type = e.target.checked ? 'text' : 'password'; }); });
B.ecouter(() => { if (tv) dessineTV(); else if (location.hash.startsWith('#/tableau') && !dlg.open && !/INPUT|SELECT/.test(document.activeElement.tagName)) vTableau(); });
S.ecouter(ch => { if (dlg.open || tv || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return; const h = location.hash.split('/')[1]; if (!h) { if (ch) vAccueil(); else { const z = $('#sauve'); if (z) z.outerHTML = blocSauve(); else if (S.etat().code) vAccueil(); } } else if (ch && (h === 'c' || h === 'tableau')) redessinerTout(h); });
const redessinerTout = h => (h === 'tableau' ? vTableau() : redessiner());
B.demarrer(lire);
let avant = location.hash;
window.addEventListener('hashchange', () => { const id = h => (/^#\/(c|m|tv|s)\//.test(h) ? h.split('/')[2] : ''); if (id(avant) !== id(location.hash)) { epi = 0; onglet = 'matchs'; annul = []; } avant = location.hash; route(); });
route();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
