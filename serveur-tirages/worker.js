/* Serveur des tirages (Cloudflare Worker + D1) : lit les résultats dès leur parution et prévient les téléphones inscrits.
   Un téléphone inscrit = son adresse de notification et les jeux cochés, rien d'autre. L'envoi ne contient aucun texte :
   le téléphone est réveillé, puis lit lui-même le résultat (tirages/sw.js). */
import { JEUX, attendu, paris, repere } from '../tirages/jeux.js';
import { ranger, recuperer, recupererAmigo } from '../tirages/lecture.js';
const SITE = 'https://monburalisteestsympa.fr', ORIGINES = [SITE, 'https://www.monburalisteestsympa.fr'];
const SERVICES = /^https:\/\/(web\.push\.apple\.com|fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com)\//;
const MAX = 5000, LOT = 35;

const b64 = o => btoa(String.fromCharCode(...new Uint8Array(o))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const texte = t => b64(new TextEncoder().encode(t));
const lireEtat = async (db, k) => { const r = await db.prepare('SELECT v FROM etat WHERE k = ?').bind(k).first(); return r ? JSON.parse(r.v) : null; };
const ecrireEtat = (db, k, v) => db.prepare('INSERT INTO etat (k, v) VALUES (?, ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v').bind(k, JSON.stringify(v)).run();

/* Clé d'envoi : créée au premier besoin, elle ne quitte jamais la base. */
const EC = { name: 'ECDSA', namedCurve: 'P-256' };
async function cles(db) {
  let c = await lireEtat(db, 'cles');
  if (!c) {
    const p = await crypto.subtle.generateKey(EC, true, ['sign', 'verify']);
    c = { prive: await crypto.subtle.exportKey('jwk', p.privateKey), public: b64(await crypto.subtle.exportKey('raw', p.publicKey)) };
    await db.prepare("INSERT INTO etat (k, v) VALUES ('cles', ?) ON CONFLICT DO NOTHING").bind(JSON.stringify(c)).run();
    c = await lireEtat(db, 'cles');
  }
  return c;
}
async function envoyer(adresse, c, cle) {
  const t = texte('{"typ":"JWT","alg":"ES256"}') + '.' + texte(JSON.stringify({ aud: new URL(adresse).origin, exp: Math.floor(Date.now() / 1000) + 36000, sub: SITE }));
  const s = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, cle, new TextEncoder().encode(t));
  const r = await fetch(adresse, { method: 'POST', headers: { Authorization: `vapid t=${t}.${b64(s)}, k=${c.public}`, TTL: '43200', Urgency: 'normal' }, signal: AbortSignal.timeout(10000) });
  return r.status;
}

/* Repère du dernier tirage à annoncer. Crescendo : une seule annonce, après le dernier tirage de la journée. */
const aAnnoncer = (jeu, L) => { const t = (L || []).find(t => !t.h || t.h === JEUX[jeu].h); return t ? repere(jeu, t) : ''; };

async function mettreAJour(db, maintenant) {
  const avant = await lireEtat(db, 'resultats') || { maj: 0, jeux: {} }, h = paris(maintenant).slice(11), f = [];
  for (const j of Object.keys(JEUX)) {
    const L = avant.jeux[j], a = attendu(j, maintenant);
    if (!L || repere(j, L[0]) < a) f.push(j === 'joker' ? 'keno' : j);
  }
  if (paris(maintenant).slice(11, 13) >= '13' && new Date(maintenant).getUTCDay() === 6 && h < '19:10') f.push('crescendo');
  if (!avant.maj || /^(21|22|07):[0]/.test(h)) f.push('superloto', 'grandloto'); // tirages exceptionnels du Loto
  if (!f.length) return avant;
  let { jeux, erreurs } = await recuperer(avant.jeux, [...new Set(f)], maintenant);
  await ecrireEtat(db, 'journal', { t: paris(maintenant), fichiers: [...new Set(f)], erreurs }); // dernière lecture, pour vérifier que tout va bien
  if (erreurs.length) { // en secours : le fichier du site, écrit par l'action GitHub
    console.log(erreurs.join('\n'));
    try { const s = await (await fetch(SITE + '/tirages/tirages.json', { signal: AbortSignal.timeout(10000) })).json(); for (const j in JEUX) if (s.jeux[j]) jeux = ranger(jeux, j, s.jeux[j], maintenant); } catch (e) { console.log('secours : ' + e.message); }
  }
  if (JSON.stringify(jeux) === JSON.stringify(avant.jeux)) return avant;
  const n = { maj: maintenant, jeux }; await ecrireEtat(db, 'resultats', n); return n;
}
async function mettreAmigo(db, maintenant) {
  try {
    const { tirages, refus, lus } = await recupererAmigo((await lireEtat(db, 'amigo') || {}).tirages, maintenant); if (!tirages.length) throw new Error('aucun tirage récent');
    await ecrireEtat(db, 'amigo', { maj: maintenant, tirages }); if (refus.length) console.log(refus.join('\n'));
    await ecrireEtat(db, 'journal-amigo', { t: paris(maintenant), n: tirages.length, lus, refus: refus.slice(0, 5) });
  } catch (e) { console.log('amigo : ' + e.message); await ecrireEtat(db, 'journal-amigo', { t: paris(maintenant), erreur: e.message }); }
}
async function prevenir(db, { jeux }, maintenant) {
  const h = paris(maintenant).slice(11), hier = paris(maintenant - 864e5).slice(0, 10);
  if (h < '08:00' || h > '22:30') return; // jamais la nuit
  const A = Object.keys(JEUX).map(j => ({ j, r: aAnnoncer(j, jeux[j]) })).filter(x => x.r.slice(0, 10) >= hier); if (!A.length) return;
  const { results } = await db.prepare("SELECT DISTINCT adresse FROM abonnes JOIN json_each(?1) x ON x.value ->> 'j' = jeu WHERE vu < x.value ->> 'r' LIMIT ?2").bind(JSON.stringify(A), LOT).all();
  if (!results.length) return;
  /* Marqués avant l'envoi : un incident fait manquer une annonce, jamais répéter la même. */
  await db.prepare("UPDATE abonnes SET vu = (SELECT value ->> 'r' FROM json_each(?1) WHERE value ->> 'j' = jeu) WHERE adresse IN (SELECT value FROM json_each(?2)) AND jeu IN (SELECT value ->> 'j' FROM json_each(?1))").bind(JSON.stringify(A), JSON.stringify(results.map(x => x.adresse))).run();
  const c = await cles(db), cle = await crypto.subtle.importKey('jwk', c.prive, EC, false, ['sign']);
  const S = await Promise.all(results.map(x => envoyer(x.adresse, c, cle).catch(e => String(e))));
  const partis = results.filter((x, i) => S[i] === 404 || S[i] === 410).map(x => x.adresse);
  if (partis.length) await db.prepare('DELETE FROM abonnes WHERE adresse IN (SELECT value FROM json_each(?))').bind(JSON.stringify(partis)).run();
  console.log(`${results.length} envois`, JSON.stringify(S.filter(s => s !== 201)));
}

