/* Serveur des concours : suivi en direct et tableaux des lieux (Cloudflare Worker + D1).
   Chacun peut publier un concours ou un lieu : le premier envoi fixe sa clé, dont on ne garde que l'empreinte.
   Lire demande le code d'invitation. Écrire demande la clé, qui reste chez le master.
   Au bar, un téléphone sur place reçoit un accès d'invité : il ajoute des résultats, et ne modifie que les siens.
   Le patron gère Monjbar avec un mot de passe. Une fois choisi, seuls les appareils connectés avec lui ont les droits : l'ancien lien ne vaut plus rien. */
const LETTRES = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const ORIGINES = ['https://monburalisteestsympa.fr', 'https://www.monburalisteestsympa.fr'];
const JOUR = 86400000, BAR = [47.9897971, 3.6163151];
class Refus extends Error { constructor(s, m) { super(m); this.s = s; } }

const empreinte = async t => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map(x => x.toString(16).padStart(2, '0')).join('');
/* 31 lettres : on rejette les octets au-delà de 248 pour garder un tirage uniforme */
function nouveauCode() { let s = ''; while (s.length < 6) for (const x of crypto.getRandomValues(new Uint8Array(12))) if (x < 248 && s.length < 6) s += LETTRES[x % 31]; return s; }
async function cle(req) {
  const m = /^Bearer ([A-Za-z0-9_-]{20,100})$/.exec(req.headers.get('Authorization') || '');
  if (!m) throw new Refus(401, 'Clé absente.');
  return empreinte(m[1]);
}
async function corps(req, max) {
  const t = await req.text(); if (t.length > max) throw new Refus(413, 'Trop de données.');
  try { const d = JSON.parse(t); if (d && typeof d === 'object') return d; } catch (e) {}
  throw new Refus(400, 'Demande illisible.');
}
/* ---------- pseudos masqués ----------
   Hors du compte qui gère le lieu, un pseudo ne sort qu'avec sa première et sa dernière lettre, et son identifiant est remplacé par une empreinte secrète. */
function masque(nom) { const L = [...String(nom || '').normalize('NFC')].filter(x => /[\p{L}\p{N}]/u.test(x)); return (L[0] || '') + '****' + (L.length > 2 ? L[L.length - 1] : ''); }
async function voile(db, lieu) {
  const q = "SELECT hash FROM secrets WHERE ref = 'masque'"; let s = await db.prepare(q).first();
  if (!s) { await db.prepare("INSERT INTO secrets (ref, hash, maj) VALUES ('masque', ?, ?) ON CONFLICT DO NOTHING").bind([...crypto.getRandomValues(new Uint8Array(32))].map(x => x.toString(16).padStart(2, '0')).join(''), Date.now()).run(); s = await db.prepare(q).first(); }
  const T = new TextEncoder(), k = await crypto.subtle.importKey('raw', T.encode(s.hash), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), vus = {};
  const id = i => (i === 'retire' ? i : vus[i] = vus[i] || crypto.subtle.sign('HMAC', k, T.encode(lieu + '|' + i)).then(u => 'm' + [...new Uint8Array(u)].slice(0, 12).map(x => x.toString(16).padStart(2, '0')).join('')));
  const ids = L => Promise.all((Array.isArray(L) ? L : []).filter(x => typeof x === 'string').map(id)), liste = L => (Array.isArray(L) ? L : []).filter(x => x && typeof x === 'object');
  const entree = async e => {
    const d = e.data; if (e.g === 'j') return { ...e, id: await id(e.id), data: d && { nom: masque(d.nom), ...(d.vers ? { vers: await id(String(d.vers)) } : {}) } };
    if (!d || e.id === 'recompense') return e;
    return { ...e, data: { nom: '', date: d.date, t: d.t, parties: await Promise.all(liste(d.parties).map(async p => ({ t: p.t, j: p.j, v: p.v, r: p.r, a: await ids(p.a), b: await ids(p.b) }))), gains: await Promise.all(liste(d.gains).map(async g => ({ j: g.j, a: await ids(g.a), ...(g.s ? { s: 1 } : {}) }))) } };
  };
  return { id, tout: L => Promise.all(L.map(entree)) };
}
const idOk = x => typeof x === 'string' && /^[a-z0-9]{2,40}$/i.test(x);

