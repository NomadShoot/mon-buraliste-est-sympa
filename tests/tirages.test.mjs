/* node tests/tirages.test.mjs */
import assert from 'node:assert/strict';
import { attendu, enRetard, paris } from '../tirages/jeux.js';
import { dezipper, lire, ranger } from '../tirages/lecture.js';
import { deflateRawSync } from 'node:zlib';
const T = Date.parse('2026-12-30T09:00:00Z');
const EN = 'annee_numero_de_tirage;jour_de_tirage;date_de_tirage;boule_1;boule_2;boule_3;boule_4;boule_5;numero_chance;combinaison_gagnante_en_ordre_croissant;boule_1_second_tirage;boule_2_second_tirage;boule_3_second_tirage;boule_4_second_tirage;boule_5_second_tirage;combinaison_gagnant_second_tirage_en_ordre_croissant;devise;';
const OK = '26155;LUNDI;28/12/2026;35;18;46;28;6;10;6-18-28-35-46+10;2;5;14;18;30;2-5-14-18-30;eur;';
const un = (l, jeu = 'loto', e = EN) => lire(e + '\n' + l + '\n', jeu, undefined, T);
assert.deepEqual(un(OK).tirages, [{ d: '2026-12-28', n: [6, 18, 28, 35, 46], s: [10], b: [2, 5, 14, 18, 30] }]);
for (const [a, b] of [['35;18;46', '35;18;47'], ['LUNDI', 'MARDI'], ['28/12/2026', '31/12/2026'], [';10;6-', ';11;6-'], ['6-18-28', '6-19-28'], ['35;18;46;28;6', '35;18;46;28;50'], ['35;18;46;28;6', '35;35;46;28;6'], ['2-5-14', '3-5-14'], [';35', '']])
  assert.equal(un(OK.replace(a, b)).tirages.length, 0, b);
const K = 'annee_numero_de_tirage;date_de_tirage;date_de_forclusion;' + Array.from({ length: 16 }, (_, i) => 'boule' + (i + 1)).join(';') + ';multiplicateur;numero_7;devise;';
const k = '26448;23/12/2026;29/03/2027;5;9;16;19;20;23;26;27;30;33;35;38;47;48;50;51;3;0159706;eur;';
assert.equal(un(k, 'joker', K).tirages[0].c, '0159706'); assert.equal(un(k, 'keno', K).tirages[0].m, 3);
/* rangement : le mois en cours, sinon le dernier tirage */
const a = [{ d: '2026-11-30' }, { d: '2026-12-02' }], r = ranger({}, 'loto', a, T).loto; assert.deepEqual(r, [{ d: '2026-12-02' }]);
assert.deepEqual(ranger({ loto: r }, 'loto', [], Date.parse('2027-01-01T09:00:00Z')).loto, r);
/* heures de Paris, été comme hiver */
assert.equal(paris(Date.parse('2026-12-29T23:30:00Z')), '2026-12-30 00:30'); assert.equal(paris(Date.parse('2026-07-01T22:30:00Z')), '2026-07-02 00:30');
assert.equal(attendu('loto', T), '2026-12-28 20:20'); assert.equal(attendu('crescendo', T), '2026-12-26 19:00'); assert.equal(attendu('euromillions', T), '2026-12-29 21:00');
assert.equal(enRetard('loto', { d: '2026-12-26' }, T), true); assert.equal(enRetard('loto', { d: '2026-12-28' }, T), false);
/* zip */
const txt = 'a;b\n' + 'x;1\n'.repeat(50000), d = deflateRawSync(txt), l = Buffer.alloc(33), c = Buffer.alloc(49), e = Buffer.alloc(22);
l.writeUInt32LE(0x04034b50, 0); l.writeUInt16LE(3, 26); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(8, 10); c.writeUInt32LE(d.length, 20); e.writeUInt32LE(0x06054b50, 0); e.writeUInt32LE(33 + d.length, 16);
const s = await dezipper(new Uint8Array(Buffer.concat([l, d, c, e]))); assert.ok(s.startsWith('a;b\nx;1') && s.endsWith('\n') && s.length >= 120000);
console.log('tirages : tout est bon');
