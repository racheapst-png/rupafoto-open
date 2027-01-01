// Kecilkan GFPGAN 1.4 (Tencent ARC, Apache 2.0) dari 348 MB jadi 68 MB: bobot 8 bit, satu skala tiap keluaran. Lapis yang paling besar cukup 4 bit. Berkasnya sudah dicek dengan sha1.
// Susunan hasil: [banyaknya angka 32 bit], semua angka 32 bit (skala, bias), lalu semua bobot. Urutannya sama dengan urutan hitungan di web/wajah.js
import { writeFileSync } from 'node:fs';
import { tensors } from './pth.mjs';
const [, , from, to] = process.argv, T = tensors(from), head = [], body = [];
if (T.length !== 285) throw new Error('Susunan bobotnya tidak seperti yang dikira');
const scales = (w, out, most) => Float32Array.from({ length: out }, (_, o) => { const n = w.length / out; let m = 1e-12; for (let i = o * n; i < (o + 1) * n; i++) m = Math.max(m, Math.abs(w[i])); return m / most; });
// Lapis gambar: disimpan [tinggi, lebar, masuk, keluar]
function conv(at, size, bias = at + 1) {
  const w = T[at], k = size * size, out = bias === null ? null : T[bias].length, n = out ?? OUT.get(at), inn = w.length / n / k, s = scales(w, n, 127), q = new Int8Array(w.length);
  for (let o = 0; o < n; o++) for (let i = 0; i < inn; i++) for (let c = 0; c < k; c++) q[(c * inn + i) * n + o] = Math.round(w[(o * inn + i) * k + c] / s[o]);
  head.push(s); body.push(q); if (out) head.push(T[bias]);
}
const linear = at => { const w = T[at], n = T[at + 1].length, s = scales(w, n, 127), row = w.length / n; head.push(s, T[at + 1]); body.push(Int8Array.from(w, (v, i) => Math.round(v / s[i / row | 0]))); };
const OUT = new Map([...[64, 128, 256, 256, 256, 256, 256].map((n, i) => [6 + i * 5, n]), ...[256, 256, 256, 256, 128, 64, 32].map((n, i) => [43 + i * 5, n])]); // sambungan pintas tidak punya bias
const block = at => { conv(at, 3); conv(at + 2, 3); conv(at + 4, 1, null); };
// Lapis pelukis: [kekuatan bintik, bias, bobot, pengatur, bias pengatur]
const styled = (at, noise) => { linear(at + 3); const s = scales(T[noise], 1, 127); conv(at + 2, 3, at + 1); head.push(T[at], s); body.push(Int8Array.from(T[noise], v => Math.round(v / s[0]))); };
const color = at => { linear(at + 2); conv(at + 1, 1, at); };

conv(0, 1);
for (let i = 0; i < 7; i++) block(2 + i * 5);
conv(37, 3);
{ // 33 juta angka, dua angka per bita
  const w = T[88], n = T[89].length, s = scales(w, n, 7), row = w.length / n, q = new Uint8Array(w.length / 2), v = i => Math.round(w[i] / s[i / row | 0]) + 8;
  for (let i = 0; i < q.length; i++) q[i] = v(i * 2) | v(i * 2 + 1) << 4;
  head.push(s, T[89]); body.push(q);
}
head.push(Float32Array.from({ length: 8192 }, (_, i) => T[106][(i % 512) * 16 + (i / 512 | 0)]));
styled(107, 214); color(112);
for (let i = 0; i < 7; i++) {
  block(39 + i * 5);
  for (const at of [229, 257]) { conv(at + i * 4, 3); conv(at + i * 4 + 2, 3); }
  styled(116 + i * 10, 215 + i * 2); styled(121 + i * 10, 216 + i * 2); color(186 + i * 4);
}
const all = Buffer.concat([Uint32Array.of(head.reduce((a, h) => a + h.length, 0)), ...head, ...body].map(a => Buffer.from(a.buffer, a.byteOffset, a.byteLength))), part = Math.ceil(all.length / 3);
for (let i = 0; i < 3; i++) writeFileSync(`${to}wajah.${i}.bin`, all.subarray(i * part, (i + 1) * part)); // Cloudflare cuma mau berkas sampai 25 MB
