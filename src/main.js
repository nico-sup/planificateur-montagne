import { arreterTerrain, suivre, surBoutonSommets, surBoutonUrgence } from './terrain-vue.js';
import { chargerTout, chargerZone, chercherLieu, chercherPartout, circuitsAutour, reglesAutour, suggerer, suggererPres } from './services.js';
import { classiques } from './classiques.js';
import { RAYON_CLASSIQUES } from './circuits.js';
import { ALLURES, allureSortie, boutonSorties, changerAllure, criteresSortie, listeSorties } from './classiques-vue.js';
import { ajouter as ajouterA, ecrirePassages, lieuTouche, lirePassages, trouverDans } from './passages.js';
import { altitudeDe } from './relief.js';
import { beaute, calme, etiqueter, plusHauts } from './classement.js';
import { classer, parJour, TRIS } from './tri.js';
import { barreTri } from './tri-vue.js';
import { ensoleiller, partSoleil, soleilConnu } from './ensoleillement.js';
import { comprendre } from './envies.js';
import { plansB } from './planb.js';
import { cheminsBis } from './bis.js';
import { basculer, preparerDuo } from './duo.js';
import { duoDuJour, joursDoubles, VERSIONS } from './duo-garde.js';
import { contourner, ligneDetour } from './doutes.js';
import { nomFichier, telecharger } from './export.js';
import { vuePortion } from './doutes-vue.js';
import { decouper, traits } from './sections.js';
import { lirePoint, preparer } from './recherche.js';
import { ACTIVITES, activiteDe, activitesDe, alerteDe, enSaison, limiteSaison, REGLAGES, TECHNIQUE } from './sac.js';
import { ditSaison, listeActivites, poserActivites } from './activites-vue.js';
import { aVerifier, vitesse } from './tente.js';
import { allure, arriveesPossibles, cadre, chercherLocal, chercherSansIA, controler, DEFAUT, ecarterInterdits, ECART_DPLUS, ECART_KM, journee, nettoyer, nommerLignes, rayon } from './planner.js';
import { concevoir, configurer, conso, Conversation, expliquer, MODELES, pret, rediger } from './ai.js';
import { choisirNuits } from './nuits-vue.js';
import { autresPour, changerLigne, rattacher, valide } from './autres.js';
import { listerAutres } from './autres-vue.js';
import { changerNuits, completsDe, nomPerime, nuitsApres, remplacer, signaler } from './complet.js';
import { ditChange, listerComplets } from './complet-vue.js';
import { appuiFerme } from './fiche-carte.js';
import { allerVoir, fermerCalques, quitterLieu, carte, cadrer, fermerPortion, choisirFond, cleIgn, curseur, dessiner, fondPays, montrerDoutes, montrerNotes, montrerPassages, plein, proposerPassage, surPassage, surTrace, jourSeul, montrerMoi, montrerParcouru } from './carte.js';
import { afficherFiche, alertes, caractere, enBref, envoyerGpx, hautProp, profil } from './fiche-vue.js';
import { ficheBase } from './fiche.js';
import { distance, duree, heures } from './geo.js';
import { gpsPossible, natif, suivreGps } from './natif.js'; import { ecouterNotifs, tenirNotifs } from './notifs-vue.js'; import { brancherRappels, ouvrirNotifications, reglerPossible, tenirRappels } from './rappels-vue.js';
import { surveiller } from './version.js';
import { aCommencer, aujourdhui, commencer, enCours as sejourEnCours, guidait, guider } from './sejour.js';
import { ouvrirUrgence, urgenceEnCours } from './urgence-vue.js';
import { NOM } from './nom.js';
import { saisonDe } from './saison.js';
import { memePlace } from './meme-place.js';
import { imagesSejour } from './apercu-vue.js';
import { designer, nomPays } from './surprise.js';
import { ecranSurprise, encours, noterEncours, vueNotreChoix } from './surprise-vue.js';
import { colsFranchis, refugesAutour, situerSpots, spotsSurTrace } from './spots.js';
import { accrocher, noterSecteur, TRIS_REFUGES } from './refuges.js';
import { carteRefuge, COMMENT, virgule } from './refuge-vue.js';
import { garder, lire as lireSejour, lister, oublier, recentes } from './stock.js';
import { enregistrer, enregistres, estEnregistre, nouvelle } from './enregistrer.js';
import { brancherLisible } from './lisible.js';
import { brancherTuto, proposerTuto } from './tuto.js';
import { couleurBarre, ouvrirThemes, vetir } from './themes-vue.js';
import { demanderLangue, ouvrirLangue } from './langue-vue.js'; import { enFrancais } from './langue.js'; import { ouvrirConditions, ouvrirConfidentialite } from './confidentialite-reglage.js';
import { installer, majInstaller } from './installer.js';
import { ouvrirAide } from './aide.js';
import { blocSauvegarde, brancherSauvegarde, oublierCles, veillerSauvegarde } from './sauvegarde-vue.js';
import { mesDonnees, reprendreDonnees, toutEffacer } from './donnees.js';
import { brancherOptions, deplier, majOptions, ouvrirReglage } from './options.js';
import { brancherCompte, dedans, monProfil, quitterCompte, verifierSession } from './compte-vue.js';
import { brancherPorte, fermee, laisserPorte, ouvrirPorte } from './porte.js';
import { niveauConseille } from './profil.js';
import { brancherGroupe, lienCourse, listerGroupes, suivreCourse, ouvrirGroupe, proposerVote, quitterDirect, rejoindre, reperer, reprendreGroupe, suivreProches } from './groupe-vue.js';
import { lireLien } from './groupe.js';
import { garderAcquis, noterPas, plierLibre } from './collection.js';
import { verser } from './activite.js';
import { doubler, fiche as ficheActivite, garderApart, lireApart, rassembler, retirer as retirerActivite } from './journal.js';
import { montrerActivite, montrerJournal, onglets } from './journal-vue.js';
import { allerMateriel, brancherMateriel, listerMateriel } from './materiel-vue.js';
import { blocRecus, brancherEnvoi, proposerEnvoi, relever } from './envoi-vue.js';
import { brancherModeration, verifierModeration } from './moderation-vue.js';
import { brancherPret, verifierPret } from './pret-vue.js';
import { brancherPublic, ouvrirProfil, ouvrirProfilDe } from './public-vue.js';
import { hautProfil, majHautProfil } from './profil-vue.js';
import { morceaux } from './activite.js';
import { abandonner, blocActivite, blocLibre, blocSalle, brancherActivite, changerTrace, demarrer as demarrerJour, ajouterGroupe, demarrerLibre, enMarche, guidee, noterGensLibre, reprendre } from './activite-vue.js';
import { aRecaler, avecRelief, bilanLibre, bilansLibres, corrigerType, TYPES } from './libre.js';
import { demanderType } from './type-vue.js';
import { jourDuCalendrier, jourPropose, tracePrevue } from './depart.js';
import { montrerDepart } from './depart-vue.js';
import { poserChoix } from './vote.js';
import { retenirType } from './libre.js';
import { brancherAjout, montrerAjout, ouvrirAjout } from './ajout-vue.js';
import { brancherTirer } from './tirer.js';
import { brancherDefi, carte as carteDefi, listerDefi, motDeFin, perimerDefi, synchroniser } from './defi-page.js';
import { activiteNeuve, brancherCollection, corrigerTimbres, listerCollection, majCollection, profilOuvert } from './collection-vue.js';
import { dispo } from './nuage.js';
import { cacher, oublierPartage, partage } from './partage.js';
import { groupeDe, partagerAvec } from './ensemble.js';
import { blocGens, brancherEnsemble, ditPartis, jourLance, partis, veiller } from './ensemble-vue.js';
import { ecranTrace } from './traceur-vue.js';
import { abonner, amiDe, etatAmi, brancherAmis, choisirAmis, listerAmis, retirerAppels, veillerAppels, veillerDemandes } from './amis-vue.js';
import { aRefaire } from './parcours.js';
import { boutonPublier, brancherFeed, veillerFeed, listerFeed, proposerPublier } from './feed-page.js';
import { boutonAvis, brancherAvis, ouvrirAvis, proposerAvis } from './avis-vue.js';
import { ecranParcours } from './parcours-vue.js';
import './trois-d.js';
import { ecranEntrainement } from './entrainement-vue.js';
import { $, dire, ecrire, el, jourFr, km, lireStock, nb, pc, picto } from './ui.js';
import L from 'leaflet';

// etat.s : le séjour affiché (critères, propositions, fiches), enregistré sur l'appareil à chaque changement.
const etat = { criteres: { ...DEFAUT }, zone: null, s: null, i: -1, conversation: new Conversation(), course: 0, vue: 'form' };
class Annule extends Error {}
const contexte = () => ({ date: etat.criteres.date, personnes: etat.criteres.personnes, pays: etat.s?.pays });

// ---- Écrans : le bouton retour du téléphone fonctionne, et un rechargement ne perd rien ----
const VUES = ['form', 'entrainement', 'tracer', 'surprise', 'massifs', 'attente', 'choix', 'fiche', 'demarrer', 'libre', 'sejours', 'activites', 'materiel', 'amis', 'activite', 'groupes', 'collection', 'defi', 'ajout', 'carte', 'feed', 'suivi'], lienSuivi = () => { const l = dispo && lireLien(location.hash); return l?.type === 'suivre' ? l : null; };
// Entré, ou pas : sans compte, seule la page de suivi des proches s'affiche. Une fois ouverte, l'app le reste jusqu'au prochain démarrage.
let entre = dedans();
// « Créer » garde un seul haut de page pour ses trois écrans : seul le contenu dessous change, en glissant du côté de l'onglet touché.
const TETE = ['form', 'surprise', 'entrainement'], CREER = [...TETE, 'tracer', 'massifs', 'attente'], partie = v => (CREER.includes(v) ? 'creer' : ['choix', 'fiche'].includes(v) ? etat.dans || '' : v);
function majTete(vue, avant) {
  $('tete-creer').hidden = !TETE.includes(vue); $('raccourcis').hidden = !TETE.includes(vue); $('modes').hidden = vue === 'entrainement'; if (!TETE.includes(vue)) return; if (vue === 'form') veillerFeed(); if (vue !== 'entrainement') etat.mode = vue;
  for (const [id, oui] of [['vers-sejour', vue !== 'entrainement'], ['ouvrir-entrainement', vue === 'entrainement'], ['fermer-surprise', vue !== 'surprise'], ['ouvrir-surprise', vue === 'surprise']]) $(id).setAttribute('aria-pressed', String(oui));
  if (!TETE.includes(avant) || avant === vue) return;
  for (const x of [$(`vue-${vue}`), ...(avant === 'entrainement' ? [$('modes')] : [])]) { x.classList.remove('glisse'); x.style.setProperty('--de', TETE.indexOf(vue) > TETE.indexOf(avant) ? '1' : '-1'); void x.offsetWidth; x.classList.add('glisse'); }
}
$('panneau').addEventListener('animationend', ev => { if (ev.animationName === 'glisse') ev.target.closest('.glisse')?.classList.remove('glisse'); });
// Le groupe en cours, tout en haut de l'accueil.
const majAccueil = () => { $('groupe-accueil').hidden = !TETE.includes(etat.vue) || !$('groupe-accueil').firstChild; };
const defilement = () => [scrollY, $('panneau').scrollTop];
// L'onglet « Profil » et ses pages.
const PROFIL = ['activites', 'activite', 'defi', 'ajout', 'materiel', 'amis', 'collection'], haut = k => () => hautProfil(k, allerRange);
function montrer(vue, historique = true) {
  if (!entre && vue !== 'suivi') { if (!fermee()) location.replace(location.pathname + location.search); return; }
  document.body.classList.toggle('invite', !entre); if (!entre && fermee()) laisserPorte();
  if (historique && vue !== etat.vue) history[vue === 'attente' || etat.vue === 'attente' ? 'replaceState' : 'pushState']({ vue }, '', vue === 'suivi' || !lienSuivi() ? undefined : location.pathname + location.search);
  // On quitte « Créer » pour un autre onglet : retenir l'endroit exact, pour y revenir d'un appui.
  const avant = etat.vue, de = partie(avant), vers = partie(vue), surPlace = avant !== vue && TETE.includes(avant) && TETE.includes(vue); if (de === 'creer' && vers !== 'creer') etat.lieu = { vue: avant, id: etat.s?.id, i: etat.i, vu: etat.vu, onglet: afficherFiche.onglet, c: lire(), fini: fini(), haut: defilement() }; else if (vers === 'creer') etat.lieu = null; etat.dans = vers;
  if (PROFIL.includes(vue) && !PROFIL.includes(avant)) etat.avantProfil = { vue: avant, dans: de && ['choix', 'fiche'].includes(avant) ? de : '', id: etat.s?.id, haut: defilement() };
  quitterLieu(); if (vue !== 'libre') quitterLibre(); etat.vue = vue; document.body.dataset.vue = vue; delete document.body.dataset.salle; if (vue !== 'tracer') traceur.quitter(); if (vue !== 'carte') itineraires.quitter(); $('passage-carte').placeholder = vue === 'form' ? 'Chercher un sommet, un village…' : 'Passer par un col, un lac…'; $('passage-carte').setAttribute('aria-label', vue === 'form' ? 'Chercher un lieu sur la carte' : 'Ajouter un point de passage'); for (const v of VUES) $(`vue-${v}`).hidden = v !== vue; majTete(vue, avant); majAccueil();
  $('retour').hidden = ['form', 'entrainement', 'surprise', 'attente', 'demarrer', 'sejours', 'activites', 'materiel', 'amis', 'groupes', 'collection', 'carte', 'feed'].includes(vue); for (const [id, v] of [['ouvrir-creer', 'form'], ['ouvrir-carte', 'carte'], ['ouvrir-demarrer', 'demarrer'], ['ouvrir-sejours', 'sejours'], ['ouvrir-groupes', 'groupes'], ['ouvrir-profil', 'profil'], ['ouvrir-feed', 'feed']]) { if (v === (vers === 'creer' ? 'form' : PROFIL.includes(vue) ? 'profil' : vue === 'libre' ? 'demarrer' : vue)) $(id).setAttribute('aria-current', 'page'); else $(id).removeAttribute('aria-current'); } if (['activites', 'materiel', 'amis', 'collection'].includes(vue)) profilOuvert(); $('erreur').hidden = true; arreterTerrain(); quitterDirect(); montrerParcouru(null); plein(false); curseur.remove(); if (!surPlace) { $('panneau').scrollTop = 0; scrollTo(0, 0); } noter(); marquer();
  if (vue === 'attente') { noterFini(false); $('reprendre-recherche').hidden = true; } else if (['choix', 'fiche'].includes(vue)) { if (!etat.s?.traceur) noterFini(true); } else if (vue === 'form' && fini()) repartir();
}
// Droit à ce que le groupe se partage, quelle que soit la page d'où l'on vient.
function allerAuSac() { $('o6')?.click(); const b = $('sac-commun'); if (!b) return; const p = $('panneau'), l = getComputedStyle(p).overflowY === 'auto', h = l ? p.getBoundingClientRect().top : document.querySelector('.haut').getBoundingClientRect().bottom; (l ? p : window).scrollBy(0, b.getBoundingClientRect().top - (document.querySelector('.rubrique')?.offsetHeight || 0) - h - 12); }
const noter = () => ecrire(localStorage, 'pm-ou', JSON.stringify({ vue: etat.vue, id: etat.s?.id ?? null, i: etat.i, dans: etat.dans, seuls: etat.seuls === etat.s?.id }));
// Retour ferme d'abord la carte en plein écran, sans quitter la page.
addEventListener('popstate', ev => { if (fermee()) return; if (document.body.classList.contains('avec-3d')) { module3d?.fermer3d(); return; } const v = ev.state?.vue; if (document.body.classList.contains('carte-pleine')) { plein(false); dortoir.finCarte(); history.pushState({ vue: etat.vue }, ''); return; } etat.course++; aller((v === 'choix' && !etat.s) || (v === 'fiche' && !(etat.i >= 0)) || (v === 'suivi' && !lienSuivi()) || !v || v === 'attente' ? 'form' : v); });
function aller(v) { montrer(v, false); if (v === 'choix') montrerChoix(false); if (v === 'fiche') montrerFiche(false); if (v === 'entrainement') { dessiner(null); majEntrainement(); } if (v === 'tracer') { dessiner(null); traceur.entrer(false); } if (v === 'carte') { dessiner(null); itineraires.entrer(); } if (v === 'surprise') { dessiner(null); surpriseVue.preparer(); } if (v === 'massifs') { dessiner(null); surpriseVue.lister(); } if (v === 'sejours') listerSejours(); if (v === 'defi') listerDefi(); if (v === 'ajout') { dessiner(null); montrerAjout(); } if (v === 'feed') { dessiner(null); listerFeed(); } if (v === 'activites') { dessiner(null); listerActivites(); } if (v === 'materiel') { dessiner(null); listerMateriel(); } if (v === 'amis') { dessiner(null); listerAmis(); } if (v === 'activite') voirActivite(etat.activite, false); if (v === 'demarrer') { dessiner(null); preparerDepart(); } if (v === 'libre') { if (enMarche()?.libre) allerLibre(false); else { history.replaceState({ vue: 'demarrer' }, ''); aller('demarrer'); } } if (v === 'groupes') { dessiner(null); listerGroupes(); } if (v === 'collection') { dessiner(null); listerCollection(); } if (v === 'suivi') { dessiner(null); suivreProches(lienSuivi()); } if (v === 'form') { dessiner(null); marquer(); } }
$('retour').append(picto('retour', 24)); $('ouvrir-reglages').prepend(picto('reglages')); $('reprendre-recherche').prepend(picto('historique', 20)); $('ouvrir-sejours').prepend(picto('historique')); $('ouvrir-groupes').prepend(picto('groupe')); $('ouvrir-creer').prepend(picto('col')); $('ouvrir-carte').prepend(picto('carte')); $('ouvrir-feed').prepend(picto('feed')); $('ouvrir-demarrer').firstChild.append(picto('depart', 26)); $('sur-carte').append(picto('carte')); $('arrivee-carte').append(picto('carte')); $('passage-sur-carte').append(picto('carte')); $('ouvrir-passage').append(picto('passage')); $('vider').prepend(picto('vider', 22)); $('s-ete').prepend(picto('soleil', 28)); $('s-hiver').prepend(picto('neige', 28));
$('retour').addEventListener('click', () => { const v = etat.vue === 'fiche' ? (etat.s?.traceur ? 'entrainement' : 'choix') : etat.vue === 'tracer' || (etat.vue === 'choix' && etat.s?.classique) ? 'entrainement' : etat.vue === 'choix' && etat.s?.surprise ? 'massifs' : etat.vue === 'massifs' ? 'surprise' : ['activite', 'defi', 'ajout'].includes(etat.vue) ? 'activites' : 'form'; history.replaceState({ vue: v }, ''); aller(v); });
// Un second appui sur « Profil » le referme : on retrouve l'écran d'avant, à la même hauteur.
function quitterProfil() {
  const x = etat.avantProfil; if (!x || ['attente', 'activite', 'suivi'].includes(x.vue)) return allerForm(); if (CREER.includes(x.vue) || x.dans === 'creer') return $('ouvrir-creer').click();
  etat.course++; if (['choix', 'fiche'].includes(x.vue)) { if (etat.s?.id !== x.id) return allerForm(); etat.dans = x.dans; }
  montrer(x.vue); aller(x.vue); requestAnimationFrame(() => { scrollTo(0, x.haut[0]); $('panneau').scrollTop = x.haut[1]; });
}
function allerForm() { etat.course++; montrer('form'); dessiner(null); marquer(); }
for (const id of ['accueil', 'fermer-surprise']) $(id).addEventListener('click', ev => { ev.preventDefault(); if (id === 'accueil' || etat.vue !== 'form') allerForm(); });
$('vers-sejour').addEventListener('click', () => { if (etat.vue !== 'entrainement') return; if (etat.mode === 'surprise') { etat.course++; surpriseVue.ouvrir(); } else allerForm(); });
// « Créer » depuis un autre onglet : la recherche, ses résultats ou le séjour ouvert, là où on les avait laissés. Un second appui repart du début.
$('ouvrir-creer').addEventListener('click', async () => {
  const l = etat.lieu; if (!l || partie(etat.vue) === 'creer' || (l.vue === etat.vue && l.id === etat.s?.id)) return allerForm(); const moi = ++etat.course;
  if (['choix', 'fiche'].includes(l.vue)) {
    const s = await lireSejour(l.id); if (moi !== etat.course) return; if (!s?.props?.length) return allerForm();
    etat.dans = 'creer'; if (l.vue === 'fiche') { afficherFiche.onglet = l.onglet; afficherFiche.garde = true; } await ouvrir(l.id, l.vue === 'fiche' ? l.i : -1); if (l.vue === 'choix' && etat.s.props[l.vu]) voir(l.vu);
  } else {
    // Un séjour ouvert entre-temps a rempli le formulaire avec ses propres réglages : on remet ceux de la personne.
    if (!l.fini) { noterFini(false); etat.criteres = nettoyer(l.c); remplir(etat.criteres); brouillon(); }
    if (l.vue === 'attente') { $('annuler').click(); return; } if (l.vue === 'form') allerForm(); else { montrer(l.vue); aller(l.vue); }
  }
  if (moi === etat.course || l.vue === 'form') { scrollTo(0, l.haut[0]); $('panneau').scrollTop = l.haut[1]; }
});

