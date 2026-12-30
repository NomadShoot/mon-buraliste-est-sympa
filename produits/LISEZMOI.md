# Produits disponibles en magasin

`produits.json` alimente la partie « En magasin » de l'accueil. Il est relu une fois par mois.

- `maj` : mois de la dernière relecture, au format AAAA-MM.
- `icone` : une clé de `IC` dans `index.html`.
- `mention` : facultative, affichée sous la liste.

Règles :

- Des types de produits seulement : ni prix, ni quantité, ni liste de références, ni nom de fournisseur.
- Ni tabac, ni papier, filtres ou tubes, ni vapotage (puffs, e-liquides, recharges) : leur publicité en ligne est interdite (articles L3512-4 et L3513-4 du Code de la santé publique).
- CBD : termes neutres, aucun effet annoncé, aucun nom de variété, aucun aliment ni huile à avaler.
- Pas de catégorie « Dépannage » ici : les cartes SIM et les briquets sont dans les services de l'accueil (tableau `SV` d'`index.html`).
- Vapotage : aucune mention nulle part sur le site, même avec « interdit aux moins de 18 ans ».
