/* Le serveur de la belote à plusieurs : une table = un Durable Object, qui garde les cartes, applique les règles
   (les mêmes que la page, dans espace-jeux/belote-moteur.js) et fait jouer l'ordinateur aux places vides.
   Chaque joueur ne reçoit que sa main. Rien n'est gardé après la partie : une table vide s'efface toute seule.
   Mise en ligne : cd serveur-belote && npx wrangler deploy. Essai : npx wrangler dev --var DEV:1 */
import { DurableObject } from 'cloudflare:workers';
import B from '../espace-jeux/belote-moteur.js';

const ORIGINES = ['https://monburalisteestsympa.fr', 'https://www.monburalisteestsympa.fr'];
const LETTRES = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const ORDIS = ['Lucien', 'Marcel', 'Le Pélican', 'Ginette'], NB_PHRASES = 6;
/* Demande du gérant : à plusieurs, on joue à 2 ou à 4 personnes, jamais à 3. Seul, la partie rapide démarre quand même, avec l'ordinateur. */
const PERMIS = [2, 4];
const MIN = 60000, ATTENTE_HASARD = 30000, OUBLI = 30 * MIN;
const rng = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
const propre = n => String(n || '').replace(/[\u0000-\u001f\u007f<>&"'`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14);
const nouveauCode = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), x => LETTRES[x % LETTRES.length]).join('');
const IA = { mondes: 14 };

export class Table extends DurableObject {
  async lire() { if (this.t === undefined) this.t = (await this.ctx.storage.get('t')) || null; return this.t; }
  async ecrire() { await this.ctx.storage.put('t', this.t); }
  presents() { const s = new Set(); for (const w of this.ctx.getWebSockets()) { const a = w.deserializeAttachment(); if (a) s.add(a.id); } return s; }
  siege(id) { return this.t.sieges.findIndex(s => s && s.id === id); }
  voix() { const r = [0, 0, 0, 0]; if (this.t.pub) return r; for (const w of this.ctx.getWebSockets()) { const a = w.deserializeAttachment(), k = a ? this.siege(a.id) : -1; if (k >= 0 && a.voix) r[k] = a.voix; } return r; }
  humainsLa() { const p = this.presents(); return this.t.sieges.some(s => s && p.has(s.id)); }

  async fetch(req) {
    const url = new URL(req.url); let t = await this.lire();
    if (url.pathname === '/init') {
      if (t) return new Response('pris', { status: 409 });
      const d = await req.json();
      t = this.t = { code: d.code, pub: !!d.pub, hote: '', sieges: [null, null, null, null], phase: 'salon', e: null, serie: { v: [0, 0] }, vu: Date.now(), debut: d.pub ? Date.now() + ATTENTE_HASARD : 0 };
      await this.ecrire(); await this.ctx.storage.setAlarm(d.pub ? t.debut : Date.now() + OUBLI);
      return new Response('ok');
    }
    if (!t) return Response.json({ erreur: 'introuvable' }, { status: 404 });
    if (req.headers.get('Upgrade') !== 'websocket') return Response.json({ ok: true, phase: t.phase, pub: t.pub });
    const id = url.searchParams.get('id') || ''; if (!/^[a-z0-9]{16,40}$/.test(id)) return new Response('id', { status: 400 });
    if (this.ctx.getWebSockets().length >= 12) return new Response('plein', { status: 429 });
    const paire = new WebSocketPair(); this.ctx.acceptWebSocket(paire[1]); paire[1].serializeAttachment({ id, dit: 0 });
    t.vu = Date.now();
    if (t.pub && t.phase === 'salon' && this.siege(id) < 0) { const s = t.sieges.indexOf(null); if (s >= 0) t.sieges[s] = { id, le: Date.now(), nom: propre(url.searchParams.get('nom')) || 'Joueur ' + (s + 1) }; }
    if (!t.pub && (!t.hote || (t.hote !== id && !this.presents().has(t.hote) && t.phase === 'salon'))) t.hote = id;
    await this.planifier(0, true); this.diffuser([]);
    return new Response(null, { status: 101, webSocket: paire[0] });
  }

