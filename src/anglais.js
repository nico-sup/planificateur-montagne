// Chargé seulement quand l'anglais est choisi, avant la page : chaque texte français qui arrive à l'écran est remplacé avant d'être peint.
import mots from './anglais.json';
import { traducteur } from './traduire.js';
const t = traducteur(mots), ATTRIBUTS = ['aria-label', 'title', 'placeholder', 'alt', 'aria-valuetext', 'aria-description'], faits = new WeakMap(), vus = new WeakMap(), MUETS = /^(SCRIPT|STYLE|TEXTAREA|CODE)$/;
// translate="no" : ce qui doit rester tel quel, comme le message lu aux secours ou les messages des autres.
const garde = e => !e || MUETS.test(e.nodeName) || !!e.closest?.('[translate=no]');
function texte(n) {
  const fr = n.data, avant = faits.get(n); if (avant?.en === fr || !fr.trim() || garde(n.parentElement)) return;
  if (n.parentElement.nodeName === 'OPTION' && !n.parentElement.hasAttribute('value')) n.parentElement.setAttribute('value', fr.trim());
  const en = t(fr); faits.set(n, { fr, en }); if (en !== fr) n.data = en;
}
function attributs(e, liste = ATTRIBUTS) {
  if (e.nodeName === 'META' && /^(description|og:)/.test(e.name)) liste = ['content'];
  for (const a of liste) { const fr = e.getAttribute(a); if (!fr) continue; const m = vus.get(e) || {}; if (m[a] === fr || garde(e)) continue; const en = t(fr); m[a] = en; vus.set(e, m); if (en !== fr) e.setAttribute(a, en); }
}
function parcourir(racine) {
  if (racine.nodeType === 3) return texte(racine); if (racine.nodeType !== 1 && racine.nodeType !== 9) return;
  const w = document.createTreeWalker(racine, 5); for (let n = w.currentNode; n; n = w.nextNode()) n.nodeType === 3 ? texte(n) : n.nodeType === 1 && attributs(n);
}
const oeil = new MutationObserver(l => { for (const m of l) if (m.type === 'childList') m.addedNodes.forEach(n => n.isConnected && parcourir(n)); else if (m.type === 'characterData') texte(m.target); else attributs(m.target, [m.attributeName]); });
oeil.observe(document, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRIBUTS });
document.documentElement.lang = 'en'; parcourir(document);
for (const f of ['alert', 'confirm', 'prompt']) { const vrai = globalThis[f]?.bind(globalThis); if (vrai) globalThis[f] = (q, ...x) => vrai(t(q), ...x); }
globalThis.__anglais = { t, fr: e => [...e.childNodes].map(n => (n.nodeType === 3 ? (faits.get(n)?.en === n.data ? faits.get(n).fr : n.data) : n.textContent)).join('') };
