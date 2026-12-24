# Rally Noir

Jeu de rallye original, mobile-first, indépendant de Death Rally et de Dust Racing. Toutes les pistes, voitures, textures et illustrations ont été conçues pour ce jeu. Aucun moteur, fichier de jeu, musique ou enregistrement externe n'est inclus. Le jeu est silencieux.

## Jouer

```sh
node build.mjs
```

Servez `dist/` avec un serveur web statique HTTPS ou localhost. Aucune dépendance de production, compte, API ou téléchargement après installation. Le projet est compatible avec un hébergement statique ChatGPT Sites; `.openai/hosting.json` contient son identité propre.

- **Championnat** : six circuits à débloquer en finissant les précédents sur le podium. Les courses terminées rapportent un prix selon le classement. Dégâts persistants, quatre véhicules, quatre améliorations sur trois niveaux, réparation.
- **Course libre** : tous les circuits, cinq rivaux, sans modifier la carrière.
- **Contre-la-montre** : seul, deux tours, sans modifier la carrière.
- Trois niveaux de difficulté; Découverte pour apprendre la trajectoire.
- Clavier : WASD/flèches, Espace/Maj turbo, P/Échap pause, R recommencer.
- Tactile : boutons de direction et pédales indépendants, plusieurs doigts simultanément, option accélération automatique. Manette : stick gauche, gâchettes accélération/frein, bouton X turbo (mappage standard).
- Les crédits, voitures, réparations, résultats et réglages sont locaux. Le mode hors ligne met en cache la version de l'app et les images après le premier chargement; l'installation dépend du navigateur. Sur iOS, utiliser Ajouter à l'écran d'accueil.

## Architecture

- `src/tracks.mjs` : six circuits inédits, splines fermées, projection sur la voie et interpolation par distance.
- `src/sim.mjs` : simulation à pas fixe 120 Hz; direction dépendant de la vitesse, forces longitudinales/latérales, adhérence de terrain, frein, glisse, turbo, impacts, dégâts et limites hors route. IA utilisant les mêmes entrées et physique que le joueur; cible calculée en avant sur la spline. Classement par progression cumulée, passage des tours et temps d'arrivée.
- `src/career.mjs` : validation de sauvegarde locale, économie, garage, résultats, récompenses attribuées une fois par course.
- `src/render.mjs` : fond composé une fois par circuit à partir de textures/objets originaux, sprites de voiture, caméra, HUD, minimap, traces et poussière bornées; DPR plafonné à 1,8. La boucle d'affichage suit requestAnimationFrame; 60 FPS est une cible, pas une mesure garantie.
- `src/controls.mjs` : touches physiques suivies individuellement, pointeurs indépendants, relâchement en cas de perte du focus, manette.
- `src/app.mjs` : menus français, carrière, garage, paramètres et déroulement de course.
- `build.mjs` : copie uniquement les fichiers statiques allowlistés et valide le contenu de dist; aucun test, fichier privé ou source non nécessaire au jeu n'est livré. `sw.js` : cache versionné, liste exacte des illustrations générée au build.

## Vérifications

```sh
node --test tests/core.test.mjs
node build.mjs
```

Les tests vérifient les projections de pistes, l'achèvement des six circuits par les adversaires avec la même physique, le décompte avant départ, les limites de piste, la carrière et l'économie, ainsi qu'un pilote de test utilisant uniquement les commandes normales qui finit sur le podium sur les six circuits en mode Découverte. Le pilote de test n'est pas un mode caché dans le jeu. Les tests déterministes ne remplacent pas l'essai interactif sur téléphone, tablette ou manette.
