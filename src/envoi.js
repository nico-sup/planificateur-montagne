// Envoyer un itinéraire à un pseudo : ce qui part, et ce qu'on accepte de recevoir. Calculs purs.
import { sejourSain } from './groupe.js';
import { aPartager, enOption, resumeOption } from './vote.js';
export const JOURS = 30, MAX_RECUS = 20, MAX_CLES = 5;
// Le destinataire n'est pas forcément un ami : ni ville de départ, ni date, ni budget, ni souhaits. La date dirait quand la maison est vide.
const TUS = ['depart', 'date', 'budget', 'notes'];
export function enEnvoi(s, i) { const { envies, ...x } = enOption(s, i), criteres = Object.fromEntries(Object.entries(x.criteres).filter(([k]) => !TUS.includes(k))); return { ...x, criteres }; }
// La fiche générée peut citer la date ou la route depuis chez soi : elle se refait à l'arrivée.
export const sansFiche = ({ fiches, ...x }) => x;
const borne = (x, a, b) => Number.isFinite(x) && x >= a && x <= b;
export const lireResume = o => (o && typeof o.nom === 'string' && borne(o.jours, 1, 60) && borne(o.km, 0, 2000) && borne(o.dplus, 0, 2e5) ? { nom: o.nom.slice(0, 80), jours: o.jours, km: o.km, dplus: o.dplus } : null);
export const resumeEnvoi = x => lireResume(resumeOption(x));
// Reçu d'une autre personne : une forme bancale est refusée, et il entre comme un itinéraire neuf, à moi seul.
export const enSejour = (x, id = Date.now()) => (sejourSain(x) && typeof x.criteres === 'object' && !Array.isArray(x.criteres) && typeof x.nom === 'string' ? { ...aPartager(sansFiche(x), 0), id } : null);
