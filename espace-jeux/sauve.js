/* Sauvegarde automatique. Tout est chiffré sur le téléphone avec une clé tirée du code de secours : le serveur ne garde qu'un texte illisible.
   Chaque élément porte l'heure de son dernier changement, donc deux téléphones avec le même code se complètent. */
(function (racine) {
const LETTRES = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', POKER = 'monjaux-poker-v2', SUIVIS = /^monjaux-(concours|marque|libre):/;
const hach = t => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36); };
const lireCode = t => { const c = String(t || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return c.length === 16 && [...c].every(x => LETTRES.includes(x)) ? c : null; };
const beau = c => c.match(/.{4}/g).join('-');
/* Ce qui n'a pas encore servi ne doit jamais effacer une vraie partie */
function vierge(k, v) { try { const d = JSON.parse(v); if (k === 'k:' + POKER) return !d.joue && !(d.js || []).length && !(d.c && d.c.jetons); if (k.startsWith('k:monjaux-libre:')) return !(d.f || []).length; } catch (e) {} return false; }
/* L'horloge du poker avance sans cesse : le temps qui passe ne compte pas comme un changement */
function trace(k, v) { if (k === 'k:' + POKER) try { const { reste, joue, ...d } = JSON.parse(v); return hach(JSON.stringify(d) + !!joue); } catch (e) {} return hach(typeof v === 'string' ? v : JSON.stringify(v)); }
/* a et b : { i: { clé: [heure, valeur ou null] }, e: { lieu: { entrée: { maj, data } } }, d }. Le plus récent gagne. */
function fusion(a, b) {
  const r = { v: 1, i: { ...a.i }, e: {}, d: a.d || b.d };
  for (const k in b.i) if (!r.i[k] || b.i[k][0] > r.i[k][0]) r.i[k] = b.i[k];
  const vieux = Date.now() - 180 * 864e5; for (const k in r.i) if (r.i[k][1] === null && r.i[k][0] < vieux) delete r.i[k];
  new Set([...Object.keys(a.e), ...Object.keys(b.e)]).forEach(l => {
    if (l !== 'np' && l !== 'bar' && !(r.i['l:' + l] && r.i['l:' + l][1])) return;
    const E = { ...(a.e[l] || {}) }, F = b.e[l] || {}; for (const k in F) if (!E[k] || F[k].maj > E[k].maj) E[k] = F[k]; r.e[l] = E;
  });
  return r;
}
const pur = { hach, lireCode, beau, vierge, trace, fusion };
if (typeof module !== 'undefined') { module.exports = pur; return; }

const B = racine.Bar, CLE = 'monjaux-sauve', DIR = 'monjaux-direct', ls = localStorage;
const json = (k, d) => { try { return JSON.parse(ls.getItem(k)) || d; } catch (e) { return d; } };
const etat = () => json(CLE, {}), poser = s => { try { ls.setItem(CLE, JSON.stringify(s)); } catch (e) {} };
const choisir = (o, L) => Object.fromEntries(L.filter(k => o[k] !== undefined).map(k => [k, o[k]]));

/* ---------- ce que ce téléphone contient ---------- */
/* Jamais la clé du patron de Monjbar, ni la position d'un lieu. */
function contenu() {
  const I = {}, b = B.brut(), e = {}, D = json(DIR, {});
  for (let i = 0; i < ls.length; i++) { const k = ls.key(i); if (SUIVIS.test(k) || k === POKER) I['k:' + k] = ls.getItem(k); }
  for (const k in D) I['d:' + k] = choisir(D[k], ['cle', 'code', 'fin']);
  const patron = b.lieux.bar.role === 'master';
  for (const id in b.lieux) { if (id === 'np') continue; const l = b.lieux[id]; if (id !== 'bar') I['l:' + id] = choisir(l, ['nom', 'type', 'vu', 'cle', 'code', 'role', 'commune']); else if (l.cle && !patron) I['l:bar'] = { cle: l.cle, role: 'invite' }; }
  for (const id in b.e) { if (!b.lieux[id] || (id === 'bar' && patron)) continue; const E = {}; for (const k in b.e[id]) E[k] = choisir(b.e[id][k], ['maj', 'data']); if (Object.keys(E).length) e[id] = E; }
  return { I, e, d: b.dernier };
}
function cliche(s) {
  const c = contenu(), n = Date.now(), T = s.t || {}, i = {};
  /* Tous les lieux connus ont disparu d'un coup : le téléphone a perdu ses données, ce n'est pas un choix */
  const lieux = Object.keys(T).filter(k => k.startsWith('l:') && k !== 'l:bar' && T[k][0]); if (lieux.length && !lieux.some(k => c.I[k])) for (const k in T) delete T[k];
  for (const k in c.I) { const h = trace(k, c.I[k]), t = T[k]; if (!t || t[0] !== h) T[k] = [h, t ? Math.max(n, t[1] + 1) : vierge(k, c.I[k]) ? 1 : n]; i[k] = [T[k][1], c.I[k]]; }
  for (const k in T) if (!(k in c.I) && k !== 'l:bar') { if (T[k][0]) T[k] = ['', Math.max(n, T[k][1] + 1)]; i[k] = [T[k][1], null]; }
  s.t = T; return { v: 1, i, e: c.e, d: c.d };
}
const signature = x => hach(JSON.stringify([Object.keys(x.i).sort().map(k => [k, x.i[k][0]]), Object.keys(x.e).sort().map(l => [l, Object.keys(x.e[l]).sort().map(k => [k, x.e[l][k].maj])])]));
const vide = x => !Object.values(x.e).some(E => Object.keys(E).length) && !Object.entries(x.i).some(([k, [, v]]) => v && (k.startsWith('k:') ? !vierge(k, v) : k.startsWith('d:'))) && Object.keys(x.i).filter(k => /^l:(?!bar)/.test(k) && x.i[k][1]).length < 2;

/* Pose ici ce que la sauvegarde a de plus récent. Rend vrai si quelque chose a changé. */
function appliquer(s, avant, r) {
  const b = B.brut(), D = json(DIR, {}), bar = b.lieux.bar; let ch = false;
  const occupe = k => (k === 'k:' + POKER && /poker\.html/.test(location.pathname)) || (k.startsWith('k:monjaux-libre:') && location.hash.startsWith('#/marque'));
  for (const k in r.i) {
    const [t, v] = r.i[k], mien = avant.i[k]; if (mien && mien[0] >= t) continue; if (!mien && v === null) { s.t[k] = ['', t]; continue; } if (occupe(k)) continue;
    const q = k.slice(2);
    if (k[0] === 'k') { if (!SUIVIS.test(q) && q !== POKER) continue; if (v === null) ls.removeItem(q); else ls.setItem(q, String(v)); }
    else if (k[0] === 'd') { if (v === null) delete D[q]; else D[q] = { ...(D[q] || {}), ...v }; }
    else if (q === 'bar') { if (bar.cle || !v) continue; Object.assign(bar, { cle: v.cle, role: 'invite', seq: 0 }); }
    else if (v === null) { delete b.lieux[q]; delete b.e[q]; }
    else { const l = b.lieux[q]; b.lieux[q] = { seq: 0, ...(l && l.cle === v.cle ? l : l ? { ...l, seq: 0 } : {}), ...v, id: q }; b.e[q] = b.e[q] || {}; }
    s.t[k] = v === null ? ['', t] : [trace(k, v), t]; ch = true;
  }
  const memeBar = r.i['l:bar'] && r.i['l:bar'][1] && r.i['l:bar'][1].cle === bar.cle && bar.role !== 'master';
  for (const l in r.e) { if (!b.lieux[l] || (l === 'bar' && !memeBar)) continue; const E = b.e[l] = b.e[l] || {}; for (const k in r.e[l]) { const x = r.e[l][k]; if (!/^[jr]\|[a-z0-9]{2,40}$/i.test(k) || (E[k] && E[k].maj >= x.maj)) continue; E[k] = { maj: x.maj, data: B.assainir(k[0], x.data), sale: 1 }; ch = true; } }
  if (ch) { ls.setItem(DIR, JSON.stringify(D)); B.poserBrut(b); } return ch;
}

/* ---------- chiffrement ---------- */
let cles = {};
function deriver(code) {
  return cles[code] = cles[code] || (async () => {
    const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveBits']);
    const u = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-512', salt: new TextEncoder().encode('monjaux|sauvegarde'), iterations: 200000 }, k, 768)), hex = L => [...L].map(x => x.toString(16).padStart(2, '0')).join('');
    return { id: hex(u.slice(0, 16)), jeton: hex(u.slice(16, 48)), aes: await crypto.subtle.importKey('raw', u.slice(64, 96), 'AES-GCM', false, ['encrypt', 'decrypt']) };
  })();
}
const passer = async (u, T) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(T)).arrayBuffer());
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); }, deb64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
async function fermer(k, x) {
  let u = new TextEncoder().encode(JSON.stringify(x)), z = racine.CompressionStream ? 1 : 0; if (z) u = await passer(u, new CompressionStream('deflate-raw'));
  const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k.aes, u)), t = z + b64(iv) + b64(c);
  if (t.length > 1.8e6) throw new Error('Il y a trop de parties pour la sauvegarde. Supprimez de vieux concours.'); return t;
}
async function ouvrir(k, t) {
  let u = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deb64(t.slice(1, 17)) }, k.aes, deb64(t.slice(17)))); if (t[0] === '1') u = await passer(u, new DecompressionStream('deflate-raw'));
  const x = JSON.parse(new TextDecoder().decode(u)); if (!x || typeof x.i !== 'object' || typeof x.e !== 'object') throw new Error('Cette sauvegarde est illisible.'); return x;
}
const chercher = async k => { try { const r = await B.appel('/s/' + k.id, 'GET', null, k.jeton); return { n: r.n, x: await ouvrir(k, r.data) }; } catch (e) { if (e.statut === 404) return null; throw e; } };

