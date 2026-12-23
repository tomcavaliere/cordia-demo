# Design de CordiA

L'app prolonge le logo et le roadbook : page blanche, bleu marine, jaune des panneaux de randonnée. On doit reconnaître le livret en ouvrant l'app.

Elle s'utilise en plein jour, souvent debout, parfois d'une main : au refuge, derrière un comptoir, au départ d'un sentier. D'où un thème clair uniquement, des contrastes forts et de grandes zones à toucher.

## Deux éléments signature

Ils portent l'identité. Le reste de l'interface est sobre.

### Le panneau

Le titre de chaque page est écrit sur un panneau jaune en forme de flèche, bordé de sombre, comme les titres du roadbook.

- Un seul panneau par écran, réservé au titre de la page.
- Texte sombre, jamais blanc, sur le jaune.
- Pas de flèche jaune ailleurs : ni bouton, ni badge.

### L'itinéraire

Les cinq étapes d'un panier sont des bornes numérotées sur un profil de dénivelé, de la vallée au refuge. Il sert à montrer où en est un produit.

| Borne | Étape |
| --- | --- |
| 1 | À valider |
| 2 | Disponible |
| 3 | Pris en charge |
| 4 | En montée |
| 5 | Livré |

- Ordinateur : profil horizontal qui monte vers la droite, produits posés au-dessus de leur borne.
- Téléphone : tracé vertical à gauche, produits listés sous chaque borne.
- « Indisponible » n'est pas une étape : ces produits sont listés à part, sous le tracé.

## Couleurs

Bleu marine, jaune, ocre, bleu pâle et crème sont relevés sur le logo et le roadbook, avec un léger arrondi. Les autres complètent la palette.

| Jeton | Valeur | Usage |
| --- | --- | --- |
| `--fond` | `#FFFFFF` | Page |
| `--marine` | `#082466` | Titres, boutons principaux, navigation active |
| `--bleu` | `#2C54A4` | Liens, tracé, focus |
| `--bleu-pale` | `#E8ECF5` | Surfaces, sélection, relief du tracé |
| `--jaune` | `#F5C81E` | Panneau de titre, élément qui attend une action |
| `--ocre` | `#E8AE30` | Randonneur du logo, décor uniquement |
| `--brun` | `#8A5A1C` | Bornes numérotées, petits intertitres |
| `--creme` | `#F4EDDB` | Encadrés d'information |
| `--texte` | `#1C2438` | Texte courant |
| `--texte-2` | `#55607A` | Texte secondaire |
| `--filet` | `#C5CDE0` | Séparateurs |
| `--champ` | `#7C88A3` | Bordure des champs |
| `--erreur` | `#B3261E` | Erreurs, annulations, indisponible |

- Contraste minimal : 4,5:1 pour le texte, 3:1 pour les bordures de champs et les icônes utiles.
- Pas de texte ocre ou jaune sur blanc, ni de texte blanc sur jaune ou ocre.
- Le jaune attire l'œil : le réserver au titre et à ce qui demande une action.

### Statuts

Toujours un libellé avec la couleur, jamais la couleur seule.

| Statut | Fond | Texte | Bordure |
| --- | --- | --- | --- |
| À valider | blanc | `--texte-2` | `--champ`, pointillés |
| Disponible | `--bleu-pale` | `--marine` | aucune |
| Pris en charge | `--creme` | `--brun` | aucune |
| En montée | `--jaune` | `--texte` | aucune |
| Livré | `--marine` | blanc | aucune |
| Indisponible | blanc | `--erreur` | `--erreur` |

## Typographie

| Police | Usage |
| --- | --- |
| Barlow Condensed, 600 et 700 | Panneau, titres, chiffres clés, bornes |
| Barlow, 400, 500 et 600 | Tout le reste de l'interface |

Le roadbook utilise aussi une police à empattements pour ses textes longs. L'app n'en a pas : ses textes sont courts et se lisent sur téléphone.

| Niveau | Taille | Interligne |
| --- | --- | --- |
| Panneau | 28 px, 24 px sur téléphone | 1,1 |
| Titre de section | 22 px | 1,2 |
| Texte | 16 px | 1,5 |
| Texte secondaire | 14 px | 1,45 |

