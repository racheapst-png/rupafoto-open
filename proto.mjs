// Membaca berkas model (protobuf) seperlunya, dipakai peta.mjs dan dalam.mjs
export const varint = (b, p) => { let r = 0n, s = 0n; for (;;) { const x = b[p++]; r |= BigInt(x & 127) << s; if (x < 128) return [Number(BigInt.asIntN(64, r)), p]; s += 7n; } };
export function* fields(b) {
  for (let p = 0, k, v; p < b.length;) {
    [k, p] = varint(b, p);
    if ((k & 7) === 0) { [v, p] = varint(b, p); yield [k >> 3, v]; continue; }
    let n = (k & 7) === 5 ? 4 : 8;
    if ((k & 7) === 2) [n, p] = varint(b, p);
    yield [k >> 3, b.subarray(p, p += n)];
  }
}
export const text = b => Buffer.from(b).toString();
export const ints = v => { if (typeof v === 'number') return [v]; const o = []; for (let p = 0, x; p < v.length;) { [x, p] = varint(v, p); o.push(x); } return o; };
