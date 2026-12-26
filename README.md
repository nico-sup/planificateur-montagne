# Altisente

Site statique qui prépare un séjour de marche en montagne, l'été à pied ou l'hiver en raquettes : itinéraires calculés sur les vrais sentiers, fiche technique, meilleures dates, budget, matériel, export GPX et KML (Google Earth).

## Principe
L'app charge une fois tous les sentiers et le relief du secteur, puis compare des milliers d'étapes sur l'appareil. Elle classe les itinéraires selon la part en altitude, le nombre de redescentes en vallée, la part sur de grands itinéraires balisés (GR, Alta Via) et les kilomètres parcourus deux fois.
Les exclusions (câbles, via ferrata, glacier, cotation trop haute, accès privé, pentes d'avalanche en hiver) sont strictes : le tronçon est retiré du calcul, puis la trace est contrôlée une seconde fois par la géométrie.

## Mise en ligne
1. Dépôt GitHub public, puis **Settings > Pages**.
2. **Deploy from a branch**, branche `master`, dossier `/docs`, **Save**.

## Clés
Aucune clé dans ce dépôt, et il ne faut jamais en ajouter. La clé de l'IA se colle dans **Réglages**, dans l'app. Elle reste dans le navigateur et n'est envoyée qu'à Anthropic. Sans clé, tout marche sauf la discussion, la recherche par l'IA et la fiche enrichie.
La clé IGN ne sert qu'à la carte SCAN 25. Le Plan IGN est libre.

## Sources
| Besoin | Service | Licence |
|---|---|---|
| Lieux, sentiers, spots | OpenStreetMap (Nominatim, Overpass) | ODbL |
| Refuges | refuges.info | CC BY-SA 2.0 |
| Relief et pentes | Terrain Tiles (AWS Open Data) | voir le service |
| Altitudes en France | IGN RGE ALTI | Licence ouverte |
| Météo passée et prévision | Open-Meteo | CC BY 4.0, usage non commercial |
| Photos | Wikimedia Commons | affichée sur chaque photo |
| Cartes | IGN Géoplateforme, OpenTopoMap, swisstopo | voir chaque service |
| Secours si le réseau de sentiers ne se charge pas | BRouter | MIT |
| Carte interactive | Leaflet | BSD-2 |

Ce sont des serveurs publics partagés : usage personnel et modéré.

## Ce que l'app garde
Les 40 dernières recherches, les favoris et les activités importées restent dans le navigateur (IndexedDB). Rien n'est envoyé. Safari peut effacer ces données après 7 jours sans visite, sauf si l'app est ajoutée à l'écran d'accueil.

## Ce que les mesures veulent dire
- **Fiabilité du chemin** : qualité de la description dans OpenStreetMap (cotation, visibilité, revêtement), pas l'état du sentier.
- **Pentes** : maille d'environ 25 m. Une petite barre rocheuse peut manquer.
- **Hiver** : un chemin qui traverse une pente de 30° ou plus est retiré du calcul. Un chemin proche d'une pente raide est pénalisé et signalé, pas interdit. L'app ne connaît ni la neige ni le risque du jour.
- **Affluence** : estimée avec les vacances, les week-ends et les jours fériés. Ce n'est pas un comptage.
- **Météo** : fréquence de jours favorables sur dix ans. La prévision n'apparaît qu'à moins de deux semaines du départ.

## Partout dans le monde, de 1 à 21 jours
Le rayon s'adapte à la durée. La qualité dépend de ce qui est cartographié sur place. Là où les refuges manquent, les lodges et auberges sont utilisés. Sans route à proximité, le départ se fait d'un village, avec un avertissement.

## Strava
Un site sans serveur ne peut pas écrire sur Strava. Le GPX s'importe dans **Mes itinéraires** depuis un ordinateur. Une activité réalisée se compare au prévu en important son GPX dans l'app.

## Développer
`npm install`, `npm test`, `npm run build` (génère `docs/`). Le nom de l'app est dans `src/nom.js`.
Tests navigateur, avec Playwright et sans réseau : `node tests/navigateur.mjs tel captures/`, puis `tablette`, `bureau`, `ia` et `horsligne`.

## Limite
Une trace calculée n'est pas une trace vérifiée. Fermetures, neige, câbles absents de la carte et places en refuge restent à contrôler auprès des refuges et des offices locaux.
