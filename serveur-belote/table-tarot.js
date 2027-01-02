/* Le tarot à plusieurs : une table = un Durable Object, comme à la belote (worker.js). Les règles et les robots viennent de la page (espace-jeux/tarot-moteur.js).
   Chaque joueur ne reçoit que sa main ; l'écart, le chien caché et le partenaire du preneur à 5 ne sont jamais envoyés à ceux qui n'ont pas à les connaître.
   L'espace joueur (pseudo, amis, appareils reliés) est celui de la belote : SalonTarot le demande au Salon. La salle, les parties terminées et le classement du tarot sont à part. */
import { DurableObject } from 'cloudflare:workers';
import T from '../espace-jeux/tarot-moteur.js';

const LETTRES = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', NB_PHRASES = 12, MIN = 60000, ATTENTE = 30000, OUBLI = 30 * MIN;
const PRENOMS = ['Marcel', 'Ginette', 'Lucien', 'Le Pélican', 'Simone', 'Raymond', 'Josiane', 'Gérard', 'Monique', 'Dédé', 'Paulette', 'Jeannot', 'Colette', 'Roger', 'Mireille', 'Fernand', 'Nicole', 'Gaston', 'Yvette', 'Bébert', 'Odette', 'Mimile', 'Huguette', 'Jojo', 'Lulu', 'Nénette', 'Riton', 'Mado', 'Tonton Pierrot', 'La Josette'];
const rng = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
const tirerNoms = n => { const a = PRENOMS.slice(), r = []; while (r.length < n) r.push(a.splice(Math.floor(rng() * a.length), 1)[0]); return r; };
const propre = n => String(n || '').replace(/[\u0000-\u001f\u007f<>&"'`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14);
const nouveauCode = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), x => LETTRES[x % LETTRES.length]).join('');
const masque = n => { const a = Array.from(String(n || '')); return a.length ? a[0] + '****' + (a.length > 1 ? a[a.length - 1] : '') : '****'; };
const IA = { mondes: 40, ms: 120 };
/* La salle : vingt-quatre tables, quatre de chaque sorte. À 3 : 1 à 4 avec robots, 5 à 8 sans ; à 4 : 9 à 16 ; à 5 : 17 à 24. Chaque partie fait un tour : chacun donne une fois. */
const TABLES = 24, nbS = n => 3 + ((n - 1) >> 3), pleinS = n => ((n - 1) >> 2) % 2 === 1, perime = x => Date.now() - x.t > (x.jeu ? 40 * MIN : 90000);
const JOUEUR = 5, VOIX = 9; /* places 0 à 4 : les joueurs ; 5 à 8 : les spectateurs qui ont ouvert leur micro */
const salonT = env => env.SALON_TAROT.get(env.SALON_TAROT.idFromName('salon'));

