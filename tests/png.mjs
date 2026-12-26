// Décodeur PNG minimal pour lire les tuiles de relief hors navigateur (8 bits, RVB ou RVBA).
import zlib from 'node:zlib';
export async function decoder(blob) {
  const b = Buffer.from(await blob.arrayBuffer()); let i = 8, L = 0, H = 0, n = 3; const d = [];
  while (i < b.length) { const l = b.readUInt32BE(i), t = b.toString('latin1', i + 4, i + 8), x = b.subarray(i + 8, i + 8 + l); if (t === 'IHDR') { L = x.readUInt32BE(0); H = x.readUInt32BE(4); n = x[9] === 6 ? 4 : 3; } if (t === 'IDAT') d.push(x); i += l + 12; }
  const r = zlib.inflateSync(Buffer.concat(d)), o = new Uint8ClampedArray(L * H * 4), p = L * n; let av = new Uint8Array(p);
  for (let y = 0, k = 0; y < H; y++) { const f = r[k++], c = Uint8Array.from(r.subarray(k, k + p)); k += p;
    for (let x = 0; x < p; x++) { const a = x >= n ? c[x - n] : 0, u = av[x], q = x >= n ? av[x - n] : 0; let v = 0; if (f === 1) v = a; else if (f === 2) v = u; else if (f === 3) v = (a + u) >> 1; else if (f === 4) { const e = a + u - q, pa = Math.abs(e - a), pb = Math.abs(e - u), pc = Math.abs(e - q); v = pa <= pb && pa <= pc ? a : pb <= pc ? u : q; } c[x] = (c[x] + v) & 255; }
    for (let x = 0; x < L; x++) { for (let j = 0; j < 3; j++) o[(y * L + x) * 4 + j] = c[x * n + j]; o[(y * L + x) * 4 + 3] = 255; } av = c; }
  return o;
}
