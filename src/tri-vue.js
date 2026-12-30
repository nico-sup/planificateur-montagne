// « Trier » et « Filtrer » au-dessus des séjours proposés : deux boutons, chacun ouvre son panneau sur place.
import { $, el, picto } from './ui.js';
import { bornes, FILTRES, filtreActif, passe, sensDe, TRIS } from './tri.js';
import { soleilConnu } from './ensoleillement.js';
let ouvert = null; // panneau ouvert, et pour quel séjour : il le reste quand la liste se redessine
// `trier(k)` range la liste, `retourner(sens)` la met dans l'autre sens. `calculer()` cherche l'ensoleillement manquant. `montrer(i)` met un séjour sur la carte.
export function barreTri(s, { tri, sauver, trier, retourner, calculer, glisser, montrer, vu }) {
  const c = s.criteres, props = s.props, f = (s.filtres ||= {}), panneau = ouvert?.id === s.id ? ouvert.quoi : null, boutons = {}, zones = {}, compte = el('p', { class: 'compte-tri', role: 'status' });
  const ouvrir = quoi => { ouvert = quoi && { id: s.id, quoi }; for (const k in boutons) { boutons[k].setAttribute('aria-expanded', String(k === quoi)); zones[k].hidden = k !== quoi; } };
  const bouton = (k, icone, nom, id) => (boutons[k] = el('button', { type: 'button', class: 'bouton-tri', id, 'aria-expanded': String(panneau === k), 'aria-controls': `${id}-zone`, onclick: () => ouvrir(boutons[k].getAttribute('aria-expanded') === 'true' ? null : k) }, picto(icone, 20), el('span', {}, el('small', {}, nom), el('strong', {}))));
  const barre = el('div', { class: 'rang-tri' }, bouton('trier', 'trier', 'Trier', 'trier'), bouton('filtrer', 'reglages', 'Filtrer', 'filtrer')); boutons.trier.querySelector('strong').textContent = TRIS[tri].nom;

  // ---- Trier : un appui range et referme.
  const utile = k => !['refuges', 'calme', 'beaute'].includes(k) || props.some(p => p[k] != null && p[k] !== 0);
  zones.trier = el('div', { class: 'zone-tri', id: 'trier-zone', hidden: panneau !== 'trier' }, el('div', { class: 'puces choix-tri', role: 'group', 'aria-label': 'Trier les séjours' }, Object.entries(TRIS).filter(([k]) => utile(k)).map(([k, t]) => el('button', { type: 'button', 'aria-pressed': String(k === tri), 'data-tri': k, onclick: () => { ouvrir(null); trier(k); } }, t.nom))));

  // ---- Filtrer : la liste suit le doigt, sans se redessiner.
  const appliquer = () => {
    const garde = props.map(p => passe(p, f, c)), n = garde.filter(Boolean).length, actif = filtreActif(f); garde.forEach((ok, i) => { const e = $(`p${i}`); if (e) e.hidden = !ok; });
    let titre = null, plein = false; const finir = () => { if (titre) titre.hidden = !plein; }; for (const e of $('liste').children) { if (e.matches('h2.separe')) { finir(); titre = e; plein = false; } else if (e.matches('.proposition') && !e.hidden) plein = true; } finir();
    const mot = x => `${x} séjour${x > 1 ? 's' : ''}`; boutons.filtrer.querySelector('strong').textContent = actif ? `${n} sur ${props.length}` : 'Tous'; boutons.filtrer.classList.toggle('actif', actif); compte.textContent = !actif ? '' : n ? `${mot(n)} sur ${props.length}` : 'Aucun séjour ne correspond. Élargis un réglage.'; compte.hidden = !actif; compte.className = n ? 'compte-tri' : 'compte-tri alerte'; vider.hidden = !actif;
    if (n && !garde[vu()]) { const e = [...$('liste').querySelectorAll('.proposition')].find(x => !x.hidden); if (e) montrer(+e.id.slice(1)); }
  };
  const remises = [], vider = el('button', { type: 'button', class: 'second', id: 'vider-filtres', onclick: () => { for (const r of remises) r(); appliquer(); sauver(); } }, 'Tout remettre');
  const reglette = k => {
    const x = FILTRES[k], b = bornes(k, props, c); if (!b) return null; const n = Math.round((b[1] - b[0]) / x.pas), val = i => b[0] + i * x.pas, ou = (v, def) => (v == null ? def : Math.min(n, Math.max(0, Math.round((v - b[0]) / x.pas)))), dit = el('output', {});
    const curseur = (nom, v) => el('input', { type: 'range', min: 0, max: n, step: 1, value: v, 'aria-label': `${x.nom}, ${nom}` }), bas = curseur('minimum', ou(f[k]?.[0], 0)), haut = curseur('maximum', ou(f[k]?.[1], n)); if (+haut.value <= +bas.value) { bas.value = 0; haut.value = n; }
    const ligne = el('div', { class: 'fourchette' }, el('i', { class: 'rail' }), bas, haut);
    const maj = () => { const a = +bas.value, h = +haut.value; ligne.style.setProperty('--a', a / n * 100); ligne.style.setProperty('--b', h / n * 100); dit.textContent = x.lire(val(a), val(h)); for (const [q, v] of [[bas, a], [haut, h]]) q.setAttribute('aria-valuetext', x.lire(val(v), val(v)).split(' à ')[1]); if (a || h < n) f[k] = [a ? val(a) : null, h < n ? val(h) : null]; else delete f[k]; };
    for (const q of [bas, haut]) { q.addEventListener('input', ev => { ev.stopPropagation(); if (+haut.value - +bas.value < 1) { if (q === bas) bas.value = +haut.value - 1; else haut.value = +bas.value + 1; } maj(); appliquer(); }); q.addEventListener('change', sauver); }
    ligne.addEventListener('pointerup', () => sauver()); glisser(ligne, bas, haut, 1); maj(); remises.push(() => { bas.value = 0; haut.value = n; maj(); });
    return el('div', { class: 'champ', role: 'group', 'aria-label': x.nom, 'data-filtre': k }, el('div', { class: 'titre-champ' }, el('span', {}, x.nom), dit), ligne, x.note ? el('p', { class: 'note' }, x.note(c)) : null);
  };
  const regles = Object.keys(FILTRES).map(k => (k === 'soleil' && !soleilConnu(props, c) ? el('button', { type: 'button', class: 'second', id: 'calculer-soleil', onclick: ev => calculer(ev.currentTarget) }, picto('soleil', 20), 'Filtrer selon le soleil') : reglette(k))).filter(Boolean);
  zones.filtrer = el('div', { class: 'zone-tri carton', id: 'filtrer-zone', hidden: panneau !== 'filtrer' }, regles.length ? regles : el('p', { class: 'note' }, 'Ces séjours se ressemblent trop pour être filtrés.'), compte, vider);
  const note = TRIS[tri].note?.(c), sens = TRIS[tri].val && sensDe(tri, s.sens);
  const ordre = sens ? el('div', { class: 'segments boutons', id: 'sens-tri', role: 'group', 'aria-label': 'Ordre du tri' }, [['croissant', 'Croissant'], ['decroissant', 'Décroissant']].map(([k, t]) => el('button', { type: 'button', 'data-sens': k, 'aria-pressed': String(k === sens), onclick: () => k !== sens && retourner(k) }, t))) : null;
  return { vue: el('section', { class: 'tri', 'aria-label': 'Trier et filtrer' }, barre, ordre, zones.trier, zones.filtrer, note ? el('p', { class: 'note', id: 'note-tri' }, note) : null), appliquer };
}
