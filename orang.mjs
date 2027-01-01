// Ringkas model pemotong orang U2-Net kecil (Apache 2.0) dari ONNX jadi orang.json (urutan hitungan) dan orang.bin (bobot 16 bit: dengan 8 bit potongannya jadi bolong-bolong),
// dibuka oleh web/saraf.kerja.js.
import { readFileSync, writeFileSync } from 'node:fs';
import { fields, ints, text } from './proto.mjs';
const [, , from, to] = process.argv, graph = [...fields(readFileSync(from))].find(x => x[0] === 7)[1];
const nodes = new Map(), weights = new Map();
let last;
for (const [f, v] of fields(graph)) {
  const x = [...fields(v)], all = k => x.filter(y => y[0] === k).map(y => y[1]);
  if (f === 5) weights.set(text(all(8)[0]), { shape: all(1).flatMap(ints), data: new Float32Array(new Uint8Array(all(9)[0]).buffer) });
  if (f === 12) last ??= text(all(1)[0]); // keluaran pertama = gabungan semua lapis
  if (f === 1) nodes.set(text(all(2)[0]), { op: text(all(4)[0]), input: all(1).map(text), attr: Object.fromEntries(all(5).map(a => { const y = [...fields(a)]; return [text(y[0][1]), y.filter(z => z[0] === 8).flatMap(z => ints(z[1]))]; })) });
}
const plan = [], where = new Map(), bytes = [];
let at = 0;
const put = a => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength), pad = (4 - u.length % 4) % 4, o = at; bytes.push(u, new Uint8Array(pad)); at += u.length + pad; return o; };
const add = (key, step) => { where.set(key, plan.length); return plan.push(step) - 1; };
// Ukuran tujuan Resize disusun dari ukuran lapis lain: telusuri balik sampai ketemu lapisnya (yang terakhir = tinggi dan lebarnya)
const sized = key => { const n = nodes.get(key); if (!n) return null; if (n.op === 'Shape') return n.input[0]; for (const i of [...n.input].reverse()) { const r = sized(i); if (r) return r; } return null; };
function build(key) {
  if (where.has(key)) return where.get(key);
  let n = nodes.get(key), relu = 0;
  if (!n) return add(key, { op: 'in' });
  if (n.op === 'Sigmoid') return build(n.input[0]);
  if (n.op === 'Concat') return add(key, { op: 'cat', from: n.input.map(build) });
  if (n.op === 'Add') return add(key, { op: 'add', from: n.input.map(build) });
  if (n.op === 'MaxPool') return add(key, { op: 'pool', from: [build(n.input[0])] });
  if (n.op === 'Resize') return add(key, { op: 'size', from: [build(n.input[0]), build(sized(n.input[3]))] });
  if (n.op === 'Relu') { relu = 1; n = nodes.get(n.input[0]); }
  if (n.op !== 'Conv') throw new Error('belum dikenal: ' + n.op);
  const src = [build(n.input[0])], { shape: [out, inn, h, w], data } = weights.get(n.input[1]), scale = new Float32Array(out), q = new Int16Array(data.length), row = inn * h * w;
  for (let o = 0; o < out; o++) {
    let m = 0; for (let i = 0; i < row; i++) m = Math.max(m, Math.abs(data[o * row + i]));
    scale[o] = m / 32767 || 1;
    for (let c = 0; c < inn; c++) for (let k = 0; k < h * w; k++) q[(k * inn + c) * out + o] = Math.round(data[o * row + c * h * w + k] / scale[o]);
  }
  return add(key, { op: 'conv', from: src, shape: [h, w, inn, out], stride: n.attr.strides[0], rate: n.attr.dilations[0], relu, w: put(q), scale: put(scale), b: put(weights.get(n.input[2]).data) });
}
build(last);
writeFileSync(to + 'orang.json', JSON.stringify(plan));
writeFileSync(to + 'orang.bin', Buffer.concat(bytes));