async function abonner(req, db) {
  const t = await req.text(); let d; try { d = JSON.parse(t); } catch (e) {}
  if (t.length > 2000 || !d || typeof d.adresse !== 'string' || !SERVICES.test(d.adresse)) return [400, { erreur: 'Demande illisible.' }];
  const L = [...new Set(Array.isArray(d.jeux) ? d.jeux : [])]; if (L.some(j => !Object.hasOwn(JEUX, j))) return [400, { erreur: 'Jeu inconnu.' }];
  const { n } = await db.prepare('SELECT COUNT(DISTINCT adresse) AS n FROM abonnes WHERE adresse <> ?').bind(d.adresse).first(); if (L.length && n >= MAX) return [503, { erreur: 'Trop d’inscrits pour le moment.' }];
  const r = await lireEtat(db, 'resultats');
  await db.batch([db.prepare('DELETE FROM abonnes WHERE adresse = ? AND jeu NOT IN (SELECT value FROM json_each(?))').bind(d.adresse, JSON.stringify(L)),
    ...L.map(j => db.prepare('INSERT INTO abonnes (adresse, jeu, vu) VALUES (?, ?, ?) ON CONFLICT DO NOTHING').bind(d.adresse, j, aAnnoncer(j, r && r.jeux[j])))]);
  return [200, { ok: true }];
}
export default {
  async fetch(req, env) {
    const o = req.headers.get('Origin'), p = new URL(req.url).pathname, permis = ORIGINES.includes(o) || (env.ESSAI && o);
    const H = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', Vary: 'Origin', ...(permis ? { 'Access-Control-Allow-Origin': o, 'Access-Control-Allow-Headers': 'Content-Type' } : {}) };
    const rendre = (s, v) => new Response(JSON.stringify(v), { status: s, headers: H });
    try {
      if (req.method === 'OPTIONS') return new Response(null, { headers: H });
      if (req.method === 'GET' && p === '/resultats') return rendre(200, await lireEtat(env.DB, 'resultats') || { maj: 0, jeux: {} });
      if (req.method === 'GET' && p === '/amigo') return rendre(200, await lireEtat(env.DB, 'amigo') || { maj: 0, tirages: [] });
      if (req.method === 'GET' && p === '/cle') return rendre(200, { cle: (await cles(env.DB)).public });
      if (req.method === 'POST' && p === '/abonnement') return permis ? rendre(...await abonner(req, env.DB)) : rendre(403, { erreur: 'Refusé.' });
      return rendre(404, { erreur: 'Introuvable.' });
    } catch (e) { console.log(e.stack); return rendre(500, { erreur: 'Le serveur a un souci. Réessayez plus tard.' }); }
  },
  /* L'Amigo passe en dernier : une panne chez lui ne touche ni les autres jeux ni les notifications. */
  async scheduled(ev, env) {
    const t = Date.now();
    try { await prevenir(env.DB, await mettreAJour(env.DB, t), t); } catch (e) { console.log(e.stack); }
    await mettreAmigo(env.DB, t);
  }
};
