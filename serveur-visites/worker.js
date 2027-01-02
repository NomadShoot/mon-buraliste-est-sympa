/* Compteur de visites (Cloudflare Worker + D1). On ne garde que des totaux par jour et par page.
   L'adresse internet sert à Cloudflare pour freiner les abus, on ne l'écrit nulle part.
   Les chiffres demandent la clé du gérant ; le serveur n'en connaît que l'empreinte (secret EMPREINTE). */
import PAGE from './page.html';
const ORIGINES = ['https://monburalisteestsympa.fr', 'https://www.monburalisteestsympa.fr'];
const PAGES = { '/': 'Accueil', '/boutique.html': 'Boutique', '/tirages/': 'Résultats des tirages', '/espace-jeux/': 'Espace jeux', '/espace-jeux/poker.html': 'Poker', '/espace-jeux/belote.html': 'Belote en ligne', '/espace-jeux/tarot.html': 'Tarot en ligne', '/confidentialite.html': 'Confidentialité', '/mentions-legales.html': 'Mentions légales' };
/* Les jeux montrés au gérant. codes : ce que les pages envoient, avec le détail à afficher. page : compter ses vues comme des ouvertures. */
const JEUX = [
  { nom: 'Belote en ligne', page: '/espace-jeux/belote.html', codes: { 'belote-ordi': 'contre l’ordinateur', 'belote-amis': 'entre amis', 'belote-hasard': 'au hasard' } },
  { nom: 'Coinche en ligne', codes: { 'coinche-ordi': 'contre l’ordinateur', 'coinche-amis': 'entre amis' } },
  { nom: 'Tarot en ligne', page: '/espace-jeux/tarot.html', codes: { 'tarot-ordi': 'contre l’ordinateur', 'tarot-amis': 'entre amis', 'tarot-salle': 'dans la salle' } },
  { nom: 'Poker', page: '/espace-jeux/poker.html', codes: { poker: '' } },
  ...Object.entries({ petanque: 'Pétanque', belote: 'Belote, feuille de scores', coinche: 'Coinche, feuille de scores', flechettes: 'Fléchettes', tarot: 'Tarot, feuille de scores', babyfoot: 'Baby-foot', billard: 'Billard', quiz: 'Quiz', libre: 'Autre jeu' }).map(([c, nom]) => ({ nom, codes: { [c]: '' } }))
];
const CODES = new Set(JEUX.flatMap(j => Object.keys(j.codes))), QUOI = ['ouvert', 'partie', 'concours'];
const ROBOTS = /bot|crawl|spider|slurp|headless|preview|lighthouse|facebookexternalhit|python|curl/i;

export const paris = t => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Paris' }).format(t);
export const ranger = p => { p = String(p).replace(/index\.html$/, '').replace(/^\/concours\//, '/espace-jeux/'); return Object.hasOwn(PAGES, p) ? p : ''; };
const empreinte = async t => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map(x => x.toString(16).padStart(2, '0')).join('');

async function compter(req, env) {
  if (ROBOTS.test(req.headers.get('User-Agent') || 'bot')) return;
  if (env.LIMITE && !(await env.LIMITE.limit({ key: req.headers.get('CF-Connecting-IP') || '' })).success) return;
  const t = await req.text(); let d; try { d = JSON.parse(t.slice(0, 300)); } catch (e) { return; }
  const jour = paris(Date.now());
  if (d && d.jeu !== undefined) {
    if (!CODES.has(d.jeu) || !QUOI.includes(d.quoi)) return;
    await env.DB.batch([
      env.DB.prepare('INSERT INTO jeux (jour, jeu, quoi, n) VALUES (?, ?, ?, 1) ON CONFLICT (jour, jeu, quoi) DO UPDATE SET n = n + 1').bind(jour, d.jeu, d.quoi),
      env.DB.prepare("DELETE FROM jeux WHERE jour < date(?, '-25 months')").bind(jour)
    ]);
    return;
  }
  const page = ranger(d && d.page); if (!page) return;
  await env.DB.batch([
    env.DB.prepare('INSERT INTO vues (jour, page, vues, visites) VALUES (?1, ?2, 1, ?3) ON CONFLICT (jour, page) DO UPDATE SET vues = vues + 1, visites = visites + ?3').bind(jour, page, d.neuve === true ? 1 : 0),
    env.DB.prepare("DELETE FROM vues WHERE jour < date(?, '-25 months')").bind(jour)
  ]);
}
/* Un jeu : { nom, jours: { jour: [ouvertures, parties, concours] }, detail: [[texte, parties]] }, sur 30 jours, les plus joués d'abord */
export function parJeu(lignes, vues) {
  const S = JEUX.map(j => {
    const r = { nom: j.nom, jours: {}, detail: [] }, plus = (jour, i, n) => { (r.jours[jour] = r.jours[jour] || [0, 0, 0])[i] += n; };
    vues.forEach(v => { if (v.page === j.page) plus(v.jour, 0, v.vues); });
    lignes.forEach(l => { if (Object.hasOwn(j.codes, l.jeu)) plus(l.jour, QUOI.indexOf(l.quoi), l.n); });
    for (const c in j.codes) { const n = lignes.filter(l => l.jeu === c && l.quoi === 'partie').reduce((s, l) => s + l.n, 0); if (j.codes[c] && n) r.detail.push([j.codes[c], n]); }
    r.t = [0, 1, 2].map(i => Object.values(r.jours).reduce((s, x) => s + x[i], 0)); return r;
  });
  return S.filter(r => r.t.some(Boolean)).sort((a, b) => b.t[1] - a.t[1] || b.t[0] - a.t[0]);
}
async function chiffres(db) {
  const jour = paris(Date.now()), debut = (await db.prepare('SELECT MIN(jour) AS d FROM vues').first()).d;
  const jours = (await db.prepare("SELECT jour, SUM(visites) AS visites, SUM(vues) AS vues FROM vues WHERE jour > date(?, '-30 days') GROUP BY jour ORDER BY jour").bind(jour).all()).results;
  const pages = (await db.prepare("SELECT page, SUM(vues) AS vues FROM vues WHERE jour > date(?, '-30 days') GROUP BY page ORDER BY vues DESC").bind(jour).all()).results;
  const total = (await db.prepare('SELECT COALESCE(SUM(visites), 0) AS n FROM vues').first()).n;
  const lignes = (await db.prepare("SELECT jour, jeu, quoi, n FROM jeux WHERE jour > date(?, '-30 days')").bind(jour).all()).results, debutJeux = (await db.prepare('SELECT MIN(jour) AS d FROM jeux').first()).d;
  const vues = (await db.prepare("SELECT jour, page, vues FROM vues WHERE jour > date(?, '-30 days') AND page IN ('/espace-jeux/belote.html', '/espace-jeux/tarot.html', '/espace-jeux/poker.html')").bind(jour).all()).results;
  return { jeux: parJeu(lignes, vues), debutJeux, jour, debut, total, jours, pages: pages.map(p => ({ nom: PAGES[p.page], vues: p.vues })) };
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
