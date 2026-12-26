// Venir et repartir : véhicule selon la taille du groupe, navette quand l'arrivée n'est pas au départ, liens utiles.
import { distance } from './geo.js';
import { chercherLieu, routeIgn, routeVoiture } from './services.js';
const q = encodeURIComponent, pt = p => `${p.coord[1].toFixed(5)},${p.coord[0].toFixed(5)}`;
export const itineraireMaps = (de, a, mode = 'driving') => `https://www.google.com/maps/dir/?api=1${de ? `&origin=${typeof de === 'string' ? q(de) : pt(de)}` : ''}&destination=${typeof a === 'string' ? q(a) : pt(a)}&travelmode=${mode}`;
const cherche = t => `https://www.google.com/search?q=${q(t)}`;
const TRAINS = { fr: ['SNCF Connect', 'https://www.sncf-connect.com/'], it: ['Trenitalia', 'https://www.trenitalia.com/'], ch: ['CFF', 'https://www.sbb.ch/fr'], at: ['ÖBB', 'https://www.oebb.at/'], es: ['Renfe', 'https://www.renfe.com/'], de: ['Deutsche Bahn', 'https://www.bahn.de/'], no: ['Entur', 'https://entur.no/'], gb: ['National Rail', 'https://www.nationalrail.co.uk/'] };
// Permis B : neuf places au maximum, conducteur compris.
export function vehicule(n) {
  if (n <= 4) return { titre: 'Une voiture suffit', texte: n === 1 ? 'Tu es seul : une voiture, ou le train et le car si l’accès le permet.' : `Vous êtes ${n} : une voiture, avec les sacs dans le coffre.`, voitures: 1, minibus: false };
  if (n === 5) return { titre: 'Une grande voiture', texte: 'Vous êtes 5 : une 7 places, ou une 5 places avec coffre de toit. Les sacs prennent autant de place que vous.', voitures: 1, minibus: false };
  if (n <= 9) return { titre: 'Minibus à réserver, ou deux voitures', texte: `Vous êtes ${n} : un minibus de 9 places se conduit avec le permis B. Il se réserve tôt en saison. Sinon, prenez deux voitures.`, voitures: 2, minibus: true };
  const m = Math.ceil(n / 9); return { titre: `${m} minibus, ou un autocar`, texte: `Vous êtes ${n} : ${m} minibus de 9 places, ou un autocar avec chauffeur.`, voitures: Math.ceil(n / 5), minibus: true };
}
const dureeRoute = m => { const v = Math.round(m); return v < 60 ? `${v} min` : `${Math.floor(v / 60)} h${v % 60 ? ` ${String(v % 60).padStart(2, '0')}` : ''}`; };
const route = r => `${Math.round(r.km)} km de route, environ ${dureeRoute(r.minutes)}`;
// `navette` : trajet entre l'arrivée et le départ. `aller` : trajet depuis la ville. Tous deux { km, minutes } ou null.
export function trajet(t, c, { navette: nav = null, aller: al = null, ville = null } = {}) {
  const d = t.etapes[0].points[0], a = t.etapes.at(-1).points.at(-1), boucle = t.bilan.estBoucle, n = c.personnes, v = vehicule(n), nom = ville?.nom || c.depart || '', liens = [], actions = [];
  const lien = (texte, url, note) => liens.push({ texte, url, note });
  const kmAller = al ? al.km : ville ? Math.round(distance(ville.coord, d.coord) / 1000 * 1.35 / 10) * 10 : null;
  const aller = { titre: `Aller : ${nom || 'chez toi'} → ${d.nom}`, texte: [al ? `${route(al)}, sans pause ni bouchon.` : kmAller ? `Environ ${kmAller} km par la route, estimés d'après la distance à vol d'oiseau. Le temps exact est dans Maps.` : nom ? null : 'Indique ta ville dans « Affiner » pour avoir la distance et un budget transport plus juste.', d.alt && `Départ à ${d.alt} m.`, d.sansRoute ? "D'après la carte, aucune route n'y arrive : vol, piste ou marche d'approche à organiser." : d.type === 'parking' ? 'Vérifie que tu peux y laisser la voiture plusieurs nuits.' : d.type === 'gare' ? 'Le départ est une gare : tu peux venir sans voiture.' : 'Demande à la mairie ou au premier refuge où garer la voiture plusieurs nuits.'].filter(Boolean).join(' ') };
  lien('Itinéraire en voiture vers le départ', itineraireMaps(nom || null, d)); lien('Venir en transports en commun', itineraireMaps(nom || null, d, 'transit'), 'Les cars de vallée ne roulent souvent qu’en pleine saison.');
  if (TRAINS[t.pays]) lien(`Train : ${TRAINS[t.pays][0]}`, TRAINS[t.pays][1]);
  if (v.minibus) { actions.push(n <= 9 ? 'Réserver un minibus de 9 places, ou prévoir deux voitures' : 'Réserver les minibus ou l’autocar'); lien('Louer un minibus de 9 places', cherche(`location minibus 9 places ${nom || d.nom}`)); }
  let navette = null;
  if (!boucle) {
    const tr = nav ? route(nav) : `${(distance(a.coord, d.coord) / 1000).toFixed(0)} km à vol d'oiseau, bien plus par la route`;
    const seul = 'Le plus simple : garez-vous à l’arrivée et réservez une navette ou un taxi pour le départ. Vous finissez à la voiture, sans horaire à tenir.';
    navette = { titre: 'Navette à prévoir', trajet: `${a.nom} → ${d.nom}`, texte: `L'arrivée n'est pas au départ : ${tr}.`, conseil: v.voitures > 1 ? `${seul} À deux voitures, sans navette : déposez tout le monde et les sacs au départ, puis les deux conducteurs laissent une voiture à l’arrivée et reviennent avec l’autre.${nav ? ` Compte environ ${dureeRoute(nav.minutes * 2)} pour cet aller-retour.` : ''}` : seul };
    actions.push(`Réserver la navette ou le taxi ${a.nom} → ${d.nom}`); lien('Trajet entre l’arrivée et le départ', itineraireMaps(a, d)); lien('Trouver une navette ou un taxi', cherche(`navette randonneurs taxi ${a.nom} ${d.nom}`), 'Horaires et places à confirmer par téléphone.');
    const [x, y] = d.coord; if (t.pays === 'it' && x > 6.8 && x < 7.95 && y > 45.46 && y < 45.99) lien('Navetta Trekking, Vallée d’Aoste', 'https://www.navettatrekking.it/en', 'Transport de randonneurs à la demande. À contacter pour ta vallée et ton groupe.');
  }
  actions.push('Vérifier le parking autorisé pour plusieurs nuits');
  const retour = { titre: `Retour : depuis ${boucle ? d.nom : a.nom}`, texte: boucle ? 'Tu finis à ton point de départ : la voiture t’attend.' : 'Si la voiture est à l’arrivée, tu rentres directement. Sinon, prends de la marge sur l’horaire de la navette : une étape peut durer plus que prévu.' };
  lien('Itinéraire du retour', itineraireMaps(boucle ? d : a, nom || d));
  return { vehicule: v, aller, navette, retour, actions, liens, kmAller };
}
// Les deux trajets par la route, cherchés une fois puis gardés avec le séjour.
export async function voyager(t, c) {
  if (t.voyage?.cle !== c.depart || t.voyage.manque) {
    const d = t.etapes[0].points[0], a = t.etapes.at(-1).points.at(-1), [lieu, navette] = await Promise.all([c.depart ? chercherLieu(c.depart).catch(() => null) : null, t.bilan.estBoucle || d.sansRoute ? null : routeVoiture(a.coord, d.coord)]), ville = lieu && { nom: c.depart, coord: lieu.coord };
    // L'itinéraire de l'IGN s'arrête aux routes françaises : ailleurs, on dit que c'est une estimation.
    const aller = ville && lieu.pays === 'fr' && t.pays === 'fr' ? await routeIgn(ville.coord, d.coord) : null;
    t.voyage = { cle: c.depart, ville, aller, navette, manque: (!!c.depart && !ville) || (!t.bilan.estBoucle && !navette) };
  }
  return trajet(t, c, t.voyage);
}
// Coût de route par personne, aller-retour : carburant et péages estimés à 0,20 € du km et par voiture.
export const coutRoute = (km, n) => Math.round(km * 2 * .2 * vehicule(n).voitures / n / 5) * 5;