  /* Ce qu'un joueur a le droit de voir, tourné pour qu'il soit toujours en bas (place 0) et son équipe en premier. */
  vue(v, ev, presents) {
    const t = this.t, e = t.e, d = v < 0 ? 0 : v, r = j => (j < 0 ? j : (j - d + 4) % 4), q = A => (d & 1 ? [A[1], A[0]] : [A[0], A[1]]), qe = x => (x < 0 ? x : x ^ (d & 1)), tour = A => [0, 1, 2, 3].map(k => A[(k + d) % 4]);
    const res = x => x && { issue: x.issue, plis: q(x.plis), bel: q(x.bel), tot: q(x.tot), marque: q(x.marque), capot: qe(x.capot), verse: x.verse, litige: x.litige };
    const pli = P => P.map(x => ({ j: r(x.j), c: x.c }));
    const m = { t: 'etat', code: t.code, pub: t.pub, phase: t.phase, assis: v >= 0, moi: v, voix: this.voix(), hote: t.hote && v >= 0 && t.sieges[v].id === t.hote, serie: q(t.serie.v), belleJouee: !!t.serie.fin,
      places: t.sieges.map((s, k) => (s ? { nom: s.nom, moi: k === v, la: presents.has(s.id) } : null)),
      noms: tour(t.sieges.map((s, k) => (s ? { nom: s.nom, la: presents.has(s.id) } : { nom: ORDIS[k], ordi: true }))),
      reste: Math.max(0, (t.phase === 'salon' ? t.debut : t.echeance || 0) - Date.now()) };
    if (e && t.phase === 'jeu') {
      const jeu = e.phase === 'encheres' || e.phase === 'jeu' || e.phase === 'finDonne' || e.phase === 'finPartie';
      m.e = { v: 1, cible: e.cible, scores: q(e.scores), litige: e.litige, donneur: r(e.donneur), phase: e.phase, gagnant: e.gagnant === undefined ? undefined : qe(e.gagnant),
        donnes: e.donnes.map(x => ({ p: r(x.p), a: x.a, m: q(x.m), i: x.i, c: qe(x.c) })) };
      if (jeu && e.mains) Object.assign(m.e, { tour: e.tour, parle: r(e.parle), passes: e.passes, preneur: r(e.preneur), atout: e.atout, retourne: e.retourne, aQui: r(e.aQui), dit: e.dit, belote: e.dit ? r(e.belote) : -1,
        pli: pli(e.pli), joues: e.joues, ch: tour(e.ch), talon: [], pts: [0, 0], nb: q(e.nb), dernier: e.dernier && { pli: pli(e.dernier.pli), g: r(e.dernier.g) }, res: res(e.res),
        paroles: e.paroles.map(x => ({ j: r(x.j), tour: x.tour, a: x.a })), mains: tour(e.mains).map((M, k) => (k === 0 && v >= 0 ? M : M.map(() => ''))) });
    }
    m.ev = (ev || []).map(x => Object.assign({}, x, x.j === undefined ? null : { j: r(x.j) }, x.g === undefined ? null : { g: r(x.g) }, x.pli ? { pli: pli(x.pli) } : null, x.res ? { res: res(x.res) } : null));
    return m;
  }
  diffuser(ev) {
    const p = this.presents();
    for (const w of this.ctx.getWebSockets()) { try { w.send(JSON.stringify(this.vue(this.siege(w.deserializeAttachment().id), ev, p))); } catch (x) {} }
  }
  /* Le prochain réveil : l'ordinateur joue vite, un joueur a du temps, un absent est remplacé après quelques secondes. */
  async planifier(pause, garder) {
    const t = this.t, e = t.e, p = this.presents(); let d;
    if (t.phase === 'salon') d = t.pub ? Math.max(0, t.debut - Date.now()) : OUBLI;
    else if (!t.sieges.some(s => s && p.has(s.id))) d = OUBLI;
    else if (e.phase === 'attente' || e.phase === 'passee') d = 1800;
    else if (e.phase === 'encheres' || e.phase === 'jeu') { const s = t.sieges[e.phase === 'encheres' ? e.parle : e.aQui]; d = !s ? 1000 + (pause || 0) : p.has(s.id) ? (t.pub ? 30000 : 45000) + (pause || 0) : 8000; if (garder && s && p.has(s.id) && t.echeance > Date.now() && t.tourDe === s.id) d = t.echeance - Date.now(); t.tourDe = s ? s.id : ''; }
    else if (e.phase === 'finDonne') d = garder && t.echeance > Date.now() ? t.echeance - Date.now() : 25000;
    else d = OUBLI;
    t.echeance = Date.now() + d; await this.ecrire(); await this.ctx.storage.setAlarm(t.echeance);
  }
  async demarrer(cible, suite) {
    const t = this.t; if (!suite) t.serie = { v: [0, 0] };
    t.phase = 'jeu'; t.e = B.nouvelle({ cible, donneur: Math.floor(rng() * 4) }); B.donner(t.e, rng);
    await this.planifier(1500); this.diffuser([{ t: 'donne' }]);
  }
  /* Après un coup : compter la partie gagnée, prévenir tout le monde, prévoir la suite. */
  async suite(ev) {
    const t = this.t, e = t.e;
    if (e.phase === 'finPartie' && !e.compte) { e.compte = true; t.serie.v[e.gagnant]++; }
    await this.planifier(ev.some(x => x.t === 'pli') ? 1900 : ev.some(x => x.t === 'prise') ? 1700 : ev.some(x => x.t === 'donne') ? 1500 : 0);
    this.diffuser(ev);
  }
  async alarm() {
    const t = await this.lire(); if (!t) return; const e = t.e, assis = t.sieges.some(Boolean);
    if (!this.humainsLa() && (t.phase !== 'salon' || !t.pub || !assis)) {
      if (Date.now() - t.vu >= OUBLI - 5000 || (t.pub && t.phase === 'salon')) { for (const w of this.ctx.getWebSockets()) { try { w.close(1000, 'fin'); } catch (x) {} } await this.ctx.storage.deleteAll(); this.t = null; return; }
      await this.planifier(); return;
    }
    if (t.phase === 'salon') {
      if (!t.pub) { await this.planifier(); return; }
      /* partie rapide : ceux qui sont partis libèrent leur place ; à 3, on attend un quatrième, puis le dernier arrivé repart chercher une autre table */
      const p = this.presents(); t.sieges = t.sieges.map(s => (s && p.has(s.id) ? s : null)); const n = t.sieges.filter(Boolean).length;
      if (!n) { await this.ctx.storage.deleteAll(); this.t = null; return; }
      if (n === 3 && !t.rab) { t.rab = true; t.debut = Date.now() + 20000; await this.planifier(); this.diffuser([]); return; }
      if (n === 3) { const k = t.sieges.reduce((m, s, i) => (s && (m < 0 || s.le > t.sieges[m].le) ? i : m), -1), id = t.sieges[k].id; t.sieges[k] = null; for (const w of this.ctx.getWebSockets()) if (w.deserializeAttachment().id === id) { try { w.send(JSON.stringify({ t: 'ailleurs' })); w.close(1000, 'ailleurs'); } catch (x) {} } }
      await this.demarrer(1001); return;
    }
    let ev = [];
    if (e.phase === 'attente' || e.phase === 'passee' || e.phase === 'finDonne') { B.donner(e, rng); ev = [{ t: 'donne' }]; }
    else if (e.phase === 'encheres') ev = B.encherir(e, B.parler(e, e.parle, rng, IA));
    else if (e.phase === 'jeu') ev = B.jouer(e, B.choisir(e, e.aQui, rng, IA));
    else { await this.planifier(); return; }
    await this.suite(ev);
  }
  async webSocketMessage(ws, brut) {
    if (typeof brut !== 'string' || brut.length > 12000) return; let m; try { m = JSON.parse(brut); } catch (x) { return; }
    const t = await this.lire(); if (!t || !m || typeof m.a !== 'string' || (m.a !== 'rtc' && brut.length > 300)) return;
    const att = ws.deserializeAttachment(), id = att.id, v = this.siege(id), e = t.e; t.vu = Date.now();
    /* Conversation de vive voix, entre amis seulement : le serveur dit qui a ouvert son micro et passe les messages de mise en relation ; la voix va d'un joueur à l'autre, jamais par ici. */
    if (m.a === 'voix') { if (t.pub || v < 0) return; att.voix = [0, 1, 2].includes(m.x) ? m.x : 0; ws.serializeAttachment(att); this.diffuser([]); return; }
    if (m.a === 'rtc') {
      const c = t.sieges[m.to]; if (t.pub || v < 0 || !att.voix || !c || m.to === v || !m.d || typeof m.d !== 'object') return;
      for (const w of this.ctx.getWebSockets()) { const a = w.deserializeAttachment(); if (a && a.id === c.id && a.voix) { try { w.send(JSON.stringify({ t: 'rtc', de: v, d: m.d })); } catch (x) {} } }
      return;
    }
    if (m.a === 'asseoir') {
      const s = m.s, nom = propre(m.nom); if (![0, 1, 2, 3].includes(s) || !nom || t.sieges[s] || t.pub || (v >= 0 && t.phase !== 'salon')) return;
      if (t.phase !== 'salon' && !PERMIS.includes(t.sieges.filter(Boolean).length + 1)) { try { ws.send(JSON.stringify({ t: 'refus', r: 'trois' })); } catch (x) {} return; }
      if (v >= 0) t.sieges[v] = null; t.sieges[s] = { id, nom }; await this.planifier(0, true); this.diffuser([]);
    } else if (m.a === 'lever') {
      if (v < 0) return; t.sieges[v] = null; if (t.hote === id) { const a = t.sieges.find(Boolean); t.hote = a ? a.id : ''; } await this.planifier(0, true); this.diffuser([]);
    } else if (m.a === 'lancer') {
      if (t.phase !== 'salon' || t.pub || v < 0 || (t.hote !== id && this.presents().has(t.hote)) || !PERMIS.includes(t.sieges.filter(Boolean).length)) return; await this.demarrer(1001);
    } else if (!e || t.phase !== 'jeu' || v < 0) return;
    else if (m.a === 'enchere' || m.a === 'carte') {
      let ev; try { if (m.a === 'enchere') { if (e.phase !== 'encheres' || e.parle !== v) return; ev = B.encherir(e, String(m.x)); } else { if (e.phase !== 'jeu' || e.aQui !== v) return; ev = B.jouer(e, String(m.x)); } } catch (x) { this.diffuser([]); return; }
      await this.suite(ev);
    } else if (m.a === 'suite') { if (e.phase !== 'finDonne') return; B.donner(e, rng); await this.suite([{ t: 'donne' }]); }
    else if (m.a === 'raz') { if (t.pub || t.hote !== id) return; await this.demarrer(1001); }
    else if (m.a === 'rejouer') {
      if (e.phase !== 'finPartie') return; const S = t.serie, fini = S.fin || S.v[0] === 2 || S.v[1] === 2;
      if (m.x === 'suite' && !fini) { const belle = S.v[0] === 1 && S.v[1] === 1; if (belle) S.fin = true; await this.demarrer(belle ? 1500 : 1001, true); } else await this.demarrer(1001);
    } else if (m.a === 'dire') {
      const n = m.n | 0; if (n < 0 || n >= NB_PHRASES || Date.now() - att.dit < 2500) return; att.dit = Date.now(); ws.serializeAttachment(att);
      for (const w of this.ctx.getWebSockets()) { const d = Math.max(0, this.siege(w.deserializeAttachment().id)); try { w.send(JSON.stringify({ t: 'dit', j: (v - d + 4) % 4, n })); } catch (x) {} }
    }
  }
  async webSocketClose(ws) { try { ws.close(); } catch (x) {} const t = await this.lire(); if (!t) return; await this.planifier(0, true); this.diffuser([]); }
  async webSocketError(ws) { await this.webSocketClose(ws); }
}

