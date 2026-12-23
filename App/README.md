# CordiA, démo

Démo cliquable, sans serveur. Comptes, refuges, commerces et données sont fictifs. Recharger la page remet la démo à zéro.

## Lancer

```bash
npm install
npm run dev
```

Ouvrir l'adresse affichée, puis choisir un rôle. Pour suivre un panier de bout en bout, commencer par la gardienne : après chaque étape, « Continuer avec … » passe au rôle suivant.

La démo commence toujours le mercredi 7 juillet 2027.

## Vérifier

| Commande | Effet |
| --- | --- |
| `npm test` | Teste les règles métier |
| `npm run build` | Vérifie les types et construit `dist/` |
| `npm run parcours` | Suit un besoin à travers les trois rôles, à 360, 390 et 1366 px, puis vérifie la carte au doigt, les dates vides sous Safari et le texte à 200 %. Enregistre les captures dans `captures/`. Google Chrome doit être installé, et WebKit avec `npx playwright install webkit`. |

À chaque envoi sur `main`, GitHub lance le parcours et les tests, puis publie la démo seulement si tout passe. En cas d'échec du parcours, les captures sont jointes à l'exécution.

## Se repérer

- `src/regles.ts` : règles métier, sans interface
- `src/donnees.ts` : données fictives
- `src/gardien.tsx`, `src/commercant.tsx`, `src/randonneur.tsx` : écrans de chaque rôle
- `src/carte.tsx` : carte des refuges (Leaflet). Les fonds IGN et OpenStreetMap demandent une connexion.
- `src/index.css` : couleurs et styles, d'après `../DESIGN.md`
