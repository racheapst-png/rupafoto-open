// Ringkas model TFLite (dua-duanya Apache 2.0) jadi <nama>.json (urutan hitungan) dan <nama>.bin (bobot), dibuka oleh web/saraf.kerja.js.
// node tflite.mjs <asal.tflite> <map tujuan/> <nama>: muka = BlazeFace, benda = MagicTouch, pose = letak sendi badan (MediaPipe Pose Landmarker lite, cuma dipakai benda RupaMind), tangan = 21 titik jari (MediaPipe Hand Landmarker, sama). Bobotnya 16 bit; dengan 8 bit isi tengah MagicTouch melenceng sampai 27%.
// Mesin bawaannya (MediaPipe) 9,6 MB, padahal hitungannya cuma sepuluh macam.
import { readFileSync, writeFileSync } from 'node:fs';
const [, , from, to, name] = process.argv, b = readFileSync(from), i32 = p => b.readInt32LE(p), ref = p => p + b.readUInt32LE(p);
// Tabel FlatBuffers: letak kolom ke-k, 0 = kosong
const col = (p, k) => { const v = p - i32(p), o = 4 + k * 2, at = o < b.readUInt16LE(v) && b.readUInt16LE(v + o); return at ? p + at : 0; };
const list = (p, get) => { if (!p) return []; const v = ref(p); return Array.from({ length: b.readUInt32LE(v) }, (_, i) => get(v + 4 + i * 4)); }, num = (p, k) => { const c = col(p, k); return c ? i32(c) : 0; }, byte = (p, k) => { const c = col(p, k); return c ? b[c] : 0; };
const root = ref(0), codes = list(col(root, 1), ref).map(c => Math.max(num(c, 3), byte(c, 0))), graph = list(col(root, 2), ref)[0], store = list(col(root, 4), ref);
const tensors = list(col(graph, 0), ref).map(t => ({ shape: list(col(t, 0), i32), half: byte(t, 1) === 1, from: num(t, 2) })), made = new Map();
for (const o of list(col(graph, 3), ref)) made.set(list(col(o, 2), i32)[0], { op: codes[num(o, 0)], from: list(col(o, 1), i32), set: ref(col(o, 4) || 0) });
const half = h => { const e = h >> 10 & 31, m = h & 1023; return (h >> 15 ? -1 : 1) * (e ? 2 ** (e - 15) * (1 + m / 1024) : m * 2 ** -24); };
const data = i => { while (made.get(i)?.op === 6) i = made.get(i).from[0]; const t = tensors[i], v = ref(col(store[t.from], 0)), n = t.shape.reduce((a, c) => a * c, 1); return Array.from({ length: n }, (_, k) => t.half ? half(b.readUInt16LE(v + 4 + k * 2)) : b.readFloatLE(v + 4 + k * 4)); };
const plan = [], where = new Map(), bytes = [];
let at = 0;
const put = a => { const u = new Uint8Array(a.buffer), o = at, pad = (4 - u.length % 4) % 4; bytes.push(u, new Uint8Array(pad)); at += u.length + pad; return o; };
function build(i) {
  if (where.has(i)) return where.get(i);
  const add = step => { where.set(i, plan.length); return plan.push(step) - 1; };
  let n = made.get(i), relu = 0; // 0, 1 = tidak di bawah 0, 6 = antara 0 dan 6
  if (!n) return add({ op: 'in', c: tensors[i].shape[3] });
  if (n.op === 19) { relu = 1; n = made.get(n.from[0]); }
  if (n.op === 22) return build(n.from[0]); // cuma mengubah susunan angkanya
  if (n.op === 34) return build(n.from[0]); // tambahan kanal kosong: penjumlahannya sudah menganggap sisanya 0
  const same = { 14: 'logis', 17: 'pool', 40: 'mean' }[n.op];
  if (same) return add({ op: same, from: [build(n.from[0])] });
  if (n.op === 23) return add({ op: 'size', from: [build(n.from[0])], to: tensors[i].shape.slice(1, 3) });
  if (n.op === 2 || n.op === 18) return add({ op: n.op === 2 ? 'cat' : 'kali', from: n.from.map(build) });
  if (n.op === 0) { const wide = j => made.get(j)?.op === 34, [p, q] = wide(n.from[0]) ? [n.from[1], n.from[0]] : n.from; const from = [build(p), build(q)], potong = [0, 1, 0, 6][byte(n.set, 0)];
    if (potong !== 6) return add({ op: 'add', from, relu: relu || potong });
    // Yang dipotong di 6: penjumlahannya dilewatkan lapis tipis 1 x 1 yang bobotnya satu, jadi mesinnya tidak perlu cara baru
    const c = tensors[i].shape[3], jumlah = plan.push({ op: 'add', from, relu: 0 }) - 1;
    return add({ op: 'deep', from: [jumlah], shape: [1, 1, c, 1], stride: 1, rate: 1, relu: 6, w: put(new Int16Array(c).fill(32767)), scale: put(new Float32Array(c).fill(1 / 32767)), b: put(new Float32Array(c)) });
  }
  if (n.op === 9) { // sambungan penuh = lapis 1 x 1 di atas rerata seluruh gambarnya
    const [out, c] = tensors[n.from[1]].shape, d = data(n.from[1]), scale = new Float32Array(out), q = new Int16Array(d.length);
    for (let o = 0; o < out; o++) { let m = 0; for (let k = 0; k < c; k++) m = Math.max(m, Math.abs(d[o * c + k])); scale[o] = m / 32767 || 1; for (let k = 0; k < c; k++) q[k * out + o] = Math.round(d[o * c + k] / scale[o]); }
    return add({ op: 'conv', from: [build(n.from[0])], shape: [1, 1, c, out], stride: 1, rate: 1, relu: 0, w: put(q), scale: put(scale), b: put(Float32Array.from(n.from[2] >= 0 ? data(n.from[2]) : new Float32Array(out))) });
  }
  if (n.op !== 3 && n.op !== 4) throw new Error('belum dikenal: ' + n.op);
  const bingkai = made.get(n.from[0])?.op === 34 ? 1 : undefined, rapat = byte(n.set, 0) === 1; // bingkai nol satu titik di sekelilingnya; rapat = tanpa bingkai
  const src = [build(n.from[0])], deep = n.op === 4, [a, h, w, c] = tensors[n.from[1]].shape, d = data(n.from[1]), out = deep ? c : a, scale = new Float32Array(out), q = new Int16Array(d.length);
  const pick = (o, k) => deep ? k * out + o : o * (d.length / out) + k; // bobot ke-k untuk kanal keluar o
  for (let o = 0; o < out; o++) {
    let m = 0; for (let k = 0; k < d.length / out; k++) m = Math.max(m, Math.abs(d[pick(o, k)]));
    scale[o] = m / 32767 || 1;
    for (let k = 0; k < d.length / out; k++) q[k * out + o] = Math.round(d[pick(o, k)] / scale[o]);
  }
  return add({ op: deep ? 'deep' : 'conv', from: src, shape: deep ? [h, w, c, 1] : [h, w, c, a], stride: rapat && !bingkai && h > 1 ? h : num(n.set, 1), pad: bingkai, rate: 1, relu: relu || [0, 1, 0, 6][byte(n.set, deep ? 4 : 3)], w: put(q), scale: put(scale), b: put(Float32Array.from(data(n.from[2]))) });
}
// Keluaran muka: letak lalu yakinnya, masing-masing untuk kisi 16 x 16 dan 8 x 8, sebelum disambung jadi satu
const ends = list(col(graph, 2), i32), outs = name === 'muka' ? ends.flatMap(i => made.get(i).from.map(j => build(made.get(j).from[0]))) : (name === 'pose' ? ends.slice(0, 2) : name === 'tangan' ? [ends[0], ends[1], ends[3]] : ends).map(build); // pose: letak sendi dan yakinnya saja, potongan badannya tidak dipakai
writeFileSync(to + name + '.json', JSON.stringify({ plan, outs }));
writeFileSync(to + name + '.bin', Buffer.concat(bytes));
