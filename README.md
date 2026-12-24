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
- Clavier : WASD/flèches, Espace/Maj turbo, F tir, G piège, H huile et Q impulsion (arcade), P/Échap pause, R recommencer.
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
  points 3/2/1, 5/3/1 et 10/7/4. Les deux courses non choisies sont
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
miroirées en tuiles continues, la caméra avance selon la vitesse
avec une anticipation bornée à 48 unités, les marges utilisent la texture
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


## Réglages de conduite et chronométrage

La boucle de simulation avance par pas de 1/120 s. La carrosserie orientée mesure 42 × 22 unités. La projection des quatre axes distingue les contacts latéraux des impacts de face. Les glissières suivent le bord de piste à 18 unités et les contacts utilisent la largeur projetée de la voiture.

La caméra garde les axes de la carte et suit la vitesse au sol avec un décalage maximal de 48 unités. À vitesse constante, la réponse à un changement de direction est amortie en fonction du temps écoulé. Le dessin des traces de pneus se fait sur une couche distincte du décor. Le départ en gris utilise une seule copie de la zone visible. Le module `src/scenery.mjs` construit les décors. Le module `src/instruments.mjs` actualise les jauges, les chronos et les positions des pilotes.

Chaque passage valide est interpolé dans le dernier pas de temps. Les temps par tour et les records excluent le décompte et la séquence du drapeau à damier. Les autres voitures continuent à courir pendant au plus 4,5 secondes. Une voiture encore en piste conserve sa position réelle au classement, sans temps d’arrivée fictif.

| Catégorie | Tours | Points par place | Bourse du premier |
| --- | ---: | --- | ---: |
| Bronze | 4 | 3 / 2 / 1 / 0 | 750 |
| Argent | 5 | 5 / 3 / 1 / 0 | 3 000 |
| Or | 6 | 10 / 7 / 4 / 0 | 12 000 |
| Finale | 9 | Duel sans points | 12 000 |

Le deuxième reçoit la moitié et le troisième un huitième de la bourse des manches ordinaires, avec arrondi au crédit. La proportion observée dans la catégorie supérieure est appliquée aux trois catégories. La finale sur l’Anneau du Fjord est accessible au premier du championnat. Le palmarès conserve les dix meilleures victoires locales selon le nombre de courses, puis le temps du duel. Recommencer le championnat conserve les records et le palmarès.

La revente reste volontaire. La réparation partielle restaure jusqu’à 10 points. En course, la clé restaure 2 à 5 points et les billets ajoutent 50 crédits au gain si le pilote termine une manche de championnat. L’IA utilise des rafales et ne déclenche ses défenses qu’en présence d’un poursuivant. Les touches d’action rapides restent enregistrées jusqu’au prochain pas de simulation.

## Version 6 — affichage en perspective et menus

Le mode rétro est activé par défaut. Décochez « Rendu rétro en course » dans les paramètres pour utiliser la résolution supérieure. Les deux modes partagent la simulation à 120 Hz, le même cadrage et les mêmes collisions. La sauvegarde du championnat reste compatible avec la version précédente.

- Le module `src/relief.mjs` projette les sommets du décor au-dessus du plan de course. Le sol conserve ses coordonnées. La hauteur modifie le déplacement apparent par rapport à la caméra. Les ombres fixes sont calculées pendant la préparation du terrain. Les passerelles s’estompent au passage du joueur.
- Le module `src/showroom.mjs` calcule les modèles des six voitures, les surfaces visibles et l’éclairage du garage. La course conserve les sprites en vue de dessus. Les couleurs affichées avant le départ et à l’arrivée suivent le pilote.
- Le module `src/objects.mjs` contient vingt dessins originaux. Le guide des paramètres et de la pause utilise les mêmes images que la piste. Les pièges posés en course peuvent naturellement se retrouver sur un autre objet.
- Le module `src/console.mjs` dessine le compteur et la maquette de la piste. Le classement affiche pour chaque pilote la différence entre les points avant et après la ronde, y compris les deux autres courses simulées.
- Le fichier `assets/rally.woff` est livré avec le jeu. Sa reconstruction facultative avec `python3 tools/lettering.py` demande fontTools. Le jeu et sa compilation habituelle ne dépendent pas de Python.

Pour vérifier les règles et la présentation, exécutez `node --test tests/*.test.mjs`, puis `node build.mjs`.