/* Compteur par adresse et par tranche de dix minutes. L'adresse n'est gardée que sous forme d'empreinte. */
async function compteur(req, db, quoi, max) {
  const f = Math.floor(Date.now() / 600000), ip = quoi + (await empreinte((req.headers.get('CF-Connecting-IP') || '') + '|' + f)).slice(0, 24);
  const e = await db.prepare('SELECT n FROM essais WHERE ip = ?').bind(ip).first();
  if (e && e.n >= max) throw new Refus(429, 'Trop de demandes. Attendez dix minutes.');
  return () => db.batch([db.prepare('DELETE FROM essais WHERE fen < ?').bind(f), db.prepare('INSERT INTO essais (ip, fen, n) VALUES (?, ?, 1) ON CONFLICT (ip) DO UPDATE SET n = n + 1').bind(ip, f)]);
}

/* Essais de mot de passe : comptés avant de vérifier, par adresse (10 minutes) et en tout (la journée). Un bon mot de passe rend son essai. */
async function essayer(req, db) {
  const f = Math.floor(Date.now() / 600000), j = Math.floor(Date.now() / JOUR), ip = 'm' + (await empreinte((req.headers.get('CF-Connecting-IP') || '') + '|' + f)).slice(0, 24), K = [[ip, f, 8], ['mj' + j, (j + 1) * 144, 100]];
  const plus = db.prepare('INSERT INTO essais (ip, fen, n) VALUES (?, ?, 1) ON CONFLICT (ip) DO UPDATE SET n = n + 1 RETURNING n'), moins = db.prepare('UPDATE essais SET n = n - 1 WHERE ip = ?');
  for (const [k, fen, max] of K) if ((await plus.bind(k, fen).first()).n > max) throw new Refus(429, k === ip ? 'Trop d’essais. Attendez dix minutes.' : 'Trop d’essais aujourd’hui. Les appareils déjà connectés marchent toujours.');
  return () => db.batch(K.map(([k]) => moins.bind(k)));
}
const cleOk = x => typeof x === 'string' && /^[A-Za-z0-9_-]{20,100}$/.test(x), secretOk = x => typeof x === 'string' && /^[0-9a-f]{64}$/.test(x);
const garder = 'INSERT INTO patrons (ref, hash, cree) VALUES (?, ?, ?) ON CONFLICT DO NOTHING';
/* Le mot de passe est déjà transformé par 600 000 tours sur l'appareil : on n'en garde que l'empreinte. */
const enSecret = s => empreinte('lbar|' + s);
async function entrer(req, db) {
  const d = await corps(req, 500), h = await cle(req); if (!secretOk(d.secret)) throw new Refus(400, 'Mot de passe illisible.');
  const rendre = await essayer(req, db), s = await db.prepare("SELECT hash FROM secrets WHERE ref = 'lbar'").first();
  if (!s) { await rendre(); throw new Refus(409, 'Aucun mot de passe n’est encore choisi. Ouvrez d’abord le lien de gestion.'); }
  if (s.hash !== await enSecret(d.secret)) throw new Refus(403, 'Ce n’est pas le bon mot de passe.');
  await rendre();
  /* même requête que la vérification : si le mot de passe vient de changer, l'appareil n'entre pas */
  const x = await db.prepare("INSERT INTO patrons (ref, hash, cree) SELECT 'lbar', ?1, ?2 WHERE EXISTS (SELECT 1 FROM secrets WHERE ref = 'lbar' AND hash = ?3) ON CONFLICT DO UPDATE SET cree = excluded.cree RETURNING hash").bind(h, Date.now(), s.hash).first();
  if (!x) throw new Refus(403, 'Ce n’est pas le bon mot de passe.');
  return { ok: true };
}
/* Premier choix (avec le lien de gestion) ou changement (avec l'ancien mot de passe). Tous les autres appareils sont déconnectés. */
async function motDePasse(req, db) {
  const d = await corps(req, 1000), e = await espace(req, db, 'l', 'bar'); if (!secretOk(d.secret) || !cleOk(d.neuve)) throw new Refus(400, 'Mot de passe illisible.');
  const n = Date.now(), neuf = await enSecret(d.secret), s = await db.prepare("SELECT hash FROM secrets WHERE ref = 'lbar'").first(); let ok;
  if (s) {
    const rendre = await essayer(req, db); if (!secretOk(d.ancien) || s.hash !== await enSecret(d.ancien)) throw new Refus(403, 'L’ancien mot de passe n’est pas le bon.');
    await rendre(); ok = await db.prepare("UPDATE secrets SET hash = ?, maj = ? WHERE ref = 'lbar' AND hash = ? RETURNING ref").bind(neuf, n, s.hash).first();
  } else ok = await db.prepare("INSERT INTO secrets (ref, hash, maj) VALUES ('lbar', ?, ?) ON CONFLICT DO NOTHING RETURNING ref").bind(neuf, n).first();
  if (!ok) throw new Refus(409, 'Le mot de passe vient d’être changé sur un autre appareil.');
  await db.batch([db.prepare("DELETE FROM patrons WHERE ref = 'lbar'"), db.prepare("DELETE FROM acces WHERE ref = 'lbar' AND hash = ?").bind(e.h), db.prepare(garder).bind('lbar', await empreinte(d.neuve), n)]);
  return { ok: true };
}
async function deconnecter(req, db, tous) {
  const e = await espace(req, db, 'l', 'bar');
  await db.prepare("DELETE FROM patrons WHERE ref = 'lbar' AND hash " + (tous ? '<>' : '=') + ' ?').bind(e.h).run(); return { ok: true };
}
/* Vrai si cette empreinte donne les droits du patron sur Monjbar */
async function patron(db, h, ancien) {
  const x = await db.prepare("SELECT EXISTS (SELECT 1 FROM secrets WHERE ref = 'lbar') AS s, EXISTS (SELECT 1 FROM patrons WHERE ref = 'lbar' AND hash = ?) AS p").bind(h).first();
  return x.s ? !!x.p : ancien === h;
}