// ---- Choix du secteur sur la carte ----
const form = $('criteres'), repere = L.circleMarker([0, 0], { radius: 10, color: '#1c2b23', weight: 3, fillColor: '#ffd95e', fillOpacity: 1, interactive: false }), repereFin = L.circleMarker([0, 0], { radius: 10, color: '#fff', weight: 3, fillColor: '#1c2b23', fillOpacity: 1, interactive: false });
// La carte place le départ, puis des points de passage. L'arrivée se choisit avec son bouton.
let pointe = 'zone'; const coordDe = (champ, point) => { const m = form.elements[champ].value.match(/^(-?\d+\.\d+), (-?\d+\.\d+)$/); if (m) return [+m[1], +m[2]]; const p = lirePoint({ [champ]: form.elements[champ].value.trim(), [point]: form.elements[point].value }, champ, point); return p ? [p.coord[1], p.coord[0]] : null; };
function pointer(champ, dit) { if (champ !== 'nuit') dortoir.finCarte(); pointe = ['zone', 'arrivee', 'nuit'].includes(champ) ? champ : 'passage'; $('aide-carte').textContent = dit || { zone: 'Touche la carte pour choisir ton départ', passage: 'Touche la carte pour ajouter un passage', arrivee: 'Touche la carte pour choisir l’arrivée' }[pointe]; for (const x of $('viser').querySelectorAll('input')) x.checked = x.value === pointe; marquer(); }
function enTraversee() { if (form.elements.forme.value !== 'traversee') { form.elements.forme.value = 'traversee'; dire('Parcours réglé sur Traversée'); } }
function marquer() { const v = etat.vue === 'form'; for (const [champ, point, r] of [['zone', 'point', repere], ['arrivee', 'pointArrivee', repereFin]]) { const p = v && coordDe(champ, point); if (p) r.setLatLng(p).addTo(carte); else r.remove(); }
  $('valider-point').hidden = !(v && (form.elements.zone.value || form.elements.arrivee.value || form.elements.passages.value)); majPassages(); dortoir.maj(); majSorties(); }
// Un lieu écrit : ses sorties d'un jour sont à un appui, sans remplir le reste.
function majSorties() { const nom = form.elements.zone.value.trim(), b = $('sorties-ici'), vu = nom.length > 2 && !/^-?\d/.test(nom) ? nom : ''; if (b.dataset.nom === vu) return; b.dataset.nom = vu; b.hidden = !vu; b.replaceChildren(...(vu ? [boutonSorties(vu, () => { let p = null; try { p = JSON.parse(form.elements.point.value); } catch { /* texte libre */ } sortiesIci(p?.nom === nom && p.coord ? p : { nom }); })] : [])); }
carte.on('click', ev => { fermerCalques(); quitterLieu(); if (fermerPortion()) return; if (etat.vue === 'choix' || etat.vue === 'fiche') return appuiFerme() ? null : nommerPoint(ev.latlng.wrap()).then(proposerPassage); if (etat.vue !== 'form') return; if (pointe === 'nuit') return nommerPoint(ev.latlng.wrap()).then(l => { if (pointe === 'nuit') dortoir.touche(l); }); if (pointe === 'passage') return nommerPoint(ev.latlng.wrap()).then(ajouterPassage); const fin = pointe === 'arrivee'; form.elements[pointe].value = `${ev.latlng.lat.toFixed(4)}, ${ev.latlng.wrap().lng.toFixed(4)}`; form.elements[fin ? 'pointArrivee' : 'point'].value = ''; if (fin) enTraversee(); brouillon(); pointer('passage', `${fin ? 'Arrivée choisie' : 'Départ choisi'}. Touche où tu veux passer`); });
$('sur-carte').addEventListener('click', () => { pointer('zone'); plein(true); }); $('arrivee-carte').addEventListener('click', () => { pointer('arrivee'); plein(true); }); $('passage-sur-carte').addEventListener('click', () => { deplier($('passage-form')); pointer('passage'); plein(true); }); $('ouvrir-passage').addEventListener('click', () => { plein(true); $('passage-carte').focus(); }); $('viser').addEventListener('change', ev => pointer(ev.target.value)); $('valider-point').addEventListener('click', () => { plein(false); if (pointe === 'nuit') pointer('passage'); });

// ---- Nuits choisies : le refuge de chaque soir ----
const dortoir = choisirNuits({ lire: () => lire(), ecrire: v => { form.elements.nuits.value = v; brouillon(); }, visible: () => etat.vue === 'form', zone: () => etat.zone, bouts: () => { const a = coordDe('zone', 'point'), b = coordDe('arrivee', 'pointArrivee'); return { depart: a && [a[1], a[0]], arrivee: b && [b[1], b[0]] }; }, pointer: n => pointer('nuit', `Touche un refuge pour la nuit ${n}`), finPointer: () => { pointe = 'passage'; pointer('passage'); plein(false); } });

// ---- Points de passage : cherchés par leur nom, ou touchés sur la carte ----
const passages = () => lirePassages(form.elements.passages.value), centre = () => { const p = coordDe('zone', 'point'); return p ? [p[1], p[0]] : etat.s && etat.vue !== 'form' ? etat.s.depart?.coord || etat.s.coord : null; };
async function nommerPoint({ lng, lat }) { const coord = [+lng.toFixed(5), +lat.toFixed(5)], l = lieuTouche(coord, etat.zone); if (l) return l; const z = await Promise.race([altitudeDe(coord), new Promise(r => setTimeout(r, 1500, null))]); return { nom: z > 0 ? `Point à ${nb(z)} m` : 'Point sur la carte', coord, type: 'point' }; }
function poserPassages(l) { form.elements.passages.value = ecrirePassages(l); majPassages(); brouillon(); }
function ajouterPassage(p) { const avant = passages(), { liste, refus } = ajouterA(avant, p); if (refus) return dire(refus); poserPassages(liste); dire(`Passage ajouté : ${liste.at(-1).nom}`, 'Annuler', () => poserPassages(avant)); }
function retirerPassage(i) { const avant = passages(); poserPassages(avant.filter((_, j) => j !== i)); dire(`Passage retiré : ${avant[i].nom}`, 'Annuler', () => poserPassages(avant)); }
function majPassages() {
  const l = passages(), trace = etat.vue === 'choix' || etat.vue === 'fiche'; montrerPassages(trace || etat.vue === 'form' ? l : [], retirerPassage);
  $('liste-passages').replaceChildren(...l.map((p, i) => el('li', {}, el('b', {}, String(i + 1)), el('span', {}, p.nom), el('button', { type: 'button', class: 'rond', 'aria-label': `Retirer ${p.nom}`, onclick: () => retirerPassage(i) }, picto('fermer', 18))))); $('liste-passages').hidden = $('note-passages').hidden = !l.length;
  // Sur un séjour déjà tracé, rien ne change tant qu'on n'a pas demandé le nouveau calcul.
  const change = trace && etat.s && ecrirePassages(l) !== (etat.s.criteres.passages || ''); $('recalcul').hidden = !change; if (change) $('recalcul-texte').textContent = l.length ? `Passer par ${l.map(p => p.nom).join(', ')}` : 'Sans point de passage';
}
surPassage(p => ajouterPassage({ nom: p.nom, coord: p.coord, type: p.type }));
$('recalculer').addEventListener('click', () => { const p = form.elements.passages.value; etat.criteres = nettoyer({ ...etat.s.criteres, passages: p }); remplir(etat.criteres); chercher(); });

// ---- Remise à zéro : tout le formulaire, avec retour possible. Les séjours enregistrés et les réglages ne bougent pas ----
// Un séjour a été montré : l'accueil suivant repart de zéro, même après une page rechargée. L'ancienne recherche se reprend d'un appui.
const noterFini = oui => ecrire(localStorage, 'pm-fini', oui ? '1' : null), fini = () => lireStock(localStorage, 'pm-fini') === '1';
// Ce qui ne change guère d'un séjour à l'autre : l'activité, la saison, les gens, les nuits et le niveau. Le lieu, les jours, la date et tout réglage technique se redemandent.
function habitudes(c) {
  if (!c?.saison || !c.activite) return {}; const { saison: s, activite: a, personnes, mode } = c, n = niveauxDe(a, s), [, bas, haut, d, r] = n.find(x => !c.kmTotal && x[1] === +c.kmMin && x[2] === +c.kmMax) || n[1];
  return { saison: s, activite: a, personnes, mode, kmMin: bas, kmMax: haut, rythme: +r, dplusMin: Math.round(d * .3 / 50) * 50, dplusMax: Math.round(d * 1.3 / 50) * 50, ...REGLAGES[a], ...(s === 'hiver' ? { sac: 2 } : {}) };
}
function repartir() {
  noterFini(false); const avant = lire(), rendre = surpriseVue.remettre(); vierge(habitudes(avant)); const b = $('reprendre-recherche'); b.hidden = false; b.lastChild.textContent = `Reprendre ma dernière recherche${avant.zone && !/^-?\d/.test(avant.zone) ? ` : ${avant.zone}` : ''}`;
  b.onclick = () => { b.hidden = true; rendre(); etat.criteres = avant; remplir(avant); brouillon(); marquer(); $('zone').focus({ preventScroll: true }); };
}
function vierge(garde = {}) { etat.criteres = nettoyer(garde); remplir(etat.criteres); pointer('zone'); brouillon(); for (const x of [barreDepart, barreArrivee, barrePassage, barreCarte]) x.fermer(); }
function vider() { const avant = lire(); vierge(); $('erreur').hidden = true; dire('Recherche réinitialisée', 'Annuler', () => { etat.criteres = avant; remplir(avant); brouillon(); }); }
$('vider').addEventListener('click', () => { vider(); $('panneau').scrollTop = 0; scrollTo(0, 0); });

// ---- Formulaire ----
// Nom, km minimum et maximum par jour, montée, rythme : un point de départ, que les curseurs affinent.
const NIVEAUX = { balade: [['Très facile', 3, 8, 250, '3.2'], ['Facile', 5, 12, 450, '3.2'], ['Soutenue', 7, 16, 650, '4']], trail: [['Découverte', 11, 24, 1000, '5.5'], ['Sportif', 16, 34, 1700, '7'], ['Très sportif', 22, 47, 2500, '8.5']], trailHiver: [['Découverte', 7, 15, 600, '5.5'], ['Sportif', 10, 22, 1000, '7'], ['Très sportif', 15, 31, 1500, '8.5']], ete: [['Tranquille', 6, 14, 700, '3.2'], ['Sportif', 10, 21, 1000, '4'], ['Très sportif', 13, 28, 1500, '5.5']], hiver: [['Tranquille', 4, 9, 400, '3.2'], ['Sportif', 6, 14, 700, '4'], ['Très sportif', 9, 20, 1000, '5.5']] };
const IDEES = { ete: ['Valgrisenche', 'Maljasset', 'Ceillac', 'Bonneval-sur-Arc'], hiver: ['Névache', 'Les Contamines-Montjoie', 'Saint-Véran', 'Autrans'] };
const activite = () => form.elements.activite?.value, niveauxDe = (a, s) => (s === 'hiver' && NIVEAUX[`${a}Hiver`]) || NIVEAUX[a] || NIVEAUX[s], niveaux = () => niveauxDe(activite(), saison());
const saison = () => (form.elements.saison.value === 'hiver' ? 'hiver' : 'ete');
memePlace($('activites'), ['ete', 'hiver'].map(listeActivites));
function habiller() {
  const s = saison(); document.body.dataset.saison = s; couleurBarre();
  poserActivites($('activites'), $('sans-sejour'), s, enSaison(activite(), s) ? activite() : activitesDe(s)[0], { passer: passerA, carte: k => { itineraires.choisirActivite(k); $('ouvrir-carte').click(); } });
  $('champ-technique').hidden = s === 'hiver' || !TECHNIQUE[activite()] || activite() === 'ferrata'; if ($('champ-technique').hidden) form.elements.technique.value = 'false'; direTechnique();
  $('mode-tente').disabled = s === 'hiver';
  $('limite').textContent = limiteSaison(activite(), s) || ''; $('limite').hidden = !limiteSaison(activite(), s);
  $('niveaux').replaceChildren(...niveaux().map(([n, a, b], i) => el('label', {}, el('input', { type: 'radio', name: 'niveau', value: i }), el('span', {}, n, el('small', {}, `${a} à ${b} km`)))));
  $('idees').replaceChildren(...(gpsPossible() ? [el('button', { type: 'button', id: 'pres-de-moi', onclick: presDeMoi }, picto('position', 18), 'Près de moi')] : []), ...IDEES[s].map(z => el('button', { type: 'button', onclick: () => { form.elements.zone.value = z; form.elements.point.value = ''; marquer(); brouillon(); } }, z)));
}
// Une activité de l'autre saison : la saison change avec elle.
function passerA(s, k) { const cocher = x => { x.checked = true; x.dispatchEvent(new Event('input', { bubbles: true })); }; cocher(form.querySelector(`[name=saison][value=${s}]`)); const x = form.querySelector(`[name=activite][value=${k}]`); cocher(x); x.focus({ preventScroll: true }); dire(ditSaison(s, k)); }
// La position ne sert qu'à remplir le départ : elle reste sur l'appareil, sauf pour demander les sentiers du secteur.
function presDeMoi() {
  const b = $('pres-de-moi'); b.disabled = true; let fini = false, arret = () => {}; const finir = t => { if (fini) return; fini = true; setTimeout(() => arret(), 0); b.disabled = false; if (t) dire(t); };
  arret = suivreGps(p => { if (fini) return; const coord = [+p.coords.longitude.toFixed(5), +p.coords.latitude.toFixed(5)]; form.elements.zone.value = 'Ma position'; form.elements.point.value = JSON.stringify({ nom: 'Ma position', coord }); carte.setView([coord[1], coord[0]], 11, { animate: false }); marquer(); brouillon(); finir('Départ : là où tu es'); }, e => finir(e.code === 1 ? 'Autorise la position dans les réglages du téléphone, ou écris un lieu' : 'Position introuvable. Écris un lieu, ou touche la carte')); setTimeout(() => finir('Position introuvable. Écris un lieu, ou touche la carte'), 20000);
}
function appliquerNiveau(i) { const [, a, b, d, r] = niveaux()[i]; form.elements.kmMin.value = a; form.elements.kmMax.value = b; form.elements.rythme.value = r; if (form.elements.denivele.value !== 'true') { form.elements.dplusMin.value = Math.round(d * .3 / 50) * 50; form.elements.dplusMax.value = Math.round(d * 1.3 / 50) * 50; } }
// Km souhaités pour tout le séjour : ils donnent la fourchette de chaque jour. Toucher à cette fourchette les efface, le dernier réglage gagne.
let avaitTotal = false;
function majTotal() {
  const c = lire(), coche = [...form.elements.niveau].findIndex(x => x.checked), n = $('total-note'); if (c.kmTotal) { form.elements.kmMin.value = c.kmMin; form.elements.kmMax.value = c.kmMax; } else if (avaitTotal) appliquerNiveau(coche < 0 ? 1 : coche); avaitTotal = !!c.kmTotal; n.hidden = !c.kmTotal; if (!c.kmTotal) return;
  const j = c.kmTotal / c.jours, h = duree(j, allure(c).montee, vitesse(c)), trop = h > journee(c), km = Math.round(j); n.className = trop ? 'alerte' : 'note';
  n.textContent = trop ? `${km} km par jour, c’est trop à ton rythme : environ ${heures(h)} de marche. Ajoute des jours, ou baisse les km.` : c.jours > 1 ? `Soit environ ${km} km par jour, et ${heures(h)} de marche. Les jours peuvent être inégaux.` : `Environ ${heures(h)} de marche.`;
}
// Avec une distance totale, la fourchette ne dit plus le niveau : c'est la vitesse de marche qui le dit.
function majNiveau() { majTotal(); const total = avaitTotal, coche = [...form.elements.niveau].findIndex(x => x.checked), garde = total && niveaux()[coche]?.[4] === form.elements.rythme.value ? coche : niveaux().findIndex(x => x[4] === form.elements.rythme.value); niveaux().forEach(([, a, b, , r], i) => { form.elements.niveau[i].checked = total ? i === garde : +form.elements.kmMin.value === a && +form.elements.kmMax.value === b && form.elements.rythme.value === r; }); $('budget-lu').textContent = `${nb(form.elements.budget.value)} €`; majDplus(); majKm(); }

