/* Le serveur de la belote à plusieurs : une table = un Durable Object, qui garde les cartes, applique les règles
   (les mêmes que la page, dans espace-jeux/belote-moteur.js) et fait jouer l'ordinateur aux places vides.
   Chaque joueur ne reçoit que sa main. Une table vide s'efface toute seule. Le salon garde la liste des tables que l'on peut regarder
   et les 50 dernières parties terminées, avec des pseudos masqués (première et dernière lettre).
   Mise en ligne : cd serveur-belote && npx wrangler deploy. Essai : npx wrangler dev --var DEV:1 */
import { DurableObject } from 'cloudflare:workers';
import B from '../espace-jeux/belote-moteur.js';
import D2 from '../espace-jeux/belote-deux.js';
/* Le tarot a ses propres tables et sa propre salle (table-tarot.js) ; l'espace joueur et les amis restent communs, dans le Salon ci-dessous. */
import { TableTarot, SalonTarot, routeTarot, palmares } from './table-tarot.js';
export { TableTarot, SalonTarot };
/* Une table « 1 contre 1 » joue la belote à deux : deux places seulement (0 et 1, celles du moteur), le reste du serveur est le même. */
const M = t => (t.duo ? D2 : B), nbPl = t => (t.duo ? 2 : 4), libre = t => t.sieges.slice(0, nbPl(t)).indexOf(null);

const ORIGINES = ['https://monburalisteestsympa.fr', 'https://www.monburalisteestsympa.fr'];
const LETTRES = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const ORDIS = ['Lucien', 'Marcel', 'Le Pélican', 'Ginette'], NB_PHRASES = 12;
/* Les joueurs ordinateur changent de prénom d'une table à l'autre. */
const PRENOMS = ['Marcel', 'Ginette', 'Lucien', 'Le Pélican', 'Simone', 'Raymond', 'Josiane', 'Gérard', 'Monique', 'Dédé', 'Paulette', 'Jeannot', 'Colette', 'Roger', 'Mireille', 'Fernand', 'Nicole', 'Gaston', 'Yvette', 'Bébert', 'Odette', 'Mimile', 'Huguette', 'Jojo', 'Lulu', 'Nénette', 'Riton', 'Mado', 'Tonton Pierrot', 'La Josette'];
const tirerNoms = n => { const a = PRENOMS.slice(), r = []; while (r.length < n) r.push(a.splice(Math.floor(rng() * a.length), 1)[0]); return r; };
/* Demande du gérant : à plusieurs, on joue à 2 ou à 4 personnes, jamais à 3. Seul, la partie rapide démarre quand même, avec l'ordinateur. */
const PERMIS = [2, 4];
const MIN = 60000, ATTENTE_HASARD = 30000, OUBLI = 30 * MIN;
const rng = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
const propre = n => String(n || '').replace(/[\u0000-\u001f\u007f<>&"'`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14);
const norme = n => propre(n).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const secret = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), x => LETTRES[x % LETTRES.length]).join('');
const jeton = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), x => LETTRES[x % LETTRES.length]).join('');
const nouveauCode = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), x => LETTRES[x % LETTRES.length]).join('');
const IA = { mondes: 14 };
/* Dans toute liste publique, un pseudo ne montre que sa première et sa dernière lettre. */
const hex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join(''), dehex = t => new Uint8Array((String(t).match(/../g) || []).map(x => parseInt(x, 16)));
const melOk = m => typeof m === 'string' && m.length <= 120 && /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/.test(m);
/* Le message du mot de passe oublié, envoyé par le service d'e-mails (clé dans le secret BREVO du Worker, jamais dans le dépôt). */
async function courriel(env, v) {
  const lien = 'https://monburalisteestsympa.fr/espace-jeux/belote.html#mdp=' + v.jeton;
  try { await fetch('https://api.brevo.com/v3/smtp/email', { method: 'POST', headers: { 'api-key': env.BREVO, 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ sender: { name: 'Bar Tabac PMU Monjaux', email: 'contact@monburalisteestsympa.fr' }, to: [{ email: v.a }], subject: 'Votre mot de passe des jeux du bar',
    textContent: 'Bonjour ' + v.nom + ',\n\nPour choisir un nouveau mot de passe, ouvrez ce lien dans les 30 minutes :\n' + lien + '\n\nVous n’avez rien demandé ? Ne faites rien : votre mot de passe reste le même.\n\nBar Tabac PMU Monjaux, Brienon-sur-Armançon' }) }); } catch (e) {}
}
const masque = n => { const a = Array.from(String(n || '')); return a.length ? a[0] + '****' + (a.length > 1 ? a[a.length - 1] : '') : '****'; };

