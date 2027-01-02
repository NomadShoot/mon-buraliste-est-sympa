# Mon buraliste est sympa

Page du Bar Tabac Monjaux à Brienon-sur-Armançon (89210).

- `index.html` + `logo.webp` : la page, servie par GitHub Pages.
- `404.html` : la page affichée par GitHub Pages à toute adresse inconnue. Elle propose la page la plus proche ; chemins absolus obligatoires.
- `actualites/maj_actus.py` : récupère les actualités de Brienon et alentours.
- `.github/workflows/actus.yml` : relance la mise à jour toutes les 3 heures.
- `espace-jeux/` : l'Espace jeux (parties, concours, tableaux des joueurs, poker). Serveur dans `serveur/`. Tests : `node tests/moteur.test.js`, `node tests/bar.test.js`, `node tests/sauve.test.js`.
- `espace-jeux/belote.html` : la belote contre l'ordinateur (`belote.js` pour l'écran, `belote-moteur.js` pour les règles et les joueurs ordinateur, sans serveur). Tests : `node tests/belote.test.js`. Les figures des cartes (`espace-jeux/cartes/`) sont les dessins de David Bellot, sous licence LGPL : voir `espace-jeux/cartes/LISEZ-MOI.md`. Les bruitages sont fabriqués par la page, sans fichier son.
- `serveur-belote/` : la belote à plusieurs (Cloudflare Worker `belote-monjaux`, Durable Objects `Table` et `Salon`, WebSocket). Une table garde les cartes, applique les règles de `belote-moteur.js` et fait jouer l'ordinateur aux places vides ; chaque joueur ne reçoit que sa main. On joue à 2 ou à 4 personnes, jamais à 3. Aux tables entre amis, on peut se parler de vive voix : WebRTC d'un joueur à l'autre, le Worker ne relaie que la mise en relation (messages `voix` et `rtc`), serveurs STUN publics, pas de TURN. Le `Salon` tient aussi la liste des tables à regarder (`GET /tables`, entrée des spectateurs par `GET /v/ŒIL`, sans pouvoir s'asseoir) et les 50 dernières parties terminées, pseudos masqués. Mise en ligne : `cd serveur-belote && npx wrangler deploy`. Essai : `npx wrangler dev --port 8787 --var DEV:1`, puis `node tests/belote-serveur.essai.js` ; la page ouverte sur localhost parle à ce serveur local.
- `concours/` : l'ancienne adresse. Elle mène à `espace-jeux/` et fait marcher les applis déjà installées ; ne pas la supprimer.
- `tests/moteur.test.js` : vérifie tirages, tableaux et classements (`node tests/moteur.test.js`).

Voir `actualites/LISEZMOI.md` pour le détail.

### Concours : suivi en direct et tableaux
`serveur/` contient le petit serveur (Cloudflare Worker `concours-monjaux` et sa base D1) : codes d'invitation, tableaux des lieux, accès au bar. Mise en ligne : `cd serveur && npx wrangler deploy`. Les clés ne sont jamais dans le dépôt, la base ne garde que leur empreinte. Tests : `node tests/moteur.test.js` et `node tests/bar.test.js`.

### Résultats des tirages
`tirages/` : page des résultats du mois. `jeux.js` décrit les jeux, `lecture.js` lit et contrôle les fichiers d'historique de fdj.fr, `maj.mjs` écrit `tirages.json` (action GitHub).
`serveur-tirages/` : Cloudflare Worker `tirages-monjaux`, qui lit les mêmes fichiers (et celui de l’Amigo) toutes les 5 minutes et envoie les notifications. Mise en ligne : `cd serveur-tirages && npx wrangler deploy`.
Tests : `node tests/tirages.test.mjs`.

### Compteur de visites
`visite.js`, chargé sur chaque page, envoie la page ouverte à `serveur-visites/` (Cloudflare Worker `visites-monjaux` et sa base D1), qui ne garde que des totaux par jour, par page et par jeu (un jeu signale `[code, 'ouvert' | 'partie' | 'concours']` dans `window.aCompter` ; les codes sont dans `JEUX` du même worker.js). Toute nouvelle page : charger `visite.js` et l'ajouter à `PAGES` dans `serveur-visites/worker.js`.
Les chiffres se lisent sur la page du Worker avec la clé du gérant, jamais dans le dépôt ; le secret `EMPREINTE` est son SHA-256. Mise en ligne : `cd serveur-visites && npx wrangler deploy`.
