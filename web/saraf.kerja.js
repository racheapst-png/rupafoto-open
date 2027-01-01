// Isi jalur belakang untuk saraf.js: bobot dibuka sekali per model, lalu tiap gambar dilewatkan lapis demi lapis di mesin.js.
importScripts('gudang.js', 'mesin.js');
const { m, f32 } = Mesin, nets = {};
// Angka masuk tiap model dari piksel RGBA
const MEAN = [0.485, 0.456, 0.406], STD = [0.229, 0.224, 0.225];
const INPUT = {
  muka: () => v => v / 127.5 - 1,
  peta: () => v => v / 127.5 - 1,
  potret: () => v => v / 127.5 - 1,
  noda: () => v => v / 127.5 - 1,
  orang: px => { let top = 1; for (let i = 0; i < px.length; i++) if (i % 4 < 3 && px[i] > top) top = px[i]; return (v, c) => (v / top - MEAN[c]) / STD[c]; },
};
const load = name => nets[name] ??= (async () => {
  await Mesin.ready;
  const [info, bin] = await Promise.all([Gudang.daftar(name + '.json'), Gudang.angka(name + '.bin')]);
  const plan = info.plan ?? info, outs = info.outs ?? [plan.length - 1], Q = ['peta', 'potret', 'noda'].includes(name) ? Int8Array : Int16Array;
  for (const s of plan) if (s.shape) {
    const [k, , a, b] = s.shape, deep = s.op === 'deep', out = deep ? a : b, n = k * k * a * b, q = new Q(bin, s.w, n), scale = new Float32Array(bin, s.scale, out), wide = Math.ceil(out / 8) * 8;
    const p = m.ambil(n * 4), v = f32(p, n);
    for (let i = 0; i < n; i++) v[i] = q[i] * scale[i % out];
    s.B = m.ambil(wide * 4); f32(s.B, wide).fill(0).set(new Float32Array(bin, s.b, out));
    s.W = p; s.out = out;
    s.petak = !deep && k === 3 && s.stride === 1; // dihitung per petak, jauh lebih cepat
    if (!deep) { s.W = m.ambil((s.petak ? 36 : k * k) * a * wide * 4); s.petak ? m.susun_petak(p, a, out, s.W) : m.susun(p, k * k, a, out, s.W); m.lepas(p, n * 4); }
  }
  const end = new Map(); // lapis terakhir yang memakai lapis itu, sesudahnya memorinya dilepas
  plan.forEach((s, i) => s.from?.forEach(j => end.set(j, i)));
  outs.forEach(j => end.set(j, plan.length));
  return { plan, outs, end };
})().catch(e => { delete nets[name]; throw e; });
// Satu gambar W x H lewat semua lapis. Kembali [{ p, h, w, c }], memorinya dilepas pemanggil
function run({ plan, outs, end }, name, px, W, H) {
  const v = [], up = n => Math.ceil(n / 2);
  let deep;
  plan.forEach((s, i) => {
    const a = s.from?.map(j => v[j]), [x, y] = a ?? [];
    const make = (h, w, c) => v[i] = { h, w, c, size: h * w * c * 4, p: m.ambil(h * w * c * 4) };
    if (s.op === 'in') { const C = s.c ?? 3, o = f32(make(H, W, C).p, W * H * C), f = INPUT[name]?.(px) ?? (v => v / 255) /* benda (kanal keempat: titik yang diketuk), pose, tangan */; for (let k = 0, j = 0; k < px.length; k += 4) for (let c = 0; c < C; c++) o[j++] = f(px[k + c], c); }
    else if (s.op === 'add') m.tambah(x.p, x.c, y.p, y.c, x.h * x.w, s.relu ? 1 : 0, make(x.h, x.w, x.c).p);
    else if (s.op === 'cat') { const c = a.reduce((t, l) => t + l.c, 0), o = make(x.h, x.w, c); let at = 0; for (const l of a) { m.sisip(l.p, l.c, l.h * l.w, at, c, o.p); at += l.c; } }
    else if (s.op === 'pool') m.kolam(x.p, x.h, x.w, x.c, make(up(x.h), up(x.w), x.c).p);
    else if (s.op === 'mean') { deep = [x.h, x.w]; m.rerata(x.p, x.h * x.w, x.c, make(1, 1, x.c).p); }
    else if (s.op === 'logis') { const n = x.size / 4, o = f32(make(x.h, x.w, x.c).p, n), z = f32(x.p, n); for (let k = 0; k < n; k++) o[k] = 1 / (1 + Math.exp(-z[k])); }
    else if (s.op === 'kali') { const n = x.size / 4, o = f32(make(x.h, x.w, x.c).p, n), z = f32(x.p, n), k = f32(y.p, y.c); for (let j = 0; j < n; j++) o[j] = z[j] * k[j % y.c]; }
    else if (s.op === 'size') { const [h, w] = s.kali ? [x.h * s.kali, x.w * s.kali] : s.to ?? (y ? [y.h, y.w] : x.h === 1 ? deep : [Math.ceil(H / 4), Math.ceil(W / 4)]); m.ukuran(x.p, x.h, x.w, x.c, h, w, y || s.to || s.kali ? 0 : 1, make(h, w, x.c).p); }
    // Dikerjakan di tempat: kanal mulai s.dari dikurangi rata-ratanya dan dibagi simpangannya per bidang, lalu semua kanal dipotong di 0
    else if (s.op === 'inorm') {
      const o = f32(x.p, x.size / 4), n = x.h * x.w, C = x.c;
      for (let c = s.dari; c < C; c++) {
        let mean = 0, vary = 0;
        for (let j = c; j < n * C; j += C) mean += o[j];
        mean /= n;
        for (let j = c; j < n * C; j += C) vary += (o[j] - mean) ** 2;
        const k = 1 / Math.sqrt(vary / n + 1e-5);
        for (let j = c; j < n * C; j += C) o[j] = (o[j] - mean) * k;
      }
      for (let j = 0; j < o.length; j++) if (o[j] < 0) o[j] = 0;
      v[i] = x; v[s.from[0]] = null;
    }
    // Lapis tipis berlangkah 2 dengan pinggir 1 (cara PyTorch): masukannya diberi bingkai nol, hasilnya dipotong baris dan kolom terakhirnya
    else if (s.op === 'deep' && s.pad) {
      const h = x.h / 2, w = x.w / 2, C = x.c, H2 = x.h + 2, W2 = x.w + 2, big = m.ambil(H2 * W2 * C * 4), out = m.ambil((h + 1) * (w + 1) * C * 4);
      const a = f32(big, H2 * W2 * C).fill(0), src = f32(x.p, x.h * x.w * C);
      for (let r = 0; r < x.h; r++) a.set(src.subarray(r * x.w * C, (r + 1) * x.w * C), ((r + 1) * W2 + 1) * C);
      m.tipis(big, H2, W2, C, s.shape[0], 2, 1, s.W, s.B, s.relu, out);
      const o = make(h, w, C).p, to = f32(o, h * w * C), got = f32(out, (h + 1) * (w + 1) * C);
      for (let r = 0; r < h; r++) to.set(got.subarray(r * (w + 1) * C, (r * (w + 1) + w) * C), r * w * C);
      m.lepas(big, H2 * W2 * C * 4); m.lepas(out, (h + 1) * (w + 1) * C * 4);
    }
    else {
      const h = Math.ceil(x.h / s.stride), w = Math.ceil(x.w / s.stride), o = make(h, w, s.out);
      if (s.op === 'deep') m.tipis(x.p, x.h, x.w, x.c, s.shape[0], s.stride, s.rate, s.W, s.B, s.relu, o.p);
      else if (s.petak) m.petak(x.p, x.h, x.w, x.c, s.rate, s.W, s.B, s.out, s.relu, o.p);
      else m.konv(x.p, x.h, x.w, x.c, s.shape[0], s.stride, s.rate, s.pad ?? -1, s.W, s.B, s.out, s.relu, o.p);
    }
    for (const j of new Set(s.from)) if (end.get(j) === i && v[j]) m.lepas(v[j].p, v[j].size);
  });
  return outs.map(j => v[j]);
}
// Percantik: yang ditandai jaringannya langsung ditambal di sini oleh mesin kecilnya sendiri (rust/noda), supaya layarnya tidak macet. peta = peluang [kulit, jerawat, tahi lalat, bukan kulit].
// Kembali { hapus: [jumlah, jumlah dengan tahi lalat], kulit: seberapa banyak gambarnya yang kulit, isi: [tambah, kurang, tambah, kurang (dengan tahi lalat), terang keriput] }. null = tidak ada yang diubah
let penambal;
async function percantik(px, w, h, peta, { z, jaga }) {
  const modul = await (penambal ??= Gudang.angka('noda.wasm').then(b => WebAssembly.compile(b)).catch(e => { penambal = null; throw e; }));
  const { memory, ambil, tambal, kerut } = new WebAssembly.Instance(modul).exports, n = px.length;
  const taruh = v => { const q = ambil(v.byteLength + 8); new Uint8Array(memory.buffer).set(new Uint8Array(v.buffer, v.byteOffset, v.byteLength), q); return q; }, baca = q => new Uint8ClampedArray(memory.buffer, q, n);
  const p = f32(peta.p, peta.size / 4), foto = taruh(px), kira = taruh(p), utuh = taruh(new Float32Array(jaga)), nj = jaga.length / 4, a = ambil(n), b = ambil(n), hapus = [], isi = [null, null, null, null, null];
  let kulit = 0, lalat = false;
  for (let i = 0; i < p.length; i += 4) { if (p[i + 3] < 0.5) kulit++; lalat ||= p[i + 2] > 0.3; }
  for (const k of lalat ? [1, 0] : [0]) if (hapus[k] = tambal(foto, w, h, kira, peta.w, peta.h, k, z, utuh, nj, a, b)) { isi[k * 2] = baca(a).slice(); isi[k * 2 + 1] = baca(b).slice(); }
  hapus[1] ??= hapus[0];
  if (hapus[0]) { const v = baca(foto), t = baca(a), k = baca(b); for (let i = 0; i < n; i++) if (i % 4 < 3) v[i] += t[i] - k[i]; } // keriputnya dicari di kulit yang sudah bersih
  if (kerut(foto, w, h, kira, peta.w, peta.h, z, utuh, nj, a) > 3) isi[4] = baca(a).slice();
  return { hapus, kulit: kulit * 4 / p.length, isi };
}
// Masuk: { id, name, px, w, h }, boleh beberapa gambar seukuran berurutan di px. Keluar: { id, w, h, c, list: angka tiap gambar }
onmessage = async ({ data: { id, name, px, w, h, opsi } }) => {
  if (!px) return load(name).catch(() => {}); // disiapkan saja
  try {
    const net = await load(name), list = [];
    let last;
    for (let at = 0; at < px.length; at += w * h * 4) {
      const out = run(net, name, px.subarray(at, at + w * h * 4), w, h);
      if (name === 'peta' || opsi) m.peluang(out[0].p, out[0].h * out[0].w, out[0].c);
      if (opsi) { const hasil = await percantik(px, w, h, out[0], opsi); m.lepas(out[0].p, out[0].size); return postMessage({ id, ...hasil }, hasil.isi.filter(Boolean).map(x => x.buffer)); }
      list.push(out.map(o => f32(o.p, o.size / 4).slice()));
      out.forEach(o => m.lepas(o.p, o.size));
      last = out[0];
    }
    postMessage({ id, w: last.w, h: last.h, c: last.c, list }, list.flat().map(x => x.buffer));
  } catch (e) { postMessage({ id, fail: String(e?.message || e || 'gagal dimuat') }); }
};
