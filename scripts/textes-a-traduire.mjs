// Les textes français sans anglais. À lancer après chaque réunion de branches : node scripts/textes-a-traduire.mjs
// Avec un fichier de textes vus à l'écran (TEXTES=/tmp/t.txt node tests/navigateur.mjs tel /tmp) : node scripts/textes-a-traduire.mjs /tmp/t.txt
// Chaque ligne se copie dans src/anglais.json, avec sa traduction. {0}, {1} : les parties qui changent.
import { parse } from 'acorn';
import { readdirSync, readFileSync } from 'node:fs';
import { normer, traducteur } from '../src/traduire.js';
const src = new URL('../src/', import.meta.url), lire = f => readFileSync(new URL(f, src), 'utf8'), mots = JSON.parse(lire('anglais.json')), t = traducteur(mots), vus = process.argv.slice(2);
// Consignes pour l'IA, messages aux refuges et aux secours, noms propres : ils ont déjà leur langue.
const SANS = ['ai.js', 'gros-mots.js', 'resa.js', 'urgence.js', 'envies.js', 'voie.js', 'logos.js', 'massifs-photos.js', 'massifs.js', 'sw.js', 'topos-textes.js', 'topos-camptocamp.js', 'traduire.js', 'anglais.js', 'langue.js', 'langue-vue.js', 'serveur-config.js'];
const HORS = /^(class|id|type|d|viewBox|href|role|style|for|name|target|rel|src|method|mode|key|format|lang|points|transform)$/, COMPARE = /^(includes|indexOf|startsWith|endsWith|test|has|get|querySelector|querySelectorAll|closest|getElementById|createElement|addEventListener)$/;
const humain = s => /[À-ÿ’«»œ…]/.test(s) || /\p{L}{2,} \p{L}/u.test(s) || /^\p{Lu}\p{Ll}{2}/u.test(s), technique = s => /[<>=]|^https?:|^[#./[]|pm-|--|rgb|^[MLHVCSQTAZ\d .,-]+$/i.test(s.replace(/\{\d+\}/g, '1'));
// Un modèle est connu s'il est dans le dictionnaire, ou si le moteur sait le lire une fois ses parties remplies.
const connu = s => { const n = normer(s); if (n in mots || !t.reste(n)) return true; let i = 2; return !t.reste(n.replace(/(\p{L}?)\{\d+\}/gu, (x, a) => (a && !/[JT]/.test(a) ? `${a}s` : `${a}${++i}`))); };
// Noms propres, services, réglages techniques : vérifiés, ils restent tels quels.
const sauf = new Set(JSON.parse(readFileSync(new URL('textes-sans-traduction.json', import.meta.url), 'utf8')));
const manque = new Map(), noter = (s, f) => { if (/\p{L}{3}/u.test(s.replace(/\{\d+\}/g, '')) && humain(s) && !technique(s) && !sauf.has(normer(s)) && !connu(s)) manque.set(normer(s), f); };
if (vus.length) for (const f of vus) for (const l of readFileSync(f, 'utf8').split('\n').filter(Boolean)) { const s = JSON.parse(l); if (t.reste(s) > 2) manque.set(normer(s), t(s)); }
if (vus.length) { for (const [s, en] of manque) console.log(`${JSON.stringify(s)} → ${JSON.stringify(en)}`); console.log(`${manque.size} texte(s) vus avec un reste de français ou un nom propre`); process.exit(0); }
for (const f of readdirSync(src).filter(f => f.endsWith('.js') && !SANS.includes(f))) (function aller(n, p, k) {
  if (!n || typeof n !== 'object') return; if (Array.isArray(n)) return n.forEach(x => aller(x, p, k)); if (!n.type) return;
  const compare = (p.type === 'BinaryExpression' && /^([!=]==?|in)$/.test(p.operator)) || p.type === 'SwitchCase' || (p.type === 'CallExpression' && COMPARE.test(p.callee.property?.name || p.callee.name || '')) || /^(Import|Export)/.test(p.type) || (p.type === 'Property' && (k === 'key' || HORS.test(p.key.name || p.key.value))) || (p.type === 'MemberExpression' && k === 'property');
  if (!compare && n.type === 'Literal' && typeof n.value === 'string') noter(n.value, f);
  if (!compare && n.type === 'TemplateLiteral') noter(n.quasis.map((q, i) => q.value.cooked + (i < n.expressions.length ? `{${i}}` : '')).join(''), f);
  for (const q of Object.keys(n)) if (q !== 'type' && !(n[q] instanceof RegExp)) aller(n[q], n, q);
})(parse(lire(f), { ecmaVersion: 'latest', sourceType: 'module' }), { type: '' }, '');
const page = lire('index.html').replace(/<!--[\s\S]*?-->|<(script|style|svg)[\s\S]*?<\/\1>|<\w+[^>]* translate="no">[^<]*|<meta[^>]*(http-equiv|viewport|referrer)[^>]*>/g, '');
for (const s of [...[...page.matchAll(/(?:aria-label|title|placeholder|alt|content)="([^"]+)"/g)].map(m => m[1]), ...page.replace(/<[^>]*>/g, '\n').split('\n')]) if (!/__/.test(s)) noter(s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').trim(), 'index.html');
for (const [s, f] of manque) console.log(`  ${JSON.stringify(s)}: "", // ${f}`);
console.log(manque.size ? `${manque.size} texte(s) à traduire` : 'Tout est traduit'); process.exitCode = manque.size ? 1 : 0;
