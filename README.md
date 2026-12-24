# Rally Noir

Jeu de rallye original, mobile-first, indépendant de Death Rally et de Dust Racing. Toutes les pistes, voitures, textures et illustrations ont été conçues pour ce jeu. Aucun moteur, fichier de jeu, musique ou enregistrement externe n'est inclus. Le jeu est silencieux.

## Jouer

```sh
node build.mjs
```

Servez `dist/` avec un serveur web statique HTTPS ou localhost. Aucune dépendance de production, compte, API ou téléchargement après installation. Le projet est compatible avec un hébergement statique ChatGPT Sites; `.openai/hosting.json` contient son identité propre.

- **Championnat (Ligue Noire)** : 20 pilotes persistants, trois catégories de course à quatre, classement par points, qualification selon le rang ou le véhicule, inscriptions puis grille de départ. Les courses des deux autres catégories sont simulées et identifiées comme telles. Six véhicules, améliorations à limites spécifiques, réparation, revente et contrat bonus. Le rang 1 ouvre le duel final. Tous les prix sont des crédits fictifs, aucun droit d’entrée.
- **Course libre** : tous les circuits, cinq rivaux, sans modifier la carrière.
- **Contre-la-montre** : seul, deux tours, sans modifier la carrière.
- Trois niveaux de difficulté; Découverte pour apprendre la trajectoire. Mode arcade facultatif : impulsion d’énergie fictive, bouclier, bonus turbo/soins/énergie et zones glissantes (aucune arme réelle).
- Clavier : WASD/flèches, Espace/Maj turbo, F impulsion (arcade), P/Échap pause, R recommencer.
- Tactile : boutons de direction et pédales indépendants, plusieurs doigts simultanément, option accélération automatique. Manette : stick gauche, gâchettes accélération/frein, bouton X turbo, Y impulsion (arcade) (mappage standard).
- Les crédits, voitures, réparations, résultats et réglages sont locaux. Le mode hors ligne met en cache la version de l'app et les images après le premier chargement; l'installation dépend du navigateur. Sur iOS, utiliser Ajouter à l'écran d'accueil.

## Architecture

- `src/tracks.mjs` : six circuits inédits, splines fermées, projection sur la voie et interpolation par distance.
- `src/sim.mjs` : simulation à pas fixe 120 Hz; direction dépendant de la vitesse, forces longitudinales/latérales, adhérence de terrain, frein, glisse, turbo, impacts, dégâts et limites hors route. IA utilisant les mêmes entrées et physique que le joueur; cible calculée en avant sur la spline. Classement par progression cumulée, passage des tours et temps d'arrivée.
- `src/career.mjs` : validation/migration de sauvegarde locale, économie, garage, revente, réparation partielle/secours, résultats.
- `src/league.mjs` : 19 rivaux originaux et joueur, trois cartes d’inscription déterministes, classification, points, contrats, simulation transparente des deux autres courses, marché, avance fictive et duel final. Récompenses attribuées une seule fois par course.
- `src/render.mjs` : fond composé une fois par circuit à partir de textures/objets originaux, sprites de voiture, caméra, HUD, minimap, traces et poussière bornées; DPR plafonné à 1,8. La boucle d'affichage suit requestAnimationFrame; 60 FPS est une cible, pas une mesure garantie.
- `src/controls.mjs` : touches physiques suivies individuellement, pointeurs indépendants, relâchement en cas de perte du focus, manette.
- `src/app.mjs` : menus français, carrière, garage, paramètres et déroulement de course.
- `build.mjs` : copie uniquement les fichiers statiques allowlistés et valide le contenu de dist; aucun test, fichier privé ou source non nécessaire au jeu n'est livré. `sw.js` : cache versionné, liste exacte des illustrations générée au build.

## Vérifications

```sh
node --test tests/*.test.mjs
node build.mjs
```

Les tests vérifient les projections de pistes, l'achèvement des six circuits par les adversaires avec la même physique, le décompte avant départ, les limites de piste, la carrière et l'économie, ainsi qu'un pilote de test utilisant uniquement les commandes normales qui finit sur le podium sur les six circuits en mode Découverte. Le pilote de test n'est pas un mode caché dans le jeu. Les tests déterministes ne remplacent pas l'essai interactif sur téléphone, tablette ou manette.

## Évolution v2 : rythme de tournoi étudié

La version 1 reste indépendante. La version 2 s'appuie sur l'étude du moteur
open source dRally (urxp, commit 920d85a7f3c3b95abb685bc26b5f6d67a2f4b982),
et sur les essais du véritable jeu original. Les mécanismes abstraits ont
été étudiés sans reprendre les textes, personnages, graphismes, pistes,
sons ou logique propriétaire.

