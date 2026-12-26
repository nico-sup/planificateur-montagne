# Planificateur montagne

Site statique qui prépare un séjour de marche : critères, itinéraires calculés sur les vrais sentiers, fiche technique, budget, matériel, export KML (Google Earth) et GPX.

## Principe
L'app classe les itinéraires selon trois mesures faites sur la trace : la part en altitude, le nombre de redescentes en vallée avant la fin, et la part sur de grands itinéraires balisés (GR, Alta Via). Le seuil de « vallée » dépend du massif.

## Mise en ligne
1. Dépôt GitHub public, puis **Settings > Pages**.
2. **Deploy from a branch**, branche `master`, dossier `/docs`, **Save**.

## Clés
Aucune clé dans ce dépôt, et il ne faut jamais en ajouter. La clé de l'IA se colle dans **Réglages**, dans l'app. Elle reste dans le navigateur et n'est envoyée qu'à Anthropic. Sans clé, l'app marche avec une fiche de base.
La clé IGN ne sert qu'à la carte SCAN 25. Le Plan IGN est libre.

## Sources
| Besoin | Service | Licence |
|---|---|---|
| Lieux, sentiers | OpenStreetMap (Nominatim, Overpass) | ODbL |
| Refuges | refuges.info | CC BY-SA 2.0 |
| Calcul d'itinéraire | BRouter | MIT |
| Altitudes en France | IGN RGE ALTI | Licence ouverte |
| Cartes | IGN Géoplateforme, OpenTopoMap, swisstopo | voir chaque service |
| Carte interactive | Leaflet | BSD-2 |

Ce sont des serveurs publics partagés : usage personnel et modéré. Pour beaucoup d'utilisateurs, héberge ton propre BRouter.

## Fiabilité
- Départs : seulement près d'une route ouverte dans OpenStreetMap.
- Refuges : recoupés entre OpenStreetMap et refuges.info, sinon marqués « à confirmer ».
- Câbles et via ferrata : deux réglages séparés. Les passages câblés recensés sont contournés quand un autre chemin existe, sinon signalés.

## Développer
`npm install`, `npm test`, `npm run build` (génère `docs/`).
Test navigateur, avec Playwright : `node tests/navigateur.cjs trace.gpx dossier_captures`.

## Limite
Une trace calculée n'est pas une trace vérifiée. Fermetures, neige, câbles absents de la carte et places en refuge restent à contrôler.
