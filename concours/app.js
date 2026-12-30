/* Écrans de l'appli concours. Tout est enregistré sur l'appareil (localStorage). */
(function () {
const M = window.Moteur, J = window.Jeux, esc = window.Marque.esc;
const $ = s => document.querySelector(s), vue = $('#vue'), dlg = $('#dlg');
const plur = (n, s, p) => n + ' ' + (n > 1 ? p || s + 's' : s);
const min2 = n => String(n).padStart(2, '0');

const IC = {
  petanque: '<circle cx="19" cy="31" r="14" fill="#8d99a6"/><path d="M7 26a26 26 0 0 0 24 0M6 33a28 28 0 0 0 26 0" stroke="#5b6773" stroke-width="2" fill="none"/><circle cx="37" cy="37" r="11" fill="#b9c2cb"/><path d="M28 34a20 20 0 0 0 18 0" stroke="#7d8893" stroke-width="2" fill="none"/><circle cx="39" cy="14" r="6" fill="#f0a02c"/>',
  belote: '<rect x="6" y="9" width="24" height="34" rx="4" fill="#fff" stroke="#1d6b46" stroke-width="2.5" transform="rotate(-10 18 26)"/><rect x="21" y="9" width="24" height="34" rx="4" fill="#fff" stroke="#1d6b46" stroke-width="2.5" transform="rotate(8 33 26)"/><path d="M33 34c-8-6-9-9-9-11.500a4.500 4.500 0 0 1 9-1.500 4.500 4.500 0 0 1 9 1.500c0 2.500-1 5.500-9 11.500z" fill="#c91a1a"/>',
  flechettes: '<circle cx="26" cy="26" r="22" fill="#2b0a07"/><circle cx="26" cy="26" r="17" fill="#fde9ac"/><circle cx="26" cy="26" r="12" fill="#1d6b46"/><circle cx="26" cy="26" r="7.500" fill="#fde9ac"/><circle cx="26" cy="26" r="4" fill="#d81e1e"/><path d="M26 26 44 8" stroke="#8d99a6" stroke-width="3"/><path d="m40 5 7 0 0 7-6 2-3-3z" fill="#e39a2d"/>',
  autre: '<path d="M14 8h24v10a12 12 0 0 1-24 0z" fill="#e0a030"/><path d="M14 11H6c0 8 3 12 9 13M38 11h8c0 8-3 12-9 13" stroke="#e0a030" stroke-width="3.500" fill="none"/><path d="M23 30h6v7h-6zM16 37h20v7H16z" fill="#a85d0c"/>',
  poker: '<circle cx="26" cy="26" r="22" fill="#7a0104"/><circle cx="26" cy="26" r="22" fill="none" stroke="#fde9ac" stroke-width="6" stroke-dasharray="9 8.300"/><circle cx="26" cy="26" r="14" fill="#fde9ac"/><path d="M26 16c6 6 8 8 8 11.500a4.200 4.200 0 0 1-7 2.500l1.500 5h-5l1.500-5a4.200 4.200 0 0 1-7-2.500C18 24 20 22 26 16z" fill="#2b0a07"/>'
};
const ico = j => `<svg viewBox="0 0 52 52" aria-hidden="true">${IC[j]}</svg>`;
const couleur = e => J.JEUX[e.jeu].couleur;

/* ---------- enregistrement ---------- */
const PRE = 'monjaux-concours:';
let vus = {}, annul = [], refus = false;
function lireTout() { const L = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(PRE)) try { L.push(JSON.parse(localStorage.getItem(k))); } catch (e) {} } } catch (e) {} return L.sort((a, b) => b.cree - a.cree); }
function lire(id) { try { const s = localStorage.getItem(PRE + id); if (s) return JSON.parse(s); } catch (e) {} return vus[id] || null; }
function garder(c) { vus[c.id] = c; try { localStorage.setItem(PRE + c.id, JSON.stringify(c)); } catch (e) { if (!refus) { refus = true; toast('Enregistrement impossible sur cet appareil. Gardez cette page ouverte.'); } } }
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
async function confirmer(titre, texte, oui, danger) {
  return new Promise(res => {
    dlg.innerHTML = `<form method="dialog" class="dlg"><h2>${esc(titre)}</h2><p>${esc(texte)}</p><div class="rang"><button class="b ${danger ? 'danger' : 'pri'}" value="oui">${esc(oui)}</button><button class="b" value="">Non, revenir</button></div></form>`;
    dlg.onclose = () => { dlg.onclose = null; res(dlg.returnValue === 'oui'); }; dlg.returnValue = ''; dlg.showModal();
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
  return J.CHAMPS.filter(f => (!groupe || f.g === groupe) && (!f.si || f.si(e.p, ctx(c)))).map(f => champ(f, e.p[f.k], `data-ch="p.${f.k}" data-i="${i}"`, e, e.lance && f.v)).join('');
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
  const L = lireTout();
  vue.innerHTML = `
  <section class="accueil"><div><h1>On fait un concours ?</h1><p>Choisissez les jeux, tapez les noms, lancez le tirage. L’appli s’occupe des matchs, des scores et du classement.</p><a class="b pri xl" href="#/nouveau">Créer un concours</a></div><img src="../logo.webp" alt="" width="240" height="228"></section>
  ${L.length ? `<section class="pile"><h2>Vos concours</h2><ul class="liste">${L.map(c => { const f = c.epreuves.every(e => M.etape(c, e) === 'fini'), l = c.epreuves.some(e => e.lance); return `<li><a class="conc" href="#/c/${esc(c.id)}"><b>${esc(c.nom)}</b><span class="soft">${esc(c.epreuves.map(M.nomEpreuve).join(' + '))}, ${plur(M.actifs(c).length, gens(c))}</span><span class="puce ${l && !f ? 'vert' : ''} pousse">${f ? 'Terminé' : l ? 'En cours' : 'Inscriptions'}</span></a></li>`; }).join('')}</ul></section>` : ''}
  <section class="pile"><h2>Compter une partie</h2><p class="soft">Sans concours, juste pour marquer les points.</p><div class="jeux">
    ${[['petanque', 'doublette', 'Pétanque', 'Mène par mène'], ['belote', 'classique', 'Belote', 'Donne par donne'], ['belote', 'coinche', 'Coinche', 'Avec les contrats'], ['flechettes', '501', '501', 'Le compte à rebours'], ['flechettes', '301', '301', 'Pour débuter'], ['flechettes', 'cricket', 'Cricket', 'Du 15 au 20 et le centre']].map(([j, v, n, t]) => `<a class="jeu" style="--jeu:${J.JEUX[j].couleur}" href="#/marque/${j}/${v}">${ico(j)}<b>${n}</b><span>${t}</span></a>`).join('')}
    <a class="jeu" style="--jeu:#7a0104" href="poker.html">${ico('poker')}<b>Poker</b><span>Horloge, blindes et tables</span></a></div></section>
  <section class="rang"><button class="b" data-a="importer">Ouvrir une sauvegarde</button><a class="b" href="#/regles">Lire les règles</a><input type="file" id="fic" accept=".json,application/json" hidden></section>
  <p class="soft petit">Vos concours restent enregistrés sur cet appareil. Rien n’est envoyé sur internet.</p>`;
}

/* ---------- création ---------- */
let D = null;
const neuf = () => { const c = M.nouveauConcours(''); c.nom = ''; return { n: 1, c, tirage: false, seuls: [], simul: false, touche: {}, err: '' }; };
const seule = c => c.taille === 1;
function conseil(i) { const e = D.c.epreuves[i]; Object.assign(e.p, M.conseiller(D.c, e, Math.max(2, M.actifs(D.c).length))); }
function tailleAuto() { const d = D.c.epreuves.filter(e => e.p.format !== 'place'); D.c.taille = Math.max(1, ...d.map(e => e.taille)); }
function vNouveau() {
  if (!D) D = neuf();
  const c = D.c, tete = `<div class="pile"><h1>Nouveau concours</h1><ol class="etapes">${['Les jeux', 'Les inscrits', 'La formule'].map((t, i) => `<li class="${D.n === i + 1 ? 'on' : D.n > i + 1 ? 'fait' : ''}">${t}</li>`).join('')}</ol></div>`;
  const pied = (t, ok) => `<div class="pile"><p class="err" role="alert">${esc(D.err)}</p><div class="rang">${D.n > 1 ? '<button class="b" data-a="prec">Retour</button>' : ''}${ok || `<button class="b pri xl" data-a="suiv">${t}</button>`}</div></div>`;
  if (D.n === 1) {
    vue.innerHTML = tete + `<section class="pile"><h2>À quoi joue-t-on ?</h2><p class="soft">Un seul jeu, ou plusieurs pour un concours jumelé avec un classement général.</p><div class="jeux">${Object.keys(J.JEUX).map(k => `<button class="jeu" style="--jeu:${J.JEUX[k].couleur}" data-a="jeu" data-x="${k}" aria-pressed="${c.epreuves.some(e => e.jeu === k)}">${ico(k)}<b>${J.JEUX[k].nom}</b><span>${{ petanque: 'Doublette, triplette, provençal…', belote: 'Classique, coinche, à annonces…', flechettes: '301, 501, cricket, killer…', autre: 'Baby-foot, tarot, billard, quiz…' }[k]}</span></button>`).join('')}</div></section>
    ${c.epreuves.length > 1 ? `<p class="carte"><b>Concours jumelé.</b> Les mêmes ${M.estTournante(c) ? 'joueurs font' : 'équipes font'} les ${c.epreuves.length} épreuves, et l’appli additionne tout.</p>` : ''}
    ${c.epreuves.map((e, i) => `<section class="pile" style="--jeu:${couleur(e)}"><div class="rang"><h2>${esc(J.JEUX[e.jeu].nom)}, quelle variante ?</h2>${c.epreuves.length > 1 ? `<button class="b lien pousse" data-a="oter" data-x="${i}">Retirer</button>` : ''}</div><div class="choix">${Object.entries(J.JEUX[e.jeu].variantes).map(([k, v]) => `<button class="ch" data-a="variante" data-i="${i}" data-x="${k}" aria-pressed="${e.variante === k}"><b>${esc(v.nom)}</b><span>${esc(v.aide)}</span></button>`).join('')}</div>${c.epreuves.findLastIndex(x => x.jeu === e.jeu) === i ? `<div><button class="b lien" data-a="doubler" data-x="${e.jeu}">Ajouter une autre épreuve : ${esc(J.JEUX[e.jeu].nom.toLowerCase())}</button></div>` : ''}</section>`).join('')}` + pied('Continuer');
  } else if (D.n === 2) {
    const L = D.tirage ? D.seuls : c.participants, qui = D.tirage || M.estTournante(c) || seule(c) ? 'joueur' : 'équipe';
    const modes = seule(c) ? '' : `<div class="choix">${[['equipes', 'Les équipes sont déjà faites', 'Vous tapez le nom de chaque équipe.'], ['tirage', 'Tirer les équipes au sort', 'Vous tapez les joueurs, l’appli forme les équipes.'], ['tournante', 'Changer d’équipe à chaque partie', 'La mêlée : chacun joue pour soi, avec des partenaires différents.']].map(([k, t, a]) => `<button class="ch" data-a="mode" data-x="${k}" aria-pressed="${(D.tirage ? 'tirage' : c.mode) === k}"><b>${t}</b><span>${a}</span></button>`).join('')}</div>`;
    vue.innerHTML = tete + `<section class="pile"><h2>Qui joue ?</h2><div class="rang"><span><b>On joue</b></span><div class="seg">${[[1, 'Seul'], [2, 'À 2'], [3, 'À 3'], [4, 'À 4']].map(([n, t]) => `<button data-a="taille" data-x="${n}" aria-pressed="${c.taille === n}">${t}</button>`).join('')}</div></div>${modes}</section>
    <section class="pile"><h2>${plur(L.length, qui)}</h2>
      <form class="ajout" data-f="ajout"><input type="text" id="aj" maxlength="80" autocomplete="off" enterkeyhint="done" placeholder="${qui === 'joueur' ? 'Prénom du joueur' : 'Nom de l’équipe, ou Paul et Léa'}" aria-label="Nom à ajouter"><button class="b pri">Ajouter</button></form>
      ${listeNoms(L, true)}
      ${D.tirage ? `<div class="rang"><button class="b" data-a="tirer" ${D.seuls.length < c.taille * 2 ? 'disabled' : ''}>${c.participants.length ? 'Refaire le tirage' : 'Tirer les équipes au sort'}</button></div>${c.participants.length ? `<div class="carte"><b>${plur(c.participants.length, 'équipe')}</b><ol>${c.participants.map(p => `<li>${esc(p.nom)}</li>`).join('')}</ol></div>` : ''}` : ''}
      <details><summary>Aller plus vite</summary><div class="pile"><label><span class="lab">Coller une liste, un nom par ligne</span><textarea id="coller" rows="4"></textarea></label><div class="rang"><button class="b" data-a="coller">Ajouter la liste</button></div><div class="rang"><span>Ou des noms provisoires :</span>${[8, 12, 16, 24, 32].map(n => `<button class="b" data-a="numeros" data-x="${n}">${n}</button>`).join('')}</div></div></details>
    </section>` + pied('Continuer');
  } else {
    const n = M.actifs(c).length;
    vue.innerHTML = tete + `<section class="champs"><label><span class="lab">Nom du concours</span><input type="text" maxlength="80" data-c="nom" value="${esc(c.nom)}"></label><label><span class="lab">Date</span><input type="date" data-c="date" value="${esc(c.date)}"></label></section>
    ${c.epreuves.map((e, i) => { const con = M.conseiller(c, e, n).format; return `<section class="pile carte" style="--jeu:${couleur(e)}"><div class="rang"><h2>${esc(M.nomEpreuve(e))}</h2><span class="puce jeu-c">${esc(M.nomVariante(e))}</span></div><div class="choix">${formats(c, e).map(k => `<button class="ch" data-a="format" data-i="${i}" data-x="${k}" aria-pressed="${e.p.format === k}"><b>${J.FORMATS[k].nom}</b><span>${J.FORMATS[k].aide}</span>${k === con ? '<span class="puce">Conseillé</span>' : ''}</button>`).join('')}</div><div class="champs">${champsEpreuve(c, e, i, 's')}</div>${estime(c, e, n) ? `<p><b>Au programme :</b> ${estime(c, e, n)}.</p>` : ''}${reglages(c, e, i)}</section>`; }).join('')}
    ${c.epreuves.length > 1 ? `<section class="pile carte"><h2>Le jumelage</h2><div class="choix">${[['', 'Une épreuve après l’autre', 'On finit la première, puis on lance la suivante.'], ['1', 'Toutes en même temps', 'L’appli répartit les équipes entre les jeux, sans jamais appeler la même deux fois.']].map(([k, t, a]) => `<button class="ch" data-a="simul" data-x="${k}" aria-pressed="${!!k === D.simul}"><b>${t}</b><span>${a}</span></button>`).join('')}</div>${generalChamps(c)}</section>` : ''}` + pied('', `<button class="b pri xl" data-a="creer" data-x="1">Lancer le tirage</button><button class="b" data-a="creer">Enregistrer, lancer plus tard</button>`);
  }
}
const formats = (c, e) => (J.JEUX[e.jeu].variantes[e.variante].format === 'place' ? ['place'] : M.estTournante(c) && e.taille > 1 ? ['rondes', 'place'] : ['rondes', 'poules', 'elimination', 'championnat', 'place']);
const ouverts = new Set();
function reglages(c, e, i) {
  const a = champsEpreuve(c, e, i, 'a'), o = champsOptions(e, i);
  return `<details data-o="${e.id}" ${ouverts.has(e.id) ? 'open' : ''}><summary>Tous les réglages</summary><div class="pile"><div class="champs"><label><span class="lab">Nom de l’épreuve</span><input type="text" maxlength="60" data-ch="e.nom" data-i="${i}" value="${esc(e.nom)}" placeholder="${esc(M.nomEpreuve({ ...e, nom: '' }))}"></label>${M.estTournante(c) && !e.lance && e.p.format !== 'place' ? `<label><span class="lab">Joueurs par équipe</span>${pas(`data-ch="e.taille" data-i="${i}"`, e.taille, 1, 4, 'Joueurs par équipe')}</label>` : ''}${a}</div>${o ? `<h3>Règles du jeu</h3><div class="champs">${o}</div>` : ''}</div></details>`;
}
function generalChamps(c) {
  return `<div class="champs"><label><span class="lab">Comment compter le général ?</span><select data-g="bareme">${[['place', 'Selon la place dans chaque épreuve'], ['victoires', 'Selon le nombre de victoires'], ['perso', 'Avec mon barème']].map(([k, t]) => `<option value="${k}" ${c.general.bareme === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>${c.general.bareme === 'perso' ? `<label><span class="lab">Points du 1er, 2e, 3e…</span><input type="text" data-g="perso" maxlength="200" value="${esc(c.general.perso)}"></label>` : ''}${c.epreuves.map((e, i) => `<label><span class="lab">Coefficient ${esc(M.nomEpreuve(e))}</span>${pas(`data-ch="e.coef" data-i="${i}"`, e.coef, 0, 100, 'Coefficient')}</label>`).join('')}</div>${c.general.bareme === 'place' ? `<p class="soft petit">Avec ${plur(c.participants.length, gens(c))} : la première marque ${c.participants.length} points, la dernière 1 point.</p>` : ''}`;
}
function listeNoms(L, edit) {
  return `<ol class="noms">${L.map((p, i) => `<li class="${p.out ? 'out' : ''}"><span class="n">${i + 1}</span><input type="text" maxlength="80" data-nom="${esc(p.id)}" value="${esc(p.nom)}" aria-label="Nom ${i + 1}"><button class="ic ${p.tete ? 'on' : ''}" data-a="tete" data-x="${esc(p.id)}" aria-pressed="${!!p.tete}" title="Tête de série : séparée des autres au tirage" aria-label="Tête de série">${p.tete ? '★' : '☆'}</button>${p.out ? `<button class="ic" data-a="revient" data-x="${esc(p.id)}" title="Réintégrer" aria-label="Réintégrer">↩</button>` : `<button class="ic" data-a="retirer" data-x="${esc(p.id)}" title="Retirer" aria-label="Retirer">✕</button>`}</li>`).join('')}</ol>`;
}
const nouvPart = n => ({ id: M.uid(), nom: n.trim().slice(0, 80) });
function ajouterNoms(L) {
  const t = D.tirage ? D.seuls : D.c.participants, deja = new Set(t.map(p => p.nom.toLowerCase())); let k = 0;
  L.map(x => x.trim()).filter(Boolean).forEach(x => { if (deja.has(x.toLowerCase())) { k++; return; } if (t.length < 400) { t.push(nouvPart(x)); deja.add(x.toLowerCase()); } });
  D.err = k ? 'Déjà dans la liste : ' + plur(k, 'nom') + ' ignoré' + (k > 1 ? 's' : '') + '.' : '';
}
function tirerEquipes() {
  const t = D.c.taille, s = M.melanger(D.seuls), n = Math.floor(s.length / t), eq = Array.from({ length: n }, () => []);
  s.forEach((p, i) => eq[i % n].push(p.nom));
  D.c.participants = eq.map(q => nouvPart(q.join(' & ')));
}

/* ---------- concours ---------- */
let onglet = 'matchs', epi = 0, ro = null;
const courant = () => { const h = location.hash.split('/'); return ro || (h[1] === 'c' ? lire(h[2]) : null); };
function vConcours(c) {
  if (epi !== 'g') { if (!c.epreuves[epi]) epi = 0; } else if (c.epreuves.length < 2) epi = 0;
  const e = epi === 'g' ? null : c.epreuves[epi];
  const L = e ? [['matchs', e.p.format === 'place' ? 'Résultats' : 'Matchs'], ...(e.p.format === 'place' ? [] : [['classement', 'Classement']]), ['inscrits', gens(c) === 'joueur' ? 'Joueurs' : 'Équipes'], ...(ro ? [] : [['reglages', 'Réglages']])] : [];
  if (e && !L.some(x => x[0] === onglet)) onglet = 'matchs';
  vue.innerHTML = `<div class="pile" style="--jeu:${e ? couleur(e) : '#7a0104'}">
    <div class="rang"><div><h1>${esc(c.nom)}</h1><p class="soft">${esc(dateFr(c.date))}, ${plur(M.actifs(c).length, gens(c))}</p></div>
    <div class="rang pousse non-imp">${ro ? '<button class="b pri" data-a="copier-ro">Garder sur cet appareil</button>' : `<a class="b" href="#/tv/${esc(c.id)}">Grand écran</a><button class="b" data-a="partager">Envoyer</button><button class="b" data-a="plus">Plus</button>`}</div></div>
    ${ro ? '<p class="carte">Résultats envoyés par l’organisateur, à l’heure de l’envoi. Demandez-lui un nouveau lien pour voir la suite.</p>' : ''}
    ${c.epreuves.length > 1 ? `<div class="ongl ep" role="tablist" aria-label="Épreuves">${c.epreuves.map((x, i) => `<button role="tab" style="--jeu:${couleur(x)}" data-a="ep" data-x="${i}" aria-selected="${epi === i}">${esc(M.nomEpreuve(x))}</button>`).join('')}<button role="tab" data-a="ep" data-x="g" aria-selected="${epi === 'g'}">Classement général</button></div>` : ''}
    ${e ? `${suite(c, e)}<div class="ongl" role="tablist">${L.map(([k, t]) => `<button role="tab" data-a="onglet" data-x="${k}" aria-selected="${onglet === k}">${t}</button>`).join('')}</div>${{ matchs: tMatchs, classement: tClassement, inscrits: tInscrits, reglages: tReglages }[onglet](c, e)}` : tGeneral(c)}
  </div>`;
}
function suite(c, e) {
  const s = M.etape(c, e), n = M.actifs(c).length, r = M.reste(e), dispo = e.matchs.filter(m => m.lieu).length, j = J.JEUX[e.jeu];
  const bloc = (t, d, b, x, cls) => `<section class="suite ${cls || ''}"><div><b>${t}</b><span>${d}</span></div>${b && !ro ? `<button class="b" data-a="${x || 'avancer'}">${b}</button>` : ''}</section>`;
  if (s === 'attente') return bloc(n < 2 ? 'Ajoutez les inscrits' : 'Prêt à démarrer', esc(J.FORMATS[e.p.format].nom) + (estime(c, e, n) ? ' : ' + estime(c, e, n) : '') + '.', n < 2 ? '' : e.p.format === 'place' ? 'Démarrer' : 'Lancer le tirage');
  if (s === 'scores') return bloc(`Il reste ${plur(r, 'score')} à noter`, dispo ? `Touchez un match terminé pour noter son score. ${plur(dispo, 'match', 'matchs')} en cours.` : `Les ${gens(c)}s jouent une autre épreuve, leurs matchs arrivent ensuite.`) + chrono(e);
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
const tableRangs = (c, L, t, f) => (L.length ? `<div class="tab"><table><thead><tr><th>Place</th><th>Nom</th>${t ? `<th>${t}</th>` : ''}</tr></thead><tbody>${L.map(l => `<tr><td>${l.rang}</td><td>${esc(nomDe(c, l.id))}</td>${t ? `<td class="fort">${f(l)}</td>` : ''}</tr>`).join('')}</tbody></table></div>` : '');
function tableClassement(c, e, L, q) {
  const pts = e.p.classement === 'points', nul = e.p.nul;
  return `<div class="tab"><table><thead><tr><th>Place</th><th>${gens(c) === 'joueur' ? 'Joueur' : 'Équipe'}</th>${pts ? '<th>Points</th>' : ''}<th>Gagnés</th>${nul ? '<th class="opt">Nuls</th>' : ''}<th class="opt">Joués</th>${pts ? '' : '<th class="opt">Pour</th>'}<th class="opt">Contre</th><th>Différence</th></tr></thead><tbody>${L.map(l => `<tr class="${q && l.rang <= q ? 'q' : ''}"><td>${l.rang}</td><td>${esc(nomDe(c, l.id))}</td>${pts ? `<td class="fort">${l.pour}</td>` : ''}<td class="${pts ? '' : 'fort'}">${l.v}</td>${nul ? `<td class="opt">${l.n}</td>` : ''}<td class="opt">${l.j}</td>${pts ? '' : `<td class="opt">${l.pour}</td>`}<td class="opt">${l.contre}</td><td>${l.diff > 0 ? '+' : ''}${l.diff}</td></tr>`).join('')}</tbody></table></div>`;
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
  return `${fini ? `<section class="suite fin"><div><b>Bravo ${L.filter(l => l.rang === 1).map(l => esc(nomDe(c, l.id))).join(' et ')} !</b><span>Le concours jumelé est terminé.</span></div></section>${podium(c, L)}` : ''}<section class="pile"><h2>Classement général${fini ? '' : ' provisoire'}</h2>${joue ? `<div class="tab"><table><thead><tr><th>Place</th><th>Nom</th><th>Total</th>${ep.map(e => `<th>${esc(M.nomEpreuve(e))}${e.coef !== 1 ? ' ×' + esc(e.coef) : ''}</th>`).join('')}</tr></thead><tbody>${L.map(l => `<tr><td>${l.rang}</td><td>${esc(nomDe(c, l.id))}</td><td class="fort">${l.total}</td>${ep.map(e => `<td>${l.par[e.id] === undefined ? '–' : l.par[e.id]}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '<p>Lancez une première épreuve pour voir le classement.</p>'}</section>${ro ? '' : `<details class="carte non-imp" data-o="gen" ${ouverts.has('gen') ? 'open' : ''}><summary>Changer la façon de compter</summary>${generalChamps(c)}</details>`}`;
}
function tInscrits(c, e) {
  const lance = c.epreuves.some(x => x.lance);
  if (ro) return `<ol>${c.participants.map(p => `<li>${esc(p.nom)}</li>`).join('')}</ol>`;
  return `<section class="pile"><h2>${plur(M.actifs(c).length, gens(c))}</h2>${lance ? `<p class="soft">${e.p.format === 'rondes' ? 'Un retardataire ajouté maintenant jouera à partir de la prochaine partie.' : 'Un retardataire ajouté maintenant jouera à la prochaine épreuve.'} Un forfait garde ses résultats mais n’est plus tiré au sort.</p>` : ''}<form class="ajout" data-f="inscrire"><input type="text" id="aj" maxlength="80" autocomplete="off" placeholder="Ajouter ${genre(c).un}" aria-label="Nom à ajouter"><button class="b pri">Ajouter</button></form>${listeNoms(c.participants)}</section>`;
}
function tReglages(c, e) {
  const i = c.epreuves.indexOf(e);
  return `<section class="pile"><div class="champs"><label><span class="lab">Nom du concours</span><input type="text" maxlength="80" data-c="nom" value="${esc(c.nom)}"></label><label><span class="lab">Date</span><input type="date" data-c="date" value="${esc(c.date)}"></label></div><label><span class="lab">Les lots, affichés sur le grand écran</span><textarea data-c="lots" rows="3" maxlength="1000" placeholder="1er : un jambon">${esc(c.lots)}</textarea></label></section>
  <section class="pile carte"><h2>${esc(M.nomEpreuve(e))}</h2>${e.lance ? '<p class="soft">Le tirage est fait. Pour changer de formule, revenez en arrière depuis l’onglet Matchs.</p>' : `<div class="choix">${formats(c, e).map(k => `<button class="ch" data-a="format" data-i="${i}" data-x="${k}" aria-pressed="${e.p.format === k}"><b>${J.FORMATS[k].nom}</b><span>${J.FORMATS[k].aide}</span></button>`).join('')}</div>`}<div class="champs">${champsEpreuve(c, e, i, 's')}</div>${reglages(c, e, i)}</section>
  <section class="pile"><h2>Ajouter une épreuve</h2><p class="soft">Pour jumeler le concours avec un autre jeu, même en cours de route.</p><div class="rang">${Object.keys(J.JEUX).map(k => `<button class="b" data-a="ajout-ep" data-x="${k}">${J.JEUX[k].nom}</button>`).join('')}</div>${c.epreuves.length > 1 && !e.lance ? `<div><button class="b danger" data-a="oter-ep">Retirer « ${esc(M.nomEpreuve(e))} »</button></div>` : ''}</section>`;
}

/* ---------- score ---------- */
function dlgScore(c, e, m) {
  const ini = m.ok ? [m.sa, m.sb] : ['', ''], j = J.JEUX[e.jeu], cb = e.p.cible;
  dlg.innerHTML = `<form class="dlg" data-f="score" data-x="${esc(m.id)}" style="--jeu:${couleur(e)}"><h2>${m.ok ? 'Corriger le score' : 'Noter le score'}</h2><div class="duel">${['a', 'b'].map((k, i) => `<div><div class="nom">${esc(noms(c, m[k]))}</div>${pas(`id="s${k}"`, ini[i], 0, 99999, 'Score de ' + noms(c, m[k]))}${cb && cb <= 1000 ? `<div class="rap"><button type="button" data-a="rap" data-x="s${k}">Gagne ${cb > 100 ? '' : 'à ' + cb}</button></div>` : ''}</div>`).join('')}</div><p class="err" role="alert" id="serr"></p><button class="b pri xl">Enregistrer</button><div class="rang"><a class="b" href="#/m/${esc(c.id)}/${esc(e.id)}/${esc(m.id)}">Compter les points en direct</a>${m.ok ? '<button type="button" class="b danger" data-a="effacer">Effacer ce score</button>' : ''}<button type="button" class="b lien pousse" data-a="fermer">Fermer</button></div></form>`;
  dlg.showModal(); const x = $('#sa'); if (matchMedia('(pointer:fine)').matches) { x.focus(); x.select(); }
}
function vMarque(c, e, m) {
  vue.innerHTML = `<div class="rang"><a class="b" href="#/c/${esc(c.id)}">Retour aux matchs</a><h2>${esc(M.nomVariante(e))}${m.lieu ? ', ' + J.JEUX[e.jeu].lieu.toLowerCase() + ' ' + m.lieu : ''}</h2></div><div id="mq"></div>`;
  const k = PRE.replace('concours', 'marque') + m.id; let f = m.f || []; try { f = JSON.parse(localStorage.getItem(k)) || f; } catch (x) {}
  window.Marque.ouvrir($('#mq'), { type: M.feuilleDe(e), o: e.o, cible: e.p.cible, noms: [noms(c, m.a), noms(c, m.b)], couleur: couleur(e), f, change: x => { try { localStorage.setItem(k, JSON.stringify(x)); } catch (y) {} f = x; },
    fini: (a, b) => { const d = lire(c.id), ed = d.epreuves.find(x => x.id === e.id); try { changer(d, () => M.scorer(d, ed, m.id, a, b, f), 'Score enregistré : ' + a + ' à ' + b); try { localStorage.removeItem(k); } catch (y) {} epi = d.epreuves.indexOf(ed); onglet = 'matchs'; location.hash = '#/c/' + c.id; } catch (x) { toast(x.message); } } });
}
let libre = { noms: ['Nous', 'Eux'] };
function vLibre(jeu, v) {
  const js = Object.prototype.hasOwnProperty.call(J.JEUX, jeu) && J.JEUX[jeu]; if (!js || !Object.prototype.hasOwnProperty.call(js.variantes, v)) { location.hash = '#/'; return; }
  const e = M.nouvelleEpreuve(jeu, v), k = 'monjaux-libre:' + jeu + v; let s = {}; try { s = JSON.parse(localStorage.getItem(k)) || {}; } catch (x) {}
  libre = { noms: s.noms || ['Nous', 'Eux'], f: s.f || [], o: { ...e.o, ...s.o }, cible: s.cible || e.p.cible };
  const sauver = () => { try { localStorage.setItem(k, JSON.stringify(libre)); } catch (x) {} };
  const feuille = () => window.Marque.ouvrir($('#mq'), { type: M.feuilleDe(e), o: libre.o, cible: libre.cible, noms: libre.noms.map((n, i) => n || ['Nous', 'Eux'][i]), couleur: couleur(e), f: libre.f, libre: true, change: f => { libre.f = f; sauver(); } });
  const ed = () => ({ ...e, o: libre.o, p: { ...e.p, cible: libre.cible } });
  vue.innerHTML = `<div class="rang"><a class="b" href="#/">Accueil</a><h1>${esc(js.nom)}</h1></div><p class="soft">${esc(M.nomVariante(e))}. ${esc(js.variantes[v].aide)}.</p><div id="mq"></div><details class="carte"><summary>Noms et règles de la partie</summary><div class="champs"><label><span class="lab">Première équipe</span><input type="text" maxlength="40" data-l="0" value="${esc(libre.noms[0])}"></label><label><span class="lab">Deuxième équipe</span><input type="text" maxlength="40" data-l="1" value="${esc(libre.noms[1])}"></label>${jeu !== 'belote' ? champ(J.CHAMPS.find(x => x.k === 'cible'), libre.cible, 'data-ch="p.cible"', e) : ''}${champsOptions(ed(), 0)}</div></details><p><a href="#/regles/${esc(jeu)}">Lire les règles</a></p>`;
  vue.querySelector('details').onchange = x => { const t = x.target; if (t.dataset.l) libre.noms[+t.dataset.l] = t.value; else if (t.dataset.ch) { const y = ed(); if (poserChamp(y, t)) { libre.cible = y.p.cible; libre.o = y.o; } } sauver(); feuille(); x.stopPropagation(); };
  feuille();
}

/* ---------- règles ---------- */
function vRegles(ouvre) {
  vue.innerHTML = `<h1>Les règles, simplement</h1><div class="regles">${['petanque', 'belote', 'flechettes'].map(k => `<details class="carte" ${ouvre === k ? 'open' : ''}><summary><span style="font:400 22px var(--tit)">${J.JEUX[k].nom}</span></summary><dl>${J.JEUX[k].regles.map(([t, d]) => `<div><dt>${esc(t)}</dt><dd>${esc(d)}</dd></div>`).join('')}</dl></details>`).join('')}
  <details class="carte"><summary><span style="font:400 22px var(--tit)">Les formules de concours</span></summary><dl>${Object.values(J.FORMATS).map(f => `<div><dt>${f.nom}</dt><dd>${f.aide}</dd></div>`).join('')}<div><dt>Mêlée</dt><dd>On change de partenaire à chaque partie. Chacun est classé sur ses propres résultats.</dd></div><div><dt>Consolante</dt><dd>Un deuxième tableau pour ceux qui perdent au début. Personne ne rentre chez soi après un seul match.</dd></div><div><dt>Exempt</dt><dd>Quand le nombre est impair, quelqu’un ne joue pas et marque une victoire. L’appli évite que ce soit deux fois le même.</dd></div><div><dt>Concours jumelé</dt><dd>Plusieurs jeux, les mêmes équipes et un seul classement général. Par exemple pétanque et belote.</dd></div></dl></details></div><div class="rang"><a class="b pri" href="#/nouveau">Créer un concours</a><a class="b" href="poker.html#aide">Règles du poker</a></div>`;
}

/* ---------- grand écran ---------- */
let tv = null;
function vTV(id) {
  const c = lire(id); if (!c) { location.hash = '#/'; return; }
  const d = document.createElement('div'); d.className = 'tv'; document.body.append(d); document.body.style.overflow = 'hidden';
  tv = { d, i: 0, t: Date.now(), pause: false, id, h: setInterval(tick, 1000) };
  function tick() { if (!tv.pause && Date.now() - tv.t > 12000) { tv.i++; tv.t = Date.now(); dessineTV(); } const ch = d.querySelector('.chr'); if (ch) { const e = lire(id).epreuves[+ch.dataset.i]; ch.textContent = chronoTxt(e); } }
  dessineTV(); try { navigator.wakeLock && navigator.wakeLock.request('screen').then(w => { if (tv) tv.w = w; else w.release(); }).catch(() => {}); } catch (e) {}
}
function pagesTV(c) {
  const P = [], coupe = (L, n) => { const r = []; for (let i = 0; i < L.length; i += n) r.push(L.slice(i, i + n)); return r; };
  c.epreuves.forEach((e, i) => {
    if (!e.lance) return;
    const s = M.etape(c, e), j = J.JEUX[e.jeu], nom = esc(M.nomEpreuve(e));
    if (s !== 'fini' && e.p.format !== 'place') {
      const L = e.matchs.filter(m => m.lieu).sort((x, y) => x.lieu - y.lieu), A = e.matchs.filter(m => !m.ok && !m.lieu && m.a && m.b);
      coupe(L, 12).forEach(q => P.push({ i, h: `<h2>${nom} : à vous de jouer</h2><div class="g" style="--col:${q.length > 4 ? 2 : 1};--f:${q.length > 8 ? '2.9vh' : q.length > 4 ? '3.6vh' : '5vh'}">${q.map(m => `<div class="t"><div class="no"><small>${j.lieu}</small>${m.lieu}</div><span>${esc(noms(c, m.a))}</span><span>${esc(noms(c, m.b))}</span></div>`).join('')}</div>` }));
      if (A.length) P.push({ i, h: `<h2>${nom} : ensuite</h2><div class="g" style="--col:${A.length > 6 ? 2 : 1};--f:3.2vh">${A.slice(0, 16).map(m => `<div class="l"><b>•</b><span>${esc(noms(c, m.a))} contre ${esc(noms(c, m.b))}</span></div>`).join('')}</div>` });
      if (M.aTableau(e)) { const F = e.matchs.filter(m => m.ph === 'A' && m.ok && !m.ex).slice(-8); if (F.length) P.push({ i, h: `<h2>${nom} : résultats des finales</h2><div class="g" style="--col:1;--f:3.6vh">${F.map(m => `<div class="l"><b></b><span>${esc(noms(c, m.a))} contre ${esc(noms(c, m.b))}</span><b>${m.sa} à ${m.sb}</b></div>`).join('')}</div>` }); }
    }
    const pl = (L, t, f) => coupe(L, 20).forEach(q => P.push({ i, h: `<h2>${t}</h2><div class="g" style="--col:${q.length > 10 ? 2 : 1};--f:${q.length > 6 ? '3.3vh' : '5vh'}">${q.map(l => `<div class="l ${l.rang === 1 ? 'un' : ''}"><b>${l.rang}</b><span>${esc(nomDe(c, l.id))}</span><b>${f(l)}</b></div>`).join('')}</div>` }));
    const val = l => (e.p.format === 'place' ? (e.sensPoints ? l.place : '') : e.p.classement === 'points' && !M.aTableau(e) ? l.pour : plur(l.v, 'victoire'));
    if (e.p.format === 'poules' && !M.aTableau(e)) M.poules(e).forEach(p => pl(p.lignes, nom + ', poule ' + String.fromCharCode(65 + p.g), val));
    else if (e.matchs.some(m => m.ok && !m.ex) || Object.keys(e.places).length) pl(M.classementFinal(c, e), nom + (s === 'fini' ? ' : classement final' : ' : classement'), val);
  });
  if (c.epreuves.length > 1 && P.length) coupe(M.general(c), 20).forEach(q => P.push({ h: `<h2>Classement général</h2><div class="g" style="--col:${q.length > 10 ? 2 : 1};--f:${q.length > 6 ? '3.3vh' : '5vh'}">${q.map(l => `<div class="l ${l.rang === 1 ? 'un' : ''}"><b>${l.rang}</b><span>${esc(nomDe(c, l.id))}</span><b>${l.total} pts</b></div>`).join('')}</div>` }));
  if (c.lots.trim()) P.push({ h: `<h2>Les lots</h2><div class="g" style="--col:1;--f:5vh">${c.lots.split('\n').filter(x => x.trim()).slice(0, 9).map(x => `<div class="l" style="grid-template-columns:minmax(0,1fr)"><span>${esc(x)}</span></div>`).join('')}</div>` });
  if (!P.length) P.push({ h: `<h2>Les inscrits</h2><div class="g" style="--col:3;--f:3.2vh">${M.actifs(c).slice(0, 42).map((p, i) => `<div class="l"><b>${i + 1}</b><span>${esc(p.nom)}</span></div>`).join('')}</div>` });
  return P;
}
function dessineTV() {
  const c = lire(tv.id); if (!c) return; const P = pagesTV(c); tv.i = (tv.i + P.length) % P.length; const p = P[tv.i], e = c.epreuves[p.i];
  tv.d.innerHTML = `<header><img src="../logo.webp" alt=""><h1>${esc(c.nom)}</h1>${e && e.p.chrono && e.chrono ? `<span class="chr" data-i="${p.i}">${chronoTxt(e)}</span>` : ''}</header><div class="corps">${p.h}</div><footer><button data-a="tv" data-x="-1" aria-label="Page précédente">◀</button><button data-a="tv-pause">${tv.pause ? 'Reprendre' : 'Pause'}</button><button data-a="tv" data-x="1" aria-label="Page suivante">▶</button><span>${tv.i + 1} sur ${P.length}</span><button class="pousse" data-a="tv-plein">Plein écran</button><button data-a="tv-fin">Quitter</button></footer>`;
}
function finTV() { if (!tv) return; clearInterval(tv.h); if (tv.w) tv.w.release().catch(() => {}); tv.d.remove(); tv = null; document.body.style.overflow = ''; if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); }

/* ---------- partage et sauvegarde ---------- */
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const deb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), x => x.charCodeAt(0));
const flux = async (u, T) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(T)).arrayBuffer());
const alleger = c => { const d = JSON.parse(JSON.stringify(c)); d.epreuves.forEach(e => e.matchs.forEach(m => { delete m.f; })); return d; };
async function lien(c) {
  const u = new TextEncoder().encode(JSON.stringify(alleger(c)));
  const z = window.CompressionStream ? 'z' + b64(await flux(u, new CompressionStream('deflate-raw'))) : 'j' + b64(u);
  return location.origin + location.pathname + '#/voir/' + z;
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
async function partager(c) {
  const url = await lien(c), t = texte(c);
  if (navigator.share && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ title: c.nom, text: t, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  dlg.innerHTML = `<div class="dlg"><h2>Envoyer les résultats</h2><p>Ce lien montre le concours tel qu’il est maintenant, avec les noms des inscrits. Renvoyez-le pour donner la suite.</p><input type="text" readonly value="${esc(url)}" aria-label="Lien"><div class="rang"><button class="b pri" data-a="copie-lien">Copier le lien</button><button class="b" data-a="copie-texte">Copier le classement</button><button class="b lien pousse" data-a="fermer">Fermer</button></div></div>`; dlg.showModal();
}
async function copier(t) { try { await navigator.clipboard.writeText(t); toast('Copié.'); } catch (e) { const i = dlg.querySelector('input'); if (i) { i.focus(); i.select(); } toast('Copie bloquée, sélectionnez le lien à la main.'); } }
function telecharger(c) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(alleger(c))], { type: 'application/json' })); a.download = c.nom.replace(/[^\p{L}\p{N}]+/gu, '-') + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }

