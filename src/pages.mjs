// Les pages légales : du texte simple (src/pages/*.md) vers une page sans script, lisible sans l'app.
import { readFileSync, writeFileSync } from 'node:fs';
const PAGES = { confidentialite: ['fr', 'Confidentialité'], conditions: ['fr', 'Conditions d’utilisation'], privacy: ['en', 'Privacy'], terms: ['en', 'Terms of use'] };
const sur = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'), ligne = s => sur(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\[([^\]]+)\]\((https:[^)\s"]+)\)/g, '<a href="$2">$1</a>').replace(/[\w.]+@[\w.]+\.\w+/g, '<a href="mailto:$&">$&</a>');
export function enPage(texte) {
  return texte.trim().split(/\n{2,}/).map(b => {
    const t = b.match(/^(#{1,2}) (.+)$/), l = b.split('\n'); if (t) return `<h${t[1].length}>${ligne(t[2])}</h${t[1].length}>`;
    if (l[0].startsWith('|')) { const r = l.filter((_, i) => i !== 1).map(x => x.slice(1, -1).split('|').map(c => ligne(c.trim()))); return `<div class="table"><table><thead><tr>${r[0].map(c => `<th scope="col">${c}</th>`).join('')}</tr></thead><tbody>${r.slice(1).map(x => `<tr>${x.map((c, i) => `<td data-t="${r[0][i]}">${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`; }
    for (const [d, n] of [[/^- /, 'ul'], [/^\d+\. /, 'ol']]) if (d.test(l[0])) return `<${n}>${l.map(x => `<li>${ligne(x.replace(d, ''))}</li>`).join('')}</${n}>`;
    return `<p>${ligne(l.join(' '))}</p>`;
  }).join('\n');
}
const STYLE = 'body{margin:0;background:#fbf7ee;color:#1f2a26;font:17px/1.6 system-ui,sans-serif}main{max-width:44rem;margin:auto;padding:1.5rem 1.1rem 4rem}h1,h2{color:#33564a;line-height:1.25}h2{margin-top:2.2rem}a{color:#33564a}nav{display:flex;flex-wrap:wrap;gap:.4rem 1.2rem}nav a{padding:.6rem 0}table{border-collapse:collapse;width:100%;font-size:.94em}th,td{text-align:left;vertical-align:top;padding:.55rem .6rem;border-bottom:1px solid #d9d2c0}@media(max-width:40rem){thead{position:absolute;clip-path:inset(50%)}tr{display:block;padding:.7rem 0;border-bottom:1px solid #d9d2c0}td{display:block;border:0;padding:.15rem 0}td:first-child{font-weight:650}td+td::before{content:attr(data-t) " : ";color:#5b655f}}';
export function ecrirePages(sortie, nom) {
  for (const [f, [langue, titre]] of Object.entries(PAGES)) writeFileSync(`${sortie}/${f}.html`, `<!DOCTYPE html><html lang="${langue}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><title>${titre} · ${nom}</title><style>${STYLE}</style></head><body><main><nav>${Object.entries(PAGES).filter(([g]) => g !== f).map(([g, [l, t]]) => `<a href="${g}.html" lang="${l}">${t}</a>`).join('')}</nav>\n${enPage(readFileSync(new URL(`pages/${f}.md`, import.meta.url), 'utf8'))}\n</main></body></html>\n`);
}
