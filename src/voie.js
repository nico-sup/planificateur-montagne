// Le sentier de l'écran d'entrée : il monte sur l'image de la montagne (840 × 710), de halte en halte, jusqu'au sommet.
const P = [[455, 415], [440, 398], [395, 365], [330, 340], [265, 322], [215, 300], [170, 262], [138, 232], [150, 190], [168, 145], [160, 100], [178, 60], [205, 16]];
// Points réguliers sur une courbe douce qui passe par chacun.
const courbe = P.slice(0, -1).flatMap((b, i) => { const a = P[i - 1] || b, c = P[i + 1], d = P[i + 2] || c; return Array.from({ length: 8 }, (_, k) => { const t = k / 8; return [0, 1].map(n => .5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t ** 3)); }); }).concat([P.at(-1)]);
const loin = courbe.reduce((l, p, i) => [...l, i ? l[i - 1] + Math.hypot(p[0] - courbe[i - 1][0], p[1] - courbe[i - 1][1]) : 0], []), HALTES = 7;
const haltes = Array.from({ length: HALTES }, (_, i) => courbe[loin.findIndex(d => d >= loin.at(-1) * i / (HALTES - 1) - .01)]), trace = `M${courbe.map(p => p.map(v => v.toFixed(1)).join(' ')).join('L')}`;
export const voie = `<g class="voie"><path class="reste" d="${trace}"/><path class="fait" d="${trace}"/>${haltes.map(([x, y]) => `<circle class="halte" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="7"/>`).join('')}<g class="grimpeur"><circle r="13"/></g></g>`;
