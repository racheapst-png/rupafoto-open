// Hapus latar: yang dipilih tetap ada, sisanya jadi tembus pandang (PNG) atau warna polos. Penutupnya ditaruh di atas foto yang sudah jadi, jadi warna fotonya tidak ikut berubah.
// Otomatisnya: ada orang = model potret (rambutnya ikut kebawa), selain itu pemotong benda. Pilihan sendiri (ketuk, kuas) disimpan sebagai selisihnya, seukuran area.
// Hitungan pikselnya di mesin kecil latar.wasm (rust/latar), diunduh waktu pertama dipakai.
const Latar = (() => {
  const SISI = 1440; // sisi terpanjang petanya
  let modul;
  const siap = () => modul ??= Gudang.angka('latar.wasm').then(b => WebAssembly.compile(b)).catch(e => { modul = null; throw e; });
  // Mesin yang baru tiap kali dipakai, supaya memorinya tidak mengendap
  async function mesin() {
    const { memory, ambil, ...m } = (await WebAssembly.instantiate(await siap())).exports;
    m.kosong = n => ambil(n);
    m.isi = (p, v) => { new Uint8Array(memory.buffer).set(new Uint8Array(v.buffer, v.byteOffset, v.byteLength), p); return p; };
    m.taruh = v => m.isi(ambil(v.byteLength), v);
    m.baca = (p, n) => new Uint8Array(memory.buffer, p, n);
    m.angka = (p, n) => new Float32Array(memory.buffer, p, n);
    m.gambar = (p, w, h) => { const c = Gpu.canvas(w, h); c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(memory.buffer, p, w * h * 4).slice(), w, h), 0, 0); return c; };
    m.lebar = (v, n, t, [x, y, a, b], w, h) => { const p = ambil(w * h * 4); m.bentang(m.taruh(v), n, t, x, y, a, b, p, w, h); return p; };
    return m;
  }
  const piksel = (src, w, h) => { const c = Gpu.canvas(w, h), x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data; Gpu.drop(c); return d; };
  const luas = m => { let n = 0; for (const v of m) if (v > 0.5) n++; return n / m.length; }, naik = v => { v = Math.min(1, Math.max(0, (v - 0.8) / 0.18)); return v * v * (3 - 2 * v); };

  // Peta otomatis seluruh foto, 0..1. cut = hasil Orang.read, orang = ada wajahnya. kecil = petanya seukuran area (aw x ah). ada = false: tidak ada yang jelas
  async function cari(src, cut, orang, aw, ah) {
    const { width: W, height: H } = src, k = SISI / Math.max(W, H), w = Math.round(W * k), h = Math.round(H * k), n = w * h, [p, z] = await Promise.all([orang ? Tempel.peta(src) : null, mesin()]);
    const benda = cut ? z.lebar(cut.m, cut.w, cut.h, cut.box.map(v => v * k), w, h) : z.taruh(new Float32Array(n));
    let peta = benda;
    if (p) {
      const o = z.lebar(p.m, p.w, p.h, [0, 0, w, h], w, h), a = z.angka(o, n), b = z.angka(benda, n);
      if (luas(a) > luas(b) * 0.5) { peta = o; for (let i = 0; i < n; i++) if (b[i] > 0.8) a[i] = Math.max(a[i], naik(b[i])); } // yang terlewat dan pasti orang (ujung gaun, topi) ditambah dari pemotong benda
    }
    const ada = luas(z.angka(peta, n)) > 0.002;
    z.rapat(z.taruh(piksel(src, w, h)), peta, w, h, Math.round(SISI / 220), 0.14, 0.88);
    const m = z.angka(peta, n).slice();
    return { w, h, m, ada, kecil: kecil(m, w, h, aw, ah, z) };
  }
  const kecil = (m, w, h, aw, ah, z) => Uint8Array.from(z.angka(z.lebar(m, w, h, [0, 0, aw, ah], aw, ah), aw * ah), v => v * 255 + 0.5);
  // Otomatis ditambah pilihan sendiri (paint, -127..127, seukuran area aw x ah). Kembali { c, tambah, kurang }: penutupnya, dan koreksi warna di pinggirnya. null = belum ada yang dipilih
  async function susun(src, d, { paint, balik }, aw, ah) {
    if (!d.ada && !paint?.some(v => v > 0)) return null;
    const { w, h, m } = d, n = w * h, z = await mesin(), foto = z.taruh(piksel(src, w, h)), peta = z.taruh(m);
    d.kecil ??= kecil(m, w, h, aw, ah, z);
    for (const s of [1, -1]) if (paint?.some(v => v * s > 0)) {
      const p = z.lebar(Float32Array.from(paint, v => Math.max(0, v * s) / 127), aw, ah, [0, 0, w, h], w, h);
      z.rapat(foto, p, w, h, Math.round(SISI / 220), 0.25, 0.75);
      z.campur(peta, p, n, s > 0);
    }
    const [c, tambah, kurang] = [0, 0, 0].map(() => z.kosong(n * 4));
    z.susun(foto, peta, w, h, balik ? 1 : 0, c, tambah, kurang);
    return { c: z.gambar(c, w, h), tambah: z.gambar(tambah, w, h), kurang: z.gambar(kurang, w, h) };
  }
  const lepas = t => t && Gpu.drop(t.c, t.tambah, t.kurang);
  function lembar(w, h, pekat) {
    const c = Gpu.canvas(w, h), d = new ImageData(w, h);
    for (let i = 0; i < w * h; i++) d.data[i * 4 + 3] = pekat(i);
    c.getContext('2d').putImageData(d, 0, 0);
    return c;
  }
  // Penutup sementara selagi dikuas. m = 0..1, yang disisakan
  const tutup = (m, w, h) => lembar(w, h, i => (1 - m[i]) * 255 + 0.5);
  // Sisa warna latar lama di pinggirnya dibuang, di fotonya langsung
  function bersih(c, { tambah, kurang }) {
    const x = c.getContext('2d');
    x.save(); x.imageSmoothingQuality = 'high';
    for (const [g, cara] of [[tambah, 'lighter'], [kurang, 'difference']]) { x.globalCompositeOperation = cara; x.drawImage(g, 0, 0, c.width, c.height); }
    x.restore();
    return c;
  }
  // Hasil simpan yang lebih besar dari petanya: garis potongnya dihitung lagi di ukuran penuh, sepotong demi sepotong supaya memorinya tetap kecil. Kembali penutup untuk pasang()
  const T = 384;
  async function tajam(src, t) {
    const { width: w, height: h } = src, s = Math.max(w, h) / SISI;
    if (s < 1.15) return bersih(src, t), t.c;
    const z = await mesin(), R = Math.ceil(16 * s / 3) * 3, n = w * (T + 2 * R), px = z.kosong(n * 4), k = z.kosong(n * 4), o = z.kosong(n), habis = z.kosong(0), a = new Uint8Array(w * h), x = src.getContext('2d'), g = Gpu.canvas(w, T + 2 * R), u = g.getContext('2d', { willReadFrequently: true });
    u.imageSmoothingQuality = 'high';
    for (let y = 0; y < h; y += T) {
      const y0 = Math.max(0, y - R), l = Math.min(h, y + T + R) - y0, d = x.getImageData(0, y0, w, l), q = w * (y - y0), p = Math.min(T, h - y);
      u.clearRect(0, 0, w, g.height); u.drawImage(t.c, 0, -y0, w, h);
      z.isi(px, d.data); z.isi(k, u.getImageData(0, 0, w, l).data);
      z.tajam(px, k, o, w, l, s);
      d.data.set(z.baca(px, w * l * 4)); x.putImageData(d, 0, y0, 0, y - y0, w, p);
      a.set(z.baca(o + q, w * p), w * y);
      z.mundur(habis);
    }
    Gpu.drop(g);
    return { a, w, h };
  }
  // Latar barunya digambar di kanvas x seluas w x h. Tanpa warna = kotak-kotak tanda tembus pandang
  function isi(x, c, warna, w, h) {
    x.clearRect(0, 0, w, h); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, w, h);
    x.globalCompositeOperation = 'source-in'; x.fillStyle = warna ?? '#fff'; x.fillRect(0, 0, w, h);
    if (!warna) { x.globalCompositeOperation = 'source-atop'; x.fillStyle = '#c9c9c9'; const s = Math.max(w, h) / 60; for (let j = 0; j * s < h; j++) for (let i = j % 2; i * s < w; i += 2) x.fillRect(i * s, j * s, s, s); }
    x.globalCompositeOperation = 'source-over';
  }
  // Hasil simpan: bagian yang dibuang dilubangi, atau ditimpa warna polosnya. x = kanvas bingkainya, foto utuhnya mulai dari (a, b) seluas w x h
  function pasang(x, c, warna, a, b, w, h) {
    x.imageSmoothingQuality = 'high'; x.globalCompositeOperation = 'destination-out';
    if (c.a) for (let y = 0; y < h; y += T) { const g = lembar(w, Math.min(T, h - y), i => c.a[y * w + i]); x.drawImage(g, a, b + y); Gpu.drop(g); } else x.drawImage(c, a, b, w, h);
    if (warna) { x.globalCompositeOperation = 'destination-over'; x.fillStyle = warna; x.fillRect(0, 0, x.canvas.width, x.canvas.height); }
    x.globalCompositeOperation = 'source-over';
  }
  return { cari, susun, lepas, tutup, bersih, tajam, isi, pasang };
})();
