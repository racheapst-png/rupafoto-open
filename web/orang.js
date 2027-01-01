// Memotong orangnya (atau benda utamanya) dari latar, untuk Gabung foto, Blur latar, Motion blur, dan Subjek di Per bagian. Modelnya U2-Net kecil, 2,3 MB (lihat orang.mjs), dihitung di perangkat lewat saraf.js.
const Orang = (() => {
  const N = 320;
  // Peta orang 320 x 320 untuk satu kotak foto [x, y, lebar, tinggi]
  function look(src, [bx, by, bw, bh]) {
    const x = Gpu.canvas(N, N).getContext('2d', { willReadFrequently: true });
    x.imageSmoothingQuality = 'high'; Gpu.cut(x, src, bx, by, bw, bh, 0, 0, N, N);
    return Saraf.run('orang', x.getImageData(0, 0, N, N).data, N, N).then(r => r.list[0][0].map(v => 1 / (1 + Math.exp(-v))))
      .catch(e => { console.error(e); throw new Error('Pemotong orang gagal dimuat, cek koneksi lalu coba lagi'); });
  }
  // Pandangan seluruh fotonya dipakai bareng read() dan kira(), jadi modelnya tidak menghitung gambar yang sama dua kali. Dilepas begitu read() selesai
  const jauh = new WeakMap(), seluruh = src => { if (!jauh.has(src)) jauh.set(src, look(src, [0, 0, src.width, src.height]).catch(e => { jauh.delete(src); throw e; })); return jauh.get(src); };
  // Kotak yang memuat orangnya, dalam 0..320. null = tidak ada
  function box(p) {
    let x0 = N, y0 = N, x1 = -1, y1 = -1, n = 0;
    for (let i = 0; i < p.length; i++) if (p[i] > 0.5) { const x = i % N, y = i / N | 0; n++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    return n < 60 ? null : [x0, y0, x1 + 1, y1 + 1];
  }
  // Peta kecil yang dibentangkan ke [x, y, w, h] di kanvas w x h
  function spread(p, w, h, ...at) {
    const s = Gpu.canvas(N, N), y = s.getContext('2d'), d = y.createImageData(N, N), x = Gpu.canvas(w, h).getContext('2d', { willReadFrequently: true });
    for (let i = 0; i < p.length; i++) { d.data[i * 4] = p[i] * 255 + 0.5; d.data[i * 4 + 3] = 255; }
    y.putImageData(d, 0, 0);
    x.fillRect(0, 0, w, h); x.imageSmoothingQuality = 'high'; x.drawImage(s, ...at);
    const o = x.getImageData(0, 0, w, h).data;
    return Float32Array.from({ length: w * h }, (_, i) => o[i * 4] / 255);
  }

  // Hasil { box, w, h, m }: box = kotak di foto [x, y, lebar, tinggi], m = peta 0..1 di dalam kotak itu, sisi panjangnya max.
  // Dilihat dua kali: seluruh foto, lalu didekatkan ke orangnya supaya tepinya teliti. null = tidak ada orang atau benda yang jelas
  async function baca(src, max) {
    const W = src.width, H = src.height, far = await seluruh(src), b = box(far);
    if (!b) return null;
    const mx = Math.max((b[2] - b[0]) * 0.12, 6), my = Math.max((b[3] - b[1]) * 0.12, 6), l = Math.max(0, b[0] - mx) / N * W, t = Math.max(0, b[1] - my) / N * H, bw = Math.min(N, b[2] + mx) / N * W - l, bh = Math.min(N, b[3] + my) / N * H - t;
    const near = await look(src, [l, t, bw, bh]), k = max / Math.max(bw, bh), w = Math.round(bw * k), h = Math.round(bh * k), m = spread(near, w, h, 0, 0, w, h), f = spread(far, w, h, -l * k, -t * k, W * k, H * k), zone = Spots.box(f, w, h, Math.round(max / 40));
    // Yang dekat lebih teliti, tapi kadang kehilangan kepala: bagian yang di pandangan jauh sudah pasti tetap diambil, dan yang di sana tidak ada sama sekali dibuang
    for (let i = 0; i < m.length; i++) m[i] = Math.max(m[i] * smooth(0.02, 0.1, zone[i]), smooth(0.75, 0.95, f[i]));
    return { box: [l, t, bw, bh], w, h, m };
  }
  // Sekali lihat saja, separuh waktunya: cukup buat area Subjek, yang tepinya masih dirapikan spots.js. Peta seluruh foto, w x h. null = tidak ada yang jelas
  async function kira(src, w, h) { const p = await seluruh(src); return box(p) && spread(p, w, h, 0, 0, w, h); }
  // Ditanya lagi selagi masih dihitung = menunggu jawaban yang sama
  const lagi = new WeakMap(), read = (src, max = 960) => {
    const k = lagi.get(src); if (k?.max === max) return k.p;
    const p = baca(src, max).finally(() => { lagi.delete(src); jauh.delete(src); if (!Saraf.ramai()) Saraf.free(1); });
    lagi.set(src, { max, p }); return p;
  };
  return { read, kira };
})();
