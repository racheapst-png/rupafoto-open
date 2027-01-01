// Ubah bobot 4xNomos8kSC (Philip Hofmann, CC BY 4.0) jadi angka 8 bit, satu skala tiap keluaran. Berkasnya sudah dicek dengan sha1.
// Susunan berkas hasil: semua skala dan bias (32 bit), lalu semua bobot (tinggi, lebar, masuk, keluar). Urutan lapisnya sama dengan LAPIS di web/pulih.js
import { writeFileSync } from 'node:fs';
import { tensors } from './pth.mjs';
const [, , from, to] = process.argv, T = tensors(from), head = [], body = [];
for (let l = 0; l < T.length; l += 2) {
  const w = T[l], bias = T[l + 1], nout = bias.length, nin = w.length / nout / 9;
  if (!Number.isInteger(nin)) throw new Error('Susunan bobotnya tidak seperti yang dikira, lapis ' + l / 2);
  const s = Float32Array.from(bias, (_, o) => w.subarray(o * nin * 9, (o + 1) * nin * 9).reduce((a, v) => Math.max(a, Math.abs(v)), 1e-12) / 127), q = new Int8Array(w.length);
  for (let o = 0; o < nout; o++) for (let i = 0; i < nin; i++) for (let k = 0; k < 9; k++) q[(k * nin + i) * nout + o] = Math.round(w[(o * nin + i) * 9 + k] / s[o]);
  head.push(s, bias); body.push(q);
}
writeFileSync(to, Buffer.concat([...head, ...body].map(a => Buffer.from(a.buffer, a.byteOffset, a.byteLength))));