// ---- Distance par jour : deux curseurs sur la même ligne, de 0 à 100 km ----
const ligneKm = $('fourchette'), kmMin = form.elements.kmMin, kmMax = form.elements.kmMax;
function majKm(qui) {
  let a = +kmMin.value, b = +kmMax.value; if (b - a < ECART_KM) { if (qui === kmMax) { b = Math.max(ECART_KM, b); a = b - ECART_KM; } else { a = Math.min(100 - ECART_KM, a); b = a + ECART_KM; } kmMin.value = a; kmMax.value = b; }
  ligneKm.style.setProperty('--a', a); ligneKm.style.setProperty('--b', b); $('km-lu').textContent = `${a} à ${b} km`; for (const x of [kmMin, kmMax]) x.setAttribute('aria-valuetext', `${x.value} kilomètres`);
  // Ce que ça donne en heures de marche, montée comprise. Au-delà d'une journée, l'app ne suit pas : elle le dit ici plutôt qu'après la recherche.
  const c = lire(), v = vitesse(c), montee = allure(c).montee, court = duree(a, montee * a / b, v), long = duree(b, montee, v), limite = journee(c), trop = court > limite;
  $('km-note').className = trop ? 'alerte' : 'note';
  $('km-note').textContent = trop ? `À ton rythme, même ${a} km font ${heures(court)} de marche. Baisse le minimum, ou choisis une vitesse plus rapide plus bas.` : long > limite ? `Compte ${heures(court)} de marche pour une petite journée. Les longues s’arrêtent à ${limite} h, vers ${Math.round(allure(c).max)} km à ton rythme. Pour aller plus loin, choisis une vitesse plus rapide plus bas.` : `Compte ${heures(court)} à ${heures(long)} de marche par jour, sans les pauses. Les jours peuvent être inégaux.`;
}
// Au doigt : on prend le curseur le plus proche, et un défilement de la page ne change rien.
function glisser(ligne, bas, haut, ecart) {
  let g = null; const T = 30, fin = +bas.max, pas = +bas.step, val = x => { const r = ligne.getBoundingClientRect(); return (x - r.left - T / 2) / (r.width - T) * fin; };
  const poser = (qui, v) => { qui.value = Math.round(Math.min(fin, Math.max(0, v)) / pas) * pas; if (qui === bas) bas.value = Math.min(+bas.value, +haut.value - ecart); else haut.value = Math.max(+haut.value, +bas.value + ecart); qui.dispatchEvent(new Event('input', { bubbles: true })); };
  const choisir = (v, sens) => { const da = Math.abs(v - bas.value), db = Math.abs(v - haut.value); return Math.abs(da - db) < fin * .03 ? (sens < 0 ? bas : haut) : da < db ? bas : haut; };
  ligne.addEventListener('pointerdown', ev => { if (ev.button) return; g = { x: ev.clientX, v: val(ev.clientX), qui: null }; ligne.setPointerCapture(ev.pointerId); });
  ligne.addEventListener('pointermove', ev => { if (!g) return; const dx = ev.clientX - g.x; if (!g.qui) { if (Math.abs(dx) < 4) return; g.qui = choisir(g.v, dx); g.de = +g.qui.value; g.qui.focus({ preventScroll: true }); } poser(g.qui, g.de + val(ev.clientX) - g.v); });
  ligne.addEventListener('pointerup', () => { if (g && !g.qui) { const q = choisir(g.v, g.v - (+bas.value + +haut.value) / 2); q.focus({ preventScroll: true }); if (Math.abs(g.v - q.value) > fin * .03) poser(q, g.v); } g = null; });
  ligne.addEventListener('pointercancel', () => { g = null; });
}
// Dénivelé par jour : en option. Éteint, il ne limite pas la recherche.
const dplusMin = form.elements.dplusMin, dplusMax = form.elements.dplusMax;
function majDplus(qui) {
  let a = +dplusMin.value, b = +dplusMax.value; const E = ECART_DPLUS; if (b - a < E) { if (qui === dplusMax) { b = Math.max(E, b); a = b - E; } else { a = Math.min(3000 - E, a); b = a + E; } dplusMin.value = a; dplusMax.value = b; }
  const actif = form.elements.denivele.value === 'true', l = $('fourchette-dplus'); $('dplus-reglage').hidden = !actif; l.style.setProperty('--a', a / 30); l.style.setProperty('--b', b / 30); $('dplus-lu').textContent = actif ? `${nb(a)} à ${nb(b)} m` : ''; for (const x of [dplusMin, dplusMax]) x.setAttribute('aria-valuetext', `${x.value} mètres`);
}
glisser(ligneKm, kmMin, kmMax, ECART_KM); glisser($('fourchette-dplus'), dplusMin, dplusMax, ECART_DPLUS);
// Le nom du niveau et de l'activité, puis ce que vaudraient les lignes sans rien changer.
const nomNiveau = c => niveauxDe(c.activite, c.saison).find(([, a, b, , r]) => a === c.kmMin && b === c.kmMax && +r === +c.rythme)?.[0] || (c.kmTotal ? [...form.elements.niveau].map((x, i) => x.checked && niveaux()[i][0]).find(Boolean) : undefined), avecNoms = c => ({ ...c, nomActivite: ACTIVITES[c.activite]?.nom, nomNiveau: nomNiveau(c) });
const deBase = s => { const [, kmMin, kmMax, , rythme] = NIVEAUX[s][1]; return nettoyer({ saison: s, activite: Object.keys(ACTIVITES).find(k => ACTIVITES[k].saison === s), kmMin, kmMax, rythme: +rythme, sac: s === 'hiver' ? 2 : 3 }); };
// Ce que « Du terrain technique » va chercher, avec la difficulté choisie juste au-dessus.
function direTechnique() { const t5 = +form.elements.sac.value >= 5; $('technique-dit').textContent = { rando: t5 ? 'Des passages T5, escalade facile' : 'Des sentiers T4, avec les mains par endroits', trail: t5 ? 'Des passages T5, escalade facile' : 'Des sentiers T3 et T4', alpi: 'Des passages T5, escalade facile' }[activite()] || ''; }
const resumer = c => (direTechnique(), majOptions(avecNoms(c), avecNoms(deBase(c.saison))));
const brouillon = () => { const c = lire(); ecrire(localStorage, 'pm-criteres', JSON.stringify(c)); resumer(c); };
form.addEventListener('input', ev => {
  const n = ev.target.name;
  if (n === 'saison') { const avant = [...form.elements.niveau].findIndex(x => x.checked), h = saison() === 'hiver'; habiller(); appliquerNiveau(avant < 0 ? 1 : avant); form.elements.sac.value = h ? 2 : 3; if (h && form.elements.mode.value === 'tente') form.elements.mode.value = 'refuge'; }
  if (n === 'activite') { const a = activite(); habiller(); appliquerNiveau(1); for (const [k, v] of Object.entries(REGLAGES[a])) form.elements[k].value = String(v); if (saison() === 'hiver') form.elements.sac.value = 2; }
  if (n === 'technique') { const t5 = ev.target.value === 'true' && form.elements.sac.value === '5'; for (const [k, v] of Object.entries((ev.target.value === 'true' ? TECHNIQUE : REGLAGES)[activite()] || {})) form.elements[k].value = String(v); if (t5) form.elements.sac.value = '5'; }
  // Choisir T4 ou T5, c'est vouloir en trouver : sans cela, le niveau n'est qu'un plafond et les séjours se ressemblent. « Non » reste possible ensuite.
  if (n === 'sac') { const s = +ev.target.value; if (/^(rando|trail)$/.test(activite())) form.elements.technique.value = String(s >= 4); else if (activite() === 'alpi' && s < 5) form.elements.technique.value = 'false'; }
  if (n === 'ferrataDure' && ev.target.value === 'true') form.elements.eviterFerrata.value = 'false'; if (n === 'eviterFerrata' && ev.target.value === 'true') form.elements.ferrataDure.value = 'false';
  if (n === 'niveau') appliquerNiveau(ev.target.value); if (n === 'zone') { form.elements.point.value = ''; marquer(); barreDepart.proposer(); }
  if (n === 'passage') barrePassage.proposer();
  if (n === 'arrivee') { form.elements.pointArrivee.value = ''; if (ev.target.value.trim()) enTraversee(); marquer(); barreArrivee.proposer(); }
  if (n === 'forme' && ev.target.value !== 'traversee' && form.elements.arrivee.value) { const avant = [form.elements.arrivee.value, form.elements.pointArrivee.value]; form.elements.arrivee.value = form.elements.pointArrivee.value = ''; marquer(); dire('Arrivée retirée', 'Annuler', () => { [form.elements.arrivee.value, form.elements.pointArrivee.value] = avant; form.elements.forme.value = 'traversee'; marquer(); brouillon(); }); }
  if (n === 'kmMin' || n === 'kmMax') { form.elements.kmTotal.value = ''; avaitTotal = false; majKm(ev.target); } if (n === 'dplusMin' || n === 'dplusMax') majDplus(ev.target); if (n === 'notes') montrerCompris(); if (['jours', 'mode', 'saison'].includes(n)) dortoir.maj(); majNiveau(); brouillon();
});
// Premier appui sur + ou − : on part de ce que donnent déjà le niveau et le nombre de jours.
const kmDepart = () => { const c = lire(); return Math.round(allure(c).ref * c.jours / 5) * 5; };
for (const b of form.querySelectorAll('[data-pas]')) b.addEventListener('click', () => { const i = b.parentElement.querySelector('input'); i.value = Math.min(+i.max, Math.max(+i.min, (+i.value || (i.name === 'kmTotal' ? kmDepart() : 0)) + +b.dataset.pas)); dortoir.maj(); majNiveau(); brouillon(); });
function remplir(c) { form.elements.saison.value = c.saison; habiller(); if (form.elements.activite) { form.elements.activite.value = c.activite; habiller(); } for (const [k, v] of Object.entries(c)) { const ch = form.elements[k]; if (!ch) continue; if (k === 'rythme') ch.value = [...ch.options].map(o => o.value).sort((a, b) => Math.abs(a - v) - Math.abs(b - v))[0]; else ch.value = String(v); } majNiveau(); pointer(form.elements.zone.value ? 'passage' : 'zone'); montrerCompris(); resumer(lire()); }
function lire() { const c = {}; for (const k of Object.keys(DEFAUT)) c[k] = form.elements[k].value.trim(); return nettoyer(c); }
function erreur(e) { console.error(e); $('erreur').textContent = expliquer(e); $('erreur').hidden = false; $('erreur').scrollIntoView({ block: 'center' }); }
form.addEventListener('submit', ev => { ev.preventDefault(); barreDepart.fermer(); barreArrivee.fermer(); barrePassage.fermer(); chercher(); });

// ---- Entraînement : les sorties d'un jour, trouvées autour d'un lieu ou tracées point par point ----
async function majEntrainement() { entrainement.maj(traceur.enRoute()); entrainement.maj(traceur.enRoute(), (await lister()).filter(s => s.classique).length); }
function allerEntrainement() { etat.course++; montrer('entrainement'); dessiner(null); return majEntrainement(); }
function allerTracer() { etat.course++; const c = coordDe('zone', 'point'); montrer('tracer'); dessiner(null); traceur.entrer(true, c && [c[1], c[0]]); }
// Une seule lecture de la position, arrêtée dès qu'elle arrive.
function maPosition(faire) {
  let fini = false, arret = () => {}; const finir = t => { if (fini) return; fini = true; setTimeout(() => arret(), 0); if (t) dire(t); }; dire('Je cherche ta position…');
  arret = suivreGps(p => { if (fini) return; finir(); faire([+p.coords.longitude.toFixed(5), +p.coords.latitude.toFixed(5)]); }, e => finir(e.code === 1 ? 'Autorise la position dans les réglages du téléphone, ou écris un lieu' : 'Position introuvable. Écris un lieu, ou touche la carte')); setTimeout(() => finir('Position introuvable. Écris un lieu, ou touche la carte'), 20000);
}
const chercheur = pres => (champ, sugg, choisi) => { const b = barre(champ, sugg, {}, choisi, pres, null, () => true); champ.addEventListener('input', () => b.proposer()); champ.addEventListener('keydown', ev => { if (ev.key === 'Enter' && !ev.defaultPrevented) sugg.querySelector('li[role=option]')?.click(); }); };
const traceur = ecranTrace({ chercher: chercheur(() => vue()), ici: maPosition, voir: () => { montrer('tracer'); dessiner(null); traceur.entrer(false); }, finir: ouvrirTrace });
const entrainement = ecranEntrainement({ chercher: chercheur(() => null), sorties: x => sortiesIci(x), tracer: allerTracer, enregistrees: () => allerRange('sorties'), pres: gpsPossible() ? () => maPosition(coord => sortiesIci({ nom: 'Ma position', coord })) : null, demarrer: type => { if (enMarche()) return allerActivite(); retenirType(type); demarrerLibre(type); if (enMarche()) allerLibre(); }, carte: type => { itineraires.choisirActivite(type); $('ouvrir-carte').click(); } });
// ---- « Carte » : itinéraires partagés et circuits connus ----
const refaireParcours = (trace, nom) => { etat.course++; montrer('tracer'); dessiner(null); traceur.charger(trace, nom); };
const itineraires = ecranParcours({ chercher: chercheur(() => null), refaire: refaireParcours, abonner: pseudo => (dispo ? abonner(pseudo) : null), profil: dispo ? ouvrirProfilDe : null,
  depart: async () => { const s = (await lister())[0] || (await recentes())[0]; return s?.coord || s?.props?.[0]?.etapes[0].coords[0].slice(0, 2) || [6.87, 45.92]; } });
$('ouvrir-carte').addEventListener('click', () => { etat.course++; montrer('carte'); dessiner(null); itineraires.entrer(); });
function noterItineraire(s, i) { const t = s.props[i]; ouvrirAvis({ nom: t.nom, activite: activiteDe(s.criteres), jours: t.etapes.length, dplus: t.bilan.dplus, lignes: t.etapes.map(e => e.coords) }, t.monAvis, async avis => { t.monAvis = avis; enregistrer(s, i); await garder(s); itineraires.oublier(avis.parcours && t.etapes[0].coords, activiteDe(s.criteres)); compter(); if (etat.vue === 'fiche' && etat.s === s) { afficherFiche.garde = true; montrerFiche(false, true); } }); }
// Ce qu'on sait de plus sur une activité, écrit aux deux endroits où elle est gardée.
async function marquerActivite(a, plus) { const s = a.present ? await sejourDe(a) : null, x = s && (s.activites?.[a.nom] || []).find(y => y.id === a.id); if (x) { Object.assign(x, plus); await garder(s); } await garderApart({ ...a, x: { ...(x || a.x), ...plus } }); if (etat.vue === 'activite' && etat.activite === a.id) voirActivite(a.id, false); }
async function noterActivite(a, note = 0) {
  // La montée partagée est la même que celle de l'activité : affinée avec le relief d'abord.
  if (aRecaler(a.x)) { const x = await avecRelief(a.x); if (x) { a = { ...a, x }; await garderApart(a); } }
  const s = a.present ? await sejourDe(a) : null, l = morceaux(a.x); ouvrirAvis({ nom: a.nom, activite: a.x.type || (s ? activiteDe(s.criteres) : 'rando'), jours: a.x.etapes?.length || 1, dplus: a.x.dplus, lignes: l }, a.x.monAvis || { note }, async avis => {
    const x = s && (s.activites?.[a.nom] || []).find(y => y.id === a.id); if (x) { x.monAvis = avis; await garder(s); } await garderApart({ ...a, x: { ...(x || a.x), monAvis: avis } }); itineraires.oublier(avis.parcours && l.flat(), a.x.type || (s ? activiteDe(s.criteres) : 'rando')); if (etat.vue === 'activite' && etat.activite === a.id) voirActivite(a.id, false);
  });
}
$('ouvrir-entrainement').addEventListener('click', () => { if (etat.vue !== 'entrainement') allerEntrainement(); });
// Déjà marchée, partagée ou en cours : l'ancienne sortie reste, le nouveau tracé en fait une autre.
async function ouvrirTrace(p, trace, c, id, depart) {
  const vieux = id && await lireSejour(id), libre = vieux?.traceur && !vieux.groupe && !vieux.fait && !Object.values(vieux.activites || {}).some(l => l.length) && !Object.keys(vieux.marche || {}).length && sejourEnCours()?.id !== id && enMarche()?.sejour !== id;
  for (const e of p.etapes) { e.sections = decouper(e, [], [], false); e.traits = traits(e, false); } p.autour = []; if (libre && vieux.props[0].garde) p.garde = true;
  const o = p.etapes[0].points[0], base = { classique: true, traceur: trace, nom: depart?.nom || p.nom, versNom: null, secteur: { coord: o.coord, rayonKm: RAYON_CLASSIQUES }, depart: null, arrivee: null, compris: null, ignores: [], envies: null, criteres: c, pays: p.pays, coord: o.coord, avis: [], props: [p], refuges: [], fiches: {} };
  etat.s = libre ? { ...vieux, ...base, pret: undefined, criteres: { ...c, date: vieux.criteres.date } } : nouvelle({ id: Date.now(), ...base }); etat.i = 0; etat.zone = null; etat.criteres = etat.s.criteres; if (p.pays) fondPays(p.pays); await sauver(); montrerFiche(); return etat.s.id;
}

// ---- Barres de recherche, départ et arrivée : des lieux proposés pendant la frappe ----
function barre(champ, sugg, point, choisi, pres = () => null, proche = null, libre = () => false) {
  let demande = null, attente = 0, choix = [], vise = -1; const id = i => `${sugg.id}-${i}`;
  const fermer = () => { clearTimeout(attente); demande?.abort(); sugg.hidden = true; vise = -1; champ.setAttribute('aria-expanded', 'false'); champ.removeAttribute('aria-activedescendant'); };
  const prendre = x => { if (x.partout) return partout(x.partout); champ.value = x.nom; point.value = JSON.stringify({ nom: x.nom, coord: x.coord.map(v => +v.toFixed(5)), pays: x.pays, type: x.type }); fermer(); choisi(x); marquer(); brouillon(); };
  function montrerListe(l, t, monde = false) {
    const garde = choix[vise]; choix = [...l, ...(monde || t.length < 3 ? [] : [{ partout: t }])]; vise = garde ? choix.findIndex(x => x.nom && x.nom === garde.nom && x.detail === garde.detail) : -1;
    sugg.replaceChildren(...(l.length || !monde ? [] : [el('li', { class: 'vide-sugg' }, proche && !libre() ? 'Aucun lieu trouvé près du départ. Tu peux aussi toucher la carte.' : 'Aucun lieu trouvé. Écris le nom en entier, ou touche la carte.')]), ...choix.map((x, i) => el('li', { role: 'option', id: id(i), class: x.partout ? 'partout' : null, 'aria-selected': String(i === vise), onpointerdown: ev => ev.preventDefault(), onclick: () => prendre(x) }, picto(x.partout ? 'carte' : x.type === 'gare' ? 'lieu' : x.type, 20), x.partout ? el('span', {}, el('strong', {}, `Chercher « ${x.partout} » dans le monde entier`)) : el('span', {}, el('strong', {}, x.nom), el('small', {}, x.detail)))));
    sugg.hidden = !sugg.children.length; champ.setAttribute('aria-expanded', String(!!choix.length));
  }
  async function partout(t) {
    demande?.abort(); demande = null; const li = sugg.querySelector('.partout strong'); if (li) li.textContent = 'Recherche dans le monde entier…'; let l = [];
    try { l = await chercherPartout(t); } catch { if (li) li.textContent = 'Recherche impossible pour le moment. Réessaie.'; return; } if (champ.value.trim() === t) montrerListe(l, t, true);
  }
  const viser = i => { vise = (i + choix.length) % choix.length; [...sugg.children].forEach((li, j) => li.setAttribute('aria-selected', String(j === vise))); champ.setAttribute('aria-activedescendant', id(vise)); sugg.children[vise].scrollIntoView({ block: 'nearest' }); };
  function proposer() {
    clearTimeout(attente); demande?.abort(); const t = champ.value.trim(); if (t.length < 2 || /^-?\d/.test(t)) return fermer();
    attente = setTimeout(async () => { const ici = demande = new AbortController(), actuel = () => ici === demande && champ.value.trim() === t && document.activeElement === champ; setTimeout(() => ici.abort(), 6000); let l = []; try { l = proche && !libre() && pres() ? await proche(t, ici.signal, x => { if (actuel() && x.length) montrerListe(x, t, true); }) : await suggerer(t, ici.signal, pres(), x => { if (actuel()) montrerListe(x, t, !!proche && !libre()); }); } catch { l = []; } if (actuel()) montrerListe(l, t, !!proche && !libre()); }, 220);
  }
  champ.addEventListener('keydown', ev => { if (proche && ev.key === 'Enter') { ev.preventDefault(); if (!sugg.hidden && choix.length) prendre(choix[Math.max(0, vise)]); return; } if (sugg.hidden || !choix.length) return; if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); viser(vise + (ev.key === 'ArrowDown' ? 1 : vise < 0 ? 0 : -1)); } else if (ev.key === 'Enter' && vise >= 0) { ev.preventDefault(); prendre(choix[vise]); } else if (ev.key === 'Escape') { ev.preventDefault(); fermer(); } });
  // Sur téléphone, le clavier cache le bas de l'écran : le champ remonte pour laisser voir les propositions.
  champ.addEventListener('focus', () => { if (!libre()) pointer(champ.name); if (matchMedia('(max-width:639px)').matches) setTimeout(() => champ.closest('.champ')?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }), 60); });
  champ.addEventListener('blur', () => setTimeout(fermer, 150));
  return { fermer, proposer };
}
const barreDepart = barre($('zone'), $('suggestions'), form.elements.point, x => carte.setView([x.coord[1], x.coord[0]], 11, { animate: false }));
const barreArrivee = barre($('arrivee'), $('suggestions-arrivee'), form.elements.pointArrivee, () => enTraversee(), () => lirePoint(lire())?.coord || null);
const autour = async (t, signal, partiel) => { const c = centre(), la = trouverDans(etat.zone, t, c); partiel(la); let l = []; try { l = await suggererPres(t, signal, c); } catch (e) { if (!la.length) throw e; } return [...la, ...l.filter(x => !la.some(y => distance(x.coord, y.coord) < 400 && x.type === y.type))].slice(0, 8); };
const passer = champ => x => { champ.value = ''; ajouterPassage(x); if (!champ.closest('.champ')) { champ.blur(); carte.setView([x.coord[1], x.coord[0]], Math.max(12, carte.getZoom()), { animate: false }); } };
const barrePassage = barre($('passage-form'), $('suggestions-passage'), {}, passer($('passage-form')), centre, autour), passerCarte = passer($('passage-carte'));
// En créant l'itinéraire, la barre de la carte cherche partout, en commençant par ce qu'on regarde. Sur un séjour tracé, elle ajoute un passage proche.
const enCreation = () => etat.vue === 'form', vue = () => { const c = carte.getCenter().wrap(); return [c.lng, c.lat]; };
const placer = (champ, point, suite) => x => { form.elements[champ].value = x.nom; form.elements[point].value = JSON.stringify({ nom: x.nom, coord: x.coord.map(v => +v.toFixed(5)), pays: x.pays, type: x.type }); suite(); brouillon(); pointer('passage', `${champ === 'zone' ? 'Départ choisi' : 'Arrivée choisie'}. Touche où tu veux passer`); };
const montrerLieu = x => { const c = $('passage-carte'); c.value = ''; c.blur(); allerVoir(x, [['Départ', placer('zone', 'point', () => {})], ['Passage', ajouterPassage], ['Arrivée', placer('arrivee', 'pointArrivee', enTraversee)], ['Sorties d’un jour ici', y => { plein(false); sortiesIci(y); }]]); };
const barreCarte = barre($('passage-carte'), $('suggestions-carte'), {}, x => (enCreation() ? montrerLieu : passerCarte)(x), () => (enCreation() ? vue() : centre()), autour, enCreation);
$('passage-carte').addEventListener('input', () => barreCarte.proposer());
// Ce que l'app a compris de la description, avant même de chercher.
function montrerCompris() { const e = comprendre(form.elements.notes.value), l = [...e.nuits.map(x => `Nuit ${x.n} : ${x.nom}`), ...e.lieux.map(x => (x.nuit ? `Dormir : ${x.nom}` : x.nom)), e.alt && `Passer à ${nb(e.alt)} m`, e.altMax && `Rester sous ${nb(e.altMax)} m`, e.depart && `Départ : ${e.depart}`, e.arrivee && `Arrivée : ${e.arrivee}`, ...e.refus.map(x => `Éviter : ${x.nom}`), ...e.genres.map(g => ({ lac: 'Des lacs', cascade: 'Des cascades', 'point de vue': 'Des points de vue', sommet: 'Des sommets', col: 'Des cols' }[g] || g)), e.calme && 'Peu de monde'].filter(Boolean); $('compris').replaceChildren(...l.map(x => el('li', {}, x[0].toUpperCase() + x.slice(1)))); $('compris').hidden = !l.length; }

