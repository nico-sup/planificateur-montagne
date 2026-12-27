// Ancrage des noms sur le paysage : réunit gyroscope, boussole et image, et dit où regarde l'objectif à un instant donné. Aucun affichage ici.
import { ecartCap, recalage } from './panorama.js';
import { capRef, incliner, lire, Memoire, Nord, Objectif, tourner } from './suivi.js';
import { Calage, contour, defilement, detail, noter, profil, recouvre } from './vision.js';
export const RETARD = 75;
export class Ancrage {
  constructor() { this.mem = new Memoire(); this.nord = new Nord(); this.calage = new Calage(); this.objectif = null; this.p = null; this.decl = 0; this.biais = 0; this.releve = 0; this.cible = [0, 0]; this.verrou = null; this.candidat = null; this.main = null; this.ecran = null; this.avant = []; this.crete = 0; this.regle = 0; this.net = 0; this.doute = 0; this.fc = 0; }
  get pret() { return !!this.mem.derniere; }
  get oriente() { return this.nord.q != null; }
  get q() { return (this.nord.q || 0) + this.decl; }
  // Un évènement d'orientation du navigateur.
  capteur(e, t, ecran = 0) {
    if (e.alpha == null || e.beta == null) return; if (ecran !== this.ecran) { this.ecran = ecran; this.mem.vider(); this.avant = []; } const ios = Number.isFinite(e.webkitCompassHeading) && e.webkitCompassHeading >= 0, m = lire(e, ecran), fige = !!this.verrou && t - this.verrou.t < 12000;
    if (!ios && (e.type === 'deviceorientationabsolute' || e.absolute)) { if (this.relatif && t - this.relatif.t < 400) return this.nord.ajouter(t, ecartCap(capRef(m), capRef(this.relatif.m)), true, fige); if (this.relatif) return; this.mem.ajouter(t, m); this.nord.q = 0; return; }
    // Le gyroscope seul arrive après la boussole : on repart sur lui, il ne saute jamais.
    if (!this.relatif) { this.mem.vider(); this.nord = new Nord(); } this.relatif = { t, m }; this.mem.ajouter(t, m); if (ios) { const r = recalage(e, e.webkitCompassHeading); if (r) this.nord.ajouter(t, r.q, r.sur, fige); }
  }
  horizon(haut) { this.p = haut ? profil(haut) : null; this.calage.oublier(); this.verrou = this.candidat = null; }
  // Le regard à l'instant `t`, calé sur le vrai nord et sur la crête.
  vue(t, demi) { const m = this.mem.lisse(t, demi); return m && incliner(tourner(m, this.q + this.biais), this.releve); }
  // Rapproche le calage affiché du calage trouvé : une grosse correction se fait d'un coup d'œil, une petite ne se voit pas.
  avancer(t) { const dt = Math.min(100, t - (this.vu || t)); this.vu = t; [this.biais, this.releve] = [this.biais, this.releve].map((x, i) => { const e = i ? this.cible[1] - x : ecartCap(this.cible[0], x); return x + e * (1 - Math.exp(-dt / (Math.abs(e) > .7 ? 110 : 450))); }); }
  // Le doigt a toujours raison : on ne cherche plus la crête qu'autour de ce qu'il a posé.
  doigt(t, dq, dh) { this.biais += dq; this.releve = Math.max(-12, Math.min(12, this.releve + dh)); this.cible = [this.biais, this.releve]; this.main = { t, q: this.q + this.biais, h: this.releve }; this.calage.oublier(); this.verrou = this.candidat = null; }
  // Une image de la caméra : `t` est son heure, `g` la vignette en gris, `f0` la focale supposée, en points de la vignette.
  image(t, g, w, h, f0, su = null) {
    if (!this.objectif || this.objectif.w !== w || this.objectif.h !== h) { this.objectif = new Objectif(f0, RETARD, w, h); if (su) { this.objectif.f = f0 * su.f; this.objectif.retard = su.retard; this.objectif.mesure = true; } this.avant = []; this.net = 0; } const o = this.objectif; if (!this.pret) return; const d = detail(g, w, h);
    // On compare avec l'image d'il y a environ 70 ms : un déplacement plus grand se mesure mieux.
    const A = this.avant.find(x => t - x.t < 180 && t - x.t > 55); if (A) { const [x, y] = o.attendu(this.mem, A.t, t); if (Math.abs(x * o.f) < w * .45 && Math.abs(y * o.f) < h * .45) { const r = defilement(A.d, d, w, h, x * o.f, y * o.f); if (r && r.net > .3) o.ajouter(A.t, t, r.x, r.y); } }
    this.avant.push({ t, d }); if (this.avant.length > 4) this.avant.shift(); if (t - this.regle > 700 && o.l.length > 26) { this.regle = t; o.regler(this.mem, this.net > 6); }
    if (this.p && this.oriente && t - this.crete > 220 && this.mem.vitesse(t - o.retard) < 45) { this.crete = t; this.chercher(t, contour(g, w, h), w, h); }
  }
  chercher(t, e, w, h) {
    const f = this.objectif.f; if (Math.abs(f / (this.fc || f) - 1) > .025) this.calage.oublier(); // l'angle a changé : les anciennes notes ne valent plus rien
    if (!this.calage.vues.size) this.fc = f; const brut = this.mem.lisse(t - this.objectif.retard), base = this.q; if (!brut || Math.abs(brut.axe[2]) > .75) return; if (this.main && t - this.main.t < 700) return;
    const g = noter(e, w, h, brut, f, this.p, { centre: base }), az = Math.round(Math.atan2(brut.axe[0], brut.axe[1]) * 14), el = Math.round(brut.axe[2] * 14); this.calage.ajouter(t, `${az}/${el}`, base, g); const m = this.calage.mieux(base); this.dernier = m; if (!m) return; m.recouvre = recouvre(e, w, h, brut, f, this.p, m.cap, m.haut);
    // Déjà calé : pour affiner, il suffit que la crête retombe au même endroit.
    const tient = this.verrou && !m.bord && m.recouvre > .6 && m.marge > .2 && Math.abs(ecartCap(m.cap, this.verrou.q)) < 2.5 && Math.abs(m.haut - this.verrou.h) < 1.2, bon = (tient || fiable(m)) && !(this.main && (Math.abs(ecartCap(m.cap, this.main.q)) > 6 || Math.abs(m.haut - this.main.h) > 3)); if (!bon) {
      // Calé, mais la crête ne recouvre plus rien, image après image : on ne le prétend plus. Les noms restent où ils sont.
      this.candidat = null; const k = this.verrou; if (k) { this.doute = recouvre(e, w, h, brut, f, this.p, k.q, k.h) < .45 ? this.doute + 1 : 0; if (this.doute > 8 || t - k.t > 12000) { this.verrou = null; this.doute = 0; } } return;
    }
    this.doute = 0;
    // Deux images de suite doivent tomber d'accord avant de bouger quoi que ce soit.
    const c = this.candidat; this.candidat = { cap: m.cap, haut: m.haut, n: c && Math.abs(ecartCap(m.cap, c.cap)) < 1.2 && Math.abs(m.haut - c.haut) < 1 ? c.n + 1 : 1 }; if (this.candidat.n < 3) return;
    const z = noter(e.net, w, h, brut, f, this.p, { centre: m.cap, large: 1.4, pas: .1, base: m.haut, haut: .9, pasH: .1 }); let b = 0; z.notes.forEach((x, i) => { if (x > z.notes[b]) b = i; }); const i = Math.floor(b / z.nh), k = b % z.nh, bord = !i || !k || i === z.nc - 1 || k === z.nh - 1, q = bord ? m.cap : m.cap - 1.4 + i * .1, u = bord ? m.haut : m.haut - .9 + k * .1;
    const neuf = !this.verrou || Math.abs(ecartCap(q, this.verrou.q)) > 1.5, a = neuf ? 1 : .25; this.verrou = { t, q: neuf ? q : this.verrou.q + ecartCap(q, this.verrou.q) * a, h: neuf ? u : this.verrou.h + (u - this.verrou.h) * a }; this.cible = [ecartCap(this.verrou.q, base), this.verrou.h];
    // La crête donne aussi l'angle de l'objectif : on l'élargit ou on le resserre un peu, tant qu'elle colle mieux.
    const [x, y, v] = [.97, 1, 1.03].map(k => noter(e, w, h, brut, f * k, this.p, { centre: q, large: 1.4, pas: .2, base: u, haut: .8, pasH: .2 }).notes.reduce((p, c) => Math.max(p, c), 0)), Z = this.zoom = (this.zoom || [0, 0, 0]).map((p, j) => p * .8 + [x, y, v][j]), creux = Z[0] + Z[2] - 2 * Z[1], pousse = creux < -1e-3 ? Math.max(-1, Math.min(1, .5 * (Z[0] - Z[2]) / creux)) : Math.sign(Z[2] - Z[0]); this.objectif.f *= 1 + .03 * .4 * pousse; this.net = Math.abs(pousse) < .6 ? this.net + 1 : Math.max(0, this.net - 1);
  }
}
// Un calage n'est cru que s'il se détache des autres et si la crête calculée recouvre celle de l'image. Réglé sur de vraies photos (Meije, Eiger, Cervin) et de vraies crêtes :
// quand le lieu est faux, le recouvrement plafonne vers 55 % ; quand il est juste, il approche 100 % par temps clair, 60 à 70 % sur une photo chargée.
// Il faut aussi trois regards différents, une dizaine de degrés de balayage : un seul morceau de crête peut ressembler à un autre.
export const fiable = m => !m.bord && m.n > 2 && (m.force > 3 && m.marge > .8 && m.vu > .55 && m.recouvre > .6 || m.recouvre > .9 && m.force > 2.6 && m.marge > 1);
