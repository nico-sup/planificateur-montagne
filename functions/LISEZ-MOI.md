# Notifications : mise en ligne

À faire une fois, dans cet ordre. Rien ici ne va dans le dépôt : il est public.

1. Le projet Firebase `altisente` est passé à la formule Blaze, avec une alerte de budget.
2. Chez Apple (developer.apple.com, « Certificates, Identifiers & Profiles ») :
   - Identifiers > `io.github.nicosup.altisente` : cocher « Push Notifications », enregistrer.
   - Keys > « + » : cocher « Apple Push Notifications service (APNs) », environnement **Production**, puis télécharger le fichier `.p8`. Il ne se télécharge qu'une fois. Son identifiant (10 caractères) est dans son nom.
3. Écrire `functions/.env.altisente` (ignoré par git) :
   ```
   APNS_CLE_ID=<identifiant de la clé>
   APPLE_EQUIPE=<identifiant d'équipe>
   ```
4. `(cd functions && npm ci)`
5. `npx firebase-tools@16 functions:secrets:set APNS_CLE --data-file <chemin du .p8> --project altisente`
6. `npx firebase-tools@16 deploy --only firestore:rules,functions --project altisente`
   Au tout premier envoi, Google peut demander quelques minutes pour donner ses droits à Eventarc : relancer la commande.
7. `npx firebase-tools@16 functions:artifacts:setpolicy --project altisente` : efface les anciennes images, pour rester dans la part gratuite.
8. Publier l'app ensuite. Une app plus ancienne marche comme avant.

Pour une mise à jour (« Bravo », par exemple) : étapes 3 à 6 sur le Mac, sans refaire la clé si elle est déjà au coffre, puis l'app. Contrôle : `npx firebase-tools@16 functions:list --project altisente` doit montrer `lien`, `appel`, `bravo` et `commentaire`. Les rappels (idée d'activité, défi) viennent du téléphone : rien à mettre en ligne pour eux.

TestFlight et l'App Store utilisent les serveurs de production d'Apple. Une app lancée depuis Xcode ne reçoit rien : son jeton est refusé, puis effacé.

Essais : `node --test tests/notifs.test.mjs`, et `tests/notifs-emulateur.sh` pour le parcours complet avec un faux serveur Apple.