// ---- L'app choisit : un pays, des jours, une période (src/surprise-vue.js) ----
const surpriseVue = ecranSurprise({ niveaux: niveauxDe, carte: k => { itineraires.choisirActivite(k); $('ouvrir-carte').click(); }, lire: () => lire(), niveau: () => Math.max(0, [...form.elements.niveau].findIndex(x => x.checked)), ouvrir: v => { dessiner(null); montrer(v); }, tracer: (c, choisi) => { remplir(nettoyer({ ...c, depart: form.elements.depart.value, budget: form.elements.budget.value })); return chercher(0, choisi); }, erreur });

// ---- Recherche ----
function progres(phase, texte, part) { [...$('etapes-attente').children].forEach((li, i) => { li.className = i < phase ? 'fait' : i === phase ? 'encours' : ''; }); $('etat').textContent = texte; $('jauge').style.width = `${part}%`; }
function enrichir(p, zone, pays, hiver) { for (const e of p.etapes) { e.sections = decouper(e, zone.lieux, zone.spots || [], hiver); if (e.segments) e.traits = traits(e, hiver); } p.pays = pays; p.lu = zone.lu; p.spots = spotsSurTrace(p.etapes, zone.spots || []); p.autour = refugesAutour(p, zone.lieux); p.cols = colsFranchis(p.etapes, zone.lieux); return situerSpots(p, zone.lieux); }
// D'où l'on part, et où l'on dort : de quoi choisir sans ouvrir la fiche.
function resumeTrajet(p, coord) {
  const a = p.etapes[0].points[0], fin = p.etapes.at(-1).points.at(-1), nuits = p.etapes.slice(0, -1).map(e => e.points.at(-1).nom), d = coord && a.coord ? distance(a.coord, coord) / 1000 : 0;
  return el('dl', { class: 'trajet' }, [['Départ', `${a.nom}${d >= 1.5 ? `, à ${km(d)} km du lieu demandé` : ''}`], p.bilan.estBoucle ? null : ['Arrivée', fin.nom], nuits.length ? [nuits.length > 1 ? 'Nuits' : 'Nuit', nuits.length > 6 ? `${nuits.slice(0, 5).join(', ')} et ${nuits.length - 5} autres` : nuits.join(', ')] : null, aVerifier(p) ? ['Tente', `règle à vérifier pour ${aVerifier(p)} nuit${aVerifier(p) > 1 ? 's' : ''}`] : null].filter(Boolean).map(([k, v]) => el('div', {}, el('dt', {}, k), el('dd', {}, v))));
}
// Entre des refuges choisis, les propositions ne changent que par leurs lignes : on dit par où passe chaque jour.
const lignesDuJour = p => (p.etapes.some(e => e.par?.length) ? el('ol', { class: 'lignes-jour' }, p.etapes.slice(0, 8).map((e, i) => el('li', {}, el('b', {}, `J${i + 1}`), el('span', {}, `${km(e.km)} km${e.par?.length ? `, par ${e.par.length > 1 ? `${e.par.slice(0, -1).join(', ')} et ${e.par.at(-1)}` : e.par[0]}` : ''}`)))) : null);
// Un nom parlant : le plus haut col franchi, s'il n'est pas déjà pris par une autre proposition.
function nommer(props) { const pris = new Set(); for (const p of props) { const c = [...p.cols].sort((a, b) => b.alt - a.alt).find(x => !pris.has(x.nom)); if (c) { pris.add(c.nom); p.nom = `${p.bilan.estBoucle ? 'Boucle' : 'Traversée'} ${/^(col|colle|passo|pas|pass)\b/i.test(c.nom) ? 'du' : 'par'} ${c.nom}`; } const n = [...new Set(p.etapes.slice(0, -1).map(e => e.points.at(-1).nom))]; if (n.length) p.accroche = `Nuit${n.length > 1 ? 's' : ''} : ${n.slice(0, 5).join(', ')}${n.length > 5 ? ` et ${n.length - 5} autres` : ''}.`; } }
// Le réseau complet est chargé une fois, puis tout se calcule sur l'appareil. Sans lui, on repasse par le serveur BRouter, plus lent.
async function chargerSecteur({ coord, rayonKm }, suivre) { try { return await chargerTout(coord, rayonKm, suivre); } catch (e) { if (e instanceof Annule) throw e; console.warn('Réseau local indisponible', e); return chargerZone(coord, rayonKm); } }
const SECTEUR_LARGE = 20; // km
// Une page rechargée en plein calcul (mémoire du téléphone, onglet fermé) reprend seule, en version allégée. Deux fois au plus, pour ne jamais tourner en rond.
async function chercher(reprise, choisi = null) {
  const tour = Number.isInteger(reprise) ? reprise : 0; let ecran = null, fini = false; ecrire(localStorage, 'pm-reprise', String(tour)); noterEncours(choisi);
  const c = etat.criteres = lire(); remplir(c); brouillon();
  if (!c.zone && !comprendre(c.notes).depart) { const z = form.elements.zone; z.setAttribute('aria-invalid', 'true'); const m = $('zone-manque'), fini = () => { z.removeAttribute('aria-invalid'); z.removeAttribute('aria-describedby'); m.hidden = true; }; z.setAttribute('aria-describedby', 'zone-manque'); z.addEventListener('input', fini, { once: true }); m.textContent = 'Dis d’abord où tu veux partir : écris un lieu, ou touche la carte.'; m.hidden = false; z.focus({ preventScroll: true }); z.closest('.ou').scrollIntoView({ block: 'center' }); return; }
  $('zone-manque').hidden = true; form.elements.zone.removeAttribute('aria-invalid');
  detours.pour = null; const moi = ++etat.course, garde = () => { if (moi !== etat.course) throw new Annule(); }, t0 = performance.now();
  navigator.wakeLock?.request('screen').then(v => { if (fini) v.release(); else ecran = v; }).catch(() => {}); // l'écran reste allumé pendant le calcul
  try {
    dessiner(null); repere.remove(); repereFin.remove(); montrer('attente'); $('titre-attente').textContent = choisi ? `Direction : ${choisi.massif}` : 'On trace ton séjour'; $('duree').textContent = c.jours > 10 ? 'Séjour long : 1 à 2 minutes la première fois, quelques secondes ensuite.' : 'En général 10 à 40 secondes la première fois, quelques secondes ensuite sur le même secteur.';
    progres(0, 'Recherche du lieu', 4); const pre = await preparer(c, t => { garde(); progres(0, t, 7); }), { lieu, envies } = pre; garde();
    const reel = c.date ? saisonDe(c.date, lieu.coord[1]) : c.saison; fondPays(lieu.pays); carte.setView([lieu.coord[1], lieu.coord[0]], 11, { animate: false });
    let part = 12, zone = await chargerSecteur(pre.secteur, t => { garde(); progres(0, t, part = Math.min(52, part + 9)); }); garde(); etat.zone = zone; zone.pays = lieu.pays; zone.depart = pre.depart; zone.arrivee = pre.arrivee;
    const avis = [...(alerteDe(c) ? [alerteDe(c)] : []), ...(zone.avertissements || [])]; if (pre.arrivee) { const l = arriveesPossibles(zone, c), d = Math.min(...l.map(a => distance(a.coord, pre.arrivee.coord))); if (l.length && d > 3000) avis.push(`Aucun accès par la route à moins de ${Math.floor(d / 1000)} km de « ${pre.arrivee.nom} » sur la carte : l’arrivée se fait au plus proche.`); } if (reel !== c.saison) avis.push(`Ta date tombe ${reel === 'hiver' ? 'en hiver' : 'hors de l’hiver'} dans cette région, mais la recherche est en mode ${c.saison === 'hiver' ? 'hiver' : 'été'}.`);
    let props, compris = null;
    if (zone.reseau) {
      const calculer = z => chercherLocal(z, c, t => { garde(); const m = t.match(/(\d+) sur (\d+)/); progres(1, t, m ? 62 + m[1] / m[2] * 26 : 58); }, pre.voulu ? envies : null); let rate = null;
      try { props = await calculer(zone); } catch (e) { if (e instanceof Annule || e.constructor !== Error || c.rayonKm) throw e; rate = e; } garde();
      // Peu de séjours : le secteur s'élargit tout seul. Si les serveurs de cartes traînent, on garde ce qu'on a.
      let tard = false; if (!tour && !c.rayonKm && pre.secteur.rayonKm < SECTEUR_LARGE && (rate || (props.length < 5 && !zone.nuits?.size))) try {
        progres(1, `${rate ? 'Rien' : 'Peu de séjours'} tout près : j’élargis la recherche`, 60); const z = await Promise.race([chargerTout(pre.secteur.coord, SECTEUR_LARGE, () => { garde(); if (tard) throw new Error('trop long'); }), new Promise(r => setTimeout(() => { tard = true; r(); }, 30000))]); garde();
        if (z?.reseau) { z.pays = lieu.pays; z.depart = zone.depart; z.arrivee = zone.arrivee; const l = await calculer(z); garde(); if (rate || l.length > props.length) { zone = etat.zone = z; props = l; rate = null; } }
      } catch (e) { if (e instanceof Annule) throw e; console.warn('Secteur élargi indisponible', e); garde(); }
      if (rate) throw rate; if (props.envies?.some(x => x.type === 'activite')) {
        const x = props.envies.find(v => v.type === 'activite'), tient = p => p.envies?.some(v => v.type === 'activite' && v.ok), l = props.filter(tient);
        // Choisi par l'app : un séjour sans via ferrata ni terrain alpin n'est pas montré sous ce nom. Choisi à la main : il reste, et c'est dit.
        if (choisi && !l.length) throw new Error('Aucun séjour ne tient cette activité avec tes critères'); if (choisi) props = Object.assign(l, { envies: props.envies, mesurees: props.mesurees, compares: props.compares }); else if (!l.length) avis.push(`${x.nom} : ${x.raison || 'aucun passage ne tient dans tes jours et tes distances'}. ${c.technique ? 'Ces séjours restent donc plus faciles que demandé' : 'Ces séjours sont donc des randonnées'}.`);
      }
      compris = props.envies?.filter(x => x.type !== 'activite') || null; if (compris && !compris.length) compris = null; for (const x of envies.refus) if (x.introuvable) avis.push(`« ${x.nom} » est introuvable sur la carte : l’app ne peut pas garantir de l’éviter. Vérifie le tracé.`);
      const bilan = [props.mesurees, props.compares]; progres(2, 'Second contrôle des passages équipés, glaciers et altitudes', 92); await new Promise(r => setTimeout(r));
      const l = []; for (let i = 0; i < props.length; i += 3) { l.push(...await Promise.all(props.slice(i, i + 3).map(p => controler(p, zone, c, lieu.pays === 'fr')))); garde(); } props = ecarterInterdits(l); [props.mesurees, props.compares] = bilan;
      progres(2, 'Plans B, jour par jour', 96); await new Promise(r => setTimeout(r)); for (const p of props) p.planB = plansB(p, zone, c); etiqueter(props);
    } else { avis.push('Le réseau de sentiers complet n’a pas pu être chargé : calcul plus lent, par un serveur public, et fiabilité du chemin non mesurée.'); $('duree').textContent = 'Calcul par un serveur public : compte 2 à 5 minutes. Garde la page ouverte.'; if (pre.voulu) avis.push('Sans le réseau complet, la description n’est pas prise en compte.'); props = await chercherSansIA(zone, c, t => { garde(); const n = +(t.match(/(\d+) étape/)?.[1] || 0); progres(1, t, 55 + n * 40 / Math.max(24, c.jours * 4)); }); garde(); }
    if (c.kmTotal && !props.some(p => Math.abs(p.bilan.km - c.kmTotal) <= c.kmTotal * .15)) { const p = props.reduce((a, b) => (Math.abs(b.bilan.km - c.kmTotal) < Math.abs(a.bilan.km - c.kmTotal) ? b : a)); avis.push(`Aucun séjour d’environ ${nb(c.kmTotal)} km ici avec tes critères. Le plus proche fait ${Math.round(p.bilan.km)} km.`); }
    if (zone.reseau) nommerLignes(props, zone); for (const p of props) { enrichir(p, zone, lieu.pays, c.saison === 'hiver'); await new Promise(r => setTimeout(r)); } nommer(props); if (zone.relief) await ensoleiller(props, c, zone.relief).catch(e => console.warn('Ensoleillement non calculé', e)); garde();
    const notes = c.mode === 'tente' ? [] : noterSecteur(zone, c); accrocher(props, notes); if (choisi) props = designer(props); const refuges = accrocher(props, notes).slice(0, 40);
    if (c.saison === 'hiver' && props.every(p => !(p.bilan.partHaute > .3))) avis.push('Ici, en hiver, les accès aux refuges traversent souvent des pentes de 30° et plus, que l’app écarte. Il ne reste que des lignes basses. Essaie un massif plus doux, comme le Queyras, la Clarée ou le Vercors.');
    etat.s = nouvelle({ id: Date.now(), ...(choisi ? { surprise: choisi } : {}), nom: /^-?\d+\./.test(c.zone) || !c.zone ? lieu.nom?.split(',')[0] || c.zone : c.zone, versNom: pre.arrivee?.nom || null, secteur: { ...pre.secteur, rayonKm: zone.rayonKm || pre.secteur.rayonKm }, depart: pre.depart, arrivee: pre.arrivee, compris, ignores: envies.ignores || [], envies: pre.voulu ? { lieux: envies.lieux, refus: envies.refus, alt: envies.alt, altMax: envies.altMax, genres: envies.genres, calme: envies.calme } : null, criteres: c, pays: lieu.pays, coord: lieu.coord, avis, mesurees: props.mesurees, compares: props.compares, secondes: Math.round((performance.now() - t0) / 1000), props: [...props], refuges, fiches: {} }); etat.i = -1;
    await sauver(); montrerChoix(); preparerDetours(etat.s, zone);
  } catch (e) { if (!(e instanceof Annule) && moi === etat.course) { if (choisi) { surpriseVue.echec(choisi, e); noterFini(true); } else { montrer('form'); erreur(e); } } } finally { fini = true; ecran?.release().catch(() => {}); }
}
// ---- Sorties d'un jour autour d'un lieu : circuits balisés et boucles depuis les parkings (src/classiques.js) ----
const SORTIE_EN_COURS = 'pm-sortie';
async function sortiesIci(voulu) {
  detours.pour = null; noterEncours(null); const moi = ++etat.course, garde = () => { if (moi !== etat.course) throw new Annule(); }, t0 = performance.now(); ecrire(localStorage, SORTIE_EN_COURS, JSON.stringify(voulu));
  try {
    dessiner(null); repere.remove(); repereFin.remove(); etat.parEntrainement = etat.vue === 'entrainement'; montrer('attente'); $('titre-attente').textContent = `Sorties : ${voulu.nom}`; $('duree').textContent = 'En général 10 à 40 secondes la première fois, quelques secondes ensuite au même endroit.'; progres(0, 'Recherche du lieu', 6);
    let lieu = voulu; if (!lieu.coord) { const [x] = await suggerer(lieu.nom, AbortSignal.timeout(8000)).catch(() => []); lieu = x || { ...await chercherLieu(lieu.nom) }; lieu = { ...lieu, nom: lieu.nom.split(',')[0] }; garde(); }
    fondPays(lieu.pays); carte.setView([lieu.coord[1], lieu.coord[0]], 13, { animate: false }); let part = 10; const secteur = { coord: lieu.coord.map(v => +v.toFixed(3)), rayonKm: RAYON_CLASSIQUES };
    const zone = await chargerTout(secteur.coord, secteur.rayonKm, t => { garde(); progres(0, t, part = Math.min(60, part + 10)); }); garde(); zone.pays = lieu.pays; zone.depart = zone.arrivee = null; zone.nuits = new Map(); etat.zone = zone;
    let sansCircuits = false; progres(0, 'Circuits balisés et parkings', 66); let info; try { info = await circuitsAutour(lieu.coord); } catch { sansCircuits = true; } garde();
    progres(1, 'Boucles depuis les parkings proches', 76); await new Promise(r => setTimeout(r)); const c = nettoyer(criteresSortie(lieu, allureSortie(), etat.criteres.personnes));
    let props = classiques(zone, lieu, c, info); if (!props.length) throw new Error(`Aucune sortie trouvée autour de « ${lieu.nom} ». Essaie un sommet, un lac ou un village proche.`);
    progres(2, 'Second contrôle des passages et des altitudes', 88); props = ecarterInterdits(await Promise.all(props.map(p => controler(p, zone, c, lieu.pays === 'fr')))); garde();
    for (const p of props) { enrichir(p, zone, lieu.pays, false); p.beaute = beaute(p, zone); p.calme = calme(p, zone); p.planB = plansB(p, zone, c); await new Promise(r => setTimeout(r)); } garde();
    etat.criteres = c; etat.s = nouvelle({ id: Date.now(), classique: true, nom: lieu.nom, versNom: null, secteur, depart: null, arrivee: null, compris: null, ignores: [], envies: null, criteres: c, pays: lieu.pays, coord: lieu.coord, avis: [], ...(sansCircuits ? { sansCircuits: { nom: lieu.nom, coord: lieu.coord, type: lieu.type, pays: lieu.pays } } : {}), secondes: Math.round((performance.now() - t0) / 1000), props, refuges: [], fiches: {} }); etat.i = -1;
    await sauver(); montrerChoix(); preparerDetours(etat.s, zone);
  } catch (e) { if (!(e instanceof Annule) && moi === etat.course) { montrer(etat.parEntrainement ? 'entrainement' : 'form'); erreur(e); } } finally { if (moi === etat.course) ecrire(localStorage, SORTIE_EN_COURS, null); }
}
function montrerSorties() {
  const s = etat.s, gardes = seulement(s), n = gardes?.length || s.props.length; $('t-choix').textContent = s.nom; $('s-choix').textContent = `${n} sortie${n > 1 ? 's' : ''} d’un jour. ${ditGarder(s)}`;
  $('liste').replaceChildren(...listeSorties(s, { gardes, toutes: gardes && touteLaRecherche(s), voir, choisir, garder: i => boutonGarder(s, i), reessayer: () => sortiesIci(s.sansCircuits), surCarte: (i, p) => { voir(i); if (!matchMedia('(min-width:960px)').matches) plein(true); cadrer(p); }, allure: a => { changerAllure(s, a); etat.criteres = s.criteres; sauver(); montrerChoix(false); } }));
}
// Détours et chemins bis : calculés dès que les propositions sont affichées, un jour à la fois, le séjour ouvert d'abord.
const detours = { pour: null, fin: Promise.resolve() }, souffler = () => new Promise(r => (globalThis.requestIdleCallback ? requestIdleCallback(r, { timeout: 250 }) : setTimeout(r, 10)));
function preparerDetours(s, zone) {
  if (!zone?.reseau) return detours.fin; detours.pour = s; const bis = new Map(), doutes = new Map(), un = { etapes: [null] };
  return detours.fin = (async () => {
    const reste = new Set(s.props.filter(p => rattacher(zone, p))); while (reste.size && detours.pour === s) {
      const ouvert = etat.s === s ? s.props[etat.i] : null, p = reste.has(ouvert) ? ouvert : reste.values().next().value; reste.delete(p);
      for (const e of p.etapes) { if (e.doutes || detours.pour !== s) continue; un.etapes[0] = e; await souffler(); cheminsBis(un, zone, s.criteres, bis); await souffler(); contourner(un, zone, s.criteres, doutes); e.doutes ??= []; }
      if (detours.pour === s && etat.s === s && etat.vue === 'fiche' && s.props[etat.i] === p) direDetours();
    }
    if (detours.pour !== s) return; detours.pour = null; if (etat.s === s) { await sauver(); if (etat.vue === 'fiche') direDetours(); } else await garderAncien(s);
  })().catch(e => { console.warn('Détours non calculés', e); if (detours.pour === s) detours.pour = null; if (etat.s === s && etat.vue === 'fiche') direDetours(); });
}
const direDetours = () => { afficherFiche.detours?.(); montrerDoutes(); };
// Un séjour rouvert depuis l'historique : la carte du secteur est relue, puis ses détours calculés, si ses sentiers n'ont pas changé.
async function chercherDetours(bouton) {
  const s = etat.s, t = s.props[etat.i]; if (bouton) { bouton.disabled = true; bouton.textContent = 'Un instant…'; }
  try { const z = await zoneDe(s, () => {}); if (!z.reseau) throw new Error('Le réseau de sentiers n’est pas disponible pour le moment. Réessaie avec du réseau.'); if (!rattacher(z, t)) throw new Error('Les sentiers de la carte ont changé depuis cette recherche. Relance-la pour avoir les détours.'); await preparerDetours(s, z); } catch (e) { dire(expliquer(e)); direDetours(); }
}
$('annuler').addEventListener('click', () => { etat.course++; if (encours()) { aller('massifs'); noterFini(true); } else if (etat.parEntrainement && /^Sorties/.test(enFrancais($('titre-attente')))) allerEntrainement(); else montrer('form'); });
async function sauver() { if (!etat.s) return; const ok = await garder(etat.s); noter(); compter(); if (!ok && !sauver.dit) { sauver.dit = true; dire('Ton navigateur empêche la sauvegarde : télécharge le GPX avant de partir'); } }

