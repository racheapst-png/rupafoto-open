// Benda RupaMind di webnya: "tambahin kopi" dikerjakan di perangkat ini, dari foto benda asli. Dipakai pintar.js lewat A.benda, diunduh waktu pertama diminta, dan fotonya satu-satu waktu bendanya dipakai.
// Otaknya di panggung.js, sama persis dengan halaman coba. A = yang dikirim app.js ke RupaMind, Perintah = pembaca ketikannya
globalThis.BendaRupa = async (A, Perintah) => {
  const Pose = { paham: () => null }; // menggerakkan orangnya punya halaman sendiri di web: Ubah Pose
  const kanvas = (w = 1, h = 1) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }, k = kanvas(), x = k.getContext('2d', { willReadFrequently: true }), SISI = 1400, tampung = () => {}, bisaUrung = () => {};
  // Safari tidak punya ctx.filter, jadi bayangan dan pinggirnya keras. Buramnya ditiru: digambar dulu ke kanvas kecil, lalu dibesarkan lagi
  if (!('filter' in CanvasRenderingContext2D.prototype)) {
    const P = CanvasRenderingContext2D.prototype, asli = P.drawImage;
    P.drawImage = function (...a) {
      const r = +(/^blur\(([\d.]+)/.exec(this.filter ?? '')?.[1] ?? 0); if (!(r > .4)) return asli.apply(this, a);
      const { width: w, height: h } = this.canvas, s = Math.max(1.5, r * 1.8), t = kanvas(Math.ceil(w / s), Math.ceil(h / s)), y = t.getContext('2d'), m = this.getTransform(); y.imageSmoothingQuality = 'high'; y.setTransform(m.a / s, m.b / s, m.c / s, m.d / s, m.e / s, m.f / s); asli.apply(y, a);
      this.save(); this.setTransform(1, 0, 0, 1, 0, 0); this.imageSmoothingEnabled = true; this.imageSmoothingQuality = 'high'; asli.call(this, t, 0, 0, t.width * s, t.height * s); this.restore();
    };
  }
  const muat = u => new Promise((ok, no) => { const g = new Image(); g.onload = () => ok(g); g.onerror = () => no(new Error('Foto bendanya gagal dimuat, cek koneksi lalu coba lagi')); g.src = u; });
  const alamat = {}, sumber = async n => alamat[n] ??= A.berkas(`benda1/${n}.webp`, 'Foto bendanya').then(b => URL.createObjectURL(new Blob([b], { type: 'image/webp' }))).catch(e => { delete alamat[n]; throw e; });
  const tanya = (nama, g) => A.saraf(nama, g.data, g.width, g.height); let kini;
  const ukurJarak = () => A.jarak(kini).catch(e => (console.warn(e), null));
/*PANGGUNG*/
  const [mesin, lengan, otak] = await Promise.all(['boneka1.wasm', 'lengan1.wasm', 'nada1.bin'].map(n => A.berkas(n, 'Benda RupaMind')));
  await Boneka.siapkan(mesin); Lengan.siapkan(new Uint8Array(lengan)); Nada.siapkan(new Uint8Array(otak));
  // Dikerjakan di sini cuma kalau seluruh kalimatnya dipahami: bendanya ada di katalog, sisanya letak, arah, pose, warna, atau ukuran. "Naga main raket" punya naga dan raket, tapi "main"-nya tidak, jadi bukan di sini
  const BIASA = new RegExp(`^(?:${`tambah|tambahin|tambahkan|tmbahin|tmbah|tmbhin|kasih|kasi|kasihin|add|put|taruh|taro|naro|munculin|pasang|pasangin|pakein|pakaikan|pakekan|pakai|pake|wear|wearing|bikin|buat|buatin|ada|adain|dong|donk|ya|deh|aja|coba|tolong|please|pls|kak|bang|min|yang|yg|satu|a|an|the|seekor|sebuah|segelas|secangkir|sebuah|seikat|setangkai|dan|sama|and|with|di|ke|dari|in|on|at|to|of|my|your|gw|gue|gua|aku|ku|saya|me|i|dia|orang|orangnya|person|man|woman|cowok|cewek|foto|fotonya|ini|itu|situ|sini|biar|supaya|megang|pegang|pegangin|memegang|dipegang|holding|hold|tangan|tangannya|tanganku|hand|hands|kepala|kepalanya|kepalaku|head|bahu|bahunya|pundak|pundaknya|shoulder|meja|mejanya|table|lantai|lantainya|tanah|floor|ground|rumput|rumputnya|jalan|jalannya|road|street|langit|langitnya|sky|air|airnya|laut|lautnya|water|sea|atas|atasnya|bawah|bawahnya|samping|sampingnya|sebelah|sebelahnya|belakang|belakangnya|depan|depannya|kiri|kanan|kri|knan|left|right|behind|front|next|beside|above|under|near|dekat|deket|jauh|tengah|pojok|besar|gede|kecil|big|small|large|lagi|lg|sedang|jadi|warna|warnanya|muda|tua|nya`.split('|').join('|')})$`);
  function punya(teks) {
    let t = ` ${rapi(teks)} `, ada = 0; for (let c; (c = cocok(t)).k && ada < 4; ada++) t = t.replace(` ${c.t}`, ' ').replace(/ (?:nya|s) /, ' ');
    if (!ada) return false; if (ada > 1 && /\b(?:me?|di)?(?:pegang|megang|pake|pakai|naik\w*|bawa)\b/.test(t) && !/\b(?:gw|gue|gua|aku|saya|dia|orang\w*|me|my)\b/.test(t)) return false; // "kucing pegang kopi": bukan orangnya yang memegang
    return lengkap(t);
  }
  const lengkap = t => t.split(' ').filter(w => w && !BIASA.test(w) && !Boneka.warna(w) && !Arah.baca(`hadap ${w}`) && Boneka.pose(w, SEMUAPOSE) == null).length === 0;
  const SEMUAPOSE = ['lari', 'makan', 'tidur', 'duduk', 'samping', 'terbang', 'belakang', 'depan', 'galak'];

  /* ---------- hasilnya di ukuran penuh ---------- */
  // Kanvas kerjanya lebih kecil dari fotonya. Yang dibesarkan cuma bendanya dan yang ikut berubah, sisanya piksel aslinya: di badan bendanya diganti, di bayangannya cuma digelapkan sebesar bedanya
  async function panggang(p) {
    const W = k.width, H = k.height, dasar = (latar.asal ?? latar).c /* sebelum lengannya ditekuk */, a = dasar.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data, b = x.getImageData(0, 0, W, H).data, t = kanvas(W, H), y = t.getContext('2d', { willReadFrequently: true });
    // Badan bendanya, dikurangi yang ketutup orangnya
    for (const o of benda) for (const c of [o.dalam, o.ganti, o.c, o.jari]) if (c) y.drawImage(c, 0, 0);
    const m = y.getImageData(0, 0, W, H), d = m.data; let l = W, r = -1, u = H, z = -1;
    for (let i = 0, n = W * H; i < n; i++) {
      const j = i * 4, beda = Math.max(Math.abs(a[j] - b[j]), Math.abs(a[j + 1] - b[j + 1]), Math.abs(a[j + 2] - b[j + 2])); d[j] = d[j + 1] = d[j + 2] = 255;
      if (beda > 1) { const X = i % W, Y = i / W | 0; if (X < l) l = X; if (X > r) r = X; if (Y < u) u = Y; if (Y > z) z = Y; }
    }
    if (r < 0) return null;
    l = Math.max(0, l - 4); u = Math.max(0, u - 4); r = Math.min(W, r + 5); z = Math.min(H, z + 5);
    const bmp = await createImageBitmap(p.blob), out = kanvas(bmp.width, bmp.height), q = out.getContext('2d', { willReadFrequently: true }), S = bmp.width / W; q.drawImage(bmp, 0, 0); bmp.close();
    // Tempat yang isinya balik persis ke aslinya di tengah badannya (orang di depannya) dibiarkan
    const buka = new Float32Array(W * H); for (let i = 0; i < buka.length; i++) { const j = i * 4; buka[i] = Math.min(1, Math.max(Math.abs(a[j] - b[j]), Math.abs(a[j + 1] - b[j + 1]), Math.abs(a[j + 2] - b[j + 2])) / 6); }
    const pudar = lebar(buka, W, H, 2), lengan = new Float32Array(W * H); if (latar.c !== dasar) { const e = latar.x.getImageData(0, 0, W, H).data; for (let i = 0; i < lengan.length; i++) { const j = i * 4; lengan[i] = Math.min(1, Math.max(Math.abs(a[j] - e[j]), Math.abs(a[j + 1] - e[j + 1]), Math.abs(a[j + 2] - e[j + 2])) / 10); } }
    const tekuk = latar.c !== dasar ? lebar(lengan, W, H, 2) : lengan; for (let i = 0; i < pudar.length; i++) d[i * 4 + 3] = Math.max(d[i * 4 + 3] * pudar[i], 255 * tekuk[i]); y.putImageData(m, 0, 0);
    const PETAK = 512, asal = kanvas(), jadi = kanvas(), topeng = kanvas();
    for (let Y = Math.floor(u * S); Y < z * S && Y < out.height; Y += PETAK) for (let X = Math.floor(l * S); X < r * S && X < out.width; X += PETAK) {
      const w = Math.min(PETAK, out.width - X), h = Math.min(PETAK, out.height - Y), ambil = (c, dari) => { c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.setTransform(S, 0, 0, out.height / H, -X, -Y); g.drawImage(dari, 0, 0); return g.getImageData(0, 0, w, h).data; };
      const A0 = ambil(asal, dasar), B0 = ambil(jadi, k), M = ambil(topeng, t), f = q.getImageData(X, Y, w, h), F = f.data;
      for (let i = 0; i < F.length; i += 4) { const v = M[i + 3] / 255; for (let c = i; c < i + 3; c++) { const s = B0[c] <= A0[c] ? F[c] * (B0[c] + 1) / (A0[c] + 1) : F[c] + B0[c] - A0[c]; F[c] = s + (B0[c] - s) * v; } }
      q.putImageData(f, X, Y); await new Promise(ok => setTimeout(ok));
    }
    const blob = await new Promise(ok => out.toBlob(ok, 'image/jpeg', .97)); out.width = 0; if (!blob) throw new Error('Memori perangkat tidak cukup untuk foto ini');
    return blob;
  }
  // Nilai terbesar di kotak berjari-jari r, supaya titik di badan bendanya yang kebetulan sewarna latarnya tidak bolong
  function lebar(v, w, h, r) {
    const t = new Float32Array(v.length), o = new Float32Array(v.length);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let m = 0; for (let q = Math.max(0, i - r); q <= Math.min(w - 1, i + r); q++) if (v[j * w + q] > m) m = v[j * w + q]; t[j * w + i] = m; }
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let m = 0; for (let q = Math.max(0, j - r); q <= Math.min(h - 1, j + r); q++) if (t[q * w + i] > m) m = t[q * w + i]; o[j * w + i] = m; }
    return o;
  }

  /* ---------- satu perintah ---------- */
  // Adegannya (benda yang sudah terpasang, dan foto sebelum ada bendanya) ikut fotonya di p.adegan, jadi perintah berikutnya mulai dari foto asalnya, bukan dari hasil yang sudah ditempel
  const buat = async (p, teks) => {
    const s = p.adegan, asal = s?.asal ?? p; kini = asal; riwayat = [];
    if (s) { latar = s.latar; k.width = latar.c.width; k.height = latar.c.height; benda = s.isi.map(({ bentuk, ...o }) => { o.b.pulang(bentuk); return o; }); pilih = benda[s.pilih] ?? null; }
    else { benda = []; pilih = null; pasangLatar(asal.src); await latar.orang; }
    const kata = await kerjakan(teks), n = riwayat.length; if (!n) return { kata }; // tidak ada yang berubah: alasannya di kata
    lukis(); if (!benda.length) return { kata, kosong: asal };
    const blob = await panggang(asal); if (!blob) return { kata };
    // Pembuat foto bendanya wajib disebut (CC BY 2.0)
    pembuat ??= A.berkas('benda2.json', 'Benda RupaMind').then(b => JSON.parse(new TextDecoder().decode(b))).catch(() => (pembuat = null, {})); const daftar = await pembuat, foto = [...new Map(benda.flatMap(o => [daftar[o.gambar] ?? daftar[o.jenis], ...Object.keys(daftar).filter(n => n.startsWith(o.jenis + ' ')).map(n => daftar[n]), ...[o.jenis, o.jenis + '~telapak'].flatMap(n => GENGGAM[n] ? [[GENGGAM[n].oleh, GENGGAM[n].sumber], GENGGAM[n].juga] : [])]).filter(Boolean).map(f => [f[1], f])).values()];
    return { kata, blob, foto, adegan: { asal, latar, isi: benda.map(o => ({ ...o, bentuk: o.b.simpan() })), pilih: benda.indexOf(pilih) } };
  };
  let pembuat = null, antrean = Promise.resolve(); const giliran = f => { const h = antrean.then(f); antrean = h.catch(() => {}); return h; };
  // Perintah lanjutan ("kecilin", "hadap kiri", "ganti jadi teh"): cuma kalau bendanya memang masih di foto ini. bebas = RupaMind sendiri tidak punya arti lain untuk kalimatnya.
  // Kalau punya ("warnanya jadi merah" bisa juga warna fotonya), bendanya harus disebut, atau kalimatnya cuma soal warna dan tidak menyebut fotonya
  const lanjut = (p, teks, bebas) => { const s = p.adegan; if (!s) return false; const o = s.isi[s.pilih] ?? s.isi.at(-1), ada = Object.keys(o.b.ujung); ada.milik = n => SEBUTAN.get(rapi(n))?.includes(o.jenis); ada.pose = Object.keys(RAK[o.jenis].pose ?? {}); const t = rapi(teks), baru = cocok(t, r => r !== o.jenis).t, m = Boneka.paham(teks, baru ? [baru] : [], ada); const sebut = cari(t, r => s.isi.some(b => b.jenis === r)); if (!bebas && !sebut && !(m[0]?.apa === 'warna' && lengkap(t) && !/\b(?:foto|langit|rumput|air|laut|tanah|jalan|orang|gw|gue|aku)/.test(t))) return false; return m.length > 0 && !m.some(a => a.apa === 'tidak' || a.apa === 'urung' || (a.apa === 'tambah' || a.apa === 'ganti') && !cari(a.nama ?? teks)); };
  return { punya, lanjut, kerjakan: (p, teks) => giliran(() => buat(p, teks)) };
};
