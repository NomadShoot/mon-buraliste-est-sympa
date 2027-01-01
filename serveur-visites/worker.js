/* Compteur de visites (Cloudflare Worker + D1). On ne garde que des totaux par jour et par page.
   L'adresse internet sert à Cloudflare pour freiner les abus, on ne l'écrit nulle part.
   Les chiffres demandent la clé du gérant ; le serveur n'en connaît que l'empreinte (secret EMPREINTE). */
import PAGE from './page.html';
const ORIGINES = ['https://monburalisteestsympa.fr', 'https://www.monburalisteestsympa.fr'];
const PAGES = { '/': 'Accueil', '/boutique.html': 'Boutique', '/tirages/': 'Résultats des tirages', '/espace-jeux/': 'Espace jeux', '/espace-jeux/poker.html': 'Poker', '/espace-jeux/belote.html': 'Belote contre l’ordinateur', '/confidentialite.html': 'Confidentialité', '/mentions-legales.html': 'Mentions légales' };
const ROBOTS = /bot|crawl|spider|slurp|headless|preview|lighthouse|facebookexternalhit|python|curl/i;

export const paris = t => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Paris' }).format(t);
export const ranger = p => { p = String(p).replace(/index\.html$/, '').replace(/^\/concours\//, '/espace-jeux/'); return Object.hasOwn(PAGES, p) ? p : ''; };
const empreinte = async t => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map(x => x.toString(16).padStart(2, '0')).join('');

async function compter(req, env) {
  if (ROBOTS.test(req.headers.get('User-Agent') || 'bot')) return;
  if (env.LIMITE && !(await env.LIMITE.limit({ key: req.headers.get('CF-Connecting-IP') || '' })).success) return;
  const t = await req.text(); let d; try { d = JSON.parse(t.slice(0, 300)); } catch (e) { return; }
  const page = ranger(d && d.page); if (!page) return;
  const jour = paris(Date.now());
  await env.DB.batch([
    env.DB.prepare('INSERT INTO vues (jour, page, vues, visites) VALUES (?1, ?2, 1, ?3) ON CONFLICT (jour, page) DO UPDATE SET vues = vues + 1, visites = visites + ?3').bind(jour, page, d.neuve === true ? 1 : 0),
    env.DB.prepare("DELETE FROM vues WHERE jour < date(?, '-25 months')").bind(jour)
  ]);
}
async function chiffres(db) {
  const jour = paris(Date.now()), debut = (await db.prepare('SELECT MIN(jour) AS d FROM vues').first()).d;
  const jours = (await db.prepare("SELECT jour, SUM(visites) AS visites, SUM(vues) AS vues FROM vues WHERE jour > date(?, '-30 days') GROUP BY jour ORDER BY jour").bind(jour).all()).results;
  const pages = (await db.prepare("SELECT page, SUM(vues) AS vues FROM vues WHERE jour > date(?, '-30 days') GROUP BY page ORDER BY vues DESC").bind(jour).all()).results;
  const total = (await db.prepare('SELECT COALESCE(SUM(visites), 0) AS n FROM vues').first()).n;
  return { jour, debut, total, jours, pages: pages.map(p => ({ nom: PAGES[p.page], vues: p.vues })) };
}
export default {
  async fetch(req, env) {
    const p = new URL(req.url).pathname, o = req.headers.get('Origin');
    const H = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'no-referrer' };
    try {
      if (req.method === 'POST' && p === '/vu') {
        if (!ORIGINES.includes(o) && !(env.ESSAI && o)) return new Response(null, { status: 403, headers: H });
        await compter(req, env); return new Response(null, { status: 204, headers: { ...H, 'Access-Control-Allow-Origin': o, Vary: 'Origin' } });
      }
      if (req.method === 'GET' && p === '/') return new Response(PAGE, { headers: { ...H, 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; font-src https://monburalisteestsympa.fr; img-src https://monburalisteestsympa.fr; frame-ancestors 'none'; base-uri 'none'; form-action 'none'" } });
      if (req.method === 'GET' && p === '/chiffres') {
        const m = /^Bearer ([A-Za-z0-9_-]{20,100})$/.exec(req.headers.get('Authorization') || '');
        if (!m || !env.EMPREINTE || await empreinte(m[1]) !== env.EMPREINTE) return Response.json({ erreur: 'Lien incomplet.' }, { status: 403, headers: H });
        return Response.json(await chiffres(env.DB), { headers: H });
      }
      return new Response('Introuvable.', { status: 404, headers: H });
    } catch (e) { console.log(e.stack); return new Response(null, { status: 500, headers: H }); }
  }
};
