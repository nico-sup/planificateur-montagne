// Lancé tout seul après chaque « cap copy » ou « cap sync » (package.json, capacitor:copy:after) : les textes Camptocamp ne partent pas dans les apps tant que le réglage est à false.
import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs'; import { join } from 'node:path'; import { fileURLToPath } from 'node:url';
import { TOPOS_DANS_APP } from '../src/topos-reglage.js';
import { TEXTES } from '../src/topos-textes.js';
const racine = process.argv[2] || fileURLToPath(new URL('..', import.meta.url)), temoin = Object.values(TEXTES)[0].auteurs.at(-1);
if (!TOPOS_DANS_APP) for (const d of ['ios/App/App/public', 'android/app/src/main/assets/public'].map(d => join(racine, d)).filter(existsSync)) {
  for (const f of readdirSync(d)) if (/^topos-textes-.*\.js$/.test(f)) rmSync(join(d, f));
  const reste = readdirSync(d).filter(f => f.endsWith('.js') && readFileSync(join(d, f), 'utf8').includes(temoin)); if (reste.length) throw new Error(`Textes Camptocamp encore dans l'app : ${reste.join(', ')}`);
  console.log(`Textes Camptocamp retirés de ${d}`);
}
// Les circuits de la carte se lisent sur le site, toujours à jour : dans l'application, ils ne feraient que peser.
(await import('node:fs')).rmSync(`${process.env.CAPACITOR_PLATFORM_NAME === 'ios' ? 'ios/App/App/public' : 'android/app/src/main/assets/public'}/circuits`, { recursive: true, force: true });