export class Table extends DurableObject {
  /* Le battement de cœur : la page envoie « ping » toutes les dix secondes, la réponse part sans réveiller la table. */
  constructor(ctx, env) { super(ctx, env); try { ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); } catch (x) {} }
  async lire() { if (this.t === undefined) this.t = (await this.ctx.storage.get('t')) || null; return this.t; }
  async ecrire() { await this.ctx.storage.put('t', this.t); }
  /* Qui est là : une page qui battait et ne bat plus depuis 35 secondes (tunnel, téléphone en veille) compte comme absente, même si sa connexion n'est pas encore fermée. */
  presents() { const s = new Set(); for (const w of this.ctx.getWebSockets()) { const a = w.deserializeAttachment(); if (!a || a.spec) continue; let d = null; try { d = this.ctx.getWebSocketAutoResponseTimestamp(w); } catch (x) {} if (d && Date.now() - d.getTime() > 35000) continue; s.add(a.id); } return s; }
  place(a) { return !a || a.spec ? -1 : this.siege(a.id); }
  /* Ceux qui regardent sans être assis : leur pseudo, ou rien s'ils n'en ont pas donné. Une personne ne compte qu'une fois. */
  regards() { const vus = new Set(), L = []; for (const w of this.ctx.getWebSockets()) { const a = w.deserializeAttachment(); if (!a || a.parti || this.place(a) >= 0 || vus.has(a.id)) continue; vus.add(a.id); L.push(a.nom || ''); } return L; }
  yeux() { return this.regards().length; }
  /* Dire au salon où en est la table : il tient la liste des tables à regarder et celle des parties terminées. Une panne ici ne doit jamais gêner le jeu. */
  async signaler(fin) {
    try {
      const t = this.t, e = t.e, noms = t.sieges.map(s => (s ? masque(s.nom) : '')), r = { code: t.code, oeil: t.oeil, pub: t.pub, noms, scores: e ? e.scores : [0, 0], cible: e ? e.cible : 1001 };
      r.on = !!(t.oeil && (t.pub || t.vis) && t.phase === 'jeu' && e && e.phase !== 'finPartie' && this.humainsLa()); if (fin) r.fin = true;
      /* Une table de la salle dit aussi qui attend assis, pour que la salle montre les places prises. */
      if (t.salle) { r.salle = t.salle; r.att = t.phase === 'salon'; r.vrais = t.sieges.map(s => (s ? s.nom : '')); r.ids = t.sieges.map(s => (s ? s.id : '')); }
      /* Classement de la belote en ligne : une partie finie compte s'il y avait au moins deux vraies personnes à la table. */
      if (fin && e && e.phase === 'finPartie' && t.sieges.filter(Boolean).length >= 2) r.joueurs = t.sieges.map((s, k) => (s ? { id: s.id, nom: s.nom, g: (k & 1) === e.gagnant, cap: e.donnes.filter(x => x.c === (k & 1)).length, capc: e.donnes.filter(x => x.c === 1 - (k & 1)).length, bel: e.donnes.filter(x => x.b === k).length, ded: e.donnes.filter(x => x.p === k && x.i === 'chute').length, ec: e.scores[k & 1] - e.scores[1 - (k & 1)], v: t.duo ? 'd' : e.jeu === 'coinche' ? 'c' : 'b' } : null)).filter(Boolean);
      await this.env.SALON.get(this.env.SALON.idFromName('salon')).fetch('https://salon/suivi', { method: 'POST', body: JSON.stringify(r) });
    } catch (x) {}
  }
  siege(id) { return this.t.sieges.findIndex(s => s && s.id === id); }
  /* Places 0 à 3 : les joueurs. Places 4 à 7 : les spectateurs qui ont ouvert leur micro, quatre au plus. */
  voix() { const r = [0, 0, 0, 0, 0, 0, 0, 0]; if (this.t.pub) return r; for (const w of this.ctx.getWebSockets()) { const a = w.deserializeAttachment(); if (!a || a.parti || !a.voix) continue; const k = this.siege(a.id); if (k >= 0) r[k] = a.voix; else if (a.ps >= 4 && a.ps < 8) r[a.ps] = a.voix; } return r; }
  poste(a) { const k = a ? this.siege(a.id) : -1; return k >= 0 ? k : a && a.voix && a.ps >= 4 ? a.ps : -1; }
  humainsLa() { const p = this.presents(); return this.t.sieges.some(s => s && p.has(s.id)); }

  async fetch(req) {
    const url = new URL(req.url); let t = await this.lire();
    if (url.pathname === '/init') {
      if (t) return new Response('pris', { status: 409 });
      const d = await req.json();
      t = this.t = { code: d.code, ordis: tirerNoms(4), pub: !!d.pub, chez: d.pub ? '' : propre(d.chez), salle: d.pub ? d.salle | 0 : 0, duo: !!d.pub && duo(d.salle | 0), hote: '', sieges: [null, null, null, null], phase: 'salon', e: null, serie: { v: [0, 0] }, vu: Date.now(), oeil: nouveauCode() + nouveauCode().slice(0, 2), vis: false, debut: d.pub ? Date.now() + ATTENTE_HASARD : 0 };
      await this.ecrire(); await this.ctx.storage.setAlarm(d.pub ? t.debut : Date.now() + OUBLI);
      return new Response('ok');
    }
    if (!t) return Response.json({ erreur: 'introuvable' }, { status: 404 });
    if (req.headers.get('Upgrade') !== 'websocket') return Response.json({ ok: true, phase: t.phase, pub: t.pub });
    const id = url.searchParams.get('id') || ''; if (!/^[a-z0-9]{16,40}$/.test(id)) return new Response('id', { status: 400 });
    if (this.ctx.getWebSockets().length >= 12) return new Response('plein', { status: 429 });
    const paire = new WebSocketPair(); this.ctx.acceptWebSocket(paire[1]); const spec = url.searchParams.get('spec') === '1'; const img = Math.min(9, Math.max(0, url.searchParams.get('img') | 0)); paire[1].serializeAttachment({ id, dit: 0, spec, img, nom: propre(url.searchParams.get('nom')) });
    /* Un spectateur que l'hôte a retiré ne revient pas regarder cette table. */
    if (t.hors && t.hors.includes(id) && this.siege(id) < 0) { try { paire[1].send(JSON.stringify({ t: 'dehors' })); paire[1].close(4003, 'dehors'); } catch (x) {} return new Response(null, { status: 101, webSocket: paire[0] }); }
    if (spec) { this.diffuser([]); return new Response(null, { status: 101, webSocket: paire[0] }); }
    t.vu = Date.now();
    if (t.pub && t.phase === 'salon' && this.siege(id) < 0) { const s = libre(t); if (s >= 0) t.sieges[s] = { id, le: Date.now(), img, nom: propre(url.searchParams.get('nom')) || 'Joueur ' + (s + 1) }; if (t.salle && quatre(t.salle) && libre(t) < 0) t.debut = Date.now() + 5000; }
    { const k = this.siege(id); if (k >= 0) { t.sieges[k].abs = 0; t.sieges[k].lent = 0; } }
    if (!t.pub && (!t.hote || (t.hote !== id && !this.presents().has(t.hote) && t.phase === 'salon'))) t.hote = id;
    await this.planifier(0, true); this.diffuser([]); if (t.phase === 'jeu' || t.salle) await this.signaler();
    return new Response(null, { status: 101, webSocket: paire[0] });
  }

  /* Ce qu'un joueur a le droit de voir, tourné pour qu'il soit toujours en bas (place 0) et son équipe en premier. */
  vue(v, ev, presents) {
    const t = this.t, e = t.e, d = v < 0 ? 0 : v, D = !!t.duo, r = j => (j < 0 ? j : D ? (j - d + 2) % 2 : (j - d + 4) % 4), q = A => (d & 1 ? [A[1], A[0]] : [A[0], A[1]]), qe = x => (x < 0 ? x : x ^ (d & 1)), tour = A => (D ? [A[d], A[1 - d]] : [0, 1, 2, 3].map(k => A[(k + d) % 4]));
    const res = x => x && { issue: x.issue, plis: q(x.plis), bel: q(x.bel), ann: q(x.ann || [0, 0]), tot: q(x.tot), marque: q(x.marque), capot: qe(x.capot), verse: x.verse, litige: x.litige, contrat: x.contrat, coef: x.coef };
    const pli = P => P.map(x => ({ j: r(x.j), c: x.c }));
    const an = x => x && { q: qe(x.q), pts: q(x.pts), liste: x.liste.map(a => Object.assign({}, a, { j: r(a.j) })) };
    const m = { t: 'etat', compte: 1, duo: D, tir: t.tir || 0, chez: t.chez || '', code: t.code, pub: t.pub, phase: t.phase, assis: v >= 0, moi: v, voix: this.voix(), vis: !!t.vis, ann: !!t.ann, jeu: D ? 'deux' : t.jeu === 'coinche' || (t.salle && coinche(t.salle)) ? 'coinche' : 'belote', yeux: this.yeux(), regards: t.pub && v < 0 ? this.regards().map(n => (n ? masque(n) : '')) : this.regards(), hote: t.hote && v >= 0 && t.sieges[v].id === t.hote, serie: q(t.serie.v), belleJouee: !!t.serie.fin,
      places: t.sieges.map((s, k) => (s ? { nom: t.pub && v < 0 ? masque(s.nom) : s.nom, moi: k === v, la: presents.has(s.id), vote: s.vote || 0 } : null)), tirage: t.tirage || null, salle: t.salle | 0, fixe: t.salle ? cibleSalle(t.salle) : 0, quatre: !!t.salle && quatre(t.salle),
      noms: (A => (D ? [A[0], { nom: '', ordi: true }, A[1], { nom: '', ordi: true }] : A))(tour(t.sieges.map((s, k) => (s ? { nom: t.pub && v < 0 ? masque(s.nom) : s.nom, la: presents.has(s.id), img: s.img | 0 } : { nom: (t.ordis || ORDIS)[k], ordi: true })))), /* à deux, l'adversaire s'affiche en face */
      reste: Math.max(0, (t.phase === 'salon' ? t.debut : t.echeance || 0) - Date.now()) };
    if (e && t.phase === 'jeu') {
      const jeu = e.phase === 'encheres' || e.phase === 'jeu' || e.phase === 'finDonne' || e.phase === 'finPartie';
      m.e = { v: 1, jeu: e.jeu, ann: !!e.ann, cible: e.cible, scores: q(e.scores), litige: e.litige, donneur: r(e.donneur), phase: e.phase, gagnant: e.gagnant === undefined ? undefined : qe(e.gagnant),
        donnes: e.donnes.map(x => ({ p: r(x.p), a: x.a, m: q(x.m), i: x.i, c: qe(x.c), v: x.v, k: x.k })) };
      if (jeu && e.mains) Object.assign(m.e, { tour: e.tour, parle: r(e.parle), passes: e.passes, preneur: r(e.preneur), atout: e.atout, retourne: e.retourne, aQui: r(e.aQui), dit: e.dit, belote: e.dit ? r(e.belote) : -1,
        pli: pli(e.pli), joues: e.joues, ch: D ? undefined : tour(e.ch), tas: D && e.tas ? tour(e.tas).map(T => T.map(x => ({ v: x.v, c: x.c ? '?' : '' }))) : undefined, talon: [], pts: q(e.pts), nb: q(e.nb), dernier: e.dernier && { pli: pli(e.dernier.pli), g: r(e.dernier.g) }, res: res(e.res), ench: e.ench ? Object.assign({}, e.ench, { j: r(e.ench.j), par: e.ench.par === undefined ? undefined : r(e.ench.par) }) : undefined, anVu: an(e.anVu), anMoi: e.an && v >= 0 ? e.an.j[v] : [],
        paroles: e.paroles.map(x => ({ j: r(x.j), tour: x.tour, a: x.a })), mains: tour(e.mains).map((M, k) => (k === 0 && v >= 0 ? M : M.map(() => ''))) });
    }
    m.ev = (ev || []).map(x => Object.assign({}, x, x.j === undefined ? null : { j: r(x.j) }, x.g === undefined ? null : { g: r(x.g) }, x.pli ? { pli: pli(x.pli) } : null, x.res ? { res: res(x.res) } : null, x.an ? { an: an(x.an) } : null));
    return m;
  }
  diffuser(ev) {
    const p = this.presents();
    for (const w of this.ctx.getWebSockets()) { try { const a = w.deserializeAttachment(), m = this.vue(this.place(a), ev, p); if (a && a.spec) { m.spec = true; m.code = ''; } if (a && m.moi < 0) m.poste = this.poste(a); w.send(JSON.stringify(m)); } catch (x) {} }
  }
  /* Le prochain réveil : l'ordinateur joue vite, un joueur a du temps, un absent est remplacé après quelques secondes. */
  async planifier(pause, garder) {
    const t = this.t, e = t.e, p = this.presents(); let d;
    if (t.phase === 'salon') d = t.pub ? Math.max(0, t.debut - Date.now()) : OUBLI;
    else if (!t.sieges.some(s => s && p.has(s.id))) d = OUBLI;
    else if (e.phase === 'attente' || e.phase === 'passee') d = 1800;
    else if (e.phase === 'encheres' || e.phase === 'jeu') { const s = t.sieges[e.phase === 'encheres' ? e.parle : e.aQui]; d = !s ? 1000 + (pause || 0) : p.has(s.id) ? (s.lent ? 12000 : t.pub ? 30000 : 45000) + (pause || 0) : s.abs ? 2500 : 8000; if (garder && s && p.has(s.id) && t.echeance > Date.now() && t.tourDe === s.id) d = t.echeance - Date.now(); t.tourDe = s ? s.id : ''; }
    else if (e.phase === 'finDonne') d = garder && t.echeance > Date.now() ? t.echeance - Date.now() : 9000;
    else d = OUBLI;
    t.echeance = Date.now() + d; await this.ecrire(); await this.ctx.storage.setAlarm(t.echeance);
  }
  /* 501 ou 1 001 : chaque joueur assis vote avant la première donne. Le plus de voix l'emporte ; à égalité, tirage au sort ; sans aucun vote, 1 001. */
  voter() {
    const t = this.t, n = [0, 0]; if (t.salle) for (const s of t.sieges) if (s) s.vote = cibleSalle(t.salle); /* à une table de la salle, le nombre de points est affiché d'avance : pas de vote */
    for (const s of t.sieges) if (s && s.vote) n[s.vote === 501 ? 0 : 1]++;
    const sort = n[0] === n[1] && n[0] > 0, c = n[0] > n[1] ? 501 : n[1] > n[0] ? 1001 : sort && rng() < 0.5 ? 1001 : 501; /* sans vote, la partie est en 501 (sa demande du 1er janv.) */
    t.cible = c; t.tirage = { c, n, sort }; return c;
  }
  async demarrer(cible, suite) {
    const t = this.t, K = (!t.pub && t.jeu === 'coinche') || (!!t.salle && coinche(t.salle)); if (!suite) t.serie = { v: [0, 0] }; if (K) cible = 2000;
    t.phase = 'jeu'; t.e = t.duo ? D2.nouvelle({ cible, donneur: rng() < 0.5 ? 1 : 0 }) : B.nouvelle({ cible, donneur: Math.floor(rng() * 4), ann: !t.pub && !!t.ann, jeu: K ? 'coinche' : 'belote' }); M(t).donner(t.e, rng);
    await this.planifier(1500); this.diffuser([{ t: 'donne' }]); await this.signaler();
  }
  /* Après un coup : compter la partie gagnée, prévenir tout le monde, prévoir la suite. */
  async suite(ev) {
    const t = this.t, e = t.e;
    const fin = e.phase === 'finPartie' && !e.compte;
    if (fin) { e.compte = true; t.serie.v[e.gagnant]++; }
    await this.planifier(ev.some(x => x.t === 'pli') ? 1900 : ev.some(x => x.t === 'prise') ? 1700 : ev.some(x => x.t === 'donne') ? 1500 : 0);
    this.diffuser(ev);
    if (fin || ev.some(x => x.t === 'donne' || x.t === 'finDonne')) await this.signaler(fin);
  }
  async alarm() {
    const t = await this.lire(); if (!t) return; const e = t.e, assis = t.sieges.some(Boolean);
    if (!this.humainsLa() && (t.phase !== 'salon' || !t.pub || !assis)) {
      if (Date.now() - t.vu >= OUBLI - 5000 || (t.pub && t.phase === 'salon')) { for (const w of this.ctx.getWebSockets()) { try { w.close(1000, 'fin'); } catch (x) {} } if (t.salle) { t.sieges = [null, null, null, null]; t.phase = 'salon'; await this.signaler(); } await this.ctx.storage.deleteAll(); this.t = null; return; }
      await this.signaler(); await this.planifier(); return;
    }
    if (t.phase === 'salon') {
      if (!t.pub) { await this.planifier(); return; }
      /* partie rapide : ceux qui sont partis libèrent leur place ; à 3, on attend un quatrième, puis le dernier arrivé repart chercher une autre table */
      const p = this.presents(); t.sieges = t.sieges.map(s => (s && p.has(s.id) ? s : null)); const n = t.sieges.filter(Boolean).length;
      if (t.salle) await this.signaler();
      if (!n) { await this.ctx.storage.deleteAll(); this.t = null; return; }
      /* table « à quatre joueurs » de la salle : elle attend d'être complète */
      if (t.salle && quatre(t.salle) && n < nbPl(t)) { t.debut = Date.now() + ATTENTE_HASARD; await this.ecrire(); await this.planifier(); this.diffuser([]); return; }
      if (!t.duo && n === 3 && !t.rab) { t.rab = true; t.debut = Date.now() + 20000; await this.planifier(); this.diffuser([]); return; }
      if (!t.duo && n === 3) { const k = t.sieges.reduce((m, s, i) => (s && (m < 0 || s.le > t.sieges[m].le) ? i : m), -1), id = t.sieges[k].id; t.sieges[k] = null; for (const w of this.ctx.getWebSockets()) if (w.deserializeAttachment().id === id) { try { w.send(JSON.stringify({ t: 'ailleurs' })); w.close(1000, 'ailleurs'); } catch (x) {} } }
      await this.demarrer(this.voter()); return;
    }
    /* Le temps est écoulé : l'ordinateur joue ce coup à la place du joueur. Absent, ses coups suivants partent vite ; présent mais trop lent, il n'a plus que 12 secondes, jusqu'à ce qu'il rejoue lui-même. */
    if (e.phase === 'encheres' || e.phase === 'jeu') { const s = t.sieges[e.phase === 'encheres' ? e.parle : e.aQui]; if (s) { if (this.presents().has(s.id)) s.lent = 1; else s.abs = 1; } }
    let ev = [];
    if (e.phase === 'attente' || e.phase === 'passee' || e.phase === 'finDonne') { M(t).donner(e, rng); ev = [{ t: 'donne' }]; }
    else if (e.phase === 'encheres') ev = M(t).encherir(e, M(t).parler(e, e.parle, rng, IA));
    else if (e.phase === 'jeu') ev = M(t).jouer(e, M(t).choisir(e, e.aQui, rng, IA));
    else { await this.planifier(); return; }
    await this.suite(ev);
  }
  async webSocketMessage(ws, brut) {
    if (typeof brut !== 'string' || brut.length > 12000) return; let m; try { m = JSON.parse(brut); } catch (x) { return; }
    const t = await this.lire(); if (!t || !m || typeof m.a !== 'string' || (m.a !== 'rtc' && brut.length > 300)) return;
    const att = ws.deserializeAttachment(), id = att.id, v = this.siege(id), e = t.e; if (att.spec && m.a !== 'voix' && m.a !== 'rtc') return; if (!att.spec) t.vu = Date.now();
    /* Table entre amis : celui qui l'a créée décide si on peut la regarder depuis la liste des tables. */
    /* Table entre amis : avant de lancer, celui qui l'a créée choisit si la partie compte les annonces. */
    if (m.a === 'jeu') { if (t.pub || t.hote !== id || t.phase !== 'salon') return; t.jeu = m.x === 'coinche' ? 'coinche' : 'belote'; await this.ecrire(); this.diffuser([]); return; }
    if (m.a === 'vote') { if (t.phase !== 'salon' || v < 0 || (m.x !== 501 && m.x !== 1001)) return; t.sieges[v].vote = m.x; await this.ecrire(); this.diffuser([]); return; }
    if (m.a === 'ann') { if (t.pub || t.hote !== id || t.phase !== 'salon') return; t.ann = !!m.x; await this.ecrire(); this.diffuser([]); return; }
    if (m.a === 'vis') { if (t.pub || t.hote !== id) return; t.vis = !!m.x; await this.ecrire(); this.diffuser([]); await this.signaler(); return; }
    /* Conversation de vive voix, entre amis seulement : le serveur dit qui a ouvert son micro et passe les messages de mise en relation ; la voix va d'un joueur à l'autre, jamais par ici. */
    if (m.a === 'dehors') { /* l'hôte retire un spectateur : x = son rang dans la liste de regards() */
      if (t.pub || t.hote !== id) return; const vus = []; let cible = '';
      for (const w of this.ctx.getWebSockets()) { const a = w.deserializeAttachment(); if (!a || a.parti || this.place(a) >= 0 || vus.includes(a.id)) continue; vus.push(a.id); }
      cible = vus[m.x | 0] || ''; if (!cible || (m.x | 0) < 0) return; t.hors = (t.hors || []).concat(cible).slice(-20);
      for (const w of this.ctx.getWebSockets()) { const a = w.deserializeAttachment(); if (a && a.id === cible && this.place(a) < 0) { try { w.send(JSON.stringify({ t: 'dehors' })); w.close(4003, 'dehors'); } catch (x) {} a.parti = 1; w.serializeAttachment(a); } }
      await this.ecrire(); this.diffuser([]); await this.signaler(); return;
    }
    if (m.a === 'voix') {
      if (t.pub) return; const x = [0, 1, 2].includes(m.x) ? m.x : 0;
      if (v < 0) { /* pas assis : il lui faut une des quatre places de parole, au salon de la table comme pendant la partie. Venu par la liste des tables, c'est un inconnu : il regarde sans parler. */
        if (att.spec) return;
        if (x && !(att.ps >= 4)) { const pris = this.voix(), k = [4, 5, 6, 7].find(i => !pris[i]); if (!k) { try { ws.send(JSON.stringify({ t: 'voixPleine' })); } catch (y) {} return; } att.ps = k; }
        if (!x) delete att.ps;
      }
      att.voix = x; ws.serializeAttachment(att); this.diffuser([]); return;
    }
    if (m.a === 'rtc') {
      const de = this.poste(att), to = m.to; if (t.pub || de < 0 || !att.voix || ![0, 1, 2, 3, 4, 5, 6, 7].includes(to) || to === de || !m.d || typeof m.d !== 'object') return;
      for (const w of this.ctx.getWebSockets()) { const a = w.deserializeAttachment(); if (a && !a.parti && a.voix && this.poste(a) === to) { try { w.send(JSON.stringify({ t: 'rtc', de, d: m.d })); } catch (x) {} } }
      return;
    }
    if (m.a === 'asseoir') {
      const s = m.s, nom = propre(m.nom); if (![0, 1, 2, 3].includes(s) || !nom || t.sieges[s] || t.pub || (v >= 0 && t.phase !== 'salon')) return;
      if (t.phase !== 'salon' && !PERMIS.includes(t.sieges.filter(Boolean).length + 1)) { try { ws.send(JSON.stringify({ t: 'refus', r: 'trois' })); } catch (x) {} return; }
      const vote = v >= 0 ? t.sieges[v].vote || 0 : 0; if (v >= 0) t.sieges[v] = null; t.sieges[s] = { id, nom, vote, img: ((ws.deserializeAttachment() || {}).img) | 0 }; await this.planifier(0, true); this.diffuser([]);
    } else if (m.a === 'tirage') { /* l'hôte tire les équipes au sort : ceux qui sont assis sont redistribués sur les quatre places */
      if (t.pub || t.hote !== id || t.phase !== 'salon' || t.sieges.filter(Boolean).length < 2) return;
      const a = t.sieges.slice(); for (let i = 3; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
      t.sieges = a; t.tir = (t.tir || 0) + 1; await this.planifier(0, true); this.diffuser([]);
    } else if (m.a === 'lever') {
      if (v < 0) return; t.sieges[v] = null; if (t.hote === id) { const a = t.sieges.find(Boolean); t.hote = a ? a.id : ''; } await this.planifier(0, true); this.diffuser([]);
    } else if (m.a === 'lancer') {
      if (t.phase !== 'salon' || t.pub || v < 0 || (t.hote !== id && this.presents().has(t.hote)) || !PERMIS.includes(t.sieges.filter(Boolean).length)) return; await this.demarrer(this.voter());
    } else if (!e || t.phase !== 'jeu' || v < 0) return;
    else if (m.a === 'enchere' || m.a === 'carte') {
      t.sieges[v].lent = 0; t.sieges[v].abs = 0;
      let ev; try { if (m.a === 'enchere') { if (e.phase !== 'encheres' || e.parle !== v) return; ev = M(t).encherir(e, String(m.x)); } else { if (e.phase !== 'jeu' || e.aQui !== v) return; ev = M(t).jouer(e, String(m.x)); } } catch (x) { this.diffuser([]); return; }
      await this.suite(ev);
    } else if (m.a === 'suite') { if (e.phase !== 'finDonne') return; M(t).donner(e, rng); await this.suite([{ t: 'donne' }]); }
    else if (m.a === 'raz') { if (t.pub || t.hote !== id) return; await this.demarrer(t.cible || 1001); }
    else if (m.a === 'rejouer') {
      if (e.phase !== 'finPartie') return; const S = t.serie, fini = S.fin || S.v[0] === 2 || S.v[1] === 2;
      if (m.x === 'suite' && !fini) { const belle = S.v[0] === 1 && S.v[1] === 1; if (belle) S.fin = true; await this.demarrer(belle ? ((t.cible || 1001) === 501 ? 1001 : 1501) : t.cible || 1001, true); } else await this.demarrer(t.cible || 1001);
    } else if (m.a === 'dire') {
      const n = m.n | 0; if (n < 0 || n >= NB_PHRASES || Date.now() - att.dit < 12000) return; att.dit = Date.now(); ws.serializeAttachment(att);
      for (const w of this.ctx.getWebSockets()) { const d = Math.max(0, this.siege(w.deserializeAttachment().id)); try { w.send(JSON.stringify({ t: 'dit', j: t.duo ? (v === d ? 0 : 2) : (v - d + 4) % 4, n })); } catch (x) {} }
    }
  }
  async webSocketClose(ws) { try { ws.serializeAttachment(Object.assign({}, ws.deserializeAttachment(), { parti: true })); } catch (x) {} try { ws.close(); } catch (x) {} const t = await this.lire(); if (!t) return; await this.planifier(0, true); this.diffuser([]); if (t.phase === 'jeu' && !this.humainsLa()) await this.signaler(); }
  async webSocketError(ws) { await this.webSocketClose(ws); }
}

