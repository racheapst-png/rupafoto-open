// Isi jalur belakang untuk dalam.js: Depth Anything V2 Small dihitung mesin.js. Bobotnya dibuka lapis demi lapis lalu dibuang, supaya memori HP tidak penuh.
importScripts('gudang.js', 'mesin.js');
const { m, f32 } = Mesin, HEADS = 6, DIM = 384, TAP = [2, 5, 8, 11];
// Bobot 4 bit dibuka jadi angka biasa. LOG = 2^(-k/2048), dihitung sekali. Semua lapis dibuka di satu tempat yang sama (cukup untuk lapis terbesar),
// jadi hasilnya cuma berlaku sampai open() berikutnya
let LOG, buka = new Float32Array(0);
function open({ plan, bin, dari = 0 }, key) {
  const [shape, letak, skala] = plan[key], at = letak - dari, scale = skala == null ? null : skala - dari, n = shape.reduce((a, b) => a * b, 1);
  if (scale == null) return new Float32Array(bin, at, n);
  LOG ??= Float32Array.from({ length: 65536 }, (_, i) => 2 ** (-i / 2048));
  const q = new Uint8Array(bin, at, Math.ceil(n / 2)), row = n / shape[0], per = Math.ceil(row / 32), s = new Uint16Array(bin, scale, shape[0] * per);
  if (buka.length < n) buka = new Float32Array(Math.max(n, 1 << 20));
  const o = buka.subarray(0, n);
  for (let r = 0, i = 0; r < shape[0]; r++) for (let b = 0; b < per; b++) { const z = LOG[s[r * per + b]], e = Math.min(i + 32, (r + 1) * row); for (; i < e; i++) o[i] = ((q[i >> 1] >> (i & 1) * 4 & 15) - 8) * z; }
  return o;
}
// Sandi letak dilatih untuk kisi 37 x 37, dilenturkan ke kisi foto ini (bicubic)
function place(p, gw, gh) {
  const o = new Float32Array((gw * gh + 1) * DIM), G = 37, cube = t => { const a = -0.75, f = x => (x = Math.abs(x)) <= 1 ? ((a + 2) * x - (a + 3)) * x * x + 1 : x < 2 ? (((x - 5) * x + 8) * x - 4) * a : 0; return [f(t + 1), f(t), f(1 - t), f(2 - t)]; };
  o.set(p.subarray(0, DIM));
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
    const v = (y + 0.5) * G / gh - 0.5, u = (x + 0.5) * G / gw - 0.5, v0 = Math.floor(v), u0 = Math.floor(u), wy = cube(v - v0), wx = cube(u - u0), at = (y * gw + x + 1) * DIM;
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      const k = wy[j] * wx[i], s = (Math.min(G - 1, Math.max(0, v0 - 1 + j)) * G + Math.min(G - 1, Math.max(0, u0 - 1 + i)) + 1) * DIM;
      for (let c = 0; c < DIM; c++) o[at + c] += k * p[s + c];
    }
  }
  return o;
}