/* La partie rapide : on met ensemble ceux qui arrivent dans la même demi-minute. */
export class Salon extends DurableObject {
  async fetch() {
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
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: Object.assign({ 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Max-Age': '86400' }, h) });
    if (!permis) return json({ erreur: 'origine' }, 403);
    try {
      if (req.method === 'POST' && (url.pathname === '/creer' || url.pathname === '/hasard')) {
        if (env.LIMITE && !(await env.LIMITE.limit({ key: req.headers.get('CF-Connecting-IP') || '' })).success) return json({ erreur: 'trop' }, 429);
        if (url.pathname === '/hasard') { const r = await env.SALON.get(env.SALON.idFromName('salon')).fetch('https://salon/'); return json(await r.json(), r.status); }
        for (let i = 0; i < 6; i++) { const code = nouveauCode(), r = await env.TABLE.get(env.TABLE.idFromName(code)).fetch('https://table/init', { method: 'POST', body: JSON.stringify({ code }) }); if (r.ok) return json({ code }); }
        return json({ erreur: 'plein' }, 503);
      }
      const m = /^\/t\/([A-Z2-9]{6})$/.exec(url.pathname);
      if (m && req.method === 'GET') {
        const r = await env.TABLE.get(env.TABLE.idFromName(m[1])).fetch(new Request('https://table/ws' + url.search, req));
        return r.status === 101 ? r : json(await r.json().catch(() => ({ erreur: 'refus' })), r.status);
      }
      return json({ erreur: 'inconnu' }, 404);
    } catch (e) { return json({ erreur: 'panne' }, 500); }
  }
};