- Aucun texte sous 14 px. Champs à 16 px au moins, sinon iOS zoome.
- Chiffres à largeur fixe (`tabular-nums`) dans les tableaux et les montants.
- Polices servies par l'app, sans appel à Google Fonts.

## Mise en page

- Espacements : 4, 8, 12, 16, 24, 32, 48 px.
- Téléphone d'abord, à partir de 360 px, sans défilement horizontal.
- **Téléphone** : navigation en bas, avec icône et libellé. Actions principales à portée de pouce.
- **Ordinateur**, à partir de 900 px : barre latérale à gauche, contenu limité à 1100 px.
- Séparer par des filets et de l'espace. Pas de carte dans une carte.
- Arrondis : 6 px pour champs et boutons, 10 px pour les fenêtres. Ombre réservée à ce qui flotte.
- Les tableaux deviennent des listes sur téléphone.

## Composants

- **Boutons** : principal marine plein, secondaire à bordure marine, discret sans fond. Un seul principal par zone. Hauteur minimale de 44 px.
- **Champs** : libellé toujours visible au-dessus, erreur en dessous qui dit comment corriger.
- **Fenêtres** : pour une tâche courte (publier, saisir un prix). Sur téléphone, elles montent du bas.
- **Encadré crème** : une information à savoir, comme la règle de remboursement. Deux au plus par écran.
- **Pastille de navigation** : nombre d'éléments qui attendent une action.
- **Icônes** : Lucide, trait simple, accompagnées d'un libellé sauf évidence (fermer).
- **Logo** : sur fond blanc, sans recoloration ni déformation, avec une marge au moins égale à la largeur du « o ».

### La carte des refuges

- Repère rond avec une maison : marine plein s'il y a des produits à monter, blanc bordé de marine sinon.
- Pastille jaune sur le repère : nombre de produits à monter.
- Filtre par massif au-dessus de la carte. Les refuges des autres massifs disparaissent.
- Refuge choisi : anneau `--bleu` ; les autres refuges pâlissent et restent cliquables. Toucher le fond ou Échap annule le choix. Son résumé s'affiche sous la carte, visible sans défiler.
- Commerces du refuge choisi : repère carré crème bordé de `--brun`, avec une boutique et le nom à côté. Affichés seulement après le choix d'un refuge.
- Position du randonneur : point `--bleu` avec le mot « Vous », affiché seulement à sa demande.
- Mention de source du fond toujours visible.
- Sur écran tactile, un doigt fait défiler la page et deux doigts déplacent la carte. Un court message le rappelle quand on glisse un seul doigt sur la carte.

### États à prévoir sur chaque écran

- **Vide** : dire ce qui apparaîtra ici et proposer l'action utile.
- **Erreur** : dire ce qui s'est passé et quoi faire.

## Mouvement

Animer pour expliquer un changement : un produit qui avance d'une borne, une fenêtre qui s'ouvre. Durée de 150 à 250 ms. Rien au chargement des pages. Respecter `prefers-reduced-motion`.

## Écriture

- Français simple, vouvoiement, phrases courtes. Majuscule au premier mot seulement.
- Un bouton dit ce qu'il fait : « Confirmer le retrait », pas « Valider ». Le message qui suit reprend le même verbe : « Retrait confirmé ». Si l'action est définitive, le message propose « Annuler » et reste affiché jusqu'à sa fermeture ou l'action suivante.
- Mots fixes : besoin, produit, passage, engagement, retrait, réception, refuge, commerce, randonneur.
- Pas de texte qui explique l'interface : si un écran en a besoin, revoir l'écran.
- Remercier sans culpabiliser. Un désistement est normal en montagne : ni alerte rouge, ni reproche.
- Pas de promesse écologique vague. Des faits : kilos montés, produits livrés.
- Formats : 12,50 € ; 2,5 kg ; sam. 12 juin ; 2 150 m.

## Accessibilité

- Tout est utilisable au clavier, avec un contour de focus visible en `--bleu`.
- Zones à toucher de 44 px minimum.
- Structure lisible par un lecteur d'écran : titres ordonnés, listes, libellés reliés aux champs.
- L'itinéraire existe aussi en liste : le tracé est décoratif pour un lecteur d'écran.
- Vérifier avec le texte agrandi à 200 %.
