// Le crédit d'une sortie qui suit une trace Camptocamp : mention ODbL, auteurs, correction, copie libre. Le même sur le site et dans les apps.
import { SITE } from './groupe.js';
import { FICHIER, liensTrace, ODBL } from './traces-camptocamp.js';
import { el, web } from './ui.js';
export function creditTrace(x) {
  if (!x) return null; const u = liensTrace(x);
  return el('div', { class: 'credit-trace' },
    el('p', { class: 'note' }, 'Trace : ', web(u.fiche, x.original), ', par les contributeurs de ', web('https://www.camptocamp.org/', 'Camptocamp.org'), ', sous licence ', web(ODBL, 'ODbL'), '. Simplifiée, puis recalée sur les sentiers d’OpenStreetMap. ', web(u.versions, 'Auteurs et versions'), '. ', web(SITE + FICHIER, 'Copie libre des traces'), '.'),
    web(u.corriger, 'Corriger sur Camptocamp', 'second'));
}
