// « Envie de préciser ? » : des réglages rangés par question, fermés au départ. Chaque ligne dit déjà ce qui est choisi, sans l'ouvrir.
import { ecrire, lireStock } from './stockage.js';
import { el, jourFr, nb, picto } from './ui.js';
const PICTOS = { lieux: 'spot', refuges: 'lune', parcours: 'trace', distance: 'niveau', passages: 'raideur', budget: 'historique' }, SAC = ['', 'Facile', 'Montagne', 'Exigeant', 'Alpin', 'Alpin difficile'];
const liste = l => (l.length > 1 ? `${l.slice(0, -1).join(', ')} et ${l.at(-1)}` : l[0]), noms = (t, n = 2) => (t.length > n ? `${t.slice(0, n).join(', ')} et ${t.length - n} de plus` : liste(t));
const lireListe = t => { try { return JSON.parse(t || '[]'); } catch { return []; } };
// Une phrase courte par groupe, avec les mots de tous les jours.
export function resumes(c) {
  const hiver = c.saison === 'hiver', lieux = lireListe(c.passages).map(x => x.nom), nuits = lireListe(c.nuits).filter(x => x.n < c.jours).sort((a, b) => a.n - b.n).map(x => x.nom), voit = c.notes?.trim();
  const sans = [c.eviterCables && 'câbles', c.eviterFerrata && 'via ferrata', c.eviterGlacier && 'glacier'].filter(Boolean), avec = [!c.eviterCables && 'câbles', !c.eviterFerrata && 'via ferrata', !c.eviterGlacier && 'glacier'].filter(Boolean);
  return {
    lieux: lieux.length ? `Passe par ${noms(lieux)}${voit ? ', et ta description' : ''}` : voit ? `« ${voit.length > 42 ? `${voit.slice(0, 40).trim()}…` : voit} »` : 'L’app choisit les plus beaux',
    refuges: nuits.length ? noms(nuits) : 'L’app choisit',
    parcours: c.arrivee ? `Traversée jusqu’à ${c.arrivee}` : c.forme === 'boucle' ? 'Boucle : retour au point de départ' : c.forme === 'traversee' ? 'Traversée : arrivée ailleurs' : 'Boucle ou traversée',
    distance: `${c.kmTotal ? `Environ ${nb(c.kmTotal)} km en tout` : `${c.kmMin} à ${c.kmMax} km par jour`}${c.denivele ? `, ${nb(c.dplusMin)} à ${nb(c.dplusMax)} m de montée` : ', montée libre'}`,
    passages: `${SAC[c.sac]} au plus${hiver ? '' : avec.length ? `, ${liste(avec)} d’accord` : `, sans ${sans.slice(0, -1).join(', ')} ni ${sans.at(-1)}`}`,
    budget: `${c.date ? `Départ le ${jourFr(c.date)}` : 'Date libre'}, ${nb(c.budget)} € par personne${c.depart ? `, depuis ${c.depart}` : ''}`,
  };
}
const groupes = () => [...document.querySelectorAll('.option')], CLE = 'pm-ouverts';
export function majOptions(c) { const r = resumes(c); for (const g of groupes()) { const t = g.querySelector('summary small'); if (t.textContent !== r[g.dataset.groupe]) t.textContent = r[g.dataset.groupe]; } }
// Un groupe ouvert le reste si la page se recharge, le temps de la visite.
export function brancherOptions() {
  brancherVolets();
  const ouverts = new Set((lireStock(sessionStorage, CLE) || '').split(',')); for (const g of groupes()) { g.querySelector('summary').prepend(el('i', {}, picto(PICTOS[g.dataset.groupe], 22))); g.open = ouverts.has(g.dataset.groupe); g.addEventListener('toggle', () => ecrire(sessionStorage, CLE, groupes().filter(x => x.open).map(x => x.dataset.groupe).join())); }
}
export const deplier = x => { const d = x?.closest('details'); if (d) d.open = true; const v = x?.closest('.volet'); if (v) ouvrirVolet(+v.id.slice(5)); };
// ---- Trois onglets courts à la place d'un long formulaire. Le bouton de recherche reste toujours là. ----
const onglets = () => [...document.querySelectorAll('#onglets-form button')], VOLET = 'pm-volet';
export function ouvrirVolet(n) { onglets().forEach((o, i) => { o.setAttribute('aria-selected', String(i === n)); o.tabIndex = i === n ? 0 : -1; document.getElementById(`volet${i}`).hidden = i !== n; }); document.getElementById('vue-form').dataset.volet = n; ecrire(sessionStorage, VOLET, String(n)); }
export function brancherVolets() {
  const l = onglets(); l.forEach((o, i) => { o.addEventListener('click', () => ouvrirVolet(i)); o.addEventListener('keydown', ev => { const d = { ArrowRight: 1, ArrowLeft: -1 }[ev.key]; if (!d) return; ev.preventDefault(); const n = (i + d + l.length) % l.length; ouvrirVolet(n); l[n].focus(); }); });
  ouvrirVolet(Math.min(l.length - 1, +lireStock(sessionStorage, VOLET) || 0));
}
