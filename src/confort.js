// Équipements connus d'un refuge, lus dans OpenStreetMap et refuges.info. Une information absente reste absente.
const oui = v => (v == null || v === '' ? undefined : !/^(no|none|non|0)$/i.test(String(v)) && (/^inconnu$/i.test(String(v)) ? undefined : true));
const net = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
export const confortOsm = t => net({ repas: oui(t.food ?? t.meals ?? t.breakfast ?? t.restaurant), eau: oui(t.drinking_water), wc: oui(t.toilets), douche: oui(t.shower), chauffage: oui(t.heating ?? t.fireplace), courant: oui(t.power_supply), matelas: oui(t.mattress), garde: oui(t.reservation) || undefined, connu: t.wikipedia ? true : undefined });
export function confortRi(p) {
  const i = p.info_comp || {}, v = k => oui(i[k]?.valeur), an = +String(p.date?.derniere_modif || '').slice(0, 4);
  return net({ garde: p.type?.id === 7 ? false : p.type?.id === 10 || undefined, eau: v('eau'), wc: v('latrines'), chauffage: v('poele') || v('cheminee') ? true : v('poele'), couvertures: v('couvertures'), matelas: Number(i.places_matelas?.valeur) > 0 || undefined, maj: an > 2000 ? an : undefined });
}
export const NOMS_CONFORT = { garde: 'gardé', repas: 'repas', eau: 'eau', wc: 'toilettes', douche: 'douche', chauffage: 'chauffage', couvertures: 'couvertures', matelas: 'matelas', courant: 'électricité' };