/* ---------- actions ---------- */
const auto = e => { const v = J.JEUX[e.jeu].variantes[e.variante]; return v; };
function ajouterEpreuve(c, jeu) { const pris = c.epreuves.filter(e => e.jeu === jeu).map(e => e.variante), v = Object.keys(J.JEUX[jeu].variantes); const pref = jeu === 'flechettes' ? ['501s', ...v] : v; const e = M.nouvelleEpreuve(jeu, pref.find(k => !pris.includes(k)) || pref[0]); c.epreuves.push(e); return e; }
const A = {
  jeu(x) { const c = D.c; if (c.epreuves.some(e => e.jeu === x)) c.epreuves = c.epreuves.filter(e => e.jeu !== x); else ajouterEpreuve(c, x); tailleAuto(); },
  doubler(x) { ajouterEpreuve(D.c, x); tailleAuto(); },
  oter(x) { D.c.epreuves.splice(+x, 1); tailleAuto(); },
  variante(x, b) { const i = +b.dataset.i, v = M.nouvelleEpreuve(D.c.epreuves[i].jeu, x); D.c.epreuves[i] = v; tailleAuto(); },
  taille(x) { const c = D.c; c.taille = +x; c.epreuves.forEach(e => { if (e.p.format !== 'place') e.taille = +x; }); if (+x === 1) { if (D.tirage) c.participants = D.seuls; D.tirage = false; c.mode = 'equipes'; } else if (D.tirage) c.participants = []; },
  mode(x) { const c = D.c; if (x === 'tirage' && !D.tirage) { D.seuls = c.participants; c.participants = []; D.tirage = true; c.mode = 'equipes'; } else if (x !== 'tirage') { if (D.tirage) c.participants = D.seuls; D.tirage = false; c.mode = x; } },
  tirer() { tirerEquipes(); },
  coller() { ajouterNoms($('#coller').value.split(/\n|;/)); },
  numeros(x) { const j = D.tirage || M.estTournante(D.c) || seule(D.c), t = D.tirage ? D.seuls : D.c.participants; for (let i = t.length + 1; i <= +x; i++) t.push(nouvPart((j ? 'Joueur ' : 'Équipe ') + i)); },
  suiv() {
    const c = D.c; D.err = '';
    if (D.n === 1 && !c.epreuves.length) { D.err = 'Choisissez au moins un jeu.'; return; }
    if (D.n === 2) {
      if (D.tirage && !c.participants.length && D.seuls.length >= c.taille * 2) tirerEquipes();
      const n = c.participants.length, m = Math.max(...c.epreuves.map(e => M.minimum(c, e)));
      if (n < m) { D.err = `Il faut au moins ${m} ${gens(c)}s. Vous pourrez encore en ajouter ensuite.`; return; }
      c.epreuves.forEach((e, i) => { if (!D.touche[e.id]) conseil(i); if (!formats(c, e).includes(e.p.format)) conseil(i); });
      if (!c.nom) c.nom = 'Concours ' + c.epreuves.map(e => M.nomEpreuve(e).toLowerCase()).join(' + ');
    }
    D.n++; scrollTo(0, 0);
  },
  prec() { D.n--; D.err = ''; scrollTo(0, 0); },
  format(x, b) { const c = courant(), t = c || D.c, e = t.epreuves[+b.dataset.i]; const f = () => { const r = M.conseiller(t, e, M.actifs(t).length); e.p.finale = 0; if (r.format === x) Object.assign(e.p, r); e.p.format = x; }; if (c) changer(c, f); else { f(); D.touche[e.id] = 1; } },
  simul(x) { D.simul = !!x; },
  creer(x) { const c = D.c; c.nom = c.nom.trim() || 'Concours'; try { if (x) (D.simul ? c.epreuves : c.epreuves.slice(0, 1)).forEach(e => M.lancer(c, e)); } catch (e) { D.err = e.message; return; } garder(c); D = null; epi = 0; onglet = 'matchs'; annul = []; location.hash = '#/c/' + c.id; return false; },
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
  async 'copie-lien'() { await copier(dlg.querySelector('input').value); return false; }, async 'copie-texte'() { await copier(texte(courant())); return false; },
  plus() { dlg.innerHTML = '<div class="dlg"><h2>Ce concours</h2><button class="b" data-a="imprimer">Imprimer cette page</button><button class="b" data-a="sauver">Télécharger une sauvegarde</button><button class="b" data-a="dupliquer">Refaire avec les mêmes inscrits</button><button class="b danger" data-a="supprimer">Supprimer le concours</button><button class="b lien" data-a="fermer">Fermer</button></div>'; dlg.showModal(); return false; },
  imprimer() { dlg.close(); setTimeout(() => print(), 100); return false; },
  sauver() { telecharger(courant()); dlg.close(); return false; },
  dupliquer() { const c = JSON.parse(JSON.stringify(courant())); c.id = M.uid(); c.cree = Date.now(); c.date = new Date().toISOString().slice(0, 10); c.nom += ' (nouveau)'; c.participants.forEach(p => delete p.out); c.epreuves.forEach(e => { e.lance = false; e.matchs = []; e.places = {}; e.chrono = null; }); garder(c); dlg.close(); epi = 0; location.hash = '#/c/' + c.id; return false; },
  async supprimer() { const c = courant(); dlg.close(); if (await confirmer('Supprimer « ' + c.nom + ' » ?', 'Les scores seront perdus. Téléchargez une sauvegarde avant si vous avez un doute.', 'Oui, supprimer', true)) { try { localStorage.removeItem(PRE + c.id); } catch (e) {} delete vus[c.id]; location.hash = '#/'; } return false; },
  importer() { $('#fic').click(); return false; },
  'copier-ro'() { const c = ro; ro = null; const d = lire(c.id); if (d) { c.id = M.uid(); c.nom += ' (copie)'; } garder(c); location.hash = '#/c/' + c.id; return false; },
  tv(x) { tv.i += +x; tv.t = Date.now(); dessineTV(); return false; }, 'tv-pause'() { tv.pause = !tv.pause; dessineTV(); return false; }, 'tv-plein'() { document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(() => {}); return false; }, 'tv-fin'() { location.hash = '#/c/' + tv.id; return false; }
};
let son = null;
function redessiner(garderFocus) {
  const f = garderFocus && document.activeElement, cle = f && f.dataset && (f.dataset.ch ? `[data-ch="${f.dataset.ch}"][data-i="${f.dataset.i}"]` : f.dataset.g ? `[data-g="${f.dataset.g}"]` : null);
  const h = location.hash.split('/');
  if (h[1] === 'nouveau') vNouveau(); else if (h[1] === 'voir' && ro) vConcours(ro); else if (h[1] === 'c') { const c = lire(h[2]); if (c) vConcours(c); else location.hash = '#/'; } else if (!h[1]) vAccueil();
  if (cle) { const n = vue.querySelector(cle); if (n) n.focus({ preventScroll: true }); }
}
document.addEventListener('click', async ev => {
  const p = ev.target.closest('[data-pas]');
  if (p) { ev.preventDefault(); const i = p.parentElement.querySelector('input'), d = i.value === '' ? 0 : Number(i.value); const st = +i.max >= 1000 && !i.id && (+i.value >= 100 || i.dataset.ch === 'o.objectif') ? 50 : 1; i.value = Math.max(+i.min, Math.min(+i.max, d + st * p.dataset.pas)); i.dispatchEvent(new Event('change', { bubbles: true })); return; }
  const b = ev.target.closest('[data-a]'); if (!b || b.disabled) return;
  const f = A[b.dataset.a]; if (!f) return;
  try { const r = await f(b.dataset.x, b); if (r !== false) redessiner(); } catch (e) { toast(e.message); }
});
document.addEventListener('submit', ev => {
  const f = ev.target.dataset.f; if (!f) return; ev.preventDefault();
  if (f === 'ajout') { ajouterNoms([$('#aj').value]); if (D.tirage) D.c.participants = []; vNouveau(); $('#aj').focus(); }
  else if (f === 'inscrire') { const c = courant(), v = $('#aj').value.trim(); if (!v) return; if (c.participants.some(p => p.nom.toLowerCase() === v.toLowerCase())) { toast('Ce nom est déjà inscrit.'); return; } changer(c, () => c.participants.push(nouvPart(v))); redessiner(); $('#aj').focus(); }
  else if (f === 'score') { const c = courant(), e = c.epreuves[epi], v = id => ($(id).value === '' ? NaN : Math.round(Number($(id).value))); try { changer(c, () => M.scorer(c, e, ev.target.dataset.x, v('#sa'), v('#sb')), 'Score enregistré.'); try { localStorage.removeItem(PRE.replace('concours', 'marque') + ev.target.dataset.x); } catch (y) {} dlg.close(); redessiner(); } catch (x) { $('#serr').textContent = x.message; } }
});
vue.addEventListener('change', async ev => {
  const t = ev.target, d = t.dataset, c = courant(), k = c || (D && D.c);
  if (t.id === 'fic') { try { const x = M.assainir(JSON.parse(await t.files[0].text())); if (lire(x.id)) x.id = M.uid(); garder(x); location.hash = '#/c/' + x.id; } catch (e) { toast('Ce fichier n’est pas une sauvegarde de concours.'); } return; }
  const faire = f => { if (c) changer(c, f); else f(); };
  if (d.ch) { const e = k.epreuves[+d.i]; if (d.ch === 'e.taille') t.value = Math.max(1, Math.min(4, +t.value || 1)); faire(() => { poserChamp(e, t); if (c) M.maj(c); else D.touche[e.id] = 1; }); redessiner(true); }
  else if (d.c) { faire(() => { k[d.c] = d.c === 'nom' ? t.value.trim() || 'Concours' : t.value; }); if (c) redessiner(); }
  else if (d.g) { faire(() => { k.general[d.g] = t.value; }); redessiner(true); }
  else if (d.nom) { const L = c ? c.participants : D.tirage ? D.seuls : D.c.participants, p = L.find(x => x.id === d.nom); if (p && t.value.trim()) { faire(() => { p.nom = t.value.trim(); }); if (!c && D.tirage) D.c.participants = []; } else if (p) t.value = p.nom; }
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
  finTV(); if (dlg.open) dlg.close(); ro = null; $('#toast').classList.contains('on') || 0;
  const h = location.hash.split('/'), r = h[1] || '';
  if (r === 'nouveau') vNouveau(); else if (r === 'c') { const c = lire(h[2]); if (!c) { location.hash = '#/'; return; } vConcours(c); }
  else if (r === 'tv') vTV(h[2]); else if (r === 'regles') vRegles(h[2]); else if (r === 'marque') vLibre(h[2], h[3]); else if (r === 'voir') vVoir(h[2] || '');
  else if (r === 'm') { const c = lire(h[2]), e = c && c.epreuves.find(x => x.id === h[3]), m = e && e.matchs.find(x => x.id === h[4]); if (m && m.a && m.b && !m.ex) vMarque(c, e, m); else { location.hash = '#/'; return; } }
  else vAccueil();
  scrollTo(0, 0);
}
let avant = location.hash;
window.addEventListener('hashchange', () => { const id = h => (/^#\/(c|m|tv)\//.test(h) ? h.split('/')[2] : ''); if (id(avant) !== id(location.hash)) { epi = 0; onglet = 'matchs'; annul = []; } avant = location.hash; route(); });
route();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