// Masuk: { px, W, H } piksel RGBA, sisinya kelipatan 14. Keluar: { got } selama modelnya diunduh (0 sampai 1), lalu { d } jauh-dekatnya
onmessage = async ({ data: { px, W, H } }) => {
  try {
    const [plan, bin] = await Promise.all([Gudang.daftar('dalam.json'), Gudang.ambil('dalam.bin', r => { const all = new Uint8Array(14151860); return Gudang.baca(r, all, got => { postMessage({ got: got / all.length }); }).then(() => all.buffer); }), Mesin.ready]), store = { plan, bin };
    // Memori mesin bisa membesar tiap make(), dan pandangan f32 yang lama jadi kosong: selalu make() dulu, baru f32()
    const make = (h, w, c) => ({ h, w, c, p: m.ambil(h * w * c * 4) }), free = (...l) => l.forEach(a => m.lepas(a.p, a.h * a.w * a.c * 4));
    const load = (key, wide = 0) => { const v = open(store, key), a = make(1, 1, Math.max(wide, v.length)); f32(a.p, a.c).fill(0).set(v); return a; };
    // Bobot satu lapis disusun untuk mesinnya. grow = lapis yang memperbesar s kali
    function layer(key, grow) {
      const [shape] = plan[key + '.weight'], w = load(key + '.weight'), k = grow ? 1 : shape[2] ?? 1, cin = grow ? shape[0] : shape[1], out = grow ? shape[1] * grow * grow : shape[0], wide = Math.ceil(out / 8) * 8, W = make(1, k * k * cin, wide), B = make(1, 1, wide), b = f32(B.p, wide).fill(0);
      (grow ? m.susun : m.susun_balik)(w.p, k * k, cin, out, W.p); free(w);
      if (plan[key + '.bias']) { const v = open(store, key + '.bias'); for (let i = 0; i < out; i++) b[i] = v[grow ? Math.floor(i / grow / grow) : i]; }
      return { k, out, W, B };
    }
    // Semua fungsi di bawah melepas masukannya, kecuali yang ditandai keep
    function conv(a, key, { step = 1, relu = 0, keep = false } = {}) {
      const { k, out, W, B } = layer(key), pad = k === 14 ? 0 : k >> 1, o = make(Math.ceil(a.h / step), Math.ceil(a.w / step), out);
      m.konv(a.p, a.h, a.w, a.c, k, step, 1, pad, W.p, B.p, out, relu, o.p);
      free(W, B); if (!keep) free(a);
      return o;
    }
    function grow(a, key, s) {
      const { out, W, B } = layer(key, s), t = make(a.h, a.w, out), o = make(a.h * s, a.w * s, out / s / s);
      m.konv(a.p, a.h, a.w, a.c, 1, 1, 1, 0, W.p, B.p, out, 0, t.p); m.sebar(t.p, a.h, a.w, s, o.c, o.p);
      free(W, B, a, t);
      return o;
    }
    function norm(a, key) { const [k, b] = ['.weight', '.bias'].map(x => load(key + x)), o = make(a.h, a.w, a.c); m.rata(a.p, a.h, a.c, k.p, b.p, o.p); free(k, b); return o; }
    const add = (a, b, relu = 0) => { const o = make(a.h, a.w, a.c); m.tambah(a.p, a.c, b.p, b.c, a.h * a.w, relu, o.p); return o; };
    const blend = (v, b, key) => { const g = load(key); m.campur(v.p, b.p, v.h, v.c, g.p); free(g, b); };
    const size = (a, h, w) => { const o = make(h, w, a.c); m.ukuran(a.p, a.h, a.w, a.c, h, w, 1, o.p); free(a); return o; };
    // relu(a), dua konvolusi, lalu ditambah a lagi
    function unit(a, key) { const r = make(a.h, a.w, a.c), v = f32(a.p, a.h * a.w * a.c), o = f32(r.p, v.length); for (let i = 0; i < v.length; i++) o[i] = Math.max(0, v[i]); const b = conv(conv(r, key + '.conv1', { relu: 1 }), key + '.conv2'), s = add(a, b); free(a, b); return s; }

    const gw = W / 14, gh = H / 14, n = gw * gh + 1, img = make(H, W, 3), x = f32(img.p, W * H * 3), MEAN = [0.485, 0.456, 0.406], STD = [0.229, 0.224, 0.225];
    for (let i = 0, j = 0; i < px.length; i += 4) for (let c = 0; c < 3; c++) x[j++] = (px[i + c] / 255 - MEAN[c]) / STD[c];
    const grid = conv(img, 'patch_embed.proj', { step: 14 }), v = make(n, 1, DIM), spot = place(open(store, 'pos_embed'), gw, gh), all = f32(v.p, n * DIM), tap = [];
    all.set(open(store, 'cls_token')); all.set(f32(grid.p, (n - 1) * DIM), DIM); free(grid);
    for (let i = 0; i < all.length; i++) all[i] += spot[i];
    for (let i = 0; i < 12; i++) {
      const b = `blocks.${i}.`, q = conv(norm(v, b + 'norm1'), b + 'attn.qkv'), at = make(n, 1, DIM);
      m.perhatian(q.p, n, HEADS, DIM, at.p); free(q);
      blend(v, conv(at, b + 'attn.proj'), b + 'ls1.gamma');
      const f = conv(norm(v, b + 'norm2'), b + 'mlp.fc1');
      m.gelu(f.p, n * f.c);
      blend(v, conv(f, b + 'mlp.fc2'), b + 'ls2.gamma');
      if (TAP.includes(i)) { const t = norm(v, 'norm'), o = make(gh, gw, DIM); f32(o.p, (n - 1) * DIM).set(f32(t.p + DIM * 4, (n - 1) * DIM)); free(t); tap.push(o); }
    }
    free(v);
    const L = tap.map((t, i) => { let a = conv(t, 'projects.' + i); if (i < 2) a = grow(a, 'resize_layers.' + i, i ? 2 : 4); if (i === 3) a = conv(a, 'resize_layers.3', { step: 2 }); return conv(a, `layer${i + 1}_rn`); });
    // Bobot yang tersisa cuma 0,3 MB di ujung berkasnya. Yang 14 MB dilepas sekarang juga, sebelum langkah yang gambarnya paling besar
    store.dari = Math.min(...Object.keys(plan).filter(k => /^(refinenet|output_conv)/.test(k)).flatMap(k => plan[k].slice(1)));
    store.bin = bin.slice(store.dari); bin.transfer?.(0);
    let p = conv(size(unit(L[3], 'refinenet4.resConfUnit2'), L[2].h, L[2].w), 'refinenet4.out_conv');
    for (const i of [2, 1, 0]) {
      const r = `refinenet${i + 1}.`, [h, w] = i ? [L[i - 1].h, L[i - 1].w] : [L[0].h * 2, L[0].w * 2], u = unit(L[i], r + 'resConfUnit1'), s = add(p, u);
      free(p, u); p = conv(size(unit(s, r + 'resConfUnit2'), h, w), r + 'out_conv');
    }
    // Ujungnya sebesar gambar masuk (kali 32), jadi dihitung per pita 28 baris: kalau sekaligus, di sinilah memorinya paling penuh. Angkanya sama persis
    const a = size(conv(p, 'output_conv1'), H, W), A = layer('output_conv2.0'), Z = layer('output_conv2.2'), out = make(H, W, 1), pita = make(30, W, A.out);
    for (let y = 0; y < H; y += 28) {
      const y0 = Math.max(0, y - 1), y1 = Math.min(H, y + 29), n = Math.min(28, H - y);
      m.konv(a.p + y0 * W * a.c * 4, y1 - y0, W, a.c, A.k, 1, 1, 1, A.W.p, A.B.p, A.out, 1, pita.p);
      m.konv(pita.p + (y - y0) * W * A.out * 4, n, W, A.out, 1, 1, 1, 0, Z.W.p, Z.B.p, 1, 1, out.p + y * W * 4);
    }
    const d = f32(out.p, W * H).slice();
    postMessage({ d }, [d.buffer]);
  } catch (e) { postMessage({ fail: String(e?.message || e || 'gagal dimuat') }); }
};