/* La partie rapide : on met ensemble ceux qui arrivent dans la même demi-minute. */
/* Le classement de la belote en ligne, à part de celui du bar : 1 point par partie finie, 3 de plus pour une victoire, 10 parties comptées par jour au plus.
   Un tableau par mois (heure de Paris) et un depuis le début. Le serveur ne garde pas l'identifiant de l'appareil, seulement son empreinte. */
/* La salle : une table qui attend se libère au bout d'une minute et demie sans nouvelle, une partie au bout de 40 minutes. */
/* Trente-deux tables, quatre de chaque sorte. À 4 : 1 à 4 en 501 avec robots, 5 à 8 en 1 001 avec robots, 9 à 12 en 501 sans robot, 13 à 16 en 1 001 sans robot.
   À 2, face à face : 17 à 20 en 501 avec robot, 21 à 24 en 1 001 avec robot, 25 à 28 en 501 sans robot, 29 à 32 en 1 001 sans robot. « Sans robot » : la table attend d'être complète. */
/* Coinche, à 4, en 2 000 points : 33 à 36 avec robots, 37 à 40 sans robot. */
const TABLES_SALLE = 40, coinche = n => n > 32, cibleSalle = n => (coinche(n) ? 2000 : ((n - 1) >> 2) % 2 ? 1001 : 501), duo = n => n > 16 && n <= 32, quatre = n => (coinche(n) ? n > 36 : ((n - 1) >> 3) % 2 === 1), perime = x => Date.now() - x.t > (x.jeu ? 40 * MIN : 90000);
const POINTS = { partie: 1, victoire: 3, parJour: 10 }, LISTE = 20;
/* Les grades suivent les points gagnés depuis le début : Apprenti, Habitué, As du tapis, Roi de la belote. */
const GRADES = [0, 20, 60, 150], grade = p => GRADES.filter(s => p >= s).length - 1;
/* Le défi de la semaine (du lundi au dimanche, heure de Paris) : un par semaine, à tour de rôle ; réussi, il donne 5 points, une seule fois. */
const DEFIS = [{ k: 'g', but: 3, t: 'Gagner 3 parties à plusieurs' }, { k: 'j', but: 5, t: 'Finir 5 parties à plusieurs' }, { k: 'cap', but: 1, t: 'Réussir un capot dans une partie à plusieurs' }, { k: 'ec', but: 1, t: 'Gagner une partie avec 300 points d’avance' }], BONUS = 5;
function semaine() {
  const [a, m, j] = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()).split('-').map(Number);
  const d = new Date(Date.UTC(a, m - 1, j)), js = d.getUTCDay() || 7; d.setUTCDate(d.getUTCDate() + 4 - js);
  const n = Math.ceil(((d - Date.UTC(d.getUTCFullYear(), 0, 1)) / 86400000 + 1) / 7); return { cle: d.getUTCFullYear() + '-S' + n, n };
}
const paris = o => new Intl.DateTimeFormat('fr-CA', Object.assign({ timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit' }, o)).format(new Date());
async function empreinte(id) { const b = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('belote:' + id))); return Array.from(b.slice(0, 9), x => x.toString(16).padStart(2, '0')).join(''); }
export class Salon extends DurableObject {
  async compter(joueurs) {
    const mois = paris(), jour = paris({ day: '2-digit' }), S = this.ctx.storage;
    const W = semaine(), D = DEFIS[W.n % DEFIS.length], P = (await S.get('defi:' + W.cle)) || {}, bonus = {};
    for (const j of joueurs) {
      const h = j.h = await this.compte(await empreinte(j.id)), x = P[h] || { n: 0, ok: false }; if (x.ok) continue;
      x.n += D.k === 'j' ? 1 : D.k === 'g' ? (j.g ? 1 : 0) : D.k === 'cap' ? (j.cap ? 1 : 0) : j.g && j.ec >= 300 ? 1 : 0; if (x.n >= D.but) { x.ok = true; bonus[h] = true; } P[h] = x;
    }
    await S.put('defi:' + W.cle, P); const vieux = await S.get('defiCle'); if (vieux !== W.cle) { if (vieux) await S.delete('defi:' + vieux); await S.put('defiCle', W.cle); }
    for (const cle of ['cl:' + mois, 'cl:tout']) {
      const C = (await this.ctx.storage.get(cle)) || {};
      for (const j of joueurs) {
        const h = j.h, x = C[h] || { n: '', p: 0, j: 0, g: 0, d: '', q: 0 };
        if (bonus[h]) { x.p += BONUS; if (!x.n) x.n = String(j.nom || '').slice(0, 14); C[h] = x; }
        if (x.d !== jour) { x.d = jour; x.q = 0; } if (x.q >= POINTS.parJour) continue;
        x.q++; x.n = String(j.nom || '').slice(0, 14); x.j++; x.p += POINTS.partie; if (j.g) { x.g++; x.p += POINTS.victoire; } for (const c of ['cap', 'capc', 'bel', 'ded']) { const v = Math.min(50, Math.max(0, j[c] | 0)); if (v) x[c] = (x[c] || 0) + v; }
        /* Par jeu (belote, coinche, à deux) : parties et victoires. La série de victoires en cours et la meilleure, depuis le début seulement. */
        const k = j.v === 'c' || j.v === 'd' ? j.v : 'b', V = x.v || (x.v = {}), a = V[k] || (V[k] = [0, 0]); a[0]++; if (j.g) a[1]++;
        if (cle === 'cl:tout') { x.s = j.g ? (x.s || 0) + 1 : 0; if (x.s > (x.sm || 0)) x.sm = x.s; }
        C[h] = x;
      }
      const K = Object.keys(C); if (K.length > 1200) K.sort((a, b) => C[a].p - C[b].p).slice(0, K.length - 1000).forEach(k => delete C[k]);
      await this.ctx.storage.put(cle, C);
    }
  }
  async classement(id) {
    const mois = paris(), h = id ? await this.compte(await empreinte(id)) : '', r = { mois }, Tt = (await this.ctx.storage.get('cl:tout')) || {}, gr = x => grade(Tt[x] ? Tt[x].p : 0);
    const W = semaine(), D = DEFIS[W.n % DEFIS.length], P = ((await this.ctx.storage.get('defi:' + W.cle)) || {})[h] || { n: 0, ok: false };
    /* Les pseudos sont masqués, sauf le sien et ceux de ses amis. */
    const esp = h ? await this.ctx.storage.get('a:' + h) : null, clair = new Set([h].concat(esp ? esp.amis : [])), vu = (x, n) => (clair.has(x) ? String(n || '') : masque(n));
    r.defi = { t: D.t, but: D.but, n: Math.min(P.n, D.but), ok: !!P.ok, bonus: BONUS }; r.moi = { p: Tt[h] ? Tt[h].p : 0, j: Tt[h] ? Tt[h].j : 0, g: Tt[h] ? Tt[h].g : 0, cap: Tt[h] ? Tt[h].cap || 0 : 0, capc: Tt[h] ? Tt[h].capc || 0 : 0, bel: Tt[h] ? Tt[h].bel || 0 : 0, ded: Tt[h] ? Tt[h].ded || 0 : 0, gr: gr(h), seuils: GRADES, v: (Tt[h] && Tt[h].v) || {}, s: Tt[h] ? Tt[h].s || 0 : 0, sm: Tt[h] ? Tt[h].sm || 0 : 0 };
    for (const [k, cle] of [['m', 'cl:' + mois], ['t', 'cl:tout']]) {
      const C = (await this.ctx.storage.get(cle)) || {}, T = Object.keys(C).sort((a, b) => C[b].p - C[a].p || C[b].g - C[a].g || C[a].j - C[b].j), i = T.indexOf(h);
      r[k] = T.slice(0, LISTE).map((x, n) => ({ r: n + 1, n: vu(x, C[x].n), p: C[x].p, j: C[x].j, g: C[x].g, gr: gr(x), moi: x === h }));
      if (i >= LISTE) r[k].push({ r: i + 1, n: vu(h, C[h].n), p: C[h].p, j: C[h].j, g: C[h].g, gr: gr(h), moi: true });
      /* le code ami de chaque joueur classé qui a un espace : il sert à ouvrir sa fiche, rien d'autre */
      const E = T.length ? await this.ctx.storage.get(T.slice(0, LISTE).map(x => 'a:' + x)) : new Map(); r[k].forEach((l, n) => { const o = n < LISTE ? E.get('a:' + T[n]) : null; if (o && o.c) l.c = o.c; });
      /* Entre amis : soi et ses amis, pseudos en clair, dans le même ordre. Et ses propres chiffres par jeu pour ce tableau. */
      r['a' + k] = T.filter(x => clair.has(x)).slice(0, LISTE).map((x, n) => ({ r: n + 1, n: String(C[x].n || ''), p: C[x].p, j: C[x].j, g: C[x].g, gr: gr(x), moi: x === h }));
      if (C[h]) r['moi' + k] = { p: C[h].p, j: C[h].j, g: C[h].g, v: C[h].v || {}, r: i + 1 };
    }
    r.pal = await palmares(this.ctx.storage, vu, gr);
    return r;
  }
  /* Les amis, sans compte : chaque appareil a un identifiant secret (gardé ici en empreinte seulement), un pseudo et un « code ami » à donner.
     On garde la liste d'amis, les demandes reçues et envoyées, et l'heure du dernier passage pour dire qui est en ligne. « effacer » retire tout. */
  /* Espace joueur : un pseudo ne va qu'à une personne (« ap:<pseudo sans accent ni majuscule> »). Un code secret, choisi par le serveur, sert à reprendre son espace sur un autre appareil. */
  async compte(h) { return (await this.ctx.storage.get('ad:' + h)) || h; } /* un appareil relié renvoie à l'espace de son joueur */
  async reprendre(d) {
    const S = this.ctx.storage, h2 = await empreinte(d.id), H = /^[A-Z2-9]{6}$/.test(d.code || '') ? await S.get('ac:' + d.code) : await S.get('ap:' + norme(d.pseudo)) /* par le code de liaison (code ami + code secret), ou à l'ancienne par le pseudo */, o = H ? await S.get('a:' + H) : null;
    if (!o || !o.s || o.s !== String(d.secret || '').toUpperCase()) return { erreur: 'faux' };
    const r = await this.rattacher(d, h2, H, o, false); if (r) return r;
    return this.amis({ id: d.id, op: '' });
  }
  /* Cet appareil rejoint l'espace H : ce qu'il avait commencé de son côté s'efface, ses points suivent. Avec un mot de passe, le plus ancien appareil cède sa place quand il y en a déjà huit. */
  async rattacher(d, h2, H, o, tourne) {
    const S = this.ctx.storage;
    if ((await this.compte(h2)) !== H) {
      if ((o.app || []).length >= 8) { if (!tourne) return { erreur: 'plein' }; await S.delete('ad:' + o.app.shift()); }
      if (await S.get('a:' + h2)) await this.amis({ id: d.id, op: 'effacer' }); /* l'espace que cet appareil avait commencé de son côté */
      /* les points et les parties déjà comptés sur cet appareil rejoignent l'espace */
      for (const cle of ['cl:' + paris(), 'cl:tout']) { const C = await S.get(cle); if (C && C[h2]) { const a = C[H] || { n: o.n, p: 0, j: 0, g: 0, d: '', q: 0 }, b = C[h2]; a.p += b.p; a.j += b.j; a.g += b.g; for (const c of ['cap', 'capc', 'bel', 'ded']) if (b[c]) a[c] = (a[c] || 0) + b[c]; if (b.v) { a.v = a.v || {}; for (const k in b.v) { const u = a.v[k] || (a.v[k] = [0, 0]); u[0] += b.v[k][0] | 0; u[1] += b.v[k][1] | 0; } } if ((b.sm || 0) > (a.sm || 0)) a.sm = b.sm; C[H] = a; delete C[h2]; await S.put(cle, C); } }
      await S.put('ad:' + h2, H); o.app = (o.app || []).concat(h2); await S.put('a:' + H, o);
    }
    return null;
  }
  /* Le compte : un pseudo et un mot de passe, les mêmes sur tous ses appareils. Le mot de passe n'est jamais gardé : seulement son empreinte (PBKDF2, SHA-256, 100 000 tours, sel tiré au hasard par compte).
     « inscrire » crée l'espace avec son mot de passe, ou pose un mot de passe sur l'espace que cet appareil a déjà (points et amis gardés). « connecter » ouvre son espace sur cet appareil. « changer » demande l'ancien.
     Cinq mots de passe faux de suite ferment la porte un quart d'heure. */
  async empreinteMdp(mdp, sel) {
    const c = await crypto.subtle.importKey('raw', new TextEncoder().encode(String(mdp)), 'PBKDF2', false, ['deriveBits']);
    return hex(new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: dehex(sel), iterations: 100000 }, c, 256)));
  }
  async poserMdp(o, mdp) { const sel = hex(crypto.getRandomValues(new Uint8Array(16))); o.mp = { sel, h: await this.empreinteMdp(mdp, sel) }; delete o.mpe; }
  async bonMdp(o, mdp) { if (!o || !o.mp) return false; const a = await this.empreinteMdp(mdp, o.mp.sel), b = o.mp.h; let x = a.length ^ b.length; for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i % b.length); return x === 0; }
  async acces(d) {
    const S = this.ctx.storage, h2 = await empreinte(d.id), ici = Date.now(), mdp = String(d.mdp || ''), ok = mdp.length >= 6 && mdp.length <= 72;
    if (d.op === 'connecter') {
      const H = await S.get('ap:' + norme(d.pseudo)), o = H ? await S.get('a:' + H) : null;
      if (!o) return { erreur: 'faux' };
      if (!o.mp) return { erreur: 'sansMdp' }; /* un espace d'avant les comptes : le mot de passe se pose depuis l'appareil qui l'a */
      if (o.mpe && o.mpe.n >= 5 && ici - o.mpe.t < 900000) return { erreur: 'bloque' };
      if (!(await this.bonMdp(o, mdp))) { o.mpe = { n: (o.mpe && ici - o.mpe.t < 900000 ? o.mpe.n : 0) + 1, t: ici }; await S.put('a:' + H, o); return { erreur: 'faux' }; }
      if (o.mpe) { delete o.mpe; await S.put('a:' + H, o); }
      await this.rattacher(d, h2, H, o, true);
      return this.amis({ id: d.id, op: '' });
    }
    const h = await this.compte(h2); let moi = await S.get('a:' + h);
    if (d.op === 'inscrire') {
      if (!ok) return { erreur: 'mdpCourt' };
      if (moi && moi.mp) return { erreur: 'deja' };
      if (!moi) { const r = await this.amis({ id: d.id, op: 'entrer', nom: d.nom, vis: d.vis, img: d.img }); if (r.absent || r.erreur) return r; moi = await S.get('a:' + h); }
      else if (propre(d.nom) && propre(d.nom) !== moi.n) { const r = await this.amis({ id: d.id, op: 'entrer', nom: d.nom }); if (r.note === 'pris' || r.note === 'tot') return { erreur: r.note }; moi = await S.get('a:' + h); } /* le pseudo tiré au hasard laisse la place à celui du compte */
      await this.poserMdp(moi, mdp); if (melOk(d.mel)) moi.mel = d.mel; await S.put('a:' + h, moi);
      return this.amis({ id: d.id, op: '' });
    }
    if (d.op === 'changer') {
      if (!moi || !moi.mp) return { erreur: 'espace' }; if (!ok) return { erreur: 'mdpCourt' };
      if (moi.mpe && moi.mpe.n >= 5 && ici - moi.mpe.t < 900000) return { erreur: 'bloque' };
      if (!(await this.bonMdp(moi, d.ancien))) { moi.mpe = { n: (moi.mpe && ici - moi.mpe.t < 900000 ? moi.mpe.n : 0) + 1, t: ici }; await S.put('a:' + h, moi); return { erreur: 'faux' }; }
      await this.poserMdp(moi, mdp); await S.put('a:' + h, moi);
      return this.amis({ id: d.id, op: '' });
    }
    if (d.op === 'mel') { /* ajouter, changer ou retirer son adresse e-mail : le mot de passe est redemandé */
      if (!moi || !moi.mp) return { erreur: 'espace' }; if (!(await this.bonMdp(moi, mdp))) return { erreur: 'faux' };
      if (!d.mel) delete moi.mel; else if (!melOk(d.mel)) return { erreur: 'mel' }; else moi.mel = d.mel; await S.put('a:' + h, moi);
      return this.amis({ id: d.id, op: '' });
    }
    /* Mot de passe oublié : un lien à usage unique, valable 30 minutes, part à l'adresse du compte s'il en a une. La réponse est la même dans tous les cas, pour ne pas dire quels pseudos ont un compte. */
    if (d.op === 'oubli') {
      const H = await S.get('ap:' + norme(d.pseudo)), o = H ? await S.get('a:' + H) : null;
      if (!o || !o.mp || !o.mel || (o.ob && ici - o.ob.t < 300000)) return { ok: true };
      const j = hex(crypto.getRandomValues(new Uint8Array(20))), e = hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('oubli:' + j))));
      if (o.ob) await S.delete('ro:' + o.ob.h); o.ob = { h: e, t: ici }; await S.put('a:' + H, o); await S.put('ro:' + e, H);
      return { ok: true, envoi: { a: o.mel, nom: o.n, jeton: j } }; /* « envoi » ne sort pas du serveur : la porte d'entrée envoie le message et le retire de la réponse */
    }
    if (d.op === 'renouveler') {
      if (!ok) return { erreur: 'mdpCourt' };
      const e = hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('oubli:' + String(d.jeton || ''))))), H = await S.get('ro:' + e), o = H ? await S.get('a:' + H) : null;
      if (!o || !o.ob || o.ob.h !== e || ici - o.ob.t > 1800000) return { erreur: 'perime' };
      await this.poserMdp(o, mdp); delete o.ob; await S.put('a:' + H, o); await S.delete('ro:' + e);
      await this.rattacher(d, h2, H, o, true);
      return this.amis({ id: d.id, op: '' });
    }
    return { erreur: 'op' };
  }
  /* La fiche d'un joueur, ouverte en touchant son pseudo : grade, statistiques, de quoi le demander en ami. Son pseudo reste masqué pour qui n'est pas son ami. Pas de message privé. */
  async fiche(d) {
    const S = this.ctx.storage, h = await this.compte(await empreinte(d.id)), parLien = /^[A-Z2-9]{12}$/.test(d.lien || ''), k = parLien ? await S.get('al:' + d.lien) : /^[A-Z2-9]{6}$/.test(d.code || '') ? await S.get('ac:' + d.code) : null, o = k ? await S.get('a:' + k) : null; if (!o) return { erreur: 'inconnu' };
    const moi = await S.get('a:' + h), x = ((await S.get('cl:tout')) || {})[k] || {}, ami = !!moi && moi.amis.includes(k), soi = k === h, clair = ami || soi || parLien || !!o.vis; /* un joueur qui s'affiche en ligne montre son pseudo à tous */
    return { fiche: { c: o.c, n: clair ? o.n : masque(o.n), clair, i: o.img | 0, moi: soi, ami, env: !!moi && moi.env.includes(k), dem: !!moi && moi.dem.includes(k), la: (ami || soi) && Date.now() - o.vu < 100000, gr: grade(x.p || 0), p: x.p || 0, j: x.j || 0, g: x.g || 0, cap: x.cap || 0, capc: x.capc || 0, bel: x.bel || 0, ded: x.ded || 0 } };
  }
  /* La table « chez soi » : chaque espace joueur a sa table à lui, toujours au même code. Lui et ses amis y entrent d'un toucher, sans se donner de code ; personne d'autre. Vide, elle s'efface comme les autres et se rouvre à la demande. */
  async chez(d) {
    const S = this.ctx.storage, h = await this.compte(await empreinte(d.id)), moi = await S.get('a:' + h); if (!moi) return { erreur: 'espace' };
    let k = h, o = moi; if (/^[A-Z2-9]{6}$/.test(d.code || '') && d.code !== moi.c) { k = await S.get('ac:' + d.code); o = k ? await S.get('a:' + k) : null; if (!o || !moi.amis.includes(k)) return { erreur: 'ami' }; }
    const cle = d.jeu === 'tarot' ? 'chezT' : 'chez', DO = d.jeu === 'tarot' ? this.env.TABLE_TAROT : this.env.TABLE; /* une table à soi par jeu : belote et coinche, ou tarot */
    const ouvrir = async code => (await DO.get(DO.idFromName(code)).fetch('https://table/init', { method: 'POST', body: JSON.stringify({ code, pub: false, chez: o.n }) })).status;
    if (o[cle]) { await ouvrir(o[cle]); return { chez: o[cle], nom: o.n, moi: k === h }; } /* 409 : elle est déjà ouverte, c'est bien la sienne */
    for (let i = 0; i < 6; i++) { const code = nouveauCode(); if ((await ouvrir(code)) === 200) { o[cle] = code; await S.put('a:' + k, o); return { chez: code, nom: o.n, moi: k === h }; } }
    return { erreur: 'plein' };
  }
  async amis(d) {
    const S = this.ctx.storage, h = await this.compte(await empreinte(d.id)), cle = 'a:' + h, ici = Date.now(), sans = (A, x) => A.filter(y => y !== x); let moi = await S.get(cle), note = '';
    if (d.op === 'effacer') {
      if (moi) { if ((await S.get('ap:' + norme(moi.n))) === h) await S.delete('ap:' + norme(moi.n)); for (const x of moi.app || []) await S.delete('ad:' + x); for (const k of new Set(moi.amis.concat(moi.dem, moi.env))) { const o = await S.get('a:' + k); if (o) { o.amis = sans(o.amis, h); o.dem = sans(o.dem, h); o.env = sans(o.env, h); await S.put('a:' + k, o); } } await S.delete([cle, 'ac:' + moi.c].concat(moi.li ? ['al:' + moi.li] : [])); const LA = (await S.get('la')) || {}; if (LA[h]) { delete LA[h]; await S.put('la', LA); } }
      return { absent: true };
    }
    const nom = propre(d.nom);
    if (!moi) { if (!nom || d.op !== 'entrer') return { absent: true, gens: await this.gens(h, null, ici) }; const pris = await S.get('ap:' + norme(nom)); if (pris && pris !== h) return { absent: true, erreur: 'pris' }; if (norme(nom).length < 2) return { absent: true, erreur: 'court' }; let c = ''; for (let i = 0; i < 8 && !c; i++) { const x = nouveauCode(); if (!(await S.get('ac:' + x))) c = x; } if (!c) return { erreur: 'plein' }; moi = { n: nom, c, amis: [], dem: [], env: [], vu: ici, table: '' }; await S.put('ac:' + c, h); }
    if (nom && nom !== moi.n && d.op === 'entrer') { const pris = await S.get('ap:' + norme(nom)); if (moi.nl && ici - moi.nl < 86400000) note = 'tot'; /* un seul changement de pseudo par 24 heures ; le premier, après la création, est libre */ else if ((pris && pris !== h) || norme(nom).length < 2) note = 'pris'; else { if ((await S.get('ap:' + norme(moi.n))) === h) await S.delete('ap:' + norme(moi.n)); moi.n = nom; moi.nl = ici; } }
    { const np = 'ap:' + norme(moi.n), t = await S.get(np); if (!t) await S.put(np, h); moi.dbl = !!(t && t !== h); } /* un espace d'avant les pseudos uniques prend son pseudo s'il est libre */
    if (!moi.s) moi.s = secret();
    if (d.vis !== undefined) moi.vis = !!d.vis; if (d.img !== undefined) moi.img = Math.min(9, Math.max(0, d.img | 0)); /* visible des joueurs en ligne ou non ; son image */
    if (d.op === 'lienNeuf' && moi.li) { await S.delete('al:' + moi.li); moi.li = ''; } /* un nouveau lien : l'ancien ne marche plus */
    if (!moi.li) { moi.li = jeton(); await S.put('al:' + moi.li, h); }
    moi.vu = ici; moi.table = /^((T-)?[A-Z2-9]{6}|T-S\d{1,2})$/.test(d.table || '') ? d.table : '';
    const k = /^[A-Z2-9]{12}$/.test(d.lien || '') ? (await S.get('al:' + d.lien)) || null : /^[A-Z2-9]{6}$/.test(d.code || '') ? await S.get('ac:' + d.code) : d.pseudo ? (await S.get('ap:' + norme(d.pseudo))) || null : null, o = k && k !== h ? await S.get('a:' + k) : null;
    const lier = () => { moi.dem = sans(moi.dem, k); moi.env = sans(moi.env, k); o.dem = sans(o.dem, h); o.env = sans(o.env, h); if (!moi.amis.includes(k)) moi.amis.push(k); if (!o.amis.includes(h)) o.amis.push(h); };
    const neuf = () => { o.neuf = (o.neuf || []).concat(moi.n).slice(-5); }; /* l'autre l'apprend à son prochain passage */
    if (d.op === 'demander') {
      if (k === h) note = 'soi'; else if (!o) note = 'inconnu'; else if (moi.amis.includes(k)) note = 'deja';
      else if (moi.amis.length >= 50 || o.amis.length >= 50 || o.dem.length >= 30 || moi.env.length >= 30) note = 'plein';
      else if (moi.dem.includes(k)) { lier(); note = 'amis'; }
      else { if (!o.dem.includes(h)) o.dem.push(h); if (!moi.env.includes(k)) moi.env.push(k); note = 'envoye'; }
    } else if (d.op === 'lier') { /* venu par le lien d'invitation d'un joueur : ce lien vaut son accord, on est amis tout de suite */
      if (!/^[A-Z2-9]{12}$/.test(d.lien || '')) note = 'inconnu'; else if (k === h) note = 'soi'; else if (!o) note = 'perime'; else if (moi.amis.includes(k)) note = 'deja';
      else if (moi.amis.length >= 50 || o.amis.length >= 50) note = 'plein'; else { lier(); neuf(); note = 'amis'; }
    } else if (d.op === 'repondre' && o && moi.dem.includes(k)) { if (d.ok && moi.amis.length < 50 && o.amis.length < 50) { lier(); neuf(); note = 'amis'; } else { moi.dem = sans(moi.dem, k); o.env = sans(o.env, h); } }
    else if (d.op === 'inviter' && o && moi.amis.includes(k)) { /* inviter un ami à sa table : l'invitation s'affiche chez lui à son prochain passage, et s'efface au bout de trois minutes */
      const sn = d.salle | 0; if (moi.table || (sn >= 1 && sn <= TABLES_SALLE)) { o.inv = { c: moi.c, n: moi.n, table: moi.table, salle: moi.table ? 0 : sn, t: ici }; note = 'invite'; } }
    else if (d.op === 'retirer' && o) { moi.amis = sans(moi.amis, k); moi.env = sans(moi.env, k); moi.dem = sans(moi.dem, k); o.amis = sans(o.amis, h); o.dem = sans(o.dem, h); o.env = sans(o.env, h); }
    if (o && ['demander', 'repondre', 'retirer', 'inviter', 'lier'].includes(d.op)) await S.put('a:' + k, o);
    const inv = moi.inv && ici - moi.inv.t < 180000 ? moi.inv : null; if (moi.inv) delete moi.inv;
    const nv = moi.neuf || []; if (moi.neuf) delete moi.neuf;
    await S.put(cle, moi);
    /* où sont mes amis : à une table entre amis (son code), ou à une table de la salle (son numéro) */
    const SA = (await S.get('salle')) || {}, ou = x => { for (const n in SA) if (!perime(SA[n]) && SA[n].hs.includes(x)) return { n: +n, jeu: !!SA[n].jeu, plein: SA[n].noms.filter(Boolean).length >= (duo(+n) ? 2 : 4), oeil: SA[n].jeu ? SA[n].oeil : '' }; return null; };
    const fiche = async x => { const f = await S.get('a:' + x); if (!f) return null; const la = ici - f.vu < 100000, w = la ? ou(x) : null; return { c: f.c, n: f.n, i: f.img | 0, la, table: la ? f.table : '', salle: w ? w.n : 0, jeu: w ? w.jeu : false, plein: w ? w.plein : false, oeil: w ? w.oeil : '' }; };
    const amis = (await Promise.all(moi.amis.map(fiche))).filter(Boolean).sort((a, b) => b.la - a.la || a.n.localeCompare(b.n));
    const gens = await this.gens(h, moi, ici, ou);
    return { mdp: !!moi.mp, mel: moi.mel ? moi.mel.replace(/^(.).*(@.*)$/, '$1***$2') : '', lien: moi.li, vis: moi.vis, img: moi.img | 0, neuf: nv.length ? nv : undefined, gens, code: moi.c, nom: moi.n, attente: note === 'tot' ? 86400000 - (ici - moi.nl) : undefined, app: 1 + (moi.app || []).length, unique: !moi.dbl, secret: d.op === 'secret' ? moi.s : undefined, note, inv: inv || undefined, amis, dem: (await Promise.all(moi.dem.map(fiche))).filter(Boolean).map(x => ({ c: x.c, n: x.n, i: x.i })), env: moi.env.length };
  }
  /* Qui est là : les joueurs en ligne qui ont choisi d'être visibles, avec leur pseudo entier, leur image et la table où ils sont. Tenu dans « la », mis à jour à chaque passage (toutes les 20 secondes), oublié après 100 secondes. */
  async gens(h, moi, ici, ou) {
    const S = this.ctx.storage, LA = (await S.get('la')) || {}; let change = false;
    for (const x in LA) if (ici - LA[x].t > 100000) { delete LA[x]; change = true; }
    if (moi && moi.vis) { const a = LA[h]; if (!a || a.n !== moi.n || a.i !== (moi.img | 0) || a.table !== moi.table || ici - a.t > 15000) { LA[h] = { t: ici, n: moi.n, c: moi.c, i: moi.img | 0, table: moi.table }; change = true; } }
    else if (LA[h]) { delete LA[h]; change = true; }
    if (change) await S.put('la', LA);
    const SA0 = (await S.get('salle')) || {}; let occ = 0; for (const n in SA0) if (!perime(SA0[n]) && SA0[n].noms.some(Boolean)) occ++;
    if (!ou) { const SA = SA0; ou = x => { for (const n in SA) if (!perime(SA[n]) && SA[n].hs.includes(x)) return { n: +n, jeu: !!SA[n].jeu, plein: SA[n].noms.filter(Boolean).length >= (duo(+n) ? 2 : 4), oeil: SA[n].jeu ? SA[n].oeil : '' }; return null; }; }
    const K = Object.keys(LA).filter(x => x !== h), R = [];
    for (const x of K.slice(0, 60)) { const a = LA[x], w = ou(x), ami = !!moi && moi.amis.includes(x), pub = /^T-S\d{1,2}$/.test(a.table || '');
      R.push({ c: a.c, n: a.n, i: a.i, ami, env: !!moi && moi.env.includes(x), dem: !!moi && moi.dem.includes(x), table: ami || pub ? a.table : '', prive: !ami && !pub && !!a.table, tarot: /^T-/.test(a.table || ''), salle: w ? w.n : 0, jeu: w ? w.jeu : false, plein: w ? w.plein : false, oeil: w ? w.oeil : '' }); }
    return { n: K.length, occ, l: R.sort((a, b) => b.ami - a.ami || a.n.localeCompare(b.n)) };
  }
  /* Entretien (route /admin, secret du propriétaire) : les espaces joueur dont le pseudo est exactement celui demandé, et les lignes de classement à ce nom ou à ces espaces.
     « supprimer » en garde d'abord une copie entière sous la clé « sauv:<date> », puis les retire comme le ferait « Tout effacer ». */
  async admin(d) {
    const S = this.ctx.storage, nom = String(d.pseudo || ''), R = { espaces: {}, classements: {} }, sans = (A, x) => (A || []).filter(y => y !== x); if (!nom) return { erreur: 'pseudo' };
    for (const [k, o] of await S.list({ prefix: 'a:' })) if (o && o.n === nom) R.espaces[k.slice(2)] = o;
    for (const p of ['cl:', 'defi:']) for (const [k, C] of await S.list({ prefix: p })) for (const h in C || {}) if (R.espaces[h] || (p === 'cl:' && C[h] && C[h].n === nom)) (R.classements[k] = R.classements[k] || {})[h] = C[h];
    R.pseudo = (await S.get('ap:' + norme(nom))) || '';
    if (d.op !== 'supprimer') return R;
    await S.put('sauv:' + new Date().toISOString(), R);
    for (const h in R.espaces) { const o = R.espaces[h];
      for (const x of o.app || []) await S.delete('ad:' + x);
      for (const k of new Set([].concat(o.amis || [], o.dem || [], o.env || []))) { const f = await S.get('a:' + k); if (f) { f.amis = sans(f.amis, h); f.dem = sans(f.dem, h); f.env = sans(f.env, h); await S.put('a:' + k, f); } }
      if ((await S.get('ap:' + norme(o.n))) === h) await S.delete('ap:' + norme(o.n));
      await S.delete(['a:' + h, 'ac:' + o.c].concat(o.li ? ['al:' + o.li] : []));
    }
    const LA = (await S.get('la')) || {}; let ch = false; for (const h in R.espaces) if (LA[h]) { delete LA[h]; ch = true; } if (ch) await S.put('la', LA);
    for (const k in R.classements) { const C = await S.get(k); if (C) { for (const h in R.classements[k]) delete C[h]; await S.put(k, C); } }
    return Object.assign(R, { fait: true, libre: !(await S.get('ap:' + norme(nom))) });
  }
  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === '/admin') return Response.json(await this.admin(await req.json()));
    if (url.pathname === '/amis') { const d = await req.json(); return Response.json(d.op === 'reprendre' ? await this.reprendre(d) : ['inscrire', 'connecter', 'changer', 'mel', 'oubli', 'renouveler'].includes(d.op) ? await this.acces(d) : d.op === 'fiche' ? await this.fiche(d) : d.op === 'chez' ? await this.chez(d) : await this.amis(d)); }
    /* Pour le tarot : à qui sont ces appareils (empreinte de l'espace), et qui sont leurs amis. Route interne, jamais ouverte au public. */
    if (url.pathname === '/qui') { const R = []; for (const i of (await req.json()).ids) { if (!i) { R.push(null); continue; } const h = await this.compte(await empreinte(i)), a = await this.ctx.storage.get('a:' + h); R.push({ h, n: a ? a.n : '', amis: a ? a.amis : [], app: a && a.app ? a.app : [] }); } return Response.json(R); }
    /* Pour le tarot encore : les codes amis de ces joueurs (pour ouvrir leur fiche), ou le joueur d'un code. Route interne elle aussi. */
    if (url.pathname === '/codes') { const d = await req.json(); if (d.c) return Response.json({ h: (await this.ctx.storage.get('ac:' + d.c)) || '' }); const K = [...new Set(d.hs.filter(Boolean))].slice(0, 128), E = K.length ? await this.ctx.storage.get(K.map(x => 'a:' + x)) : new Map(); if (d.vis) return Response.json(d.hs.map(x => { const o = x ? E.get('a:' + x) : null; return !!(o && o.vis); })); return Response.json(d.hs.map(x => { const o = x ? E.get('a:' + x) : null; return o && o.c ? o.c : ''; })); }
    if (url.pathname === '/classement') return Response.json(await this.classement(url.searchParams.get('id') || ''));
    if (url.pathname === '/suivi') {
      const d = await req.json(), T = (await this.ctx.storage.get('tables')) || {};
      if (d.on) T[d.code] = { oeil: d.oeil, pub: d.pub, noms: d.noms, scores: d.scores, cible: d.cible, t: Date.now() }; else delete T[d.code];
      await this.ctx.storage.put('tables', T);
      if (d.salle >= 1 && d.salle <= TABLES_SALLE && Array.isArray(d.vrais) && Array.isArray(d.ids)) {
        const S = (await this.ctx.storage.get('salle')) || {}, x = S[d.salle], att = d.att && d.vrais.some(Boolean);
        if ((att || d.on) && (!x || x.code === d.code || perime(x))) { const hs = []; for (const i of d.ids) hs.push(i ? await this.compte(await empreinte(i)) : ''); S[d.salle] = { code: d.code, oeil: d.oeil, noms: d.vrais, hs, jeu: !d.att, scores: d.scores, cible: d.cible, t: Date.now() }; }
        else if (x && x.code === d.code) delete S[d.salle];
        await this.ctx.storage.put('salle', S);
      }
      if (d.fin && Array.isArray(d.joueurs)) { try { await this.compter(d.joueurs); } catch (x) {} }
      if (d.fin) { const F = (await this.ctx.storage.get('faites')) || []; F.unshift({ t: Date.now(), pub: d.pub, noms: d.noms, scores: d.scores, cible: d.cible }); await this.ctx.storage.put('faites', F.slice(0, 50)); }
      return new Response('ok');
    }
    if (url.pathname === '/liste' || url.pathname === '/oeil') {
      const T = (await this.ctx.storage.get('tables')) || {}, ici = Date.now(); let change = false;
      for (const k in T) if (ici - T[k].t > 40 * MIN) { delete T[k]; change = true; }
      if (change) await this.ctx.storage.put('tables', T);
      if (url.pathname === '/oeil') { const k = Object.keys(T).find(x => T[x].oeil === url.searchParams.get('o')); return k ? Response.json({ code: k }) : Response.json({ erreur: 'introuvable' }, { status: 404 }); }
      /* La salle : quatre tables ouvertes, où l'on s'assoit sans code. Les pseudos y sont masqués, sauf le sien et ceux de ses amis. */
      const S = (await this.ctx.storage.get('salle')) || {}, id = url.searchParams.get('id') || '', h = id ? await this.compte(await empreinte(id)) : '', esp = h ? await this.ctx.storage.get('a:' + h) : null, clair = new Set([h].concat(esp ? esp.amis : [])), salle = [];
      const HS = []; for (let n = 1; n <= TABLES_SALLE; n++) if (S[n] && !perime(S[n])) for (const v of S[n].hs) if (v) HS.push('a:' + v); const EC = HS.length ? await this.ctx.storage.get(HS.slice(0, 128)) : new Map(), cd = v => { const o = v ? EC.get('a:' + v) : null; return o && o.c ? o.c : ''; }, vs = v => { const o = v ? EC.get('a:' + v) : null; return !!(o && o.vis); };
      for (let n = 1; n <= TABLES_SALLE; n++) { const x = S[n] && !perime(S[n]) ? S[n] : null; salle.push(x ? { n, noms: x.noms.map((v, k) => (v ? (x.hs[k] && (clair.has(x.hs[k]) || vs(x.hs[k])) ? v : masque(v)) : '')), moi: h ? x.hs.indexOf(h) : -1, cs: x.hs.map(cd), am: x.hs.map(v => !!v && v !== h && clair.has(v)), jeu: x.jeu, scores: x.scores, cible: cibleSalle(n), q: quatre(n), d: duo(n), k: coinche(n), oeil: x.jeu ? x.oeil : '' } : { n, noms: ['', '', '', ''], moi: -1, jeu: false, cible: cibleSalle(n), q: quatre(n), d: duo(n), k: coinche(n) }); }
      return Response.json({ salle, cours: Object.values(T).sort((a, b) => b.t - a.t).slice(0, 30), faites: (await this.ctx.storage.get('faites')) || [] });
    }
    if (url.pathname === '/asseoir') {
      const n = +url.searchParams.get('n'), S = (await this.ctx.storage.get('salle')) || {}, x = S[n] && !perime(S[n]) ? S[n] : null;
      if (!(n >= 1 && n <= TABLES_SALLE)) return Response.json({ erreur: 'introuvable' }, { status: 404 });
      if (x) return x.jeu ? Response.json({ erreur: 'partie', oeil: x.oeil }) : x.noms.filter(Boolean).length < (duo(n) ? 2 : 4) ? Response.json({ code: x.code }) : Response.json({ erreur: 'pleine' });
      for (let i = 0; i < 6; i++) {
        const code = nouveauCode(), r = await this.env.TABLE.get(this.env.TABLE.idFromName(code)).fetch('https://table/init', { method: 'POST', body: JSON.stringify({ code, pub: true, salle: n }) });
        if (r.ok) { S[n] = { code, oeil: '', noms: ['', '', '', ''], hs: ['', '', '', ''], jeu: false, t: Date.now() }; await this.ctx.storage.put('salle', S); return Response.json({ code }); }
      }
      return Response.json({ erreur: 'plein' }, { status: 503 });
    }
    let c = await this.ctx.storage.get('c'); const ici = Date.now();
    if (c && ici < c.jusqu && c.n < 4) { c.n++; await this.ctx.storage.put('c', c); return Response.json({ code: c.code }); }
    for (let i = 0; i < 6; i++) {
      const code = nouveauCode(), r = await this.env.TABLE.get(this.env.TABLE.idFromName(code)).fetch('https://table/init', { method: 'POST', body: JSON.stringify({ code, pub: true }) });
      if (r.ok) { await this.ctx.storage.put('c', { code, jusqu: ici + ATTENTE_HASARD - 5000, n: 1 }); return Response.json({ code }); }
    }
    return Response.json({ erreur: 'plein' }, { status: 503 });
  }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), o = req.headers.get('Origin') || '', permis = ORIGINES.includes(o) || (env.DEV && !!o);
    const h = { 'Cache-Control': 'no-store', Vary: 'Origin', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' }; if (permis) h['Access-Control-Allow-Origin'] = o;
    const json = (d, s) => new Response(JSON.stringify(d), { status: s || 200, headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8' }, h) });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: Object.assign({ 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400' }, h) });
    if (!permis) return json({ erreur: 'origine' }, 403);
    try {
      /* Entretien, réservé au propriétaire du site : il faut le secret ADMIN du Worker (jamais dans le dépôt). Sans secret posé, l'adresse n'existe pas. */
      if (url.pathname === '/admin') {
        const cle = req.headers.get('X-Admin') || ''; if (req.method !== 'POST' || !env.ADMIN || env.ADMIN.length < 30 || cle !== env.ADMIN) return json({ erreur: 'introuvable' }, 404);
        const d = await req.json(), q = { pseudo: String(d.pseudo || ''), op: d.op === 'supprimer' ? 'supprimer' : 'voir' };
        const b = await (await env.SALON.get(env.SALON.idFromName('salon')).fetch('https://salon/admin', { method: 'POST', body: JSON.stringify(q) })).json();
        const t = await (await env.SALON_TAROT.get(env.SALON_TAROT.idFromName('salon')).fetch('https://salon/admin', { method: 'POST', body: JSON.stringify(Object.assign({ hs: Object.keys(b.espaces || {}) }, q)) })).json();
        return json({ belote: b, tarot: t });
      }
      if (url.pathname.startsWith('/tarot/')) return await routeTarot(req, env, url, json);
      const sa = /^\/salle\/(\d{1,2})$/.exec(url.pathname);
      if (req.method === 'POST' && (url.pathname === '/creer' || url.pathname === '/hasard' || sa)) {
        if (env.LIMITE && !(await env.LIMITE.limit({ key: req.headers.get('CF-Connecting-IP') || '' })).success) return json({ erreur: 'trop' }, 429);
        if (sa) { const r = await env.SALON.get(env.SALON.idFromName('salon')).fetch('https://salon/asseoir?n=' + sa[1]); return json(await r.json(), r.status); }
        if (url.pathname === '/hasard') { const r = await env.SALON.get(env.SALON.idFromName('salon')).fetch('https://salon/'); return json(await r.json(), r.status); }
        for (let i = 0; i < 6; i++) { const code = nouveauCode(), r = await env.TABLE.get(env.TABLE.idFromName(code)).fetch('https://table/init', { method: 'POST', body: JSON.stringify({ code }) }); if (r.ok) return json({ code }); }
        return json({ erreur: 'plein' }, 503);
      }
      const salon = env.SALON.get(env.SALON.idFromName('salon'));
      if (req.method === 'GET' && url.pathname === '/classement') { const id = url.searchParams.get('id') || '', r = await salon.fetch('https://salon/classement?id=' + (/^[a-z0-9]{16,40}$/.test(id) ? id : '')); return json(await r.json(), r.status); }
      /* Pour les essais en local seulement (wrangler dev --var DEV:1) : déclarer une partie finie sans la jouer. */
      if (env.DEV && req.method === 'POST' && url.pathname === '/dev/suivi') { await salon.fetch('https://salon/suivi', { method: 'POST', body: await req.text() }); return json({ ok: true }); }
      if (req.method === 'POST' && url.pathname === '/amis') {
        if (+(req.headers.get('Content-Length') || 0) > 400) return json({ erreur: 'long' }, 413);
        const d = await req.json().catch(() => null); if (!d || typeof d !== 'object' || !/^[a-z0-9]{16,40}$/.test(d.id || '')) return json({ erreur: 'id' }, 400);
        if ((d.op === 'demander' || d.op === 'reprendre' || d.op === 'inscrire' || d.op === 'connecter' || d.op === 'changer' || d.op === 'mel' || d.op === 'oubli' || d.op === 'renouveler' || d.op === 'inviter' || d.op === 'chez' || d.op === 'lier' || d.op === 'lienNeuf') && env.LIMITE && !(await env.LIMITE.limit({ key: 'ami:' + (req.headers.get('CF-Connecting-IP') || '') })).success) return json({ erreur: 'trop' }, 429);
        const r = await salon.fetch('https://salon/amis', { method: 'POST', body: JSON.stringify({ id: d.id, op: String(d.op || ''), nom: d.nom, code: String(d.code || '').toUpperCase(), lien: String(d.lien || '').toUpperCase().slice(0, 12), vis: d.vis === undefined ? undefined : !!d.vis, img: d.img === undefined ? undefined : d.img | 0, pseudo: propre(d.pseudo), secret: String(d.secret || '').slice(0, 12), mdp: String(d.mdp || '').slice(0, 80), ancien: String(d.ancien || '').slice(0, 80), mel: String(d.mel || '').trim().toLowerCase().slice(0, 120), jeton: String(d.jeton || '').slice(0, 40), table: d.table, salle: d.salle | 0, jeu: d.jeu === 'tarot' ? 'tarot' : '', ok: !!d.ok }) });
        const R = await r.json(), courrier = !!(env.BREVO || env.DEV); if (R && typeof R === 'object') R.courrier = courrier;
        if (R && R.envoi) { const v = R.envoi; delete R.envoi; if (env.BREVO) await courriel(env, v); else if (env.DEV) R.dev = v.jeton; }
        return json(R, r.status);
      }
      if (req.method === 'GET' && url.pathname === '/tables') { const id = url.searchParams.get('id') || '', r = await salon.fetch('https://salon/liste?id=' + (/^[a-z0-9]{16,40}$/.test(id) ? id : '')); return json(await r.json(), r.status); }
      /* Regarder une table de la liste : on y entre par son « œil », jamais par son code, et sans pouvoir s'asseoir. */
      const w = /^\/v\/([A-Z2-9]{8})$/.exec(url.pathname); let code = '';
      if (w && req.method === 'GET') { const r = await salon.fetch('https://salon/oeil?o=' + w[1]); if (!r.ok) return json({ erreur: 'introuvable' }, 404); code = (await r.json()).code; url.searchParams.set('spec', '1'); }
      const m = w ? null : /^\/t\/([A-Z2-9]{6})$/.exec(url.pathname); if (m) { code = m[1]; url.searchParams.delete('spec'); }
      if (code && req.method === 'GET') {
        const r = await env.TABLE.get(env.TABLE.idFromName(code)).fetch(new Request('https://table/ws' + url.search, req));
        return r.status === 101 ? r : json(await r.json().catch(() => ({ erreur: 'refus' })), r.status);
      }
      return json({ erreur: 'inconnu' }, 404);
    } catch (e) { return json({ erreur: 'panne' }, 500); }
  }
};