/* ---------- le tour de sauvegarde ---------- */
const possible = () => !!(racine.crypto && crypto.subtle && racine.DecompressionStream);
const ecoute = []; let enCours = null, vuA = 0;
function tour(force) { if (enCours) return enCours; return enCours = faire(force).finally(() => { enCours = null; }); }
async function faire(force) {
  let s = etat(); if (s.non || !possible()) return; let mien = cliche(s);
  if (!s.code) { if (vide(mien)) return; s.code = [...crypto.getRandomValues(new Uint8Array(16))].map(x => LETTRES[x % 32]).join(''); }
  poser(s); if (!force && signature(mien) === s.h && Date.now() - vuA < 600000) return;
  const code = s.code, k = await deriver(code);
  try {
    for (let i = 0; i < 5; i++) {
      const la = await chercher(k); s = etat(); if (s.non || s.code !== code) return; mien = cliche(s);
      /* la sauvegarde a disparu du serveur alors qu'on l'avait : arrêtée depuis un autre téléphone, on ne la recrée pas dans son dos */
      if (!la && s.n) { poser({ non: 1 }); prevenir(false); return; }
      const r = la ? fusion(mien, la.x) : mien, ch = la ? appliquer(s, mien, r) : false; s.n = la ? la.n : 0; poser(s);
      if (!la || signature(r) !== signature(la.x)) {
        try { s.n = (await B.appel('/s/' + k.id, 'PUT', { v: la ? la.n : 0, data: await fermer(k, r) }, k.jeton)).n; } catch (e) { if (ch) prevenir(true); if (e.statut === 409) continue; throw e; }
      }
      const f = etat(); if (f.code !== code) return; f.n = s.n; f.le = vuA = Date.now(); delete f.err; const c = cliche(f); f.h = ch ? '' : signature(mien); if (signature(c) === signature(mien)) f.h = signature(c); poser(f); prevenir(ch); if (ch) B.synchro().catch(() => {}); return;
    }
  } catch (e) { const f = etat(); if (f.code === code) { f.err = e.message; poser(f); } prevenir(false); throw e; }
}
const prevenir = ch => ecoute.forEach(f => f(ch));

