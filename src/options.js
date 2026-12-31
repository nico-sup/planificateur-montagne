// Les réglages du trajet, une ligne par question, fermées au départ. Chaque ligne dit déjà ce qui est choisi, sans l'ouvrir.
import { ecrire, lireStock } from './stockage.js';
import { el, jourFr, nb, picto, ecrit } from './ui.js';
const PICTOS = { activite: 'col', lieux: 'spot', refuges: 'lune', parcours: 'trace', distance: 'niveau', passages: 'raideur', budget: 'historique' }, SAC = ['', 'Facile', 'Montagne', 'Exigeant', 'Alpin', 'Alpin difficile'];
const liste = l => (l.length > 1 ? `${l.slice(0, -1).join(', ')} et ${l.at(-1)}` : l[0]), noms = (t, n = 2) => (t.length > n ? `${t.slice(0, n).join(', ')} et ${t.length - n} de plus` : liste(t));
const lireListe = t => { try { return JSON.parse(t || '[]'); } catch { return []; } };
// Une phrase courte par groupe, avec les mots de tous les jours.
export function resumes(c) {
  const hiver = c.saison === 'hiver', lieux = lireListe(c.passages).map(x => x.nom), nuits = lireListe(c.nuits).filter(x => x.n < c.jours).sort((a, b) => a.n - b.n).map(x => x.nom), voit = c.notes?.trim();
  const vf = c.ferrataDure ? 'via ferrata difficile' : 'via ferrata', sans = [c.eviterCables && 'câbles', c.eviterFerrata && 'via ferrata', c.eviterGlacier && 'glacier'].filter(Boolean), avec = [!c.eviterCables && 'câbles', !c.eviterFerrata && vf, !c.eviterGlacier && 'glacier'].filter(Boolean);
  return {
    activite: c.nomActivite || '',
    lieux: lieux.length ? `Passe par ${noms(lieux)}${voit ? ', et ta description' : ''}` : voit ? `« ${voit.length > 42 ? `${voit.slice(0, 40).trim()}…` : voit} »` : 'L’app choisit les plus beaux',
    refuges: `${{ refuge: 'En refuge', tente: 'Sous tente', mixte: 'Refuge ou camping' }[c.mode]}${nuits.length ? ` : ${noms(nuits)}` : ''}`,
    parcours: c.arrivee ? `Traversée jusqu’à ${c.arrivee}` : c.forme === 'boucle' ? 'Boucle : retour au point de départ' : c.forme === 'traversee' ? 'Traversée : arrivée ailleurs' : 'Boucle ou traversée',
    distance: `${c.nomNiveau || 'Sur mesure'}, ${c.kmTotal ? `environ ${nb(c.kmTotal)} km en tout` : `${c.kmMin} à ${c.kmMax} km par jour`}${c.denivele ? `, ${nb(c.dplusMin)} à ${nb(c.dplusMax)} m de montée` : ', montée libre'}`,
    passages: `${c.technique && !c.ferrataDure ? 'Terrain technique recherché, ' : ''}${c.technique && !c.ferrataDure ? SAC[c.sac].toLowerCase() : SAC[c.sac]} au plus${hiver ? '' : avec.length ? `, ${liste(avec)} d’accord` : `, sans ${sans.slice(0, -1).join(', ')} ni ${sans.at(-1)}`}`,
    budget: `${c.date ? `Départ le ${jourFr(c.date)}` : 'Date libre'}, ${nb(c.budget)} € par personne${c.depart ? `, depuis ${c.depart}` : ''}`,
  };
}
const groupes = () => [...document.querySelectorAll('.option')], CLE = 'pm-ouverts', CLE_PLUS = 'pm-plus-de-choix', plus = () => document.getElementById('plus-de-choix');
// `base` : les réglages de départ. Une ligne changée ressort.
export function majOptions(c, base) { ecrit(plus().querySelector('summary small'), c.saison === 'hiver' ? 'Hiver. Niveau, distance, date' : 'Été. Niveau, distance, date'); const r = resumes(c), b = resumes(base); for (const g of groupes()) { const k = g.dataset.groupe, x = g.querySelector('summary small'); ecrit(x, r[k]); g.classList.toggle('change', r[k] !== b[k]); } }
// Un groupe ouvert le reste si la page se recharge, le temps de la visite.
export function brancherOptions() {
  plus().open = !!lireStock(sessionStorage, CLE_PLUS); plus().addEventListener('toggle', () => ecrire(sessionStorage, CLE_PLUS, plus().open ? '1' : null));
  const ouverts = new Set((lireStock(sessionStorage, CLE) || '').split(',')); for (const g of groupes()) { const s = g.querySelector('summary'); s.addEventListener('click', ev => { if (g.open) return; ev.preventDefault(); seule(g, s); }); s.prepend(el('i', {}, picto(PICTOS[g.dataset.groupe], 22))); g.open = ouverts.has(g.dataset.groupe); g.addEventListener('toggle', () => ecrire(sessionStorage, CLE, groupes().filter(x => x.open).map(x => x.dataset.groupe).join())); }
}
// Une seule ligne ouverte à la fois : la page reste courte. La ligne touchée ne bouge pas sous le doigt.
function seule(g, s) { const avant = s.getBoundingClientRect().top; for (const x of groupes()) x.open = x === g; const d = s.getBoundingClientRect().top - avant, p = document.getElementById('panneau'); if (d) (getComputedStyle(p).overflowY === 'auto' ? p : window).scrollBy(0, d); }
export const deplier = x => { for (let d = x?.closest('details'); d; d = d.parentElement.closest('details')) d.open = true; };
export function ouvrirReglage(nom) { plus().open = true; for (const g of groupes()) g.open = g.dataset.groupe === nom; document.querySelector(`.option[data-groupe="${nom}"]`).scrollIntoView({ block: 'start' }); }
