// Le calque « Avalanche » : chaque massif prend la couleur de son niveau dans le bulletin officiel du jour. Lu seulement quand la personne l'allume, et seulement pour le pays à l'écran.
// Règle : un massif sans bulletin est gris et dit « inconnu », jamais sans danger.
import L from 'leaflet';
import { jugerAvalanche, lireFrance, lireSuisse, NIVEAUX_AVALANCHE, SERVICES } from './risques.js';
import { OFFICIEL, puceAvalanche } from './risques-vue.js';
import { el, nb, web } from './ui.js';
export const TEINTES = ['#5b6380', '#ccff66', '#ffff00', '#ff9900', '#d40000', '#1a0000'];
export const CADRES_BULLETIN = { fr: [-1.8, 41.3, 9.6, 46.5], ch: [5.9, 45.8, 10.5, 47.85] };
const HEURE = 36e5, ll = ([x, y]) => [y, x], CADRES = { fr: L.latLngBounds([42.2, 5.4], [46.5, 7.8]).extend([42, -1.8]).extend([41.3, 9.6]), ch: L.latLngBounds([45.8, 5.9], [47.85, 10.5]) };
const lire = async u => { const r = await fetch(u, { signal: AbortSignal.timeout(25000) }); if (!r.ok) throw new Error(`erreur ${r.status}`); return r.json(); };
const LIRE = {
  async fr(jour) { const { default: zones } = await import('./massifs-avalanche.json'); let b = null;
    // Celui du lendemain sort dans l'après-midi et prend le relais le soir, quand celui du jour s'arrête.
    const soir = new Date().getHours() >= 15 ? [new Date(Date.parse(`${jour}T12:00:00Z`) + 864e5).toISOString().slice(0, 10)] : [];
    await Promise.all([jour, ...soir].map(async j => { try { const l = lireFrance(await lire(SERVICES.fr(j)), zones); b = [...(b || []), ...l]; } catch { /* massifs gris, ou pas encore publié */ } })); return { panne: !b, l: zones.map(z => ({ ...z, source: 'fr', bulletins: (b || []).filter(x => x.id === z.id) })) }; },
  async ch() { const l = lireSuisse(await lire(SERVICES.ch)); return { panne: !l.length, l: l.map(({ b, ...z }) => ({ ...z, source: 'ch', bulletins: [b] })) }; },
};
// Tous les niveaux valables maintenant, avec leur altitude.
export const detail = v => [`Niveau ${v.n}, ${NIVEAUX_AVALANCHE[v.n].toLowerCase()}`, v.bas && `au-dessus de ${nb(v.bas)} m`, v.haut && `sous ${nb(v.haut)} m`, v.moment].filter(Boolean).join(', ');
// Un bulletin lu sert partout pendant une heure : le calque, la fiche d'un tracé, l'encart de la carte. Une panne se retente après une minute.
const gardes = {}, jourParis = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' });
export function lireBulletins(k) {
  const g = gardes[k]; if (g && g.jour === jourParis() && Date.now() - g.quand < (g.panne ? 6e4 : HEURE)) return g.p;
  const n = gardes[k] = { quand: Date.now(), jour: jourParis() }; n.p = LIRE[k](n.jour).then(x => { n.panne = x.panne; return { ...x, lu: n.quand }; }, e => { n.panne = true; throw e; }); return n.p;
}
export function calqueAvalanche(carte, change) {
  const g = L.layerGroup(), lus = {}, etats = new Set(); carte.createPane('avalanche').style.zIndex = 350; // sous les traces, sur le fond
  const pays = () => Object.keys(CADRES).filter(k => CADRES[k].intersects(carte.getBounds()));
  function dessiner() {
    g.clearLayers(); const loin = carte.getZoom() < 8;
    for (const k of Object.keys(lus)) for (const z of lus[k].l || []) {
      const a = jugerAvalanche({ massifs: [z], bulletins: z.bulletins }, null).actuel, n = a?.n || 0, b = a?.l[0];
      for (const q of z.a) L.polygon(q.map(ll), { pane: 'avalanche', color: '#1c2b23', weight: 1.2, opacity: .7, fillColor: TEINTES[n], fillOpacity: n ? .38 : .18, interactive: false }).addTo(g); if (loin) continue;
      const grand = z.a.reduce((x, y) => (y.length > x.length ? y : x)), c = L.latLngBounds(grand.map(ll)).getCenter(), nom = `Avalanche, ${z.nom} : ${n ? `niveau ${n}` : 'inconnu'}`, o = OFFICIEL[z.source];
      L.marker(c, { icon: L.divIcon({ className: '', html: el('span', { class: `avalanche a${n || 'x'} sur-massif` }, el('b', {}, n || '?')), iconSize: [30, 30], popupAnchor: [0, -15] }), title: nom, zIndexOffset: -500 }).bindPopup(() => el('div', { class: 'bulle-carte' }, el('strong', {}, z.nom), puceAvalanche(n || null), ...(b ? b.niveaux.map(v => el('span', {}, detail(v))) : [el('span', {}, 'Pas de bulletin valable en ce moment. Cela ne veut pas dire sans danger.')]), b?.problemes.length ? el('span', {}, `À surveiller : ${b.problemes.join(', ')}`) : null, b ? el('span', {}, `Valable jusqu’au ${new Date(b.a).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}`) : null, el('span', {}, `Source : ${o[0]}${o[2] || ''}`), web(o[1], 'Lire le bulletin complet', 'fort'))).addTo(g);
    }
  }
  async function charger() {
    if (!carte.hasLayer(g)) return; let neuf = false;
    await Promise.all(pays().map(async k => {
      if (etats.has(k) || (lus[k] && Date.now() - lus[k].quand < (lus[k].panne ? 6e4 : HEURE))) return; etats.add(k); change();
      try { lus[k] = { quand: Date.now(), ...await lireBulletins(k) }; } catch { lus[k] = { ...lus[k], quand: Date.now(), panne: true }; } etats.delete(k); neuf = true;
    })); if (neuf) { dessiner(); change(); }
  }
  g.on('add', () => { dessiner(); setTimeout(charger); }); carte.on('moveend', charger); let avant = 0; carte.on('zoomend', () => { const p = carte.getZoom() < 8; if (p !== avant) { avant = p; if (carte.hasLayer(g)) dessiner(); } });
  // Ce que la légende dit : lecture en cours, panne, ou aucun massif suivi ici.
  return { g, etat: () => { const p = pays(); return etats.size ? 'Lecture du bulletin…' : p.some(k => lus[k]?.panne) ? (p.filter(k => lus[k]?.panne).length > 1 ? 'Les bulletins ne répondent pas.' : lus.fr?.panne && p.includes('fr') ? 'Le bulletin français ne répond pas.' : 'Le bulletin suisse ne répond pas.') : p.length ? null : 'Pas de bulletin ici dans l’app : France et Suisse seulement.'; } };
}
