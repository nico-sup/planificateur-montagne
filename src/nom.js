// Nom de l'app, à un seul endroit pour le site et l'app. Le nom sous l'icône est dans Info.plist (iPhone), strings.xml (Android) et capacitor.config.json.
// L'identifiant io.github.nicosup.altisente et le projet Firebase « altisente » gardent l'ancien nom : les changer perdrait les séjours et les comptes.
// Pour essayer un autre nom sans l'enregistrer : NOM_ESSAI=Autre npm run app.
export const NOM = process.env.NOM_ESSAI || 'Upfar';
