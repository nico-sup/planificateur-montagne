import test from 'node:test'; import assert from 'node:assert/strict'; import { lireMarque, surveiller } from '../src/version.js';
const page = v => { const l = []; return { visibilityState: 'visible', querySelector: () => ({ getAttribute: () => `app.js?v=${v}` }), addEventListener: (_, f) => l.push(f), l }; };
test('nouvelle version : proposée une fois au retour dans l’app, jamais pendant un calcul ni sans réseau', async () => {
  const vrai = Date.now; let t = vrai(), n = 0, libre = true, html = '<script src="app.js?v=bbbbbbbb">'; Date.now = () => t; const saut = () => { t += 11 * 6e4; };
  try {
    const p = page('aaaaaaaa'), voir = surveiller(() => n++, () => libre, p, async () => { if (html == null) throw new Error('hors ligne'); return html; }); assert.equal(p.l.length, 1);
    await voir(); assert.equal(n, 0, 'trop tôt'); saut(); libre = false; await voir(); assert.equal(n, 0, 'calcul en cours'); libre = true; html = null; await voir(); assert.equal(n, 0, 'sans réseau'); saut(); html = '<script src="app.js?v=aaaaaaaa">'; await voir(); assert.equal(n, 0, 'même version');
    saut(); html = '<script src="app.js?v=bbbbbbbb">'; await voir(); assert.equal(n, 1); await voir(); assert.equal(n, 1); saut(); p.visibilityState = 'hidden'; await voir(); assert.equal(n, 1);
  } finally { Date.now = vrai; }
});
test('marque de version : lue dans la page, absente ailleurs', () => { assert.equal(lireMarque('<script src="app.js?v=339b643530" type="module">'), '339b643530'); assert.equal(lireMarque('<p>'), null); assert.equal(lireMarque(null), null); });
