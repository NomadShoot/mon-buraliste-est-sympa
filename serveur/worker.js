/* Serveur des concours : suivi en direct et tableaux des lieux (Cloudflare Worker + D1).
   Chacun peut publier un concours ou un lieu : le premier envoi fixe sa clé, dont on ne garde que l'empreinte.
   Lire demande le code d'invitation. Écrire demande la clé, qui reste chez le master.
   Au bar, un téléphone sur place reçoit un accès d'invité : il ajoute des résultats, et ne modifie que les siens. */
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
const idOk = x => typeof x === 'string' && /^[a-z0-9]{2,40}$/i.test(x);

/* Compteur par adresse et par tranche de dix minutes. L'adresse n'est gardée que sous forme d'empreinte. */
async function compteur(req, db, quoi, max) {
  const f = Math.floor(Date.now() / 600000), ip = quoi + (await empreinte((req.headers.get('CF-Connecting-IP') || '') + '|' + f)).slice(0, 24);
  const e = await db.prepare('SELECT n FROM essais WHERE ip = ?').bind(ip).first();
  if (e && e.n >= max) throw new Refus(429, 'Trop de demandes. Attendez dix minutes.');
  return () => db.batch([db.prepare('DELETE FROM essais WHERE fen < ?').bind(f), db.prepare('INSERT INTO essais (ip, fen, n) VALUES (?, ?, 1) ON CONFLICT (ip) DO UPDATE SET n = n + 1').bind(ip, f)]);
}

/* Renvoie l'espace si la clé est la bonne, le crée s'il n'existe pas encore. */
async function espace(req, db, g, id, data, invite) {
  const h = await cle(req), ref = g + id, e = await db.prepare('SELECT code, hash, maj FROM espaces WHERE ref = ?').bind(ref).first();
  if (e) {
    if (e.hash === h) return { ref, code: e.code, maj: e.maj, h, master: true };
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
  return { code: l.code, master: l.master, nom: JSON.parse(n.data).nom, commune: n.commune, entrees: results.map(lire), seq: results.length ? results[results.length - 1].seq : depuis, suite: results.length === 500 };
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
  const h = await cle(req), e = await db.prepare("SELECT 1 FROM espaces WHERE hash = ? AND ref IN (?, 'lbar')").bind(h, 'l' + id).first(); if (!e) throw new Refus(403, 'Seul le master peut modifier.');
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
  return { g: 'l', maj: s, nom: JSON.parse(p.data).nom, entrees: results.map(lire) };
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
      if ((a === 'c' || a === 'l') && idOk(b)) {
        if (m === 'PUT' && a === 'c' && !c) return rep(await publier(req, db, b));
        if (m === 'DELETE' && !c) {
          const e = await espace(req, db, a, b); if (a === 'l' && b === 'bar') throw new Refus(403, 'Ce lieu reste en ligne.');
          await db.batch([db.prepare('DELETE FROM espaces WHERE ref = ?').bind(e.ref), ...(a === 'l' ? [db.prepare('DELETE FROM entrees WHERE lieu = ?').bind(b), db.prepare('DELETE FROM carte WHERE id = ?').bind(b)] : [])]); return rep({ ok: true });
        }
        if (m === 'POST' && a === 'l' && b === 'bar' && c === 'acces') return rep(await accesBar(req, db));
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
