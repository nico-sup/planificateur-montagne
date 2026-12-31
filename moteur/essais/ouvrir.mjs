// Ouvre avec le code du site ce que le moteur a chiffré.
import fs from 'node:fs'; import assert from 'node:assert';
import { ouvrirJson } from '../../src/coffre.js'; import { positionSaine } from '../../src/groupe.js';
const w = JSON.parse(fs.readFileSync(process.argv[2])).writes[0], x = await ouvrirJson('AAECAwQFBgcICQoLDA0ODw', 'g1|position|moi', Uint8Array.from(Buffer.from(w.update.fields.corps.bytesValue, 'base64')));
assert(positionSaine(x)); assert.equal(x.prenom, 'Lé"o'); assert.equal(x.etat, 'marche'); assert.equal(w.update.name, 'projects/demo/databases/(default)/documents/groupes/g1/positions/moi'); console.log('envoi ouvert par le code du site', JSON.stringify(x));
