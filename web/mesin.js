// Mesin hitung dari Rust (folder rust/), 60 KB. Hitungan piksel yang diulang ratusan kali jalan di sini, begitu juga jaringan saraf di saraf.js.
// Angkanya ditaruh di memori mesin, dihitung, lalu diambil lagi. Perangkat tanpa SIMD memakai versi lama yang isinya sama.
const Mesin = (() => {
  const SIMD = WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]));
  // Prosesor yang bisa mengali dan menambah sekali jalan (f32x4.relaxed_madd)
  const CEPAT = SIMD && WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 19, 1, 17, 0, 65, 0, 253, 17, 65, 0, 253, 17, 65, 0, 253, 17, 253, 133, 2, 11]));
  // Cahaya sebenarnya untuk tiap langkah sRGB
  const LIN = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  const m = {}; // semua fungsi dari rust/src
  const ready = fetch(CEPAT ? 'mesin.cepat.wasm' : SIMD ? 'mesin.wasm' : 'mesin.lama.wasm').then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => WebAssembly.instantiate(b)).then(({ instance }) => Object.assign(m, instance.exports))
    .catch(() => { throw new Error('Mesin hitungnya gagal dimuat, cek koneksi lalu muat ulang halaman ini'); });
  ready.catch(() => {});

  // Meja kerja yang dipakai ulang. Kembali alamat untuk tiap ukuran (dalam byte)
  let desk = 0, room = 0;
  function space(...sizes) {
    const all = sizes.map(n => n + 15 & ~15), sum = all.reduce((a, b) => a + b, 0);
    if (sum > room) { if (desk) m.lepas(desk, room); desk = m.ambil(room = sum); }
    let at = desk;
    return all.map(n => (at += n) - n);
  }
  const f32 = (p, n) => new Float32Array(m.memory.buffer, p, n), u8 = (p, n) => new Uint8Array(m.memory.buffer, p, n);

  // Piksel RGBA jadi terang L dan warna A, B (OKLab)
  function lab(px, { L, A, B } = {}) {
    const n = px.length >> 2, [p, q, l, a, b] = space(n * 4, 1024, n * 4, n * 4, n * 4);
    u8(p, n * 4).set(px); f32(q, 256).set(LIN);
    m.lab(p, n, q, l, a, b);
    if (!L) return { L: f32(l, n).slice(), A: f32(a, n).slice(), B: f32(b, n).slice() };
    L.set(f32(l, n)); A.set(f32(a, n)); B.set(f32(b, n));
  }
  // Rata-rata kotak
  function box(s, w, h, r) {
    const n = w * h, [p, t, o] = space(n * 4, n * 4, n * 4);
    f32(p, n).set(s);
    m.kotak(p, w, h, r, t, o);
    return f32(o, n).slice();
  }
  // Area ditempelkan ke tepi benda di foto. g dari Spots.guide. Kembali [a, b]: area = a * terang + b
  function snap({ L, mean, vary, w, h, r }, mask) {
    const n = w * h, at = space(...Array(6).fill(n * 4)), out = at.splice(4);
    [L, mean, vary, mask].forEach((c, i) => f32(at[i], n).set(c));
    m.tempel(...at, w, h, r, ...out);
    return out.map(p => f32(p, n).slice());
  }
  // Nilai pada urutan ke-p (0 sampai 1) untuk tiap p, dihitung dari satu di antara step angka
  function rank(a, step, ...p) {
    const n = Math.ceil(a.length / step), [at] = space(n * 4), v = f32(at, n);
    if (step === 1) v.set(a); else for (let i = 0; i < n; i++) v[i] = a[i * step];
    return p.map(x => m.urutan(at, n, Math.round(x * (n - 1))));
  }
  // Angka ke-k kalau diurutkan dari yang terkecil, tanpa mengurutkan semuanya
  function nth(a, k) { const [at] = space(a.length * 4); f32(at, a.length).set(a); return m.urutan(at, a.length, k); }
  // Yang terkecil (sign 1) atau terbesar (sign -1) di kotak sekitar tiap titik, sejauh rx ke samping dan ry ke atas-bawah
  function edge(s, w, h, rx, ry, sign) {
    const n = w * h, [p] = space(n * 4);
    f32(p, n).set(s); m.tepi(p, w, h, rx, ry, sign < 0 ? 1 : 0);
    return f32(p, n).slice();
  }
  // Bintik dan goresan putih di foto bawah air. px dibersihkan di tempat, maps = [badan, badan sampai pinggirnya, kabut], dive = kameranya di dalam air. Kembali warna pengisinya, lihat rust/src/piksel.rs
  function speck(px, w, h, r, maps, W, H, dive) {
    const n = w * h * 4, N = W * H, [p, o, ...at] = space(n, n, ...maps.map(() => N * 4));
    u8(p, n).set(px); maps.forEach((s, i) => f32(at[i], N).set(s));
    m.bintik(p, w, h, r, ...at, W, H, dive ? 1 : 0, o);
    px.set(u8(p, n));
    return u8(o, n).slice();
  }
  // Tiap pasang bagian foto yang bersentuhan: [bagian, bagian, seberapa beda warna di kedua sisinya], lihat blend() di engine.js
  function seams(list, lab, w, h, r) {
    const n = w * h, got = [], [l, k] = space(n * 12, n);
    lab.forEach((c, i) => f32(l + i * n * 4, n).set(c));
    const all = list.map(({ id, mask }) => { const p = m.ambil(n * 16); u8(k, n).set(mask); m.sekitar(k, l, w, h, r, p, p + n * 4); return { id, p }; });
    all.forEach((a, i) => all.slice(i + 1).forEach(b => { const gap = m.batas(a.p, a.p + n * 4, b.p, b.p + n * 4, n); if (gap >= 0) got.push([a.id, b.id, gap]); }));
    all.forEach(a => m.lepas(a.p, n * 16));
    return got;
  }
  // Jumlah-jumlah satu bagian foto, lihat measure() di engine.js
  function sums(mask, mw, mh, lab, w, h, flip) {
    const n = w * h, [p, l, o] = space(mw * mh, n * 12, 88);
    u8(p, mw * mh).set(mask); lab.forEach((c, i) => f32(l + i * n * 4, n).set(c));
    m.ukur(p, mw, mh, l, w, h, flip ? 1 : 0, o);
    return Array.from(new Float64Array(m.memory.buffer, o, 11));
  }
  // Warna sekitar yang cuma mengambil titik sewarna dan seterang, jadi berhenti di tepi benda walau terangnya sama (gedung merah muda di depan langit). Dua putaran: dekat, lalu sejauh r
  function near(L, A, B, w, h, r) {
    const n = w * h, [l, a, b, c, d] = space(...Array(5).fill(n * 4));
    [[l, L], [a, A], [b, B]].forEach(([p, s]) => f32(p, n).set(s));
    m.serumpun(l, a, b, w, h, 1, 1, c, d); m.serumpun(l, c, d, w, h, Math.max(2, r >> 1), 2, a, b);
    return [f32(a, n).slice(), f32(b, n).slice()];
  }
  // Rembesan cahaya untuk glow. px = piksel RGBA dari bawah, style = nomor di Engine.GLOWS
  function glow(px, w, h, style) {
    const n = w * h * 4, [p, o] = space(n, n * 4);
    u8(p, n).set(px); m.pendar(p, w, h, style, o);
    return f32(o, n).slice();
  }
  // Peta kecil dibentangkan halus ke ukuran w x h, pojok bertemu pojok
  function stretch(s, sw, sh, w, h) {
    const [p, o] = space(sw * sh * 4, w * h * 4);
    f32(p, sw * sh).set(s); m.ukuran(p, sh, sw, 1, h, w, 1, o);
    return f32(o, w * h).slice();
  }
  // Pinggir tiap bagian disamakan dengan tetangga yang sewarna, di tempat. list = peta tiap bagian (paling banyak 8), who = nomor subjeknya atau -1, lihat rapi() di spots.js
  function tidy(list, lab, edges, at, uv, w, h, who, times) {
    const n = w * h, [p, l, e, d, t] = space(n * 32, n * 12, n * 4, at.length * 4, uv.length * 4), v = f32(p, n * 8).fill(0), mem = m.memory;
    list.forEach((s, k) => { for (let i = 0, j = k; i < n; i++, j += 8) v[j] = s[i]; });
    lab.forEach((c, i) => f32(l + i * n * 4, n).set(c)); f32(e, n).set(edges); new Uint32Array(mem.buffer, d, at.length).set(at); new Int32Array(mem.buffer, t, uv.length).set(uv);
    m.rapikan(p, l, e, w, h, d, at.length, t, uv.length / 2, who, times);
    const o = f32(p, n * 8); // memorinya bisa pindah waktu dihitung, jadi dibaca ulang
    list.forEach((s, k) => { for (const i of at) s[i] = o[i * 8 + k]; });
  }
  // Subjek disebar dari wajah ke badannya. maps = [L, a, b, asal, kunci, dekat, kulit], lihat badan() di spots.js
  function spread(maps, w, h) {
    const n = w * h, [p, o] = space(n * 28, n * 4);
    maps.forEach((s, i) => f32(p + i * n * 4, n).set(s)); m.rambat(p, w, h, o);
    return f32(o, n).slice();
  }
  // Berapa piksel yang bergaris (satu lapis) atau berbercak (tiga lapis). a dan b = deretan lapis yang sudah dilembutkan
  function count(kind, a, b, w, h) {
    const n = w * h, k = a.length, [p, q] = space(n * 4 * k, n * 4 * k);
    a.forEach((c, i) => f32(p + i * n * 4, n).set(c)); b.forEach((c, i) => f32(q + i * n * 4, n).set(c));
    return m[kind](p, q, w, h);
  }
  return { ready, m, f32, LIN, lab, box, snap, rank, nth, edge, speck, seams, sums, near, glow, stretch, tidy, spread, count };
})();
