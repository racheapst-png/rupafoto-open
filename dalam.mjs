// Kempeskan model kedalaman Depth Anything V2 Small (Apache 2.0) dari ONNX jadi dalam.bin (4 bit, skala per 32 angka) dan dalam.json (letak tiap bobot).
import { readFileSync, writeFileSync } from 'node:fs';
import { fields, ints, text } from './proto.mjs';
const [, , from, to] = process.argv, graph = [...fields(readFileSync(from))].find(x => x[0] === 7)[1];
const plan = {}, bytes = [], BLOCK = 32;
let at = 0;
const put = a => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength), o = at, pad = (4 - u.length % 4) % 4; bytes.push(u, new Uint8Array(pad)); at += u.length + pad; return o; };
for (const [f, v] of fields(graph)) {
  if (f !== 5) continue;
  let name = '', type = 0, raw = null; const shape = [];
  for (const [g, x] of fields(v)) { if (g === 1) shape.push(...ints(x)); if (g === 2) type = x; if (g === 8) name = text(x); if (g === 9) raw = x; }
  if (type !== 1 || !/^(pretrained|depth_head)\./.test(name)) continue;
  const a = new Float32Array(new Uint8Array(raw).buffer), key = name.replace('pretrained.', '').replace('depth_head.', '').replace('scratch.', '');
  if (a.length < 4000) { plan[key] = [shape, put(a)]; continue; }
  // Skala disimpan sebagai logaritma 16 bit. Dari beberapa skala diambil yang paling kecil melesetnya.
  const row = a.length / shape[0], per = Math.ceil(row / BLOCK), scale = new Uint16Array(shape[0] * per), q = new Uint8Array(Math.ceil(a.length / 2));
  for (let r = 0; r < shape[0]; r++) for (let b = 0; b < per; b++) {
    const s = r * row + b * BLOCK, e = Math.min(s + BLOCK, (r + 1) * row);
    let m = 0; for (let i = s; i < e; i++) m = Math.max(m, Math.abs(a[i]));
    let best = Infinity, code = 65535;
    for (const k of [1, 0.92, 0.85, 0.78]) {
      const u = Math.min(65535, Math.max(0, Math.round(-Math.log2(m * k / 7 + 1e-9) * 2048))), z = 2 ** (-u / 2048);
      let miss = 0; for (let i = s; i < e; i++) miss += (Math.min(7, Math.max(-8, Math.round(a[i] / z))) * z - a[i]) ** 2;
      if (miss < best) { best = miss; code = u; }
    }
    scale[r * per + b] = code;
    const z = 2 ** (-code / 2048);
    for (let i = s; i < e; i++) q[i >> 1] |= (Math.min(7, Math.max(-8, Math.round(a[i] / z))) + 8) << (i & 1) * 4;
  }
  plan[key] = [shape, put(q), put(scale)];
}
writeFileSync(to + 'dalam.json', JSON.stringify(plan));
writeFileSync(to + 'dalam.bin', Buffer.concat(bytes));
