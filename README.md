# Upfar

Site statique qui prépare un séjour de marche en montagne, l'été à pied ou l'hiver en raquettes : itinéraires calculés sur les vrais sentiers, fiche technique, meilleures dates, trajets, budget, matériel par activité, plans B, carte en relief, export GPX, KML (Google Earth) et dossier PDF.

L'accueil demande l'essentiel : où, combien de jours, combien de personnes, quel niveau. Tout tient sur une seule page, sans onglets : le lieu, la saison et la durée, puis une ligne par réglage du trajet. Chaque ligne affiche ce qui est choisi, s'ouvre au toucher et referme les autres ; une ligne changée ressort en couleur. « Réinitialiser » et le bouton de recherche restent toujours visibles. Dans un séjour, les huit rubriques (Aperçu, Étapes, Trajets…) se voient d'un coup, et un titre collé en haut dit où l'on est. Une barre mène aux pages Créer, Séjours, Démarrer, Groupes et Profil ; les groupes ont leur propre couleur (`--g`) dans chaque ambiance. « Comment ça marche » explique les couleurs, les boutons de la carte et les mots de la montagne.

Au premier lancement, on choisit sa langue, on crée son compte, on répond aux questions du profil, puis un tuto de neuf écrans explique l'app (`src/tuto.js`). On peut le passer, et le revoir dans **Réglages > Revoir le tuto**.

Après un séjour affiché, revenir à l'accueil remet tout par défaut, « Propose-moi » compris. « Reprendre ma dernière recherche » rend les anciens réglages. Une recherche pas encore lancée n'est jamais vidée.

