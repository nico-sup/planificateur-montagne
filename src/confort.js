// Équipements connus d'un refuge, lus dans OpenStreetMap et refuges.info (cases cochées et texte de la fiche). Une information absente reste absente.
const oui = v => (v == null || v === '' ? undefined : !/^(no|none|non|0)$/i.test(String(v)) && (/^inconnu$|^unknown$/i.test(String(v)) ? undefined : true));
const net = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
const premier = (...l) => l.find(v => v !== undefined);
// Un refuge dont la carte donne le gardien, un téléphone ou un site est tenu par quelqu'un. Sans rien de tout ça, on ne le suppose pas.
const joignable = t => !!(t.phone || t['contact:phone'] || t.mobile || t['contact:mobile'] || t.website || t['contact:website'] || t.email || t['contact:email'] || t.operator || t.reservation || t['reservation:website']);
export const confortOsm = t => net({
  repas: premier(oui(t.food), oui(t.meals), oui(t.dinner), oui(t.restaurant), oui(t.breakfast), t.cuisine || /restaurant|cafe|bar/.test(t.amenity || '') || Object.keys(t).some(k => k.startsWith('diet:') && t[k] === 'yes') ? true : undefined),
  eau: oui(t.drinking_water), wc: oui(t.toilets), douche: oui(t.shower), chauffage: premier(oui(t.heating), oui(t.fireplace), oui(t.stove)), courant: premier(oui(t.power_supply), t.internet_access ? oui(t.internet_access) || undefined : undefined), cuisine: oui(t.kitchen), chambres: Number(t.rooms) > 3 || undefined, matelas: oui(t.mattress),
  garde: oui(t.reservation) || undefined, tenu: t.tourism === 'alpine_hut' && joignable(t) ? true : undefined, connu: t.wikipedia ? true : undefined });

// ---- Le texte d'une fiche ----
// Un refus ne compte que s'il porte sur le mot lui-même : « pas de douche », « aucun service de restauration », « douche inutilisable ». « Pas d'eau avec le dîner » ne dit pas « sans dîner ».
const AVANT = /\b(pas|sans|aucune?|ni|jamais|manque|ancienne?s?|plus d[e'’]?)\s?((?!avec\b|plus\b)[^\s]+\s+){0,3}((d|l|qu)['’])?$/i, APRES = /^[^\s]*\s+(et \S+ )?((est|sont|actuellement) )*(inutilisables?|hors service|en panne|ferm[ée]e?s?|interdite?s?)\b/i;
const nie = (b, m) => AVANT.test(b.slice(0, m.index)) || APRES.test(b.slice(m.index + m[0].length));
const TEXTE = {
  douche: /\bdouches?\b/i, repas: /\b(demi[- ]pensions?|repas (du soir|chaud|servi|complet)|d[iî]ners?|petits?[- ]d[ée]jeuners?|restauration|restaurant|table d['’]h[ôo]tes?|1\/2 pension|pr[ée]pare(nt)? (les|de) repas|sert (des|les) repas|repas)\b/i,
  courant: /\b([ée]lectricit[ée]|[ée]clairage [ée]lectrique|prises? ([ée]lectriques?|usb)|recharger (les|vos|son|ses|un))\b/i, chambres: /\bchambres?\b/i, cuisine: /\b(coin cuisine|cuisine (équipée|hors[- ]sac|en libre|commune)|gestion libre|r[ée]chauds?|gazini[èe]re|cuisini[èe]re|plaques? (de cuisson|[ée]lectriques?|gaz))\b/i,
  couvertures: /\b(couvertures?|couettes?)\b/i, wc: /\b(toilettes?|w\.?-?c\.?s?|sanitaires|latrines)\b/i };
const BON = /\b(r[ée]nov[ée]e?s?|refaite?s?( [àa] neuf)?|(tr[èe]s )?bon [ée]tat|bien (entretenue?|[ée]quip[ée]e?|tenue?)|tr[èe]s propre|tout confort|confortable|chaleureux|reconstruite?|flambant neuf)\b/i, MAUVAIS = /\b(mauvais [ée]tat|v[ée]tuste|insalubre|d[ée]labr[ée]e?|tr[èe]s sale|menace de s['’]|prend l['’]eau|fuites?)\b/i;
// Une fiche décrit souvent aussi le local d'hiver du refuge : ces phrases ne disent rien du refuge gardé.
const HIVER = /\b(refuge|local|salle|partie|pi[èe]ce|abri|dortoir|cabane) (d['’]hiver|hivernale?)\b|\ben hiver\b|\bhors (p[ée]riode de )?gardiennage|\bhors[- ]gardiennage|\bnon gard[ée]/i;
export function lireTexte(texte, tenu) {
  const r = {}, bouts = String(texte || '').replace(/\[\/?[a-z]+(=[^\]]*)?\]/gi, ' ').replace(/https?:\S+/g, ' ').split(/[\n.;:!?•()]+|,| - | mais | et (?=pas|sans|aucun)/i).map(x => x.trim()).filter(Boolean); let hiver = 0;
  for (const b of bouts) {
    if (tenu && HIVER.test(b)) { hiver = /^.{0,12}en hiver.{0,4}$|local|refuge d|hors/i.test(b) ? 4 : 0; continue; } if (hiver) { hiver--; continue; }
    for (const [k, re] of Object.entries(TEXTE)) { const m = re.exec(b); if (!m) continue; const v = !nie(b, m); if (r[k] === undefined || v) r[k] = v; }
    const mal = MAUVAIS.exec(b), bien = BON.exec(b); if (mal && !nie(b, mal)) r.etat = -1; else if (r.etat !== -1 && bien && !nie(b, bien) && !/m[ée]riterait|serait|encore|assez|plut[ôo]t|sentier|chemin|route|piste/i.test(b)) r.etat = 1;
  }
  return r;
}
export function confortRi(p) {
  const i = p.info_comp || {}, v = k => oui(i[k]?.valeur), an = +String(p.date?.derniere_modif || '').slice(0, 4), id = p.type?.id, tenu = id === 9 || id === 10;
  const t = lireTexte([p.remarque?.valeur, p.description?.valeur].filter(x => typeof x === 'string').join('\n'), tenu), poele = premier(v('poele') || undefined, v('cheminee') || undefined, v('poele'));
  return net({ garde: id === 7 ? false : id === 10 || undefined, tenu: tenu || undefined, eau: v('eau'), wc: premier(v('latrines'), t.wc), chauffage: poele, bois: v('bois') || undefined, couvertures: premier(v('couvertures'), t.couvertures), matelas: Number(i.places_matelas?.valeur) > 0 || undefined,
    ...(tenu ? { repas: t.repas, douche: t.douche, chambres: t.chambres } : {}), courant: t.courant, cuisine: t.cuisine, etat: t.etat, maj: an > 2000 ? an : undefined });
}
export const NOMS_CONFORT = { garde: 'gardien', repas: 'repas', eau: 'eau', wc: 'toilettes', douche: 'douche', chauffage: 'chauffage', couvertures: 'couvertures', matelas: 'matelas', courant: 'électricité', chambres: 'chambres', cuisine: 'coin cuisine', bois: 'bois' };
