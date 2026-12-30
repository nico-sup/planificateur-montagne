// Nom de l'app, à un seul endroit. Le site s'appelle toujours « Altisente », comme l'icône du téléphone et la fiche App Store.
// Un nom à l'essai se donne à la construction, pour TestFlight seulement : NOM_ESSAI=Upside npm run app, dans un clone à part, sans rien enregistrer de docs/.
export const NOM = process.env.NOM_ESSAI || 'Altisente';
