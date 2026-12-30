# Mon buraliste est sympa

Page du Bar Tabac Monjaux à Brienon-sur-Armançon (89210).

- `index.html` + `logo.webp` : la page, servie par GitHub Pages.
- `actualites/maj_actus.py` : récupère les actualités de Brienon et alentours.
- `.github/workflows/actus.yml` : relance la mise à jour toutes les 3 heures.
- `concours/` : appli de concours (pétanque, belote, fléchettes, jumelés) et horloge de poker, sans serveur ; tout est gardé sur l'appareil.
- `tests/moteur.test.js` : vérifie tirages, tableaux et classements (`node tests/moteur.test.js`).

Voir `actualites/LISEZMOI.md` pour le détail.

### Concours : suivi en direct et tableaux
`serveur/` contient le petit serveur (Cloudflare Worker `concours-monjaux` et sa base D1) : codes d'invitation, tableaux des lieux, accès au bar. Mise en ligne : `cd serveur && npx wrangler deploy`. Les clés ne sont jamais dans le dépôt, la base ne garde que leur empreinte. Tests : `node tests/moteur.test.js` et `node tests/bar.test.js`.
