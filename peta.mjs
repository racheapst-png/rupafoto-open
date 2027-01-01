// Ringkas model pengenal pemandangan DeepLab ADE20K (Google, Apache 2.0) jadi dua berkas kecil:
// peta.json = urutan hitungannya, peta.bin = bobot 8 bit dengan skala per kanal.
import { readFileSync, writeFileSync } from 'node:fs';
import { fields, ints, text } from './proto.mjs';
const [, , from, to] = process.argv;

function tensor(b) {
  const t = { type: 0, shape: [], data: [] };
  for (const [f, v] of fields(b)) {
    if (f === 1) t.type = v;
    if (f === 2) for (const [, d] of fields(v)) t.shape.push(([...fields(d)].find(x => x[0] === 1) ?? [0, 0])[1]);
    if (f === 4) { const c = new Uint8Array(v).buffer; t.data = t.type === 3 ? new Int32Array(c) : new Float32Array(c); }
    if (f === 5) t.data = new Float32Array(new Uint8Array(v).buffer);
    if (f === 7) t.data = ints(v);
  }
  return t;
}
const nodes = new Map();
for (const [f, v] of fields(readFileSync(from))) {
  if (f !== 1) continue;
  const n = { input: [], attr: {} };
  for (const [g, x] of fields(v)) {
    if (g === 1) n.name = text(x);
    if (g === 2) n.op = text(x);
    if (g === 3) n.input.push(text(x));
    if (g === 5) { const kv = [...fields(x)]; n.attr[text(kv[0][1])] = [...fields(kv[1][1])][0]; }
  }
  nodes.set(n.name, n);
}
const real = name => { let n = nodes.get(name); while (n.op === 'Identity') n = nodes.get(n.input[0]); return n; };
const constant = name => tensor(real(name).attr.value[1]);
const strides = n => ints([...fields(n.attr.strides[1])][0][1])[1];

/* ---------- susun ulang: normalisasi dilebur ke bobot ---------- */
const plan = [], where = new Map(), bytes = [];
let at = 0;
const put = a => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength), pad = (4 - u.length % 4) % 4; bytes.push(u, new Uint8Array(pad)); const o = at; at += u.length + pad; return o; };
const add = (key, step) => { where.set(key, plan.length); plan.push(step); return plan.length - 1; };
function build(name) {
  let n = real(name), relu = 0;
  if (where.has(n.name)) return where.get(n.name);
  const key = n.name;
  if (key === 'sub_7') return add(key, { op: 'in' });
  if (n.op === 'ConcatV2') return add(key, { op: 'cat', from: n.input.slice(0, 2).map(build) });
  if (n.op === 'Add') return add(key, { op: 'add', from: n.input.map(build) });
  if (n.op === 'AvgPool') return add(key, { op: 'mean', from: [build(n.input[0])] });
  // Kedua ResizeBilinear di decoder menyamakan ukuran ke lapisan awal; yang di pooling menyebar rata-rata
  if (n.op === 'ResizeBilinear') return add(key, { op: 'size', from: [build(n.input[0])] });
  if (n.op === 'Relu6') { relu = 6; n = real(n.input[0]); } else if (n.op === 'Relu') { relu = 1; n = real(n.input[0]); }
  let norm = null, bias = null, rate = 1;
  if (n.op === 'FusedBatchNorm') { norm = [...n.input.slice(1, 5).map(i => constant(i).data), Buffer.from(n.attr.epsilon[1]).readFloatLE(0)]; n = real(n.input[0]); }
  if (n.op === 'BiasAdd') { bias = constant(n.input[1]).data; n = real(n.input[0]); }
  if (n.op === 'BatchToSpaceND') { rate = constant(n.input[1]).data[0]; n = real(n.input[0]); }
  if (n.op !== 'Conv2D' && n.op !== 'DepthwiseConv2dNative') throw new Error('belum dikenal: ' + n.op + ' ' + n.name);
  let up = real(n.input[0]);
  if (up.op === 'SpaceToBatchND') up = real(up.input[0]);
  const from = [build(up.name)], { shape, data } = constant(n.input[1]), deep = n.op !== 'Conv2D', out = deep ? shape[2] : shape[3], w = Float32Array.from(data), b = new Float32Array(out);
  if (norm) { const [g, be, m, va, eps] = norm; for (let c = 0; c < out; c++) { const s = g[c] / Math.sqrt(va[c] + eps); for (let i = c; i < w.length; i += out) w[i] *= s; b[c] = be[c] - m[c] * s; } }
  else if (bias) b.set(bias);
  const scale = new Float32Array(out), q = new Int8Array(w.length);
  for (let c = 0; c < out; c++) { let m = 0; for (let i = c; i < w.length; i += out) m = Math.max(m, Math.abs(w[i])); scale[c] = m / 127 || 1; for (let i = c; i < w.length; i += out) q[i] = Math.round(w[i] / scale[c]); }
  return add(key, { op: deep ? 'deep' : 'conv', from, shape, stride: strides(n), rate, relu, w: put(q), scale: put(scale), b: put(b) });
}
build('logits/semantic/BiasAdd');
writeFileSync(to + 'peta.json', JSON.stringify(plan));
writeFileSync(to + 'peta.bin', Buffer.concat(bytes));
