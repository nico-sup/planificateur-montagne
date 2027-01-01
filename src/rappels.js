// Les rappels préparés par le téléphone lui-même : une idée d'activité à son rythme, et le défi. Calculs purs ; rien n'est envoyé à un serveur.
// Jamais deux le même jour, jamais un jour où l'on a déjà bougé, et de plus en plus rares quand l'app reste fermée. Un rappel encourage, il ne compte pas les jours manqués.
import { compte } from './defi.js';
import { ecrire, lireStock } from './stockage.js';
const CLE = 'pm-rappels', JOUR = 864e5; export const HEURE = '18:00', DUREE = 14;
const propre = x => ({ idee: !!x?.idee, defi: !!x?.defi, heure: /^([01]\d|2[0-3]):[0-5]\d$/.test(x?.heure) ? x.heure : HEURE });
export const lireRappels = () => { try { return propre(JSON.parse(lireStock(localStorage, CLE))); } catch { return propre(); } }, noterRappels = x => ecrire(localStorage, CLE, JSON.stringify(propre(x)));

// Combien d'idées par semaine, au plus : le rythme du défi s'il y en a un, sinon le sport dit dans le profil. « 2 à 3 fois » commence à deux, et jamais plus de trois. 0,5 : une semaine sur deux.
export const rythme = (choix, sport) => (choix?.startsWith('rythme:') ? Math.min(3, +choix.slice(7)) : { rare: .5, hebdo: 1, souvent: 2, intense: 3 }[sport] || 1);
const PLACES = { 1: [5], 2: [2, 5], 3: [1, 3, 5] }; // lundi : 0

// Ni via ferrata, ni alpinisme, ni ski de rando, ni raquettes : on n'invite pas à aller sur une paroi ou une pente de neige. Chaque phrase peut demander un goût et une saison.
const ETE = [5, 6, 7, 8, 9, 10], HIVER = [12, 1, 2, 3];
const IDEES = {
  rando: [['Et si tu prévoyais une marche, même courte ?'], ['Une marche en forêt, ça te dit ?', 'foret'], ['Une marche au bord de l’eau, ça te dit ?', 'lacs', ETE], ['Une marche tranquille, à guetter les animaux ?', 'animaux'], ['Une marche au calme, rien que pour toi ?', 'calme'], ['Une marche avec ton appareil photo, ça te dit ?', 'photo'], ['Et si tu marchais dans un coin que tu ne connais pas ?', 'decouvrir']],
  trail: [['Une petite course tranquille, à ton allure ?'], ['Quelques foulées en forêt, à ton allure ?', 'foret']],
  skifond: [['Une sortie de ski de fond, si la neige est là ?']],
  escalade: [['Une séance d’escalade en salle, ça te dit ?']],
  renfo: [['Dix minutes de renforcement à la maison ?'], ['Un peu de renforcement avec ta musique ?', 'musique']],
  muscu: [['Une séance de musculation cette semaine ?'], ['Une séance de musculation avec ta musique ?', 'musique']],
  yoga: [['Dix minutes d’étirements pour souffler ?'], ['Un moment de yoga, au calme ?', 'calme']],
};
const APRES = { rando: 'Après ta marche', trail: 'Après ta course', escalade: 'Après ton escalade', renfo: 'Après ton renforcement', muscu: 'Après ta musculation', yoga: 'Après ton yoga' };
const DEFI = ['Dix minutes suffisent, si tu en as envie.', 'Une petite marche compte aussi.', 'Besoin de repos ? Tes jours gagnés restent.'], SEMAINE = 'Ta semaine est encore jouable, à ton rythme.';
const sorte = x => x.type || x.sorte || 'rando', iso = t => new Date(t).toLocaleDateString('sv-SE'), rang = d => Math.round(Date.parse(`${d}T12:00:00Z`) / JOUR - .5), semaineDe = n => Math.floor((n + 3) / 7); // le 1er janvier 1970 était un jeudi

// `l` : les activités du journal. Les activités aimées et celles des deux derniers mois ; celle qu'on vient de faire laisse sa place à une autre.
export function idee(n, { activites = [], gouts = [] }, l) {
  const mois = new Date(n * JOUR + JOUR / 2).getUTCMonth() + 1, faites = l.filter(a => compte(a.x) && n - rang(iso(a.x.debut)) <= 60).sort((a, b) => b.x.debut - a.x.debut).map(a => ({ k: sorte(a.x), n: rang(iso(a.x.debut)) })), derniere = faites[0] && n - faites[0].n <= 7 ? faites[0].k : null;
  const bon = k => IDEES[k] && (k !== 'skifond' || HIVER.includes(mois)); let sortes = [...new Set([...activites, ...faites.map(x => x.k)])].filter(bon).sort(); if (!sortes.length) sortes = ['rando', 'yoga'];
  const autres = sortes.filter(k => k !== derniere), choix = autres.length ? autres : sortes, k = choix[n % choix.length], textes = IDEES[k].filter(([, g, m]) => (!g || gouts.includes(g)) && (!m || m.includes(mois))), propres = textes.filter(([, g]) => g), t = propres.length ? propres : textes;
  return { type: k, titre: derniere && APRES[derniere] && derniere !== k ? APRES[derniere] : 'Une idée pour toi', texte: t[Math.floor(n / choix.length) % t.length][0] };
}
// Ce qui doit sonner, à partir de maintenant. `defi` : { depuis, choix, v, but }. `enRoute` : une activité tourne, rien aujourd'hui.
export function prevoir({ rappels, defi, sport, gouts, activites, enRoute = false, maintenant = Date.now() }) {
  const { idee: veutIdee, defi: veutDefi, heure } = rappels, [h, m] = heure.split(':').map(Number), jour0 = rang(iso(maintenant)), jours = new Set(activites.filter(a => compte(a.x)).map(a => rang(iso(a.x.debut)))), parSemaine = rythme(defi?.depuis ? defi.choix : '', sport), places = PLACES[Math.ceil(parSemaine)], o = [];
  for (let i = 0; i < DUREE; i++) {
    const n = jour0 + i, quand = new Date(maintenant); quand.setDate(quand.getDate() + i); quand.setHours(h, m, 0, 0); if (+quand <= maintenant || jours.has(n) || (enRoute && !i)) continue;
    const place = (n + 3) % 7, lundi = n - place, faits = [...jours].filter(j => j >= lundi && j < n).length; let x = null;
    const p = places.indexOf(place); if (veutIdee && p >= 0 && faits <= p && (parSemaine >= 1 || semaineDe(n) % 2 === 0) && (i < 7 || place === 5)) x = { sorte: 'idee', ...idee(n, gouts || {}, activites) };
    const atteint = defi && defi.v >= defi.but && quand.getFullYear() === new Date(maintenant).getFullYear();
    if (!x && veutDefi && defi?.depuis && !atteint) {
      // Chaque jour pour le défi quotidien, pendant une semaine, puis deux fois. Sinon une seule fois par semaine : le dernier jour où le rythme tient encore, ou le samedi.
      if (defi.choix === 'jour') { if (i < 7 || i === 9 || i === 13) x = { sorte: 'defi', titre: 'Ton défi', texte: DEFI[n % DEFI.length] }; }
      else if (defi.choix.startsWith('rythme:')) { const reste = +defi.choix.slice(7) - faits; if (reste > 0 && place === 7 - reste) x = { sorte: 'defi', titre: 'Ton défi', texte: SEMAINE }; }
      else if (!faits && place === 5) x = { sorte: 'defi', titre: 'Ton défi', texte: SEMAINE };
    }
    if (x) o.push({ i, quand: +quand, ...x });
  }
  return o;
}
