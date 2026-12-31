/* Lit les fichiers d'historique que la FDJ met en téléchargement sur fdj.fr (un zip par jeu, un tirage par ligne, le plus récent d'abord).
   Chaque ligne est contrôlée. Au moindre doute, elle est refusée : mieux vaut ne rien afficher qu'un résultat faux. */
import { AMIGO, JEUX, paris, repere } from './jeux.js';
const BASE = 'https://www.sto.api.fdj.fr/anonymous/service-draw-info/v3/documentations/1a2b3c4d-9876-4562-b3fc-2c963f66';
/* Le Joker+ du jour est donné dans le fichier du Keno. */
export const FICHIERS = {
  loto: ['afp6', 'loto'], superloto: ['afk6', 'loto', 'Super Loto'], grandloto: ['afg6', 'loto', 'Grand Loto'],
  euromillions: ['afe6', 'euromillions'], eurodreams: ['afa5', 'eurodreams'], crescendo: ['afa7', 'crescendo'], keno: ['bft6', 'keno']
};
const ASSEZ = 120000; // octets : bien plus d'un mois pour chaque jeu

export async function telecharger(fichier) {
  const r = await fetch(BASE + FICHIERS[fichier][0], { headers: { Accept: 'application/zip, */*' }, signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`${fichier} : réponse ${r.status}`);
  return dezipper(new Uint8Array(await r.arrayBuffer()));
}
/* Début du premier fichier du zip, sans la dernière ligne si elle est coupée */
export async function dezipper(z) {
  const v = new DataView(z.buffer, z.byteOffset, z.byteLength);
  let f = z.length - 22; while (f >= 0 && v.getUint32(f, true) !== 0x06054b50) f--;
  if (f < 0) throw new Error('zip illisible');
  const c = v.getUint32(f + 16, true), methode = v.getUint16(c + 10, true), taille = v.getUint32(c + 20, true), l = v.getUint32(c + 42, true);
  if (v.getUint32(c, true) !== 0x02014b50 || v.getUint32(l, true) !== 0x04034b50 || ![0, 8].includes(methode)) throw new Error('zip illisible');
  const debut = l + 30 + v.getUint16(l + 26, true) + v.getUint16(l + 28, true), corps = z.subarray(debut, debut + taille);
  if (corps.length !== taille) throw new Error('zip incomplet');
  if (!methode) return new TextDecoder().decode(corps);
  const lecteur = new Blob([corps]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), t = new TextDecoder();
  let s = '';
  for (;;) {
    const { done, value } = await lecteur.read();
    if (done) return s + t.decode();
    s += t.decode(value, { stream: true });
    if (s.length > ASSEZ) { lecteur.cancel().catch(() => {}); return s.slice(0, s.lastIndexOf('\n') + 1); }
  }
}

const entier = (x, a, b) => { if (!/^\d{1,2}$/.test(x)) throw new Error(`numéro « ${x} »`); const n = Number(x); if (n < a || n > b) throw new Error(`numéro ${n} hors limites`); return n; };
const differents = L => { if (new Set(L).size !== L.length) throw new Error('numéro en double'); return L; };
const trier = L => [...L].sort((a, b) => a - b);
const JOURS = ['DIMANCHE', 'LUNDI', 'MARDI', 'MERCREDI', 'JEUDI', 'VENDREDI', 'SAMEDI'];

function ligne(c, jeu, special, maintenant) {
  const j = JEUX[jeu], m = /^(\d\d)\/(\d\d)\/(\d{4})$/.exec(c.date_de_tirage || ''); if (!m) throw new Error('date illisible');
  const t = { d: `${m[3]}-${m[2]}-${m[1]}` }, jour = new Date(t.d + 'T12:00:00Z');
  if (jour.toISOString().slice(0, 10) !== t.d) throw new Error('date impossible');
  if (c.jour_de_tirage && c.jour_de_tirage !== JOURS[jour.getUTCDay()]) throw new Error('le jour et la date ne vont pas ensemble');
  if (c.heure_de_tirage) { const h = /^(\d\d:\d\d):\d\d$/.exec(c.heure_de_tirage); if (!h) throw new Error('heure illisible'); t.h = h[1]; }
  if (t.d + ' ' + (t.h || '00:00') > paris(maintenant)) throw new Error('tirage dans le futur');
  if (j.chiffres) { if (!/^\d{7}$/.test(c.numero_7)) throw new Error('Joker+ illisible'); t.c = c.numero_7; return t; }
  const boules = suffixe => Array.from({ length: j.n[0] }, (_, i) => entier(c[`boule_${i + 1}${suffixe}`] ?? c[`boule${i + 1}${suffixe}`], j.n[1], j.n[2]));
  t.n = trier(differents(boules('')));
  if (j.s) { const L = jeu === 'loto' ? [c.numero_chance] : jeu === 'eurodreams' ? [c.numero_dream] : [c.etoile_1, c.etoile_2]; t.s = trier(differents(L.map(x => entier(x, j.s[1], j.s[2])))); }
  if (j.lettre) { if (!/^[A-Z]$/.test(c.lettre)) throw new Error('lettre illisible'); t.l = c.lettre; }
  if (j.mult) t.m = entier(c.multiplicateur, 1, 10);
  /* Le fichier répète la combinaison dans l'ordre : les deux doivent dire la même chose. */
  const redite = c.combinaison_gagnante_en_ordre_croissant ?? c.boules_gagnantes_en_ordre_croissant;
  if (redite !== undefined) {
    const lu = redite.split(/[-+]/).filter(Boolean).join('-'), dit = [...t.n, ...(jeu === 'loto' ? t.s : []), ...(j.lettre ? [t.l] : [])].join('-');
    if (lu !== dit) throw new Error(`combinaison « ${redite} » différente des numéros`);
  } else if (jeu !== 'keno') throw new Error('combinaison absente');
  if (jeu === 'euromillions') {
    if (c.etoiles_gagnantes_en_ordre_croissant.split('-').filter(Boolean).join('-') !== t.s.join('-')) throw new Error('étoiles différentes');
    const my = Object.values(c).filter(x => /^[A-Z]{2} \d{3} \d{4}$/.test(x)); if (my.length === 1) t.my = my[0];
  }
  if (jeu === 'loto' && c.boule_1_second_tirage) {
    t.b = trier(differents(boules('_second_tirage')));
    if (t.b.join('-') !== c.combinaison_gagnant_second_tirage_en_ordre_croissant) throw new Error('second tirage incohérent');
  }
  if (special) t.x = special;
  return t;
}
/* Rend { tirages, refus } : les tirages valables, du plus récent au plus ancien */
export function lire(csv, jeu, special, maintenant = Date.now()) {
  const L = csv.split(/\r?\n/).filter(x => x.trim()), titres = L.shift().replace(/^\uFEFF/, '').split(';').map(x => x.trim()), tirages = [], refus = [];
  for (const l of L) {
    const v = l.split(';').map(x => x.trim());
    try {
      if (v.length < titres.length - 1) throw new Error('ligne incomplète');
      const c = Object.fromEntries(titres.map((t, i) => [t, v[i] ?? '']).filter(([t]) => t));
      tirages.push(ligne(c, jeu, special, maintenant));
    } catch (e) { refus.push(`${l.slice(0, 40)}… : ${e.message}`); }
  }
  return { tirages, refus };
}
/* Range les tirages dans les résultats connus : le mois en cours, et toujours au moins le dernier tirage de chaque jeu. */
export function ranger(jeux, jeu, nouveaux, maintenant = Date.now()) {
  const cle = t => t.d + (t.h || '') , mois = paris(maintenant).slice(0, 7), M = new Map([...(jeux[jeu] || []), ...nouveaux].map(t => [cle(t), t]));
  const L = [...M.values()].sort((a, b) => repere(jeu, a) < repere(jeu, b) ? 1 : -1);
  return { ...jeux, [jeu]: L.filter((t, i) => t.d.startsWith(mois) || t.d === L[0].d) };
}
/* Lit les fichiers demandés. Un fichier en panne ne touche pas aux autres. */
export async function recuperer(jeux, fichiers, maintenant = Date.now()) {
  const erreurs = [], mois = paris(maintenant).slice(0, 7);
  const lus = await Promise.all(fichiers.map(f => telecharger(f).catch(e => { erreurs.push(String(e.message || e)); return null; })));
  fichiers.forEach((f, i) => {
    if (lus[i] === null) return;
    const [, jeu, special] = FICHIERS[f];
    for (const g of jeu === 'keno' ? ['keno', 'joker'] : [jeu]) {
      const { tirages, refus } = lire(lus[i], g, special, maintenant);
      const [y, m] = mois.split('-'); erreurs.push(...refus.filter(r => r.includes(`${m}/${y}`)).map(r => `${f} : ${r}`));
      if (!tirages.length) { if (!special) erreurs.push(`${f} : aucun tirage lisible`); continue; }
      jeux = ranger(jeux, g, special ? tirages.filter(t => t.d.startsWith(mois)) : tirages, maintenant);
    }
  });
  return { jeux, erreurs };
}

/* ---------- Amigo ---------- */
/* Le fichier pèse 7 Mo et commence par les tirages les plus récents : on ne lit que son début. */
export async function telechargerAmigo(assez) {
  const r = await fetch(BASE + 'afz6', { headers: { Accept: 'application/zip, */*' }, signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`amigo : réponse ${r.status}`);
  return debutDeZip(r.body, assez);
}
/* Déplie un zip au fil de l'eau, jusqu'à ce que « assez(texte) » soit vrai. La dernière ligne, peut-être coupée, est retirée. */
export async function debutDeZip(flux, assez) {
  const source = flux.getReader(); let tete = new Uint8Array(0), debut = 0;
  const lireSource = async () => { const { done, value } = await source.read(); return done ? null : value; };
  while (!debut || tete.length < debut) {
    const m = await lireSource(); if (!m) throw new Error('zip incomplet');
    const x = new Uint8Array(tete.length + m.length); x.set(tete); x.set(m, tete.length); tete = x;
    if (!debut && tete.length >= 30) {
      const v = new DataView(tete.buffer); if (v.getUint32(0, true) !== 0x04034b50 || v.getUint16(8, true) !== 8) throw new Error('zip illisible');
      debut = 30 + v.getUint16(26, true) + v.getUint16(28, true);
    }
  }
  let premier = tete.subarray(debut);
  const compresse = new ReadableStream({
    async pull(c) { const m = premier || await lireSource(); premier = null; if (!m) c.close(); else if (m.length) c.enqueue(m); else return this.pull(c); },
    cancel: () => source.cancel().catch(() => {})
  });
  const lecteur = compresse.pipeThrough(new DecompressionStream('deflate-raw')).getReader(), t = new TextDecoder(); let s = '';
  while (!assez(s)) { const { done, value } = await lecteur.read(); if (done) break; s += t.decode(value, { stream: true }); }
  lecteur.cancel().catch(() => {});
  return s.slice(0, s.lastIndexOf('\n') + 1);
}
/* Un tirage : { d, h, n: numéros bleus, s: numéros jaunes }. Le numéro du tirage (année, jour de l'année, rang) doit aller avec la date. */
export function lireAmigo(csv, maintenant = Date.now()) {
  const L = csv.split(/\r?\n/).filter(x => x.trim()), titres = L.shift().replace(/^\uFEFF/, '').split(';').map(x => x.trim()), tirages = [], refus = [];
  for (const l of L) {
    try {
      const v = l.split(';').map(x => x.trim()); if (v.length < titres.length - 1) throw new Error('ligne incomplète');
      const c = Object.fromEntries(titres.map((t, i) => [t, v[i] ?? ''])), m = /^(\d\d)(\d\d)(\d{4})$/.exec(c.Date), no = /^(\d{4})(\d{3})\d{3}$/.exec(c.N_du_tirage);
      if (!m || !no || !/^([01]\d|2[0-3]):[0-5]\d$/.test(c.Heure)) throw new Error('date, heure ou numéro illisible');
      const d = `${m[3]}-${m[2]}-${m[1]}`; if (new Date(Date.UTC(+no[1], 0, +no[2])).toISOString().slice(0, 10) !== d) throw new Error('le numéro du tirage et la date ne vont pas ensemble');
      if (d + ' ' + c.Heure > paris(maintenant + 120000)) throw new Error('tirage dans le futur');
      const suite = (nom, [combien, a, b]) => Array.from({ length: combien }, (_, i) => entier(c[nom + (i + 1)] ?? '', a, b)), n = suite('N', AMIGO.n), s = suite('NJAUNES ', AMIGO.s);
      if (c['NJAUNES 6']) throw new Error('un numéro de trop'); differents([...n, ...s]);
      tirages.push({ d, h: c.Heure, n: trier(n), s: trier(s) });
    } catch (e) { refus.push(`amigo ${l.slice(0, 40)}… : ${e.message}`); }
  }
  return { tirages, refus };
}
/* Les tirages d'aujourd'hui et d'hier, du plus récent au plus ancien.
   Avec des tirages déjà connus, on ne relit que la dernière heure et la suite : le serveur a peu de temps de calcul. */
export async function recupererAmigo(connus = [], maintenant = Date.now()) {
  const hier = paris(maintenant - 864e5).slice(0, 10), chiffres = d => d.split('-').reverse().join(''), borne = connus[12];
  const fin = borne ? `;${chiffres(borne.d)};${borne.h};` : `;${chiffres(paris(maintenant - 2 * 864e5).slice(0, 10))};`;
  let csv = await telechargerAmigo(s => s.includes(fin) || s.length > ASSEZ);
  if (borne) { const k = csv.indexOf(fin); if (k > 0) csv = csv.slice(0, csv.lastIndexOf('\n', k) + 1); }
  const { tirages, refus } = lireAmigo(csv, maintenant), M = new Map([...connus, ...tirages].map(t => [t.d + t.h, t]));
  return { tirages: [...M.values()].filter(t => t.d >= hier).sort((a, b) => a.d + a.h < b.d + b.h ? 1 : -1), refus, lus: tirages.length };
}