/* Taper le code d'un autre téléphone : on ajoute sa sauvegarde à ce qu'il y a ici, puis les deux partagent le même code. */
async function retrouver(texte) {
  const code = lireCode(texte); if (!code) throw new Error('Le code a 16 lettres ou chiffres.'); if (!possible()) throw new Error('Ce navigateur est trop ancien pour la sauvegarde.');
  if (enCours) await enCours.catch(() => {}); const ancien = etat(); if (ancien.code === code) return tour(true);
  const k = await deriver(code), la = await chercher(k); if (!la) throw new Error('Aucune sauvegarde avec ce code. Vérifiez chaque lettre.');
  /* le « Chez moi » vide d'un téléphone neuf laisse la place */
  const b = B.brut(), autres = Object.keys(la.x.i).filter(x => /^l:(?!bar)/.test(x) && la.x.i[x][1]).map(x => x.slice(2)), P = B.persos(), T = ancien.t || {};
  if (autres.length && P.length === 1 && P[0].nom === 'Chez moi' && !P[0].cle && !autres.includes(P[0].id) && !Object.keys(b.e[P[0].id] || {}).length) { delete b.lieux[P[0].id]; delete b.e[P[0].id]; delete T['l:' + P[0].id]; b.dernier = autres.includes(la.x.d) ? la.x.d : autres[0]; const l = la.x.i['l:' + b.dernier][1]; b.lieux[b.dernier] = { ...l, id: b.dernier, seq: 0 }; b.e[b.dernier] = {}; T['l:' + b.dernier] = [trace('', l), la.x.i['l:' + b.dernier][0]]; B.poserBrut(b); }
  poser({ code, t: T, vu: 1, n: la.n }); await tour(true);
  if (ancien.code) { const v = await deriver(ancien.code); await B.appel('/s/' + v.id, 'DELETE', null, v.jeton).catch(() => {}); }
}
async function arreter() { if (enCours) await enCours.catch(() => {}); const s = etat(); if (s.code) { const k = await deriver(s.code); await B.appel('/s/' + k.id, 'DELETE', null, k.jeton).catch(e => { if (e.statut !== 404) throw e; }); } poser({ non: 1 }); prevenir(false); }
async function reprendre() { poser({}); await tour(true); }
const doux = force => tour(force).catch(() => {});
setTimeout(() => doux(true), 1500); setInterval(() => { if (!document.hidden) doux(); }, 20000);
document.addEventListener('visibilitychange', () => doux(!document.hidden)); racine.addEventListener('online', () => doux(true));
racine.Sauve = { ...pur, possible, etat: () => { const s = etat(); return { code: s.code ? beau(s.code) : '', le: s.le || 0, err: s.err || '', non: !!s.non, vu: !!s.vu }; }, vu: () => { const s = etat(); if (!s.vu) { s.vu = 1; poser(s); } }, tour, retrouver, arreter, reprendre, ecouter: f => ecoute.push(f) };
})(typeof window !== 'undefined' ? window : this);
