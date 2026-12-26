// Le calendrier du séjour : une nuit de plus à un refuge décale toutes les étapes qui suivent.
// `t.repos` : numéros des étapes précédées d'une nuit supplémentaire.
export const jourDe = (t, j) => j + (t.repos || []).filter(r => r <= j).length;
export const dureeSejour = t => t.etapes.length + (t.repos || []).length;
// L'étape à marcher ce jour-là, ou la prochaine si c'est un jour de repos. -1 quand le séjour est fini.
export const etapeDuJour = (t, jour) => t.etapes.findIndex((_, j) => jourDe(t, j) >= jour);
export const ajouterNuit = (t, j) => { t.repos = [...(t.repos || []), j].sort((a, b) => a - b); };
export const retirerNuit = (t, j) => { const l = [...(t.repos || [])], i = l.indexOf(j); if (i >= 0) l.splice(i, 1); t.repos = l; };
export const nuitsEnPlus = (t, j) => (t.repos || []).filter(r => r === j).length;