/* Renvoie l'espace si la clé est la bonne, le crée s'il n'existe pas encore. */
async function espace(req, db, g, id, data, invite) {
  const h = await cle(req), ref = g + id, e = await db.prepare('SELECT code, hash, maj FROM espaces WHERE ref = ?').bind(ref).first();
  if (e) {
    if (ref === 'lbar' ? await patron(db, h, e.hash) : e.hash === h) return { ref, code: e.code, maj: e.maj, h, master: true };
    if (invite && await db.prepare('SELECT 1 FROM acces WHERE ref = ? AND hash = ?').bind(ref, h).first()) return { ref, code: e.code, maj: e.maj, h, master: false };
    throw new Refus(403, 'Seul le master peut modifier.');
  }
  if (data === undefined) throw new Refus(404, 'Introuvable.');
  if (id === 'bar') throw new Refus(403, 'Ce lieu est géré par le bar.');
  const compter = await compteur(req, db, 'c', 40), n = Date.now(); await compter();
  await db.prepare("DELETE FROM espaces WHERE g = 'c' AND maj < ?").bind(n - 60 * JOUR).run();
  for (let i = 0; i < 5; i++) {
    const x = await db.prepare('INSERT INTO espaces (ref, g, hash, code, data, maj) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING RETURNING code').bind(ref, g, h, nouveauCode(), data, n).first();
    if (x) return { ref, code: x.code, maj: n, h, master: true, neuf: true };
  }
  throw new Refus(503, 'Réessayez dans un instant.');
}
async function publier(req, db, id) {
  const d = await corps(req, 1e6); if (!Array.isArray(d.participants) || !Array.isArray(d.epreuves) || d.id !== id) throw new Refus(400, 'Concours illisible.');
  const s = JSON.stringify(d), e = await espace(req, db, 'c', id, s); if (e.neuf) return { code: e.code, maj: e.maj };
  const n = Math.max(Date.now(), e.maj + 1);
  await db.prepare('UPDATE espaces SET data = ?, maj = ? WHERE ref = ?').bind(s, n, e.ref).run();
  return { code: e.code, maj: n };
}
/* Un lieu : joueurs (j) et résultats (r). La version la plus récente de chaque entrée gagne. */
async function synchroniser(req, db, id) {
  const d = await corps(req, 4e6), L = Array.isArray(d.entrees) ? d.entrees : [], depuis = Number(d.depuis) || 0, limite = Date.now() + 5 * 60000;
  if (L.length > 90) throw new Refus(413, 'Trop de données.');
  const l = await espace(req, db, 'l', id, JSON.stringify({ nom: String(d.nom || 'Lieu').slice(0, 60) }), true);
  const q = L.map(e => {
    if (!e || !['j', 'r'].includes(e.g) || !idOk(e.id) || !Number.isFinite(e.maj)) throw new Refus(400, 'Entrée illisible.');
    const s = JSON.stringify(e.data === undefined ? null : e.data); if (s.length > 400000) throw new Refus(413, 'Trop de données.');
    return db.prepare(`INSERT INTO entrees (lieu, g, id, maj, seq, data, par) VALUES (?1, ?2, ?3, ?4, (SELECT COALESCE(MAX(seq), 0) + 1 FROM entrees WHERE lieu = ?1), ?5, ?6)
      ON CONFLICT (lieu, g, id) DO UPDATE SET maj = excluded.maj, seq = excluded.seq, data = excluded.data WHERE excluded.maj > entrees.maj AND (?7 = 1 OR (entrees.par = ?6 AND entrees.g = 'r'))`).bind(id, e.g, e.id, Math.min(e.maj, limite), s, l.h, l.master ? 1 : 0);
  });
  if (d.nom && l.master && id !== 'bar') q.push(db.prepare('UPDATE espaces SET data = ? WHERE ref = ?').bind(JSON.stringify({ nom: String(d.nom).slice(0, 60) }), l.ref));
  if (q.length) await db.batch(q);
  const { results } = await db.prepare('SELECT g, id, maj, seq, data FROM entrees WHERE lieu = ? AND seq > ? ORDER BY seq LIMIT 500').bind(id, depuis).all();
  const n = await db.prepare('SELECT data, (SELECT commune FROM carte WHERE id = ?1) AS commune FROM espaces WHERE ref = ?2').bind(id, l.ref).first();
  const mdp = id === 'bar' && l.master ? await db.prepare("SELECT (SELECT COUNT(*) FROM secrets WHERE ref = 'lbar') AS s, (SELECT COUNT(*) FROM patrons WHERE ref = 'lbar') AS p").first() : null;
  let E = results.map(lire), miens;
  if (!l.master) {
    const v = await voile(db, id); E = await v.tout(E);
    /* Ce que ce téléphone a noté lui-même : il connaît déjà ces pseudos, il peut les reconnaître dans le tableau */
    if (L.length || E.length || !depuis) {
      const R = (await db.prepare("SELECT id, data FROM entrees WHERE lieu = ? AND par = ? AND g = 'r'").bind(id, l.h).all()).results, S = new Set();
      R.forEach(r => { const d = JSON.parse(r.data); if (d) [...(d.parties || []).flatMap(p => [...(p.a || []), ...(p.b || [])]), ...(d.gains || []).flatMap(g => g.a || [])].forEach(i => { if (idOk(i)) S.add(i); }); });
      miens = { r: R.map(r => r.id), j: Object.fromEntries(await Promise.all([...S].slice(0, 3000).map(async i => [i, await v.id(i)]))) };
    }
  }
  return { ...(mdp ? { mdp: !!mdp.s, appareils: mdp.p } : {}), ...(miens ? { miens } : {}), code: l.code, master: l.master, nom: JSON.parse(n.data).nom, commune: n.commune, entrees: E, seq: results.length ? results[results.length - 1].seq : depuis, suite: results.length === 500 };
}
async function accesBar(req, db) {
  const d = await corps(req, 500), h = await cle(req), rad = Math.PI / 180;
  if (![d.lat, d.lng, d.marge].every(Number.isFinite)) throw new Refus(400, 'Position absente.');
  const x = (d.lng - BAR[1]) * rad * Math.cos(BAR[0] * rad), y = (d.lat - BAR[0]) * rad;
  if (Math.sqrt(x * x + y * y) * 6371000 > 100 + Math.min(150, Math.max(0, d.marge))) throw new Refus(403, 'Il faut être au bar pour choisir Monjbar.');
  const compter = await compteur(req, db, 'a', 60); await compter();
  await db.prepare('INSERT INTO acces (ref, hash, cree) VALUES (?, ?, ?) ON CONFLICT DO NOTHING').bind('lbar', h, Date.now()).run();
  return { ok: true };
}
const lire = r => ({ g: r.g, id: r.id, maj: r.maj, data: JSON.parse(r.data) });

