// Ubah bobot Real-ESRGAN general x4v3 (Xintao Wang, BSD-3) dari dua berkas .pth jadi satu berkas matriks 4x4 berangka 16 bit yang dibaca GPU.
// Berkas pertama kuat membersihkan tapi kulit jadi licin, yang kedua menjaga tekstur. Dipakai tengah-tengahnya.
// Berkasnya tidak dibuka sebagai pickle: hanya angkanya yang diambil, dan berkasnya sudah dicek dengan sha1.
import { writeFileSync } from 'node:fs';
import { half, tensors } from './pth.mjs';
const [, , a, b, to] = process.argv;
const A = tensors(a), B = tensors(b), W = A.map((t, i) => t.map((v, k) => (v + B[i][k]) / 2)), out = [];
for (let l = 0; l < 34; l++) {
  const [w, bias, slope] = [W[l * 3], W[l * 3 + 1], W[l * 3 + 2]], nin = l ? 64 : 3, nout = l === 33 ? 48 : 64;
  if (w.length !== nin * nout * 9 || bias.length !== nout) throw new Error('Susunan bobotnya tidak seperti yang dikira, lapis ' + l);
  for (let o = 0; o < nout; o += 4) {
    for (let k = 0; k < 9; k++) for (let i = 0; i < Math.ceil(nin / 4) * 4; i++) for (let r = 0; r < 4; r++) out.push(i < nin ? w[((o + r) * nin + i) * 9 + k] : 0);
    for (let r = 0; r < 4; r++) out.push(bias[o + r]);
    for (let r = 0; r < 4; r++) out.push(slope ? slope[o + r] : 1); // lapis terakhir tanpa PReLU: kemiringan 1 sama dengan lurus
  }
}
writeFileSync(to, new Uint8Array(Uint16Array.from(out, half).buffer));
