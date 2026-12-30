/* Écrit tirages/tirages.json. Lancé par l'action GitHub : node tirages/maj.mjs */
import { readFile, writeFile } from 'node:fs/promises';
import { FICHIERS, recuperer } from './lecture.js';
const S = new URL('tirages.json', import.meta.url);
let avant = { jeux: {} }; try { avant = JSON.parse(await readFile(S, 'utf8')); } catch (e) {}
const { jeux, erreurs } = await recuperer(avant.jeux, Object.keys(FICHIERS));
erreurs.forEach(e => console.log('::warning::' + e));
for (const [j, L] of Object.entries(jeux)) console.log(j, L.length, JSON.stringify(L[0]));
if (process.argv.includes('--tout')) console.log('JSON ' + JSON.stringify(jeux));
if (JSON.stringify(jeux) !== JSON.stringify(avant.jeux)) await writeFile(S, JSON.stringify({ maj: Date.now(), jeux }).replace(/\{"d"/g, '\n{"d"') + '\n');
if (!Object.keys(jeux).length) { console.log('::error::Aucun résultat'); process.exit(1); }
