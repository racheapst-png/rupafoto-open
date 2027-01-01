// Ringkas model pemotong potret MODNet (Apache 2.0, https://github.com/ZHKKKe/MODNet) dari ONNX jadi potret.json (urutan hitungan) dan potret.bin
// (bobot 8 bit dengan skala per kanal: hasilnya beda rata-rata di bawah 0,6% dari bobot aslinya), dibuka oleh web/saraf.kerja.js. Dipakai Gabung foto.
// BatchNormalization dilebur ke bobot konvolusinya. InstanceNormalization-nya jadi langkah 'inorm'.
import { readFileSync, writeFileSync } from 'node:fs';
import { fields, ints, text } from './proto.mjs';
const [, , from, to] = process.argv, graph = [...fields(readFileSync(from))].find(x => x[0] === 7)[1];
const half = h => { const e = h >> 10 & 31, m = h & 1023; return (h >> 15 ? -1 : 1) * (e ? 2 ** (e - 15) * (1 + m / 1024) : m * 2 ** -24); };
function tensor(b) {
  const x = [...fields(b)], all = k => x.filter(y => y[0] === k).map(y => y[1]), shape = all(1).flatMap(ints), type = all(2)[0], raw = all(9)[0];
  if (type === 7) return { shape, data: raw ? [...new BigInt64Array(new Uint8Array(raw).buffer)].map(Number) : all(7).flatMap(ints) };
  const u = new Uint8Array(raw ?? all(4)[0] ?? []);
  if (type === 10) return { shape, data: Float32Array.from(raw ? new Uint16Array(u.buffer) : all(5).flatMap(ints), half) };
  return { shape, data: new Float32Array(u.buffer) };
}
const nodes = [], made = new Map(), konst = new Map(), alias = new Map();
let output;
for (const [f, v] of fields(graph)) {
  const x = [...fields(v)], all = k => x.filter(y => y[0] === k).map(y => y[1]);
  if (f === 5) konst.set(text(all(8)[0]), tensor(v));
  if (f === 12) output ??= text(all(1)[0]);
  if (f !== 1) continue;
  const attr = Object.fromEntries(all(5).map(a => { const y = [...fields(a)]; return [text(y[0][1]), { i: y.find(z => z[0] === 3)?.[1], t: y.find(z => z[0] === 5)?.[1], ints: y.filter(z => z[0] === 8).flatMap(z => ints(z[1])) }]; }));
  nodes.push({ op: text(all(4)[0]), input: all(1).map(text), output: all(2).map(text), attr });
}
for (const n of nodes) {
  if (n.op === 'Constant') konst.set(n.output[0], tensor(n.attr.value.t));
  else if (n.op === 'Cast') alias.set(n.output[0], n.input[0]);
  else made.set(n.output[0], n);
}
const real = k => { while (alias.has(k)) k = alias.get(k); return k; };
const val = k => konst.get(real(k)) ?? (() => { throw new Error('bukan angka tetap: ' + k); })();
const plan = [], where = new Map(), bytes = [];
let at = 0;
const put = a => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength), pad = (4 - u.length % 4) % 4, o = at; bytes.push(u, new Uint8Array(pad)); at += u.length + pad; return o; };
const add = (key, step) => { where.set(key, plan.length); return plan.push(step) - 1; };
// Bobot [keluar, masuk, k, k] jadi 8 bit per kanal keluar, disusun cara mesinnya
function weigh(data, out, inn, k, bias) {
  const q = new Int8Array(data.length), scale = new Float32Array(out), row = inn * k * k;
  for (let o = 0; o < out; o++) {
    let m = 0; for (let i = 0; i < row; i++) m = Math.max(m, Math.abs(data[o * row + i]));
    scale[o] = m / 127 || 1;
    for (let c = 0; c < inn; c++) for (let t = 0; t < k * k; t++) q[(t * inn + c) * out + o] = Math.round(data[o * row + c * k * k + t] / scale[o]);
  }
  return { w: put(q), scale: put(scale), b: put(bias) };
}
// norm = { dari, sampai } kalau hasil konvolusinya kena BatchNormalization di kanal itu
function conv(key, n, relu, bn) {
  const src = [build(n.input[0])], { shape: [out, inn, k], data } = val(n.input[1]), group = n.attr.group.i, stride = n.attr.strides.ints[0], pad = n.attr.pads.ints[0];
  const w = Float32Array.from(data), bias = n.input[2] ? Float32Array.from(val(n.input[2]).data) : new Float32Array(out);
  if (bn) {
    const [g, beta, mean, vary] = bn.input.slice(1).map(x => val(x).data), eps = 1e-5, row = inn * k * k;
    for (let o = 0; o < g.length; o++) { const s = g[o] / Math.sqrt(vary[o] + eps); for (let i = 0; i < row; i++) w[o * row + i] *= s; bias[o] = (bias[o] - mean[o]) * s + beta[o]; }
  }
  if (group > 1 && (group !== out || inn !== 1)) throw new Error('konvolusi grup belum dikenal');
  // Pinggirnya: mesin menaruh sendiri (k - 1) / 2 kalau langkahnya 1. Kalau 2, harus disebut
  return add(key, group > 1 ? { op: 'deep', from: src, shape: [k, k, out, 1], stride, rate: 1, relu, pad: stride > 1 ? pad : 0, ...weigh(w, 1 * out, 1, k, bias) }
    : { op: 'conv', from: src, shape: [k, k, inn, out], stride, rate: 1, relu, pad: stride > 1 ? pad : -1, ...weigh(w, out, inn, k, bias) });
}
function build(name) {
  const key = real(name);
  if (where.has(key)) return where.get(key);
  const n = made.get(key);
  if (!n) return add(key, { op: 'in' });
  const up = k => made.get(real(k));
  if (n.op === 'Clip') return conv(key, up(n.input[0]), 6);
  if (n.op === 'Conv') return conv(key, n, 0);
  if (n.op === 'Add') return add(key, { op: 'add', from: n.input.map(build) });
  if (n.op === 'Sigmoid') return add(key, { op: 'logis', from: [build(n.input[0])] });
  if (n.op === 'Concat') return add(key, { op: 'cat', from: n.input.map(build) });
  if (n.op === 'Resize') return add(key, { op: 'size', from: [build(n.input[0])], kali: val(n.input[2]).data[2] });
  if (n.op === 'Relu') {
    const c = up(n.input[0]);
    // IBNorm: separuh kanal BatchNormalization, separuh InstanceNormalization, lalu digabung lagi
    if (c.op === 'Concat') {
      const [a, b] = c.input.map(up), inorm = b.input.slice(1).map(x => val(x).data), src = up(up(a.input[0]).input[0]);
      if (a.op !== 'BatchNormalization' || b.op !== 'InstanceNormalization' || inorm[0].some(v => v !== 1) || inorm[1].some(v => v !== 0)) throw new Error('susunan IBNorm belum dikenal');
      const i = conv(key + '/konv', src, 0, a);
      return add(key, { op: 'inorm', from: [i], dari: a.input.length && val(a.input[1]).data.length });
    }
    // Sisanya cuma bagian perhatian (SE): matriks 1280 x 320 lalu dibalik
    const m = c, v = val(m.input[1]), [inn, out] = v.shape, x = build(m.input[0]), w = new Float32Array(inn * out);
    for (let o = 0; o < out; o++) for (let j = 0; j < inn; j++) w[o * inn + j] = v.data[j * out + o];
    return add(key, { op: 'conv', from: [x], shape: [1, 1, inn, out], stride: 1, rate: 1, relu: 1, pad: -1, ...weigh(w, out, inn, 1, new Float32Array(out)) });
  }
  if (n.op === 'MatMul') {
    const v = val(n.input[1]), [inn, out] = v.shape, x = build(n.input[0]), w = new Float32Array(inn * out);
    for (let o = 0; o < out; o++) for (let j = 0; j < inn; j++) w[o * inn + j] = v.data[j * out + o];
    return add(key, { op: 'conv', from: [x], shape: [1, 1, inn, out], stride: 1, rate: 1, relu: 0, pad: -1, ...weigh(w, out, inn, 1, new Float32Array(out)) });
  }
  if (n.op === 'Reshape') { // rata-rata seluruh bidang yang dibentuk ulang jadi satu baris, atau sebaliknya: tidak mengubah angkanya
    return where.set(key, build(n.input[0])).get(key);
  }
  if (n.op === 'GlobalAveragePool') return add(key, { op: 'mean', from: [build(n.input[0])] });
  if (n.op === 'Expand') return where.set(key, build(n.input[0])).get(key);
  if (n.op === 'Mul') return add(key, { op: 'kali', from: n.input.map(build) });
  throw new Error('belum dikenal: ' + n.op);
}
build(output);
writeFileSync(to + 'potret.json', JSON.stringify(plan));
writeFileSync(to + 'potret.bin', Buffer.concat(bytes));
