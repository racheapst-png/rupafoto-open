// Mengambil angka bobot dari berkas .pth tanpa membukanya sebagai pickle. Hasilnya tensor menurut urutan di modelnya
import { readFileSync } from 'node:fs';
const floats = (f, from, n) => Float32Array.from({ length: n }, (_, k) => f.readFloatLE(from + k * 4));
export function tensors(path) {
  const f = readFileSync(path), out = [];
  if (f.toString('latin1', 0, 2) !== 'PK') return old(f);
  // Bentuk baru: zip tanpa kompresi. Tensor ke-n ada di archive/data/n
  const end = f.lastIndexOf('PK\x05\x06', undefined, 'latin1');
  for (let i = 0, at = f.readUInt32LE(end + 16); i < f.readUInt16LE(end + 10); i++) {
    const n = f.readUInt16LE(at + 28), name = f.toString('latin1', at + 46, at + 46 + n), local = f.readUInt32LE(at + 42), size = f.readUInt32LE(at + 24);
    const from = local + 30 + f.readUInt16LE(local + 26) + f.readUInt16LE(local + 28), id = /\/data\/(\d+)$/.exec(name);
    if (id) out[id[1]] = floats(f, from, size / 4);
    at += 46 + n + f.readUInt16LE(at + 30) + f.readUInt16LE(at + 32);
  }
  return out;
}
// Bentuk lama: daftar nama (angka) menurut urutan model, daftar yang sama menurut urutan simpan, lalu isinya: [banyaknya, 8 bita][angka] berderet sampai habis
function old(f) {
  const names = [];
  for (let p = f.indexOf('X'); p >= 0 && p < 1e6; p = f.indexOf('X', p + 1)) {
    const n = f.readUInt32LE(p + 1), s = n > 5 && n < 20 ? f.toString('latin1', p + 5, p + 5 + n) : '';
    if (/^\d+$/.test(s)) names.push(s);
  }
  const half = names.length / 2, stored = names.slice(half);
  let p = f.indexOf('X' + String.fromCharCode(stored.at(-1).length) + '\0\0\0' + stored.at(-1), f.lastIndexOf(stored[0], 1e6, 'latin1'), 'latin1') + 5 + stored.at(-1).length;
  while (f[p++] !== 0x2e); // titik = akhir daftar
  const at = new Map(stored.map(s => { const n = Number(f.readBigUInt64LE(p)), r = [p + 8, n]; p += 8 + n * 4; return [s, r]; }));
  if (p !== f.length) throw new Error('Susunan berkas .pth tidak seperti yang dikira');
  return names.slice(0, half).map(s => floats(f, ...at.get(s)));
}
// Angka biasa jadi angka 16 bit
export const half = (() => {
  const f = new Float32Array(1), u = new Uint32Array(f.buffer);
  return v => {
    f[0] = v;
    const s = u[0] >>> 16 & 0x8000, m = Math.abs(v);
    if (m < 2 ** -14) return s | Math.round(m * 2 ** 24);
    const e = Math.floor(Math.log2(m));
    return s | (e + 15 << 10) + Math.round((m / 2 ** e - 1) * 1024);
  };
})();