// ---- Enregistrer : rien n'entre dans « Mes séjours » sans un appui (src/enregistrer.js) ----
const ditGarder = s => (s.provisoire ? 'Touche « Enregistrer » pour garder celui qui te plaît.' : 'Dans « Mes séjours ».');
// Un calcul long se termine alors que le séjour a été rouvert : ce qui s'est passé entre-temps (marche, activité, groupe, enregistrement) est repris avant d'écrire.
async function garderAncien(s) {
  const n = await lireSejour(s.id); if (!n) return false; for (const k of ['activites', 'marche', 'fait', 'pret', 'coches', 'groupe', 'equipe', 'favori', 'ouverte', 'provisoire']) if (n[k] === undefined) delete s[k]; else s[k] = n[k];
  for (const p of s.props) if (n.props.find(x => x.nom === p.nom)?.garde) p.garde = true; else delete p.garde; return garder(s);
}
function retenir(s, i) { const annuler = enregistrer(s, i); sauver(); return annuler; }
const majGarder = s => { for (const b of document.querySelectorAll('[data-garder]')) b.replaceWith(boutonGarder(s, +b.dataset.garder)); if (etat.vue === 'choix' && s.volet !== 'refuges') { const n = $('s-choix'); const net = x => x.replaceAll('\u00a0', ' '); n.textContent = net(enFrancais(n)).replace(net(ditGarder({ provisoire: !s.provisoire })), ditGarder(s)); } };
// Un appui enregistre, avec retour possible. Une fois enregistré, le bouton mène à la liste.
function boutonGarder(s, i) {
  if (s.groupe?.vote) return null; const t = s.props[i], fait = estEnregistre(s, t);
  return el('button', { type: 'button', class: `second garder${fait ? ' fait' : ''}`, 'data-garder': i, 'aria-label': fait ? `${t.nom} est enregistré : voir mes ${s.classique ? 'sorties' : 'séjours'}` : `Enregistrer ${t.nom}`, onclick: ev => {
    ev.stopPropagation(); if (estEnregistre(s, s.props[i])) return allerRange(s.classique ? 'sorties' : 'sejours'); const annuler = retenir(s, i); majGarder(s); document.querySelector(`[data-garder="${i}"]`)?.focus({ preventScroll: true });
    dire(s.classique ? 'Enregistré dans « Séjours », onglet « Sorties »' : 'Enregistré dans « Séjours »', 'Annuler', async () => { annuler(); await garder(s); compter(); if (etat.s === s) majGarder(s); else if (etat.vue === 'sejours') listerSejours(); });
  } }, picto(fait ? 'garde' : 'garder', 20), fait ? 'Enregistré' : 'Enregistrer');
}

// ---- Refuges du secteur, notés ----
function dormir(l) {
  dortoir.laquelle(l, etat.s.criteres, nuits => { etat.criteres = nettoyer({ ...etat.s.criteres, nuits }); remplir(etat.criteres); chercher(); });
}
function listerRefuges() {
  const s = etat.s, tri = TRIS_REFUGES[s.triRefuges] ? s.triRefuges : 'note', l = [...s.refuges].sort((a, b) => b.atteignable - a.atteignable || TRIS_REFUGES[tri][1](b) - TRIS_REFUGES[tri][1](a)), tous = listerRefuges.tous === s.id, vus = tous ? l : l.slice(0, 8);
  const surCarte = i => { montrerNotes(vus, i, ouvrirCarte); if (!matchMedia('(min-width:960px)').matches) plein(true); }, ouvrirCarte = i => { if (document.body.classList.contains('carte-pleine')) plein(false); [...$('liste').querySelectorAll('.refuge')].forEach((x, k) => x.setAttribute('aria-current', String(k === i))); $(`r${i}`)?.scrollIntoView({ block: 'start' }); };
  $('s-choix').textContent = 'Classés sur le confort, la beauté du lieu et la tranquillité.';
  $('liste').replaceChildren(...[volets(), el('div', { class: 'puces tris', role: 'group', 'aria-label': 'Classer les refuges' }, Object.entries(TRIS_REFUGES).map(([k, [t]]) => el('button', { type: 'button', 'aria-pressed': String(k === tri), onclick: () => { s.triRefuges = k; sauver(); montrerChoix(false); } }, t))),
    ...vus.map((x, i) => carteRefuge(x, i, { props: s.props, contexte: contexte(), tous: vus, dormir, surCarte, voir: j => { s.volet = 'sejours'; montrerChoix(false); voir(j); $(`p${j}`).scrollIntoView({ block: 'start' }); } })),
    l.length > vus.length ? el('button', { type: 'button', class: 'second', onclick: () => { listerRefuges.tous = s.id; const y = $('panneau').scrollTop, Y = scrollY; montrerChoix(false); $('panneau').scrollTop = y; scrollTo(0, Y); } }, `Voir les ${l.length} refuges`) : null, el('p', { class: 'note' }, COMMENT)].filter(Boolean));
  dessiner(null); montrerNotes(vus, null, ouvrirCarte);
}
const volets = () => { const s = etat.s; if (!s.refuges?.length) return null; return el('div', { class: 'segments volets', role: 'tablist', 'aria-label': 'Séjours ou refuges' }, [['sejours', `${s.props.length} séjour${s.props.length > 1 ? 's' : ''}`], ['refuges', `${s.refuges.length} refuge${s.refuges.length > 1 ? 's' : ''} noté${s.refuges.length > 1 ? 's' : ''}`]].map(([k, t]) => el('button', { type: 'button', role: 'tab', 'aria-selected': String((s.volet || 'sejours') === k), onclick: () => { s.volet = k; sauver(); montrerChoix(false); $('liste').querySelector('[aria-selected=true]')?.focus({ preventScroll: true }); } }, t))); };

// ---- Propositions ----
// Ouvert depuis « Mes séjours » : seulement ce qui a été enregistré dans cette recherche. Le reste revient d'un appui.
const seulement = s => { const l = etat.seuls === s.id && !s.groupe?.vote ? enregistres(s) : []; return l.length ? l : null; };
const touteLaRecherche = s => (enregistres(s).length < s.props.length ? el('button', { type: 'button', class: 'second', id: 'toute-la-recherche', onclick: () => { etat.seuls = null; noter(); montrerChoix(false); $('panneau').scrollTop = 0; scrollTo(0, 0); } }, 'Voir toute la recherche') : null);
function montrerChoix(historique = true) {
  const { props, avis } = etat.s; montrer('choix', historique); const gardes = seulement(etat.s); if (!gardes && etat.s.volet === 'refuges' && etat.s.refuges?.length) { $('t-choix').textContent = 'Les meilleurs refuges'; return listerRefuges(); } const n = gardes?.length || props.length; const vote = etat.s.groupe?.vote; $('t-choix').textContent = gardes ? (n > 1 ? `${n} séjours enregistrés` : 'Ton séjour enregistré') : vote ? etat.s.groupe.nom : etat.s.surprise ? `Cap sur ${etat.s.surprise.massif}, ${nomPays(etat.s.surprise.ou)}` : n > 1 ? `${n} séjours là-haut` : 'Un séjour là-haut';
  if (etat.s.classique) { montrerSorties(); const i = !historique && props[etat.vu] ? etat.vu : Math.max(0, etat.i); return voir(!gardes || gardes.includes(i) ? i : gardes[0]); }
  $('s-choix').textContent = `${n > 1 ? 'Touche un séjour pour le voir sur la carte. ' : ''}${ditGarder(etat.s)}`;
  const s = etat.s; if (s.tri === 'ombre') { s.tri = 'soleil'; s.sens = 'croissant'; } const tri = !gardes && TRIS[s.tri] ? s.tri : 'toi', ordre = classer(props, tri, s.criteres, s.sens).filter(([, i]) => !gardes || gardes.includes(i)), mesure = p => TRIS[tri].dit?.(p, s.criteres), clair = p => partSoleil(p, s.criteres);
  const outils = n > 2 && !gardes ? barreTri(s, { tri, sauver, trier, retourner: sens => { s.sens = sens; trier(tri, `[data-sens=${sens}]`); }, calculer: b => avecSoleil(s, b, () => montrerChoix(false)), glisser, montrer: voir, vu: () => etat.vu }) : null;
  const complet = p => p.envies?.length && p.envies.every(x => x.ok), tenus = props.map((p, i) => [p, i]).filter(([p]) => complet(p)), direct = tenus.find(([p]) => !p.variante) || tenus[0];
  const compris = !gardes && s.compris?.length ? el('section', { class: 'carton', id: 'resume-envies' }, el('h2', {}, s.compris.every(v => v.impose) ? 'Tes points de passage' : s.compris.some(v => v.impose) ? 'Tes points de passage et ta description' : 'Ta description'), el('ul', { class: 'envies' }, s.compris.map(v => el('li', { class: v.combien ? 'ok' : 'non' }, el('strong', {}, v.nom[0].toUpperCase() + v.nom.slice(1)), el('span', {}, v.combien ? `dans ${v.combien} proposition${v.combien > 1 ? 's' : ''} sur ${n}` : v.raison || 'aucune trace ne peut y passer sans détour avec tes critères')))), direct ? el('p', {}, `Tout tient dans « ${direct[0].nom} »${direct[0].variante ? `, en changeant un critère (${direct[0].variante.toLowerCase()})` : ''}. `, el('button', { type: 'button', class: 'lien', onclick: () => { voir(direct[1]); $(`p${direct[1]}`).scrollIntoView({ block: 'start' }); } }, 'Voir')) : n && s.compris.length > 1 ? el('p', {}, 'Tout ne tient pas dans un seul séjour ici. Les propositions du haut en respectent le plus.') : null, s.ignores?.length ? el('p', { class: 'note' }, `Pas compris : ${s.ignores.join(', ')}. Écris plutôt des noms de lieux ou une altitude.`) : null) : null;
  const leVote = !dispo ? null : vote ? el('div', { class: 'avis du-groupe' }, el('strong', {}, 'Le groupe vote'), el('p', {}, 'Regarde chaque séjour, puis donne ta voix.'), el('button', { type: 'button', class: 'principal', id: 'voir-vote', onclick: () => ouvrirGroupe(s, null) }, 'Voir le vote')) : n > 1 && !s.choix ? el('button', { type: 'button', class: 'second du-groupe', id: 'faire-voter', onclick: () => proposerVote(s) }, picto('groupe', 20), 'Faire voter le groupe') : null; if (vote) reprendreGroupe(s);
  const badges = p => (p.envies?.length || p.atout || mesure(p) ? el('ul', { class: 'caractere' }, mesure(p) ? el('li', { class: 'mesure' }, mesure(p)) : null, p.atout ? el('li', { class: 'atout' }, p.atout) : null, (p.envies || []).map(x => el('li', { class: x.ok ? 'bon' : 'bof' }, x.ok ? (x.type === 'altitude' ? `Point haut ${nb(x.alt)} m, J${x.jour}${x.juste ? ' (tout juste en dessous)' : ''}` : `${x.lieu}, ${x.nuit ? 'nuit' : 'J'}${x.nuit ? ' ' : ''}${x.jour}`) : `Sans ${x.nom}`))) : null);
  const coeur = tri === 'toi' && !gardes && n > 1 && !(!s.surprise && plusHauts(props)) ? ordre.find(([p]) => !p.variante)?.[1] : null;
  const fiche = ([p, i]) => el('div', { class: 'proposition', id: `p${i}`, onclick: ev => ev.target.closest('button,summary,a') || voir(i) }, hautProp(p, p.variante ? el('p', { class: 'variante' }, p.variante) : null, undefined, i === coeur ? 'notre préféré' : null), badges(p), enBref(p), p.limites.length ? el('p', { class: 'note' }, 'Limites : ' + p.limites.join(' ')) : null, aVerifier(p) ? el('p', { class: 'note' }, `Tente : règle à vérifier pour ${aVerifier(p)} nuit${aVerifier(p) > 1 ? 's' : ''}.`) : null, alertes(p.bilan.graves),
    el('div', { class: 'rang pleins gestes-prop' }, el('button', { type: 'button', class: 'principal', onclick: () => choisir(i) }, 'Voir ce séjour'), el('button', { type: 'button', class: 'second', onclick: () => voir(i) }, picto('carte', 20), 'Sur la carte'), boutonGarder(s, i)),
    el('details', { class: 'plus' }, el('summary', {}, 'Tous les détails'), p.accroche && !/^Nuits? ?:/.test(p.accroche) && el('p', {}, p.accroche), resumeTrajet(p, s.depart?.coord || s.coord), lignesDuJour(p), el('p', {}, `Point haut : ${nb(p.bilan.max)} m.`), profil(p, false), imagesSejour(p, props), p.atouts.length ? el('ul', {}, p.atouts.map(a => el('li', {}, a))) : null, caractere(p), el('p', { class: 'note' }, `En moyenne ${heures(parJour(p))} de marche par jour${clair(p) == null ? '' : `, au soleil ${pc(clair(p))} du temps`}.`), p.beaute != null ? el('p', { class: 'note' }, `Beauté ${p.beaute} sur 100, calme ${p.calme} sur 100${p.refuges ? `, refuges ${virgule(p.refuges)} sur 10` : ''}. Estimations d’après la carte.`) : null, el('button', { type: 'button', class: 'second', onclick: () => { voir(i); envoyerGpx(p); } }, 'Télécharger la trace GPX')));
  const tels = ordre.filter(([p]) => !p.variante), autres = ordre.filter(([p]) => p.variante), dabord = tri === 'toi' && !gardes && !s.surprise && plusHauts(props), seul = s.surprise && !gardes && tri === 'toi' && !props[0].variante;
  const exacts = tels.map(fiche), changes = autres.map(fiche), titre = (...x) => el('h2', { class: 'separe' }, ...x);
  $('liste').replaceChildren(...[s.surprise && !gardes ? vueNotreChoix(s, () => { montrer('massifs'); surpriseVue.lister(); }) : null, gardes ? null : volets(), vote ? leVote : null, ...avis.map(a => el('p', { class: a === alerteDe(s.criteres) ? 'avis' : 'note' }, a)), compris, outils?.vue,
    ...(gardes ? ordre.map(fiche) : dabord ? [titre('Bien plus en hauteur, en changeant un critère ou deux'), ...changes, titre('Avec tes critères exacts, mais plus près des vallées'), ...exacts] : [...(seul && exacts.length > 1 ? [exacts[0], titre('D’autres séjours dans ce massif'), ...exacts.slice(1)] : exacts), autres.length ? titre(tels.length ? 'En changeant un critère ou deux' : 'Rien ne tient avec tes critères exacts. En changeant un peu :') : null, ...changes]), vote || gardes ? null : leVote, gardes ? touteLaRecherche(s) : null,
    pret() && !vote && !gardes ? el('div', { class: 'carton' }, el('h2', {}, 'Chercher encore plus original'), el('p', { class: 'note' }, 'L’IA repart de ces lignes, tient compte de tes envies et en trace d’autres. Compte quelques minutes et un peu de crédit.'), el('button', { type: 'button', class: 'second', id: 'affiner', onclick: ev => affiner(ev.currentTarget) }, 'Demander à l’IA')) : null].filter(Boolean));
  voir(!historique && props[etat.vu] && (!gardes || gardes.includes(etat.vu)) ? etat.vu : etat.i >= 0 && (!gardes || gardes.includes(etat.i)) ? etat.i : gardes || tri !== 'toi' ? ordre[0][1] : dabord ? autres[0][1] : 0); outils?.appliquer();
}
// Le tri choisi met le premier séjour sur la carte. Un ancien séjour n'a pas encore son ensoleillement : il se calcule à ce moment-là.
function trier(k, retour = '#trier') { const s = etat.s, poser = () => { if (s.tri !== k) delete s.sens; s.tri = k; sauver(); montrerChoix(false); const e = $('liste').querySelector('.proposition:not([hidden])'); if (e) voir(+e.id.slice(1)); document.querySelector(retour)?.focus({ preventScroll: true }); }; return TRIS[k].soleil && !soleilConnu(s.props, s.criteres) ? avecSoleil(s, $('trier'), poser) : poser(); }
async function avecSoleil(s, b, suite) {
  const t = b.querySelector('strong') || b.lastChild, avant = t.textContent; b.disabled = true; t.textContent = 'Calcul du soleil…';
  try { await ensoleiller(s.props, s.criteres, etat.zone?.relief && etat.s === s && dansZone(s) ? etat.zone.relief : null); if (etat.s === s) { await sauver(); if (etat.vue === 'choix') suite(); } } catch (e) { console.warn('Ensoleillement', e); dire('Le relief de ce secteur n’est pas sur l’appareil. Réessaie avec du réseau.'); } finally { b.disabled = false; t.textContent = avant; }
}
// Le relief en mémoire est celui de la dernière recherche : il ne sert qu'aux traces qu'il couvre.
const dansZone = s => s.props.every(p => p.etapes.every(e => [e.coords[0], e.coords[e.coords.length >> 1], e.coords.at(-1)].every(q => Number.isFinite(etat.zone.relief.alt(q[0], q[1])))));
function voir(i) { etat.vu = i; etat.s.props.forEach((_, j) => $(`p${j}`)?.setAttribute('aria-current', String(i === j))); dessiner(etat.s.props[i], contexte()); }
let module3d = null;
// Carte en relief : le module (1 Mo) n'est chargé qu'à la première ouverture.
async function relief(jour = null) {
  const t = etat.s?.props[etat.vue === 'fiche' ? etat.i : etat.vu]; if (!t) return; const b = $('ouvrir-3d'); b.disabled = true;
  try { module3d ??= await import('./carte3d.js'); history.pushState({ vue: etat.vue }, ''); await module3d.ouvrir3d(t, { jour, planB: $('calques').querySelector('[data-calque=planb]')?.getAttribute('aria-pressed') === 'true', fermer: () => history.back() }); }
  catch (e) { if (document.body.classList.contains('avec-3d')) module3d.fermer3d(); erreur(/import|fetch|module/i.test(e.message) ? new Error('La carte en relief n’a pas pu se charger. Réessaie avec du réseau.') : e); } finally { b.disabled = false; }
}
$('ouvrir-3d').addEventListener('click', () => relief(jourSeul() ?? undefined));
const avecGroupe = (s, i) => { const id = groupeDe(s, i); return id ? { id, gens: blocGens(s), marche: () => enMarche()?.sejour === s.id, partager: () => partagerAvec(s, { a: enMarche()?.sejour === s.id ? enMarche() : null }) } : null; };
const suivreIci = () => { const t = etat.vue === 'fiche' && etat.s?.props[etat.i]; if (t && sejourEnCours()?.id === etat.s.id) guider(true); if (t) suivre(t, { date: etat.s.criteres.date, groupe: avecGroupe(etat.s, etat.i), journee: gpsPossible() ? blocActivite(etat.s, etat.i, jourPrevu(etat.s, t)) : null, ...marcheur(etat.s, t) }); };
// Le jour à marcher aujourd'hui : celui du séjour en cours, sinon celui que donne la date de départ.
const jourPrevu = (s, t) => jourDuCalendrier(s, t, aujourdhui(), sejourEnCours());
// Démarrer : le séjour en cours part tout de suite, puisqu'on sait quel jour c'est. Sinon la page « Démarrer » le demande. Une activité qui tourne se retrouve, elle ne se relance pas.
const surActivite = () => { suivreIci(); $('terrain').scrollTop = 0; };
const lancerJour = () => { const s = etat.s, t = s?.props[etat.i]; if (!t) return; if (enMarche()) return allerActivite(); if (!departDirect(s, etat.i)) return allerDemarrer({ id: s.id, i: etat.i }); demarrerJour(s, etat.i, leJour(s, etat.i)); surActivite(); };
// Rien à choisir ni à lire avant de partir : l'activité se lance d'ici. Un groupe, deux chemins possibles, un départ prévu plus tard ou un itinéraire difficile passent par la page « Démarrer ».
const leJour = (s, i) => jourPropose(s, s.props[i], aujourdhui(), sejourEnCours());
const departDirect = (s, i) => gpsPossible() && !!s.props[i] && !groupeDe(s, i) && !(s.criteres.date > aujourdhui()) && !alerteDe(s.criteres) && !duoDuJour(s.props[i], leJour(s, i))?.autre;
const nomDepart = (s, i) => (departDirect(s, i) && s.props[i].etapes.length > 1 ? `Démarrer le jour ${leJour(s, i) + 1}` : 'Démarrer');
async function allerActivite() { if (enMarche()?.libre) return allerLibre(); if (await ramener(enMarche())) surActivite(); }
function allerDemarrer(voulu = null) { etat.course++; montrer('demarrer'); dessiner(null); return preparerDepart(voulu); }
// L'activité libre : sa trace sur la carte, qui suit la position tant qu'on ne la déplace pas soi-même.
let libre = null; const quitterLibre = () => { if (!libre) return; libre.fermer(); libre = null; montrerMoi(null); };
function allerLibre(historique = true) {
  if (enMarche()?.salle) { quitterLibre(); etat.course++; montrer('libre', historique); document.body.dataset.salle = ''; dessiner(null); const b = blocSalle(); libre = { ...b, recentrer: () => {} }; $('vue-libre').replaceChildren(b.boite); return; }
  quitterLibre(); etat.course++; montrer('libre', historique); dessiner(null); let p = null; const x = { suit: true, fermer: () => {}, recentrer: () => { x.suit = true; if (p) carte.setView([p[1], p[0]], Math.max(15, carte.getZoom()), { animate: false }); } }; libre = x;
  const b = blocLibre(q => { const premier = !p; p = q; montrerMoi(q); if (premier) x.recentrer(); else if (x.suit) carte.panTo([q[1], q[0]], { animate: false }); }); x.fermer = b.fermer; $('vue-libre').replaceChildren(b.boite); carte.invalidateSize(); if (p) x.recentrer(); $('ma-position').hidden = false;
  // Regarder quelqu'un d'autre : la carte cesse de me suivre, jusqu'à l'appui sur la flèche.
  b.boite.addEventListener('click', ev => { if (ev.target.closest('.gens-liste button')) x.suit = false; }); if (enMarche()?.groupe) suivreCourse(enMarche().groupe, noterGensLibre);
}
carte.on('dragstart', () => { if (libre) libre.suit = false; });
let redireDepart = null;
async function preparerDepart(voulu = null) {
  redireDepart = null;
  $('vue-demarrer').replaceChildren(); // jamais le jour d'avant, même un instant
  const l = (await lister()).filter(s => s.props?.length); if (voulu && !l.some(s => s.id === voulu.id)) { const s = await lireSejour(voulu.id); if (s?.props?.length) l.push(s); } if (etat.vue !== 'demarrer') return; // l'itinéraire ouvert peut partir sans avoir été enregistré avant
  redireDepart = montrerDepart(l, { voulu, groupe: groupeDe, partis, jourLance, ditPartis, creer: allerForm, proposer: () => { allerForm(); $('ouvrir-surprise').click(); }, entrainement: allerEntrainement, sejours: () => $('ouvrir-sejours').click(), voir: (s, i) => ouvrir(s.id, i ?? -1), version: (s, i, j, v) => changerChemin(etat.s?.id === s.id ? (etat.s = s) : s, i, [j], v),
    partirLibre: type => { demarrerLibre(type); allerLibre(); }, inviterLibre: dispo ? type => choisirAmis({ type }) : null, inviterSortie: dispo ? async (s, i) => { if (await ouvrir(s.id, i)) ouvrirGroupe(etat.s, i); } : null, partir: partirJour });
}
// Lancer un jour d'ici ou d'un appel du groupe. `ensemble` : ma position se partage jusqu'à la fin de la journée.
async function partirJour(s, i, j, ensemble = false) { if (enMarche()) return allerActivite(); if (!await ouvrir(s.id, i)) return dire('Ce séjour n’a pas pu s’ouvrir. Réessaie.'); demarrerJour(etat.s, etat.i, j, ensemble && !!groupeDe(etat.s, etat.i)); surActivite(); }
$('ouvrir-demarrer').addEventListener('click', () => { if (enMarche()) return allerActivite(); allerDemarrer(['choix', 'fiche'].includes(etat.vue) && etat.s && etat.i >= 0 ? { id: etat.s.id, i: etat.i } : null); });
const sejourDe = async a => (etat.s?.id === a.sejour ? etat.s : await lireSejour(a.sejour)), traceDe = (s, a) => s?.props.find(t => t.nom === a.nom) || s?.props[a.i];
const ramener = async a => { if (etat.vue !== 'fiche' || etat.s?.id !== a.sejour || etat.s.props[etat.i]?.nom !== a.nom) { const s = await lireSejour(a.sejour), i = s ? Math.max(0, s.props.findIndex(t => t.nom === a.nom)) : -1; if (i < 0 || !await ouvrir(a.sejour, i)) return false; } return true; };
// Partir à plusieurs sans itinéraire : mon activité démarre, ou celle qui tourne déjà est rejointe.
function partirCourse(type, g) { const a = enMarche(); if (a && (!a.libre || a.groupe)) return dire('Termine d’abord ton activité en cours.'); if (a) ajouterGroupe(g); else demarrerLibre(type, g); allerLibre(); veillerAppels(); }
brancherActivite({ inviter: a => choisirAmis({ type: a.type, a }), groupe: groupeDe, partager: (s, a) => partagerAvec(s, { a }), change: () => { veiller(); veillerAppels(); },
  // Une activité lancée enregistre son séjour, d'où qu'on la lance : la marche a toujours où se ranger.
  partir: (s, i) => { retenir(s, i); majGarder(s); }, type: s => activiteDe(s.criteres), lire: async a => { if (a.libre) return { s: null, t: null }; const s = await sejourDe(a), t = traceDe(s, a); return t ? { s, t } : null; },
  deposer: async (a, x) => { if (a.libre) { const ok = await garderApart(ficheActivite({ id: null }, a.nom, x)); if (ok) activiteNeuve(); compter(); return ok; } const s = await sejourDe(a), t = traceDe(s, a), double = await garderApart(ficheActivite(s || { id: a.sejour }, a.nom, x)); if (!t) { if (double) activiteNeuve(); compter(); return double; } verser((s.marche ||= {})[t.nom] ||= {}, t, a); s.activites = { ...s.activites, [t.nom]: [...(s.activites?.[t.nom] || []).filter(y => y.id !== x.id), x] }; const ok = await garder(s); if (ok) activiteNeuve(); compter(); return ok; },
  ouvrir: async a => { if (a.libre) return allerLibre(); if (await ramener(a)) suivreIci(); }, finie: async (a, x) => { arreterTerrain(); guider(false); retirerAppels(a.groupe?.appels); voirActivite.finie = x.id; await voirActivite(x.id); },
  // Lancée sans le vouloir : rien n'est gardé, et l'on revient d'où l'on peut repartir.
  supprimee: a => { arreterTerrain(); guider(false); quitterLibre(); retirerAppels(a.groupe?.appels); allerDemarrer(); },
});
// Ce qui est marché pendant le suivi va dans le séjour, une fois par minute au plus, puis en arrêtant.
function marcheur(s, t) { let quand = 0, reste = false; const garde = () => { reste = false; quand = Date.now(); garder(s).then(compter); }; return { pas: x => { guidee(); if (noterPas((s.marche ||= {})[t.nom] ||= {}, t, x)) reste = true; if (reste && Date.now() - quand > 6e4) garde(); }, fin: () => { if (reste) garde(); } }; }
// Le bouton rouge : avec le séjour affiché, sinon celui en cours, sinon le dernier ouvert. Sans séjour, il marche aussi.
let sejourGarde = null; const memoSejour = async () => { const x = sejourEnCours(), s = x && await lireSejour(x.id); sejourGarde = s ? { t: s.props[x.i], c: s.criteres } : null; };
const sos = avant => { const s = etat.s, t = (etat.vue === 'fiche' || etat.vue === 'choix') && s?.props[etat.i]; ouvrirUrgence(t ? { t, c: s.criteres } : sejourGarde || (s?.props[etat.i] ? { t: s.props[etat.i], c: s.criteres } : { c: etat.criteres }), avant); };
$('ouvrir-urgence').addEventListener('click', () => sos()); surBoutonUrgence(() => sos());
// Le nom des sommets : un morceau à part, chargé seulement si on l'ouvre.
async function sommets() {
  let m; try { m = await import('./panorama-vue.js'); } catch { return dire('Cette vue n’est pas encore sur ton téléphone. Ouvre-la une fois avec du réseau'); }
  const s = etat.s, t = (etat.vue === 'fiche' || etat.vue === 'choix') && s?.props[etat.i] || sejourGarde?.t || null;
  m.ouvrirPanorama({ t, carte: l => { plein(true); carte.setView([l.coord[1], l.coord[0]], 14, { animate: false }); proposerPassage(l); }, passer: sejourEnCours() ? null : ajouterPassage });
}
$('nommer-sommets').append(picto('sommets')); $('nommer-sommets').addEventListener('click', sommets); $('sommets-accueil').prepend(picto('sommets', 18)); $('sommets-accueil').addEventListener('click', sommets); surBoutonSommets(sommets);
$('ma-position').append(picto('position')); $('ma-position').addEventListener('click', () => (libre ? libre.recentrer() : suivreIci()));
// La carte d'un séjour, rechargée si on l'a rouvert depuis l'historique.
async function zoneDe(s, suivre) {
  if (!etat.zone || etat.zone.pour !== s.id) { suivre('Chargement du secteur'); const z = await chargerSecteur(s.secteur || { coord: s.coord, rayonKm: rayon(s.criteres) }, suivre); z.pour = s.id; z.depart = s.depart; z.arrivee = s.arrivee || null; if (etat.s === s) etat.zone = z; if (z.reseau) cadre(z, s.criteres, s.envies); return z; }
  if (etat.zone.reseau) cadre(etat.zone, s.criteres, s.envies); return etat.zone;
}
// Change la ligne d'une journée : elle seule est recontrôlée, avec ses plans B, ses détours et ses chemins bis.
async function poserLigne(i, x, z, b, texte) {
  const s = etat.s, k = etat.i, t = s.props[k], hiver = s.criteres.saison === 'hiver', ici = () => etat.s === s && etat.i === k && etat.vue === 'fiche'; b.disabled = true; b.textContent = 'Contrôle de la ligne…';
  try {
    const p = await changerLigne(t, i, x, z, s.criteres, s.pays === 'fr', s.envies), e = p.etapes[i], seul = p.etapes.map((y, j) => (j === i ? y : { ...y, chemin: [] })); if (!ici()) return;
    e.sections = decouper(e, z.lieux, z.spots || [], hiver); if (e.segments) e.traits = traits(e, hiver); cheminsBis({ etapes: [e] }, z, s.criteres); contourner({ etapes: [e] }, z, s.criteres); if (t.planB) p.planB = t.planB.map((y, j) => (j === i ? plansB({ ...p, etapes: seul }, z, s.criteres)[i] : y));
    p.spots = spotsSurTrace(p.etapes, z.spots || []); p.autour = refugesAutour(p, z.lieux); p.cols = colsFranchis(p.etapes, z.lieux); situerSpots(p, z.lieux); if (valide(z, p)) { p.beaute = beaute(p, z); p.calme = calme(p, z); } delete p.photos; delete p.meteo; delete p.atout; nommer([p]);
    const vive = enMarche(); if (vive?.sejour === s.id && vive.nom === t.nom) verser((s.marche ||= {})[t.nom] ||= {}, t, vive); // ce qui est déjà marché se compte sur l'ancienne ligne
    const mAvant = s.marche && { ...s.marche }, avant = [t, s.fiches[k], mAvant], poser = (a, f, m) => { const { nom: de, garde: retenu } = s.props[k]; if (retenu) a.garde = true; else delete a.garde; s.props[k] = a; if (de !== a.nom && s.activites?.[de]) { const { [de]: l, ...x } = s.activites; s.activites = { ...x, [a.nom]: l }; } changerTrace(s.id, de, a); if (m) s.marche = m; if (f) s.fiches[k] = f; else delete s.fiches[k]; if (s.refuges) accrocher(s.props, s.refuges); sauver(); if (ici()) { afficherFiche.garde = true; montrerFiche(false, true); } };
    poser(p, null, mAvant?.[t.nom] && { ...Object.fromEntries(Object.entries(mAvant).filter(([n]) => n !== t.nom)), [p.nom]: garderAcquis(mAvant[t.nom], t, i) }); const perdus = (p.envies || []).filter((x, j) => !x.ok && t.envies[j]?.ok).map(x => x.nom); dire(`Ligne du J${i + 1} changée${perdus.length ? `. Elle ne passe plus par ${perdus.join(', ')}` : ''}`, 'Annuler', () => poser(...avant));
  } catch (err) { b.disabled = false; b.textContent = texte; dire(expliquer(err)); }
}
// Deux chemins par jour (src/duo.js) : préparés à la demande, puis échangés sur le téléphone, même sans réseau.
async function preparerChemins(b) {
  const s = etat.s, k = etat.i, t = s.props[k], ici = () => etat.s === s && s.props[k] === t && etat.vue === 'fiche'; b.disabled = true; b.textContent = 'Un instant…';
  try {
    const z = await zoneDe(s, x => { b.textContent = `${x}…`; }); if (!z.reseau) throw new Error('Le réseau de sentiers n’est pas disponible pour le moment. Réessaie avec du réseau.'); if (!rattacher(z, t)) throw new Error('Les sentiers de la carte ont changé depuis cette recherche. Relance-la pour avoir les deux chemins.');
    const duo = await preparerDuo(z, s.criteres, t, { fr: s.pays === 'fr', envies: s.envies, souffler, suivre: x => { b.textContent = `${x}…`; } }); if (s.props[k] !== t) return; t.duo = duo; const n = joursDoubles(t).length;
    if (n) { enregistrer(s, k); if (s.pret) delete s.pret[t.nom]; } if (etat.s === s) await sauver(); else await garderAncien(s); if (ici()) { afficherFiche.garde = true; montrerFiche(false, true); dire(n ? `Deux chemins prêts pour ${n} jour${n > 1 ? 's' : ''}` : 'Pas de second chemin avec tes critères'); }
  } catch (e) { b.disabled = false; b.textContent = 'Réessayer'; dire(expliquer(e)); }
}
// La trace du jour devient l'autre version. Ce qui est déjà marché reste acquis, une activité en cours continue sur la nouvelle.
function changerChemin(s, k, jours, v) {
  const avant = s.props[k], vive = enMarche(); let t = avant, f = s.fiches?.[k] || null, m = s.marche?.[t.nom];
  if (vive?.sejour === s.id && vive.nom === t.nom) { m = (s.marche ||= {})[t.nom] ||= {}; verser(m, t, vive); }
  for (const i of jours) { if (duoDuJour(t, i)?.mien === v) continue; const x = basculer(t, i, s.criteres, { fiche: f }); if (!x) continue; if (m) m = garderAcquis(m, t, i); t = x.t; f = x.fiche; } if (t === avant) return;
  s.props[k] = t; if (f) s.fiches[k] = f; if (m) s.marche = { ...s.marche, [t.nom]: m }; if (s.refuges) accrocher(s.props, s.refuges); changerTrace(s.id, avant.nom, t); if (etat.s === s) sauver(); else garder(s).then(compter);
}
const surVersions = { preparer: preparerChemins, changer: (jours, v) => { changerChemin(etat.s, etat.i, jours, v); afficherFiche.garde = true; montrerFiche(false, true); dire(`${jours.length > 1 ? 'Séjour' : `Jour ${jours[0] + 1}`} : version ${VERSIONS[v].toLowerCase()}`); },
  retirer: () => { const s = etat.s, k = etat.i, t = s.props[k], { duo } = t, poser = x => { if (x) s.props[k].duo = x; else delete s.props[k].duo; sauver(); if (etat.s === s && etat.i === k && etat.vue === 'fiche') { afficherFiche.garde = true; montrerFiche(false, true); } }; poser(null); dire('Un seul chemin par jour', 'Annuler', () => poser(duo)); } };
