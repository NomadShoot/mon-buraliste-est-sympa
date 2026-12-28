# Actualités automatiques de Brienon et alentours

## Ce qui est fait
- `maj_actus.py` : récupère les actualités, filtre, écrit `actus.json` et remplace
  la liste d'actualités dans `site/index.html` (entre `ACTUS-DEBUT` et `ACTUS-FIN`).
  Python seul, rien à installer.
- `.github/workflows/actus.yml` : lance le script toutes les 3 heures, gratuitement,
  sur GitHub, et publie la page à jour.

## Source utilisée
Flux RSS de recherche **Google Actualités** (gratuit, sans compte). Il regroupe
L'Yonne Républicaine, ici Auxerre (ex-France Bleu), France 3 Bourgogne,
L'Indépendant de l'Yonne, jds.fr… Testé le 6 décembre 2026 : 41 articles sur
Brienon en 60 jours, 55 sur les communes voisines en 30 jours.

Deux recherches :
1. **Brienon** (60 derniers jours) ;
2. **Alentours** : Migennes, Saint-Florentin, Esnon, Champlost, Bligny-en-Othe,
   Mont-Saint-Sulpice, Ormoy, Venizy, Paroy-en-Othe, Bellechaume, Chailley,
   Germigny, Vergigny (30 derniers jours, 5 articles au plus).

## Règles de tri (modifiables en haut du script)
- 12 articles au plus, Brienon en priorité.
- Le titre doit citer une commune du secteur.
- Faits divers écartés : meurtre, incendie, décès, cambriolage, accident,
  tribunal… (liste `A_ECARTER`).
- Rubrique devinée par mots-clés : Sport, Fêtes, Culture, Vie locale,
  Économie, Loisirs.

## Sources étudiées mais non branchées
- **Mairie de Brienon** : pas de site officiel avec actualités trouvé.
- **PanneauPocket** : la Communauté de communes Serein et Armance y publie
  (collectes, arrêtés), mais sans flux RSS. Mettre un simple lien.
- **L'Yonne Républicaine** : ses articles arrivent déjà par Google Actualités.
- **OpenAgenda** (agenda des sorties) : demande une clé, donc un compte.

## Points d'attention
- Google indique que ses flux sont prévus pour un usage personnel. On n'affiche
  que le titre, la source et un lien vers l'article d'origine, ce que font
  beaucoup de sites locaux, mais ce n'est pas un accord officiel.
- Les liens passent par news.google.com puis renvoient vers l'article.
- Google refuse parfois la demande (erreurs 429 ou 503). Le script réessaie après
  30, 60 puis 120 secondes. Si rien ne passe, la page garde ses actualités et
  GitHub n'envoie un mail d'échec que si la dernière mise à jour date de plus de 24 h.

## Mise en route (GitHub Pages, gratuit)
1. Créer un dépôt contenant `index.html`, `logo.webp`, le dossier `actualites/`
   et `.github/workflows/actus.yml` (à la racine du dépôt).
2. Paramètres du dépôt → Pages → « Deploy from a branch » → `main` / racine.
3. Onglet Actions → « Actualités de Brienon » → « Run workflow » pour un premier essai.