/* La carte ne connaît que la commune. Le point est arrondi au centième de degré, soit environ un kilomètre. */
async function surCarte(req, db, id) {
  await espace(req, db, 'l', id); const d = await corps(req, 1000), n = x => Math.round(x * 100) / 100, commune = String(d.commune || '').slice(0, 60), insee = String(d.insee || '');
  if (!commune || !/^[0-9AB]{5}$/.test(insee) || !Number.isFinite(d.lat) || !Number.isFinite(d.lng) || Math.abs(d.lat) > 90 || Math.abs(d.lng) > 180) throw new Refus(400, 'Commune illisible.');
  await db.prepare('INSERT INTO carte (id, insee, commune, lat, lng) VALUES (?, ?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET insee = excluded.insee, commune = excluded.commune, lat = excluded.lat, lng = excluded.lng').bind(id, insee, commune, n(d.lat), n(d.lng)).run();
  return { ok: true };
}
/* Le lieu lui-même peut se retirer, et le patron du bar peut retirer n'importe quel lieu. */
async function horsCarte(req, db, id) {
  const h = await cle(req), e = id !== 'bar' && await db.prepare('SELECT 1 FROM espaces WHERE hash = ? AND ref = ?').bind(h, 'l' + id).first(), b = e || await db.prepare("SELECT hash FROM espaces WHERE ref = 'lbar'").first(); if (!e && !(b && await patron(db, h, b.hash))) throw new Refus(403, 'Seul le master peut modifier.');
  await db.prepare('DELETE FROM carte WHERE id = ?').bind(id).run(); return { ok: true };
}
async function carte(db) {
  const { results } = await db.prepare("SELECT c.id, c.insee, c.commune, c.lat, c.lng, e.data FROM carte c JOIN espaces e ON e.ref = 'l' || c.id ORDER BY c.commune LIMIT 1000").all();
  return { lieux: results.map(({ data, ...x }) => ({ ...x, nom: JSON.parse(data).nom })) };
}

