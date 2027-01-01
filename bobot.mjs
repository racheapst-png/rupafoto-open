// Ubah bobot FFDNet (KAIR, MIT) dari berkas .pth jadi susunan matriks 4x4 berangka 16 bit yang dibaca GPU.
// Berkasnya tidak dibuka sebagai pickle: hanya angkanya yang diambil, letaknya sudah diketahui dan berkasnya dicek dengan sha1.
import { readFileSync, writeFileSync } from 'node:fs';
import { half } from './pth.mjs';
const [, , from, to] = process.argv, file = readFileSync(from);
// Letak bobot lalu bias, tiap lapis
const at = [999463, 3411167, 1709927, 3719, 2747599, 1708751, 4111, 2935, 2415815, 2041711, 1044399, 2042103, 335895, 3327, 3079383, 1709143, 1376967, 1709535, 2084031, 1376183, 667679, 1376575, 2042495, 2083968];
const out = [];
for (let l = 0; l < 12; l++) {
  const nin = l ? 96 : 13, nout = l === 11 ? 12 : 96, get = i => file.readFloatLE(at[l * 2] + i * 4), bias = i => file.readFloatLE(at[l * 2 + 1] + i * 4);
  for (let o = 0; o < nout; o += 4) {
    for (let k = 0; k < 9; k++) for (let i = 0; i < Math.ceil(nin / 4) * 4; i++) for (let r = 0; r < 4; r++) out.push(i < nin ? get(((o + r) * nin + i) * 9 + k) : 0);
    for (let r = 0; r < 4; r++) out.push(bias(o + r));
  }
}
writeFileSync(to, new Uint8Array(Uint16Array.from(out, half).buffer));
