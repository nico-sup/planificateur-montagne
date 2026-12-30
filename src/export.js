import { NOM } from './nom.js';
import { natif, partagerFichier } from './natif.js';
import { dire } from './ui.js';
const COULEURS = ['#d33f26', '#2437c9', '#0a8558', '#a3309b', '#b16000', '#097e9e', '#c21f5b', '#5f7a00', '#6a3fb4', '#8a4a22'];
export const couleur = i => COULEURS[i % COULEURS.length];
export const xml = s => String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c]);
const kmlCouleur = h => 'ff' + h.slice(5, 7) + h.slice(3, 5) + h.slice(1, 3);
const f6 = v => Number(v).toFixed(6);
export function reperes(t) {
  const out = [], vus = new Set();
  t.etapes.forEach((e, i) => e.points.forEach((p, k) => {
    const debut = i === 0 && k === 0, fin = i === t.etapes.length - 1 && k === e.points.length - 1, nuit = k === e.points.length - 1 && !fin;
    if (vus.has(p.id) && !nuit) return; vus.add(p.id);
    out.push({ p, role: debut ? (t.bilan.estBoucle ? 'Départ et arrivée' : 'Départ') : fin ? 'Arrivée' : nuit ? `Nuit ${i + 1}` : p.type === 'col' ? 'Col' : 'Passage' });
  }));
  for (const c of t.cols || []) if (!vus.has(c.id)) out.push({ p: c, role: 'Col' });
  return out;
}
export function kml(t) {
  const styles = t.etapes.map((_, i) => `<Style id="j${i}"><LineStyle><color>${kmlCouleur(couleur(i))}</color><width>5</width></LineStyle></Style>`).join('');
  const lignes = t.etapes.map((e, i) => `<Placemark><name>${xml(`J${i + 1} ${e.titre}`)}</name><description>${xml(`${e.km.toFixed(1)} km, ${e.dplus} m de montée, ${e.dmoins} m de descente. ${e.alertes.map(a => a.texte).join('. ')}`)}</description><styleUrl>#j${i}</styleUrl><LineString><tessellate>1</tessellate><altitudeMode>clampToGround</altitudeMode><coordinates>${e.coords.map(c => `${f6(c[0])},${f6(c[1])},${Math.round(c[2])}`).join(' ')}</coordinates></LineString></Placemark>`).join('\n');
  const pts = reperes(t).map(({ p, role }) => `<Placemark><name>${xml(`${role} : ${p.nom}`)}</name><description>${xml([p.alt && `${p.alt} m`, p.places && `${p.places} places`, p.tel].filter(Boolean).join(', '))}</description><Point><coordinates>${f6(p.coord[0])},${f6(p.coord[1])},0</coordinates></Point></Placemark>`).join('\n');
  // Survol animé : lu par Google Earth Pro, ignoré ailleurs.
  const tous = t.etapes.flatMap(e => e.coords), n = Math.min(90, tous.length), choix = Array.from({ length: n }, (_, i) => tous[Math.floor(i * (tous.length - 1) / Math.max(1, n - 1))]);
  const cap = (a, b) => (Math.atan2((b[0] - a[0]) * Math.cos(a[1] * Math.PI / 180), b[1] - a[1]) * 180 / Math.PI + 360) % 360;
  const vol = choix.map((c, i) => `<gx:FlyTo><gx:duration>${i ? 2 : 4}</gx:duration><gx:flyToMode>smooth</gx:flyToMode><LookAt><longitude>${f6(c[0])}</longitude><latitude>${f6(c[1])}</latitude><altitude>0</altitude><heading>${cap(c, choix[Math.min(i + 3, n - 1)]).toFixed(1)}</heading><tilt>62</tilt><range>2600</range><altitudeMode>clampToGround</altitudeMode></LookAt></gx:FlyTo>`).join('');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2" xmlns:gx="http://www.google.com/kml/ext/2.2"><Document><name>${xml(t.nom)}</name><description>Trace : contributeurs OpenStreetMap${t.camptocamp ? ' et Camptocamp.org' : ''} (ODbL), calcul ${NOM}. À vérifier avant de partir.</description>${styles}\n<Folder><name>Étapes</name>\n${lignes}\n</Folder>\n<Folder><name>Points</name>\n${pts}\n</Folder>\n<gx:Tour><name>Survol</name><gx:Playlist>${vol}</gx:Playlist></gx:Tour></Document></kml>`;
}
export function gpx(t, jour = null) {
  const credit = !!t.camptocamp;
  if (jour != null) { const e = t.etapes[jour]; t = { nom: `${t.nom}, J${jour + 1}`, etapes: [e], bilan: { estBoucle: false }, cols: (t.cols || []).filter(c => c.jour === jour + 1) }; }
  const n = jour ?? 0;
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="${NOM}" xmlns="http://www.topografix.com/GPX/1/1"><metadata><name>${xml(t.nom)}</name><copyright author="OpenStreetMap contributors${credit ? ', Camptocamp.org contributors' : ''}"><license>https://opendatacommons.org/licenses/odbl/</license></copyright></metadata>\n${reperes(t).map(({ p, role }) => `<wpt lat="${f6(p.coord[1])}" lon="${f6(p.coord[0])}"><name>${xml(`${role} : ${p.nom}`)}</name></wpt>`).join('\n')}\n${t.etapes.map((e, i) => `<trk><name>${xml(`J${i + 1 + n} ${e.titre}`)}</name><trkseg>${e.coords.map(c => `<trkpt lat="${f6(c[1])}" lon="${f6(c[0])}"><ele>${Math.round(c[2])}</ele></trkpt>`).join('')}</trkseg></trk>`).join('\n')}\n</gpx>`;
}
// Un plan B seul : une trace, son début et sa fin.
export const gpxPlanB = (p, titre) => `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="${NOM}" xmlns="http://www.topografix.com/GPX/1/1"><metadata><name>${xml(titre)}</name><copyright author="OpenStreetMap contributors"><license>https://opendatacommons.org/licenses/odbl/</license></copyright></metadata>\n<trk><name>${xml(titre)}</name><trkseg>${p.coords.map(c => `<trkpt lat="${f6(c[1])}" lon="${f6(c[0])}"><ele>${Math.round(c[2])}</ele></trkpt>`).join('')}</trkseg></trk>\n</gpx>`;
export const nomFichier = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 60) || 'itineraire';
export async function telecharger(nom, contenu, type) {
  if (natif) { try { await partagerFichier(nom, contenu, type); } catch { dire('Le fichier n’a pas pu être préparé. Réessaie.'); } return; }
  // App ouverte depuis l'écran d'accueil de l'iPhone : le partage remplace le téléchargement.
  if (navigator.standalone) { const f = new File([contenu], nom, { type }); if (navigator.canShare?.({ files: [f] })) try { return await navigator.share({ files: [f] }); } catch (e) { if (e.name === 'AbortError') return; if (e.name === 'NotAllowedError') return dire('Ton fichier est prêt', 'Enregistrer', () => navigator.share({ files: [f] }).catch(() => {})); } }
  const u = URL.createObjectURL(new Blob([contenu], { type })), a = document.createElement('a');
  a.href = u; a.download = nom; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
}