async function voir(req, url, code, db) {
  const rater = await compteur(req, db, 'v', 300);
  const p = /^[A-Z0-9]{6}$/.test(code) && await db.prepare('SELECT ref, g, maj, data FROM espaces WHERE code = ?').bind(code).first();
  if (!p) { await rater(); throw new Refus(404, 'Ce code ne correspond à rien. Vérifiez-le auprès du master.'); }
  const vu = url.searchParams.has('maj') ? Number(url.searchParams.get('maj')) : null;
  if (p.g === 'c') return vu === p.maj ? { g: 'c', maj: p.maj, meme: true } : { g: 'c', maj: p.maj, data: JSON.parse(p.data) };
  const id = p.ref.slice(1), s = (await db.prepare('SELECT COALESCE(MAX(seq), 0) AS s FROM entrees WHERE lieu = ?').bind(id).first()).s;
  if (vu === s) return { g: 'l', maj: s, meme: true };
  const { results } = await db.prepare("SELECT g, id, maj, data FROM entrees WHERE lieu = ? AND data <> 'null'").bind(id).all();
  return { g: 'l', maj: s, nom: JSON.parse(p.data).nom, entrees: await (await voile(db, id)).tout(results.map(lire)) };
}

/* ---------- sauvegardes ----------
   Un texte chiffré sur le téléphone, rangé sous un numéro tiré du code de secours. Le serveur ne peut ni le lire ni savoir à qui il est. */