async function prendreDetour(j, x, b) {
  const s = etat.s, t = s.props[etat.i]; b.disabled = true; b.textContent = 'Un instant…';
  try { const z = await zoneDe(s, () => {}); if (!z.reseau) throw new Error('Il faut du réseau pour changer la trace. Le détour, lui, reste visible sur la carte.'); if (!rattacher(z, t)) throw new Error('Les sentiers de la carte ont changé depuis cette recherche. Relance-la.'); const ch = ligneDetour(t.etapes[j], z, s.criteres, x.km0); if (!ch) throw new Error('Ce détour n’est plus possible sur la carte actuelle.'); if (etat.s === s && s.props[etat.i] === t) { await poserLigne(j, { chemin: ch, par: [...new Set(x.detour.pas.map(p => p.nom).filter(Boolean))].slice(0, 2) }, z, b, 'Prendre ce détour'); } } catch (e) { b.disabled = false; b.textContent = 'Prendre ce détour'; dire(expliquer(e)); }
}
const surDetours = { prendre: prendreDetour, calculer: chercherDetours, enCours: () => detours.pour === etat.s, pret: () => (detours.pour === etat.s ? detours.fin : null) };
surTrace((j, v) => { const t = etat.vue === 'fiche' && etat.s?.props[etat.i]; return t ? vuePortion(t, j, v, { ...surDetours, nom: nomFichier(t.nom), surCarte: true }) : null; });
// Autres lignes d'une journée, puis échange : le reste du séjour ne bouge pas.
async function autres(i, boite, versCarte) {
  const s = etat.s, k = etat.i, t = s.props[k], hiver = s.criteres.saison === 'hiver', ici = () => etat.s === s && etat.i === k && etat.vue === 'fiche', note = el('p', { class: 'note', role: 'status' }, 'Je cherche d’autres lignes…'); boite.replaceChildren(note);
  try {
    const z = await zoneDe(s, x => { note.textContent = `${x}…`; }); if (!z.reseau) throw new Error('Le réseau de sentiers n’est pas disponible pour le moment. Réessaie avec du réseau.'); await new Promise(r => setTimeout(r)); const l = autresPour(z, s.criteres, t, i); if (!ici()) return;
    boite.replaceChildren(...listerAutres(t.etapes[i], l, { zone: z, hiver, versCarte, prendre: (x, b) => poserLigne(i, x, z, b, 'Prendre cette ligne') }));
  } catch (e) { if (ici()) boite.replaceChildren(el('p', { class: 'alerte' }, expliquer(e))); }
}
// « Refuge complet » : une autre nuit, et les étapes autour refaites. Le reste du séjour ne bouge pas (src/complet.js).
async function refugeComplet(i, boite, versCarte) {
  const s = etat.s, k = etat.i, t = s.props[k], ici = () => etat.s === s && etat.i === k && s.props[k] === t && etat.vue === 'fiche' && boite.isConnected, note = el('p', { class: 'note', role: 'status' }, 'Je cherche où dormir à la place…'), dit = x => { note.textContent = `${x}…`; }; boite.replaceChildren(note);
  try {
    const z = await zoneDe(s, dit); if (!z.reseau) throw new Error('Le réseau de sentiers n’est pas disponible pour le moment. Réessaie avec du réseau.'); if (!rattacher(z, t)) throw new Error('Les sentiers de la carte ont changé depuis cette recherche. Relance-la pour refaire la suite du séjour.');
    await new Promise(r => setTimeout(r)); const { options, large } = await remplacer(z, s.criteres, t, i, { suivre: dit, envies: s.envies, lire: reglesAutour }); if (!ici()) return;
    boite.replaceChildren(...listerComplets({ t, c: s.criteres, i, options, large, versCarte, prendre: (o, b) => poserNuits(o, z, b), aussi: l => { t.complets = signaler(t, s.criteres, i, l); sauver(); refugeComplet(i, boite, versCarte); }, oublier: completsDe(t, s.criteres, i).length ? () => { const la = completsDe(t, s.criteres, i); t.complets = t.complets.filter(x => !la.includes(x)); sauver(); refugeComplet(i, boite, versCarte); } : null }));
  } catch (e) { if (ici()) boite.replaceChildren(el('p', { class: 'alerte' }, expliquer(e))); }
}
async function poserNuits(o, z, b) {
  const s = etat.s, k = etat.i, t = s.props[k], c = s.criteres, hiver = c.saison === 'hiver', ici = () => etat.s === s && etat.i === k && etat.vue === 'fiche', jours = o.etapes.map((_, j) => o.i + j), texte = b.textContent; b.disabled = true; b.textContent = 'Contrôle des étapes…';
  try {
    const p = await changerNuits(t, o, z, c, s.pays === 'fr', s.envies), neuves = { etapes: jours.map(j => p.etapes[j]) }; if (!ici() || s.props[k] !== t) return;
    for (const e of neuves.etapes) { e.sections = decouper(e, z.lieux, z.spots || [], hiver); if (e.segments) e.traits = traits(e, hiver); } cheminsBis(neuves, z, c); contourner(neuves, z, c);
    if (t.planB) { const l = plansB({ ...p, etapes: p.etapes.map((e, j) => (jours.includes(j) ? e : { ...e, chemin: [] })) }, z, c); p.planB = t.planB.map((y, j) => (jours.includes(j) ? l[j] : y)); for (const x of p.planB[o.i]) if (x.type === 'refuge' && completsDe(p, c, o.i).some(y => distance(y.coord, x.point.coord) < 120)) x.complet = true; }
    p.spots = spotsSurTrace(p.etapes, z.spots || []); p.autour = refugesAutour(p, z.lieux); p.cols = colsFranchis(p.etapes, z.lieux); situerSpots(p, z.lieux); if (valide(z, p)) { p.beaute = beaute(p, z); p.calme = calme(p, z); } delete p.photos; delete p.meteo; delete p.atout;
    // Le nom ne change que s'il cite un endroit où l'on ne passe plus, et reste différent des autres propositions.
    const garde = nomPerime(t, p) ? null : t.nom; if (!garde) p.nom = `${p.bilan.estBoucle ? 'Boucle' : 'Traversée'} par ${p.etapes.slice(0, -1).map(e => e.points.at(-1).nom).slice(0, 2).join(' et ')}`; nommer([p]); if (garde) p.nom = garde; for (let n = 2, nom = p.nom; s.props.some((x, j) => j !== k && x.nom === p.nom); n++) p.nom = `${nom} (${n})`;
    const vive = enMarche(); if (vive?.sejour === s.id && vive.nom === t.nom) verser((s.marche ||= {})[t.nom] ||= {}, t, vive);
    // Tout ce qui est rangé au nom du séjour suit. La carte gardée sans réseau ne couvre pas le nouveau chemin : elle est à refaire.
    const PAR_NOM = ['activites', 'marche', 'fait', 'coches', 'pret'], pret = !!s.pret?.[t.nom], avant = { t, f: s.fiches[k], c, ...Object.fromEntries(PAR_NOM.map(x => [x, s[x]])) }, neuf = { t: p, f: s.fiches[k] && !s.fiches[k].parIA ? { ...ficheBase(p, c), budget: s.fiches[k].budget } : null, c: nuitsApres(c, t, o) };
    for (const x of PAR_NOM) { const { [t.nom]: la, ...reste } = s[x] || {}; neuf[x] = s[x] && (la ? { ...reste, [p.nom]: la } : reste); }
    if (neuf.coches) neuf.coches = Object.fromEntries(Object.entries(s.coches).map(([x, v]) => [x.startsWith(`${t.nom}|`) ? p.nom + x.slice(t.nom.length) : x, v])); if (neuf.marche?.[p.nom]) neuf.marche[p.nom] = jours.reduce((m, j) => garderAcquis(m, t, j), neuf.marche[p.nom]); if (neuf.pret) delete neuf.pret[p.nom];
    const poser = x => { const { nom: de, garde: retenu } = s.props[k]; if (retenu) x.t.garde = true; else delete x.t.garde; s.props[k] = x.t; if (s.ouverte === de) s.ouverte = x.t.nom; for (const n of PAR_NOM) if (x[n]) s[n] = x[n]; else delete s[n]; s.criteres = x.c; if (ici()) { etat.criteres = nettoyer(x.c); remplir(etat.criteres); brouillon(); } changerTrace(s.id, de, x.t); if (x.f) s.fiches[k] = x.f; else delete s.fiches[k]; if (s.refuges) accrocher(s.props, s.refuges); sauver().then(memoSejour); if (ici()) { afficherFiche.garde = true; montrerFiche(false, true); } };
    poser(neuf); dire(ditChange(o, { pret, groupe: !!s.groupe }), 'Annuler', () => poser(avant));
  } catch (err) { b.disabled = false; b.textContent = texte; dire(expliquer(err)); }
}
async function affiner(b) {
  const s = etat.s, moi = etat.course, nom = b.textContent, suivre = t => { if (moi !== etat.course) throw new Annule(); b.textContent = `${t}…`; }; b.disabled = true;
  try {
    const zone = await zoneDe(s, suivre), l = await concevoir(zone, s.criteres, suivre, s.props.filter(p => !p.parIA), s.envies); if (moi !== etat.course) return;
    const neufs = []; for (const p of l) neufs.push({ ...enrichir(zone.reseau ? await controler(p, zone, s.criteres, s.pays === 'fr') : p, zone, s.pays, s.criteres.saison === 'hiver'), parIA: true });
    if (zone.reseau) for (const p of neufs) { p.planB = plansB(p, zone, s.criteres); cheminsBis(p, zone, s.criteres); contourner(p, zone, s.criteres); } if (zone.relief) await ensoleiller(neufs, s.criteres, zone.relief).catch(() => {}); s.fiches = {}; delete s.ouverte; s.props = [...neufs, ...s.props].slice(0, 10); if (s.refuges) accrocher(s.props, s.refuges); etat.i = -1; await sauver(); if (etat.vue === 'choix') montrerChoix();
  } catch (e) { if (!(e instanceof Annule) && moi === etat.course) erreur(e); } finally { b.disabled = false; b.textContent = nom; majCout(); }
}

