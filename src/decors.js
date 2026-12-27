// Décors de l'affiche, dessinés pour l'app. `y(couche, x)` donne la hauteur de la vraie crête à cet endroit.
export function decors(y) {
  const bougie = (x, z, h = 17) => `<g class="bougie"><circle class="halo" cx="${x}" cy="${z - 4}" r="13"/><rect class="cire" x="${x - 2.6}" y="${z}" width="5.2" height="${h}" rx="1.4"/><path class="flamme" d="M${x} ${z - 9}c3 4 3.2 8 0 8.500c-3.2-.5-3-4.5 0-8.500z"/></g>`;
  const tour = (x, l, haut, bas, toit) => `<path class="mur" d="M${x} ${bas}V${haut}h${l}V${bas}zM${x - 3} ${haut}l${l / 2 + 3} ${-toit} ${l / 2 + 3} ${toit}z"/>`, feu = (x, z) => `<path class="feu" d="M${x} ${z}v-4a1.8 1.8 0 0 1 3.6 0v4z"/>`;
  const cx = 404, b = 158, chateau = tour(cx + 42, 14, 90, b, 27) + tour(cx + 14, 11, 105, b, 21) + tour(cx + 70, 12, 100, b, 24) + tour(cx + 92, 9, 114, b, 16) + tour(cx, 9, 115, b, 14) + `<path class="mur" d="M${cx + 2} ${b}V118h4v-4h5v4h5v-4h5v4h5v-4h5v4h36v-4h5v4h5v-4h5v4h5v-4h5v4h5V${b}zM${cx + 22} 118V104l12-9h28l10 9v14z"/>` + [[47, 100], [47, 111], [17.5, 114], [74, 109], [30, 116], [61, 116], [94.7, 122]].map(([x, z]) => feu(cx + x, z)).join('');
  // Six marcheurs sur l'épaule de la crête.
  const marcheur = (x, k) => { const z = y(1, x) + 1.5; return `<g class="marcheur" transform="translate(${x} ${z.toFixed(1)}) scale(${k})"><circle cx="0" cy="-15" r="2.3"/><path d="M-2.2 -12.500h4.400l1 7h-6.400zM-1.5 -5.500l-1.8 5.500M1.5 -5.500l1.5 5.5"/><path d="M5.5 -13v13" fill="none"/></g>`; };
  // Le sentier de l'écran d'entrée : il suit la vraie crête, de halte en halte, jusqu'au sommet.
  const ligne = []; for (let x = 446; x <= 621; x += 5) ligne.push([x, y(2, x) - 1]);
  const chemin = `M${ligne.map(p => p.map(v => v.toFixed(1)).join(' ')).join('L')}`, HALTES = 7, haltes = Array.from({ length: HALTES }, (_, i) => ligne[Math.round(i * (ligne.length - 1) / (HALTES - 1))]);
  return {
    voie: `<g class="voie"><path class="reste" d="${chemin}"/><path class="fait" d="${chemin}"/>${haltes.map(([x, z]) => `<circle class="halte" cx="${x}" cy="${z.toFixed(1)}" r="3.2"/>`).join('')}<g class="grimpeur"><g transform="scale(1.5)"><circle cx="0" cy="-15" r="2.6"/><path d="M-2.4 -12.500h4.800l1 7.200h-6.800z"/><path class="jambes" d="M-1.200 -6l-1.900 6M1.200 -6l1.700 6M5.600 -12.500v12.500M2 -10.500l3.600 1.500"/></g></g></g>`,
    ciel: `<g class="deco d-sorciers"><path class="aile" transform="translate(556 70) scale(.95)" d="M-17 1C-12-7-5-7 0-1 5-7 12-7 17 1 11-2 6 0 3.2 4 2 7-2 7-3.2 4-6 0-11-2-17 1z"/></g>`
      + `<g class="deco d-quete"><circle class="coeur" cx="565" cy="62" r="24"/><circle class="anneau" cx="565" cy="62" r="29"/><path class="reflet" d="M541 50a27 27 0 0 1 16-13M588 76a27 27 0 0 1-12 10"/></g>`
      + `<g class="deco d-armure"><circle class="halo" cx="565" cy="62" r="42"/><circle class="trait" cx="565" cy="62" r="33"/><circle class="pale tourne" cx="565" cy="62" r="24.560"/><circle class="trait" cx="565" cy="62" r="16"/><circle class="noyau" cx="565" cy="62" r="9"/></g>`,
    milieu: `<g class="deco d-sorciers">${chateau}</g>`,
    avant: `<g class="deco d-quete">${[408, 425, 441, 459, 476, 492].map((x, i) => marcheur(x, [1, .82, 1.05, .95, .8, 1][i])).join('')}<path class="fumee" d="M117 88c-6-7 6-11 0-19s6-11 1-18"/><path class="colline" d="M112 116V92h10v24z"/><path class="colline" d="M0 260V122C62 98 168 100 238 146S352 224 430 260z"/><circle class="porte" cx="150" cy="142" r="18"/><path class="bois" d="M141 127v30M150 125v34M159 127v30"/><circle class="or" cx="153.5" cy="142" r="2.4"/><circle class="or" cx="196" cy="150" r="6.5"/><path class="bois" d="M196 143.500v13M189.5 150h13"/></g>`
      + `<g class="deco d-armure"><path class="trait" d="M288 74V62h12M342 62h12v12M354 108v12h-12M300 120h-12v-12M321 66v8M321 108v8"/><defs><linearGradient id="sillage" x1="1" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ffd35c" stop-opacity="0"/><stop offset="1" stop-color="#fff3c4"/></linearGradient></defs><path class="sillage" d="M650 172C628 132 560 118 474 104"/><circle class="noyau" cx="472" cy="103.7" r="4"/></g>`,
    devant: `<g class="deco d-sorciers">${bougie(494, 22)}${bougie(622, 20, 14)}${bougie(640, 88)}${bougie(518, 108, 13)}</g>`,
  };
}
