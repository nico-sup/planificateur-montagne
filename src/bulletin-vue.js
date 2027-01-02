// Le bulletin d'avalanche officiel des massifs traversés par un tracé, ou de l'endroit montré par la carte : niveau, altitudes, dangers, validité, source et lien.
// Règle : sans bulletin valable maintenant, le niveau est « inconnu », jamais sans danger.
import { CADRES_BULLETIN, detail, lireBulletins } from './avalanche-carte.js';
import { jugerAvalanche, massifsTraverses } from './risques.js';
import { OFFICIEL, puceAvalanche } from './risques-vue.js';
import { bulletin } from './saison.js';
import { el, web } from './ui.js';
const quand = t => new Date(t).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
// Ce qui est connu le long de `coords` : les massifs avec leur bulletin, et ce qui manque.
export async function bulletinsDe(coords, lire = lireBulletins) {
  const pays = Object.keys(CADRES_BULLETIN).filter(k => { const [o, s, e, n] = CADRES_BULLETIN[k]; return coords.some(([x, y]) => x >= o && x <= e && y >= s && y <= n); }), pannes = [], massifs = []; let dehors = 1, lu = null;
  await Promise.all(pays.map(async k => {
    let r; try { r = await lire(k); } catch { pannes.push(k); return; }
    const t = massifsTraverses(coords, r.l), ids = new Set(t.massifs.map(m => m.id)); dehors += t.dehors - 1; if (r.lu) lu = r.lu; if (r.panne && (ids.size || !r.l.length)) pannes.push(k); massifs.push(...r.l.filter(z => ids.has(z.id)));
  })); return { massifs, pannes, lu, dehors: Math.max(0, dehors) };
}
export function vueBulletin({ massifs, pannes, dehors, lu }, maintenant = Date.now()) {
  const l = massifs.map(z => { const a = jugerAvalanche({ massifs: [z], bulletins: z.bulletins }, null, maintenant).actuel, b = a?.l[0], o = OFFICIEL[z.source]; return { n: a?.n || 0, vue: el('div', {}, el('strong', { translate: 'no' }, z.nom), puceAvalanche(a?.n || null), ...(b ? [...b.niveaux].sort((p, q) => q.n - p.n).map(v => el('span', {}, detail(v))) : [el('span', {}, pannes.includes(z.source) ? 'Le bulletin n’a pas pu être lu. Cela ne veut pas dire sans danger.' : 'Pas de bulletin valable en ce moment. Cela ne veut pas dire sans danger.')]), b?.problemes.length ? el('span', {}, `À surveiller : ${b.problemes.join(', ')}`) : null, b ? el('small', {}, `Valable jusqu’au ${quand(b.a)}`) : null, b?.publie ? el('small', {}, `Publié le ${quand(b.publie)}`) : null, b && lu ? el('small', {}, `Lu le ${quand(lu)}`) : null, el('small', {}, `Source : ${o[0]}${o[2] || ''}`), web(o[1], 'Lire le bulletin complet', 'fort')) }; }).sort((a, b) => b.n - a.n).map(x => x.vue);
  if (!l.length) { const o = pannes.length === 1 ? OFFICIEL[pannes[0]] : bulletin(); l.push(el('div', {}, puceAvalanche(null), el('span', {}, pannes.length ? 'Le bulletin n’a pas pu être lu. Cela ne veut pas dire sans danger.' : 'Aucun bulletin relié à l’app pour cet endroit. Cela ne veut pas dire sans danger.'), web(o[1], `Bulletins officiels : ${o[0]}`, 'fort'))); }
  else if (dehors > .1) l.push(el('p', { class: 'note' }, 'Une partie du tracé n’est couverte par aucun bulletin lu : inconnu là-bas.'));
  return l;
}
export function blocBulletin(coords) {
  const b = el('div', { class: 'bulletin', role: 'status' }, el('p', { class: 'note' }, 'Lecture du bulletin…')); bulletinsDe(coords).then(r => b.replaceChildren(...vueBulletin(r), el('p', { class: 'note' }, 'Niveau du massif, pas celui de ta pente. Lis le bulletin complet avant de partir.'))); return b;
}