// ---- Fiche : la version de base s'affiche tout de suite, l'IA la complète ensuite ----
let enCours = null;
async function choisir(i) {
  const s = poserChoix(etat.s, i), t = s.props[i]; if (s.choix) { etat.criteres = nettoyer(s.criteres); fondPays(s.pays); } etat.i = i; etat.course++; s.fiches[i] ??= ficheBase(t, s.criteres); sauver();
  const lancer = pret() && !s.fiches[i].parIA && enCours !== t; if (lancer) enCours = t; montrerFiche();
  if (!lancer) return;
  try { const f = await rediger(t, { parcs: etat.zone?.parcs || [] }, s.criteres, () => {}); s.fiches[i] = f; if (enCours === t) enCours = null; await (etat.s === s ? garder : garderAncien)(s); if (etat.s === s && etat.i === i && etat.vue === 'fiche') { afficherFiche.garde = true; montrerFiche(false, true); dire('Fiche complétée par l’IA'); } }
  catch (e) { if (etat.s === s && etat.i === i && etat.vue === 'fiche') { $('ia-etat')?.remove(); erreur(new Error(`${expliquer(e)} La fiche de base reste valable.`)); } } finally { if (enCours === t) enCours = null; majCout(); }
}
function montrerFiche(historique = true, surPlace = false) {
  const s = etat.s, t = s.props[etat.i], f = s.fiches[etat.i] ??= ficheBase(t, s.criteres); if (s.ouverte !== t.nom) { s.ouverte = t.nom; sauver(); } // « Démarrer » repart de l'itinéraire ouvert en dernier
  afficherFiche({ t, f, c: s.criteres, s, sauver, relief, suivreIci, lancerJour, nomDepart: nomDepart(s, etat.i), modifier: s.traceur ? () => traceur.modifier(s) : null, garder: boutonGarder(s, etat.i), enregistrer: () => { enregistrer(s, etat.i); majGarder(s); }, autres, complet: s.groupe?.vote ? null : refugeComplet, versions: surVersions, groupe: dispo ? () => ouvrirGroupe(s, etat.i) : null, envoyer: dispo && !s.groupe?.vote ? () => proposerEnvoi(s, etat.i) : null, avis: s.groupe?.vote ? null : boutonAvis(t.monAvis, () => noterItineraire(s, etat.i)), allerAuSac, detours: surDetours, urgence: () => sos(), redessiner: m => { afficherFiche.garde = true; montrerFiche(false, true); dire(m); }, iaEnCours: enCours === t, changerDate: d => { s.criteres = { ...s.criteres, date: d }; etat.criteres = s.criteres; if (!s.traceur) { remplir(s.criteres); brouillon(); } sauver(); afficherFiche.garde = true; montrerFiche(false, true); dire(`Départ le ${jourFr(d)}`); } });
  if (!surPlace) montrer('fiche', historique); dessiner(t, contexte(), !surPlace); if (s.groupe?.vote || s.groupe?.i === etat.i) reprendreGroupe(s);
}

// ---- Mes séjours ----
async function compter() { const l = await lister(), n = l.length; compter.ids = new Set(l.map(s => s.id)); const apart = await lireApart(); reperer(l, sejourEnCours()); majAccueil(); const tout = rassembler(l, apart); majCollection(l, bilansLibres(apart), tout); synchroniser(tout); tenirRappels(); $('activites-accueil').hidden = !tout.length; $('compte').textContent = n; $('compte').hidden = !n; $('ouvrir-sejours').setAttribute('aria-label', n ? `Mes séjours : ${n}` : 'Mes séjours'); }
// `seuls` : la liste ne montre que ce qui est enregistré.
async function ouvrir(id, i, historique = true, seuls = false) {
  const s = await lireSejour(id); if (!s?.props?.length) return false; for (const p of s.props) situerSpots(p); if (s.props[i]) poserChoix(s, i); etat.s = s; etat.seuls = seuls ? s.id : null; etat.zone = null; etat.criteres = nettoyer(s.criteres); if (!s.traceur) remplir(etat.criteres); fondPays(s.pays); etat.i = s.props[i] ? i : i == null && s.props.length === 1 ? 0 : -1;
  if (etat.i >= 0) montrerFiche(historique); else montrerChoix(historique); return true;
}
async function listerSejours(quoi = null) {
  const tous = await lister(), rec = await recentes(); if (quoi) listerSejours.quoi = quoi; const sorties = listerSejours.quoi === 'sorties', l = tous.filter(s => !!s.classique === sorties), vues = rec.filter(s => !!s.classique === sorties), quand = s => new Date(s.id).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
  const lieu = s => `${s.nom}${s.versNom ? ` vers ${s.versNom}` : ''}, ${s.criteres.jours} jour${s.criteres.jours > 1 ? 's' : ''}`, genre = s => (s.traceur ? 'Tracé par toi' : s.classique ? 'Sorties d’un jour' : s.criteres.saison === 'hiver' ? 'Hiver' : 'Été');
  // Un seul itinéraire enregistré : c'est lui qu'on voit et qu'on ouvre. Plusieurs : leur liste, sans le reste de la recherche.
  const ligne = s => { const c = s.criteres, g = enregistres(s), seul = g.length === 1 ? s.props[g[0]] : null, entrer = () => ouvrir(s.id, seul ? g[0] : undefined, true, true); return el('li', {}, el('button', { type: 'button', class: 'ouvrir', onclick: entrer }, el('strong', {}, seul ? seul.nom : lieu(s)), el('span', { class: 'note' }, seul ? `${s.traceur ? 'Tracé par toi' : s.classique ? `Autour de ${s.nom}` : lieu(s)}, ${s.classique ? `${ALLURES[s.criteres.activite]?.[0].toLowerCase() || 'marche'}, ` : ''}${km(seul.bilan.km)} km` : g.length ? `${g.length} itinéraires enregistrés : ${g.map(i => s.props[i].nom).join(', ')}` : `${genre(s)}, ${s.props.length} proposition${s.props.length > 1 ? 's' : ''}, à partir de ${km(Math.min(...s.props.map(x => x.bilan.km)))} km`), el('span', { class: 'note' }, `${c.date ? `Départ le ${jourFr(c.date)}. ` : ''}${s.traceur ? 'Tracé' : 'Cherché'} le ${quand(s)}${s.fait ? '. Réalisé' : ''}`)),
    el('button', { type: 'button', class: 'rond etoile', 'aria-pressed': String(!!s.favori), 'aria-label': `Garder ${s.nom} en favori`, onclick: async () => { s.favori = !s.favori; await garder(s); if (etat.s?.id === s.id) etat.s.favori = s.favori; listerSejours(); } }, picto('etoile')),
    el('div', { class: 'rang' }, tracePrevue(s, sejourEnCours()) >= 0 ? el('button', { type: 'button', class: 'principal', onclick: () => (enMarche()?.sejour === s.id ? allerActivite() : (i => (departDirect(s, i) ? partirJour(s, i, leJour(s, i)) : allerDemarrer({ id: s.id, i })))(tracePrevue(s, sejourEnCours()))) }, picto('depart', 20), enMarche()?.sejour === s.id ? 'En cours' : nomDepart(s, tracePrevue(s, sejourEnCours()))) : null, dispo && s.groupe ? el('button', { type: 'button', class: 'second du-groupe', onclick: async () => { await ouvrir(s.id, s.groupe.i); ouvrirGroupe(s, s.groupe.i); } }, picto('groupe', 20), s.groupe.vote ? 'Voir le vote' : 'Voir le groupe') : null, el('button', { type: 'button', class: 'second', onclick: entrer }, 'Ouvrir')), el('details', { class: 'plus' }, el('summary', {}, 'Modifier ou supprimer'), el('div', { class: 'rang' }, el('button', { type: 'button', class: 'second', onclick: () => { if (s.traceur) return traceur.modifier(s); if (s.classique) return allerEntrainement(); etat.criteres = nettoyer(c); remplir(etat.criteres); brouillon(); noterFini(false); montrer('form'); } }, s.traceur ? 'Modifier le tracé' : s.classique ? 'Chercher une autre sortie' : 'Modifier la recherche'), el('button', { type: 'button', class: 'second', onclick: async () => { if (enMarche()?.sejour === s.id) return dire('Une activité tourne sur ce séjour : termine-la avant de le supprimer'); if (sejourEnCours()?.id === s.id) return dire('Ce séjour est en cours : termine-le avant de le supprimer', 'L’ouvrir', () => ouvrir(s.id, sejourEnCours().i)); await oublier(s.id); compter(); listerSejours(); dire(`${s.nom} supprimé`, 'Annuler', async () => { await garder(s); compter(); listerSejours(); }); } }, 'Supprimer')))); };
  const groupe = (t, x) => (x.length ? [el('h2', {}, t), el('ul', { class: 'sejours' }, x.map(ligne))] : []);
  $('vue-sejours').replaceChildren(onglets(sorties ? 'sorties' : 'sejours', allerRange), el('header', { class: 'titre' }, el('h1', {}, sorties ? 'Mes sorties' : 'Mes séjours'), el('p', { class: 'note' }, sorties ? 'Tes courses et tes randos d’un jour, sur cet appareil. Elles restent lisibles sans réseau.' : 'Ceux que tu as enregistrés, sur cet appareil. Ils restent lisibles sans réseau.')), dispo ? blocRecus() : '',
    ...(l.length ? [...groupe('Favoris', l.filter(s => s.favori)), ...groupe(l.some(s => s.favori) ? 'Les autres' : sorties ? 'Enregistrées' : 'Enregistrés', l.filter(s => !s.favori))] : [el('div', { class: 'vide' }, el('h2', {}, 'Rien pour l’instant'), el('p', {}, sorties ? 'Trace ton parcours ou trouve une sortie autour d’un lieu, puis touche « Enregistrer ».' : 'Lance une recherche, puis touche « Enregistrer » sur le séjour qui te plaît.'), el('button', { type: 'button', class: 'principal', onclick: () => (sorties ? allerEntrainement() : montrer('form')) }, sorties ? 'Aller à l’entraînement' : 'Chercher un séjour'))]),
    ...(vues.length ? [el('details', { class: 'plus', id: 'recentes' }, el('summary', {}, 'Dernières recherches, pas enregistrées'), el('p', { class: 'note' }, 'Les 3 dernières restent ici. Les plus anciennes s’effacent toutes seules.'), el('ul', { class: 'sejours' }, vues.map(s => el('li', {}, el('button', { type: 'button', class: 'ouvrir', onclick: () => ouvrir(s.id) }, el('strong', {}, s.traceur ? s.props[0].nom : lieu(s)), el('span', { class: 'note' }, `${genre(s)}, ${s.traceur ? `${km(s.props[0].bilan.km)} km. Tracé` : `${s.props.length} proposition${s.props.length > 1 ? 's' : ''}. Cherché`} le ${quand(s)}`))))))] : []),
    ...(l.length && !natif && !navigator.standalone && /iPhone|iPad/.test(navigator.userAgent) ? [el('div', { class: 'avis', style: 'max-width:none' }, el('strong', {}, 'Pour ne rien perdre sur iPhone'), el('p', {}, 'Safari peut effacer ces données après 7 jours sans visite. Ajoute l’app à ton écran d’accueil : Partager, puis « Sur l’écran d’accueil ». Fais-le avant ta prochaine recherche, car l’app installée a sa propre mémoire.'))] : []));
}
// Rien que des sorties sur cet appareil : la page s'ouvre dessus.
$('ouvrir-sejours').addEventListener('click', async () => { etat.course++; montrer('sejours'); dessiner(null); const l = [...await lister(), ...await recentes()]; listerSejours(l.length && l.every(s => s.classique) ? 'sorties' : 'sejours'); });
$('ouvrir-groupes').addEventListener('click', () => allerRange('groupes'));

// ---- Mes activités : les journées terminées, avec leur trace ----
const allerRange = k => { etat.course++; montrer(k === 'sorties' ? 'sejours' : k); dessiner(null); return k === 'groupes' ? listerGroupes() : k === 'activites' ? listerActivites() : k === 'materiel' ? listerMateriel() : k === 'amis' ? listerAmis() : k === 'collection' ? listerCollection() : k === 'defi' ? listerDefi() : k === 'ajout' ? ouvrirAjout() : k === 'feed' ? listerFeed() : listerSejours(k); };
async function listerActivites() { const l = rassembler(await lister(), await lireApart()); montrerJournal(l, { defi: await carteDefi(l), ouvrir: a => voirActivite(a.id), haut: haut('activites'), demarrer: () => $('ouvrir-demarrer').click(), ajouter: () => allerRange('ajout') }); }
async function voirActivite(id, historique = true) {
  const course = ++etat.course, tout = rassembler(await lister(), await lireApart()), a = tout.find(y => y.id === id); if (course !== etat.course) return; if (!a) { montrer('activites', false); dessiner(null); return listerActivites(); }
  const s = a.sejour == null ? null : await lireSejour(a.sejour), i = s ? s.props.findIndex(t => t.nom === a.nom) : -1, l = morceaux(a.x); if (course !== etat.course) return; etat.activite = id; montrer('activite', historique); if (a.x.salle) document.body.dataset.salle = '';
  const neuve = voirActivite.finie === id && proposerPublier(a); montrerActivite(a, { gagne: voirActivite.finie === id ? [motDeFin(a, tout), neuve] : null, publier: neuve ? null : boutonPublier(a), toutes: () => allerRange('activites'), changer: a.x.libre ? () => changerType(a) : null, voirSejour: i >= 0 ? () => ouvrir(s.id, i) : null, supprimer: () => supprimerActivite(a), ...(l.length && !a.x.monAvis && voirActivite.finie === id ? { proposer: proposerAvis(n => noterActivite(a, n), () => { voirActivite.finie = null; voirActivite(id, false); }) } : { avis: l.length ? boutonAvis(a.x.monAvis, () => noterActivite(a), 'noter-activite') : null }) });
  dessiner(i >= 0 ? s.props[i] : null, contexte()); montrerParcouru(l); if (l.length) cadrer({ etapes: l.map(coords => ({ coords })) });
  // La montée d'une activité libre s'affine avec le relief : une seule fois, quand le réseau le permet.
  if (!aRecaler(a.x)) return; const x = await avecRelief(a.x); if (!x || !(await lireApart()).some(y => y.id === id) || !await garderApart({ ...a, x })) return; compter(); if (etat.vue === 'activite' && etat.activite === id) voirActivite(id, false);
}
// Trompé de type au départ. Profil, timbres, défi et sauvegarde se recalculent tous depuis le journal. L'itinéraire déjà partagé, lui, ne peut pas changer de type.
function changerType(a) {
  demanderType(a.x.type, async type => {
    const avant = rassembler(await lister(), await lireApart()), ici = avant.find(y => y.id === a.id); if (!ici) return; const neuf = corrigerType(ici, type);
    if (!await garderApart(neuf)) return dire('Pas encore enregistrée. Réessaie.'); corrigerTimbres(avant, avant.map(y => (y.id === a.id ? neuf : y))); await compter(); if (etat.vue === 'activite' && etat.activite === a.id) await voirActivite(a.id, false); dire(`Activité changée : ${TYPES[type][0]}`);
  }, { note: a.x.monAvis?.parcours ? 'Ton itinéraire partagé sur la carte garde l’ancienne activité. Pour la corriger, retire-le de la carte avec « Modifier mon avis », puis partage-le à nouveau.' : null });
}
async function supprimerActivite(a) {
  const s = a.present ? await sejourDe(a) : null, avant = s?.activites; if (s) { const l = (avant?.[a.nom] || []).filter(x => x.id !== a.id), { [a.nom]: _, ...x } = avant || {}; s.activites = l.length ? { ...x, [a.nom]: l } : x; await garder(s); } if (a.x.libre) plierLibre(bilanLibre(a)); await retirerActivite(a.id); compter(); allerRange('activites');
  dire('Activité supprimée', 'Annuler', async () => { if (s) { s.activites = avant; await garder(s); } else await garderApart(a); compter(); if (etat.vue === 'activites') listerActivites(); });
}
$('activites-accueil').prepend(picto('trace', 18)); $('activites-accueil').addEventListener('click', () => allerRange('activites'));

// ---- Discussion ----
const bulle = (texte, moi) => { $('fil').append(el('div', { class: `bulle${moi ? ' moi' : ''}` }, texte)); $('fil').scrollTop = 1e6; };
$('form-chat').addEventListener('submit', async ev => {
  ev.preventDefault(); const m = $('message').value.trim(), envoi = ev.target.querySelector('button'); if (!m || envoi.disabled) return;
  bulle(m, true); $('message').value = ''; envoi.disabled = true; envoi.textContent = 'Lecture…'; $('erreur').hidden = true;
  try { const r = await etat.conversation.envoyer(m, lire()), neuf = Object.fromEntries(Object.entries(r.criteres).filter(([, v]) => v != null)); if (neuf.kmMin || neuf.kmMax) neuf.kmTotal ??= ''; etat.criteres = nettoyer({ ...lire(), ...neuf }); remplir(etat.criteres); brouillon(); bulle(r.message); }
  catch (e) { $('message').value = m; erreur(e); } finally { envoi.disabled = false; envoi.textContent = 'Envoyer'; majCout(); }
});
$('message').addEventListener('keydown', ev => { if (ev.key === 'Enter' && !ev.shiftKey && matchMedia('(pointer:fine)').matches) { ev.preventDefault(); $('form-chat').requestSubmit(); } });
function majCout() { if (!conso.dollars) return; $('cout').hidden = false; $('cout').textContent = `IA utilisée depuis l'ouverture : environ ${conso.dollars.toLocaleString('fr-FR', { maximumFractionDigits: 2, minimumFractionDigits: 2 })} $${conso.recherches ? `, plus ${conso.recherches} recherches web facturées à part` : ''}.`; }

