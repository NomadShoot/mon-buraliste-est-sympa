/* Les dessins des jeux, et le bouton + du menu : il ouvre les jeux en éventail autour de lui. */
(() => {
window.Dessins = {
  petanque: '<circle cx="19" cy="31" r="14" fill="#8d99a6"/><path d="M7 26a26 26 0 0 0 24 0M6 33a28 28 0 0 0 26 0" stroke="#5b6773" stroke-width="2" fill="none"/><circle cx="37" cy="37" r="11" fill="#b9c2cb"/><path d="M28 34a20 20 0 0 0 18 0" stroke="#7d8893" stroke-width="2" fill="none"/><circle cx="39" cy="14" r="6" fill="#f0a02c"/>',
  belote: '<rect x="6" y="9" width="24" height="34" rx="4" fill="#fff" stroke="#1d6b46" stroke-width="2.5" transform="rotate(-10 18 26)"/><rect x="21" y="9" width="24" height="34" rx="4" fill="#fff" stroke="#1d6b46" stroke-width="2.5" transform="rotate(8 33 26)"/><path d="M33 34c-8-6-9-9-9-11.500a4.500 4.500 0 0 1 9-1.500 4.500 4.500 0 0 1 9 1.500c0 2.500-1 5.500-9 11.500z" fill="#c91a1a"/>',
  flechettes: '<circle cx="26" cy="26" r="22" fill="#2b0a07"/><circle cx="26" cy="26" r="17" fill="#fde9ac"/><circle cx="26" cy="26" r="12" fill="#1d6b46"/><circle cx="26" cy="26" r="7.500" fill="#fde9ac"/><circle cx="26" cy="26" r="4" fill="#d81e1e"/><path d="M26 26 44 8" stroke="#8d99a6" stroke-width="3"/><path d="m40 5 7 0 0 7-6 2-3-3z" fill="#e39a2d"/>',
  tarot: '<rect x="7" y="8" width="23" height="36" rx="4" fill="#fff" stroke="#2f4a8a" stroke-width="2.5" transform="rotate(-10 18 26)"/><rect x="21" y="7" width="24" height="38" rx="4" fill="#fff" stroke="#2f4a8a" stroke-width="2.5" transform="rotate(8 33 26)"/><g transform="rotate(8 33 26)"><text x="33" y="20.500" text-anchor="middle" font-family="system-ui,sans-serif" font-size="10.500" font-weight="700" fill="#2f4a8a">21</text><path d="m33 23 2.300 4.900 5.300.600-3.900 3.600 1.100 5.300L33 34.700l-4.800 2.700 1.100-5.300-3.900-3.600 5.300-.600z" fill="#e0a030"/></g>',
  autre: '<path d="M14 8h24v10a12 12 0 0 1-24 0z" fill="#e0a030"/><path d="M14 11H6c0 8 3 12 9 13M38 11h8c0 8-3 12-9 13" stroke="#e0a030" stroke-width="3.500" fill="none"/><path d="M23 30h6v7h-6zM16 37h20v7H16z" fill="#a85d0c"/>',
  poker: '<circle cx="26" cy="26" r="22" fill="#7a0104"/><circle cx="26" cy="26" r="22" fill="none" stroke="#fde9ac" stroke-width="6" stroke-dasharray="9 8.300"/><circle cx="26" cy="26" r="14" fill="#fde9ac"/><path d="M26 16c6 6 8 8 8 11.500a4.200 4.200 0 0 1-7 2.500l1.500 5h-5l1.500-5a4.200 4.200 0 0 1-7-2.500C18 24 20 22 26 16z" fill="#2b0a07"/>'
};
const I = window.Dessins, dessin = d => `<svg viewBox="0 0 52 52" aria-hidden="true">${d}</svg>`;
const mini = (d, t) => `<g transform="${t} scale(.52)">${d}</g>`;
/* Une carte seule, avec un pique, pour distinguer la coinche de la belote */
const COINCHE = '<rect x="6" y="9" width="24" height="34" rx="4" fill="#fff" stroke="#8a1c1c" stroke-width="2.5" transform="rotate(-10 18 26)"/><rect x="21" y="9" width="24" height="34" rx="4" fill="#fff" stroke="#8a1c1c" stroke-width="2.5" transform="rotate(8 33 26)"/><path d="M33 16c5 5 8 7 8 10.500a4 4 0 0 1-6.600 2.500l1.400 5h-5.600l1.400-5a4 4 0 0 1-6.600-2.500C25 23 28 21 33 16z" fill="#2b0a07"/>';
/* Du bas à gauche au bas à droite, puis les deux du milieu. x et y : place par rapport au +, a : inclinaison */
const CARTES = [
  ['Pétanque', './#/nouveau/petanque', I.petanque, -138, 62, -7], ['Belote', './#/nouveau/belote/classique', I.belote, -94, 178, -5],
  ['Plusieurs jeux', './#/nouveau/plusieurs', mini(I.petanque, 'translate(0 2)') + mini(I.flechettes, 'translate(25 0)') + mini(I.belote, 'translate(12 25)'), 0, 226, 0],
  ['Coinche', './#/nouveau/belote/coinche', COINCHE, 94, 178, 5], ['Fléchettes', './#/nouveau/flechettes', I.flechettes, 138, 62, 7],
  ['Autre jeu', './#/nouveau/autre', I.autre, -46, 92, -2], ['Poker', 'poker.html', I.poker, 46, 92, 2]
];
const b = document.querySelector('.bas .creer'); if (!b) return;
const d = document.createElement('dialog'); d.id = 'plus'; d.setAttribute('aria-labelledby', 'plus-t');
d.innerHTML = `<h2 id="plus-t">Un concours de quoi ?</h2><div class="ev">${CARTES.map(([n, h, s, x, y, a], i) => `<a href="${h}" style="--x:${x};--y:${-y};--a:${a}deg;--i:${i}">${dessin(s)}<span>${n}</span></a>`).join('')}<button type="button" aria-label="Fermer"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button></div>`;
document.body.append(d);
b.setAttribute('aria-haspopup', 'dialog');
b.addEventListener('click', e => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); d.showModal(); });
d.addEventListener('click', () => d.close());
addEventListener('pagehide', () => { if (d.open) d.close(); }); addEventListener('hashchange', () => { if (d.open) d.close(); });
})();
