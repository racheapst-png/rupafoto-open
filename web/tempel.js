// Tempel biasa: orangnya dipotong dari fotonya lalu ditaruh di latar lain. Bingkainya seukuran foto orangnya dan orangnya tetap di tempatnya,
// jadi latarnya saja yang diganti. Supaya tidak kelihatan tempelan: pinggirnya dirapikan, warna dan terangnya disesuaikan dengan latar barunya,
// ketajaman latarnya disamakan, cahaya latar merembes sedikit ke pinggir badan, dan kaki yang kelihatan diberi bayangan.
const Tempel = (() => {
  const data = c => c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height);
  const lum = (d, i) => d[i] * 0.2126 + d[i + 1] * 0.7152 + d[i + 2] * 0.0722;
  const dari = (img, w, h) => { const c = Gpu.canvas(w, h); c.getContext('2d').putImageData(img, 0, 0); return c; };
  const MAKS = 3000;

  // Peta orang dari model potret (MODNet, lihat potret.mjs): sisi pendeknya 512, kelipatan 32
  async function peta(src) {
    const k = Math.min(512 / Math.min(src.width, src.height), 896 / Math.max(src.width, src.height)), w = Math.max(32, Math.round(src.width * k / 32) * 32), h = Math.max(32, Math.round(src.height * k / 32) * 32);
    const x = Gpu.canvas(w, h).getContext('2d', { willReadFrequently: true });
    x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, w, h);
    const got = await Saraf.run('potret', x.getImageData(0, 0, w, h).data, w, h).catch(e => { console.error(e); throw new Error('Pemotong orang gagal dimuat, cek koneksi lalu coba lagi'); });
    return { m: got.list[0][0], w, h };
  }

  // Foto yang sudah dipotong (PNG tembus pandang): potongannya dipakai langsung, tidak dicari lagi
  function tembus(src) {
    const s = Engine.fit(src, 896), d = data(s).data, n = s.width * s.height;
    let kosong = 0;
    for (let i = 0; i < n; i++) if (d[i * 4 + 3] < 8) kosong++;
    return kosong < n * 0.04 ? null : { m: Float32Array.from({ length: n }, (_, i) => d[i * 4 + 3] / 255), w: s.width, h: s.height };
  }

  // Model potret bisa tidak menemukan apa-apa di foto yang jauh dari potret biasa (misalnya di dalam air). Dicoba sekali lagi pakai pemotong badan penuh
  async function cadangan(src, w, h) {
    const o = await Orang.read(src, 896);
    if (!o) return null;
    const kecil = new ImageData(o.w, o.h), [bx, by, bw, bh] = o.box, x = Gpu.canvas(w, h).getContext('2d', { willReadFrequently: true });
    for (let i = 0; i < o.m.length; i++) { kecil.data[i * 4] = o.m[i] * 255 + 0.5; kecil.data[i * 4 + 3] = 255; }
    x.fillRect(0, 0, w, h); x.drawImage(dari(kecil, o.w, o.h), bx / src.width * w, by / src.height * h, bw / src.width * w, bh / src.height * h);
    const d = x.getImageData(0, 0, w, h).data;
    return Float32Array.from({ length: w * h }, (_, i) => d[i * 4] / 255);
  }

  // Orangnya dipotong dari fotonya. Hasil: orang = kanvas berlatar tembus pandang sebesar kotak orangnya, rim = jalur pinggirnya,
  // at = kotaknya di foto (pecahan), edge = sisi yang terpotong di foto aslinya, lama = ukuran latar lamanya
  async function potong(src, siap) { // siap = petanya sudah ada
    const jadi = siap ?? tembus(src), peta0 = jadi ?? await peta(src), { w, h } = peta0, FW = src.width, FH = src.height, sedikit = v => v.reduce((n, x) => n + (x > 0.5), 0) < w * h * 0.008;
    const m = !jadi && sedikit(peta0.m) ? await cadangan(src, w, h) ?? peta0.m : peta0.m;
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let i = 0; i < w * h; i++) if (m[i] > 0.5) { const x = i % w, y = i / w | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    if (sedikit(m)) throw new Error('Orangnya tidak ketemu di foto ini. Coba foto yang orangnya kelihatan jelas');
    const pad = Math.round(Math.max(w, h) * 0.02); x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(w, x1 + 1 + pad); y1 = Math.min(h, y1 + 1 + pad);
    const bx = Math.round(x0 / w * FW), by = Math.round(y0 / h * FH), bw = Math.round(x1 / w * FW) - bx, bh = Math.round(y1 / h * FH) - by;
    const k = Math.min(1, MAKS / Math.max(bw, bh)), W = Math.max(2, Math.round(bw * k)), H = Math.max(2, Math.round(bh * k)), n = W * H;
    const c = Gpu.canvas(W, H), cx = c.getContext('2d', { willReadFrequently: true });
    cx.imageSmoothingQuality = 'high'; Gpu.cut(cx, src, bx, by, bw, bh, 0, 0, W, H);
    const img = cx.getImageData(0, 0, W, H), d = img.data;
    const kecil = new ImageData(w, h);
    for (let i = 0; i < w * h; i++) kecil.data[i * 4 + 3] = m[i] * 255 + 0.5;
    const mask = dari(kecil, w, h), ax = Gpu.canvas(W, H).getContext('2d', { willReadFrequently: true });
    ax.imageSmoothingQuality = 'high'; ax.drawImage(mask, x0, y0, x1 - x0, y1 - y0, 0, 0, W, H);
    const a0 = ax.getImageData(0, 0, W, H).data, A = new Float32Array(n);
    for (let i = 0; i < n; i++) A[i] = smooth(0.06, 0.94, a0[i * 4 + 3] / 255);
    // Warna latar lama yang ikut di pinggir (rambut, bahu) diganti warna bagian dalam badannya yang terdekat
    const sw = Math.max(2, W >> 2), sh = Math.max(2, H >> 2), ks = data(Gpu.resized(dari(img, W, H), sw, sh)).data;
    const alfa = new ImageData(W, H);
    for (let i = 0; i < n; i++) alfa.data[i * 4 + 3] = A[i] * 255;
    const am = data(Gpu.resized(dari(alfa, W, H), sw, sh)).data, R = Math.max(2, Math.round(Math.max(sw, sh) / 90)), a = new Float32Array(sw * sh), box = v => Spots.box(Spots.box(v, sw, sh, R), sw, sh, R);
    for (let i = 0; i < sw * sh; i++) a[i] = am[i * 4 + 3] / 255;
    const inti = a.map(v => v > 0.96 ? 1 : 0), berat = box(inti), F = [0, 1, 2].map(c => box(inti.map((v, i) => v * ks[i * 4 + c]))), lebar = box(box(a));
    const at = (v, x, y) => { const i = Math.max(0, Math.min(sw - 1.001, x)), j = Math.max(0, Math.min(sh - 1.001, y)), u = i | 0, t = j | 0, f = i - u, g = j - t, o = t * sw + u; return (v[o] * (1 - f) + v[o + 1] * f) * (1 - g) + (v[o + sw] * (1 - f) + v[o + sw + 1] * f) * g; };
    const rim = new ImageData(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, alpha = A[i];
      d[i * 4 + 3] = alpha * 255 + 0.5;
      if (!alpha) continue;
      const u = (x + 0.5) / 4 - 0.5, v = (y + 0.5) / 4 - 0.5;
      if (alpha < 0.98) {
        const t = at(berat, u, v);
        if (t > 0.02) { const ganti = (1 - alpha) * clamp(t * 6); for (let c = 0; c < 3; c++) d[i * 4 + c] += (at(F[c], u, v) / t - d[i * 4 + c]) * ganti; }
      }
      rim.data[i * 4 + 3] = alpha * clamp((1 - at(lebar, u, v)) * 2.2) * 255;
    }
    // Ukuran latar lama, untuk disesuaikan dengan yang baru. Kalau hampir tidak ada latar (orangnya memenuhi foto), tidak disesuaikan
    const asli = Engine.fit(src, 256), s = data(asli), lama = jadi ? null : ukur(s.data, s.width, s.height, (x, y) => m[((y / s.height * h) | 0) * w + ((x / s.width * w) | 0)] < 0.15);
    // Tinggi badan di dalam kotaknya, dan telapaknya (tengah dan lebar), untuk bayangan
    const baris = new Float32Array(h);
    for (let i = 0; i < w * h; i++) if (m[i] > 0.5) baris[i / w | 0]++;
    let t = 0, e = h - 1;
    while (baris[t] < 1) t++;
    while (baris[e] < 1) e--;
    let k0 = w, k1 = 0;
    for (let y = Math.max(0, e - Math.round((e - t) * 0.04)); y <= e; y++) for (let x = 0; x < w; x++) if (m[y * w + x] > 0.5) { k0 = Math.min(k0, x); k1 = Math.max(k1, x); }
    // Bawahnya terpotong lurus dan lebar (kena pinggir foto, atau tertutup meja) = badannya masih lanjut, jadi ditempel ke bawah bingkai
    const edge = { top: by < 3 && t <= Math.max(2, h * 0.01), left: bx < 3, right: bx + bw > FW - 3, foot: by + bh > FH - 3 && e >= h - 3 || baris[Math.max(0, e - 2)] > Math.max(...baris) * 0.45 };
    return { peta: { m, w, h }, orang: dari(img, W, H), rim: dari(rim, W, H), lama, edge, at: [bx / FW, by / FH, bw / FW, bh / FH], foto: [FW, FH], t: clamp((t - y0) / (y1 - y0)), b: clamp((e + 1 - y0) / (y1 - y0)), kaki: [clamp(((k0 + k1 + 1) / 2 - x0) / (x1 - x0)), Math.max(0.05, (k1 - k0 + 1) / (x1 - x0) * 0.75)] };
  }

  // Terang tengah, warna rata-rata, dan ketajaman bagian yang dipilih
  function ukur(d, w, h, pilih = () => true) {
    const L = [], sum = [0, 0, 0];
    let tajam = 0, beda = 0;
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      if (!pilih(x, y)) continue;
      const i = (y * w + x) * 4, v = lum(d, i);
      L.push(v); for (let c = 0; c < 3; c++) sum[c] += d[i + c];
      tajam += Math.abs(4 * v - lum(d, i - 4) - lum(d, i + 4) - lum(d, i - w * 4) - lum(d, i + w * 4));
    }
    if (L.length < w * h * 0.06) return null;
    L.sort((x, y) => x - y);
    for (const v of L) beda += Math.abs(v - L[L.length >> 1]);
    const rata = (sum[0] + sum[1] + sum[2]) / 3 || 1;
    return { mid: L[L.length >> 1], lean: sum.map(v => v / rata), tajam: tajam / (beda + L.length * 8) };
  }

  // Latar baru disiapkan sekali: ukurannya, versi buramnya, dan orangnya yang warnanya sudah disesuaikan
  function latar(cut, src) {
    const bg = Engine.fit(src, MAKS), s = Engine.fit(bg, 256), baru = ukur(data(s).data, s.width, s.height), lama = cut.lama;
    const buram = Math.min(bg.width, bg.height), lunak = k => { const w = Math.max(8, Math.round(bg.width / k)), h = Math.max(8, Math.round(bg.height / k)); return Gpu.resized(Gpu.resized(bg, Math.max(8, w >> 1), Math.max(8, h >> 1)), w, h); };
    // Kalau latar lamanya buram (foto potret), latar barunya ikut diburamkan secukupnya. Yang sudah buram tidak ditambah
    const kali = lama && baru ? clamp(baru.tajam / Math.max(0.02, lama.tajam), 1, 6) : 1, tajam = kali > 1.25 ? lunak(clamp(buram / 1400 * (kali * 1.1), 1, 7)) : bg;
    const pijar = lunak(24);
    const orang = Gpu.resized(cut.orang, cut.orang.width, cut.orang.height);
    if (lama && baru) {
      const x = orang.getContext('2d'), img = x.getImageData(0, 0, orang.width, orang.height), d = img.data;
      const terang = clamp((baru.mid / Math.max(20, lama.mid)) ** 0.28, 0.84, 1.14);
      const lut = [0, 1, 2].map(c => { const g = terang * clamp((baru.lean[c] / Math.max(0.3, lama.lean[c])) ** 0.3, 0.92, 1.08); return Uint8ClampedArray.from({ length: 256 }, (_, v) => g > 1 ? 255 * (1 - (1 - v / 255) ** g) : v * g); });
      for (let i = 0; i < d.length; i += 4) for (let c = 0; c < 3; c++) d[i + c] = lut[c][d[i + c]];
      x.putImageData(img, 0, 0);
    }
    return { bg: tajam, pijar, orang };
  }

  // Seberapa jauh boleh digeser: pinggir yang terpotong di foto aslinya tidak boleh sampai kelihatan
  function letak(cut, k, W, H) {
    const { at, edge } = cut, z = 2 ** ((k.os - 50) / 30), bw = at[2] * W * z, bh = at[3] * H * z;
    let x = (at[0] + at[2] / 2) * W - bw / 2 + k.ox * H, y = (at[1] + at[3]) * H - bh + k.oy * H;
    if (edge.top) y = Math.min(y, -cut.t * bh); // kepalanya sudah terpotong di foto aslinya: potongannya jangan sampai kelihatan
    if (edge.foot) y = Math.max(y, H - cut.b * bh); // yang ditempel ke bawah badannya, bukan kotak fotonya: PNG bisa punya tepi kosong
    if (edge.left && !edge.right) x = Math.min(x, 0);
    if (edge.right && !edge.left) x = Math.max(x, W - bw);
    return [x, y, bw, bh];
  }

  // k: ox, oy, os (orang), bx, by, bs (latar). side = sisi terpanjang dalam piksel
  function gambar(c, cut, L, k, side) {
    const [fw, fh] = cut.foto, s = side / Math.max(fw, fh), W = Math.round(fw * s), H = Math.round(fh * s);
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    const x = c.getContext('2d');
    x.imageSmoothingQuality = 'high';
    const zb = Math.max(W / L.bg.width, H / L.bg.height) * 2 ** ((k.bs - 50) / 30 > 0 ? (k.bs - 50) / 30 : 0), lw = L.bg.width * zb, lh = L.bg.height * zb;
    const lx = clamp((W - lw) / 2 + k.bx * H, W - lw, 0), ly = clamp((H - lh) / 2 + k.by * H, H - lh, 0);
    x.drawImage(L.bg, lx, ly, lw, lh);
    const [ox, oy, ow, oh] = letak(cut, k, W, H);
    if (!cut.edge.foot) { // bayangan di bawah kakinya
      const cx = ox + cut.kaki[0] * ow, cy = oy + cut.b * oh, r = Math.max(8, cut.kaki[1] * ow);
      x.save(); x.translate(cx, cy); x.scale(1, 0.18);
      const g = x.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, '#000a'); g.addColorStop(0.5, '#0006'); g.addColorStop(1, '#0000');
      x.fillStyle = g; x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill(); x.restore();
    }
    x.drawImage(L.orang, ox, oy, ow, oh);
    // Cahaya latar merembes ke pinggir badannya
    const t = L.rembes ??= Gpu.canvas(1, 1);
    if (t.width !== W || t.height !== H) { t.width = W; t.height = H; }
    const y = t.getContext('2d');
    y.globalCompositeOperation = 'copy'; y.drawImage(cut.rim, ox, oy, ow, oh);
    y.globalCompositeOperation = 'source-in'; y.drawImage(L.pijar, lx, ly, lw, lh);
    x.globalAlpha = 0.28; x.drawImage(t, 0, 0); x.globalAlpha = 1;
    // Hasilnya dalam satuan yang sama dengan Gabung (tinggi bingkai = 1). ox, oy, bx, by = geseran yang benar-benar terpakai sesudah dibatasi
    const a = v => v / H, [at0, at1, at2, at3] = cut.at, z = 2 ** ((k.os - 50) / 30);
    return { asp: W / H, box: { orang: [a(ox), a(oy + cut.t * oh), a(ow), a((cut.b - cut.t) * oh)], latar: [a(lx), a(ly), a(lw), a(lh)] }, orang: [a(ox), a(oy), a(ow), a(oh)],
      geser: { ox: a(ox - ((at0 + at2 / 2) * W - at2 * W * z / 2)), oy: a(oy - ((at1 + at3) * H - at3 * H * z)), bx: a(lx - (W - lw) / 2), by: a(ly - (H - lh) / 2) } };
  }
  // Titik ini (satuan tinggi bingkai) kena badannya atau latarnya
  function kena(cut, last, x, y) {
    const [ox, oy, ow, oh] = last.orang, { m, w, h } = cut.peta, [a0, a1, a2, a3] = cut.at;
    const u = (x - ox) / ow, v = (y - oy) / oh;
    return u >= 0 && v >= 0 && u < 1 && v < 1 && m[(Math.min(h - 1, (a1 + v * a3) * h) | 0) * w + (Math.min(w - 1, (a0 + u * a2) * w) | 0)] > 0.3 ? 'orang' : 'latar';
  }
  // Sisi terpanjang hasil simpannya: seukuran potongan orangnya, tidak dibesar-besarkan
  const ukuran = (cut, L) => Math.round(Math.max(Math.min(1600, Math.max(L.bg.width, L.bg.height)), Math.min(3600, Math.max(...cut.foto) * Math.min(1, cut.orang.width / (cut.at[2] * cut.foto[0])))));
  return { potong, latar, gambar, kena, ukuran, peta };
})();