// ---- Réglages ----
for (const [id, m] of Object.entries(MODELES)) $('modele').append(el('option', { value: id }, m.nom));
function appliquer() {
  const cle = lireStock(sessionStorage, 'pm-cle') || lireStock(localStorage, 'pm-cle'), m = lireStock(localStorage, 'pm-modele') || 'claude-opus-5-6', k = lireStock(localStorage, 'pm-ign');
  configurer(cle, m); $('cle').value = cle || ''; $('garder').checked = !!lireStock(localStorage, 'pm-cle'); $('modele').value = m; $('cle-ign').value = k || ''; $('chat').hidden = !cle; cleIgn(k);
  if (cle && !$('fil').childElementCount) bulle('Raconte-moi ton projet : où, combien de jours, refuge ou tente, et ton budget.');
}
$('ouvrir-reglages').addEventListener('click', () => $('reglages').showModal()); $('fermer-reglages').append(picto('fermer')); $('fermer-reglages').addEventListener('click', () => $('reglages').close()); $('reglages').addEventListener('close', () => { $('confirmer-effacer').hidden = true; }); $('reglages').addEventListener('click', ev => { if (ev.target === $('reglages')) $('reglages').close(); });
$('ouvrir-aide').hidden = lireStock(localStorage, 'pm-aide') === '1'; $('ouvrir-aide').addEventListener('click', ouvrirAide); brancherTuto(); $('reglages-tuto').addEventListener('click', () => { $('reglages').close(); proposerTuto(true); }); $('reglages-aide').addEventListener('click', () => { $('reglages').close(); ouvrirAide(); }); $('aide').addEventListener('click', ev => { if (ev.target === $('aide')) $('aide').close(); });
$('exporter-donnees').addEventListener('click', async () => telecharger(`mes_donnees_${aujourdhui()}.json`, await mesDonnees(), 'application/json'));
$('reprendre-donnees').addEventListener('click', () => $('fichier-donnees').click());
$('fichier-donnees').addEventListener('change', async ev => {
  const f = ev.target.files[0]; if (!f) return; let r = null; try { r = await reprendreDonnees(await f.text()); } catch { /* fichier illisible */ } ev.target.value = '';
  if (!r) return dire('Ce fichier ne vient pas de « Télécharger mes données »'); const s = n => `${n} séjour${n > 1 ? 's' : ''}`;
  compter(); vetir(); $('reglages').close(); dire([r.repris || !(r.deja || r.rates) ? `${s(r.repris)} repris` : '', r.deja ? `${s(r.deja)} déjà ici` : '', r.rates ? `${s(r.rates)} illisible${r.rates > 1 ? 's' : ''}` : ''].filter(Boolean).join(', '));
});
$('effacer-donnees').addEventListener('click', () => { $('effacer-compte').hidden = !monProfil(); $('effacer-sejour').hidden = !sejourEnCours(); $('confirmer-effacer').hidden = false; $('effacer-non').focus(); }); $('effacer-non').addEventListener('click', () => { $('confirmer-effacer').hidden = true; });
$('effacer-oui').addEventListener('click', async ev => { ev.target.disabled = true; etat.course++; if (partage()) await Promise.race([cacher(), new Promise(ok => setTimeout(ok, 5000))]).catch(() => {}); oublierPartage(); arreterTerrain(); abandonner(); quitterDirect(); await quitterCompte(); await oublierCles(); await toutEffacer(); location.replace(location.pathname); });
$('form-reglages').addEventListener('submit', () => { const cle = $('cle').value.trim() || null, g = $('garder').checked; ecrire(sessionStorage, 'pm-cle', cle); ecrire(localStorage, 'pm-cle', g ? cle : null); ecrire(localStorage, 'pm-modele', $('modele').value); ecrire(localStorage, 'pm-ign', $('cle-ign').value.trim() || null); appliquer(); if (etat.vue === 'choix') montrerChoix(false); });
$('effacer').addEventListener('click', () => { for (const s of [sessionStorage, localStorage]) for (const k of ['pm-cle', 'pm-ign']) ecrire(s, k, null); appliquer(); $('reglages').close(); });

brancherLisible(); brancherOptions(); $('ouvrir-aide').prepend(picto('aide', 20)); $('reglages-confidentialite').addEventListener('click', ouvrirConfidentialite); $('reglages-conditions').addEventListener('click', ouvrirConditions); $('ligne-notifs').hidden = !reglerPossible(); $('reglages-notifs').addEventListener('click', () => { $('reglages').close(); ouvrirNotifications(); }); $('reglages-langue').addEventListener('click', () => { $('reglages').close(); ouvrirLangue(); }); $('reglages-themes').addEventListener('click', () => { $('reglages').close(); ouvrirThemes(); }); vetir(); majInstaller();
$('reglages-accueil').addEventListener('click', () => { $('reglages').close(); installer(); });

// ---- Compte et groupe ----
const lireLienRecu = l => { if (l.type === 'suivre') { if (lienSuivi()?.id !== l.id || lienSuivi().cle !== l.cle) { location.hash = `suivre=${l.id}.${l.cle}`; return; } etat.course++; montrer('suivi', false); dessiner(null); suivreProches(l); } else { history.replaceState(history.state, '', location.pathname + location.search); ecrire(sessionStorage, 'pm-invitation', `#rejoindre=${l.id}.${l.code}.${l.cle}`); if (entre) rejoindre(l); } };
brancherSauvegarde({ compter });
brancherCompte({ sauvegarde: blocSauvegarde, oublierCles, releve: () => { relever(true); veillerDemandes(); veillerAppels(); }, ouvrir: lireLienRecu, regler: n => { if (etat.vue !== 'form') montrer('form'); ouvrirReglage('distance'); form.elements.activite.value = saison() === 'hiver' ? form.elements.activite.value : 'rando'; appliquerNiveau(Math.min(n, niveaux().length - 1)); form.dispatchEvent(new Event('input', { bubbles: true })); majNiveau(); dire(`Allure réglée sur ${niveaux()[Math.min(n, niveaux().length - 1)][0]}`); }, efface: () => { oublierPartage(); arreterTerrain(); quitterDirect(); },
  // Par-dessus un séjour déjà ouvert : on entre pour faire quelque chose, puis on revient exactement là.
  porte: ({ pourquoi, ensuite, ecran }) => ouvrirPorte({ pourquoi, ecran, ensuite, retour: () => {}, allure: allureDe, entrer: r => { if (r) reglerSur(r); entre = true; ensuite?.(); } }) });
brancherGroupe({ amis: id => choisirAmis({ id }), course: partirCourse, sauver: async s => { let x = s; if (etat.s?.id === s.id && etat.s !== s) { x = etat.s; for (const k of ['groupe', 'equipe']) if (s[k]) x[k] = s[k]; else delete x[k]; } await garder(x); compter(); if (etat.vue === 'fiche' && etat.s?.id === s.id) $('en-groupe')?.replaceChildren(picto('groupe', 20), s.groupe?.vote ? 'Voir le vote' : s.groupe ? 'Voir le groupe' : 'Partir en groupe'); },
  // Le vote est clos : le séjour retenu prend la place des options, sans couper un guidage en cours.
  remplacer: async s => { await garder(s); compter(); if (etat.s?.id !== s.id || document.body.classList.contains('sur-terrain')) return; etat.s = s; etat.i = 0; if (['choix', 'fiche'].includes(etat.vue)) await ouvrir(s.id, 0, false); }, marcher: () => { arreterTerrain(); suivreIci(); }, arreter: arreterTerrain, enMarche, demarrer: s => allerDemarrer({ id: s.id, i: s.groupe.i }), sac: allerAuSac, chemins: () => $('o1')?.click(), lister, sejours: () => $('ouvrir-sejours').click(), trouver: async id => (await lister()).find(s => s.groupe?.id === id) || null, ouvrir: (id, i) => ouvrir(id, i) });
brancherEnsemble({ lister, enMarche, change: () => { if (etat.vue === 'demarrer') redireDepart?.(); }, rejoindre: (s, j) => partirJour(s, s.groupe.i, s.props[s.groupe.i].etapes[j] ? j : jourPrevu(s, s.props[s.groupe.i]) ?? 0, true) });
brancherMateriel({ page: () => allerRange('materiel'), haut: haut('materiel') }); $('moi').addEventListener('close', majHautProfil); brancherPublic(p => [etatAmi(p), amiDe(p), abonner(p)]); brancherAmis({ haut: haut('amis'), page: () => allerRange('amis'), profil: ouvrirProfil, profilDe: ouvrirProfilDe, course: partirCourse, enMarche, lien: rejoindre, texteLien: lienCourse, compter, refaire: refaireParcours }); brancherAvis(); brancherModeration(); brancherPret({ profil: ouvrirProfil, affaires: () => allerMateriel(null, true), refaire: () => { if (etat.vue === 'materiel') listerMateriel(); } }); { let vu = 0; document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - vu > 3e5) { vu = Date.now(); verifierPret(); } }); }
brancherEnvoi({ page: () => $('ouvrir-sejours').click(), ouvrir: (id, i) => ouvrir(id, i), sauver: async s => { if (!await garder(s)) throw Object.assign(new Error('Ce téléphone n’a pas pu le garder. Libère de la place, puis réessaie.'), { clair: true }); compter(); } });
brancherFeed({ ajouter: () => allerRange('ajout'), page: () => allerRange('feed'), amis: () => allerRange('amis'), refaire: (lignes, nom) => refaireParcours(aRefaire(lignes), nom), activites: async () => rassembler(await lister(), await lireApart()), demarrer: () => { if (enMarche()) return allerActivite(); ecrire(localStorage, 'pm-depart', 'libre'); allerDemarrer(); }, type: async a => { const s = a?.present ? await sejourDe(a) : null; return s ? activiteDe(s.criteres) : 'rando'; }, noter: marquerActivite, marquer: async (feed, neuf) => { const a = rassembler(await lister(), await lireApart()).find(y => y.x.feed === feed); if (a) await marquerActivite(a, { feed: neuf }); } });
// Une activité ajoutée après coup se range avec les autres, puis s'ouvre, prête à être publiée.
brancherAjout({ activites: async () => rassembler(await lister(), await lireApart()), garder: async (nom, x) => { if (!await garderApart(ficheActivite({ id: null }, nom, x))) return false; activiteNeuve(); await compter(); history.replaceState({ vue: 'activites' }, ''); voirActivite.finie = x.id; await voirActivite(x.id); return true; } });
// Tirer la page vers le bas : ce qui vient des autres est redemandé, le reste est relu sur le téléphone.
const ACTUALISER = { form: () => veillerFeed(true), feed: () => listerFeed(true), activites: listerActivites, amis: listerAmis, defi: listerDefi, groupes: listerGroupes, sejours: () => listerSejours(), materiel: listerMateriel, collection: listerCollection };
brancherTirer({ peut: () => entre && Object.hasOwn(ACTUALISER, etat.vue), rafraichir: async () => { if (navigator.onLine === false) return dire('Pas de réseau pour mettre la page à jour'); const v = etat.vue; perimerDefi(); veillerDemandes(); veillerAppels(); await compter(); if (etat.vue === v) await ACTUALISER[v](); } });
brancherDefi({ activites: async () => rassembler(await lister(), await lireApart()), page: () => allerRange('defi'), amis: () => allerRange('amis'), sortir: () => allerRange('activites'), compter, demarrer: () => { if (enMarche()) return allerActivite(); ecrire(localStorage, 'pm-depart', 'libre'); allerDemarrer(); }, garder: async (nom, x) => { const ok = await garderApart(ficheActivite({ id: null }, nom, x)); await compter(); return ok; } });
brancherCollection({ fermer: () => ['activites', 'defi', 'materiel', 'amis', 'collection'].includes(etat.vue) && (quitterProfil(), true), existe: id => !!compter.ids?.has(id), page: () => allerRange('activites'), cartes: () => allerRange('collection'), haut: haut('collection'), sejours: () => $('ouvrir-sejours').click(), ouvrir: async (id, nom) => { const s = await lireSejour(id), i = s?.props.findIndex(t => t.nom === nom); if (s) ouvrir(id, i >= 0 ? i : null); } });
addEventListener('hashchange', () => { const l = dispo && lireLien(location.hash); if (l) lireLienRecu(l); });

// ---- Démarrage : on reprend exactement où on en était ----
async function demarrer() {
  history.replaceState({ vue: 'form' }, ''); let c = null, ou = null; try { c = JSON.parse(lireStock(localStorage, 'pm-criteres')); ou = JSON.parse(lireStock(localStorage, 'pm-ou')); } catch { /* premier passage */ }
  if (fini() && !['attente', 'choix', 'fiche', 'massifs', 'surprise'].includes(ou?.vue)) { c = habitudes(c); if (c.saison) ecrire(localStorage, 'pm-criteres', JSON.stringify(nettoyer(c))); else { c = null; ecrire(localStorage, 'pm-criteres', null); } noterFini(false); surpriseVue.remettre(); } if (c && c.denivele == null) delete c.dplusJour; // la montée devient une option, éteinte au départ
  // Réglage gardé d'avant : T4 ou T5 n'était qu'un plafond. Une seule fois, il devient ce qu'on cherche.
  if (c && !lireStock(localStorage, 'pm-vise') && +c.sac >= 4 && c.saison !== 'hiver' && /^(rando|trail)$/.test(c.activite || 'rando')) c.technique = true; ecrire(localStorage, 'pm-vise', '1');
  etat.criteres = nettoyer(c || {}); remplir(etat.criteres); appliquer();
  // Dernière fiche de l'ancienne version : elle rejoint l'historique.
  try { const v = JSON.parse(lireStock(localStorage, 'pm-fiche')); if (v?.t) { await garder({ id: Date.now(), nom: v.c?.zone || v.t.nom, criteres: nettoyer(v.c || {}), pays: v.t.pays, avis: ['Séjour créé avec une ancienne version : relance la recherche pour profiter des nouveaux contrôles.'], props: [v.t], fiches: { 0: v.f } }); ecrire(localStorage, 'pm-fiche', null); } } catch { ecrire(localStorage, 'pm-fiche', null); }
  compter(); lister().then(doubler).catch(() => {}); const activite = await reprendre().catch(() => null); const recu = dispo && lireLien(location.hash); const invite = recu || (dispo && lireLien(lireStock(sessionStorage, 'pm-invitation'))); if (invite) { lireLienRecu(invite); return; } 
  etat.dans = ''; const tuto = () => { if (!urgenceEnCours()) proposerTuto(); }; // sur n'importe quelle page : l'app rouvre là où on l'avait laissée
  // Un séjour en cours passe avant tout le reste : c'est lui qui s'ouvre, avec le guidage là où il en était.
  if (activite?.libre) { await memoSejour(); allerLibre(); return; } if (activite && await ouvrir(activite.sejour, activite.i)) { await memoSejour(); suivreIci(); return; }
  let ec = sejourEnCours(); if (!ec) { const x = aCommencer(await lister()); if (x) { ec = commencer(x.s, x.i); setTimeout(() => dire('Ton séjour commence : l’app reste dessus jusqu’au retour'), 400); } } await memoSejour();
  if (ec && await ouvrir(ec.id, ec.i)) { if (guidait()) suivreIci(); return; }
  if (ou?.id && ['choix', 'fiche'].includes(ou.vue)) { etat.dans = ou.dans || ''; if (await ouvrir(ou.id, ou.vue === 'fiche' ? ou.i : -1, true, !!ou.seuls)) return tuto(); }
  let sortie = null; try { sortie = JSON.parse(lireStock(localStorage, SORTIE_EN_COURS)); } catch { /* rien en cours */ } ecrire(localStorage, SORTIE_EN_COURS, null); if (ou?.vue === 'attente' && sortie?.nom) { sessionStorage['pm-sortie-reprise'] ? erreur(new Error('La recherche de sorties s’est interrompue. Relance-la.')) : (sessionStorage['pm-sortie-reprise'] = '1', sortiesIci(sortie)); return; }
  if (ou?.vue === 'attente' && (etat.criteres.zone || etat.criteres.notes)) { const n = (+lireStock(localStorage, 'pm-reprise') || 0) + 1; if (n <= 2) { dire('La page s’est rechargée : je reprends ta recherche'); chercher(n, encours()); } else erreur(new Error('Ton téléphone a fermé la page trois fois pendant le calcul, sans doute par manque de mémoire. Ferme tes autres onglets, ou réduis le rayon à 12 km dans « Date, budget et route », puis relance.')); } if (['demarrer', 'sejours', 'activites', 'materiel', 'groupes', 'collection', 'surprise', 'massifs', 'entrainement', 'tracer', 'carte'].includes(ou?.vue)) aller(ou.vue);
  if (etat.vue !== 'attente') tuto();
}
// L'allure et les nuits choisies en créant le compte remplissent la première recherche.
const allureDe = sport => NIVEAUX.ete[niveauConseille(sport) ?? 0];
function reglerSur(r) {
  const [, a, b, d, v] = allureDe(r.sport); let c = {}; try { c = JSON.parse(lireStock(localStorage, 'pm-criteres')) || {}; } catch { /* premier passage */ }
  ecrire(localStorage, 'pm-criteres', JSON.stringify({ ...c, ...(r.sport ? { kmMin: a, kmMax: b, rythme: +v, denivele: false, dplusMin: Math.round(d * .3 / 50) * 50, dplusMax: Math.round(d * 1.3 / 50) * 50 } : {}), mode: r.mode, personnes: r.personnes }));
}
brancherPorte(() => sos());
const lancer = () => demarrer().finally(() => { const x = urgenceEnCours(); if (x) sos(x); setTimeout(verifierSession, 4000); setTimeout(veillerSauvegarde, 7000); setTimeout(verifierPret, 4500); setTimeout(verifierModeration, 6000); setTimeout(veiller, 1500); setTimeout(notifier, 2000); });
// Une invitation s'affiche d'elle-même ; une demande ouvre « Mes amis », sauf en pleine activité, où l'on propose seulement.
const notifier = () => { const page = () => allerRange('amis'); tenirNotifs(); ecouterNotifs(() => {}, quoi => { if (quoi === 'invite') return veillerAppels(); const ou = quoi === 'bravo' ? () => allerRange('defi') : quoi === 'defi' ? () => allerRange('activites') : page; if (quoi === 'defi') perimerDefi(); if (enMarche() || urgenceEnCours() || etat.vue === 'attente') dire(quoi === 'bravo' ? 'Un ami t’encourage' : quoi === 'defi' ? 'Un ami t’invite à un défi commun' : 'Du nouveau dans tes amis', 'Voir', ou); else ou(); });
  brancherRappels({ activites: async () => rassembler(await lister(), await lireApart()), enRoute: enMarche, toucher: x => { if (enMarche() || urgenceEnCours() || etat.vue === 'attente') return; if (x.sorte === 'defi') return allerRange('defi'); if (TYPES[x.type]) retenirType(x.type); ecrire(localStorage, 'pm-depart', 'libre'); allerDemarrer(); } }); tenirRappels(); veillerFeed(); };
await demanderLangue(); // la toute première question, avant le compte et le tuto
{
  // Le formulaire est prêt avant tout : un lien de proche peut arriver alors que la porte est encore fermée.
  const l = dispo && lireLien(location.hash); etat.criteres = nettoyer({}); remplir(etat.criteres);
  if (entre) lancer(); // un lien reçu est lu après les réglages
  else if (l?.type === 'suivre') { lireLienRecu(l); const x = urgenceEnCours(); if (x) sos(x); } // les proches : sans compte
  else {
    if (l) lireLienRecu(l); ouvrirPorte({ allure: allureDe, entrer: r => { entre = true; const p = monProfil(); if (r) reglerSur(r); else if (p?.sport && !lireStock(localStorage, 'pm-criteres')) reglerSur({ ...etat.criteres, sport: p.sport }); lancer(); } });
    const x = urgenceEnCours(); if (x) sos(x);
  }
}
navigator.storage?.persist?.().catch(() => {});
// L'application embarque ses fichiers et se met à jour par l'App Store ou un nouvel APK : ni relais hors réseau, ni recherche de nouvelle version.
if (!natif && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
if (!natif) surveiller(() => dire('Une nouvelle version de l’app est prête', 'Recharger', () => location.reload()), () => etat.vue !== 'attente' && !sejourEnCours() && !enMarche());