## Principe
L'app charge une fois tous les sentiers et le relief du secteur, puis compare des milliers d'étapes sur l'appareil. Elle classe les itinéraires selon la part en altitude, le nombre de redescentes en vallée, la part sur de grands itinéraires balisés (GR, Alta Via) et les kilomètres parcourus deux fois.
Les exclusions (câbles, via ferrata, glacier, cotation trop haute, accès privé, pentes d'avalanche en hiver) sont strictes : le tronçon est retiré du calcul, puis la trace est contrôlée une seconde fois par la géométrie.

## Ligne haute ou chemin de vallée
Rester en hauteur est la priorité. Quand une étape descend en vallée, traverse des villages ou suit la route, l'app cherche une ligne plus haute entre les deux mêmes points.
La difficulté ne se négocie pas : rien au-dessus de la cotation choisie, aucun passage équipé, délicat ou sur glacier en plus. L'effort, un peu : la ligne haute est prise si elle garde de la marge, ou si elle ajoute 15 % au plus à la journée sans dépasser le maximum de plus de 5 %. Entre deux refuges choisis, quand le chemin du bas dépasse déjà le maximum, ces 15 % suffisent, et l'étape dit de combien elle dépasse. L'hiver, la marge reste obligatoire. Sinon l'app garde le chemin du bas et dit pourquoi.
La hauteur compte de façon progressive : un village 100 m au-dessus du fond de vallée ne vaut pas une crête. Entre deux mêmes refuges, une ligne haute qui tient passe toujours devant la ligne de vallée. Si tes critères exacts ne donnent que des séjours près des vallées, ceux qui montent bien plus haut en changeant un critère sont montrés en premier.
Un passage sans trace au sol (`trail_visibility=no`) n'est accepté que s'il est coté T3 au plus, dans le niveau choisi, sur 500 m au plus et hors hiver. Il est toujours signalé, et le chemin du bas reste en plan B.

## Distance par jour et arrivée
La distance est une fourchette de 0 à 100 km : les jours peuvent être inégaux. Elle ne fait jamais dépasser 12 h de marche l'été et 10 h l'hiver. Une arrivée différente du départ donne une traversée qui finit dans ce lieu.

## L'app choisit pour toi
Une activité, un pays, un nombre de jours, une période, boucle ou traversée, et si on veut une distance totale : l'app propose jusqu'à trois massifs, puis trace le séjour dans celui qu'on choisit (`src/surprise.js`, écrans dans `src/surprise-vue.js`).
- **Trois massifs** : le mieux noté, puis deux qui valent presque autant et offrent autre chose. Une étiquette (« Le plus technique », « Le plus tranquille »…) n'est posée que si l'écart mesuré avec les autres est net, et jamais sur la difficulté quand la carte la connaît mal.
- **Activité** : rando, trail, via ferrata, alpinisme, et l'hiver raquettes ou ski de rando. Elle change les massifs, les distances et les chemins acceptés. En via ferrata, seules comptent celles que la carte cote facile (2 au plus) et qui sont reliées aux sentiers. Le niveau « Difficile », à choisir exprès, ouvre celles cotées 3 ou 4 et celles que la carte ne cote pas ; la cotation ou « difficulté inconnue » est écrite partout, avec le conseil de voir un guide ou le refuge. Au-delà de 4, l'app ne propose rien. Rando, trail et alpinisme ont aussi un niveau « Technique » : T4 ou T5 en rando, T3 et T4 ou T5 en trail, T5 en alpinisme, jamais plus. Choisir T4 ou T5 dans « Difficulté maximale » l'allume : l'app cherche alors ce terrain au lieu de seulement l'accepter, préfère les séjours qui en donnent le plus de jours, et écrit la distance en T4 et en T5, avec la même alerte et la part de chemin que la carte ne cote pas. En alpinisme, il faut au moins 1,5 km de sentier alpin (T4, T5) ou de passage sur glacier : ce n'est pas un topo de course. Un séjour qui ne tient pas l'activité n'est pas montré sous ce nom.
- **Massif** : `src/massifs.js` contient des notes mesurées avec le vrai calcul de l'app, pas des avis. 70 % pour les parcours obtenus sur place à cette durée, 30 % pour le moment (jours au sec, affluence, névés).
- **Date** : l'été, seulement quand les refuges sont en général gardés, du 20 juin au 15 septembre. Un mois choisi hors de là est respecté, avec un avertissement.
- **Séjour** : `src/coup-de-coeur.js`. 40 % beauté, 22 % part en hauteur, 20 % calme, 18 % refuges, moins les alertes graves.
- Un massif qui ne donne rien ramène au choix, sans lui.
- **Ajouter un massif** : une ligne dans `scripts/massifs-candidats.mjs`, puis `node scripts/mesurer-massifs.mjs <dossier>` et `node scripts/ecrire-massifs.mjs <dossier>`. Quand le calcul change, `node scripts/noter-massifs.mjs <dossier>` refait les notes sans rien demander aux serveurs.

## Pas de retour sur ses pas
Un aller-retour, une boucle en « raquette » ou un sentier repris un autre jour comptent comme des redites (`src/redites.js`). L'app cherche d'abord un vrai détour, écarte les séjours qui se répètent trop, et n'en garde que si rien d'autre n'existe.

Repasser par le même endroit un autre jour compte aussi, même sans refaire le chemin : c'est un croisement. À un col, il suffit de passer à 120 m. Revenir à un carrefour déjà traversé coûte 3 km d'effort dans la recherche, un croisement retire 12 points au séjour et 20 à un col, et les séjours qui se croisent sortent dès qu'il y a assez d'autres choix. Le départ d'une boucle et la sortie d'un refuge ne comptent pas. Quand un croisement reste, la fiche le dit, avec le col et les jours.

## Distance souhaitée
« Pour tout le séjour » donne la distance totale : la fourchette par jour en découle, et les séjours les plus proches passent devant. À plus de 15 %, l'app le dit.

## Sorties d'un jour autour d'un lieu
Un lieu écrit dans « Où veux-tu partir ? », ou touché dans la recherche de la carte, propose ses **sorties d'un jour** : jusqu'à huit parcours, avec départ, distance, dénivelé et temps en course ou en marche.
- **Circuit balisé** : une relation de randonnée ou de course d'OpenStreetMap, suivie sur le réseau de l'app depuis le parking le plus proche. Un circuit ouvert, incomplet ou dont la trace s'écarte est écarté.
- **Tracé par l'app** : la boucle la plus nette qui passe par le lieu, depuis les parkings proches, seule puis avec un sommet ou un col voisin.
- L'ordre favorise les vraies boucles, les sentiers, le balisage et les départs de parking. L'app ne connaît pas la fréquentation : elle ne dit jamais « populaire ».
- Si le serveur de cartes est occupé, les boucles sont calculées sans les circuits balisés, et c'est écrit.

Code : `src/circuits.js` (question et lecture), `src/classiques.js` (calcul), `src/classiques-vue.js` (écran).

## L'écran « Créer »

« Je sais où », « Propose-moi » et « Entraînement » partagent un seul haut de page (`#tete-creer`) : il ne bouge pas, seul le contenu dessous glisse. Revenir sur « Créer » depuis un autre onglet rouvre la recherche, les résultats ou le séjour, au même endroit de la page. Un second appui repart du début. Cet endroit est oublié si l'app est fermée. Style : `src/creer.css`, essai : `node tests/navigateur.mjs creer`.

## Entraînement

Sur l'accueil, « Séjour » ou « Entraînement ». L'entraînement rassemble les sorties d'un jour, en courant ou à pied, à part des séjours : celles que l'app trouve autour d'un lieu (ci-dessus), et celles qu'on trace soi-même. Dans la page « Séjours », elles ont leur onglet « Sorties ». Une sortie est un séjour d'un jour (`s.classique`) : fiche, « Démarrer », GPX, groupe et collection marchent sans rien de plus.

### Tracer point par point

`src/traceur.js` (calculs) et `src/traceur-vue.js` (écran). Toucher la carte pose un point, l'app relie les points **dans leur ordre, sans jamais le changer**. Revenir par le même chemin est permis : la règle « pas de retour sur ses pas » ne vaut que pour les séjours proposés.

- Toucher la trace pose le point dessus, toucher le départ y revient, « Aller-retour » ajoute tout le retour. Un repère se déplace au doigt ; l'aller et le retour bougent ensemble. La liste permet de monter, descendre, retirer. « Annuler » revient d'un pas.
- « Plutôt route » (par défaut) ou « Plutôt chemins » : le même profil BRouter, avec `Offroad_factor` à -2 ou 1. En course, le temps compte 9,5 km/h sur route et 7 sur chemins, plus la montée.
- Peu de réseau : un morceau de trace n'est demandé qu'une fois, dans un sens ou dans l'autre, et un point déplacé ne recalcule que ses deux voisins. Si le point suivant est sur la trace déjà faite, le morceau en est repris sans rien demander. L'aller-retour de l'Alpe d'Huez au col de Sarenne, avec cinq points, demande deux morceaux.
- BRouter ne répond pas : en France, l'itinéraire piéton de l'IGN prend le relais (sol et difficulté « non renseignés »). Sinon le morceau reste en pointillés, avec « Réessayer ».
- Une sortie déjà marchée ou partagée n'est pas remplacée quand on la modifie : une autre est créée.
- Pendant la marche, `projeterSuite` (`src/terrain.js`) lit la position sur le bon passage quand la trace repasse au même endroit.

## Description libre
« Plateau d'Emparis, Goléon, 3000 m » est compris sans IA. Chaque lieu est situé par l'IGN, Nominatim et la carte des sentiers, puis relié aux tronçons qui y passent : col, lac ou refuge du même nom. Ces lieux deviennent des points de passage, jamais des allers-retours. « Éviter… » et « rester sous… » ferment vraiment les chemins. Si tout ne tient pas, l'app propose des variantes et dit quel critère elle a changé.

## Le sac
La liste (`src/sac.js`, écran dans `src/sac-vue.js`) dépend de l'activité, du point haut, du mois, du pays, des nuits et de ce que le tracé traverse (`contexteSac` dans `src/fiche.js`). Une nuit en cabane non gardée ajoute un couchage et un réchaud.
- **Poids** : chaque activité a une cible, eau et nourriture comprises (rando course en refuge : 5 kg, rando : 8 kg). L'app part du niveau de matériel de l'activité, puis allège d'abord ce qui fait gagner le plus, jusqu'à tenir la cible. Les objets marqués `fixe` (veste, habits chauds, lampe, pharmacie, matériel technique) ne sont jamais allégés dans ce but. Les poids et les cibles sont des estimations.
- **En groupe** : tente, réchaud, pharmacie, corde ou carte se répartissent. Chacun note ce qu'il porte dans sa propre fiche de membre, chiffrée ; les règles du serveur ne changent pas. « Dire ce que j’ai » note le matériel que chacun peut apporter, et « Ajouter un objet » complète la liste (nom, poids, quantité ; quatre par personne). L'app propose alors qui porte quoi : du plus lourd au plus léger, chaque objet va à la personne la moins chargée, ou à celle qui l'a chez elle à 300 g près. Un objet que personne n'a reste « à trouver ». Chaque téléphone refait ce calcul et trouve la même chose, et chacun n'accepte que sa part. Pelle, sonde et DVA ne se partagent jamais. Les cases cochées restent sur le téléphone de chacun.

### Mon matériel

« Profil », volet « Matériel » (`src/materiel.js`, écran dans `src/materiel-vue.js`) : la personne note une fois ce qu'elle a, avec un nom, un poids et les activités où elle s'en sert si elle veut. Des chaussures de trail ne comptent pas pour une rando.

- **Dans le sac d'un séjour** : « Ce que tu as déjà » compare la liste au profil et montre ce qui reste à trouver. Un vrai poids remplace l'estimation, sauf pour le matériel commun. Avoir un objet ne le coche pas : la case veut dire « dans le sac ».
- **Dans un groupe** : tant que la personne n'a pas répondu à « Ce que j'ai », son profil répond pour elle, pour le matériel commun de ce séjour seulement. Sa réponse à la main l'emporte. `firestore.rules` ne change pas.
- **Données** : `pm-materiel`, sur le téléphone, rangé par compte et repris par « Mes données ». Le type d'un objet est la clé de `src/sac.js`. Rien n'est gardé sur le serveur : un nouveau téléphone repart d'une liste vide.

## Dormir sous tente

Le choix « Tente » (`src/tente.js`) utilise les campings de la carte qui acceptent les tentes, et les abords des refuges et des cabanes. Pour ces derniers, une demande à OpenStreetMap donne le pays, la région et le parc, et une table donne la règle : possible sous conditions, à vérifier, ou interdit. L'app ne choisit jamais un endroit interdit. Une règle inconnue, ou une demande sans réponse, reste « à vérifier ». Les règles ont été relues le 28 décembre 2026 et sont à revoir chaque printemps. Un séjour enregistré avec un camping reste lisible : le mode s'appelle toujours `tente`, et le lieu `camping`.

- **Anciennes versions dans le même groupe** : elles voient les prises du matériel prévu par l'app, pas les objets ajoutés ni ce que chacun a, et n'effacent rien. Une fiche tient dans 400 octets : `changerFiche` refuse avec une phrase claire ce qui ne rentre pas.
- Code : `src/sac-groupe.js` (calcul), `src/sac-groupe-vue.js` (feuilles). Essais : `tests/sac-groupe.test.mjs`, et `materiel` avec le serveur local (`ANCIEN=<dossier>` pour y mêler une ancienne version).
- **Sans réseau** : la dernière répartition connue reste lisible, avec son âge.

## Refuges nuit par nuit

Choisis le départ, l'arrivée et le refuge de chaque nuit (liste, carte ou description : « nuit 1 au refuge du Goléon »). L'app relie le tout par plusieurs lignes, et « Prendre une autre ligne ce jour-là » change une seule journée.

## Deux chemins, un seul refuge

En haut des « Étapes », « Préparer les deux chemins » cherche pour chaque jour une version tranquille et une sportive, du même départ à la même arrivée. L'une des deux est toujours la trace du séjour. L'autre passe les mêmes contrôles : difficulté choisie, distance par jour, aucune alerte grave, et le moins possible de retour sur un autre jour. « Tranquille » n'est jamais plus court mais plus dur, et la sportive ne dépasse pas une fois et demie la durée de la tranquille. Sans ligne assez différente, l'app dit que le groupe marche ensemble ce jour-là.

Chacun choisit pour tout le séjour, jour par jour, ou sur la page « Démarrer ». La carte, le GPX, le mode hors ligne et l'activité suivent ce choix, et l'échange marche sans réseau. Dans un groupe, le choix de chacun s'affiche avec sa durée à son allure ; il voyage dans sa fiche chiffrée. Prépare les deux chemins avant de créer le groupe : ils partent avec le séjour.

Code : `src/duo.js` (calcul et échange), `src/duo-garde.js` (lecture de `t.duo`), `src/duo-vue.js` (écran). `t.etapes` garde une seule trace par jour. Une journée préparée s'efface d'elle-même si sa trace ou son refuge change. Essais : `chemins`, et `chemins-groupe` avec le serveur local.

## Refuges notés
L'onglet « Refuges notés » classe les refuges du secteur. Trois notes sur 10, avec leurs raisons :
- **Qualité** : le confort, d'après OpenStreetMap et refuges.info, cases cochées et texte des fiches (gardien, repas, eau, toilettes, douche, chambres, taille, état du bâtiment). « Pas de douche » compte comme une absence, et ce qui concerne le local d'hiver est ignoré. Une cabane suit un barème plus bas qu'un refuge tenu.
  - Fiche pauvre : la note est marquée « estimée » ou « en partie estimée », avec ce qui est probable et ce qu'il faut demander.
  - Rien ne dit que le lieu reçoit du monde (ni gardien, ni téléphone, ni site) : « inconnue », et il passe en dernier.
- **Beauté du lieu** : altitude, lacs, glaciers, parois, vue dégagée d'après le relief, route proche.
- **Tranquillité** : temps de marche depuis la route, grands itinéraires, nombre de places. C'est une déduction, pas un comptage.
La note d'ensemble ne dépasse jamais la qualité de plus de 3,5 points : un abri sommaire dans un beau coin ne passe pas devant un bon refuge.
« Dormir ici » ajoute le refuge à la description et relance la recherche. Quand il y a moins de 5 séjours, le secteur s'élargit seul à 20 km.

## Où l'app accepte de dormir
Règle unique dans `src/toit.js`, pour les nuits, les plans B et les abris proches.
- Écartés : ruine, bâtiment fermé, détruit, privé ou sans mur, abri plus petit que le groupe, refuge fermé aux dates du séjour quand OpenStreetMap les donne.
- Une cabane signalée fermée ou réservée au berger n'est jamais choisie pour dormir. Elle reste un repli, avec la mention « peut être fermé ».
- Les fermetures écrites sur refuges.info sont citées telles quelles, avec l'année de la fiche. « Aucun accueil », « plus gardé jusqu'à nouvel ordre » ou « n'existe plus » : le refuge n'est plus proposé.
- Un plan B ou une solution d'orage n'envoie jamais vers un refuge fermé ce jour-là. Un parking ou une gare n'est jamais annoncé comme un abri : c'est la « route la plus proche ».
- La plupart des refuges ne publient pas leurs dates dans ces bases : il faut les appeler.

## Univers
Quatre ambiances originales (Classique, Sorciers, Quête, Armure), chacune en clair, en sombre ou selon le téléphone. Elles changent couleurs, titres, dessins, pictogrammes, repères, fond de carte et ciel de la 3D. Elles ne changent jamais les alertes, les légendes, les couleurs de pente ni les données. `node tests/navigateur.mjs univers` mesure le contraste de chaque texte dans les huit versions.
Tout est dans `src/univers.js` (mots, pictogrammes, 3D), `src/univers.css` (couleurs, formes) et `src/decors.js` (dessins). Polices de titre : Almendra, Fondamento et Chakra Petch, sous licence OFL.

## Points de passage
En créant l'itinéraire, la barre de recherche de la carte propose des lieux pendant la frappe, même avec une faute (« aigulle rouge »), puis centre la carte sur le lieu choisi, à prendre comme départ, passage ou arrivée. Sur un séjour déjà tracé, une recherche sur la carte, ou un appui sur un spot, ajoute un point de passage. Chaque proposition passe par tous les points demandés, ou dit pourquoi elle n'y arrive pas.

## Refuge complet

Sous chaque nuit, « Refuge complet ? Dormir ailleurs » cherche où dormir à la place et refait les étapes autour. L'app ne connaît pas les places libres : c'est la personne qui signale, et chaque choix rappelle d'appeler avant. Une seule nuit change si possible, trois d'affilée au plus, jamais une nuit d'avant. Les autres étapes gardent leur trace et leurs mesures. Mêmes interdits que la recherche ; faute de refuge, des cabanes et des gîtes sont proposés, et c'est dit.

« Complet aussi » écarte un choix et relance. `t.complets` retient les refuges signalés, pour ce soir-là et cette date seulement. Les deux chemins des jours changés s'effacent et se complètent d'un appui. La carte gardée sans réseau est à refaire, et un groupe déjà créé garde l'ancien séjour : l'app le dit.

Code : `src/complet.js` (calcul), `src/complet-vue.js` (écran). Essais : `tests/complet.test.mjs`, et `complet` dans le navigateur.

## Passages, difficulté et chemins bis
Chaque journée est découpée en montées, descentes et traversées, avec une couleur et un symbole : facile, moyen, difficile, très difficile. La cotation vient d'OpenStreetMap ; sans cotation, elle est estimée d'après la pente et marquée comme telle.
Pour chaque passage, l'app cherche un autre chemin au cas où il serait fermé : soit connu avant de partir, soit découvert devant la barrière, demi-tour compris. Elle ne sait pas si un sentier vient de fermer : il faut appeler le refuge.

Une portion rouge ou incertaine se touche sur la carte : l'app propose un contournement local, avec l'endroit où faire demi-tour, le refuge ou le sentier par lequel repasser, et ce que ça coûte en kilomètres, en montée et en temps.

## Carte
« Trace » masque le parcours pour lire le vrai sentier sur la topo. Les boutons J1, J2, J3 isolent une journée, à plat comme en relief.

## Voiture et transports
Pour une traversée, on choisit : voiture au départ, voiture à l'arrivée, deux voitures ou sans voiture. L'app cherche alors le trajet à faire en bus, train, navette ou taxi, dans le bon sens et au bon moment.
Les horaires viennent de [Transitous](https://transitous.org/sources/), service associatif : usage non commercial, peu de requêtes, projet au code ouvert. Ce dernier point demande une licence libre dans ce dépôt, qui n'est pas encore choisie. Les lignes proches viennent d'OpenStreetMap. Sans horaire connu, l'app le dit et donne un lien : elle n'invente pas de bus. Les horaires sont publiés quelques mois à l'avance : au-delà, l'app dit jusqu'à quelle date ils vont et les redemande le lendemain.

## Météo des 7 jours
Prévision heure par heure au point haut de chaque étape (Open-Meteo), croisée avec l'horaire de marche.
- **Orage** : annoncé, ou probable quand l'air est instable et que des averses sont prévues. L'app vise à quitter les hauteurs une heure avant.
- **Solutions** : partir plus tôt ou plus tard, passer par le bas, s'arrêter plus tôt, redescendre, rester une nuit de plus. « Décaler la suite » change aussi les dates de réservation et le PDF.
- Une donnée absente ne donne jamais « favorable ». Une prévision de plus de 12 heures est signalée.

## Risques, étape par étape
Un encart « Risques » dans chaque étape (`src/risques.js`, écran dans `src/risques-vue.js`), en France et en Suisse.
- **Avalanche** : le bulletin qui couvre le jour de l'étape, le plus haut niveau des massifs traversés. Il sort la veille en fin d'après-midi : avant, l'encart dit « inconnu » et donne le niveau du moment à part. Les bulletins de Météo-France sont lus sur avalanche.report, relais public sans clé, sans engagement de durée ; ceux de la Suisse viennent du SLF.
- **Pentes raides** : mètres de sentier dans 30° et plus, et mètres dominés par 33° et plus, sur le relief de l'app. « Pentes officielles » pose la carte de l'IGN ou de swisstopo.
- **Sentiers fermés** : Suisse seulement, à moins de 25 m de la trace sur 60 m au moins. Le calcul du trajet ne les évite pas encore. La France n'a pas de source nationale.
- **Éboulements et glissements** : événements passés recensés à moins de 200 m, en France. Ce n'est pas une prévision.
- Une donnée absente ou en panne est « inconnue », jamais « sans danger ». L'heure de lecture est toujours affichée, et la dernière lecture reste avec le séjour sans réseau.
- `node scripts/massifs-avalanche.mjs` refait les contours des massifs français si Météo-France les change.

## Topos Camptocamp
Sur une étape qui suit une via ferrata connue, ou passe à moins de 1,5 km d'une course connue, l'app montre un topo adapté de [Camptocamp.org](https://www.camptocamp.org/). Fiches dans `src/topos-camptocamp.js`, résumés dans `src/topos-textes.js`, calcul dans `src/topos.js`, écran dans `src/topos-vue.js`.
- **Licence** : ces textes sont sous [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/deed.fr), et `src/topos-textes.js` aussi. Chaque topo affiche le titre, les auteurs, le lien, la licence et la mention « résumé et réécrit », avec un lien « Corriger sur Camptocamp ».
- **Jamais repris** : sorties, photos, commentaires (CC BY-NC-ND ou droit d'auteur).
- **Cotations** : si Camptocamp et OpenStreetMap se contredisent, l'app le dit et retient la plus haute. Une course d'alpinisme n'est jamais annoncée « sur ton chemin ».
- **Apps iPhone et Android** : seulement « Voir le topo sur Camptocamp ». Les textes sont retirés à chaque `cap sync` ou `cap copy` (`scripts/retirer-topos.mjs`), car CC BY-SA 3.0 refuse les protections que les magasins d'apps peuvent ajouter. Après l'accord de l'association, passer `TOPOS_DANS_APP` à `true` dans `src/topos-reglage.js`.
- **Aucun appel à leur serveur** : quelques fiches lues à la main. Charger les topos en direct, ou en reprendre beaucoup, demande d'abord l'accord de l'association ([conditions](https://www.camptocamp.org/articles/1975413), [CGU](https://www.camptocamp.org/articles/106731)).
- **Avant de faire payer l'app** : adhésion annuelle de la structure si l'app utilise leur API, et réponse de l'association sur la diffusion par l'App Store.
- **Ajouter un topo** : lire la fiche et sa page « Versions », écrire un résumé avec ses propres mots, noter tous les auteurs et les dates. Une fiche vide ou douteuse n'est pas reprise.

## Sur le sentier
- **Ma position** : place sur la trace, ce qui reste, prochain passage, abris les plus proches, alerte si l'on s'écarte. Sur le site, le suivi s'arrête quand l'écran s'éteint ; dans l'application, il continue.
- **Démarrer** : le bouton rond au milieu de la barre, présent sur toutes les pages. Il ouvre une page (`src/depart-vue.js`) avec le séjour du moment, le jour à marcher et un seul bouton. L'ordre des séjours et le jour proposé se calculent dans `src/depart.js` : séjour en cours, puis date du jour, puis séjour déjà commencé. Pendant une activité, le même bouton y ramène.
- **Activité du jour** : lancée depuis « Démarrer » (`src/activite.js`, écran dans `src/activite-vue.js`). Temps, kilomètres, montée, temps en marche, et le point sur la carte et sur le profil. Pause, reprise, puis un bilan par jour dans « Stats », avec un GPX à envoyer à Strava.
  - **Mes activités** : premier volet de l'onglet « Profil », à côté du matériel et des cartes (« Séjours » ne garde que ce qui est préparé), avec un raccourci sur l'accueil (`src/journal.js`, écrans dans `src/journal-vue.js`). Chaque activité terminée y reste avec sa trace. Elle vit dans son séjour (`s.activites`), avec un double dans une base à part (`activites`) : supprimer ou réécrire le séjour ne la perd pas. Le fichier « Mes données » contient les deux.
  - Écran verrouillé ou autre app : l'application continue, le site non. Au retour, si la personne est encore sur la même étape à une allure de marche, le trou est rempli avec la trace et compté « estimé ». Il reste vide dans le GPX.
  - App fermée par le téléphone : l'activité est gardée sur l'appareil et reprend à l'ouverture. Oubliée, elle s'arrête au dernier mouvement.
  - Au-delà de 25 km/h (90 à ski), c'est un véhicule : rien n'est compté.
  - Ses points passent par le même carnet que « Me guider » (`noterPas`) : la collection ne compte jamais deux fois un kilomètre, et un GPX importé pour ce jour le remplace. Un chemin fait hors de la trace compte dans le bilan du jour, pas dans la collection.
  - Le parcours marché ne part jamais avec un séjour partagé.
- **Garder hors ligne** : un seul bouton en haut du séjour. L'app, la trace, les plans B et détours calculés, le relief, le Plan IGN en France (couloir autour du parcours, 700 images au plus), la météo, les trajets et les numéros. Chaque morceau est vérifié, « Prêt sans réseau » ne s'affiche que si l'app et la carte sont complètes.
- **Séjour en cours** : lancé par le bouton, ou tout seul le jour du départ si le séjour est gardé hors ligne. Il dure jusqu'au lendemain de l'arrivée prévue, ou jusqu'à « Terminer ». Pendant ce temps l'app s'ouvre sur l'étape du jour depuis l'appareil, sans attendre le réseau, reprend le guidage si le téléphone l'a fermée, ne se met pas à jour, et demande confirmation avant une déconnexion ou un effacement (`src/sejour.js`, `src/sw.js`).
- **Prévenir quelqu'un** : message avec dates, refuges, heure d'arrivée et consigne sans nouvelles.

## Peu de réseau
`src/reserve.js`. L'app garde ce que la personne a déjà regardé, et ne télécharge rien d'avance en dehors de « Garder hors ligne ».
- **Cartes** : un morceau vu reste 30 jours sur l'appareil (1 200 au plus) et sert encore au-delà si le réseau manque. Un morceau sorti de l'écran n'est plus téléchargé. OpenTopoMap refuse les téléchargements en masse : seuls les morceaux regardés sont gardés.
- **Photos** : 330 points de large, chargées à l'approche de l'écran, gardées 180 jours (300 au plus). Celles du chemin sont cherchées en arrivant au profil ou aux étapes. Légendes gardées 30 jours.
- **Réseau faible** : reconnu quand les derniers fichiers arrivent tous à moins de 15 Ko/s, ou quand deux serveurs différents échouent. Les photos attendent alors un appui, et le relief de secours n'utilise que ce qui est sur l'appareil.
- **Coupures** : les demandes de lieux et de refuges sont refaites deux fois. Sans réseau, la recherche attend 15 secondes puis le dit. « Garder hors ligne » repasse une fois sur les morceaux ratés.
- **Météo et risques** : jamais dans cette réserve. Ils gardent leur heure de lecture avec le séjour, et se relisent au retour du réseau s'ils ont plus d'une heure.
- **Mise à jour du site** : les fichiers inchangés sont repris sur l'appareil, d'après leur empreinte (`SIGNES` dans `src/sw.js`).
- **Ce qui pèse encore** : le relief, environ 137 Ko par carreau, soit 6 à 7 Mo la première fois qu'on cherche dans un secteur. Il est ensuite gardé.

## Liens Google Maps
`src/lieu-maps.js`, sans clé ni compte.
- **Refuges, cols, lacs, sommets** : « Fiche Maps » cherche le nom et la commune (Nominatim, sinon Photon). Le nom seul mène à des homonymes, jusqu'à 270 km plus loin. Sans commune, un col garde son point exact. « Point exact » reste toujours à côté : Google ne connaît pas tous les cols, et se trompe parfois.
- **Portions « ! »** : point dans Maps, vue Google 360° la plus proche, et photos libres de Wikimedia Commons prises à moins de 1,6 km. Savoir d'avance s'il existe une vue Google demande une clé avec facturation : sans elle, l'écran reste vide quand il n'y en a pas. Dans Safari sur iPhone, certaines vues prises par des randonneurs ne s'ouvrent pas ; l'app Google Maps n'a pas été essayée.

## Images pour choisir un séjour
Chaque massif proposé, chaque séjour, chaque refuge noté et l'aperçu de la fiche montrent leurs beaux endroits en photo : refuges des nuits, lacs, cascades, sommets, cols. Calculs dans `src/apercu.js`, écran dans `src/apercu-vue.js`.
- **Séjours et refuges** : une seule demande à Wikidata pour tout le secteur donne les lieux et leur image, une seconde à Wikimedia Commons donne auteurs et licences. Un lieu n'est illustré que si son nom ou sa nature correspond au même endroit. S'il manque des images, l'app cherche quelques photos prises sur place ; celles qui ne nomment pas le lieu portent « Près de ». Un lieu sans photo libre n'en montre pas.
- **Massifs** : quatre photos au plus par massif, choisies à l'œil et rangées dans `src/massifs-photos.js`, avec auteur et licence.
- **Droits** : seulement des licences libres qui permettent un usage payant, avec auteur, licence et lien vers la page de l'image. Une photo sans auteur connu est écartée. Aucune clé, aucun service payant.
- Les images se chargent quand on s'en approche. Sans réseau, le reste de l'écran ne change pas.

## Le nom des sommets
« Sommets autour de moi » à l'accueil, l'icône de montagne sur la carte en plein écran, ou « Sommets » dans « Ma position ». La caméra montre le paysage, l'app écrit le nom des sommets, des cols et des refuges par-dessus. Toucher un nom ouvre sa fiche : altitude, distance, direction, écart de hauteur, place sur l'itinéraire, photos prises sur place, article s'il existe.
- **Seulement ce qui se voit** : la ligne de vue est calculée sur le relief (Mapzen, carreaux de 26 m à 5 km, 54 m à 18 km, puis plus larges), avec la courbure de la Terre. Un sommet caché par une crête n'est pas nommé. La forêt et les bâtiments ne sont pas connus.
- **Noms** : OpenStreetMap. Tout ce qui est nommé dans les environs, puis les grands sommets plus lointains quand le service répond.
- **Pour que les noms ne glissent pas** (`src/ancrage.js`, `src/suivi.js`, `src/vision.js`) : le gyroscope donne le mouvement, la boussole seulement la direction de départ, corrigée de la déclinaison magnétique du lieu. L'image et les noms sont peints ensemble, avec l'orientation de l'instant où l'image a été prise ; le retard de la caméra et l'angle de l'objectif sont mesurés sur place, puis gardés sur l'appareil.
- **Calage sur la crête** : en balayant l'horizon, l'app reconnaît la ligne de crête dans l'image et y pose celle du relief. Le message « Calés sur la crête » apparaît. Elle ne se cale que si les deux se recouvrent, sur au moins trois regards différents. Dans la brume, en forêt ou de nuit, elle ne se cale pas : il suffit de glisser la ligne jaune sur la vraie crête, et le doigt a toujours le dernier mot.
- **Mesuré** : sur téléphones simulés, les noms glissaient de 32 à 57 points d'écran, ils bougent maintenant de 1 à 8 une fois calés. Sur 5 vraies photos (Meije, Eiger, Cervin), aucun calage au mauvais endroit en 405 essais. Un mauvais calage reste possible : la ligne jaune sert à vérifier.
- **Sans caméra ou sans boussole** : une vue dessinée du relief, à tourner au doigt, depuis sa position ou depuis n'importe quel lieu du séjour. La même chose existe en liste.
- **Vie privée** : l'image est lue sur le téléphone, elle n'est ni enregistrée ni envoyée. La caméra s'éteint en fermant ou en quittant l'app.
- **Sans réseau** : « Garder hors ligne » garde aussi les noms et le relief autour du séjour.
- Ce n'est pas un outil d'orientation : pour savoir où aller, la carte et « Ma position ».

## Urgence
Le bouton rouge SOS est dans l'en-tête de tous les écrans, et dans « Ma position ». L'appel est visible dès l'ouverture : les questions servent seulement à savoir quoi dire.
- **Problème** : dix cas (coincé en paroi, chute, malaise, avalanche, crevasse, perdu, froid, foudre, personne disparue, autre), avec deux ou trois gestes immédiats.
- **À lire au téléphone** : position, précision, altitude, place sur l'itinéraire, problème, nombre de personnes, ciel. En français ou en anglais.
- **Position** : mesurée ; sinon la dernière connue, avec son âge (oubliée après 48 h) ; sinon le dernier endroit reconnu sur la trace, annoncé comme une estimation.
- **Numéros** : `src/pays.js`, seulement ceux que deux sources confirment. Pays absent de la liste : le 112 est proposé, avec la consigne de vérifier le numéro local.
- L'app ouvre l'appel, elle ne prévient personne toute seule. C'est l'opérateur qui décide d'envoyer un hélicoptère.

## Plans B
Pour chaque jour : un passage plus bas, un refuge plus proche ou une sortie vers la vallée. Ils suivent les mêmes exclusions que la trace.

## Mise en ligne
1. Dépôt GitHub public, puis **Settings > Pages**.
2. **Deploy from a branch**, branche `master`, dossier `/docs`, **Save**.

## Comptes, groupe et proches

Facultatif : sans réglage, l'app marche sans compte et n'affiche rien de cette partie. Une fois branchée, **on entre avec un compte, ou en invité** :

- **Écran d'entrée** (`src/porte.js`) : prénom, pseudo, taille, sexe, sport, nuits, nombre de personnes, univers, puis e-mail et mot de passe, une question à la fois. Les réponses règlent la première recherche.
- **Invité** : un prénom, ni e-mail ni mot de passe. Il cherche, crée ou rejoint un groupe, partage sa position. Son identité (connexion anonyme de Firebase) ne vit que sur son téléphone. Dans « Mon compte », il peut la transformer en vrai compte sans rien perdre. S'il quitte, tout s'efface du serveur et ses séjours restent sur le téléphone.
- **Ce qui reste ouvert sans compte** : le bouton SOS, la page de suivi des proches, et un séjour déjà commencé. Une fois connecté, l'app se rouvre sans réseau et ne se déconnecte jamais pendant un séjour.
- **Plusieurs comptes sur un téléphone** (`src/mien.js`) : chacun ne voit que ses séjours et ses réglages. Les séjours faits avant les comptes vont au premier compte créé sur l'appareil.
- **Limite** : le code d'un site public est lisible par tous. L'écran d'entrée ferme l'app, mais ce sont les règles du serveur (`firestore.rules`) qui protègent les données.

- **Compte** (e-mail et mot de passe) : prénom, taille, sexe, fréquence de sport. Seul le propriétaire lit son profil ; il règle l'allure de départ, les bâtons et le sac. Le groupe voit le prénom, l'allure et le profil visible.
- **Groupe** : un lien d'invitation donne le séjour complet et montre chacun sur la carte.
- **Proches** : un second lien, sans compte, en lecture seule. Il est fermé au départ, se coupe à tout moment et s'éteint le lendemain du retour. On n'y voit que ceux qui l'ont accepté.
- **Chiffrement** : séjour, prénoms et positions sont chiffrés sur le téléphone (AES-GCM). La clé voyage dans le lien, après le `#`, et n'arrive jamais au serveur. Qui a le lien peut lire : on ne l'envoie qu'aux bonnes personnes.
- **Mot de passe** : 10 caractères au moins, ni courant, ni tiré du prénom ou de l'adresse.
- **Position** : envoyée seulement pendant le guidage ou l'activité du jour, si la personne l'a partagée. Tous les 150 m, au plus une fois par minute. L'heure est toujours affichée : sans réseau, c'est la dernière position connue, jamais un direct.

### Pseudo et profil visible

- **Pseudo** (`src/pseudo.js`, `src/pseudo-vue.js`) : demandé à la création du compte, unique, tout en minuscules. On l'écrit, ou on colle le lien de son profil Instagram : seul le nom écrit dans le lien est repris, le lien n'est ni gardé ni envoyé. **Ça ne prouve pas que le compte Instagram est à la personne**, et l'app ne dit jamais « vérifié ».
- **Unicité** : garantie par `firestore.rules`. `pseudos/@nom` occupe la place, `identites/{uid}` dit qui la tient ; les deux s'écrivent ensemble ou pas du tout. La place ne dit pas à qui elle est. Changer de pseudo ou effacer son compte la libère.
- **Comptes d'avant** : rien ne change, « Mon compte » propose d'en choisir un. **Invités** : pas de pseudo, un prénom suffit ; ils en choisissent un en créant leur compte.
- **Dans un groupe** : le pseudo est lu sur le serveur, pas dans la fiche de la personne, donc personne ne peut afficher celui d'un autre. Deux prénoms pareils s'affichent « Nicolas @nico » partout (carte, sac, vote). Le toucher ouvre le profil visible.
- **Profil visible** (`src/public.js`, `src/public-vue.js`) : pseudo, photo facultative, activités choisies dans une liste. Aucun texte libre. Jamais l'e-mail, le prénom, la position, les séjours ni les tracés. Pas de recherche de personnes : on n'ouvre que le profil de quelqu'un d'un groupe commun.
- **Photo** : redessinée sur le téléphone en 320 × 320, 40 ko au plus, sans aucune donnée cachée (lieu, date, appareil). Elle est dans Firestore, pas dans Cloud Storage, qui demande la formule payante.
- **Signaler** : `profilsSignales/{auteur}_{visé}`, à lire dans la console Firebase. Pour empêcher un compte de publier : créer `exclus/{uid}` et effacer `publics/{uid}`, à la main.
- **Pas chiffré** : le pseudo, la photo et les activités, contrairement aux prénoms, séjours et positions.
- **Mise en ligne** : publier `firestore.rules` avant l'app. Sans ces règles, on crée quand même son compte, sans pseudo.

### Envoyer un itinéraire à un pseudo

Sur la fiche d'un séjour, « Envoyer à un pseudo ». La personne le trouve en haut de « Séjours », sous « Reçus » : accepter, refuser ou bloquer. Rien n'entre dans ses séjours sans son accord. Code : `src/envoi.js`, `src/envoi-serveur.js`, `src/envoi-vue.js`.

- **Ce qui ne part pas** : la ville de départ, la date, le budget, les notes, le groupe et la fiche rédigée. Un tracé dessiné à la main montre son départ : l'app le dit avant l'envoi.
- **Pas de liste de pseudos** : il faut écrire le pseudo exact. Les règles refusent de lister `pseudos`. Un pseudo donne le numéro d'une boîte (`boites/{b}`, tiré au hasard, gardé même en changeant de pseudo), jamais le compte.
- **Chiffré** pour les téléphones du destinataire, cinq au plus (`src/pret-coffre.js`, le même que le prêt de matériel). Le serveur voit quel pseudo écrit à quelle boîte, et quand. Un téléphone ajouté après l'envoi ne peut pas l'ouvrir : l'app le dit.
- **Limites** : un seul envoi en attente par personne et par destinataire, trente secondes entre deux envois, vingt reçus lus à la fois, effacés après 30 jours quand le destinataire ouvre l'app.
- **Bloquer** porte sur la boîte de l'expéditeur, pas sur son pseudo. Il voit seulement « Cet envoi n'est pas passé ». On débloque dans « Mon compte ».
- **App fermée** : personne n'est prévenu. Le message s'affiche à l'ouverture suivante.

### Partir ensemble

Sur « Démarrer », un séjour de groupe propose « Démarrer avec le groupe » ou « Démarrer sans partager ma position ». Celui qui part montre sa position ; les autres voient « Léa a lancé le jour 2 » et un bouton « Rejoindre ». Chacun a sa pastille, son prénom et sa couleur sur la carte, et le guidage liste qui est devant ou derrière.

- **Accord** : rien ne part d'un téléphone sans l'appui de sa propriétaire ou de son propriétaire. « Ne plus partager » coupe à tout moment, sans arrêter l'activité.
- **Fin** : « Terminer » arrête le partage. Le groupe voit « Arrivée signalée » si la personne le coche, sinon son point s'efface. Une journée oubliée s'arrête une demi-heure après l'arrivée au bout de l'étape, ou seize heures après le départ, dès que l'app tourne.
- **Sans réseau** : l'activité démarre et s'enregistre. La position part quand ça capte. Les derniers points reçus restent sur le téléphone, avec leur âge, en gris au bout d'une heure. L'arrêt du partage est immédiat sur le téléphone ; l'effacement sur le serveur attend le réseau.
- **App fermée** : personne n'est prévenu. La proposition s'affiche quand l'app est ouverte. « Leur envoyer un message » ouvre le partage du téléphone. De vraies notifications demanderaient un réglage Apple et un serveur.
- **Anciennes versions** : elles voient les points, et les autres les voient, mais elles n'affichent pas la proposition.
- **Serveur** : l'heure et le jour du départ voyagent dans la position chiffrée, `firestore.rules` ne change pas.

Code : `src/ensemble.js`, `src/ensemble-vue.js`, `src/partage.js`, `src/groupe-carte.js`. Essais : `tests/partage.test.mjs`, et `ensemble` avec le serveur local (`ANCIEN=<dossier>` pour y mêler une ancienne version).

### Brancher le serveur

1. Sur [console.firebase.google.com](https://console.firebase.google.com), crée un projet (formule gratuite Spark, sans carte bancaire ; Google Analytics inutile).
2. **Authentication** : active « Adresse e-mail/Mot de passe » et « Anonyme » (mode invité).
3. **Firestore Database** : crée la base en mode production, dans une région d'Europe. Ce choix est définitif.
4. Onglet **Règles** : colle le contenu de [`firestore.rules`](firestore.rules), puis publie. Ce sont elles qui protègent les données.
5. **Paramètres du projet**, « Tes applications », icône Web : copie `firebaseConfig` dans `src/serveur-config.js`, puis `npm run build`. Ces valeurs sont publiques par nature, ce ne sont pas des mots de passe.

Les étapes 2 à 5 se font aussi d'un coup : `npx firebase-tools login`, puis `scripts/serveur.sh <identifiant du projet>` et `npm run build`.

### Tester

`npx firebase-tools emulators:start --project demo-altisente` (Java 25), puis `node tests/serveur.mjs` pour les droits d'accès. Pour l'écran : `ESSAI=127.0.0.1 SORTIE=/tmp/essai node build.mjs`, puis `RACINE=/tmp/essai node tests/navigateur.mjs porte /tmp` (écran d'entrée) et `groupe`.

### Voter pour un séjour

« Faire voter le groupe » propose deux ou trois séjours, de la même recherche ou de plusieurs. Chaque membre a une voix, qu'il peut changer. La personne qui a créé le vote retient un séjour, même en cas d'égalité, et il remplace les options sur tous les téléphones. Les options sont chiffrées comme le séjour, et chaque voix est dans la fiche chiffrée de la personne : `firestore.rules` ne change pas. Une version plus ancienne de l'app ne sait pas ouvrir un lien de vote et dit que le séjour est illisible. Calculs : `src/vote.js`, essai : `node tests/navigateur.mjs vote`.

### Partager un itinéraire sur la carte

« Noter et partager » (`src/avis-vue.js`) garde étoiles, tags et description sur le téléphone, et ne publie que si la case est cochée. L'onglet « Carte » (`src/parcours-vue.js`) montre le départ des itinéraires partagés et des circuits d'OpenStreetMap ; le tracé et la fiche s'ouvrent au toucher. Départ et arrivée sont coupés avant l'envoi (`cacherBouts`, `src/parcours.js`). Collections : `parcours` (public pour tout compte, sans identifiant), `parcoursAuteurs`, `parcoursNotes`, `parcoursSignales`. Essais : `node tests/parcours-emulateur.mjs` et `partage` dans `tests/navigateur.mjs`. Publier `firestore.rules` avant l'app. Après « Terminer », `proposerAvis` invite à noter s'il y a une trace. Un point = une trace : jaune pour un utilisateur, violet pour un circuit connu ; pas de liste au milieu. Les tronçons d'un circuit sont remis bout à bout par `enchainer`. « Ma position » cherche dans un rayon choisi (10 à 50 km, 30 par défaut).

Les circuits connus sont préparés à l'avance dans `circuits/` (copié dans `docs/circuits/` par `build.mjs`) : une case d'un quart de degré par fichier, et `index.json` avec la date, l'empreinte de chaque case et les cases du bord. La tâche `.github/workflows/circuits.yml` les refait le 4 de chaque mois depuis les extraits de Geofabrik, pour toute la France et 25 km autour de chaque massif de `src/massifs.js`, et les met en ligne seule. Résultat douteux (`souci`, `scripts/circuits.mjs`) : elle échoue et rien ne change. Pour un nouveau pays, ajouter son extrait à la liste `lieu`. Ailleurs, `circuitsPres` interroge Overpass. La carte montre tout le rayon choisi d'un coup, avec son cercle : de petits points quand il y a plus de 30 circuits à l'écran, des pastilles sinon. Un grand tracé (plus de 25 km d'étendue) est rangé par morceaux, case par case (`decouper`), puis réuni par `reunirGrand` : un seul point, là où il passe le plus près. L'application installée lit ces fichiers sur le site, ils n'y sont pas inclus. Les petites boucles, en orange (`src/boucles.js`, `bouclesPres`), sont demandées à BRouter une par une depuis la position arrondie à 100 m, triées (aller-retour, route, passages difficiles), puis gardées 30 jours.

## La collection

Des cartes gagnées en marchant (`src/collection.js`), jamais en planifiant. Trois preuves : un GPX avec ses horaires, le suivi « Me guider sur place » ou l'activité du jour, ou les jours cochés dans « Stats », « Après le séjour ». Aucune carte ne récompense la vitesse ni le danger.

- Un col ou un refuge compte une fois. Seuls les cols nommés du tracé sont reconnus.
- Un jour coché compte comme prévu : c'est la parole de la personne.
- « Demi-tour malin » se déclare, l'app ne peut pas le deviner. « Lever de soleil au col » et « La marmotte » demandent un GPX ou le suivi.
- Les cartes de groupe comptent les membres du groupe, pas ceux qui ont vraiment marché.
- Tout reste sur le téléphone. Un séjour supprimé laisse ses cartes (`pm-carnet`).

## Application iPhone et Android

Le site et l'application partagent le même code : Capacitor met `docs/` dans une vraie application (`ios/`, `android/`). Ce qui change dans l'application passe par `src/natif.js`, et les modules du téléphone ne sont jamais chargés sur le site.

- **Suivi écran éteint** : une mesure tous les 10 m, et une notification si l'on quitte la trace.
- **Fichiers** : GPX, KML et PDF passent par la feuille de partage du téléphone.
- **Fabriquer** : `npm run app` (Node 24), puis Xcode ou Android Studio. GitHub fabrique aussi les deux à chaque changement, et les essaie dans des téléphones simulés (`tests/app/`).
- **Installer sur un iPhone avec un Mac** : `scripts/projet-xcode.sh` prépare un projet à ouvrir dans Xcode, avec le mode d'emploi. Un compte Apple gratuit suffit, mais l'application s'arrête au bout de 7 jours. Pour la partager à un groupe (TestFlight), il faut un compte développeur payant.
- **Android** : la version fabriquée est une version de test, à installer directement.

## Clés
Aucune clé dans ce dépôt, et il ne faut jamais en ajouter. La clé de l'IA se colle dans **Réglages**, dans l'app. Elle reste dans le navigateur et n'est envoyée qu'à Anthropic. Sans clé, tout marche sauf la discussion, la recherche par l'IA et la fiche enrichie.
La clé IGN ne sert qu'à la carte SCAN 25. Le Plan IGN est libre.

## Sources
| Besoin | Service | Licence |
|---|---|---|
| Lieux, sentiers, spots | OpenStreetMap (Nominatim, Overpass) | ODbL |
| Refuges | refuges.info | CC BY-SA 2.0 |
| Suggestions de lieux | IGN Géoplateforme, Photon (Komoot), Nominatim sur demande | Licence ouverte, ODbL |
| Trajets en voiture | IGN en France, BRouter pour les navettes | Licence ouverte, MIT |
| Relief et pentes | Terrain Tiles (AWS Open Data) | voir le service |
| Altitudes en France | IGN RGE ALTI | Licence ouverte |
| Météo passée et prévision | Open-Meteo | CC BY 4.0, usage non commercial |
| Horaires de bus et de train | Transitous (données publiques et OpenStreetMap) | voir ses sources |
| Bulletin d'avalanche, France | Météo-France, relayé par avalanche.report | Licence ouverte 2.0 pour les bulletins |
| Bulletin d'avalanche, Suisse | SLF | CC BY 4.0 |
| Contours des massifs | eaws-regions | CC0 |
| Sentiers fermés, Suisse | Suisse Rando, cantons, OFROU, swisstopo (geo.admin.ch) | gratuit, usage raisonnable, source citée |
| Mouvements de terrain | Géorisques, BRGM | voir le service |
| Cartes des pentes | IGN Géoplateforme, swisstopo | voir chaque service |
| Photos | Wikimedia Commons | affichée sur chaque photo |
| Cartes | IGN Géoplateforme, OpenTopoMap, swisstopo | voir chaque service |
| Secours si le réseau de sentiers ne se charge pas | BRouter | MIT |
| Carte interactive | Leaflet | BSD-2 |
| Carte en relief | MapLibre GL JS | BSD-3 |
| Nord magnétique (World Magnetic Model 2025) | geomagnetism | Apache-2.0 |
| Dossier PDF | jsPDF, police Inter | MIT, OFL |

Ce sont des serveurs publics partagés : usage personnel et modéré.

## Ce que l'app garde
Une recherche n'entre dans « Mes séjours » que si la personne touche « Enregistrer » (`src/enregistrer.js`). Démarrer, suivre, préparer hors ligne, partir en groupe, cocher son sac ou mettre en favori enregistre aussi. Les 3 dernières recherches pas enregistrées restent dans « Dernières recherches » ; un séjour enregistré ne s'efface jamais tout seul. Tout reste dans le navigateur (IndexedDB). Rien n'est envoyé. Safari peut effacer ces données après 7 jours sans visite, sauf si l'app est ajoutée à l'écran d'accueil.
Dans **Réglages > Mes données** : « Exporter » donne un fichier lisible, sans aucune clé, et « Tout effacer » vide l'appareil.

## Ce que les mesures veulent dire
- **Fiabilité du chemin** : qualité de la description dans OpenStreetMap (cotation, visibilité, revêtement), pas l'état du sentier.
- **Pentes** : maille d'environ 25 m. Une petite barre rocheuse peut manquer.
- **Hiver** : un chemin qui traverse une pente de 30° ou plus est retiré du calcul. Un chemin proche d'une pente raide est pénalisé et signalé, pas interdit. Le calcul ne tient compte ni de la neige ni du bulletin du jour : l'encart « Risques » affiche ce bulletin en France et en Suisse.
- **Beauté et calme** : notes calculées d'après la carte (cols, lacs, points de vue, part sur de grands itinéraires), pas des avis.
- **Trier et filtrer les séjours** (`src/tri.js`, `src/tri-vue.js`) : la mesure du tri choisi est écrite sur chaque séjour, et la phrase sous les boutons dit sur quoi elle repose. Filtres : distance, montée, marche moyenne par jour, part du temps au soleil. Les bornes viennent des séjours trouvés ; un filtre inutile n'est pas montré.
- **Soleil ou ombre** (`src/ensoleillement.js`) : tous les 200 m, à l'heure de passage (départ à 8 h, pauses comprises), l'app regarde si une montagne cache le soleil, avec le relief déjà chargé. Sans date : 15 juillet, ou 15 janvier l'hiver. Ni les arbres ni les nuages ne comptent. Vérifié sur Rjukan (Norvège) et Viganella (Italie), privés de soleil l'hiver. Un séjour enregistré avant cette version se calcule quand on demande ce tri.
- **Activité** : elle règle la liste du sac et les conseils. L'app ne valide ni une course d'alpinisme, ni une descente à ski, ni une via ferrata.
- **Affluence** : estimée avec les vacances, les week-ends et les jours fériés. Ce n'est pas un comptage.
- **Météo** : fréquence de jours favorables sur dix ans. À moins de 7 jours, la prévision heure par heure prend le relais. Entre 7 et 15 jours, seule une tendance est affichée.

## Partout dans le monde, de 1 à 21 jours
Le rayon s'adapte à la durée. La qualité dépend de ce qui est cartographié sur place. Là où les refuges manquent, les lodges et auberges sont utilisés. Sans route à proximité, le départ se fait d'un village, avec un avertissement.

## Strava
Un site sans serveur ne peut pas écrire sur Strava. Le GPX s'importe dans **Mes itinéraires** depuis un ordinateur. Une activité réalisée se compare au prévu en important son GPX dans l'app.

## Développer
`npm install`, `npm test`, `npm run build` (génère `docs/`). Le nom de l'app est dans `src/nom.js`.
Tests navigateur, avec Playwright et sans réseau : `node tests/navigateur.mjs tel captures/`, puis `tablette`, `bureau`, `ia`, `horsligne`, `encours`, `risques`, `urgence`, `description` et `relief`.

## Limite
Une trace calculée n'est pas une trace vérifiée. Fermetures, neige, câbles absents de la carte et places en refuge restent à contrôler auprès des refuges et des offices locaux.

## Langue

L'app travaille en français : les textes du code, les séjours gardés et ce que partage un groupe restent en français. L'anglais se pose par-dessus, à l'affichage, seulement pour qui l'a choisi.

- `src/anglais.json` : le dictionnaire, une phrase française par ligne. `{0}`, `{1}` sont les parties qui changent ; `{1?people:person}` choisit selon que la partie 1 est remplie ou vide.
- `src/traduire.js` : le moteur. Il cherche la phrase entière, puis un modèle, puis morceau par morceau. Ce qu'il ne connaît pas (noms de lieux, messages des gens) reste tel quel.
- `src/anglais.js` : devient `en.js`, chargé avant la page par `avant.js`. Il traduit chaque texte avant qu'il soit peint. `translate="no"` protège un élément. En français, rien n'est chargé en plus.
- `src/langue.js` : la langue choisie, et `dit()` pour ce qui ne passe pas par la page (PDF, notifications, messages à partager).
- `src/langue-vue.js` : la question à la première ouverture, avant le compte et le tuto (et une fois à qui utilisait l'app avant cette question), et le choix dans les réglages.

**Après avoir ajouté ou changé un texte** : `node scripts/textes-a-traduire.mjs` donne les lignes à compléter dans `src/anglais.json` (un essai le vérifie). Un nom propre va dans `scripts/textes-sans-traduction.json`. Pour relire ce qui s'affiche vraiment : `TEXTES=/tmp/t.txt node tests/navigateur.mjs tel /tmp`, puis `node scripts/textes-a-traduire.mjs /tmp/t.txt`. Parcours en anglais : `node tests/navigateur.mjs langue /tmp`.

Ne jamais lire un texte français dans la page pour décider de quelque chose : passer par `enFrancais()`.

## Le nom

L'app s'appelle « Upfar » (avant : « Altisente »). Le nom est dans `src/nom.js`, `ios/App/App/Info.plist`, `strings.xml` et `capacitor.config.json` ; `tests/nom.test.mjs` vérifie qu'ils sont d'accord. L'identifiant `io.github.nicosup.altisente` et le projet Firebase ne changent pas.

## Le feed

`src/feed.js` (calculs), `src/feed-serveur.js` (Firestore), `src/feed-page.js` (page et feuilles), `src/feed-vue.js` (cartes, carrousel), `src/gros-mots.js` (mots interdits dans les commentaires, recopiés dans `firestore.rules` par `node scripts/gros-mots-regles.mjs`). Une activité n'y entre que si son auteur la publie. Tout est rangé sous `publics/{uid}/posts` : les lecteurs sont ceux du profil (amis et abonnés acceptés, ou tout compte si le profil est public). `feedPublic` ne contient que des repères vers les publications des profils publics. Les photos (3 au plus, 260 ko au plus) sont dans Firestore, sans adresse ouverte. Essais : `tests/feed.test.mjs`, `node tests/feed-emulateur.mjs` et `feed` dans le navigateur (émulateurs). Avant l'app : `firestore.rules`, puis la fonction `commentaire` de `functions/`.