async function sauvegarde(req, db, id) {
  const h = await cle(req), m = req.method;
  if (m === 'PUT') {
    const d = await corps(req, 1.9e6), n = Date.now(), v = Number(d.v) || 0; if (typeof d.data !== 'string' || d.data.length < 30 || !/^[01][A-Za-z0-9+/=]+$/.test(d.data)) throw new Refus(400, 'Sauvegarde illisible.');
    let x;
    if (v) x = await db.prepare('UPDATE sauvegardes SET data = ?, maj = ?, n = n + 1 WHERE ref = ? AND hash = ? AND n = ? RETURNING n').bind(d.data, n, id, h, v).first();
    else {
      const compter = await compteur(req, db, 's', 60); await compter(); await db.prepare('DELETE FROM sauvegardes WHERE maj < ?').bind(n - 730 * JOUR).run();
      x = await db.prepare('INSERT INTO sauvegardes (ref, hash, n, data, maj) VALUES (?, ?, 1, ?, ?) ON CONFLICT DO NOTHING RETURNING n').bind(id, h, d.data, n).first();
    }
    if (!x) throw new Refus(409, 'La sauvegarde a changé entre-temps.'); return { n: x.n };
  }
  const rater = await compteur(req, db, 'sr', 100), e = await db.prepare('SELECT n, data FROM sauvegardes WHERE ref = ? AND hash = ?').bind(id, h).first();
  if (!e) { await rater(); throw new Refus(404, 'Aucune sauvegarde avec ce code.'); }
  if (m === 'DELETE') { await db.prepare('DELETE FROM sauvegardes WHERE ref = ? AND hash = ?').bind(id, h).run(); return { ok: true }; }
  return { n: e.n, data: e.data };
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), o = req.headers.get('Origin') || '', db = env.DB;
    const h = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', Vary: 'Origin', 'X-Content-Type-Options': 'nosniff' };
    if (ORIGINES.includes(o) || (env.DEV && o)) h['Access-Control-Allow-Origin'] = o;
    const rep = (x, s = 200) => new Response(JSON.stringify(x), { status: s, headers: h });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...h, 'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Max-Age': '86400' } });
    try {
      const [, a, b, c] = url.pathname.split('/'), m = req.method;
      if (m === 'GET' && !a) return rep({ service: 'Concours Monjaux', ok: true });
      if (m === 'GET' && a === 'carte') return rep(await carte(db));
      if (m === 'GET' && a === 'v') return rep(await voir(req, url, String(b || '').toUpperCase(), db));
      if (a === 's' && /^[0-9a-f]{32}$/.test(b || '') && ['GET', 'PUT', 'DELETE'].includes(m)) return rep(await sauvegarde(req, db, b));
      if ((a === 'c' || a === 'l') && idOk(b)) {
        if (m === 'PUT' && a === 'c' && !c) return rep(await publier(req, db, b));
        if (m === 'DELETE' && !c) {
          const e = await espace(req, db, a, b); if (a === 'l' && b === 'bar') throw new Refus(403, 'Ce lieu reste en ligne.');
          await db.batch([db.prepare('DELETE FROM espaces WHERE ref = ?').bind(e.ref), ...(a === 'l' ? [db.prepare('DELETE FROM entrees WHERE lieu = ?').bind(b), db.prepare('DELETE FROM carte WHERE id = ?').bind(b)] : [])]); return rep({ ok: true });
        }
        if (m === 'POST' && a === 'l' && b === 'bar' && c === 'acces') return rep(await accesBar(req, db));
        if (m === 'POST' && a === 'l' && b === 'bar' && c === 'entrer') return rep(await entrer(req, db));
        if (m === 'POST' && a === 'l' && b === 'bar' && c === 'motdepasse') return rep(await motDePasse(req, db));
        if (m === 'POST' && a === 'l' && b === 'bar' && (c === 'seul' || c === 'sortir')) return rep(await deconnecter(req, db, c === 'seul'));
        if (m === 'POST' && a === 'l' && c === 'sync') return rep(await synchroniser(req, db, b));
        if (m === 'PUT' && a === 'l' && c === 'carte') return rep(await surCarte(req, db, b));
        if (m === 'DELETE' && a === 'l' && c === 'carte') return rep(await horsCarte(req, db, b));
        if (m === 'POST' && c === 'code') { const e = await espace(req, db, a, b), code = nouveauCode(); await db.prepare('UPDATE espaces SET code = ? WHERE ref = ?').bind(code, e.ref).run(); return rep({ code }); }
      }
      return rep({ erreur: 'Inconnu.' }, 404);
    } catch (e) {
      if (e instanceof Refus) return rep({ erreur: e.message }, e.s);
      console.error(e); return rep({ erreur: 'Le serveur a eu un problème. Réessayez.' }, 500);
    }
  }
};
