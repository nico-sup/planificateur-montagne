// « Garder hors ligne » : tout le séjour sur le téléphone, vérifié morceau par morceau. On ne dit « prêt » que si c'est vrai.
import { completerVoyage } from './trajet.js';
import { gpsPossible } from './natif.js';
import { preparer } from './horsreseau.js';
import { garderPanorama } from './panorama-donnees.js';
import { ajouterJours, aujourdhui, commencer, enCours, jourEnCours, terminer, verifierApp } from './sejour.js';
import { refugesAppelables } from './urgence.js';
import { dureeSejour, etapeDuJour } from './calendrier.js';
import { installee, ios } from './installer.js';
import { dire, el, jourFr, km, nb, pc, picto } from './ui.js';
const jourHeure = t => new Date(t).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
// Ce qui empêche vraiment de partir sans réseau, et ce qui peut manquer sans gravité.
export const pretPour = x => !!x && !x.rates && x.app === true;
export function carteGarde({ t, s, c, sauver, detours, met, suivreIci, lancerJour, enMarche, redessiner, changerDate, installer, raconter }) {
  s.pret ||= {}; const cle = t.nom, i = s.props.indexOf(t), boite = el('section', { class: 'garde', id: 'garde', 'aria-label': 'Sans réseau' }); let encours = false;
  const lignes = x => [
    [x.app === true, 'L’application', x.app === true ? 'Elle s’ouvre en mode avion' : 'Incomplète : relance en Wi-Fi'],
    [true, 'Trace, étapes, plans B et détours', 'Avec le GPX et le PDF'],
    [!x.rates, 'Carte autour du parcours', x.rates ? `${x.rates} morceau${x.rates > 1 ? 'x' : ''} sur ${x.total} manque${x.rates > 1 ? 'nt' : ''}` : `Relief${x.ign ? ' et Plan IGN' : ', sans fond détaillé hors de France'}${x.mo >= 1 ? `, ${nb(x.mo)} Mo` : ''}`],
    [!!x.sommets, 'Le nom des sommets', x.sommets ? 'La vue avec la caméra marche sans réseau' : 'Service de cartes occupé : relance plus tard'],
    [!!x.meteo, 'Météo', x.meteo ? `Lue le ${jourHeure(x.meteo)}. Elle vieillit vite : relis-la dès que ça capte` : 'Pas lue : relance avec du réseau'],
    [x.trajets !== false, 'Trajets', x.trajets !== false ? 'Lignes et horaires trouvés' : 'Pas d’horaires en ligne pour l’instant'],
    [x.refuges > 0, 'Refuges et secours', x.refuges ? `${x.refuges} numéro${x.refuges > 1 ? 's' : ''} de refuge, et les secours` : 'Secours oui, mais aucun numéro de refuge connu : note-les'],
  ];
  async function garder() {
    if (encours) return; encours = true; const etat = el('p', { role: 'status' }), jauge = el('i'); boite.replaceChildren(el('div', { class: 'tete-garde' }, picto('telecharger', 24), el('div', {}, el('strong', {}, 'Je garde tout sur ton téléphone'), etat)), el('div', { class: 'jauge-garde' }, jauge)); const pas = (texte, p) => { etat.textContent = texte; jauge.style.width = `${Math.round(p * 100)}%`; };
    let x = { quand: Date.now(), total: 1, rates: 1 };
    try {
      pas('L’application…', .04); const app = await verifierApp(); pas('Plans B et détours…', .12); await Promise.resolve(detours?.pret()).catch(() => {});
      pas('Météo et trajets…', .2); const avant = Date.now(), [, voyage] = await Promise.all([met.charger(true).catch(() => {}), completerVoyage(t, c).catch(() => null)]);
      const noms = garderPanorama(t, s.id).catch(() => false), carte = await preparer(s, t, p => pas(`Carte : ${pc(p)}`, .25 + p * .65)); pas('Nom des sommets…', .93); const sommets = await noms; x = { ...carte, sommets, app: app.ok, meteo: t.meteo?.lu >= avant - 1000 ? t.meteo.lu : t.meteo?.lu || null, trajets: !!voyage && !voyage.pannes?.length, refuges: refugesAppelables(t).length };
    } catch { /* l'état incomplet est affiché tel quel */ }
    s.pret[cle] = x; await sauver(); encours = false; dessiner(true); dire(pretPour(x) ? 'Séjour prêt sans réseau' : 'Il manque des morceaux : relance en Wi-Fi');
  }
  const poser = (...l) => boite.replaceChildren(...l.filter(Boolean));
  function lancer() { const x = commencer(s, i); if (c.date !== x.debut) changerDate(x.debut); else redessiner('Bon séjour. L’app reste sur ce parcours'); }
  function dessiner(deplie = false) {
    const x = s.pret[cle], ec = enCours(), ici = ec?.id === s.id && ec.i === i, pret = pretPour(x), manque = x ? lignes(x).filter(l => !l[0]).length : 0;
    if (ici) {
      const n = jourEnCours(ec), j = etapeDuJour(t, n - 1), e = t.etapes[j];
      boite.className = 'garde encours'; poser(el('div', { class: 'tete-garde' }, picto('position', 24), el('div', {}, el('strong', {}, `Séjour en cours, jour ${n} sur ${ec.jours}`), e ? el('p', {}, `${e.points[0].nom} → ${e.points.at(-1).nom} : ${km(e.km)}\u00a0km, ${nb(e.dplus)}\u00a0m de montée.`) : null, el('p', { class: 'note' }, 'L’app reste sur ce séjour jusqu’au retour : pas de mise à jour, pas de déconnexion, rien ne s’efface.'))),
        el('div', { class: 'rang pleins' }, gpsPossible() && lancerJour ? el('button', { type: 'button', class: 'principal', id: 'lancer-encours', onclick: lancerJour }, enMarche?.()?.sejour === s.id ? 'Voir mon activité' : `Démarrer le jour ${j + 1}`) : null, gpsPossible() ? el('button', { type: 'button', class: 'second', id: 'reprendre', onclick: suivreIci }, 'Me guider') : null, el('button', { type: 'button', class: 'second', id: 'terminer', onclick: async () => { await terminer(); redessiner('Séjour terminé'); dire('Séjour terminé', 'Annuler', () => { commencer(s, i); redessiner('Le séjour continue'); }); } }, 'Terminer le séjour')),
        liste(x, deplie)); return;
    }
    // Le séjour a eu lieu et rien n'est noté : on le demande avant tout le reste.
    const passe = raconter && c.date && ajouterJours(c.date, dureeSejour(t) - 1) < aujourdhui() && !s.fait?.[t.nom] && !s.marche?.[t.nom];
    if (passe) { boite.className = 'garde pret'; poser(el('div', { class: 'tete-garde' }, picto('collection', 24), el('div', {}, el('strong', {}, 'Tu l’as marché ?'), el('p', {}, 'Dis quels jours tu as faits : ils comptent dans ta collection.'))), el('div', { class: 'rang pleins' }, el('button', { type: 'button', class: 'principal', id: 'raconter', onclick: raconter }, 'Noter ce que j’ai marché'), el('button', { type: 'button', class: 'second', id: 'garder-hors', onclick: garder }, 'Garder hors ligne'))); return; }
    boite.className = `garde${pret ? ' pret' : ''}`;
    poser(el('div', { class: 'tete-garde' }, picto(pret ? 'fiable' : 'telecharger', 24), el('div', {}, el('strong', {}, pret ? 'Prêt sans réseau' : x ? `Il manque ${manque} chose${manque > 1 ? 's' : ''}` : 'Emporte-le sans réseau'), el('p', {}, pret ? `Gardé sur ce téléphone le ${jourHeure(x.quand)}.` : x ? 'Relance en Wi-Fi avant de partir.' : 'Carte, étapes, plans B, météo et numéros, gardés sur ton téléphone. À faire en Wi-Fi avant de partir.'))),
      ios && !installee() ? el('p', { class: 'note' }, 'Sur iPhone, Safari peut effacer ce séjour après 7 jours sans l’ouvrir. Mets d’abord l’app sur ton écran d’accueil, et refais ta recherche depuis l’icône. ', el('button', { type: 'button', class: 'lien', onclick: installer }, 'Comment faire')) : null,
      el('div', { class: 'rang pleins' }, el('button', { type: 'button', class: pret ? 'second' : 'principal', id: 'garder-hors', onclick: garder }, pret ? 'Mettre à jour' : x ? 'Compléter' : 'Garder hors ligne'), x ? el('button', { type: 'button', class: pret ? 'principal' : 'second', id: 'commencer', onclick: lancer }, c.date && c.date > aujourdhui() ? 'Partir dès aujourd’hui' : 'Commencer le séjour') : null),
      pret && c.date && c.date > aujourdhui() ? el('p', { class: 'note' }, `Le séjour commencera tout seul le ${jourFr(c.date, false)}.`) : null, liste(x, deplie || (x && !pret)));
  }
  const liste = (x, ouvert) => (x ? el('details', { class: 'plus', open: !!ouvert }, el('summary', {}, 'Ce qui est gardé'), el('ul', { class: 'gardes' }, lignes(x).map(([ok, a, b]) => el('li', { class: ok ? 'ok' : 'non' }, el('strong', {}, a), el('small', {}, b))))) : null);
  dessiner(); return { boite, garder };
}