export class TableTarot extends DurableObject {
  constructor(ctx, env) { super(ctx, env); try { ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); } catch (x) {} }
  async lire() { if (this.t === undefined) this.t = (await this.ctx.storage.get('t')) || null; return this.t; }
  async ecrire() { await this.ctx.storage.put('t', this.t); }
  /* Une page muette depuis 35 secondes compte comme absente. */
  presents() { const s = new Set(); for (const w of this.ctx.getWebSockets()) { const a = w.deserializeAttachment(); if (!a || a.spec || a.parti) continue; let d = null; try { d = this.ctx.getWebSocketAutoResponseTimestamp(w); } catch (x) {} if (d && Date.now() - d.getTime() > 35000) continue; s.add(a.id); } return s; }
  siege(id) { return this.t.sieges.findIndex(s => s && s.id === id); }
  place(a) { return !a || a.spec ? -1 : this.siege(a.id); }
  libre() { return this.t.sieges.slice(0, this.t.n).indexOf(null); }
  nbAssis() { return this.t.sieges.filter(Boolean).length; }
  humainsLa() { const p = this.presents(); return this.t.sieges.some(s => s && p.has(s.id)); }
  regards() { const vus = new Set(), L = []; for (const w of this.ctx.getWebSockets()) { const a = w.deserializeAttachment(); if (!a || a.parti || this.place(a) >= 0 || vus.has(a.id)) continue; vus.add(a.id); L.push(a.nom || ''); } return L; }
  voix() { const r = Array(VOIX).fill(0); if (this.t.pub) return r; for (const w of this.ctx.getWebSockets()) { const a = w.deserializeAttachment(); if (!a || a.parti || !a.voix) continue; const k = this.siege(a.id); if (k >= 0) r[k] = a.voix; else if (a.ps >= JOUEUR && a.ps < VOIX) r[a.ps] = a.voix; } return r; }
  poste(a) { const k = a ? this.siege(a.id) : -1; return k >= 0 ? k : a && a.voix && a.ps >= JOUEUR ? a.ps : -1; }
  aQui() { const e = this.t.e; return e.phase === 'encheres' ? e.parle : e.phase === 'appel' || e.phase === 'ecart' ? e.preneur : e.phase === 'jeu' ? e.aQui : -1; }
  /* Dire à la salle où en est la table. Une panne ici ne doit jamais gêner le jeu. */
  async signaler(fin) {
    try {
      const t = this.t, e = t.e, S = t.sieges.slice(0, t.n), r = { code: t.code, oeil: t.oeil, pub: t.pub, n: t.n, noms: S.map(s => (s ? masque(s.nom) : '')), scores: e ? e.scores : [], donne: e ? Math.min(e.nd, e.donnes.length + (e.phase === 'finPartie' ? 0 : 1)) : 0, nd: e ? e.nd : t.n * t.tours };
      r.on = !!((t.pub || t.vis) && t.phase === 'jeu' && e && e.phase !== 'finPartie' && this.humainsLa()); if (fin) r.fin = true;
      if (t.salle) { r.salle = t.salle; r.att = t.phase === 'salon'; r.vrais = S.map(s => (s ? s.nom : '')); r.ids = S.map(s => (s ? s.id : '')); }
      if (fin && e && S.filter(Boolean).length >= 2) { const R = T.rangs(e.scores); r.joueurs = S.map((s, k) => { if (!s) return null; const P = e.donnes.filter(d => d.p === k); return { id: s.id, nom: s.nom, g: R[k] === 1, ct: P.filter(d => d.fait).length, cu: P.filter(d => !d.fait).length, gs: P.filter(d => d.fait && d.c >= 4).length, ga: P.filter(d => d.fait && d.c >= 2).length, pb: e.donnes.filter(d => d.pb === (d.p === k || d.a === k ? 1 : -1)).length, po: e.donnes.reduce((n, d) => n + d.po.filter(x => x[0] === k).length, 0), cm: P.filter(d => d.ch > 0).length }; }).filter(Boolean); }
      await salonT(this.env).fetch('https://salon/suivi', { method: 'POST', body: JSON.stringify(r) });
    } catch (x) {}
  }

  async fetch(req) {
    const url = new URL(req.url); let t = await this.lire();
    if (url.pathname === '/init') {
      if (t) return new Response('pris', { status: 409 }); const d = await req.json(), salle = d.salle | 0;
      t = this.t = { code: d.code, ordis: tirerNoms(5), pub: !!salle, chez: salle ? '' : propre(d.chez), salle, n: salle ? nbS(salle) : [3, 4, 5].includes(d.n) ? d.n : 4, tours: 1, hote: '', sieges: [null, null, null, null, null], phase: 'salon', e: null, v: [0, 0, 0, 0, 0], vu: Date.now(), oeil: nouveauCode() + nouveauCode().slice(0, 2), vis: false, debut: salle ? Date.now() + ATTENTE : 0 };
      await this.ecrire(); await this.ctx.storage.setAlarm(salle ? t.debut : Date.now() + OUBLI); return new Response('ok');
    }
    if (!t) return Response.json({ erreur: 'introuvable' }, { status: 404 });
    if (req.headers.get('Upgrade') !== 'websocket') return Response.json({ ok: true, phase: t.phase, pub: t.pub });
    const id = url.searchParams.get('id') || ''; if (!/^[a-z0-9]{16,40}$/.test(id)) return new Response('id', { status: 400 });
    if (this.ctx.getWebSockets().length >= 14) return new Response('plein', { status: 429 });
    const paire = new WebSocketPair(), spec = url.searchParams.get('spec') === '1', img = Math.min(9, Math.max(0, url.searchParams.get('img') | 0)), nom = propre(url.searchParams.get('nom')); this.ctx.acceptWebSocket(paire[1]); paire[1].serializeAttachment({ id, dit: 0, spec, img, nom });
    /* Un spectateur que l'hôte a retiré ne revient pas regarder cette table. */
    if (t.hors && t.hors.includes(id) && this.siege(id) < 0) { try { paire[1].send(JSON.stringify({ t: 'dehors' })); paire[1].close(4003, 'dehors'); } catch (x) {} return new Response(null, { status: 101, webSocket: paire[0] }); }
    if (spec) { this.diffuser([]); return new Response(null, { status: 101, webSocket: paire[0] }); }
    t.vu = Date.now();
    if (t.pub && t.phase === 'salon' && this.siege(id) < 0) { const s = this.libre(); if (s >= 0) t.sieges[s] = { id, img, nom: nom || 'Joueur ' + (s + 1) }; if (pleinS(t.salle) && this.libre() < 0) t.debut = Date.now() + 5000; }
    { const k = this.siege(id); if (k >= 0) { t.sieges[k].abs = 0; t.sieges[k].lent = 0; t.sieges[k].img = img; } }
    if (!t.pub && (!t.hote || (t.hote !== id && !this.presents().has(t.hote) && t.phase === 'salon'))) t.hote = id;
    await this.planifier(0, true); this.diffuser([]); if (t.phase === 'jeu' || t.salle) await this.signaler();
    return new Response(null, { status: 101, webSocket: paire[0] });
  }

  /* Ce qu'un joueur a le droit de voir, tourné pour qu'il soit toujours à la place 0. */
  vue(v, ev, presents) {
    const t = this.t, e = t.e, n = t.n, d = v < 0 ? 0 : v, r = j => (j < 0 || j === undefined ? -1 : (j - d + n) % n), tour = A => Array.from({ length: n }, (_, k) => A[(k + d) % n]), cacher = t.pub && v < 0;
    const pli = P => P.map(x => ({ j: r(x.j), c: x.c })), res = x => x && Object.assign({}, x, { x: tour(x.x) });
    const nomDe = (s, k) => (s ? (cacher ? masque(s.nom) : s.nom) : t.ordis[k]), sait = e && (e.su || (v >= 0 && v === e.assoc));
    const m = { t: 'etat', chez: t.chez || '', code: t.code, pub: t.pub, phase: t.phase, n, tours: t.tours, assis: v >= 0, moi: v, voix: this.voix(), vis: !!t.vis, regards: this.regards().map(x => (x && cacher ? masque(x) : x)), hote: !!t.hote && v >= 0 && t.sieges[v].id === t.hote, salle: t.salle, plein: !!t.salle && pleinS(t.salle), v: tour(t.v),
      places: t.sieges.slice(0, n).map((s, k) => (s ? { nom: nomDe(s, k), moi: k === v, la: presents.has(s.id) } : null)),
      noms: tour(t.sieges.slice(0, n).map((s, k) => (s ? { nom: nomDe(s, k), la: presents.has(s.id), img: s.img | 0 } : { nom: nomDe(null, k), ordi: true }))),
      reste: Math.max(0, (t.phase === 'salon' ? t.debut : t.echeance || 0) - Date.now()) };
    if (e && t.phase === 'jeu') {
      const fini = e.phase === 'finDonne' || e.phase === 'finPartie';
      m.e = { v: 1, jeu: 'tarot', n, tours: e.tours, nd: e.nd, scores: tour(e.scores), donneur: r(e.donneur), phase: e.phase, donnes: e.donnes.map(x => ({ p: r(x.p), a: r(x.a), ap: x.ap, c: x.c, b: x.b, pts: x.pts, fait: x.fait, v: x.v, x: tour(x.x), pb: x.pb, pg: x.pg, ch: x.ch })) };
      if (e.mains) Object.assign(m.e, { parle: r(e.parle), aQui: r(e.aQui), paroles: e.paroles.map(x => ({ j: r(x.j), c: x.c })), preneur: r(e.preneur), contrat: e.contrat, appel: e.appel, assoc: sait ? r(e.assoc) : -1, su: e.su, montre: e.montre, chelem: e.chelem, sec: r(e.sec), nb: e.nb, plisA: e.plisA, pli: pli(e.pli), jou: tour(e.jou), ecartA: e.ecartA, poi: e.poi.map(x => Object.assign({}, x, { j: r(x.j) })),
        dernier: e.dernier && { pli: pli(e.dernier.pli), g: r(e.dernier.g) }, res: res(e.res), chien: e.montre || fini ? e.chien : e.chien.map(() => ''), ecart: fini || (v >= 0 && v === e.preneur) ? e.ecart : e.ecart.map(() => ''), mains: tour(e.mains).map((M, k) => (k === 0 && v >= 0 ? M : e.phase === 'passee' && e.sec >= 0 && r(e.sec) === k ? M : M.map(() => ''))) });
    }
    m.ev = (ev || []).map(x => Object.assign({}, x, x.j === undefined ? null : { j: r(x.j) }, x.g === undefined ? null : { g: r(x.g) }, x.pli ? { pli: pli(x.pli) } : null, x.res ? { res: res(x.res) } : null));
    return m;
  }
  diffuser(ev) { const p = this.presents(); for (const w of this.ctx.getWebSockets()) { try { const a = w.deserializeAttachment(), m = this.vue(this.place(a), ev, p); if (a && a.spec) { m.spec = true; m.code = ''; } if (a && m.moi < 0) m.poste = this.poste(a); w.send(JSON.stringify(m)); } catch (x) {} } }
  async planifier(pause, garder) {
    const t = this.t, e = t.e, p = this.presents(); let d; pause = pause || 0;
    if (t.phase === 'salon') d = t.pub ? Math.max(0, t.debut - Date.now()) : OUBLI;
    else if (!t.sieges.some(s => s && p.has(s.id))) d = OUBLI;
    else if (e.phase === 'attente') d = 1500; else if (e.phase === 'passee') d = (e.sec >= 0 ? 4500 : 2200) + pause;
    else if (e.phase === 'finDonne') d = garder && t.echeance > Date.now() ? t.echeance - Date.now() : 14000;
    else if (e.phase === 'finPartie') d = OUBLI;
    else {
      const s = t.sieges[this.aQui()], base = e.phase === 'ecart' ? 90000 : t.pub ? 30000 : 45000;
      d = !s ? 1000 + pause : p.has(s.id) ? (s.lent ? Math.min(base, e.phase === 'ecart' ? 30000 : 12000) : base) + pause : s.abs ? 2500 + pause : 8000 + pause;
      if (garder && s && p.has(s.id) && t.echeance > Date.now() && t.tourDe === s.id) d = t.echeance - Date.now(); t.tourDe = s ? s.id : '';
    }
    t.echeance = Date.now() + d; await this.ecrire(); await this.ctx.storage.setAlarm(t.echeance);
  }
  async demarrer() { const t = this.t; t.phase = 'jeu'; t.e = T.nouvelle({ n: t.n, tours: t.tours, donneur: Math.floor(rng() * t.n) }); const ev = T.donner(t.e, rng); await this.planifier(1800); this.diffuser(ev); await this.signaler(); }
  async suite(ev) {
    const t = this.t, e = t.e, a = k => ev.some(x => x.t === k), fin = e.phase === 'finPartie' && !e.compte;
    if (fin) { e.compte = true; const R = T.rangs(e.scores); R.forEach((x, k) => { if (x === 1) t.v[k]++; }); }
    await this.planifier((a('pli') ? 1900 : a('chien') ? 3500 : a('prise') ? 1500 : a('donne') ? 1800 : 0) + (a('poignee') ? 2600 : 0) + (a('appel') ? 1200 : 0)); this.diffuser(ev);
    if (fin || a('donne') || a('finDonne')) await this.signaler(fin);
  }
  /* Le coup d'un robot, ou de l'ordinateur à la place d'un joueur absent ou trop lent. */
  robot() {
    const e = this.t.e; if (e.phase === 'encheres') return T.encherir(e, T.parler(e, e.parle)); if (e.phase === 'appel') return T.appeler(e, T.choisirAppel(e));
    if (e.phase === 'ecart') return T.ecarter(e, T.choisirEcart(e), !this.t.sieges[e.preneur] && T.tenterChelem(e)); return T.jouer(e, T.choisir(e, e.aQui, rng, IA), T.montrerPoignee(e, e.aQui));
  }
  async alarm() {
    const t = await this.lire(); if (!t) return; const e = t.e;
    if (!this.humainsLa() && (t.phase !== 'salon' || !t.pub || !this.nbAssis())) {
      if (Date.now() - t.vu >= OUBLI - 5000 || (t.pub && t.phase === 'salon')) { for (const w of this.ctx.getWebSockets()) { try { w.close(1000, 'fin'); } catch (x) {} } if (t.salle) { t.sieges = [null, null, null, null, null]; t.phase = 'salon'; await this.signaler(); } await this.ctx.storage.deleteAll(); this.t = null; return; }
      await this.signaler(); await this.planifier(); return;
    }
    if (t.phase === 'salon') {
      if (!t.pub) { await this.planifier(); return; }
      const p = this.presents(); t.sieges = t.sieges.map(s => (s && p.has(s.id) ? s : null)); const n = this.nbAssis(); await this.signaler();
      if (!n) { await this.ctx.storage.deleteAll(); this.t = null; return; }
      if (pleinS(t.salle) && n < t.n) { t.debut = Date.now() + ATTENTE; await this.planifier(); this.diffuser([]); return; }
      await this.demarrer(); return;
    }
    const q = this.aQui(); if (q >= 0) { const s = t.sieges[q]; if (s) { if (this.presents().has(s.id)) s.lent = 1; else s.abs = 1; } await this.suite(this.robot()); return; }
    if (['attente', 'passee', 'finDonne'].includes(e.phase)) await this.suite(T.donner(e, rng)); else await this.planifier();
  }
  async webSocketMessage(ws, brut) {
    if (typeof brut !== 'string' || brut.length > 12000) return; let m; try { m = JSON.parse(brut); } catch (x) { return; }
    const t = await this.lire(); if (!t || !m || typeof m.a !== 'string' || (m.a !== 'rtc' && brut.length > 400)) return;
    const att = ws.deserializeAttachment(), id = att.id, v = this.siege(id), e = t.e, salon = t.phase === 'salon', hote = !t.pub && t.hote === id; if (att.spec && m.a !== 'voix' && m.a !== 'rtc') return; if (!att.spec) t.vu = Date.now();
    /* Avant de lancer, celui qui a créé la table choisit le nombre de joueurs et la longueur de la partie. */
    if (m.a === 'reg') { if (!hote || !salon) return; if ([3, 4, 5].includes(m.n) && m.n !== t.n) { const S = t.sieges.filter(Boolean); if (S.length > m.n) { try { ws.send(JSON.stringify({ t: 'refus', r: 'trop' })); } catch (x) {} return; } t.n = m.n; if (t.sieges.slice(t.n).some(Boolean)) t.sieges = S.concat([null, null, null, null, null]).slice(0, 5); t.v = [0, 0, 0, 0, 0]; } if ([1, 2, 3].includes(m.tours)) t.tours = m.tours; await this.ecrire(); this.diffuser([]); return; }
    if (m.a === 'vis') { if (!hote) return; t.vis = !!m.x; await this.ecrire(); this.diffuser([]); await this.signaler(); return; }
    if (m.a === 'dehors') { /* l'hôte retire un spectateur : x = son rang dans la liste de regards() */
      if (t.pub || t.hote !== id) return; const vus = []; let cible = '';
      for (const w of this.ctx.getWebSockets()) { const a = w.deserializeAttachment(); if (!a || a.parti || this.place(a) >= 0 || vus.includes(a.id)) continue; vus.push(a.id); }
      cible = vus[m.x | 0] || ''; if (!cible || (m.x | 0) < 0) return; t.hors = (t.hors || []).concat(cible).slice(-20);
      for (const w of this.ctx.getWebSockets()) { const a = w.deserializeAttachment(); if (a && a.id === cible && this.place(a) < 0) { try { w.send(JSON.stringify({ t: 'dehors' })); w.close(4003, 'dehors'); } catch (x) {} a.parti = 1; w.serializeAttachment(a); } }
      await this.ecrire(); this.diffuser([]); await this.signaler(); return;
    }
    if (m.a === 'voix') {
      if (t.pub) return; const x = [0, 1, 2].includes(m.x) ? m.x : 0;
      if (v < 0) { if (att.spec) return; if (x && !(att.ps >= JOUEUR)) { const pris = this.voix(), k = [5, 6, 7, 8].find(i => !pris[i]); if (!k) { try { ws.send(JSON.stringify({ t: 'voixPleine' })); } catch (y) {} return; } att.ps = k; } if (!x) delete att.ps; }
      att.voix = x; ws.serializeAttachment(att); this.diffuser([]); return;
    }
    if (m.a === 'rtc') {
      const de = this.poste(att), to = m.to; if (t.pub || de < 0 || !att.voix || !Number.isInteger(to) || to < 0 || to >= VOIX || to === de || !m.d || typeof m.d !== 'object') return;
      for (const w of this.ctx.getWebSockets()) { const a = w.deserializeAttachment(); if (a && !a.parti && a.voix && this.poste(a) === to) { try { w.send(JSON.stringify({ t: 'rtc', de, d: m.d })); } catch (x) {} } } return;
    }
    if (m.a === 'asseoir') {
      const s = m.s, nom = propre(m.nom); if (!Number.isInteger(s) || s < 0 || s >= t.n || !nom || t.sieges[s] || t.pub || (v >= 0 && !salon)) return;
      if (v >= 0) t.sieges[v] = null; t.sieges[s] = { id, nom, img: att.img | 0 }; await this.planifier(0, true); this.diffuser([]);
    } else if (m.a === 'lever') {
      if (v < 0) return; t.sieges[v] = null; if (t.hote === id) { const a = t.sieges.find(Boolean); t.hote = a ? a.id : ''; } await this.planifier(0, true); this.diffuser([]); if (t.salle) await this.signaler();
    } else if (m.a === 'lancer') { if (!salon || t.pub || v < 0 || (t.hote !== id && this.presents().has(t.hote)) || this.nbAssis() < 2) return; await this.demarrer(); }
    else if (!e || t.phase !== 'jeu' || v < 0) return;
    else if (['enchere', 'appel', 'ecart', 'carte'].includes(m.a)) {
      if (this.aQui() !== v) return; let ev;
      try { ev = m.a === 'enchere' ? T.encherir(e, String(m.x)) : m.a === 'appel' ? T.appeler(e, String(m.x)) : m.a === 'ecart' ? T.ecarter(e, Array.isArray(m.x) ? m.x.map(String) : [], !!m.ch) : T.jouer(e, String(m.x), !!m.po); } catch (x) { this.diffuser([]); return; }
      t.sieges[v].lent = 0; t.sieges[v].abs = 0; await this.suite(ev);
    } else if (m.a === 'suite') { if (e.phase === 'finDonne') await this.suite(T.donner(e, rng)); }
    else if (m.a === 'raz') { if (hote) await this.demarrer(); }
    else if (m.a === 'rejouer') { if (e.phase === 'finPartie') await this.demarrer(); }
    else if (m.a === 'dire') {
      const n = m.n | 0; if (n < 0 || n >= NB_PHRASES || Date.now() - att.dit < 12000) return; att.dit = Date.now(); ws.serializeAttachment(att);
      for (const w of this.ctx.getWebSockets()) { const d = Math.max(0, this.place(w.deserializeAttachment())); try { w.send(JSON.stringify({ t: 'dit', j: (v - d + t.n) % t.n, n })); } catch (x) {} }
    }
  }
  async webSocketClose(ws) { try { ws.serializeAttachment(Object.assign({}, ws.deserializeAttachment(), { parti: true })); } catch (x) {} try { ws.close(); } catch (x) {} const t = await this.lire(); if (!t) return; await this.planifier(0, true); this.diffuser([]); if (t.phase === 'jeu' && !this.humainsLa()) await this.signaler(); }
  async webSocketError(ws) { await this.webSocketClose(ws); }
}

