// Venir et repartir : où laisser la voiture, comment rejoindre l'autre bout d'une traversée, à quelle heure et avec quoi.
import { distance } from './geo.js';
import { chercherLieu, routeIgn, routeVoiture } from './services.js';
import { heure, PAUSES } from './meteo.js';
import { jourDe } from './calendrier.js';
import { horaires, lignesAutour } from './transports.js';
const q = encodeURIComponent, pt = p => `${p.coord[1].toFixed(5)},${p.coord[0].toFixed(5)}`;
export const itineraireMaps = (de, a, mode = 'driving') => `https://www.google.com/maps/dir/?api=1${de ? `&origin=${typeof de === 'string' ? q(de) : pt(de)}` : ''}&destination=${typeof a === 'string' ? q(a) : pt(a)}&travelmode=${mode}`;
const dateFr = iso => new Date(`${iso}T12:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const cherche = t => `https://www.google.com/search?q=${q(t)}`;
const TRAINS = { fr: ['SNCF Connect', 'https://www.sncf-connect.com/'], it: ['Trenitalia', 'https://www.trenitalia.com/'], ch: ['CFF', 'https://www.sbb.ch/fr'], at: ['ÖBB', 'https://www.oebb.at/'], es: ['Renfe', 'https://www.renfe.com/'], de: ['Deutsche Bahn', 'https://www.bahn.de/'], no: ['Entur', 'https://entur.no/'], gb: ['National Rail', 'https://www.nationalrail.co.uk/'] };
// Où reste la voiture pendant le séjour.
export const PLACES = { arrivee: 'À l’arrivée', depart: 'Au départ', sans: 'Sans voiture' };
export const placeDe = (t, c) => { const p = PLACES[t.voiture] ? t.voiture : PLACES[c.voiture] ? c.voiture : 'arrivee'; return t.bilan.estBoucle && p === 'arrivee' ? 'depart' : p; };
// Permis B : neuf places au maximum, conducteur compris.
export function vehicule(n) {
  if (n <= 4) return { titre: 'Une voiture suffit', texte: n === 1 ? 'Tu es seul : une voiture, ou le train et le car si l’accès le permet.' : `Vous êtes ${n} : une voiture, avec les sacs dans le coffre.`, voitures: 1, minibus: false };
  if (n === 5) return { titre: 'Une grande voiture', texte: 'Vous êtes 5 : une 7 places, ou une 5 places avec coffre de toit. Les sacs prennent autant de place que vous.', voitures: 1, minibus: false };
  if (n <= 9) return { titre: 'Minibus à réserver, ou deux voitures', texte: `Vous êtes ${n} : un minibus de 9 places se conduit avec le permis B. Il se réserve tôt en saison. Sinon, prenez deux voitures.`, voitures: 2, minibus: true };
  const m = Math.ceil(n / 9); return { titre: `${m} minibus, ou un autocar`, texte: `Vous êtes ${n} : ${m} minibus de 9 places, ou un autocar avec chauffeur.`, voitures: Math.ceil(n / 5), minibus: true };
}
const dureeRoute = m => { const v = Math.round(m); return v < 60 ? `${v} min` : `${Math.floor(v / 60)} h${v % 60 ? ` ${String(v % 60).padStart(2, '0')}` : ''}`; };
const route = r => `${Math.round(r.km)} km de route, environ ${dureeRoute(r.minutes)}`;
// Taxi de montagne : le retour à vide se paie. Fourchette large, à remplacer par un devis.
export function prixTaxi(km, n) { const v = Math.ceil(n / 8), g = n > 4 ? 1.25 : 1, arr = x => Math.max(30, Math.round(x / 5) * 5); return { bas: arr((8 + km * 1.8) * g) * v, haut: arr((12 + km * 3.2) * g) * v, taxis: v }; }
// Les heures qui commandent le transfert : partir à pied assez tôt le premier jour, être arrivé le dernier.
export function heuresCles(t, c) {
  const soir = c.saison === 'hiver' ? 15.5 : 17, rond = x => Math.round(x * 4) / 4, h1 = t.etapes[0].heures * PAUSES, hn = t.etapes.at(-1).heures * PAUSES;
  return { limite: rond(Math.max(6.5, Math.min(10.5, soir - h1))), fin: rond((c.saison === 'hiver' ? 8.5 : 8) + hn) };
}
const dateDe = (c, j) => (c.date ? new Date(Date.parse(`${c.date}T00:00:00Z`) + j * 864e5).toISOString().slice(0, 10) : null);
const direLigne = l => ({ nom: `${l.sorte} ${l.nom}`, texte: [l.bouts.join(' ↔ '), l.reseau].filter(Boolean).join(', '), url: l.url });
export const direHoraire = h => ({ titre: `${h.depart} → ${h.arrivee}${h.lendemain ? ' le lendemain' : ''}`, note: `${dureeRoute(h.minutes)}${h.changements ? `, ${h.changements} changement${h.changements > 1 ? 's' : ''}` : ', direct'}${h.aPied > 5 ? `, dont ${h.aPied} min à pied` : ''}`, trajets: h.trajets.map(x => ({ texte: `${x.depart} ${x.de} → ${x.arrivee} ${x.a}`, note: [`${x.sorte} ${x.nom}`.trim(), x.sens && `direction ${x.sens}`, x.par, x.resa && 'réservation obligatoire'].filter(Boolean).join(', '), url: x.url })) });

// Tout le voyage, avec ce qu'on sait déjà. `navette` : route entre l'arrivée et le départ. `aller` : route depuis la ville.
// `autour` : lignes et taxis des deux bouts. `heures` : { aller, retour, transfert }, vrais horaires du jour.
export function trajet(t, c, { navette: nav = null, aller: al = null, ville = null, autour = null, heures: hs = {} } = {}) {
  const d = t.etapes[0].points[0], a = t.etapes.at(-1).points.at(-1), boucle = t.bilan.estBoucle, n = c.personnes, place = placeDe(t, c), sans = place === 'sans', nom = ville?.nom || c.depart || '', liens = [], actions = [], moyens = [], tu = n < 2;
  const v = sans ? { titre: 'Sans voiture', texte: 'Tout se fait en train, en car ou en taxi. Rien à garer, et une traversée ne coûte pas de transfert.', voitures: 0, minibus: false } : vehicule(n), k = heuresCles(t, c), lien = (texte, url, note) => liens.push({ texte, url, note });
  const kmAller = al ? al.km : ville ? Math.round(distance(ville.coord, d.coord) / 1000 * 1.35 / 10) * 10 : null, premier = !boucle && place === 'arrivee' ? a : d, dernier = !boucle && place !== 'depart' ? a : d, jourUn = dateDe(c, 0), jourFin = dateDe(c, jourDe(t, t.etapes.length - 1));
  const garer = p => (p.type === 'parking' ? 'Vérifie que tu peux y laisser la voiture plusieurs nuits.' : 'Demande à la mairie ou à l’hébergement où garer la voiture plusieurs nuits.');
  const aller = { titre: `Aller : ${nom || 'chez toi'} → ${premier.nom}`, texte: [
    sans ? (nom ? null : 'Indique ta ville dans « Date, budget et route » pour avoir les horaires depuis chez toi.') : al ? `${route(al)}, sans pause ni bouchon.` : kmAller ? `Environ ${kmAller} km par la route, estimés d'après la distance à vol d'oiseau. Le temps exact est dans Maps.` : nom ? null : 'Indique ta ville dans « Date, budget et route » pour avoir la distance et un budget transport plus juste.',
    premier.alt && `${premier === d ? 'Départ' : 'Arrivée'} à ${premier.alt} m.`, premier.sansRoute ? "D'après la carte, aucune route n'y arrive : vol, piste ou marche d'approche à organiser." : sans ? `Pour marcher sans courir, sois au départ avant ${heure(k.limite)}, ou viens la veille.` : garer(premier)].filter(Boolean).join(' ') };
  const versPremier = sans ? 'transit' : 'driving'; lien(sans ? 'Venir en transports en commun' : `Itinéraire en voiture vers ${premier === d ? 'le départ' : 'l’arrivée'}`, itineraireMaps(nom || null, premier, versPremier)); if (!sans) lien('Venir en transports en commun', itineraireMaps(nom || null, d, 'transit'), 'Les cars de vallée ne roulent souvent qu’en pleine saison.');
  if (TRAINS[t.pays]) lien(`Train : ${TRAINS[t.pays][0]}`, TRAINS[t.pays][1]);
  if (v.minibus) { actions.push(n <= 9 ? 'Réserver un minibus de 9 places, ou prévoir deux voitures' : 'Réserver les minibus ou l’autocar'); lien('Louer un minibus de 9 places', cherche(`location minibus 9 places ${nom || premier.nom}`)); }

  // Rejoindre l'autre bout : le matin du premier jour, ou après la dernière étape. Dans les deux cas, de l'arrivée vers le départ.
  let navette = null; const lignes = l => (l || []).map(direLigne), cherchees = !!autour, pasDate = c.date ? null : 'Choisis une date de départ : les bus dépendent du jour.';
  const busVers = (sorte, liste, de, vers, quand, bouts) => ({ id: 'bus', titre: 'Bus ou train', texte: [liste?.length ? `Horaires du ${quand}.` : !liste && hs.jusque && c.date ? `Les horaires du ${quand} ne sont pas encore publiés : ils s’arrêtent au ${dateFr(hs.jusque)}. Reviens voir quelques semaines avant de partir.` : liste ? `Aucun bus ni train trouvé pour le ${quand}. Les horaires d’une saison sortent souvent quelques semaines avant.` : pasDate, cherchees && !bouts.some(x => x.l.length) ? 'La carte ne montre aucune ligne de bus à ces endroits.' : null].filter(Boolean).join(' '), horaires: (liste || []).map(direHoraire), lignes: bouts.filter(x => x.l.length), liens: [{ texte: 'Voir dans Maps', url: itineraireMaps(de, vers, 'transit') }], prix: null });
  const nuitAvant = (de, vers, x) => (x && c.date && !x.length && hs.veille?.length ? { id: 'veille', titre: 'La veille', texte: `Aucun bus n’arrive à temps le matin, mais il y en a la veille. Dormez près du départ.`, horaires: hs.veille.map(direHoraire), lignes: [], liens: [], prix: null } : null);
  if (!boucle && !sans) {
    const matin = place === 'arrivee', tr = nav ? route(nav) : `${(distance(a.coord, d.coord) / 1000).toFixed(0)} km à vol d'oiseau, bien plus par la route`, prix = nav ? prixTaxi(nav.km, n) : null, rdv = nav && matin ? Math.floor((k.limite - nav.minutes / 60 - .25) * 4) / 4 : null, vous = tu ? 'Tu finis' : 'Vous finissez';
    navette = { titre: matin ? 'Avant de marcher : rejoindre le départ' : 'Après la marche : revenir à la voiture', trajet: `${a.nom} → ${d.nom}`, matin, texte: `L'arrivée n'est pas au départ : ${tr}.`, quand: matin
      ? [`Le premier jour, il faut marcher au plus tard à ${heure(k.limite)} pour arriver avant la fin d’après-midi.`, rdv != null && (rdv >= 6.5 ? `Rendez-vous vers ${heure(rdv)} à ${a.nom}.` : `Il faudrait partir de ${a.nom} vers ${heure(Math.max(0, rdv))} : fais plutôt ce trajet la veille, et dors près du départ.`)].filter(Boolean).join(' ')
      : `Le dernier jour, arrivée à pied vers ${heure(k.fin)}. Prends le transport vers ${heure(k.fin + 1)} ou plus tard : une étape peut durer plus que prévu. Garde le numéro d’un taxi si le dernier bus est parti.`,
      conseil: matin ? `${vous} à la voiture, sans horaire à tenir.` : `${tu ? 'Tu pars' : 'Vous partez'} à pied dès le matin, mais il faut un transport à la fin. À l’arrivée, la voiture évite cette attente.` };
    const L = autour || {}, liste = hs.transfert; moyens.push(busVers('transfert', liste, a, d, `${matin ? 'premier' : 'dernier'} jour`, [{ ou: 'Ligne qui relie les deux', l: lignes(L.directes) }, { ou: `À ${a.nom}`, l: lignes(L.arrivee) }, { ou: `À ${d.nom}`, l: lignes(L.depart) }])); const veille = nuitAvant(a, d, matin ? liste : null); if (veille) moyens.push(veille);
    moyens.push({ id: 'taxi', titre: n > 4 ? 'Navette ou taxi minibus' : 'Navette ou taxi', texte: `${prix ? `Compte entre ${prix.bas} et ${prix.haut} € ${n > 1 ? `pour ${n}, soit ${Math.round(prix.bas / n)} à ${Math.round(prix.haut / n)} € par personne` : ''}. C’est une estimation : demande un devis.` : 'Demande un devis.'} Donne l’heure, le nombre de personnes et les sacs.`.replace(' .', '.'), horaires: [], lignes: [], taxis: L.taxis || [], liens: [{ texte: 'Trouver une navette ou un taxi', url: cherche(`navette randonneurs taxi ${a.nom} ${d.nom}`) }], prix: prix && Math.round((prix.bas + prix.haut) / 2 / n) });
    if (n >= 2) moyens.push({ id: 'deux', titre: 'Avec deux voitures', texte: `Dépose${tu ? '' : 'z'} tout le monde et les sacs au départ. Les deux conducteurs laissent une voiture à l’arrivée et reviennent avec l’autre${nav ? `, environ ${dureeRoute(nav.minutes * 2)} aller-retour. À refaire à la fin pour récupérer la voiture du départ` : ''}.`, horaires: [], lignes: [], liens: [], prix: null });
    actions.push(matin ? `Réserver la navette ou le taxi ${a.nom} → ${d.nom}, le matin du premier jour` : `Réserver la navette ou le taxi ${a.nom} → ${d.nom}, après la dernière étape`); lien('Trajet entre l’arrivée et le départ', itineraireMaps(a, d));
    const [x, y] = d.coord; if (t.pays === 'it' && x > 6.8 && x < 7.95 && y > 45.46 && y < 45.99) lien('Navetta Trekking, Vallée d’Aoste', 'https://www.navettatrekking.it/en', 'Transport de randonneurs à la demande. À contacter pour ta vallée et ton groupe.');
  }
  if (sans) {
    const L = autour || {}; if (nom) { moyens.push({ ...busVers('aller', hs.aller, nom, d, 'premier jour', [{ ou: `À ${d.nom}`, l: lignes([...(L.directes || []), ...(L.depart || [])]) }]), titre: `Aller : ${nom} → ${d.nom}` }); const veille = nuitAvant(nom, d, hs.aller); if (veille) moyens.push(veille); }
    moyens.push({ ...busVers('retour', hs.retour, a, nom || d, 'dernier jour', [{ ou: `À ${a.nom}`, l: lignes([...(L.directes || []), ...(L.arrivee || [])]) }]), titre: `Retour : ${a.nom} → ${nom || 'chez toi'}` });
    moyens.push({ id: 'taxi', titre: 'Le dernier bout en taxi', texte: 'Quand le car s’arrête dans la vallée, un taxi monte jusqu’au départ. Réserve-le la veille.', horaires: [], lignes: [], taxis: L.taxis || [], liens: [{ texte: 'Trouver un taxi', url: cherche(`taxi ${d.nom}`) }], prix: null });
    actions.push('Réserver le train ou le car, aller et retour', 'Vérifier le dernier bus du dernier jour');
  } else actions.push(`Vérifier le parking autorisé pour plusieurs nuits${boucle ? '' : ` à ${premier.nom}`}`);
  const retour = { titre: `Retour : depuis ${dernier.nom}`, texte: sans ? `Arrivée à pied vers ${heure(k.fin)} le dernier jour. Garde une heure de marge avant le car ou le train.` : boucle ? 'Tu finis à ton point de départ : la voiture t’attend.' : place === 'arrivee' ? 'La voiture est à l’arrivée : tu rentres directement.' : 'Une fois revenu à la voiture, tu rentres depuis le départ.' };
  lien('Itinéraire du retour', itineraireMaps(dernier, nom || d, sans ? 'transit' : 'driving'));
  return { place, vehicule: v, aller, navette, moyens, retour, actions, liens, kmAller, coutTransfert: moyens.find(x => x.id === 'taxi')?.prix ?? null, jourUn, jourFin };
}
// Les trajets par la route, cherchés une fois puis gardés avec le séjour.
export async function voyager(t, c) {
  const bout = placeDe(t, c) === 'arrivee', cle = `${c.depart}|${bout}`;
  if (t.voyage?.cle !== cle || t.voyage.manque) {
    const d = t.etapes[0].points[0], a = t.etapes.at(-1).points.at(-1), vers = bout ? a : d, avant = t.voyage, garde = avant?.navette || null, [lieu, navette] = await Promise.all([!c.depart ? null : avant?.ville?.nom === c.depart ? avant.ville : chercherLieu(c.depart).catch(() => null), garde || t.bilan.estBoucle || d.sansRoute ? garde : routeVoiture(a.coord, d.coord)]), ville = lieu && { nom: c.depart, coord: lieu.coord, pays: lieu.pays };
    // L'itinéraire de l'IGN s'arrête aux routes françaises : ailleurs, on dit que c'est une estimation.
    const aller = ville && ville.pays === 'fr' && t.pays === 'fr' ? await routeIgn(ville.coord, vers.coord) : null;
    t.voyage = { ...(avant?.autour ? { autour: avant.autour } : {}), heures: avant?.heures, cle, ville, aller, navette, manque: (!!c.depart && !ville) || (!t.bilan.estBoucle && !d.sansRoute && !navette) };
  }
  return trajet(t, c, { ...t.voyage, heures: heuresUtiles(t, c) });
}
const cleHeures = (t, c) => [placeDe(t, c), c.date, jourDe(t, t.etapes.length - 1), placeDe(t, c) === 'sans' ? c.depart : ''].join('|');
const heuresUtiles = (t, c) => t.voyage?.heures?.[cleHeures(t, c)]?.l || {};
// Des horaires pas encore publiés se redemandent le lendemain.
const lues = (t, c) => { const h = t.voyage?.heures?.[cleHeures(t, c)]; return !!h && (!h.l?.jusque || Date.now() - h.lu < 72e6); };
export const voyageComplet = (t, c) => !!t.voyage?.autour && (!c.date || lues(t, c)) || (t.bilan.estBoucle && placeDe(t, c) !== 'sans');
// Lignes, taxis et horaires du jour : cherchés quand on ouvre l'onglet, gardés pour le hors réseau. Une panne ne bloque pas le reste.
export async function completerVoyage(t, c) {
  await voyager(t, c); if (voyageComplet(t, c)) return { voyage: trajet(t, c, { ...t.voyage, heures: heuresUtiles(t, c) }), pannes: [] };
  const d = t.etapes[0].points[0], a = t.etapes.at(-1).points.at(-1), place = placeDe(t, c), k = heuresCles(t, c), pays = t.pays, pannes = [], j1 = dateDe(c, 0), jn = dateDe(c, jourDe(t, t.etapes.length - 1)), V = t.voyage, cle = cleHeures(t, c);
  const matin = async (de, vers) => { const l = await horaires(de, vers, { jour: j1, heure: k.limite, avant: true, pays }); return { l, veille: l.length ? [] : await horaires(de, vers, { jour: dateDe(c, -1), heure: 21, avant: true, pays }).catch(() => []) }; }, apres = (de, vers) => horaires(de, vers, { jour: jn, heure: k.fin + .75, pays });
  const chercher = async () => { if (!c.date || lues(t, c)) return; const r = {}, attendre = p => p.catch(e => { if (!e.jusque) throw e; r.jusque = e.jusque; });
    if (place === 'arrivee') { const m = await attendre(matin(a.coord, d.coord)); r.transfert = m?.l; r.veille = m?.veille; } else if (place === 'depart') r.transfert = await attendre(apres(a.coord, d.coord));
    else { const v = V.ville?.coord; if (v) { const [m, s] = await Promise.all([attendre(matin(v, d.coord)), attendre(apres(a.coord, v))]); r.aller = m?.l; r.veille = m?.veille; r.retour = s; } }
    V.heures = { ...V.heures, [cle]: { l: r, lu: Date.now() } }; };
  await Promise.all([V.autour ? null : lignesAutour(a.coord, d.coord).then(x => { V.autour = x; }).catch(() => pannes.push('lignes')), chercher().catch(() => pannes.push('horaires'))]);
  return { voyage: trajet(t, c, { ...V, heures: heuresUtiles(t, c) }), pannes, lu: V.heures?.[cle]?.lu };
}
// Coût de route par personne, aller-retour : carburant et péages estimés à 0,20 € du km et par voiture.
export const coutRoute = (km, n) => Math.round(km * 2 * .2 * vehicule(n).voitures / n / 5) * 5;