- `___2415ch.c` : initialise les participants, leurs points et le joueur
  en dernière place. L'équivalent Rally Noir utilise 20 concurrents,
  19 noms et portraits originaux, et une nouvelle distribution de points.
- `___3079ch.c`, `___3266ch.c` : inscriptions par catégorie, champs de
  quatre concurrents et préparation de la grille. Rally Noir propose
  Bronze/Argent/Or, quatre concurrents, avec un calendrier qui tourne
  à chaque ronde; qualification explicite par rang/voiture. Avant le
  départ, la grille affiche le plan, le sens, le prix et le contrat choisi.
- `___36068h.c`, `___36358h.c`, `___36718h.c`, `___33010h.c` :
  classement et récompenses de catégories distinctes, résultats des
  autres courses, puis défi final. Rally Noir attribue de nouveaux
  points 4/2/1, 7/4/2, 11/6/3; les deux courses non choisies sont
  simulées et toujours indiquées comme telles. Le duel NOCTURNE
  s'ouvre uniquement en première place. Aucun coût d'inscription
  ou pari d'argent réel.
- `car_data.c`, `shop_main.c`, `underground___2e350h.c` :
  véhicules de niveaux différents avec limites d'amélioration,
  prix, réparation et équipement. Rally Noir conserve un garage
  de six voitures, revente volontaire, amélioration et réparation
  complète ou partielle. Un secours réduit les dégâts en cas de
  voiture très abîmée et de crédits insuffisants. Une avance
  fictive du sponsor est optionnelle, remboursable après quatre
  rondes avec un garde-fou de 300 crédits. L'équipement est limité
  à une prochaine course et appliqué réellement lors du départ.
- `___31868h.c` : contrats de course. Les objectifs originaux Rally
  Noir sont devancer un rival, finir dans le top 2 avec peu de nouveaux
  dégâts, ou récupérer trois balises et obtenir un podium. Un contrat
  non réussi rapporte zéro bonus, sans pénalité cachée.

Le résultat détaillé montre bourse, contrat, points, remboursement,
gain net, rang, dégâts, coût de réparation et bonus collectés. En
course arcade, les bonus sont des objets disposés sur la piste;
le contact effectif ramasse l'objet. L'impulsion n'est qu'un effet
d'énergie fictive de jeu, qui réduit la vitesse de véhicules voisins
et influe sur la condition. Aucun conseil, arme ou simulation réelle.

Les anciennes sauvegardes version 1 sont migrées au premier chargement :
crédits, véhicules, améliorations, dégâts, records et statistiques
demeurent. La Ligue commence comme une nouvelle saison; aucun
historique inventé n'est attribué. Le même stockage et les réglages
utilisateur sont conservés. La course libre et le contre-la-montre
ne modifient ni les crédits ni le classement.

Correction visuelle issue des tests de la v1 : les textures sont
miroirées en tuiles continues, la caméra est bornée par les dimensions
du monde même pendant son lissage, les marges utilisent la texture
plutôt qu'un rectangle uni, les épaules et bordures sont accentuées
et le champ visuel permet de voir la prochaine courbe. Les grands
objets décoratifs sont placés hors de toute la zone carrossable.

Tests v2 : migration, 20 pilotes/3 grilles distinctes, accès au duel,
points simulés et observés, règlement à usage unique, six voitures et
économie, véritable collision avec balise/bonus, impulsion fictive,
adversaires qui terminent leur course en physique réelle. Les tests
de victoire répétés montrent mathématiquement qu'un joueur peut
atteindre le rang 1, mais ne constituent pas un essai de pilotage
humain ni une mesure de difficulté sur tablette.


## Combat update
Rally Noir uses original fictional arcade racing equipment inspired by the tournament/underground-market mechanics observed in the open-source reference engine. No original game artwork, music, or code is used. Combat defaults on after the update, and can be disabled for classic races or clean time trials. Vehicle-mounted arcade guns consume finite ammo; point bumpers increase virtual impact damage, oil reduces virtual traction, and deployable track traps produce a bounded arcade effect. Rival AI plays with the same finite resources and bursts. The clandestine market offers six additional one-race options, with up to four combinable distinct purchases (refund before departure), cash pickups, sponsor contracts and persistent championship results. All visual effects are original Canvas overlays on the existing vehicle sprites.
- Keyboard: F fire, G trap, H oil, Q energy wave; arrows/WASD, Space boost. Gamepad: RB fire, LB trap, D-pad up oil, Y pulse. Touch: independent action row; hold fire, tap a trap once, and toggle AUTO at the race HUD. No mandatory network dependency after caching.
- Run `node --test tests/*.test.mjs` and `node build.mjs`.