/* Le classement du tarot : mêmes points et mêmes grades qu'à la belote. 1 point par partie finie à plusieurs, 3 de plus pour une victoire, 10 parties comptées par jour. */
const POINTS = { partie: 1, victoire: 3, parJour: 10 }, LISTE = 20, GRADES = [0, 20, 60, 150], grade = p => GRADES.filter(s => p >= s).length - 1, COMPTES = ['ct', 'cu', 'gs', 'ga', 'pb', 'po', 'cm'];
const DEFIS = [{ k: 'g', but: 3, t: 'Gagner 3 parties à plusieurs' }, { k: 'ga', but: 3, t: 'Réussir 3 gardes à plusieurs' }, { k: 'j', but: 5, t: 'Finir 5 parties à plusieurs' }, { k: 'pb', but: 1, t: 'Mener le Petit au bout à plusieurs' }], BONUS = 5;
const paris = o => new Intl.DateTimeFormat('fr-CA', Object.assign({ timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit' }, o)).format(new Date());
function semaine() { const [a, m, j] = paris({ day: '2-digit' }).split('-').map(Number), d = new Date(Date.UTC(a, m - 1, j)), js = d.getUTCDay() || 7; d.setUTCDate(d.getUTCDate() + 4 - js); const n = Math.ceil(((d - Date.UTC(d.getUTCFullYear(), 0, 1)) / 86400000 + 1) / 7); return { cle: d.getUTCFullYear() + '-S' + n, n }; }
/* Le palmarès : les trois premiers du mois d'avant, s'il y en a. Même masque des pseudos que le classement. */
export async function palmares(S, vu, gr) {
  const [a, m] = paris().split('-').map(Number), cle = (m === 1 ? a - 1 : a) + '-' + String(m === 1 ? 12 : m - 1).padStart(2, '0'), C = await S.get('cl:' + cle); if (!C) return null;
  const T = Object.keys(C).sort((x, y) => C[y].p - C[x].p || C[y].g - C[x].g || C[x].j - C[y].j).slice(0, 3); return T.length ? { mois: cle, l: T.map((x, n) => ({ r: n + 1, n: vu(x, C[x].n), p: C[x].p, gr: gr(x) })) } : null;
}
export class SalonTarot extends DurableObject {
  async qui(ids) { const r = await this.env.SALON.get(this.env.SALON.idFromName('salon')).fetch('https://salon/qui', { method: 'POST', body: JSON.stringify({ ids }) }); return r.json(); }
  async codes(q) { const r = await this.env.SALON.get(this.env.SALON.idFromName('salon')).fetch('https://salon/codes', { method: 'POST', body: JSON.stringify(q) }); return r.json(); }
  /* La fiche d'un joueur : ses compteurs du tarot. Son pseudo et l'amitié viennent de l'espace joueur commun (POST /amis, op « fiche »). */
  async fiche(c) { const { h } = await this.codes({ c }), t = (h && ((await this.ctx.storage.get('cl:tout')) || {})[h]) || {}, r = { gr: grade(t.p || 0) }; for (const k of ['p', 'j', 'g'].concat(COMPTES)) r[k] = t[k] || 0; return r; }
  /* Un appareil relié après coup : ce qu'il avait gagné de son côté rejoint l'espace de son joueur. */
  reunir(C, q) { let change = false; for (const x of q.app) if (C[x] && x !== q.h) { const b = C[x], a = C[q.h] || (C[q.h] = { n: q.n || b.n, p: 0, j: 0, g: 0, d: '', q: 0 }); for (const k of ['p', 'j', 'g'].concat(COMPTES)) if (b[k]) a[k] = (a[k] || 0) + b[k]; if ((b.sm || 0) > (a.sm || 0)) a.sm = b.sm; delete C[x]; change = true; } return change; }
  async compter(J) {
    const S = this.ctx.storage, mois = paris(), jour = paris({ day: '2-digit' }), Q = await this.qui(J.map(j => j.id)), W = semaine(), D = DEFIS[W.n % DEFIS.length], P = (await S.get('defi:' + W.cle)) || {}, bonus = {};
    J.forEach((j, i) => { const h = Q[i].h, x = P[h] || { n: 0, ok: false }; if (x.ok) return; x.n += D.k === 'j' ? 1 : D.k === 'g' ? +!!j.g : j[D.k] | 0; if (x.n >= D.but) { x.ok = true; bonus[h] = true; } P[h] = x; });
    await S.put('defi:' + W.cle, P); const vieux = await S.get('defiCle'); if (vieux !== W.cle) { if (vieux) await S.delete('defi:' + vieux); await S.put('defiCle', W.cle); }
    for (const cle of ['cl:' + mois, 'cl:tout']) {
      const C = (await S.get(cle)) || {};
      J.forEach((j, i) => {
        const q = Q[i], h = q.h; this.reunir(C, q); const x = C[h] || { n: '', p: 0, j: 0, g: 0, d: '', q: 0 }; C[h] = x; x.n = String(j.nom || '').slice(0, 14); if (bonus[h]) x.p += BONUS;
        if (x.d !== jour) { x.d = jour; x.q = 0; } if (x.q >= POINTS.parJour) return;
        x.q++; x.j++; x.p += POINTS.partie; if (j.g) { x.g++; x.p += POINTS.victoire; } for (const k of COMPTES) { const v = Math.min(50, Math.max(0, j[k] | 0)); if (v) x[k] = (x[k] || 0) + v; }
        if (cle === 'cl:tout') { x.s = j.g ? (x.s || 0) + 1 : 0; if (x.s > (x.sm || 0)) x.sm = x.s; } /* série de victoires en cours, et la meilleure */
      });
      const K = Object.keys(C); if (K.length > 1200) K.sort((a, b) => C[a].p - C[b].p).slice(0, K.length - 1000).forEach(k => delete C[k]); await S.put(cle, C);
    }
  }
  async classement(id) {
    const S = this.ctx.storage, mois = paris(), q = id ? (await this.qui([id]))[0] : { h: '', amis: [], app: [] }, h = q.h, clair = new Set([h].concat(q.amis)), r = { mois }, W = semaine(), D = DEFIS[W.n % DEFIS.length], P = ((await S.get('defi:' + W.cle)) || {})[h] || { n: 0, ok: false };
    const lire = async cle => { const C = (await S.get(cle)) || {}; if (h && this.reunir(C, q)) await S.put(cle, C); return C; }, Tt = await lire('cl:tout'), Cm = await lire('cl:' + mois), gr = x => grade(Tt[x] ? Tt[x].p : 0), t = Tt[h] || {};
    r.defi = { t: D.t, but: D.but, n: Math.min(P.n, D.but), ok: !!P.ok, bonus: BONUS }; r.moi = { gr: gr(h), seuils: GRADES, s: t.s || 0, sm: t.sm || 0 }; for (const k of ['p', 'j', 'g'].concat(COMPTES)) r.moi[k] = t[k] || 0;
    for (const [k, C] of [['m', Cm], ['t', Tt]]) {
      const L = Object.keys(C).sort((a, b) => C[b].p - C[a].p || C[b].g - C[a].g || C[a].j - C[b].j), i = L.indexOf(h), ligne = (x, n) => ({ r: n + 1, n: clair.has(x) ? C[x].n : masque(C[x].n), p: C[x].p, j: C[x].j, g: C[x].g, gr: gr(x), moi: x === h });
      const cs = await this.codes({ hs: L.slice(0, LISTE) }); r[k] = L.slice(0, LISTE).map(ligne); r[k].forEach((l, n) => { if (cs[n]) l.c = cs[n]; }); if (i >= LISTE) r[k].push(ligne(h, i));
      /* Entre amis : soi et ses amis, pseudos en clair. Et ses propres chiffres pour ce tableau. */
      r['a' + k] = L.filter(x => clair.has(x)).slice(0, LISTE).map((x, n) => ({ r: n + 1, n: String(C[x].n || ''), p: C[x].p, j: C[x].j, g: C[x].g, gr: gr(x), moi: x === h }));
      if (C[h]) r['moi' + k] = { p: C[h].p, j: C[h].j, g: C[h].g, r: i + 1 };
    }
    r.pal = await palmares(S, (x, n) => (clair.has(x) ? String(n || '') : masque(n)), gr);
    return r;
  }
  async fetch(req) {
    const url = new URL(req.url), S = this.ctx.storage, lireSalle = async () => { const X = (await S.get('salle')) || {}; for (const k in X) if (perime(X[k])) delete X[k]; return X; };
    /* Entretien (voir Salon.admin de worker.js) : les lignes du classement du tarot à ce pseudo exact ou à ces espaces ; « supprimer » en garde une copie puis les retire. */
    if (url.pathname === '/admin') { const d = await req.json(), nom = String(d.pseudo || ''), hs = new Set(d.hs || []), R = {}; if (!nom) return Response.json({ erreur: 'pseudo' });
      for (const p of ['cl:', 'defi:']) for (const [k, C] of await S.list({ prefix: p })) for (const h in C || {}) if (hs.has(h) || (p === 'cl:' && C[h] && C[h].n === nom)) (R[k] = R[k] || {})[h] = C[h];
      if (d.op !== 'supprimer') return Response.json({ classements: R });
      await S.put('sauv:' + new Date().toISOString(), R); for (const k in R) { const C = await S.get(k); if (C) { for (const h in R[k]) delete C[h]; await S.put(k, C); } }
      return Response.json({ classements: R, fait: true }); }
    if (url.pathname === '/classement') return Response.json(await this.classement(url.searchParams.get('id') || ''));
    if (url.pathname === '/fiche') return Response.json(await this.fiche(url.searchParams.get('c')));
    if (url.pathname === '/suivi') {
      const d = await req.json(), L = (await S.get('tables')) || {}; if (d.on) L[d.code] = { oeil: d.oeil, pub: d.pub, n: d.n, noms: d.noms, scores: d.scores, donne: d.donne, nd: d.nd, t: Date.now() }; else delete L[d.code]; await S.put('tables', L);
      if (d.salle >= 1 && d.salle <= TABLES) {
        const X = await lireSalle(), x = X[d.salle], att = d.att && d.vrais.some(Boolean);
        if ((att || d.on) && (!x || x.code === d.code)) X[d.salle] = { code: d.code, oeil: d.oeil, noms: d.vrais, hs: (await this.qui(d.ids)).map(q => (q ? q.h : '')), jeu: !d.att, donne: d.donne, nd: d.nd, t: Date.now() }; else if (x && x.code === d.code) delete X[d.salle];
        await S.put('salle', X);
      }
      if (d.fin) { if (Array.isArray(d.joueurs)) { try { await this.compter(d.joueurs); } catch (x) {} } const A = (await S.get('faites')) || []; A.unshift({ t: Date.now(), pub: d.pub, n: d.n, noms: d.noms, scores: d.scores, nd: d.nd }); await S.put('faites', A.slice(0, 50)); }
      return new Response('ok');
    }
    if (url.pathname === '/liste' || url.pathname === '/oeil') {
      const L = (await S.get('tables')) || {}; for (const k in L) if (Date.now() - L[k].t > 40 * MIN) delete L[k];
      if (url.pathname === '/oeil') { const k = Object.keys(L).find(x => L[x].oeil === url.searchParams.get('o')); return k ? Response.json({ code: k }) : Response.json({ erreur: 'introuvable' }, { status: 404 }); }
      const X = await lireSalle(), id = url.searchParams.get('id') || '', q = id ? (await this.qui([id]))[0] : { h: '', amis: [] }, clair = new Set([q.h].concat(q.amis)), salle = [];
      const HS = []; for (const k in X) HS.push(...X[k].hs); const cs = HS.some(Boolean) ? await this.codes({ hs: HS }) : [], CD = {}; HS.forEach((h, i) => { if (h && cs[i]) CD[h] = cs[i]; }); const vv = HS.some(Boolean) ? await this.codes({ hs: HS, vis: 1 }) : [], VS = new Set(HS.filter((h, i) => h && vv[i])); /* les joueurs qui s'affichent en ligne montrent leur pseudo à tous */
      for (let n = 1; n <= TABLES; n++) { const x = X[n], b = { n, nj: nbS(n), q: pleinS(n) }; salle.push(Object.assign(b, x ? { noms: x.noms.map((v, k) => (v ? (x.hs[k] && (clair.has(x.hs[k]) || VS.has(x.hs[k])) ? v : masque(v)) : '')), moi: q.h ? x.hs.indexOf(q.h) : -1, cs: x.hs.map(h => CD[h] || ''), am: x.hs.map(h => !!h && h !== q.h && clair.has(h)), jeu: x.jeu, donne: x.donne, nd: x.nd, oeil: x.jeu ? x.oeil : '' } : { noms: Array(nbS(n)).fill(''), moi: -1, jeu: false })); }
      return Response.json({ salle, cours: Object.values(L).sort((a, b) => b.t - a.t).slice(0, 30), faites: (await S.get('faites')) || [] });
    }
    /* S'asseoir : à une table précise, ou « au hasard » (celle où quelqu'un attend déjà, sinon la première table libre avec robots). */
    const X = await lireSalle(); let n = +url.searchParams.get('n'); const assis = k => (X[k] ? X[k].noms.filter(Boolean).length : 0), nj = +url.searchParams.get('nj');
    if (!n && [3, 4, 5].includes(nj)) { const L = Array.from({ length: TABLES }, (_, k) => k + 1).filter(k => nbS(k) === nj && !(X[k] && X[k].jeu) && assis(k) < nj); n = L.filter(k => assis(k)).sort((a, b) => assis(b) - assis(a))[0] || L.find(k => !pleinS(k)) || 0; if (!n) return Response.json({ erreur: 'pleine' }); }
    if (!(n >= 1 && n <= TABLES)) return Response.json({ erreur: 'introuvable' }, { status: 404 });
    const x = X[n]; if (x) return Response.json(x.jeu ? { erreur: 'partie', oeil: x.oeil } : assis(n) < nbS(n) ? { code: x.code } : { erreur: 'pleine' });
    for (let i = 0; i < 6; i++) { const code = nouveauCode(), r = await this.env.TABLE_TAROT.get(this.env.TABLE_TAROT.idFromName(code)).fetch('https://table/init', { method: 'POST', body: JSON.stringify({ code, salle: n }) }); if (r.ok) { X[n] = { code, oeil: '', noms: Array(nbS(n)).fill(''), hs: [], jeu: false, t: Date.now() }; await S.put('salle', X); return Response.json({ code }); } }
    return Response.json({ erreur: 'plein' }, { status: 503 });
  }
}

/* Les adresses du tarot : /tarot/creer, /tarot/salle/N, /tarot/hasard/3|4|5, /tarot/tables, /tarot/classement, /tarot/t/CODE, /tarot/v/OEIL. L'origine est déjà vérifiée par worker.js. */
export async function routeTarot(req, env, url, json) {
  const p = url.pathname.slice(6), id = /^[a-z0-9]{16,40}$/.test(url.searchParams.get('id') || '') ? url.searchParams.get('id') : '', relais = async (q) => { const r = await salonT(env).fetch('https://salon' + q); return json(await r.json(), r.status); };
  const sa = /^\/salle\/(\d{1,2})$/.exec(p), ha = /^\/hasard\/([345])$/.exec(p);
  if (req.method === 'POST' && (p === '/creer' || sa || ha)) {
    if (env.LIMITE && !(await env.LIMITE.limit({ key: req.headers.get('CF-Connecting-IP') || '' })).success) return json({ erreur: 'trop' }, 429);
    if (sa) return relais('/asseoir?n=' + sa[1]); if (ha) return relais('/asseoir?nj=' + ha[1]);
    for (let i = 0; i < 6; i++) { const code = nouveauCode(), r = await env.TABLE_TAROT.get(env.TABLE_TAROT.idFromName(code)).fetch('https://table/init', { method: 'POST', body: JSON.stringify({ code, n: +url.searchParams.get('n') }) }); if (r.ok) return json({ code }); }
    return json({ erreur: 'plein' }, 503);
  }
  if (req.method !== 'GET') return json({ erreur: 'inconnu' }, 404);
  if (p === '/classement') return relais('/classement?id=' + id); if (p === '/tables') return relais('/liste?id=' + id);
  if (p === '/fiche') { const c = url.searchParams.get('c') || ''; return /^[A-Z2-9]{6}$/.test(c) ? relais('/fiche?c=' + c) : json({ erreur: 'inconnu' }, 404); }
  const w = /^\/v\/([A-Z2-9]{8})$/.exec(p), m = /^\/t\/([A-Z2-9]{6})$/.exec(p); let code = '';
  if (w) { const r = await salonT(env).fetch('https://salon/oeil?o=' + w[1]); if (!r.ok) return json({ erreur: 'introuvable' }, 404); code = (await r.json()).code; url.searchParams.set('spec', '1'); } else if (m) { code = m[1]; url.searchParams.delete('spec'); }
  if (!code) return json({ erreur: 'inconnu' }, 404);
  const r = await env.TABLE_TAROT.get(env.TABLE_TAROT.idFromName(code)).fetch(new Request('https://table/ws' + url.search, req)); return r.status === 101 ? r : json(await r.json().catch(() => ({ erreur: 'refus' })), r.status);
}
